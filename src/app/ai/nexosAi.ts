import { subMonths } from 'date-fns';
import {
  isInternalTransfer,
  type BudgetCategory,
  type CalendarEvent,
  type CurrencyCode,
  type DayNote,
  type FinanceAccount,
  type Habit,
  type PomodoroSessionLog,
  type SavingsGoal,
  type StrategicGoal,
  type Task,
  type Transaction,
  type TransactionItem,
  type UserProfile,
} from '../context/AppContext';
import { auth } from '../firebase';
import { getStoredLanguage, getTranslation } from '../i18n/translations';
import { habitAnalytics, weeklyStats, monthlyStats } from '../utils/stats';
import {
  buildGoalFlowMetrics,
  computeTotalCashUah,
  getAccountScope,
  getBudgetCategoryScope,
  getSavingsGoalScope,
  getTransactionScope,
  matchesGoalScope,
  type WorkspaceMode,
} from '../utils/fop';
import type { AiPrivacySettings, EvolutionStage } from '../utils/evolution';
import { DEFAULT_AI_PRIVACY } from '../utils/evolution';
import type { KnowledgeNote, NoteCategory } from '../utils/notes';
import type { AttentionSignal } from '../utils/signals';

export class AIConfigError extends Error {
  code?: string;
  runtimeTarget?: string;
  status?: number;

  constructor(message: string, opts?: { code?: string; runtimeTarget?: string; status?: number }) {
    super(message);
    this.name = 'AIConfigError';
    this.code = opts?.code;
    this.runtimeTarget = opts?.runtimeTarget;
    this.status = opts?.status;
  }
}

export class AIPrivacyError extends Error {
  category: keyof AiPrivacySettings;

  constructor(category: keyof AiPrivacySettings, message?: string) {
    const lang = getStoredLanguage();
    const defaultMsg =
      lang === 'uk'
        ? 'Доступ ШІ до цього розділу вимкнено в налаштуваннях приватності.'
        : 'AI access to this section is disabled in your privacy settings.';
    super(message || defaultMsg);
    this.name = 'AIPrivacyError';
    this.category = category;
  }
}

export interface AiServerHealth {
  reachable: boolean;
  ok: boolean;
  aiConfigured: boolean;
  authEnforced: boolean;
  firebaseProjectResolved: boolean;
  projectIdSource?: string;
  runtimeTarget?: string;
  primaryModel?: string;
  corsConfigured?: boolean;
  error?: string;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export async function checkAiServerHealth(): Promise<AiServerHealth> {
  const url = `${API_BASE}/api/health`;
  try {
    const resp = await fetch(url, { method: 'GET' });
    if (!resp.ok) {
      return {
        reachable: true,
        ok: false,
        aiConfigured: false,
        authEnforced: false,
        firebaseProjectResolved: false,
        error: `HTTP ${resp.status}`,
      };
    }
    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        reachable: false,
        ok: false,
        aiConfigured: false,
        authEnforced: false,
        firebaseProjectResolved: false,
        error: 'Non-JSON /api/health response (API base URL or proxy misconfigured)',
      };
    }
    const data = (await resp.json()) as Partial<AiServerHealth>;
    return {
      reachable: true,
      ok: Boolean(data.ok),
      aiConfigured: Boolean(data.aiConfigured),
      authEnforced: Boolean(data.authEnforced),
      firebaseProjectResolved: Boolean(data.firebaseProjectResolved),
      projectIdSource: data.projectIdSource,
      runtimeTarget: data.runtimeTarget,
      primaryModel: data.primaryModel,
      corsConfigured: Boolean(data.corsConfigured),
    };
  } catch (err) {
    return {
      reachable: false,
      ok: false,
      aiConfigured: false,
      authEnforced: false,
      firebaseProjectResolved: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function postAiJson<T>(endpoint: string, payload: Record<string, unknown>): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const language = getStoredLanguage();
  const bodyPayload = {
    language,
    ...payload,
  };
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth?.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch {
      // proceed; server will return 401 if auth is required
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyPayload),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new AIConfigError(`${getTranslation(language, 'aiErr.generic')} (${msg})`, {
      code: 'NETWORK_UNREACHABLE',
    });
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    if (response.status === 405) {
      throw new AIConfigError(getTranslation(language, 'aiErr.htmlProxy'), {
        code: 'STATIC_HOST_PROXY',
        status: 405,
      });
    }
    const obj = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
    const errMessage =
      obj && typeof obj.error === 'string'
        ? obj.error
        : `${getTranslation(language, 'aiErr.generic')} (${response.status})`;
    const code = obj && typeof obj.code === 'string' ? obj.code : undefined;
    const runtimeTarget = obj && typeof obj.runtimeTarget === 'string' ? obj.runtimeTarget : undefined;
    if (response.status === 503 || response.status === 403 || response.status === 401) {
      throw new AIConfigError(errMessage, { code, runtimeTarget, status: response.status });
    }
    throw new Error(errMessage);
  }

  return data as T;
}

function compactNotesForAi(
  dayNotes?: DayNote[],
  knowledgeNotes?: KnowledgeNote[],
  allowNotes = true,
  privacy?: AiPrivacySettings
) {
  if (!allowNotes) return [];
  const p = privacy ?? DEFAULT_AI_PRIVACY;
  const kList = (knowledgeNotes || [])
    .filter(n => !n.isArchived)
    .slice(0, 10)
    .map(n => ({
      id: n.id,
      title: n.title,
      category: n.category,
      tags: n.tags,
      content: n.content.slice(0, 500),
      checklist: n.checklist.slice(0, 8).map(c => ({ text: c.text, done: c.done })),
      linkedGoalIds: p.allowGoals ? n.links.goalIds : [],
      linkedTaskIds: p.allowTasks ? n.links.taskIds : [],
      linkedEventIds: p.allowCalendar ? n.links.eventIds : [],
    }));
  const dList = (dayNotes || []).slice(0, 4).map(n => ({
    id: n.id,
    date: n.date,
    title: n.title,
    content: n.content.slice(0, 350),
  }));
  return [...kList, ...dList];
}

// ─── 1. Парсер природної мови / голосу ───────────────────────────────────────

export interface ParsedTaskDraft {
  title: string;
  date: string;
  time?: string;
  duration?: number;
  priority: 'High' | 'Medium' | 'Low';
  desc: string;
}

export interface ParsedEventDraft {
  title: string;
  date: string;
  time: string;
  endTime?: string;
  description: string;
  color: 'blue' | 'emerald' | 'amber' | 'purple' | 'rose';
}

export interface ParsedTransactionDraft {
  title: string;
  amount: number;
  currency?: CurrencyCode;
  type: 'income' | 'expense';
  category: string;
  isNewCategory?: boolean;
  categoryEmoji?: string;
  suggestedCategoryLimit?: number;
  date: string;
  items?: TransactionItem[];
}

export interface ParsedHabitDraft {
  name: string;
  icon: string;
}

export interface ParsedGoalDraft {
  title: string;
  deadline: string;
  steps: { title: string; deadline?: string; comment?: string }[];
}

export interface ParsedNoteDraft {
  title: string;
  content: string;
  date: string;
}

export interface NaturalLanguageParseResult {
  summary: string;
  tasks: ParsedTaskDraft[];
  events: ParsedEventDraft[];
  transactions: ParsedTransactionDraft[];
  habits: ParsedHabitDraft[];
  goals: ParsedGoalDraft[];
  notes?: ParsedNoteDraft[];
}

export async function parseNaturalLanguageInput(
  text: string,
  categories: BudgetCategory[],
  todayStr: string,
  opts?: {
    dayNotes?: DayNote[];
    knowledgeNotes?: KnowledgeNote[];
    evolutionStage?: EvolutionStage;
    aiPrivacy?: AiPrivacySettings;
  }
): Promise<NaturalLanguageParseResult> {
  const privacy = opts?.aiPrivacy ?? DEFAULT_AI_PRIVACY;
  const expenseCats = privacy.allowFinance
    ? categories.filter(c => (c.type || 'expense') === 'expense').map(c => c.name)
    : [];
  const incomeCats = privacy.allowFinance
    ? categories.filter(c => c.type === 'income').map(c => c.name)
    : [];

  return postAiJson<NaturalLanguageParseResult>('/api/ai/parse', {
    text,
    expenseCats,
    incomeCats,
    todayStr,
    evolutionStage: opts?.evolutionStage || 'organizer',
    notesContext: compactNotesForAi(opts?.dayNotes, opts?.knowledgeNotes, privacy.allowNotes, privacy),
  });
}

// ─── 2. Сканер чеків по фото ──────────────────────────────────────────────────

export interface ReceiptScanResult {
  merchant: string;
  title: string;
  totalAmount: number;
  currency: CurrencyCode;
  date: string;
  category: string;
  isNewCategory?: boolean;
  categoryEmoji?: string;
  suggestedCategoryLimit?: number;
  items: { name: string; qty?: number; price: number }[];
  note: string;
}

export async function scanReceiptImage(
  base64Data: string,
  mimeType: string,
  categories: BudgetCategory[],
  todayStr: string,
  aiPrivacy?: AiPrivacySettings
): Promise<ReceiptScanResult> {
  const privacy = aiPrivacy ?? DEFAULT_AI_PRIVACY;
  if (!privacy.allowFinance) {
    throw new AIPrivacyError('allowFinance');
  }
  const expenseCats = categories.filter(c => (c.type || 'expense') === 'expense').map(c => c.name);

  return postAiJson<ReceiptScanResult>('/api/ai/receipt', {
    base64Data,
    mimeType,
    expenseCats,
    todayStr,
  });
}

// ─── 3. Сканер особистих нотаток із блокнота по фото ──────────────────────────

export interface NotePhotoScanResult {
  summary: string;
  noteTitle: string;
  transcribedText: string;
  date: string;
  tasks: ParsedTaskDraft[];
  events: ParsedEventDraft[];
  transactions: ParsedTransactionDraft[];
  habits: ParsedHabitDraft[];
  goals: ParsedGoalDraft[];
}

export async function scanNotePhotoImage(
  base64Data: string,
  mimeType: string,
  categories: BudgetCategory[],
  todayStr: string,
  aiPrivacy?: AiPrivacySettings
): Promise<NotePhotoScanResult> {
  const privacy = aiPrivacy ?? DEFAULT_AI_PRIVACY;
  const expenseCats = privacy.allowFinance
    ? categories.filter(c => (c.type || 'expense') === 'expense').map(c => c.name)
    : [];
  const incomeCats = privacy.allowFinance
    ? categories.filter(c => c.type === 'income').map(c => c.name)
    : [];

  return postAiJson<NotePhotoScanResult>('/api/ai/note-photo', {
    base64Data,
    mimeType,
    expenseCats,
    incomeCats,
    todayStr,
  });
}

// ─── 4. Повний ШІ-аудит та аналітика системи ─────────────────────────────────

export interface AIAnalyticsAudit {
  generatedAt: string;
  executiveSummary: string;
  criticalPoints: {
    title: string;
    area: 'finance' | 'tasks' | 'habits' | 'strategy' | 'notes';
    severity: 'critical' | 'warning' | 'info';
    details: string;
    action: string;
  }[];
  budgetOptimizations: {
    category: string;
    currentSpent: number;
    currentLimit: number;
    recommendedLimit: number;
    reason: string;
    potentialMonthlySaving: number;
  }[];
  planningImprovements: {
    area: string;
    issue: string;
    suggestion: string;
    expectedImpact: string;
  }[];
  actionPlan7Days: string[];
  historicalAnalysis?: string[];
  systemProposals?: string[];
  crossAreaInsights?: string[];
  citedNotes?: { id?: number; title: string }[];
  strategicDirections?: {
    title: string;
    horizon: string;
    rationale: string;
    actions: string[];
  }[];
  recommendations: {
    title: string;
    description: string;
    priority: 'high' | 'medium' | 'low';
    type: 'productivity' | 'finance' | 'health' | 'strategy';
    actionPath: string;
  }[];
}

export interface SystemSnapshotInput {
  userProfile: UserProfile;
  tasks: Task[];
  habits: Habit[];
  transactions: Transaction[];
  budgetCategories: BudgetCategory[];
  savingsGoals: SavingsGoal[];
  strategicGoals: StrategicGoal[];
  calendarEvents: CalendarEvent[];
  attentionSignals: AttentionSignal[];
  todayStr: string;
  dayNotes?: DayNote[];
  knowledgeNotes?: KnowledgeNote[];
  pomodoroLogs?: PomodoroSessionLog[];
  financeAccounts?: FinanceAccount[];
  activeWorkspaceMode?: WorkspaceMode;
  evolutionStage?: EvolutionStage;
  aiPrivacy?: AiPrivacySettings;
}

export function buildCompactSystemSummary(input: SystemSnapshotInput) {
  const {
    userProfile,
    tasks,
    habits,
    transactions,
    budgetCategories,
    savingsGoals,
    strategicGoals,
    calendarEvents,
    attentionSignals,
    todayStr,
    dayNotes = [],
    knowledgeNotes = [],
    pomodoroLogs = [],
    financeAccounts = [],
    activeWorkspaceMode = 'personal',
    evolutionStage = 'organizer',
    aiPrivacy = DEFAULT_AI_PRIVACY,
  } = input;

  const currentMonthPrefix = todayStr.slice(0, 7);
  const prevMonthDate = subMonths(new Date(`${todayStr}T12:00:00`), 1);
  const prevMonthPrefix = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;

  const personalTransactions = aiPrivacy.allowFinance
    ? transactions.filter(t => getTransactionScope(t, financeAccounts) === 'personal')
    : [];
  const personalAccounts = aiPrivacy.allowFinance
    ? financeAccounts.filter(a => getAccountScope(a) === 'personal')
    : [];
  const personalCategories = aiPrivacy.allowFinance
    ? budgetCategories.filter(c => getBudgetCategoryScope(c) !== 'fop')
    : [];
  const personalSavingsGoals = aiPrivacy.allowFinance
    ? savingsGoals.filter(g => getSavingsGoalScope(g) === 'personal')
    : [];

  const uahOperating = personalTransactions.filter(t => (t.currency || 'UAH') === 'UAH' && !isInternalTransfer(t));
  const monthTx = uahOperating.filter(t => t.date?.startsWith(currentMonthPrefix));
  const prevMonthTx = uahOperating.filter(t => t.date?.startsWith(prevMonthPrefix));

  const totalIncome = uahOperating.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = uahOperating.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const monthIncome = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const monthExpenses = monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const prevMonthIncome = prevMonthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const prevMonthExpenses = prevMonthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const foreignCurrencies = aiPrivacy.allowFinance
    ? (['USD', 'EUR', 'PLN', 'GBP'] as CurrencyCode[])
        .map(cur => {
          const curOps = personalTransactions.filter(t => (t.currency || 'UAH') === cur && !isInternalTransfer(t));
          const inc = curOps.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
          const exp = curOps.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
          return { currency: cur, income: inc, expenses: exp, net: inc - exp };
        })
        .filter(c => c.income > 0 || c.expenses > 0)
    : [];

  const categoryBreakdown = aiPrivacy.allowFinance
    ? personalCategories.map(cat => {
        const spentAll = uahOperating
          .filter(t => t.type === (cat.type || 'expense') && t.category === cat.name)
          .reduce((s, t) => s + t.amount, 0);
        const spentMonth = monthTx
          .filter(t => t.type === (cat.type || 'expense') && t.category === cat.name)
          .reduce((s, t) => s + t.amount, 0);
        const spentPrevMonth = prevMonthTx
          .filter(t => t.type === (cat.type || 'expense') && t.category === cat.name)
          .reduce((s, t) => s + t.amount, 0);
        return {
          id: cat.id,
          name: cat.name,
          type: cat.type || 'expense',
          limit: cat.limit,
          spentMonth,
          spentPrevMonth,
          spentAll,
        };
      })
    : [];

  const safeTasks = aiPrivacy.allowTasks ? tasks : [];
  const safeHabits = aiPrivacy.allowHabits ? habits : [];
  const safeGoals = aiPrivacy.allowGoals ? strategicGoals.filter(g => matchesGoalScope(g, 'personal')) : [];

  const overdueTasks = safeTasks.filter(t => !t.completed && t.deadline && t.deadline < todayStr);
  const completedTasks = safeTasks.filter(t => t.completed);
  const currentMonthTasksDone = safeTasks.filter(t => t.completed && (t.date || '').startsWith(currentMonthPrefix)).length;
  const prevMonthTasksDone = safeTasks.filter(t => t.completed && (t.date || '').startsWith(prevMonthPrefix)).length;
  const hSummary = habitAnalytics(safeHabits);
  const weekSummary = weeklyStats(safeTasks);
  const monthSummary = monthlyStats(safeTasks);

  const goalFlow = aiPrivacy.allowGoals
    ? buildGoalFlowMetrics(
        safeGoals,
        safeTasks,
        aiPrivacy.allowFinance ? personalTransactions : [],
        aiPrivacy.allowFinance ? personalSavingsGoals : [],
        userProfile.fopConfig
      ).map(item => ({
        goalTitle: item.goal.title,
        deadline: item.goal.deadline,
        progressPct: item.progressPct,
        tasksDone: item.tasksDone,
        tasksTotal: item.tasksTotal,
        focusHours: item.focusHours,
        incomeUah: item.incomeUah,
        expenseUah: item.expenseUah,
        netMoneyUah: item.netMoneyUah,
        reservedUah: item.reservedUah,
        effectiveHourlyRateUah: item.effectiveHourlyRateUah,
      }))
    : [];

  const personalCashUah = aiPrivacy.allowFinance
    ? computeTotalCashUah(personalTransactions, personalAccounts, userProfile.fopConfig?.fxRates, 'personal')
    : 0;

  return {
    todayStr,
    evolutionStage,
    activeWorkspaceMode,
    permittedCategories: aiPrivacy,
    profile: {
      name: `${userProfile.firstName} ${userProfile.lastName}`.trim(),
      primaryFocus: userProfile.primaryFocus,
      weeklyWorkHours: userProfile.weeklyWorkHours,
      vision: aiPrivacy.allowGoals ? userProfile.vision || '' : '',
    },
    historicalComparison: {
      currentMonthPrefix,
      prevMonthPrefix,
      ...(aiPrivacy.allowFinance
        ? {
            monthIncome,
            prevMonthIncome,
            monthExpenses,
            prevMonthExpenses,
          }
        : {}),
      ...(aiPrivacy.allowTasks
        ? {
            currentMonthTasksDone,
            prevMonthTasksDone,
          }
        : {}),
      ...(aiPrivacy.allowHabits
        ? {
            habits7dRate: hSummary.overallRate7d,
            habitsPrev7dRate: hSummary.prevRate7d,
            habitsDeltaPercent: hSummary.deltaPercent,
          }
        : {}),
    },
    ...(aiPrivacy.allowTasks
      ? {
          tasks: {
            total: safeTasks.length,
            inboxCount: safeTasks.filter(t => !t.date && !t.completed).length,
            completed: completedTasks.length,
            pending: safeTasks.length - completedTasks.length,
            overdueCount: overdueTasks.length,
            overdueSamples: overdueTasks.slice(0, 6).map(t => ({
              title: t.title,
              deadline: t.deadline,
              priority: t.priority,
              goalId: aiPrivacy.allowGoals ? t.goalId : undefined,
            })),
            highPriorityPending: safeTasks
              .filter(t => !t.completed && t.priority === 'High')
              .slice(0, 6)
              .map(t => ({ title: t.title, goalId: aiPrivacy.allowGoals ? t.goalId : undefined })),
            weeklyStats: weekSummary,
            monthlyStats: monthSummary,
          },
          pomodoro: {
            recentDays: pomodoroLogs.slice(0, 14),
          },
        }
      : {}),
    ...(aiPrivacy.allowCalendar ? { calendarEventsCount: calendarEvents.length } : {}),
    ...(aiPrivacy.allowHabits
      ? {
          habits: {
            count: safeHabits.length,
            overallRate7d: hSummary.overallRate7d,
            deltaPercent: hSummary.deltaPercent,
            items: hSummary.perHabit.map(h => ({
              name: h.name,
              scheduleType: safeHabits.find(x => x.id === h.id)?.scheduleType || 'daily',
              streak: h.streak,
              rate7d: h.rate7d,
              delta: h.delta,
            })),
          },
        }
      : {}),
    ...(aiPrivacy.allowFinance
      ? {
          finance: {
            totalIncome,
            totalExpenses,
            balance: totalIncome - totalExpenses,
            monthIncome,
            monthExpenses,
            personalContour: {
              cashUah: personalCashUah,
              monthIncomeUah: monthIncome,
              monthExpenseUah: monthExpenses,
            },
            foreignCurrencies,
            accounts: personalAccounts.map(a => ({ name: a.name, kind: a.kind, currency: a.currency, scope: 'personal' })),
            categories: categoryBreakdown,
            savingsGoals: personalSavingsGoals.map(g => ({
              title: g.title,
              kind: g.kind,
              scope: 'personal',
              current: g.current,
              target: g.target,
            })),
          },
        }
      : {}),
    ...(aiPrivacy.allowGoals
      ? {
          strategy: safeGoals.map(g => ({
            id: g.id,
            title: g.title,
            lifeAreaId: g.lifeAreaId || 'personal_growth',
            isWeeklyActive: Boolean(g.isWeeklyActive),
            nextAction: g.nextAction || '',
            deadline: g.deadline,
            stepsTotal: g.steps.length,
            stepsDone: g.steps.filter(s => s.done).length,
            steps: g.steps.map(s => ({ title: s.title, done: s.done, deadline: s.deadline })),
          })),
          projectUnitEconomics: goalFlow,
        }
      : {}),
    ...(aiPrivacy.allowNotes
      ? {
          knowledgeNotes: knowledgeNotes
            .filter(n => !n.isArchived)
            .slice(0, 12)
            .map(n => ({
              id: n.id,
              title: n.title,
              category: n.category,
              tags: n.tags,
              content: n.content.slice(0, 400),
              linkedGoalIds: aiPrivacy.allowGoals ? n.links.goalIds : [],
              linkedTaskIds: aiPrivacy.allowTasks ? n.links.taskIds : [],
              linkedEventIds: aiPrivacy.allowCalendar ? n.links.eventIds : [],
            })),
          recentDaySummaries: dayNotes.slice(0, 6).map(n => ({
            id: n.id,
            date: n.date,
            source: n.source,
            title: n.title,
            content: n.content.slice(0, 350),
          })),
        }
      : {}),
    attentionSignals,
  };
}

export async function generateSystemAnalyticsAudit(input: SystemSnapshotInput): Promise<AIAnalyticsAudit> {
  const summary = buildCompactSystemSummary(input);
  return postAiJson<AIAnalyticsAudit>('/api/ai/audit', { summary });
}

// ─── 5. Помічник планування для Цілей (підходи, кроки, задачі без нав'язаної дати) ──

export interface StrategyApproach {
  name: string;
  pace: 'intensive' | 'balanced' | 'steady';
  summary: string;
  steps: { title: string; deadline: string; comment: string }[];
  tasks: { title: string; date: string; time: string; duration: number; priority: 'High' | 'Medium' | 'Low'; desc: string }[];
  suggestedHabit?: { name: string; icon: string };
  suggestedFinanceGoal?: { title: string; target: number; kind: 'piggybank' | 'reserve' | 'cushion'; icon: string };
}

export interface StrategyDecompositionResult {
  advice: string;
  nextAction?: string;
  approaches?: StrategyApproach[];
  steps: { title: string; deadline: string; comment: string }[];
  tasks: { title: string; date: string; time: string; duration: number; priority: 'High' | 'Medium' | 'Low'; desc: string }[];
}

export async function generateStrategyDecomposition(params: {
  goalTitle: string;
  desiredResult?: string;
  lifeArea?: string;
  deadline: string;
  vision?: string;
  existingSteps: string[];
  existingHabits?: string[];
  dayNotes?: DayNote[];
  knowledgeNotes?: KnowledgeNote[];
  todayStr: string;
  aiPrivacy?: AiPrivacySettings;
}): Promise<StrategyDecompositionResult> {
  const privacy = params.aiPrivacy ?? DEFAULT_AI_PRIVACY;
  if (!privacy.allowGoals) {
    throw new AIPrivacyError('allowGoals');
  }
  return postAiJson<StrategyDecompositionResult>('/api/ai/strategy', {
    goalTitle: params.goalTitle,
    desiredResult: params.desiredResult,
    lifeArea: params.lifeArea,
    deadline: params.deadline,
    vision: params.vision,
    existingSteps: params.existingSteps,
    existingHabits: privacy.allowHabits ? params.existingHabits || [] : [],
    notesContext: compactNotesForAi(params.dayNotes, params.knowledgeNotes, privacy.allowNotes, privacy),
    todayStr: params.todayStr,
  });
}

// ─── 6. Оптимізація розкладу дня в Планері ──────────────────────────────────

export interface PlannerOptimizationResult {
  summary: string;
  advice: string[];
  suggestedTasks: { title: string; time: string; duration: number; priority: 'High' | 'Medium' | 'Low'; desc: string }[];
  suggestedEvents: { title: string; time: string; endTime: string; description: string; color: 'blue' | 'emerald' | 'amber' | 'purple' | 'rose' }[];
}

export async function generatePlannerOptimization(params: {
  dateStr: string;
  dayTasks: Task[];
  dayEvents: CalendarEvent[];
  backlogTasks: Task[];
  strategicGoals: StrategicGoal[];
  dayNotes?: DayNote[];
  knowledgeNotes?: KnowledgeNote[];
  aiPrivacy?: AiPrivacySettings;
}): Promise<PlannerOptimizationResult> {
  const privacy = params.aiPrivacy ?? DEFAULT_AI_PRIVACY;
  const payload = {
    targetDate: params.dateStr,
    dayTasks: privacy.allowTasks
      ? params.dayTasks.map(t => ({
          title: t.title,
          time: t.time,
          duration: t.duration,
          priority: t.priority,
          completed: t.completed,
        }))
      : [],
    dayEvents: privacy.allowCalendar
      ? params.dayEvents.map(e => ({ title: e.title, time: e.time, endTime: e.endTime }))
      : [],
    unscheduledOrPendingTasks: privacy.allowTasks
      ? params.backlogTasks.slice(0, 8).map(t => ({
          title: t.title,
          priority: t.priority,
          deadline: t.deadline,
        }))
      : [],
    activeGoals: privacy.allowGoals
      ? params.strategicGoals.slice(0, 5).map(g => ({ title: g.title, deadline: g.deadline }))
      : [],
    recentNotesAndSummaries: compactNotesForAi(params.dayNotes, params.knowledgeNotes, privacy.allowNotes, privacy),
  };

  return postAiJson<PlannerOptimizationResult>('/api/ai/planner', {
    dateStr: params.dateStr,
    payload,
  });
}

// ─── 7. Оптимізація бюджету у Фінансах ───────────────────────────────────────

export interface FinanceOptimizationResult {
  summary: string;
  tips: string[];
  limitSuggestions: {
    categoryId: number;
    categoryName: string;
    currentLimit: number;
    recommendedLimit: number;
    reason: string;
  }[];
}

export async function generateFinanceOptimization(params: {
  income: number;
  expenses: number;
  monthlyIncomeTarget: number;
  monthlyExpenseLimit: number;
  categories: { id: number; name: string; type: 'income' | 'expense'; limit: number; spent: number }[];
  savingsGoals: SavingsGoal[];
  accounts?: { name: string; kind: string; currency: string; balance: number }[];
  fopSummary?: null;
  aiPrivacy?: AiPrivacySettings;
}): Promise<FinanceOptimizationResult> {
  const privacy = params.aiPrivacy ?? DEFAULT_AI_PRIVACY;
  if (!privacy.allowFinance) {
    throw new AIPrivacyError('allowFinance');
  }
  const { aiPrivacy: _privacy, ...payloadParams } = params;
  return postAiJson<FinanceOptimizationResult>('/api/ai/finance', { params: payloadParams });
}

// ─── 8. Генерація нотатки результатів дня через ШІ ────────────────────────────

export interface DaySummaryAIResult {
  title: string;
  mood: string;
  content: string;
  highlights: string[];
  nextDayFocus: string[];
}

export async function generateDaySummaryNote(params: {
  dateStr: string;
  tasks: Task[];
  habits: Habit[];
  transactions: Transaction[];
  calendarEvents: CalendarEvent[];
  pomodoroLog?: PomodoroSessionLog;
  strategicGoals: StrategicGoal[];
  existingNotesForDay: DayNote[];
  aiPrivacy?: AiPrivacySettings;
}): Promise<DaySummaryAIResult> {
  const privacy = params.aiPrivacy ?? DEFAULT_AI_PRIVACY;
  const dayTasks = privacy.allowTasks ? params.tasks.filter(t => t.date === params.dateStr) : [];
  const dayTx = privacy.allowFinance ? params.transactions.filter(t => t.date === params.dateStr) : [];
  const dayEvents = privacy.allowCalendar ? params.calendarEvents.filter(ev => ev.date === params.dateStr) : [];

  const daySnapshot = {
    dateStr: params.dateStr,
    tasksCompleted: dayTasks.filter(t => t.completed).map(t => ({ title: t.title, duration: t.duration })),
    tasksPending: dayTasks.filter(t => !t.completed).map(t => ({ title: t.title, priority: t.priority })),
    habitsCompleted: privacy.allowHabits
      ? params.habits
          .filter(h => (h.completedDates || []).includes(params.dateStr) || (h.day === params.dateStr && h.completedToday))
          .map(h => h.name)
      : [],
    habitsTotal: privacy.allowHabits ? params.habits.length : 0,
    pomodoroSessions: privacy.allowTasks ? params.pomodoroLog?.completedSessions || 0 : 0,
    pomodoroFocusMinutes: privacy.allowTasks ? params.pomodoroLog?.focusMinutes || 0 : 0,
    transactions: dayTx.map(t => ({ title: t.title, type: t.type, amount: t.amount, currency: t.currency || 'UAH', category: t.category })),
    events: dayEvents.map(e => ({ title: e.title, time: e.time, completed: Boolean(e.completed) })),
    activeGoals: privacy.allowGoals ? params.strategicGoals.slice(0, 4).map(g => g.title) : [],
    notesWrittenThatDay: privacy.allowNotes
      ? params.existingNotesForDay.filter(n => n.source !== 'ai-summary').map(n => ({ title: n.title, content: n.content.slice(0, 400) }))
      : [],
  };

  return postAiJson<DaySummaryAIResult>('/api/ai/day-summary', {
    dateStr: params.dateStr,
    daySnapshot,
  });
}

// ─── 9. Контекстний AI-помічник з цитуванням бази знань ──────────────────────

export interface ContextualAiCitation {
  id: number;
  title: string;
  excerpt?: string;
}

export interface ContextualAiResponse {
  answer: string;
  citedNotes: ContextualAiCitation[];
  proposedTasks: ParsedTaskDraft[];
  proposedEvents: ParsedEventDraft[];
  proposedNotes: ParsedNoteDraft[];
  proposedGoals: ParsedGoalDraft[];
}

export async function askContextualAiAssistant(params: {
  prompt: string;
  evolutionStage: EvolutionStage;
  aiPrivacy: AiPrivacySettings;
  todayStr: string;
  tasks: Task[];
  knowledgeNotes: KnowledgeNote[];
  dayNotes: DayNote[];
  strategicGoals: StrategicGoal[];
  habits: Habit[];
  transactions: Transaction[];
  calendarEvents: CalendarEvent[];
}): Promise<ContextualAiResponse> {
  const {
    prompt,
    evolutionStage,
    aiPrivacy,
    todayStr,
    tasks,
    knowledgeNotes,
    dayNotes,
    strategicGoals,
    habits,
    transactions,
    calendarEvents,
  } = params;

  const context = {
    todayStr,
    permittedCategories: aiPrivacy,
        ...(aiPrivacy.allowTasks
      ? {
          todayTasks: tasks
            .filter(t => t.date === todayStr)
            .slice(0, 15)
            .map(t => ({
              id: t.id,
              title: t.title,
              completed: t.completed,
              priority: t.priority,
              duration: t.duration,
              goalId: aiPrivacy.allowGoals ? t.goalId : undefined,
            })),
          inboxTasks: tasks
            .filter(t => !t.date && !t.completed)
            .slice(0, 15)
            .map(t => ({
              id: t.id,
              title: t.title,
              priority: t.priority,
              goalId: aiPrivacy.allowGoals ? t.goalId : undefined,
            })),
        }
      : {}),
    ...(aiPrivacy.allowNotes
      ? {
          knowledgeNotes: knowledgeNotes
            .filter(n => !n.isArchived)
            .slice(0, 20)
            .map(n => ({
              id: n.id,
              title: n.title,
              category: n.category,
              tags: n.tags,
              content: n.content.slice(0, 600),
              checklist: n.checklist.slice(0, 8),
              linkedGoalIds: aiPrivacy.allowGoals ? n.links.goalIds : [],
              linkedTaskIds: aiPrivacy.allowTasks ? n.links.taskIds : [],
              linkedEventIds: aiPrivacy.allowCalendar ? n.links.eventIds : [],
            })),
          dayNotes: dayNotes.slice(0, 6).map(n => ({
            id: n.id,
            date: n.date,
            title: n.title,
            content: n.content.slice(0, 350),
          })),
        }
      : {}),
    ...(aiPrivacy.allowGoals
      ? {
          goals: strategicGoals.slice(0, 10).map(g => ({
            id: g.id,
            title: g.title,
            lifeAreaId: g.lifeAreaId,
            nextAction: g.nextAction,
            isWeeklyActive: Boolean(g.isWeeklyActive),
            deadline: g.deadline,
          })),
        }
      : {}),
    ...(aiPrivacy.allowHabits
      ? {
          habits: habits.slice(0, 12).map(h => ({
            name: h.name,
            scheduleType: h.scheduleType || 'daily',
            streak: h.streak,
          })),
        }
      : {}),
    ...(aiPrivacy.allowCalendar
      ? {
          upcomingEvents: calendarEvents
            .filter(e => e.date >= todayStr)
            .slice(0, 10)
            .map(e => ({ title: e.title, date: e.date, time: e.time })),
        }
      : {}),
    ...(aiPrivacy.allowFinance
      ? {
          recentTransactions: transactions
            .filter(t => !isInternalTransfer(t))
            .slice(0, 15)
            .map(t => ({ title: t.title, amount: t.amount, currency: t.currency || 'UAH', type: t.type, category: t.category, date: t.date })),
        }
      : {}),
  };

  return postAiJson<ContextualAiResponse>('/api/ai/assistant', {
    prompt,
    evolutionStage,
    context,
  });
}

// ─── 10. Інтерактивне спільне планування (питання -> бачення -> правки) ──────

export type CoPlanFocusArea = 'general' | 'goal' | 'task' | 'plan' | 'habit' | 'finance';

export interface CoPlanQuestion {
  id: string;
  question: string;
  hint?: string;
  options: string[];
}

export interface CoPlanDraftGoal {
  title: string;
  lifeAreaId?: string;
  deadline: string;
  nextAction?: string;
  steps: { title: string; deadline?: string; comment?: string }[];
}

export interface CoPlanDraftTask {
  title: string;
  date: string;
  time?: string;
  duration?: number;
  priority: 'High' | 'Medium' | 'Low';
  desc: string;
  linkToGoalTitle?: string;
}

export interface CoPlanDraftEvent {
  title: string;
  date: string;
  time: string;
  endTime?: string;
  description: string;
}

export interface CoPlanDraftHabit {
  name: string;
  icon: string;
  scheduleType: 'daily' | 'weekly_target' | 'selected_days';
  weeklyTarget?: number;
  daysOfWeek?: number[];
  linkToGoalTitle?: string;
}

export interface CoPlanDraftNote {
  title: string;
  category: 'quick' | 'work' | 'idea' | 'research' | 'meeting' | 'decision' | 'reference';
  content: string;
  tags?: string[];
  linkToGoalTitle?: string;
  linkToTaskTitle?: string;
  linkToEventTitle?: string;
}

export interface CoPlanDraftSavingsGoal {
  title: string;
  target: number;
  deadline?: string;
}

export interface CoPlanDraftBudgetSuggestion {
  categoryName: string;
  type: 'income' | 'expense';
  recommendedLimit: number;
  reason: string;
}

export interface CoPlanDraft {
  goals: CoPlanDraftGoal[];
  tasks: CoPlanDraftTask[];
  events: CoPlanDraftEvent[];
  habits: CoPlanDraftHabit[];
  notes: CoPlanDraftNote[];
  savingsGoals: CoPlanDraftSavingsGoal[];
  budgetSuggestions: CoPlanDraftBudgetSuggestion[];
}

export interface CoPlanResponse {
  phase: 'questions' | 'vision';
  assistantMessage: string;
  visionSummary: string;
  questions: CoPlanQuestion[];
  draft: CoPlanDraft;
}

export async function runGuidedCoPlan(params: {
  focusArea: CoPlanFocusArea;
  phase: 'questions' | 'vision' | 'refine';
  initialIdea: string;
  questionAnswers?: { question: string; answer: string }[];
  refinementMessage?: string;
  currentDraft?: { visionSummary: string; draft: CoPlanDraft } | null;
  conversationHistory?: { role: 'user' | 'ai'; text: string }[];
  aiPrivacy: AiPrivacySettings;
  todayStr: string;
  weeklyWorkHours?: number;
  tasks: Task[];
  strategicGoals: StrategicGoal[];
  habits: Habit[];
  knowledgeNotes: KnowledgeNote[];
  budgetCategories: BudgetCategory[];
  savingsGoals: SavingsGoal[];
}): Promise<CoPlanResponse> {
  const {
    focusArea,
    phase,
    initialIdea,
    questionAnswers = [],
    refinementMessage = '',
    currentDraft = null,
    conversationHistory = [],
    aiPrivacy,
    todayStr,
    weeklyWorkHours = 40,
    tasks,
    strategicGoals,
    habits,
    knowledgeNotes,
    budgetCategories,
    savingsGoals,
  } = params;

  const context = {
    todayStr,
    weeklyWorkHours,
    ...(aiPrivacy.allowGoals
      ? {
          existingGoals: strategicGoals.slice(0, 10).map(g => ({
            id: g.id,
            title: g.title,
            lifeAreaId: g.lifeAreaId,
            deadline: g.deadline,
          })),
        }
      : {}),
    ...(aiPrivacy.allowTasks
      ? {
          openTasksCount: tasks.filter(t => !t.completed).length,
          todayTasksCount: tasks.filter(t => !t.completed && t.date === todayStr).length,
        }
      : {}),
    ...(aiPrivacy.allowHabits
      ? {
          existingHabits: habits.slice(0, 10).map(h => h.name),
        }
      : {}),
    ...(aiPrivacy.allowNotes
      ? {
          recentNotes: knowledgeNotes
            .filter(n => !n.isArchived)
            .slice(0, 8)
            .map(n => ({ id: n.id, title: n.title, category: n.category })),
        }
      : {}),
    ...(aiPrivacy.allowFinance
      ? {
          budgetCategories: budgetCategories.slice(0, 12).map(c => ({
            name: c.name,
            type: c.type || 'expense',
            limit: c.limit,
          })),
          savingsGoals: savingsGoals.slice(0, 6).map(s => ({
            title: s.title,
            current: s.current,
            target: s.target,
          })),
        }
      : {}),
  };

  return postAiJson<CoPlanResponse>('/api/ai/co-plan', {
    focusArea,
    phase,
    initialIdea,
    questionAnswers,
    refinementMessage,
    currentDraft,
    conversationHistory,
    context,
  });
}

// ─── 11. ШІ-документування та налаштування нотаток з диктування ─────────────

export interface NoteStructureVariant {
  id: string;
  styleName: string;
  description: string;
  title: string;
  category: NoteCategory;
  content: string;
  tags: string[];
  checklist: string[];
  suggestedGoalIds: number[];
  suggestedTaskIds: number[];
  suggestedEventIds: number[];
}

export interface NoteStructureResult {
  cleanedTranscript: string;
  setupRecommendation: string;
  variants: NoteStructureVariant[];
}

export async function structureDictatedNote(params: {
  rawText: string;
  todayStr: string;
  existingTags: string[];
  existingGoals: StrategicGoal[];
  existingTasks: Task[];
  existingEvents: CalendarEvent[];
  aiPrivacy?: AiPrivacySettings;
}): Promise<NoteStructureResult> {
  const privacy = params.aiPrivacy ?? DEFAULT_AI_PRIVACY;
  return postAiJson<NoteStructureResult>('/api/ai/note-structure', {
    rawText: params.rawText,
    todayStr: params.todayStr,
    existingTags: privacy.allowNotes ? params.existingTags.slice(0, 30) : [],
    existingGoals: privacy.allowGoals
      ? params.existingGoals
          .filter(g => matchesGoalScope(g, 'personal') && g.status !== 'completed')
          .slice(0, 20)
          .map(g => ({ id: g.id, title: g.title }))
      : [],
    existingTasks: privacy.allowTasks
      ? params.existingTasks
          .filter(t => !t.completed)
          .slice(0, 30)
          .map(t => ({ id: t.id, title: t.title, date: t.date }))
      : [],
    existingEvents: privacy.allowCalendar
      ? params.existingEvents
          .slice(0, 25)
          .map(e => ({ id: e.id, title: e.title, date: e.date }))
      : [],
  });
}

