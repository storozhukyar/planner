import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';
import { Type } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';

try {
  process.loadEnvFile?.();
} catch {
  // .env file is optional when secrets are injected via environment variables
}

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL?.trim() || 'gemini-3.5-flash-lite';
function resolveFirebaseProjectId(): string {
  const direct =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim();
  if (direct) return direct;
  if (process.env.FIREBASE_CONFIG) {
    try {
      const parsed = JSON.parse(process.env.FIREBASE_CONFIG) as { projectId?: string };
      if (parsed.projectId?.trim()) return parsed.projectId.trim();
    } catch {
      // ignore invalid FIREBASE_CONFIG JSON
    }
  }
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      if (raw.projectId?.trim()) return raw.projectId.trim();
    }
  } catch {
    // ignore file read/parse issues
  }
  return '';
}

const FIREBASE_PROJECT_ID = resolveFirebaseProjectId();
const FIREBASE_DATABASE_ID = process.env.FIREBASE_DATABASE_ID?.trim() || '(default)';
const ALLOWED_EMAILS = (process.env.ALLOWED_EMAILS || '')
  .split(',')
  .map(e => e.trim().toLowerCase())
  .filter(Boolean);

type AIStyle =
  | 'friendly'
  | 'aggressive'
  | 'instructive'
  | 'analytical'
  | 'conversational'
  | 'gopstop'
  | 'director';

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
  aiFailed: string;
  emptyText: string;
  noReceiptImg: string;
  noNoteImg: string;
  noSnapshot: string;
  noGoalTitle: string;
  noPlannerData: string;
  noFinanceData: string;
  noDayData: string;
}> = {
  uk: {
    missingKey: 'Не налаштовано ключ GEMINI_API_KEY. Додайте його в панелі Settings → Secrets (або у локальний .env).',
    missingFirebaseProject: 'На сервері не задано FIREBASE_PROJECT_ID для перевірки входу Firebase. Додайте змінну FIREBASE_PROJECT_ID у Settings → Secrets (або налаштування середовища хостингу).',
    emptyModel: 'Модель повернула порожню відповідь.',
    invalidKey: 'Ключ GEMINI_API_KEY недійсний або не має доступу. Перевірте значення у Settings → Secrets.',
    quotaExceeded: 'Перевищено ліміт запитів Gemini API (429). Спробуйте трохи пізніше або перевірте квоту ключа.',
    modelUnavailable: 'Модель ШІ недоступна',
    aiFailed: 'Не вдалося отримати відповідь від ШІ',
    emptyText: 'Порожній текст для аналізу.',
    noReceiptImg: 'Не передано зображення чеку.',
    noNoteImg: 'Не передано фото нотатки.',
    noSnapshot: 'Не передано знімок системи для аудиту.',
    noGoalTitle: 'Не вказано назву цілі.',
    noPlannerData: 'Не передано дані планера.',
    noFinanceData: 'Не передано фінансові дані.',
    noDayData: 'Не передано дані дня для підсумку.',
  },
  en: {
    missingKey: 'GEMINI_API_KEY is not configured. Please add it in Settings → Secrets (or local .env).',
    missingFirebaseProject: 'FIREBASE_PROJECT_ID is not configured on the server to verify Firebase sign-in. Add FIREBASE_PROJECT_ID in Settings → Secrets (or server env vars).',
    emptyModel: 'The AI model returned an empty response.',
    invalidKey: 'GEMINI_API_KEY is invalid or lacks permissions. Check Settings → Secrets.',
    quotaExceeded: 'AI API rate limit exceeded (429). Try again shortly or check your key quota.',
    modelUnavailable: 'AI model is unavailable',
    aiFailed: 'Failed to get AI response',
    emptyText: 'Empty text provided for analysis.',
    noReceiptImg: 'No receipt image provided.',
    noNoteImg: 'No note photo provided.',
    noSnapshot: 'System snapshot not provided for audit.',
    noGoalTitle: 'Goal title is required.',
    noPlannerData: 'Planner data not provided.',
    noFinanceData: 'Financial data not provided.',
    noDayData: 'Day data not provided for summary.',
  },
  pl: {
    missingKey: 'Klucz GEMINI_API_KEY nie jest skonfigurowany. Dodaj go w Settings → Secrets.',
    missingFirebaseProject: 'Na serwerze nie skonfigurowano FIREBASE_PROJECT_ID do weryfikacji logowania Firebase. Dodaj FIREBASE_PROJECT_ID w Settings → Secrets.',
    emptyModel: 'Model AI zwrócił pustą odpowiedź.',
    invalidKey: 'Klucz GEMINI_API_KEY jest nieprawidłowy lub nie ma uprawnień.',
    quotaExceeded: 'Przekroczono limit zapytań API (429). Spróbuj ponownie za chwilę.',
    modelUnavailable: 'Model AI jest niedostępny',
    aiFailed: 'Nie udało się uzyskać odpowiedzi AI',
    emptyText: 'Pusty tekst do analizy.',
    noReceiptImg: 'Nie przesłano zdjęcia paragonu.',
    noNoteImg: 'Nie przesłano zdjęcia notatki.',
    noSnapshot: 'Nie przesłano danych systemu do audytu.',
    noGoalTitle: 'Nie podano nazwy celu.',
    noPlannerData: 'Nie przesłano danych planera.',
    noFinanceData: 'Nie przesłano danych finansowych.',
    noDayData: 'Nie przesłano danych dnia do podsumowania.',
  },
  de: {
    missingKey: 'GEMINI_API_KEY ist nicht konfiguriert. Bitte in Settings → Secrets hinzufügen.',
    missingFirebaseProject: 'FIREBASE_PROJECT_ID ist auf dem Server nicht zur Prüfung der Firebase-Anmeldung konfiguriert. Bitte in Settings → Secrets hinzufügen.',
    emptyModel: 'Das KI-Modell hat eine leere Antwort zurückgegeben.',
    invalidKey: 'GEMINI_API_KEY ist ungültig oder hat keine Berechtigung.',
    quotaExceeded: 'API-Anfragelimit überschritten (429). Bitte später erneut versuchen.',
    modelUnavailable: 'KI-Modell nicht verfügbar',
    aiFailed: 'KI-Antwort konnte nicht abgerufen werden',
    emptyText: 'Kein Text zur Analyse übergeben.',
    noReceiptImg: 'Kein Belegbild übergeben.',
    noNoteImg: 'Kein Notizfoto übergeben.',
    noSnapshot: 'Systemdaten für Audit fehlen.',
    noGoalTitle: 'Zieltitel fehlt.',
    noPlannerData: 'Planer-Daten fehlen.',
    noFinanceData: 'Finanzdaten fehlen.',
    noDayData: 'Tagesdaten für Zusammenfassung fehlen.',
  },
  fr: {
    missingKey: 'La clé GEMINI_API_KEY n’est pas configurée. Ajoutez-la dans Settings → Secrets.',
    missingFirebaseProject: 'FIREBASE_PROJECT_ID n’est pas configuré sur le serveur pour vérifier la connexion Firebase. Ajoutez FIREBASE_PROJECT_ID dans Settings → Secrets.',
    emptyModel: 'Le modèle IA a renvoyé une réponse vide.',
    invalidKey: 'La clé GEMINI_API_KEY est invalide ou n’a pas accès.',
    quotaExceeded: 'Limite de requêtes API dépassée (429). Réessayez plus tard.',
    modelUnavailable: 'Modèle IA indisponible',
    aiFailed: 'Impossible d’obtenir une réponse IA',
    emptyText: 'Texte vide à analyser.',
    noReceiptImg: 'Aucune image de reçu fournie.',
    noNoteImg: 'Aucune photo de note fournie.',
    noSnapshot: 'Données système manquantes pour l’audit.',
    noGoalTitle: 'Titre de l’objectif manquant.',
    noPlannerData: 'Données du planificateur manquantes.',
    noFinanceData: 'Données financières manquantes.',
    noDayData: 'Données du jour manquantes.',
  },
  es: {
    missingKey: 'La clave GEMINI_API_KEY no está configurada. Agrégala en Settings → Secrets.',
    missingFirebaseProject: 'FIREBASE_PROJECT_ID no está configurado en el servidor para verificar el inicio de sesión de Firebase. Agrégalo en Settings → Secrets.',
    emptyModel: 'El modelo de IA devolvió una respuesta vacía.',
    invalidKey: 'La clave GEMINI_API_KEY no es válida o no tiene acceso.',
    quotaExceeded: 'Límite de solicitudes de la API excedido (429). Inténtalo más tarde.',
    modelUnavailable: 'Modelo de IA no disponible',
    aiFailed: 'No se pudo obtener respuesta de la IA',
    emptyText: 'Texto vacío para analizar.',
    noReceiptImg: 'No se envió imagen del recibo.',
    noNoteImg: 'No se envió foto de la nota.',
    noSnapshot: 'No se enviaron datos del sistema para la auditoría.',
    noGoalTitle: 'Falta el título del objetivo.',
    noPlannerData: 'Faltan los datos del planificador.',
    noFinanceData: 'Faltan los datos financieros.',
    noDayData: 'Faltan los datos del día para el resumen.',
  },
  ja: {
    missingKey: 'GEMINI_API_KEY が設定されていません。Settings → Secrets で追加してください。',
    missingFirebaseProject: 'サーバーに Firebase 認証検証用の FIREBASE_PROJECT_ID が設定されていません。Settings → Secrets で設定してください。',
    emptyModel: 'AIモデルから空の応答が返されました。',
    invalidKey: 'GEMINI_API_KEY が無効または権限がありません。',
    quotaExceeded: 'APIリクエスト上限 (429) に達しました。しばらくしてから再試行してください。',
    modelUnavailable: 'AIモデルは利用できません',
    aiFailed: 'AIの応答を取得できませんでした',
    emptyText: '分析するテキストが空です。',
    noReceiptImg: 'レシート画像が送信されていません。',
    noNoteImg: 'ノート写真が送信されていません。',
    noSnapshot: '監査用のシステムデータがありません。',
    noGoalTitle: '目標タイトルが指定されていません。',
    noPlannerData: 'プランナーデータがありません。',
    noFinanceData: '財務データがありません。',
    noDayData: '日のまとめ用データがありません。',
  },
  zh: {
    missingKey: '尚未配置 GEMINI_API_KEY。请在 Settings → Secrets 中添加。',
    missingFirebaseProject: '服务器未配置用于验证 Firebase 登录的 FIREBASE_PROJECT_ID。请在 Settings → Secrets 或服务器环境变量中添加。',
    emptyModel: 'AI 模型返回了空响应。',
    invalidKey: 'GEMINI_API_KEY 无效或没有访问权限。',
    quotaExceeded: '已超出 API 请求频率限制 (429)，请稍后再试。',
    modelUnavailable: 'AI 模型不可用',
    aiFailed: '获取 AI 响应失败',
    emptyText: '用于分析的文本为空。',
    noReceiptImg: '未提供小票图片。',
    noNoteImg: '未提供笔记照片。',
    noSnapshot: '未提供用于审计的系统数据。',
    noGoalTitle: '未填写目标名称。',
    noPlannerData: '未提供规划器数据。',
    noFinanceData: '未提供财务数据。',
    noDayData: '未提供当日总结数据。',
  },
};

const AI_STYLE_DIRECTIVES: Record<AIStyle, string> = {
  friendly:
    'Communication Tone: FRIENDLY. Write warmly, kindly, and encouragingly like a supportive partner who believes in the user.',
  aggressive:
    'Communication Tone: AGGRESSIVE. Write sharply, directly, and ruthlessly honest without coddling: push for immediate action and call out excuses cleanly (no profanity).',
  instructive:
    'Communication Tone: INSTRUCTIVE / MENTOR. Write like a wise mentor explaining cause-and-effect calmly with practical life and systems lessons.',
  analytical:
    'Communication Tone: ANALYTICAL. Write strictly, concisely, and structurally based on facts, figures, percentages, trends, and logic without fluff.',
  conversational:
    'Communication Tone: CONVERSATIONAL. Write naturally, lightly, and idiomatically as if chatting casually over coffee without stiff bureaucratese.',
  gopstop:
    'Communication Tone: STREET-SMART / BOLD SLANG. Use bold, witty, playful street-smart slang natural to the target language ("bro", sharp humor, straight talk), staying constructive and free of profanity.',
  director:
    'Communication Tone: EXECUTIVE DIRECTOR. Write like a strict CEO in a boardroom: crisp, authoritative, structured around KPIs, priorities, ownership, and execution.',
};

function getStyleDirective(aiStyle?: string, language?: unknown): string {
  const key = (aiStyle && aiStyle in AI_STYLE_DIRECTIVES ? aiStyle : 'friendly') as AIStyle;
  const lang = normalizeLang(language);
  const langLabel = LANG_NAMES[lang];
  return (
    `CRITICAL LANGUAGE RULE: Write ALL human-readable output text fields (summary, executiveSummary, advice, tips, reason, content, note, noteTitle, transcribedText, highlights, nextDayFocus, details, action, historicalAnalysis, systemProposals, rationale, titles, descriptions, and any newly proposed category name) strictly in ${langLabel}. Keep exact category names from the input lists verbatim when reusing an existing category, and strictly preserve the JSON schema keys, currency codes, and real numbers. ` +
    `${AI_STYLE_DIRECTIVES[key]}`
  );
}

class MissingApiKeyError extends Error {
  statusCode: number;
  constructor(message: string) {
    super(message);
    this.name = 'MissingApiKeyError';
    this.statusCode = 503;
  }
}

function getAiClient(lang: LangCode = 'uk'): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new MissingApiKeyError(SERVER_ERRORS[lang].missingKey);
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
  if (err instanceof MissingApiKeyError) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return res.status(403).json({
      error: dict.invalidKey,
    });
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return res.status(429).json({
      error: dict.quotaExceeded,
    });
  }
  if (msg.includes('NOT_FOUND') || msg.includes('404')) {
    return res.status(404).json({
      error: `${dict.modelUnavailable}: ${msg}`,
    });
  }
  return res.status(500).json({
    error: `${dict.aiFailed}: ${msg}`,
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
const RATE_MAX_REQUESTS = Math.max(5, Number(process.env.AI_RATE_LIMIT_PER_MIN) || 30);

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
    if (process.env.NODE_ENV !== 'production' || process.env.ALLOW_UNAUTH_LOCAL_DEV === 'true') {
      return next();
    }
    return res.status(503).json({
      error: dict.missingFirebaseProject,
    });
  }

  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match?.[1]?.trim();
  if (!idToken) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const decoded = await getAdminAuth(fbAdminApp).verifyIdToken(idToken);
    const email = (decoded.email || '').trim().toLowerCase();
    if (!email || !decoded.email_verified) {
      return res.status(403).json({ error: 'Verified email required' });
    }
    const allowed = await isEmailAllowed(email, idToken);
    if (!allowed) {
      return res.status(403).json({ error: 'Account is not in allowed list' });
    }
    req.authUid = decoded.uid;
    req.authEmail = email;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

function aiRateLimiter(req: AuthedRequest, res: Response, next: NextFunction) {
  const lang = normalizeLang((req.body as { language?: unknown } | undefined)?.language);
  const key = req.authUid || req.ip || 'anonymous';
  const result = checkRateLimit(key);
  if (!result.ok) {
    res.setHeader('Retry-After', String(result.retryAfterSec));
    return res.status(429).json({ error: SERVER_ERRORS[lang].quotaExceeded });
  }
  return next();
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
    const isModelMissing =
      (msg.includes('NOT_FOUND') || msg.includes('404') || msg.toLowerCase().includes('not found')) &&
      Boolean(FALLBACK_MODEL) &&
      FALLBACK_MODEL !== PRIMARY_MODEL;
    if (!isModelMissing) {
      throw err;
    }
    return await ai.models.generateContent({
      ...params,
      model: FALLBACK_MODEL,
    });
  }
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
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
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      authEnforced: Boolean(fbAdminApp),
      primaryModel: PRIMARY_MODEL,
    });
  });

  app.use('/api/ai', requireAiAuth, aiRateLimiter);

  // 1. Парсер природної мови / голосу
  app.post('/api/ai/parse', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { text, expenseCats = [], incomeCats = [], todayStr, notesContext = [], aiStyle } = req.body as {
        text?: string;
        expenseCats?: string[];
        incomeCats?: string[];
        todayStr?: string;
        notesContext?: { date: string; title: string; content: string }[];
        aiStyle?: string;
        language?: string;
      };

      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].emptyText });
      }

      const ai = getAiClient(lang);
      const dateRef = todayStr || new Date().toISOString().slice(0, 10);
      const notesHint = notesContext.length
        ? ` Recent user notes for context: ${JSON.stringify(notesContext.slice(0, 5))}.`
        : '';

      const response = await generateWithFallback(ai, {
        contents: text.trim(),
        config: {
          systemInstruction:
            `${getStyleDirective(aiStyle, lang)} ` +
            `You are the NEXOS personal strategic planner assistant. Today's date: ${dateRef}. ` +
            `Parse the user's free-form input into structured items: tasks, calendar events, financial transactions (income/expense), habits, strategic goals with steps, and personal notes. ` +
            `Existing expense categories: [${expenseCats.join(', ') || 'Uncategorized'}]. ` +
            `Existing income categories: [${incomeCats.join(', ') || 'Other income'}]. ` +
            `For each transaction: if an existing category fits, reuse its exact name from the list above and set isNewCategory=false; if no existing category fits, invent a concise appropriate category name in ${LANG_NAMES[lang]}, set isNewCategory=true, pick a categoryEmoji, and suggest a reasonable monthly limit in UAH (suggestedCategoryLimit, 0 for income). ` +
            `If multiple purchased items are mentioned, list them in items[]. Currency must be UAH, USD, EUR, PLN, or GBP (default UAH). ` +
            `If no date is mentioned, use ${dateRef}. Return only relevant items and leave empty arrays [].${notesHint}`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING, description: `Short summary of parsed items in ${LANG_NAMES[lang]}` },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    date: { type: Type.STRING, description: 'Дата у форматі YYYY-MM-DD' },
                    time: { type: Type.STRING, description: 'Час у форматі HH:MM або порожній рядок' },
                    duration: { type: Type.INTEGER, description: 'Тривалість у хвилинах (15..240)' },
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
                    date: { type: Type.STRING, description: 'Дата YYYY-MM-DD' },
                    time: { type: Type.STRING, description: 'Початок HH:MM' },
                    endTime: { type: Type.STRING, description: 'Кінець HH:MM або порожній рядок' },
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
                    amount: { type: Type.NUMBER, description: 'Позитивна сума' },
                    currency: { type: Type.STRING, enum: ['UAH', 'USD', 'EUR', 'PLN', 'GBP'] },
                    type: { type: Type.STRING, enum: ['income', 'expense'] },
                    category: { type: Type.STRING },
                    isNewCategory: { type: Type.BOOLEAN },
                    categoryEmoji: { type: Type.STRING },
                    suggestedCategoryLimit: { type: Type.NUMBER },
                    date: { type: Type.STRING, description: 'Дата YYYY-MM-DD' },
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
                    icon: { type: Type.STRING, description: 'Один відповідний emoji' },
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
                    deadline: { type: Type.STRING, description: 'Місяць у форматі YYYY-MM або порожній рядок' },
                    steps: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          deadline: { type: Type.STRING, description: 'YYYY-MM-DD або порожній рядок' },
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

  // 2. Сканер чеків по фото (деталізований + пропозиція нової категорії)
  app.post('/api/ai/receipt', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { base64Data, mimeType, expenseCats = [], todayStr, aiStyle } = req.body as {
        base64Data?: string;
        mimeType?: string;
        expenseCats?: string[];
        todayStr?: string;
        aiStyle?: string;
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
        `If none fits well, propose a new concise category in ${LANG_NAMES[lang]}, set isNewCategory=true, pick a categoryEmoji, and suggest a monthly limit (suggestedCategoryLimit). If an existing category fits, return its exact name from the list above and isNewCategory=false. ` +
        `All text descriptions, title, note, and any new category name MUST be written in ${LANG_NAMES[lang]}.`;

      const response = await generateWithFallback(ai, {
        contents: {
          parts: [
            { inlineData: { data: base64Data, mimeType } },
            { text: prompt },
          ],
        },
        config: {
          systemInstruction: getStyleDirective(aiStyle, lang),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              merchant: { type: Type.STRING, description: 'Store, cafe, or service name' },
              title: { type: Type.STRING, description: `Short clear expense title in ${LANG_NAMES[lang]}` },
              totalAmount: { type: Type.NUMBER, description: 'Total amount paid as a number' },
              currency: { type: Type.STRING, enum: ['UAH', 'USD', 'EUR', 'PLN', 'GBP'] },
              date: { type: Type.STRING, description: 'Receipt date YYYY-MM-DD (fallback today)' },
              category: { type: Type.STRING, description: 'Category name (existing exact or newly proposed)' },
              isNewCategory: { type: Type.BOOLEAN, description: 'true if no existing category matched' },
              categoryEmoji: { type: Type.STRING, description: 'Emoji for the new category' },
              suggestedCategoryLimit: { type: Type.NUMBER, description: 'Suggested monthly limit in UAH' },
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
              note: { type: Type.STRING, description: `Short recognition note in ${LANG_NAMES[lang]}` },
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

  // 3. Сканер особистих нотаток із блокнота / записника по фото
  app.post('/api/ai/note-photo', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { base64Data, mimeType, expenseCats = [], incomeCats = [], todayStr, aiStyle } = req.body as {
        base64Data?: string;
        mimeType?: string;
        expenseCats?: string[];
        incomeCats?: string[];
        todayStr?: string;
        aiStyle?: string;
        language?: string;
      };

      if (!base64Data || !mimeType) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noNoteImg });
      }

      const ai = getAiClient(lang);
      const dateRef = todayStr || new Date().toISOString().slice(0, 10);

      const prompt =
        `You are the NEXOS personal planner assistant. This photo shows a personal note from a notebook, journal, sheet, or board. Today's date: ${dateRef}. ` +
        `1) Accurately transcribe the text into transcribedText and write a concise noteTitle and summary in ${LANG_NAMES[lang]}. ` +
        `2) Extract concrete actionable items if present: tasks, calendar events, financial transactions, habits, and strategic goals. ` +
        `For financial items, match against expense categories [${expenseCats.join(', ')}] and income categories [${incomeCats.join(', ')}]; if none fits, propose a new one in ${LANG_NAMES[lang]} and set isNewCategory=true. ` +
        `Return empty arrays [] for categories with no items. All generated descriptions, summaries, and extracted titles MUST be in ${LANG_NAMES[lang]}.`;

      const response = await generateWithFallback(ai, {
        contents: {
          parts: [
            { inlineData: { data: base64Data, mimeType } },
            { text: prompt },
          ],
        },
        config: {
          systemInstruction: getStyleDirective(aiStyle, lang),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              noteTitle: { type: Type.STRING },
              transcribedText: { type: Type.STRING },
              date: { type: Type.STRING, description: 'Дата з нотатки YYYY-MM-DD або сьогоднішня' },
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

  // 4. Повний ШІ-аудит та аналітика системи (з урахуванням нотаток і Pomodoro)
  app.post('/api/ai/audit', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { summary, aiStyle } = req.body as { summary?: unknown; aiStyle?: string; language?: string };
      if (!summary) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noSnapshot });
      }

      const ai = getAiClient(lang);

      const response = await generateWithFallback(ai, {
        contents: JSON.stringify(summary),
        config: {
          systemInstruction:
            `${getStyleDirective(aiStyle, lang)} ` +
            'You are a senior personal productivity and finance analyst in NEXOS. ' +
            'Analyze the user metrics including historicalComparison, daily summary notes, notebook notes, Pomodoro focus logs, multi-currency accounts, projectUnitEconomics (Goal -> Tasks -> Focus Hours -> Net Money -> UAH/hour), fopSummary (Ukrainian FOP tax group, annual limit %, tax reserve due, net cash after taxes when enabled), and strategic goals. ' +
            'Provide: (1) healthScore and executiveSummary, (2) criticalPoints, (3) budgetOptimizations, (4) planningImprovements, (5) actionPlan7Days, (6) deep historicalAnalysis comparing current vs previous period, (7) practical systemProposals, and (8) strategicDirections with horizon, rationale, and actions. ' +
            `Base every insight strictly on provided numbers without inventing figures. Write all response text in ${LANG_NAMES[lang]}.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              healthScore: { type: Type.INTEGER, description: 'Overall system health index 0-100' },
              executiveSummary: { type: Type.STRING, description: `Executive summary (3-4 sentences) in ${LANG_NAMES[lang]}` },
              criticalPoints: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    area: { type: Type.STRING, enum: ['finance', 'tasks', 'habits', 'strategy'] },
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
                description: '3-5 висновків про динаміку порівняно з минулим періодом (фінанси, звички, задачі)',
              },
              systemProposals: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3-5 практичних пропозицій щодо перебудови процесів, категорій чи звичок',
              },
              strategicDirections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    horizon: { type: Type.STRING, description: 'Наприклад: 1 місяць, Квартал, Пів року' },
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
                    actionPath: { type: Type.STRING, enum: ['/', '/planner', '/finance', '/strategy', '/analytics'] },
                  },
                  required: ['title', 'description', 'priority', 'type', 'actionPath'],
                },
              },
            },
            required: [
              'healthScore',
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

  // 5. Стратегія через ШІ: підходи, плани кроків/задач та автоприв'язка до звичок і фінансів
  app.post('/api/ai/strategy', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { goalTitle, deadline, vision, existingSteps = [], existingHabits = [], notesContext = [], todayStr, aiStyle } = req.body as {
        goalTitle?: string;
        deadline?: string;
        vision?: string;
        existingSteps?: string[];
        existingHabits?: string[];
        notesContext?: { date: string; title: string; content: string }[];
        todayStr?: string;
        aiStyle?: string;
        language?: string;
      };

      if (!goalTitle) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noGoalTitle });
      }

      const ai = getAiClient(lang);
      const dateRef = todayStr || new Date().toISOString().slice(0, 10);

      const prompt =
        `Today: ${dateRef}. Strategic goal: "${goalTitle}". ` +
        `Deadline: ${deadline || 'not set'}. User vision: "${vision || 'not set'}". ` +
        `Existing steps: [${existingSteps.join('; ') || 'none'}]. ` +
        `Existing user habits: [${existingHabits.join(', ') || 'none'}]. ` +
        `Recent day notes/summaries: ${notesContext.length ? JSON.stringify(notesContext.slice(0, 4)) : 'none'}. ` +
        `Propose 3 distinct strategic approaches to achieve this goal (e.g., Intensive Sprint, Balanced Rhythm, Steady Sustainable), each containing: approach name, brief summary, pace, 3-4 concrete steps (no duplicates), 3-4 actionable planner tasks, 1 supportive suggestedHabit, and if relevant 1 suggestedFinanceGoal (target in UAH if financial, else target=0). ` +
        `Also populate top-level steps and tasks from the best recommended approach. Write ALL generated text strictly in ${LANG_NAMES[lang]}.`;

      const response = await generateWithFallback(ai, {
        contents: prompt,
        config: {
          systemInstruction: getStyleDirective(aiStyle, lang),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              advice: { type: Type.STRING, description: 'Коротка стратегічна порада щодо вибору підходу' },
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
                          deadline: { type: Type.STRING, description: 'YYYY-MM-DD' },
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
                          date: { type: Type.STRING, description: 'YYYY-MM-DD' },
                          time: { type: Type.STRING, description: 'HH:MM' },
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
                    deadline: { type: Type.STRING, description: 'Дата YYYY-MM-DD' },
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
                    date: { type: Type.STRING, description: 'Дата YYYY-MM-DD' },
                    time: { type: Type.STRING, description: 'Час HH:MM' },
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

  // 6. Оптимізація розкладу дня в Планері (враховує нотатки та підсумки попередніх днів)
  app.post('/api/ai/planner', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { dateStr, payload, aiStyle } = req.body as {
        dateStr?: string;
        payload?: unknown;
        aiStyle?: string;
        language?: string;
      };

      if (!dateStr || !payload) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noPlannerData });
      }

      const ai = getAiClient(lang);

      const response = await generateWithFallback(ai, {
        contents:
          `Analyze the schedule for ${dateStr} considering active goals and recent user notes/day summaries. Identify overload risks, open slots, and suggest concrete advice, tasks, and focus event blocks strictly in ${LANG_NAMES[lang]}:\n` +
          JSON.stringify(payload),
        config: {
          systemInstruction: getStyleDirective(aiStyle, lang),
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
      const { params, aiStyle } = req.body as { params?: unknown; aiStyle?: string; language?: string };
      if (!params) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noFinanceData });
      }

      const ai = getAiClient(lang);

      const response = await generateWithFallback(ai, {
        contents:
          `Analyze the user's finances (including cards, cash, currencies, categories, and if present fopSummary with Ukrainian FOP group tax reserve & annual limit usage). Suggest spending plan improvements, tax/cash reserves, and exact updated monthly limits for expense categories (use the exact categoryId from the input data). Write all explanations, summary, tips, and reasons in ${LANG_NAMES[lang]}:\n` +
          JSON.stringify(params),
        config: {
          systemInstruction: getStyleDirective(aiStyle, lang),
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

  // 8. Автоматичні нотатки та підсумки результатів дня через ШІ
  app.post('/api/ai/day-summary', async (req: Request, res: Response) => {
    const lang = normalizeLang(req.body?.language);
    try {
      const { dateStr, daySnapshot, aiStyle } = req.body as {
        dateStr?: string;
        daySnapshot?: unknown;
        aiStyle?: string;
        language?: string;
      };

      if (!dateStr || !daySnapshot) {
        return res.status(400).json({ error: SERVER_ERRORS[lang].noDayData });
      }

      const ai = getAiClient(lang);

      const response = await generateWithFallback(ai, {
        contents:
          `Summarize the day's results for ${dateStr} based strictly on real user data (tasks, Pomodoro focus sessions, habits, expenses/income, events, notes). Do not invent facts. Write a clear, actionable daily summary note in ${LANG_NAMES[lang]}:\n` +
          JSON.stringify(daySnapshot),
        config: {
          systemInstruction: getStyleDirective(aiStyle, lang),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: `Day summary title in ${LANG_NAMES[lang]}` },
              mood: { type: Type.STRING, description: `One matching emoji and 1-2 mood/outcome words in ${LANG_NAMES[lang]}` },
              content: { type: Type.STRING, description: `Cohesive daily summary (3-5 sentences) in ${LANG_NAMES[lang]}` },
              highlights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: `3-5 key results or observations in ${LANG_NAMES[lang]}`,
              },
              nextDayFocus: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: `2-3 priority steps for tomorrow in ${LANG_NAMES[lang]}`,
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
    console.log(`NEXOS server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
