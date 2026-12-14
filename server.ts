import crypto from 'node:crypto';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';
import { Type } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  assertSafeExternalFeedUrl,
  consumeOAuthState,
  createOAuthState,
  deleteTeamsSession,
  generatePkcePair,
  getRedirectUri,
  getTeamsSession,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveTeamsSession,
  type TeamsAccountInfo,
} from './server/oauthHelpers.ts';

try {
  process.loadEnvFile?.();
} catch {
  // .env file is optional when secrets are injected via environment variables
}

export function cleanEnvValue(raw?: string | null): string {
  if (!raw) return '';
  let val = raw.trim();
  if (
    (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
    (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

export type ServerRuntimeTarget = 'render' | 'cloudrun' | 'aistudio' | 'local';

export function detectServerEnvironment(): ServerRuntimeTarget {
  if (
    cleanEnvValue(process.env.RENDER) ||
    cleanEnvValue(process.env.RENDER_SERVICE_ID) ||
    cleanEnvValue(process.env.RENDER_EXTERNAL_URL)
  ) {
    return 'render';
  }
  if (cleanEnvValue(process.env.K_SERVICE) || cleanEnvValue(process.env.CLOUD_RUN_JOB)) {
    return 'cloudrun';
  }
  if (cleanEnvValue(process.env.AI_STUDIO) || cleanEnvValue(process.env.IDX_CHANNEL)) {
    return 'aistudio';
  }
  return process.env.NODE_ENV === 'production' ? 'render' : 'local';
}

export function resolveFirebaseProjectId(): { projectId: string; source: string } {
  const candidates: Array<[string, string]> = [
    ['FIREBASE_PROJECT_ID', cleanEnvValue(process.env.FIREBASE_PROJECT_ID)],
    ['VITE_FIREBASE_PROJECT_ID', cleanEnvValue(process.env.VITE_FIREBASE_PROJECT_ID)],
    ['GOOGLE_CLOUD_PROJECT', cleanEnvValue(process.env.GOOGLE_CLOUD_PROJECT)],
    ['GCLOUD_PROJECT', cleanEnvValue(process.env.GCLOUD_PROJECT)],
    ['GCP_PROJECT', cleanEnvValue(process.env.GCP_PROJECT)],
  ];
  for (const [source, val] of candidates) {
    if (val) return { projectId: val, source };
  }

  const fbConfigRaw = cleanEnvValue(process.env.FIREBASE_CONFIG);
  if (fbConfigRaw) {
    try {
      const parsed = JSON.parse(fbConfigRaw) as { projectId?: string };
      const pid = cleanEnvValue(parsed.projectId);
      if (pid) return { projectId: pid, source: 'FIREBASE_CONFIG' };
    } catch {
      // ignore invalid JSON
    }
  }

  const authDomain = cleanEnvValue(process.env.VITE_FIREBASE_AUTH_DOMAIN);
  if (authDomain) {
    const match = authDomain.match(/^([a-z0-9-]+)\.(firebaseapp\.com|web\.app)$/i);
    if (match?.[1]) return { projectId: match[1], source: 'VITE_FIREBASE_AUTH_DOMAIN' };
  }

  const storageBucket = cleanEnvValue(process.env.VITE_FIREBASE_STORAGE_BUCKET);
  if (storageBucket) {
    const match = storageBucket.match(/^([a-z0-9-]+)\.(firebasestorage\.app|appspot\.com)$/i);
    if (match?.[1]) return { projectId: match[1], source: 'VITE_FIREBASE_STORAGE_BUCKET' };
  }

  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      const pid = cleanEnvValue(raw.projectId);
      if (pid) return { projectId: pid, source: 'firebase-applet-config.json' };
    }
  } catch {
    // ignore file read/parse issues
  }

  return { projectId: '', source: 'none' };
}

const PORT = Number(cleanEnvValue(process.env.PORT)) || 3000;
const PRIMARY_MODEL = cleanEnvValue(process.env.GEMINI_MODEL) || 'gemini-4-hydrogen';
const FALLBACK_MODEL = cleanEnvValue(process.env.GEMINI_FALLBACK_MODEL) || 'gemini-3.5-flash-lite';
const SERVER_ENV = detectServerEnvironment();
const { projectId: FIREBASE_PROJECT_ID, source: FIREBASE_PROJECT_ID_SOURCE } = resolveFirebaseProjectId();
const FIREBASE_DATABASE_ID = cleanEnvValue(process.env.FIREBASE_DATABASE_ID) || '(default)';
const ALLOWED_EMAILS = (cleanEnvValue(process.env.ALLOWED_EMAILS) || '')
  .split(',')
  .map(e => e.trim().toLowerCase())
  .filter(Boolean);

type LangCode = 'uk' | 'en' | 'pl' | 'de' | 'fr' | 'es' | 'ja' | 'zh';

const LANG_NAMES: Record<LangCode, string> = {
  uk: 'Ukrainian (українською мовою)',
  en: 'English',
  pl: 'Polish (po polsku)',
  de: 'German (auf Deutsch)',
  fr: 'French (en français)',
  es: 'Spanish (en español)',
  ja: 'Japanese (日本語)',
  zh: 'Simplified Chinese (简体中文)',
};

function normalizeLang(lang?: unknown): LangCode {
  if (typeof lang === 'string' && lang in LANG_NAMES) return lang as LangCode;
  return 'uk';
}

const SERVER_ERRORS: Record<LangCode, {
  missingKey: string;
  missingFirebaseProject: string;
  emptyModel: string;
  invalidKey: string;
  quotaExceeded: string;
  modelUnavailable: string;
  modelOverloaded: string;
  aiFailed: string;
  emptyText: string;
  noReceiptImg: string;
  noNoteImg: string;
  noSnapshot: string;
  noGoalTitle: string;
  noPlannerData: string;
  noFinanceData: string;
  noDayData: string;
  noPrompt: string;
}> = {
  uk: {
    missingKey: 'На сервері не налаштовано ключ GEMINI_API_KEY. Додайте його в змінні середовища сервера (Render → Environment або .env).',
    missingFirebaseProject: 'На сервері не знайдено FIREBASE_PROJECT_ID для перевірки входу Firebase. Додайте FIREBASE_PROJECT_ID або VITE_FIREBASE_PROJECT_ID у змінні середовища хостингу.',
    emptyModel: 'Модель повернула порожню відповідь.',
    invalidKey: 'Ключ GEMINI_API_KEY на сервері недійсний або не має потрібних прав.',
    quotaExceeded: 'Перевищено ліміт запитів Gemini API (429). Спробуйте трохи пізніше.',
    modelUnavailable: 'Модель ШІ недоступна',
    modelOverloaded: 'Сервери моделі ШІ тимчасово перевантажені через високий попит. Повторіть спробу через 10–20 секунд.',
    aiFailed: 'Не вдалося отримати відповідь від ШІ',
    emptyText: 'Порожній текст для аналізу.',
    noReceiptImg: 'Не передано зображення чеку.',
    noNoteImg: 'Не передано фото нотатки.',
    noSnapshot: 'Не передано знімок системи для аналітики.',
    noGoalTitle: 'Не вказано назву цілі.',
    noPlannerData: 'Не передано дані планера.',
    noFinanceData: 'Не передано фінансові дані.',
    noDayData: 'Не передано дані дня для підсумку.',
    noPrompt: 'Порожній запит для помічника.',
  },
  en: {
    missingKey: 'GEMINI_API_KEY is not configured on the server. Add it to your server environment variables.',
    missingFirebaseProject: 'FIREBASE_PROJECT_ID is not configured on the server to verify Firebase sign-in. Add FIREBASE_PROJECT_ID or VITE_FIREBASE_PROJECT_ID in your host environment.',
    emptyModel: 'The AI model returned an empty response.',
    invalidKey: 'GEMINI_API_KEY on the server is invalid or lacks permissions.',
    quotaExceeded: 'AI API rate limit exceeded (429). Try again shortly.',
    modelUnavailable: 'AI model is unavailable',
    modelOverloaded: 'The AI model is temporarily experiencing high demand. Please try again in a few seconds.',
    aiFailed: 'Failed to get AI response',
    emptyText: 'Empty text provided for analysis.',
    noReceiptImg: 'No receipt image provided.',
    noNoteImg: 'No note photo provided.',
    noSnapshot: 'System snapshot not provided for analytics.',
    noGoalTitle: 'Goal title is required.',
    noPlannerData: 'Planner data not provided.',
    noFinanceData: 'Financial data not provided.',
    noDayData: 'Day data not provided for summary.',
    noPrompt: 'Assistant query is empty.',
  },
  pl: {
    missingKey: 'Brak klucza GEMINI_API_KEY na serwerze. Dodaj go w zmiennych środowiskowych hostingu.',
    missingFirebaseProject: 'Nie skonfigurowano FIREBASE_PROJECT_ID na serwerze do weryfikacji logowania Firebase.',
    emptyModel: 'Model AI zwrócił pustą odpowiedź.',
    invalidKey: 'Klucz GEMINI_API_KEY na serwerze jest nieprawidłowy lub nie ma uprawnień.',
    quotaExceeded: 'Przekroczono limit zapytań API (429). Spróbuj ponownie za chwilę.',
    modelUnavailable: 'Model AI jest niedostępny',
    modelOverloaded: 'Model AI jest chwilowo przeciążony. Spróbuj ponownie za kilkanaście sekund.',
    aiFailed: 'Nie udało się uzyskać odpowiedzi AI',
    emptyText: 'Pusty tekst do analizy.',
    noReceiptImg: 'Nie przesłano zdjęcia paragonu.',
    noNoteImg: 'Nie przesłano zdjęcia notatki.',
    noSnapshot: 'Nie przesłano danych systemu.',
    noGoalTitle: 'Nie podano nazwy celu.',
    noPlannerData: 'Nie przesłano danych planera.',
    noFinanceData: 'Nie przesłano danych finansowych.',
    noDayData: 'Nie przesłano danych dnia do podsumowania.',
    noPrompt: 'Puste zapytanie do asystenta.',
  },
  de: {
    missingKey: 'GEMINI_API_KEY ist auf dem Server nicht konfiguriert. Bitte in den Server-Umgebungsvariablen setzen.',
    missingFirebaseProject: 'FIREBASE_PROJECT_ID ist auf dem Server nicht zur Prüfung der Firebase-Anmeldung konfiguriert.',
    emptyModel: 'Das KI-Modell hat eine leere Antwort zurückgegeben.',
    invalidKey: 'GEMINI_API_KEY auf dem Server ist ungültig oder hat keine Berechtigung.',
    quotaExceeded: 'API-Anfragelimit überschritten (429). Bitte später erneut versuchen.',
    modelUnavailable: 'KI-Modell nicht verfügbar',
    modelOverloaded: 'Das KI-Modell ist vorübergehend ausgelastet. Bitte in wenigen Sekunden erneut versuchen.',
    aiFailed: 'KI-Antwort konnte nicht abgerufen werden',
    emptyText: 'Kein Text zur Analyse übergeben.',
    noReceiptImg: 'Kein Belegbild übergeben.',
    noNoteImg: 'Kein Notizfoto übergeben.',
    noSnapshot: 'Systemdaten für Analyse fehlen.',
    noGoalTitle: 'Zieltitel fehlt.',
    noPlannerData: 'Planer-Daten fehlen.',
    noFinanceData: 'Finanzdaten fehlen.',
    noDayData: 'Tagesdaten für Zusammenfassung fehlen.',
    noPrompt: 'Anfrage an den Assistenten ist leer.',
  },
  fr: {
    missingKey: 'La clé GEMINI_API_KEY n’est pas configurée sur le serveur.',
    missingFirebaseProject: 'FIREBASE_PROJECT_ID n’est pas configuré sur le serveur pour vérifier la connexion Firebase.',
    emptyModel: 'Le modèle IA a renvoyé une réponse vide.',
    invalidKey: 'La clé GEMINI_API_KEY sur le serveur est invalide ou n’a pas accès.',
    quotaExceeded: 'Limite de requêtes API dépassée (429). Réessayez plus tard.',
    modelUnavailable: 'Modèle IA indisponible',
    modelOverloaded: 'Le modèle IA est temporairement très sollicité. Réessayez dans quelques secondes.',
    aiFailed: 'Impossible d’obtenir une réponse IA',
    emptyText: 'Texte vide à analyser.',
    noReceiptImg: 'Aucune image de reçu fournie.',
    noNoteImg: 'Aucune photo de note fournie.',
    noSnapshot: 'Données système manquantes.',
    noGoalTitle: 'Titre de l’objectif manquant.',
    noPlannerData: 'Données du planificateur manquantes.',
    noFinanceData: 'Données financières manquantes.',
    noDayData: 'Données du jour manquantes.',
    noPrompt: 'La requête est vide.',
  },
  es: {
    missingKey: 'La clave GEMINI_API_KEY no está configurada en el servidor.',
    missingFirebaseProject: 'FIREBASE_PROJECT_ID no está configurado en el servidor para verificar el inicio de sesión de Firebase.',
    emptyModel: 'El modelo de IA devolvió una respuesta vacía.',
    invalidKey: 'La clave GEMINI_API_KEY en el servidor no es válida o no tiene acceso.',
    quotaExceeded: 'Límite de solicitudes de la API excedido (429). Inténtalo más tarde.',
    modelUnavailable: 'Modelo de IA no disponible',
    modelOverloaded: 'El modelo de IA tiene alta demanda temporal. Inténtalo de nuevo en unos segundos.',
    aiFailed: 'No se pudo obtener respuesta de la IA',
    emptyText: 'Texto vacío para analizar.',
    noReceiptImg: 'No se envió imagen del recibo.',
    noNoteImg: 'No se envió foto de la nota.',
    noSnapshot: 'No se enviaron datos del sistema.',
    noGoalTitle: 'Falta el título del objetivo.',
    noPlannerData: 'Faltan los datos del planificador.',
    noFinanceData: 'Faltan los datos financieros.',
    noDayData: 'Faltan los datos del día para el resumen.',
    noPrompt: 'La consulta está vacía.',
  },
  ja: {
    missingKey: 'サーバーに GEMINI_API_KEY が設定されていません。環境変数を確認してください。',
    missingFirebaseProject: 'サーバーに Firebase 認証検証用の FIREBASE_PROJECT_ID が設定されていません。',
    emptyModel: 'AIモデルから空の応答が返されました。',
    invalidKey: 'サーバーの GEMINI_API_KEY が無効または権限がありません。',
    quotaExceeded: 'APIリクエスト上限 (429) に達しました。しばらくしてから再試行してください。',
    modelUnavailable: 'AIモデルは利用できません',
    modelOverloaded: '現在AIモデルへのアクセスが集中しています。数秒後に再試行してください。',
    aiFailed: 'AIの応答を取得できませんでした',
    emptyText: '分析するテキストが空です。',
    noReceiptImg: 'レシート画像が送信されていません。',
    noNoteImg: 'ノート写真が送信されていません。',
    noSnapshot: '分析用のシステムデータがありません。',
    noGoalTitle: '目標タイトルが指定されていません。',
    noPlannerData: 'プランナーデータがありません。',
    noFinanceData: '財務データがありません。',
    noDayData: '日のまとめ用データがありません。',
    noPrompt: '質問が空です。',
  },
  zh: {
    missingKey: '服务器尚未配置 GEMINI_API_KEY。请在服务器环境变量中添加。',
    missingFirebaseProject: '服务器未配置用于验证 Firebase 登录的 FIREBASE_PROJECT_ID。',
    emptyModel: 'AI 模型返回了空响应。',
    invalidKey: '服务器上的 GEMINI_API_KEY 无效或没有访问权限。',
    quotaExceeded: '已超出 API 请求频率限制 (429)，请稍后再试。',
    modelUnavailable: 'AI 模型不可用',
    modelOverloaded: 'AI 模型当前请求量较大，请几秒后再试。',
    aiFailed: '获取 AI 响应失败',
    emptyText: '用于分析的文本为空。',
    noReceiptImg: '未提供小票图片。',
    noNoteImg: '未提供笔记照片。',
    noSnapshot: '未提供用于分析的系统数据。',
    noGoalTitle: '未填写目标名称。',
    noPlannerData: '未提供规划器数据。',
    noFinanceData: '未提供财务数据。',
    noDayData: '未提供当日总结数据。',
    noPrompt: '请求内容为空。',
  },
};

function getSystemToneInstruction(language?: unknown): string {
  const lang = normalizeLang(language);
  const langLabel = LANG_NAMES[lang];
  return (
    `CRITICAL LANGUAGE RULE: Write ALL human-readable output text fields strictly in ${langLabel}. ` +
    `Keep exact category names from the input lists verbatim when reusing an existing category, and strictly preserve JSON schema keys, IDs, currency codes, and real numbers. ` +
    `COMMUNICATION STYLE: Use a single calm, adult, thoughtful, respectful, and practical analytical tone. ` +
    `Do NOT use slang, aggressive hype, roleplay personas, empty flattery, or fabricated scores/percentages. ` +
    `TRUTHFULNESS & GROUNDING: Base every conclusion strictly on the factual user data passed in this request; never invent facts, tasks, notes, or numbers. ` +
    `When citing the user's personal notes, explicitly include their exact note id and title in citation fields.`
  );
}

class MissingConfigError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, code: string) {
    super(message);
    this.name = 'MissingConfigError';
    this.statusCode = 503;
    this.code = code;
  }
}

function getAiClient(lang: LangCode = 'uk'): GoogleGenAI {
  const apiKey = cleanEnvValue(process.env.GEMINI_API_KEY);
  if (!apiKey) {
    throw new MissingConfigError(SERVER_ERRORS[lang].missingKey, 'MISSING_GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseJsonSafe<T>(rawText: string | undefined, lang: LangCode = 'uk'): T {
  const text = (rawText ?? '').trim();
  if (!text) {
    throw new Error(SERVER_ERRORS[lang].emptyModel);
  }
  const cleaned = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

function handleAiError(res: Response, err: unknown, lang: LangCode = 'uk') {
  const dict = SERVER_ERRORS[lang];
  if (err instanceof MissingConfigError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      runtimeTarget: SERVER_ENV,
    });
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return res.status(403).json({
      error: dict.invalidKey,
      code: 'INVALID_GEMINI_API_KEY',
      runtimeTarget: SERVER_ENV,
    });
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return res.status(429).json({
      error: dict.quotaExceeded,
      code: 'RATE_LIMIT',
      runtimeTarget: SERVER_ENV,
    });
  }
  if (
    msg.includes('UNAVAILABLE') ||
    msg.includes('503') ||
    msg.toLowerCase().includes('high demand') ||
    msg.toLowerCase().includes('overloaded')
  ) {
    return res.status(503).json({
      error: dict.modelOverloaded,
      code: 'MODEL_OVERLOADED',
      runtimeTarget: SERVER_ENV,
    });
  }
  if (msg.includes('NOT_FOUND') || msg.includes('404')) {
    return res.status(404).json({
      error: `${dict.modelUnavailable}: ${msg}`,
      code: 'MODEL_UNAVAILABLE',
      runtimeTarget: SERVER_ENV,
    });
  }
  return res.status(500).json({
    error: `${dict.aiFailed}: ${msg}`,
    code: 'AI_INTERNAL_ERROR',
    runtimeTarget: SERVER_ENV,
  });
}

const fbAdminApp = FIREBASE_PROJECT_ID
  ? (getApps().length ? getApp() : initializeApp({ projectId: FIREBASE_PROJECT_ID }))
  : null;

const allowedEmailCache = new Map<string, { allowed: boolean; expiresAt: number }>();
const ALLOWED_CACHE_TTL_MS = 5 * 60 * 1000;

async function isEmailAllowed(email: string, idToken: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  if (ALLOWED_EMAILS.length > 0) {
    return ALLOWED_EMAILS.includes(normalized);
  }
  if (!FIREBASE_PROJECT_ID) return false;

  const cached = allowedEmailCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.allowed;
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/allowed/${encodeURIComponent(normalized)}`;
    const resp = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const ok = resp.ok;
    allowedEmailCache.set(normalized, { allowed: ok, expiresAt: Date.now() + ALLOWED_CACHE_TTL_MS });
    return ok;
  } catch {
    return false;
  }
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = Math.max(5, Number(cleanEnvValue(process.env.AI_RATE_LIMIT_PER_MIN)) || 30);

function checkRateLimit(key: string): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return { ok: true, retryAfterSec: 0 };
  }
  if (entry.count >= RATE_MAX_REQUESTS) {
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  entry.count += 1;
  return { ok: true, retryAfterSec: 0 };
}

interface AuthedRequest extends Request {
  authUid?: string;
  authEmail?: string;
}

async function requireAiAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const lang = normalizeLang((req.body as { language?: unknown } | undefined)?.language);
  const dict = SERVER_ERRORS[lang];

  if (!fbAdminApp) {
    if (process.env.NODE_ENV !== 'production' || cleanEnvValue(process.env.ALLOW_UNAUTH_LOCAL_DEV) === 'true') {
      return next();
    }
    return res.status(503).json({
      error: dict.missingFirebaseProject,
      code: 'MISSING_FIREBASE_PROJECT_ID',
      runtimeTarget: SERVER_ENV,
    });
  }

  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match?.[1]?.trim();
  if (!idToken) {
    return res.status(401).json({
      error: 'Authentication required',
      code: 'AUTH_REQUIRED',
      runtimeTarget: SERVER_ENV,
    });
  }

  try {
    const decoded = await getAdminAuth(fbAdminApp).verifyIdToken(idToken);
    const email = (decoded.email || '').trim().toLowerCase();
    if (!email || !decoded.email_verified) {
      return res.status(403).json({ error: 'Verified email required', code: 'EMAIL_NOT_VERIFIED', runtimeTarget: SERVER_ENV });
    }
    const allowed = await isEmailAllowed(email, idToken);
    if (!allowed) {
      return res.status(403).json({ error: 'Account is not in allowed list', code: 'EMAIL_NOT_ALLOWED', runtimeTarget: SERVER_ENV });
    }
    req.authUid = decoded.uid;
    req.authEmail = email;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token', code: 'INVALID_AUTH_TOKEN', runtimeTarget: SERVER_ENV });
  }
}

function aiRateLimiter(req: AuthedRequest, res: Response, next: NextFunction) {
  const lang = normalizeLang((req.body as { language?: unknown } | undefined)?.language);
  const key = req.authUid || req.ip || 'anonymous';
  const result = checkRateLimit(key);
  if (!result.ok) {
    res.setHeader('Retry-After', String(result.retryAfterSec));
    return res.status(429).json({ error: SERVER_ERRORS[lang].quotaExceeded, code: 'RATE_LIMIT', runtimeTarget: SERVER_ENV });
  }
  return next();
}

function isTransientModelError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    msg.includes('UNAVAILABLE') ||
    msg.includes('503') ||
    msg.includes('500') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('temporarily')
  );
}

async function generateWithFallback(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParameters, 'model'>
): Promise<GenerateContentResponse> {
  try {
    return await ai.models.generateContent({
      ...params,
      model: PRIMARY_MODEL,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isModelMissing = msg.includes('NOT_FOUND') || msg.includes('404') || msg.toLowerCase().includes('not found');
    const isTransient = isTransientModelError(msg);

    if (isTransient) {
      // Short retry on primary model before falling back
      await new Promise(resolve => setTimeout(resolve, 650));
      try {
        return await ai.models.generateContent({
          ...params,
          model: PRIMARY_MODEL,
        });
      } catch (retryErr) {
        const retryMsg = retryErr instanceof Error ? retryErr.message : String(retryErr);
        const canFallback =
          (isTransientModelError(retryMsg) || retryMsg.includes('NOT_FOUND') || retryMsg.includes('404')) &&
          Boolean(FALLBACK_MODEL) &&
          FALLBACK_MODEL !== PRIMARY_MODEL;
        if (!canFallback) {
          throw retryErr;
        }
        return await ai.models.generateContent({
          ...params,
          model: FALLBACK_MODEL,
        });
      }
    }

    if (isModelMissing && Boolean(FALLBACK_MODEL) && FALLBACK_MODEL !== PRIMARY_MODEL) {
      return await ai.models.generateContent({
        ...params,
        model: FALLBACK_MODEL,
      });
    }
    throw err;
  }
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());

  const allowedOrigins = (cleanEnvValue(process.env.ALLOWED_ORIGINS) || '')
    .split(',')
    .map(o => {
      const trimmed = o.trim().replace(/\/+$/, '');
      if (!trimmed) return '';
      try {
        return new URL(trimmed).origin;
      } catch {
        return trimmed;
      }
    })
    .filter(Boolean);

  app.use('/api', (req: Request, res: Response, next) => {
    const origin = req.headers.origin;
    const host = req.get('host');
    const isSameOrigin = Boolean(
      origin &&
      host &&
      (origin === `https://${host}` || origin === `http://${host}`)
    );
    const isLocalOrigin = Boolean(
      origin &&
      process.env.NODE_ENV !== 'production' &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
    );

    if (origin && (allowedOrigins.includes(origin) || isSameOrigin || isLocalOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(cleanEnvValue(process.env.GEMINI_API_KEY)),
      authEnforced: Boolean(fbAdminApp),
      firebaseProjectResolved: Boolean(FIREBASE_PROJECT_ID),
      projectIdSource: FIREBASE_PROJECT_ID_SOURCE,
      runtimeTarget: SERVER_ENV,
      primaryModel: PRIMARY_MODEL,
      corsConfigured: allowedOrigins.length > 0,
      teamsOAuthConfigured: Boolean(
        cleanEnvValue(process.env['MICROSOFT_CLIENT_ID']) &&
        cleanEnvValue(process.env['MICROSOFT_CLIENT_SECRET'])
      ),
    });
  });

  // ── Microsoft Teams / Entra ID OAuth 2.0 & Graph Calendar Proxy ────────────
  const TEAMS_SCOPE = 'openid profile email offline_access User.Read Calendars.Read';
  const BASE_COOKIE_OPTIONS = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    path: '/',
  };
  const STATE_COOKIE_BASE = {
    httpOnly: true,
    secure: true,
    sameSite: 'none' as const,
    path: '/auth/callback',
  };

  function getMicrosoftOAuthConfig() {
    const clientId = cleanEnvValue(process.env['MICROSOFT_CLIENT_ID']);
    const clientSecret = cleanEnvValue(process.env['MICROSOFT_CLIENT_SECRET']);
    const tenantId = cleanEnvValue(process.env['MICROSOFT_TENANT_ID']) || 'common';
    return {
      clientId,
      clientSecret,
      tenantId,
      configured: Boolean(clientId && clientSecret),
      authorizeUrl: `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/authorize`,
      tokenUrl: `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`,
    };
  }

  async function ensureValidTeamsAccessToken(sessionId: string | undefined): Promise<string | null> {
    const session = getTeamsSession(sessionId);
    if (!session || !sessionId) return null;

    // Refresh proactively if within 60 seconds of expiry
    if (session.tokenExpiresAt - Date.now() > 60_000) {
      return session.accessToken;
    }
    if (!session.refreshToken) {
      deleteTeamsSession(sessionId);
      return null;
    }

    const cfg = getMicrosoftOAuthConfig();
    if (!cfg.configured) return null;

    try {
      const refreshResp = await fetch(cfg.tokenUrl, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          refresh_token: session.refreshToken,
          scope: TEAMS_SCOPE,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      const data = (await refreshResp.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
      };
      if (!refreshResp.ok || !data.access_token) {
        deleteTeamsSession(sessionId);
        return null;
      }
      saveTeamsSession(sessionId, {
        accessToken: data.access_token,
        refreshToken: data.refresh_token || session.refreshToken,
        expiresInSec: data.expires_in,
        account: session.account,
      });
      return data.access_token;
    } catch {
      return null;
    }
  }

  app.get('/api/teams/auth/url', (_req: Request, res: Response) => {
    const cfg = getMicrosoftOAuthConfig();
    if (!cfg.configured) {
      return res.status(400).json({
        error: 'MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET must be set in Settings > Secrets.',
        code: 'MICROSOFT_OAUTH_NOT_CONFIGURED',
      });
    }

    const pkce = generatePkcePair();
    const { state, nonce } = createOAuthState(pkce.codeVerifier);

    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: cfg.clientId,
      response_type: 'code',
      redirect_uri: getRedirectUri('/auth/callback'),
      response_mode: 'query',
      scope: TEAMS_SCOPE,
      state,
      code_challenge: pkce.codeChallenge,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });

    return res.json({ url: `${cfg.authorizeUrl}?${params.toString()}` });
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req: Request, res: Response) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const errorDesc =
      typeof req.query['error_description'] === 'string' ? req.query['error_description'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    const consumed = consumeOAuthState(state, stateNonce);
    if (error || !code || !consumed.valid || !consumed.codeVerifier) {
      return res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, errorDesc || error || 'Invalid or expired OAuth state'));
    }

    const cfg = getMicrosoftOAuthConfig();
    if (!cfg.configured) {
      return res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'Microsoft OAuth server credentials are missing'));
    }

    try {
      const tokenResp = await fetch(cfg.tokenUrl, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          code,
          redirect_uri: getRedirectUri('/auth/callback'),
          code_verifier: consumed.codeVerifier,
        }),
        signal: AbortSignal.timeout(12_000),
      });

      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        error?: string;
        error_description?: string;
      };

      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
      }

      let account: TeamsAccountInfo | undefined;
      try {
        const meResp = await fetch(
          'https://graph.microsoft.com/v1.0/me?$select=displayName,mail,userPrincipalName',
          {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
            signal: AbortSignal.timeout(6_000),
          }
        );
        if (meResp.ok) {
          const meData = (await meResp.json()) as {
            displayName?: string;
            mail?: string;
            userPrincipalName?: string;
          };
          const email = (meData.mail || meData.userPrincipalName || '').trim();
          const displayName = (meData.displayName || email || 'Microsoft 365').trim();
          if (email || displayName) {
            account = { displayName, email };
          }
        }
      } catch {
        // Non-fatal profile fetch error
      }

      const sessionId = crypto.randomBytes(32).toString('hex');
      saveTeamsSession(sessionId, {
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresInSec: tokenData.expires_in,
        account,
      });

      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      return res.type('html').send(renderOAuthCallbackHtml(true));
    } catch (err) {
      console.error('Microsoft Teams OAuth callback error:', err);
      // Avoid 502/503/504 because preview Nginx intercepts them with warmup.html
      return res
        .status(500)
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            false,
            err instanceof Error ? err.message : 'Microsoft Teams token exchange failed'
          )
        );
    }
  });

  app.get('/api/teams/auth/status', async (req: Request, res: Response) => {
    const cfg = getMicrosoftOAuthConfig();
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const token = await ensureValidTeamsAccessToken(sid);
    const session = token ? getTeamsSession(sid) : null;
    if (sid && !session) {
      res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    }
    return res.json({
      configured: cfg.configured,
      connected: Boolean(session),
      account: session?.account ?? null,
      redirectUri: getRedirectUri('/auth/callback'),
    });
  });

  app.post('/api/teams/auth/logout', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      return res.status(403).json({ error: 'Forbidden origin' });
    }
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    deleteTeamsSession(sid);
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    return res.json({ ok: true });
  });

  app.get('/api/teams/calendars', async (req: Request, res: Response) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const token = await ensureValidTeamsAccessToken(sid);
    if (!token) {
      return res.status(401).json({ error: 'Microsoft Teams session expired or not connected', code: 'TEAMS_AUTH_REQUIRED' });
    }

    try {
      const graphResp = await fetch(
        'https://graph.microsoft.com/v1.0/me/calendars?$top=50&$select=id,name,color,hexColor,isDefaultCalendar',
        {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(10_000),
        }
      );

      if (graphResp.status === 401) {
        deleteTeamsSession(sid);
        res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
        return res.status(401).json({ error: 'Microsoft Graph authorization expired', code: 'TEAMS_AUTH_REQUIRED' });
      }
      if (!graphResp.ok) {
        const errText = await graphResp.text();
        return res.status(graphResp.status).json({ error: errText || 'Failed to load Microsoft calendars' });
      }

      const data = (await graphResp.json()) as {
        value?: Array<{
          id: string;
          name: string;
          color?: string;
          hexColor?: string;
          isDefaultCalendar?: boolean;
        }>;
      };

      const calendars = (data.value || []).map(cal => ({
        id: cal.id,
        name: cal.name || 'Teams Calendar',
        color: cal.hexColor || undefined,
        primary: Boolean(cal.isDefaultCalendar),
      }));

      return res.json({ calendars });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to fetch Microsoft calendars',
      });
    }
  });

  app.get('/api/teams/events', async (req: Request, res: Response) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const token = await ensureValidTeamsAccessToken(sid);
    if (!token) {
      return res.status(401).json({ error: 'Microsoft Teams session expired or not connected', code: 'TEAMS_AUTH_REQUIRED' });
    }

    const startRaw = typeof req.query['start'] === 'string' ? req.query['start'] : '';
    const endRaw = typeof req.query['end'] === 'string' ? req.query['end'] : '';
    if (!startRaw || !endRaw || Number.isNaN(Date.parse(startRaw)) || Number.isNaN(Date.parse(endRaw))) {
      return res.status(400).json({ error: 'Valid ISO start and end query parameters are required' });
    }

    const calIdsRaw = typeof req.query['calendarIds'] === 'string' ? req.query['calendarIds'] : '';
    const calIds = calIdsRaw
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .slice(0, 12);

    interface GraphEventItem {
      id: string;
      subject?: string;
      start?: { dateTime?: string; timeZone?: string };
      end?: { dateTime?: string; timeZone?: string };
      isAllDay?: boolean;
      bodyPreview?: string;
      location?: { displayName?: string };
      isOnlineMeeting?: boolean;
      onlineMeetingUrl?: string | null;
      onlineMeeting?: { joinUrl?: string } | null;
      webLink?: string | null;
      organizer?: { emailAddress?: { name?: string; address?: string } };
    }

    const fetchCalendarView = async (calendarId?: string) => {
      const qs = new URLSearchParams({
        startDateTime: startRaw,
        endDateTime: endRaw,
        $top: '200',
        $select:
          'id,subject,start,end,isAllDay,bodyPreview,location,isOnlineMeeting,onlineMeetingUrl,onlineMeeting,webLink,organizer',
      });
      const basePath = calendarId
        ? `https://graph.microsoft.com/v1.0/me/calendars/${encodeURIComponent(calendarId)}/calendarView`
        : 'https://graph.microsoft.com/v1.0/me/calendarView';
      const resp = await fetch(`${basePath}?${qs.toString()}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Prefer: 'outlook.timezone="UTC"',
        },
        signal: AbortSignal.timeout(12_000),
      });

      if (resp.status === 401) {
        const authErr = new Error('TEAMS_AUTH_REQUIRED');
        (authErr as Error & { status?: number }).status = 401;
        throw authErr;
      }
      if (!resp.ok) {
        return [] as Array<{ calendarId: string; event: GraphEventItem }>;
      }
      const json = (await resp.json()) as { value?: GraphEventItem[] };
      return (json.value || []).map(event => ({
        calendarId: calendarId || 'default',
        event,
      }));
    };

    try {
      const targets = calIds.length > 0 ? calIds : [undefined];
      const batches = await Promise.all(targets.map(cid => fetchCalendarView(cid)));
      const normalized = batches.flat().map(({ calendarId, event }) => {
        const startStr = event.start?.dateTime
          ? event.start.dateTime.endsWith('Z')
            ? event.start.dateTime
            : `${event.start.dateTime}Z`
          : '';
        const endStr = event.end?.dateTime
          ? event.end.dateTime.endsWith('Z')
            ? event.end.dateTime
            : `${event.end.dateTime}Z`
          : '';
        const joinUrl =
          event.onlineMeeting?.joinUrl ||
          event.onlineMeetingUrl ||
          undefined;
        return {
          id: event.id,
          calendarId,
          title: (event.subject || '(No title)').trim(),
          startIso: startStr,
          endIso: endStr,
          isAllDay: Boolean(event.isAllDay),
          description: (event.bodyPreview || '').trim(),
          location: (event.location?.displayName || '').trim(),
          meetingUrl: joinUrl,
          htmlLink: event.webLink || undefined,
          isTeamsMeeting: Boolean(event.isOnlineMeeting || joinUrl),
          organizer: event.organizer?.emailAddress?.name || event.organizer?.emailAddress?.address || undefined,
        };
      });

      return res.json({ events: normalized });
    } catch (err) {
      if ((err as Error & { status?: number })?.status === 401) {
        deleteTeamsSession(sid);
        res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
        return res.status(401).json({ error: 'Microsoft Graph authorization expired', code: 'TEAMS_AUTH_REQUIRED' });
      }
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load Microsoft Teams events',
      });
    }
  });

  // ── SSRF-Protected ICS / WebCal Feed Proxy ─────────────────────────────────
  app.post('/api/calendars/ics-fetch', async (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    if (!rawUrl.trim()) {
      return res.status(400).json({ error: 'Calendar feed URL is required' });
    }

    try {
      let currentUrl = await assertSafeExternalFeedUrl(rawUrl);
      let resp: globalThis.Response | null = null;

      // Manually follow up to 3 redirects, re-validating every redirect target against SSRF
      for (let hop = 0; hop < 4; hop++) {
        resp = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          headers: {
            Accept: 'text/calendar, text/plain, */*',
            'User-Agent': 'NEXOS-CalendarSync/1.0',
          },
          signal: AbortSignal.timeout(10_000),
        });

        if (resp.status >= 300 && resp.status < 400) {
          const location = resp.headers.get('location');
          if (!location) break;
          const nextResolved = new URL(location, currentUrl).toString();
          currentUrl = await assertSafeExternalFeedUrl(nextResolved);
          continue;
        }
        break;
      }

      if (!resp || !resp.ok) {
        return res.status(422).json({
          error: `Calendar feed returned HTTP ${resp?.status || 'error'}`,
        });
      }

      const contentLengthHeader = Number(resp.headers.get('content-length') || 0);
      if (contentLengthHeader > 2 * 1024 * 1024) {
        return res.status(413).json({ error: 'Calendar feed exceeds 2 MB limit' });
      }

      const reader = resp.body?.getReader();
      let text = '';
      if (reader) {
        const decoder = new TextDecoder('utf-8');
        let bytesRead = 0;
        const maxBytes = 2 * 1024 * 1024;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            bytesRead += value.byteLength;
            if (bytesRead > maxBytes) {
              await reader.cancel();
              return res.status(413).json({ error: 'Calendar feed exceeds 2 MB limit' });
            }
            text += decoder.decode(value, { stream: true });
          }
        }
        text += decoder.decode();
      } else {
        text = await resp.text();
        if (text.length > 2 * 1024 * 1024) {
          return res.status(413).json({ error: 'Calendar feed exceeds 2 MB limit' });
        }
      }

      if (!text.includes('BEGIN:VCALENDAR')) {
        return res.status(422).json({
          error: 'URL did not return a valid iCalendar (.ics) feed',
        });
      }

      return res.json({
        icsText: text,
        finalUrl: currentUrl.toString(),
      });
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to fetch calendar feed',
      });
    }
  });

  app.use('/api/ai', requireAiAuth, aiRateLimiter);

  // 1. Парсер природної мови / голосу
  app.post('/api/ai/parse', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { text, expenseCats = [], incomeCats = [], todayStr, notesContext = [], evolutionStage = 'organizer' } = req.body as {
        text?: string;
        expenseCats?: string[];
        incomeCats?: string[];
        todayStr?: string;
        notesContext?: { id?: number; date?: string; title: string; content: string }[];
        evolutionStage?: string;
        language?: string;
      };

      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].emptyText });
      }

      const ai = getAiClient(lang);
      const dateRef = todayStr || new Date().toISOString().slice(0, 10);
      const notesHint = notesContext.length
        ? ` User notes permitted for context: ${JSON.stringify(notesContext.slice(0, 8))}.`
        : '';

      const response = await generateWithFallback(ai, {
        contents: text.trim(),
        config: {
          systemInstruction:
            `${getSystemToneInstruction(lang)} ` +
            `You are the NEXOS personal assistant (current user evolution stage: ${evolutionStage}). Today's date: ${dateRef}. ` +
            `Parse the user's free-form input into draft items for the user to review and confirm before saving: tasks, calendar events, financial transactions, habits, goals, and notes. ` +
            `Existing expense categories: [${expenseCats.join(', ') || 'Uncategorized'}]. ` +
            `Existing income categories: [${incomeCats.join(', ') || 'Other income'}]. ` +
            `For each transaction: if an existing category fits, reuse its exact name and set isNewCategory=false; otherwise propose a concise category in ${LANG_NAMES[lang]}, set isNewCategory=true, pick a categoryEmoji, and suggest a monthly limit in UAH (0 for income). ` +
            `If the user did not specify a date for a task, leave date as an empty string "" so it enters Inbox cleanly instead of polluting Today. ` +
            `Return empty arrays [] for unused item types.${notesHint}`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING, description: `Short calm summary of parsed drafts in ${LANG_NAMES[lang]}` },
              citedNotes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                  },
                  required: ['title'],
                },
              },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    date: { type: Type.STRING, description: 'YYYY-MM-DD or empty string for Inbox' },
                    time: { type: Type.STRING, description: 'HH:MM or empty string' },
                    duration: { type: Type.INTEGER, description: 'Duration in minutes (15..240)' },
                    priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                    desc: { type: Type.STRING },
                  },
                  required: ['title', 'date', 'priority', 'desc'],
                },
              },
              events: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    date: { type: Type.STRING, description: 'YYYY-MM-DD' },
                    time: { type: Type.STRING, description: 'HH:MM' },
                    endTime: { type: Type.STRING, description: 'HH:MM or empty string' },
                    description: { type: Type.STRING },
                    color: { type: Type.STRING, enum: ['blue', 'emerald', 'amber', 'purple', 'rose'] },
                  },
                  required: ['title', 'date', 'time', 'description', 'color'],
                },
              },
              transactions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    amount: { type: Type.NUMBER },
                    currency: { type: Type.STRING, enum: ['UAH', 'USD', 'EUR', 'PLN', 'GBP'] },
                    type: { type: Type.STRING, enum: ['income', 'expense'] },
                    category: { type: Type.STRING },
                    isNewCategory: { type: Type.BOOLEAN },
                    categoryEmoji: { type: Type.STRING },
                    suggestedCategoryLimit: { type: Type.NUMBER },
                    date: { type: Type.STRING, description: 'YYYY-MM-DD' },
                    items: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          name: { type: Type.STRING },
                          price: { type: Type.NUMBER },
                          qty: { type: Type.NUMBER },
                        },
                        required: ['name', 'price'],
                      },
                    },
                  },
                  required: ['title', 'amount', 'currency', 'type', 'category', 'isNewCategory', 'date'],
                },
              },
              habits: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    icon: { type: Type.STRING },
                  },
                  required: ['name', 'icon'],
                },
              },
              goals: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    deadline: { type: Type.STRING },
                    steps: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          deadline: { type: Type.STRING },
                          comment: { type: Type.STRING },
                        },
                        required: ['title'],
                      },
                    },
                  },
                  required: ['title', 'deadline', 'steps'],
                },
              },
              notes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    content: { type: Type.STRING },
                    date: { type: Type.STRING },
                  },
                  required: ['title', 'content', 'date'],
                },
              },
            },
            required: ['summary', 'tasks', 'events', 'transactions', 'habits', 'goals', 'notes'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text, lang));
    } catch (err) {
      return handleAiError(res, err, lang);
    }
  });

  // 2. Сканер чеків по фото
  app.post('/api/ai/receipt', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { base64Data, mimeType, expenseCats = [], todayStr } = req.body as {
        base64Data?: string;
        mimeType?: string;
        expenseCats?: string[];
        todayStr?: string;
        language?: string;
      };

      if (!base64Data || !mimeType) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noReceiptImg });
      }

      const ai = getAiClient(lang);
      const dateRef = todayStr || new Date().toISOString().slice(0, 10);

      const prompt =
        `Analyze this photo of a receipt, bill, or shopping list. Today's date: ${dateRef}. ` +
        `Extract the merchant name, date (YYYY-MM-DD, fallback ${dateRef}), currency (UAH, USD, EUR, PLN, or GBP — default UAH), total amount, and ALL line items with quantity and price in items[]. ` +
        `Match against existing expense categories: [${expenseCats.join(', ') || 'Uncategorized'}]. ` +
        `If none fits well, propose a concise category in ${LANG_NAMES[lang]}, set isNewCategory=true, pick a categoryEmoji, and suggest a monthly limit (suggestedCategoryLimit). ` +
        `All text descriptions, title, note, and any new category name MUST be written in ${LANG_NAMES[lang]}.`;

      const response = await generateWithFallback(ai, {
        contents: {
          parts: [
            { inlineData: { data: base64Data, mimeType } },
            { text: prompt },
          ],
        },
        config: {
          systemInstruction: getSystemToneInstruction(lang),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              merchant: { type: Type.STRING },
              title: { type: Type.STRING },
              totalAmount: { type: Type.NUMBER },
              currency: { type: Type.STRING, enum: ['UAH', 'USD', 'EUR', 'PLN', 'GBP'] },
              date: { type: Type.STRING },
              category: { type: Type.STRING },
              isNewCategory: { type: Type.BOOLEAN },
              categoryEmoji: { type: Type.STRING },
              suggestedCategoryLimit: { type: Type.NUMBER },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    qty: { type: Type.NUMBER },
                    price: { type: Type.NUMBER },
                  },
                  required: ['name', 'price'],
                },
              },
              note: { type: Type.STRING },
            },
            required: ['merchant', 'title', 'totalAmount', 'currency', 'date', 'category', 'isNewCategory', 'items', 'note'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text, lang));
    } catch (err) {
      return handleAiError(res, err, lang);
    }
  });

  // 3. Сканер особистих нотаток із блокнота по фото
  app.post('/api/ai/note-photo', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { base64Data, mimeType, expenseCats = [], incomeCats = [], todayStr } = req.body as {
        base64Data?: string;
        mimeType?: string;
        expenseCats?: string[];
        incomeCats?: string[];
        todayStr?: string;
        language?: string;
      };

      if (!base64Data || !mimeType) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noNoteImg });
      }

      const ai = getAiClient(lang);
      const dateRef = todayStr || new Date().toISOString().slice(0, 10);

      const prompt =
        `You are the NEXOS personal assistant. This photo shows a personal note from a notebook, journal, sheet, or board. Today's date: ${dateRef}. ` +
        `1) Accurately transcribe the text into transcribedText and write a concise noteTitle and summary in ${LANG_NAMES[lang]}. ` +
        `2) Extract concrete draft items if present: tasks (leave date empty "" if unspecified so it goes to Inbox), calendar events, financial transactions, habits, and goals. ` +
        `For financial items, match against expense categories [${expenseCats.join(', ')}] and income categories [${incomeCats.join(', ')}]; if none fits, propose a new one in ${LANG_NAMES[lang]} and set isNewCategory=true. ` +
        `Return empty arrays [] for categories with no items.`;

      const response = await generateWithFallback(ai, {
        contents: {
          parts: [
            { inlineData: { data: base64Data, mimeType } },
            { text: prompt },
          ],
        },
        config: {
          systemInstruction: getSystemToneInstruction(lang),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              noteTitle: { type: Type.STRING },
              transcribedText: { type: Type.STRING },
              date: { type: Type.STRING },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    date: { type: Type.STRING },
                    time: { type: Type.STRING },
                    duration: { type: Type.INTEGER },
                    priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                    desc: { type: Type.STRING },
                  },
                  required: ['title', 'date', 'priority', 'desc'],
                },
              },
              events: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    date: { type: Type.STRING },
                    time: { type: Type.STRING },
                    endTime: { type: Type.STRING },
                    description: { type: Type.STRING },
                    color: { type: Type.STRING, enum: ['blue', 'emerald', 'amber', 'purple', 'rose'] },
                  },
                  required: ['title', 'date', 'time', 'description', 'color'],
                },
              },
              transactions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    amount: { type: Type.NUMBER },
                    currency: { type: Type.STRING, enum: ['UAH', 'USD', 'EUR', 'PLN', 'GBP'] },
                    type: { type: Type.STRING, enum: ['income', 'expense'] },
                    category: { type: Type.STRING },
                    isNewCategory: { type: Type.BOOLEAN },
                    categoryEmoji: { type: Type.STRING },
                    suggestedCategoryLimit: { type: Type.NUMBER },
                    date: { type: Type.STRING },
                  },
                  required: ['title', 'amount', 'currency', 'type', 'category', 'isNewCategory', 'date'],
                },
              },
              habits: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    icon: { type: Type.STRING },
                  },
                  required: ['name', 'icon'],
                },
              },
              goals: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    deadline: { type: Type.STRING },
                    steps: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          deadline: { type: Type.STRING },
                          comment: { type: Type.STRING },
                        },
                        required: ['title'],
                      },
                    },
                  },
                  required: ['title', 'deadline', 'steps'],
                },
              },
            },
            required: ['summary', 'noteTitle', 'transcribedText', 'date', 'tasks', 'events', 'transactions', 'habits', 'goals'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text, lang));
    } catch (err) {
      return handleAiError(res, err, lang);
    }
  });

  // 4. Глибокий AI-аналіз системи (без штучних оцінок успішності чи HealthScore)
  app.post('/api/ai/audit', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { summary } = req.body as { summary?: unknown; language?: string };
      if (!summary) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noSnapshot });
      }

      const ai = getAiClient(lang);

      const response = await generateWithFallback(ai, {
        contents: JSON.stringify(summary),
        config: {
          systemInstruction:
            `${getSystemToneInstruction(lang)} ` +
            'You are a thoughtful personal systems and resource analyst inside NEXOS Evolution. ' +
            'Only analyze the categories actually provided in the user snapshot (do not fabricate missing areas if the user restricted AI privacy access). ' +
            'Do NOT output an artificial life score, healthScore, or arbitrary human success rating. ' +
            'Provide practical observations anchored strictly in provided data: (1) executiveSummary, (2) criticalPoints (real signals of overdue work, schedule overload, habit drop, or budget variance), (3) budgetOptimizations if financial data is present, (4) planningImprovements, (5) actionPlan7Days, (6) historicalAnalysis comparing periods, (7) systemProposals, (8) strategicDirections, (9) crossAreaInsights (connections across life areas, resources, and unfinished ideas), and (10) citedNotes whenever personal notes informed a point.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: { type: Type.STRING, description: `Executive overview (3-4 calm factual sentences) in ${LANG_NAMES[lang]}` },
              criticalPoints: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    area: { type: Type.STRING, enum: ['finance', 'tasks', 'habits', 'strategy', 'notes'] },
                    severity: { type: Type.STRING, enum: ['critical', 'warning', 'info'] },
                    details: { type: Type.STRING },
                    action: { type: Type.STRING },
                  },
                  required: ['title', 'area', 'severity', 'details', 'action'],
                },
              },
              budgetOptimizations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: { type: Type.STRING },
                    currentSpent: { type: Type.NUMBER },
                    currentLimit: { type: Type.NUMBER },
                    recommendedLimit: { type: Type.NUMBER },
                    reason: { type: Type.STRING },
                    potentialMonthlySaving: { type: Type.NUMBER },
                  },
                  required: ['category', 'currentSpent', 'currentLimit', 'recommendedLimit', 'reason', 'potentialMonthlySaving'],
                },
              },
              planningImprovements: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    area: { type: Type.STRING },
                    issue: { type: Type.STRING },
                    suggestion: { type: Type.STRING },
                    expectedImpact: { type: Type.STRING },
                  },
                  required: ['area', 'issue', 'suggestion', 'expectedImpact'],
                },
              },
              actionPlan7Days: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              historicalAnalysis: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              systemProposals: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              crossAreaInsights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              citedNotes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                  },
                  required: ['title'],
                },
              },
              strategicDirections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    horizon: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                    actions: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['title', 'horizon', 'rationale', 'actions'],
                },
              },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                    type: { type: Type.STRING, enum: ['productivity', 'finance', 'health', 'strategy'] },
                    actionPath: { type: Type.STRING, enum: ['/', '/planner', '/notes', '/finance', '/strategy', '/analytics'] },
                  },
                  required: ['title', 'description', 'priority', 'type', 'actionPath'],
                },
              },
            },
            required: [
              'executiveSummary',
              'criticalPoints',
              'budgetOptimizations',
              'planningImprovements',
              'actionPlan7Days',
              'historicalAnalysis',
              'systemProposals',
              'strategicDirections',
              'recommendations',
            ],
          },
        },
      });

      const parsed = parseJsonSafe<Record<string, unknown>>(response.text, lang);
      return res.json({
        ...parsed,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      return handleAiError(res, err, lang);
    }
  });

  // 5. Декомпозиція цілі через AI (повертає чернетки для погодження користувачем)
  app.post('/api/ai/strategy', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { goalTitle, desiredResult, lifeArea, deadline, vision, existingSteps = [], existingHabits = [], notesContext = [], todayStr } = req.body as {
        goalTitle?: string;
        desiredResult?: string;
        lifeArea?: string;
        deadline?: string;
        vision?: string;
        existingSteps?: string[];
        existingHabits?: string[];
        notesContext?: { id?: number; date?: string; title: string; content: string }[];
        todayStr?: string;
        language?: string;
      };

      if (!goalTitle) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noGoalTitle });
      }

      const ai = getAiClient(lang);
      const dateRef = todayStr || new Date().toISOString().slice(0, 10);

      const prompt =
        `Today: ${dateRef}. Life area: "${lifeArea || 'Personal'}". Goal: "${goalTitle}". Desired result: "${desiredResult || 'not specified'}". ` +
        `Deadline: ${deadline || 'not set'}. User vision: "${vision || 'not set'}". ` +
        `Existing steps: [${existingSteps.join('; ') || 'none'}]. ` +
        `Existing user habits: [${existingHabits.join(', ') || 'none'}]. ` +
        `Recent notes permitted for context: ${notesContext.length ? JSON.stringify(notesContext.slice(0, 5)) : 'none'}. ` +
        `Propose 3 distinct strategic approaches (Intensive Sprint, Balanced Rhythm, Steady Sustainable), each containing: approach name, pace, brief summary, 3-4 concrete steps, 3-4 actionable draft tasks (leave date="" unless a specific milestone date is truly helpful, so tasks don't clutter Today automatically), 1 optional supportive suggestedHabit, and 1 optional suggestedFinanceGoal (target=0 if non-financial). ` +
        `Also suggest a clear immediate nextAction sentence.`;

      const response = await generateWithFallback(ai, {
        contents: prompt,
        config: {
          systemInstruction: getSystemToneInstruction(lang),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              advice: { type: Type.STRING },
              nextAction: { type: Type.STRING },
              approaches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    pace: { type: Type.STRING, enum: ['intensive', 'balanced', 'steady'] },
                    summary: { type: Type.STRING },
                    steps: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          deadline: { type: Type.STRING },
                          comment: { type: Type.STRING },
                        },
                        required: ['title', 'deadline', 'comment'],
                      },
                    },
                    tasks: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          date: { type: Type.STRING },
                          time: { type: Type.STRING },
                          duration: { type: Type.INTEGER },
                          priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                          desc: { type: Type.STRING },
                        },
                        required: ['title', 'date', 'time', 'duration', 'priority', 'desc'],
                      },
                    },
                    suggestedHabit: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        icon: { type: Type.STRING },
                      },
                      required: ['name', 'icon'],
                    },
                    suggestedFinanceGoal: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        target: { type: Type.NUMBER },
                        kind: { type: Type.STRING, enum: ['piggybank', 'reserve', 'cushion'] },
                        icon: { type: Type.STRING },
                      },
                      required: ['title', 'target', 'kind', 'icon'],
                    },
                  },
                  required: ['name', 'pace', 'summary', 'steps', 'tasks'],
                },
              },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    deadline: { type: Type.STRING },
                    comment: { type: Type.STRING },
                  },
                  required: ['title', 'deadline', 'comment'],
                },
              },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    date: { type: Type.STRING },
                    time: { type: Type.STRING },
                    duration: { type: Type.INTEGER },
                    priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                    desc: { type: Type.STRING },
                  },
                  required: ['title', 'date', 'time', 'duration', 'priority', 'desc'],
                },
              },
            },
            required: ['advice', 'approaches', 'steps', 'tasks'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text, lang));
    } catch (err) {
      return handleAiError(res, err, lang);
    }
  });

  // 6. Оптимізація розкладу дня в Планері
  app.post('/api/ai/planner', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { dateStr, payload } = req.body as {
        dateStr?: string;
        payload?: unknown;
        language?: string;
      };

      if (!dateStr || !payload) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noPlannerData });
      }

      const ai = getAiClient(lang);

      const response = await generateWithFallback(ai, {
        contents:
          `Analyze the schedule for ${dateStr}. Explain priority choices clearly, identify real minute/hour overload or free slots, and suggest optional tasks/event blocks for user review (never assume automatic changes):\n` +
          JSON.stringify(payload),
        config: {
          systemInstruction: getSystemToneInstruction(lang),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              advice: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              suggestedTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    time: { type: Type.STRING },
                    duration: { type: Type.INTEGER },
                    priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                    desc: { type: Type.STRING },
                  },
                  required: ['title', 'time', 'duration', 'priority', 'desc'],
                },
              },
              suggestedEvents: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    time: { type: Type.STRING },
                    endTime: { type: Type.STRING },
                    description: { type: Type.STRING },
                    color: { type: Type.STRING, enum: ['blue', 'emerald', 'amber', 'purple', 'rose'] },
                  },
                  required: ['title', 'time', 'endTime', 'description', 'color'],
                },
              },
            },
            required: ['summary', 'advice', 'suggestedTasks', 'suggestedEvents'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text, lang));
    } catch (err) {
      return handleAiError(res, err, lang);
    }
  });

  // 7. Оптимізація бюджету та витрат у Фінансах
  app.post('/api/ai/finance', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { params } = req.body as { params?: unknown; language?: string };
      if (!params) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noFinanceData });
      }

      const ai = getAiClient(lang);

      const response = await generateWithFallback(ai, {
        contents:
          `Analyze the user's finances based strictly on provided categories, accounts, and savings. Propose practical budget adjustments (use exact categoryId from input):\n` +
          JSON.stringify(params),
        config: {
          systemInstruction: getSystemToneInstruction(lang),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              tips: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              limitSuggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    categoryId: { type: Type.INTEGER },
                    categoryName: { type: Type.STRING },
                    currentLimit: { type: Type.NUMBER },
                    recommendedLimit: { type: Type.NUMBER },
                    reason: { type: Type.STRING },
                  },
                  required: ['categoryId', 'categoryName', 'currentLimit', 'recommendedLimit', 'reason'],
                },
              },
            },
            required: ['summary', 'tips', 'limitSuggestions'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text, lang));
    } catch (err) {
      return handleAiError(res, err, lang);
    }
  });

  // 8. Підсумки результатів дня через AI
  app.post('/api/ai/day-summary', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { dateStr, daySnapshot } = req.body as {
        dateStr?: string;
        daySnapshot?: unknown;
        language?: string;
      };

      if (!dateStr || !daySnapshot) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noDayData });
      }

      const ai = getAiClient(lang);

      const response = await generateWithFallback(ai, {
        contents:
          `Summarize the day's results for ${dateStr} based strictly on real user data provided below. Do not invent facts:\n` +
          JSON.stringify(daySnapshot),
        config: {
          systemInstruction: getSystemToneInstruction(lang),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              mood: { type: Type.STRING },
              content: { type: Type.STRING },
              highlights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              nextDayFocus: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['title', 'mood', 'content', 'highlights', 'nextDayFocus'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text, lang));
    } catch (err) {
      return handleAiError(res, err, lang);
    }
  });

  // 9. Контекстний AI-помічник та пошук по базі знань (з цитуванням джерел і чернетками дій для підтвердження)
  app.post('/api/ai/assistant', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { prompt, evolutionStage = 'organizer', context } = req.body as {
        prompt?: string;
        evolutionStage?: string;
        context?: unknown;
        language?: string;
      };

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noPrompt });
      }

      const ai = getAiClient(lang);

      const response = await generateWithFallback(ai, {
        contents:
          `User question/request: "${prompt.trim()}"\n` +
          `Current evolution stage: ${evolutionStage}\n` +
          `Permitted user context (respect privacy scopes strictly — only what is here):\n` +
          JSON.stringify(context || {}),
        config: {
          systemInstruction:
            `${getSystemToneInstruction(lang)} ` +
            `You are the NEXOS contextual assistant. Help the user organize their day, structure notes, prioritize work, spot unfinished ideas, or analyze permitted data according to their evolution stage (${evolutionStage}). ` +
            `If the answer draws from notes in context.knowledgeNotes or context.dayNotes, cite each note's exact numeric id and title in citedNotes[]. ` +
            `If proposing new tasks, calendar events, notes, or goals, put them inside proposedTasks / proposedEvents / proposedNotes / proposedGoals for user confirmation — never assume they are already saved. Keep proposed actions empty [] if the user is just asking a question.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              citedNotes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    excerpt: { type: Type.STRING },
                  },
                  required: ['id', 'title'],
                },
              },
              proposedTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    date: { type: Type.STRING },
                    time: { type: Type.STRING },
                    duration: { type: Type.INTEGER },
                    priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                    desc: { type: Type.STRING },
                  },
                  required: ['title', 'date', 'priority', 'desc'],
                },
              },
              proposedEvents: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    date: { type: Type.STRING },
                    time: { type: Type.STRING },
                    endTime: { type: Type.STRING },
                    description: { type: Type.STRING },
                    color: { type: Type.STRING, enum: ['blue', 'emerald', 'amber', 'purple', 'rose'] },
                  },
                  required: ['title', 'date', 'time', 'description', 'color'],
                },
              },
              proposedNotes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    content: { type: Type.STRING },
                    date: { type: Type.STRING },
                  },
                  required: ['title', 'content', 'date'],
                },
              },
              proposedGoals: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    deadline: { type: Type.STRING },
                    steps: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          deadline: { type: Type.STRING },
                          comment: { type: Type.STRING },
                        },
                        required: ['title'],
                      },
                    },
                  },
                  required: ['title', 'deadline', 'steps'],
                },
              },
            },
            required: ['answer', 'citedNotes', 'proposedTasks', 'proposedEvents', 'proposedNotes', 'proposedGoals'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text, lang));
    } catch (err) {
      return handleAiError(res, err, lang);
    }
  });

  // 10. Інтерактивне спільне планування (навідні питання -> бачення -> правки людини)
  app.post('/api/ai/co-plan', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const {
        focusArea = 'general',
        phase = 'questions',
        initialIdea,
        questionAnswers = [],
        refinementMessage = '',
        currentDraft = null,
        conversationHistory = [],
        context = {},
      } = req.body as {
        focusArea?: 'general' | 'goal' | 'task' | 'plan' | 'habit' | 'finance';
        phase?: 'questions' | 'vision' | 'refine';
        initialIdea?: string;
        questionAnswers?: { question: string; answer: string }[];
        refinementMessage?: string;
        currentDraft?: unknown;
        conversationHistory?: { role: 'user' | 'ai'; text: string }[];
        context?: Record<string, unknown>;
        language?: string;
      };

      const cleanIdea = (initialIdea || '').trim();
      const cleanRefinement = (refinementMessage || '').trim();
      if (!cleanIdea && !cleanRefinement) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noPrompt });
      }

      const ai = getAiClient(lang);

      const phaseGuidance =
        phase === 'questions'
          ? `PHASE = "questions". Do NOT build the final full plan yet unless the user explicitly provided every exact detail. ` +
            `Ask 2 to 4 concrete, insightful, non-generic guiding questions tailored to focusArea="${focusArea}" and the user's goal/idea (e.g., realistic time per week, deadline/horizon, constraints, desired financial targets/limits, or links to existing goals/notes). ` +
            `For each question, provide 2 to 4 concise clickable quick-answer options PLUS allow free-form typing. Return phase="questions", empty visionSummary="", and empty arrays inside draft.`
          : phase === 'refine'
            ? `PHASE = "refine". The user has reviewed the previous draft/vision (and may have directly edited fields in currentDraft) AND wrote feedback/corrections in refinementMessage. ` +
              `Carefully incorporate BOTH any direct user edits in currentDraft AND the written instructions in refinementMessage. ` +
              `Return phase="vision", explain calmly in assistantMessage what was adjusted, update visionSummary and draft accordingly, and return empty questions=[] unless a critical ambiguity remains.`
            : `PHASE = "vision". Synthesize the user's initial idea plus all questionAnswers into a practical, calm, structured vision & concrete draft items in draft (only populate relevant item arrays for focusArea="${focusArea}" and user needs; leave unused arrays as []). ` +
              `Tasks without an explicit day should have date="" so they land cleanly in Inbox; tasks meant for specific days get YYYY-MM-DD; schedule blocks go to events; habits use daily/weekly_target/selected_days; financial reserves go to savingsGoals and monthly spending targets go to budgetSuggestions; knowledge briefs or checklists can go into notes (with optional linkToGoalTitle/linkToTaskTitle/linkToEventTitle if linked, or empty strings for standalone notes). Return phase="vision" and questions=[].`;

      const response = await generateWithFallback(ai, {
        contents: JSON.stringify({
          focusArea,
          phase,
          initialIdea: cleanIdea,
          questionAnswers,
          refinementMessage: cleanRefinement,
          currentDraft,
          conversationHistory: conversationHistory.slice(-8),
          userContext: context,
        }),
        config: {
          systemInstruction:
            `${getSystemToneInstruction(lang)} ` +
            `You are the NEXOS Collaborative Life & Planning Partner. Instead of blindly guessing, you co-create realistic plans, goals, tasks, habits, notes, and financial indicators with the user through calm dialogue. ` +
            phaseGuidance,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              phase: { type: Type.STRING, enum: ['questions', 'vision'] },
              assistantMessage: { type: Type.STRING },
              visionSummary: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    hint: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['id', 'question', 'options'],
                },
              },
              draft: {
                type: Type.OBJECT,
                properties: {
                  goals: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        lifeAreaId: { type: Type.STRING },
                        deadline: { type: Type.STRING },
                        nextAction: { type: Type.STRING },
                        steps: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            properties: {
                              title: { type: Type.STRING },
                              deadline: { type: Type.STRING },
                              comment: { type: Type.STRING },
                            },
                            required: ['title'],
                          },
                        },
                      },
                      required: ['title', 'deadline', 'steps'],
                    },
                  },
                  tasks: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        date: { type: Type.STRING, description: 'YYYY-MM-DD or empty string for Inbox' },
                        time: { type: Type.STRING },
                        duration: { type: Type.INTEGER },
                        priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                        desc: { type: Type.STRING },
                        linkToGoalTitle: { type: Type.STRING },
                      },
                      required: ['title', 'date', 'priority', 'desc'],
                    },
                  },
                  events: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        date: { type: Type.STRING },
                        time: { type: Type.STRING },
                        endTime: { type: Type.STRING },
                        description: { type: Type.STRING },
                      },
                      required: ['title', 'date', 'time', 'description'],
                    },
                  },
                  habits: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        icon: { type: Type.STRING },
                        scheduleType: { type: Type.STRING, enum: ['daily', 'weekly_target', 'selected_days'] },
                        weeklyTarget: { type: Type.INTEGER },
                        daysOfWeek: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                        linkToGoalTitle: { type: Type.STRING },
                      },
                      required: ['name', 'icon', 'scheduleType'],
                    },
                  },
                  notes: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        category: {
                          type: Type.STRING,
                          enum: ['quick', 'work', 'idea', 'research', 'meeting', 'decision', 'reference'],
                        },
                        content: { type: Type.STRING },
                        tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                        linkToGoalTitle: { type: Type.STRING },
                        linkToTaskTitle: { type: Type.STRING },
                        linkToEventTitle: { type: Type.STRING },
                      },
                      required: ['title', 'category', 'content'],
                    },
                  },
                  savingsGoals: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        target: { type: Type.NUMBER },
                        deadline: { type: Type.STRING },
                      },
                      required: ['title', 'target'],
                    },
                  },
                  budgetSuggestions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        categoryName: { type: Type.STRING },
                        type: { type: Type.STRING, enum: ['income', 'expense'] },
                        recommendedLimit: { type: Type.NUMBER },
                        reason: { type: Type.STRING },
                      },
                      required: ['categoryName', 'type', 'recommendedLimit', 'reason'],
                    },
                  },
                },
                required: ['goals', 'tasks', 'events', 'habits', 'notes', 'savingsGoals', 'budgetSuggestions'],
              },
            },
            required: ['phase', 'assistantMessage', 'visionSummary', 'questions', 'draft'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text, lang));
    } catch (err) {
      return handleAiError(res, err, lang);
    }
  });

  // 11. AI-документування та налаштування нотаток з диктування або сирого тексту
  app.post('/api/ai/note-structure', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const {
        rawText,
        todayStr,
        existingTags = [],
        existingGoals = [],
        existingTasks = [],
        existingEvents = [],
      } = req.body as {
        rawText?: string;
        todayStr?: string;
        existingTags?: string[];
        existingGoals?: { id: number; title: string }[];
        existingTasks?: { id: number; title: string; date?: string }[];
        existingEvents?: { id: number; title: string; date: string }[];
        language?: string;
      };

      const cleanRaw = (rawText || '').trim();
      if (!cleanRaw) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noPrompt });
      }

      const ai = getAiClient(lang);

      const response = await generateWithFallback(ai, {
        contents: JSON.stringify({
          todayStr: todayStr || new Date().toISOString().slice(0, 10),
          rawText: cleanRaw,
          existingTags: existingTags.slice(0, 30),
          existingGoals: existingGoals.slice(0, 20),
          existingTasks: existingTasks.slice(0, 30),
          existingEvents: existingEvents.slice(0, 25),
        }),
        config: {
          systemInstruction:
            `${getSystemToneInstruction(lang)} ` +
            `You are the NEXOS Knowledge Architect. The user dictated or quickly typed raw thoughts for a note. ` +
            `1) Clean up speech artifacts, punctuation, and sentence breaks in cleanedTranscript without losing meaning. ` +
            `2) Explain in setupRecommendation (2-3 calm sentences) the best category, tags, checklist, and any relevant system links from the provided existingGoals/existingTasks/existingEvents. ` +
            `3) Propose 3 distinct, genuinely useful documentation variants in variants[] (for example: "Структурований конспект", "План дій і рішення", "Короткі тези / Довідник" in the user's language) so the user can choose the best format and configuration. ` +
            `For each variant, provide: a crisp id, styleName, short description of when this format fits, title, category (one of quick, work, idea, research, meeting, decision, reference), cleanly structured Markdown content (with headings/bullets), 2-5 concise lowercase tags (reusing matching existingTags when appropriate), concrete checklist[] items if any actions exist (or []), and suggestedGoalIds / suggestedTaskIds / suggestedEventIds using ONLY exact numeric IDs from the provided context when genuinely relevant (otherwise []).`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cleanedTranscript: { type: Type.STRING },
              setupRecommendation: { type: Type.STRING },
              variants: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    styleName: { type: Type.STRING },
                    description: { type: Type.STRING },
                    title: { type: Type.STRING },
                    category: {
                      type: Type.STRING,
                      enum: ['quick', 'work', 'idea', 'research', 'meeting', 'decision', 'reference'],
                    },
                    content: { type: Type.STRING },
                    tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                    checklist: { type: Type.ARRAY, items: { type: Type.STRING } },
                    suggestedGoalIds: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                    suggestedTaskIds: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                    suggestedEventIds: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                  },
                  required: [
                    'id',
                    'styleName',
                    'description',
                    'title',
                    'category',
                    'content',
                    'tags',
                    'checklist',
                    'suggestedGoalIds',
                    'suggestedTaskIds',
                    'suggestedEventIds',
                  ],
                },
              },
            },
            required: ['cleanedTranscript', 'setupRecommendation', 'variants'],
          },
        },
      });

      return res.json(parseJsonSafe(response.text, lang));
    } catch (err) {
      return handleAiError(res, err, lang);
    }
  });



  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'Not found' });
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        return res.sendFile(indexFile);
      }
      return res.status(404).send('Build not found');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `NEXOS server listening on http://0.0.0.0:${PORT} (env=${SERVER_ENV}, firebaseProject=${FIREBASE_PROJECT_ID || 'unset'} via ${FIREBASE_PROJECT_ID_SOURCE})`
    );
  });
}

// Start server only when executed directly (avoid starting server if imported in Vitest)
const isDirectExecution =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  /server\.(ts|js|mjs)$/i.test(process.argv[1]);

if (isDirectExecution) {
  createApp().catch(err => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
