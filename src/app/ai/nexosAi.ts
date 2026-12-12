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
  type RiskScore,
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
  calculateFopSummary,
  computeTotalCashUah,
  getAccountScope,
  getSavingsGoalScope,
  getTransactionScope,
  type WorkspaceMode,
} from '../utils/fop';

export class AIConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AIConfigError';
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

let syncedAiStyleCache: string | null = null;

export function setSyncedAiStyle(style?: string) {
  if (style) {
    syncedAiStyleCache = style;
  }
}

function getStoredAiStyle(): string {
  if (syncedAiStyleCache) return syncedAiStyleCache;
  try {
    return localStorage.getItem('nexos_ai_style') || 'friendly';
  } catch {
    return 'friendly';
  }
}

async function postAiJson<T>(endpoint: string, payload: Record<string, unknown>): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const language = getStoredLanguage();
  const bodyPayload = {
    aiStyle: getStoredAiStyle(),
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
    throw new Error(`${getTranslation(language, 'aiErr.generic')} (${msg})`);
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    if (response.status === 405) {
      throw new AIConfigError(getTranslation(language, 'aiErr.htmlProxy'));
    }
    const errMessage =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `${getTranslation(language, 'aiErr.generic')} (${response.status})`;
    if (response.status === 503 || response.status === 403 || response.status === 401) {
      throw new AIConfigError(errMessage);
    }
    throw new Error(errMessage);
  }

  return data as T;
}

function compactNotes(notes?: DayNote[]) {
  return (notes || []).slice(0, 6).map(n => ({
    date: n.date,
    title: n.title,
    content: n.content.slice(0, 500),
  }));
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
  dayNotes?: DayNote[]
): Promise<NaturalLanguageParseResult> {
  const expenseCats = categories.filter(c => (c.type || 'expense') === 'expense').map(c => c.name);
  const incomeCats = categories.filter(c => c.type === 'income').map(c => c.name);

  return postAiJson<NaturalLanguageParseResult>('/api/ai/parse', {
    text,
    expenseCats,
    incomeCats,
    todayStr,
    notesContext: compactNotes(dayNotes),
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
  todayStr: string
): Promise<ReceiptScanResult> {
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
  todayStr: string
): Promise<NotePhotoScanResult> {
  const expenseCats = categories.filter(c => (c.type || 'expense') === 'expense').map(c => c.name);
  const incomeCats = categories.filter(c => c.type === 'income').map(c => c.name);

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
  healthScore: number;
  executiveSummary: string;
  criticalPoints: {
    title: string;
    area: 'finance' | 'tasks' | 'habits' | 'strategy';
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
  riskScore: RiskScore;
  todayStr: string;
  dayNotes?: DayNote[];
  pomodoroLogs?: PomodoroSessionLog[];
  financeAccounts?: FinanceAccount[];
  activeWorkspaceMode?: WorkspaceMode;
}

export function buildCompactSystemSummary(input: SystemSnapshotInput) {
  const {
    userProfile, tasks, habits, transactions, budgetCategories,
    savingsGoals, strategicGoals, calendarEvents, riskScore, todayStr,
    dayNotes = [], pomodoroLogs = [], financeAccounts = [], activeWorkspaceMode = 'personal',
  } = input;

  const currentMonthPrefix = todayStr.slice(0, 7);
  const prevMonthDate = subMonths(new Date(`${todayStr}T12:00:00`), 1);
  const prevMonthPrefix = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;

  const uahOperating = transactions.filter(t => (t.currency || 'UAH') === 'UAH' && !isInternalTransfer(t));
  const monthTx = uahOperating.filter(t => t.date?.startsWith(currentMonthPrefix));
  const prevMonthTx = uahOperating.filter(t => t.date?.startsWith(prevMonthPrefix));

  const totalIncome = uahOperating.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = uahOperating.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const monthIncome = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const monthExpenses = monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const prevMonthIncome = prevMonthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const prevMonthExpenses = prevMonthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const foreignCurrencies = (['USD', 'EUR', 'PLN', 'GBP'] as CurrencyCode[])
    .map(cur => {
      const curOps = transactions.filter(t => (t.currency || 'UAH') === cur && !isInternalTransfer(t));
      const inc = curOps.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const exp = curOps.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      return { currency: cur, income: inc, expenses: exp, net: inc - exp };
    })
    .filter(c => c.income > 0 || c.expenses > 0);

  const categoryBreakdown = budgetCategories.map(cat => {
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
  });

  const overdueTasks = tasks.filter(t => !t.completed && t.deadline && t.deadline < todayStr);
  const completedTasks = tasks.filter(t => t.completed);
  const currentMonthTasksDone = tasks.filter(t => t.completed && (t.date || '').startsWith(currentMonthPrefix)).length;
  const prevMonthTasksDone = tasks.filter(t => t.completed && (t.date || '').startsWith(prevMonthPrefix)).length;
  const hSummary = habitAnalytics(habits);
  const weekSummary = weeklyStats(tasks);
  const monthSummary = monthlyStats(tasks);
  const goalFlow = buildGoalFlowMetrics(
    strategicGoals,
    tasks,
    transactions,
    savingsGoals,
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
  }));
  const fopSummary = userProfile.fopConfig?.enabled
    ? calculateFopSummary(transactions, financeAccounts, userProfile.fopConfig, new Date(`${todayStr}T12:00:00`))
    : null;
  const personalUahOps = uahOperating.filter(t => getTransactionScope(t, financeAccounts) === 'personal');
  const fopUahOps = uahOperating.filter(t => getTransactionScope(t, financeAccounts) === 'fop');
  const personalMonthTx = personalUahOps.filter(t => t.date?.startsWith(currentMonthPrefix));
  const fopMonthTx = fopUahOps.filter(t => t.date?.startsWith(currentMonthPrefix));
  const personalCashUah = computeTotalCashUah(transactions, financeAccounts, userProfile.fopConfig?.fxRates, 'personal');
  const fopCashUah = computeTotalCashUah(transactions, financeAccounts, userProfile.fopConfig?.fxRates, 'fop');

  return {
    todayStr,
    activeWorkspaceMode,
    profile: {
      name: `${userProfile.firstName} ${userProfile.lastName}`.trim(),
      primaryFocus: userProfile.primaryFocus,
      weeklyWorkHours: userProfile.weeklyWorkHours,
      monthlyIncomeTarget: userProfile.monthlyIncome,
      monthlyExpenseLimit: userProfile.monthlyExpenseLimit,
      monthlySavingsTarget: userProfile.monthlySavingsTarget,
      fopMonthlyIncomeTarget: userProfile.fopMonthlyIncome ?? 0,
      fopMonthlyExpenseLimit: userProfile.fopMonthlyExpenseLimit ?? 0,
      fopMonthlySavingsTarget: userProfile.fopMonthlySavingsTarget ?? 0,
      vision: userProfile.vision || '',
    },
    historicalComparison: {
      currentMonthPrefix,
      prevMonthPrefix,
      monthIncome,
      prevMonthIncome,
      monthExpenses,
      prevMonthExpenses,
      currentMonthTasksDone,
      prevMonthTasksDone,
      habits7dRate: hSummary.overallRate7d,
      habitsPrev7dRate: hSummary.prevRate7d,
      habitsDeltaPercent: hSummary.deltaPercent,
    },
    tasks: {
      total: tasks.length,
      completed: completedTasks.length,
      pending: tasks.length - completedTasks.length,
      overdueCount: overdueTasks.length,
      overdueSamples: overdueTasks.slice(0, 6).map(t => ({ title: t.title, deadline: t.deadline, priority: t.priority })),
      highPriorityPending: tasks.filter(t => !t.completed && t.priority === 'High').slice(0, 6).map(t => t.title),
      weeklyStats: weekSummary,
      monthlyStats: monthSummary,
    },
    pomodoro: {
      recentDays: pomodoroLogs.slice(0, 14),
    },
    calendarEventsCount: calendarEvents.length,
    habits: {
      count: habits.length,
      overallRate7d: hSummary.overallRate7d,
      deltaPercent: hSummary.deltaPercent,
      items: hSummary.perHabit.map(h => ({ name: h.name, streak: h.streak, rate7d: h.rate7d, delta: h.delta })),
    },
    finance: {
      totalIncome,
      totalExpenses,
      balance: totalIncome - totalExpenses,
      monthIncome,
      monthExpenses,
      personalContour: {
        cashUah: personalCashUah,
        monthIncomeUah: personalMonthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0),
        monthExpenseUah: personalMonthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
      },
      fopContour: {
        cashUah: fopCashUah,
        monthIncomeUah: fopMonthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0),
        monthExpenseUah: fopMonthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
      },
      foreignCurrencies,
      accounts: financeAccounts.map(a => ({ name: a.name, kind: a.kind, currency: a.currency, scope: getAccountScope(a) })),
      categories: categoryBreakdown,
      savingsGoals: savingsGoals.map(g => ({
        title: g.title,
        kind: g.kind,
        scope: getSavingsGoalScope(g),
        current: g.current,
        target: g.target,
      })),
    },
    strategy: strategicGoals.map(g => ({
      title: g.title,
      deadline: g.deadline,
      scope: g.scope || 'shared',
      approach: g.approach || '',
      stepsTotal: g.steps.length,
      stepsDone: g.steps.filter(s => s.done).length,
      steps: g.steps.map(s => ({ title: s.title, done: s.done, deadline: s.deadline })),
    })),
    recentNotesAndDaySummaries: dayNotes.slice(0, 8).map(n => ({
      date: n.date,
      source: n.source,
      title: n.title,
      content: n.content.slice(0, 400),
      highlights: n.highlights || [],
      nextDayFocus: n.nextDayFocus || [],
    })),
    projectUnitEconomics: goalFlow,
    fopSummary,
    riskScore,
  };
}

export async function generateSystemAnalyticsAudit(input: SystemSnapshotInput): Promise<AIAnalyticsAudit> {
  const summary = buildCompactSystemSummary(input);
  return postAiJson<AIAnalyticsAudit>('/api/ai/audit', { summary });
}

// ─── 5. Помічник планування для Стратегії (підходи, плани, автоприв'язка) ────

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
  approaches?: StrategyApproach[];
  steps: { title: string; deadline: string; comment: string }[];
  tasks: { title: string; date: string; time: string; duration: number; priority: 'High' | 'Medium' | 'Low'; desc: string }[];
}

export async function generateStrategyDecomposition(params: {
  goalTitle: string;
  deadline: string;
  vision?: string;
  existingSteps: string[];
  existingHabits?: string[];
  dayNotes?: DayNote[];
  todayStr: string;
}): Promise<StrategyDecompositionResult> {
  return postAiJson<StrategyDecompositionResult>('/api/ai/strategy', {
    goalTitle: params.goalTitle,
    deadline: params.deadline,
    vision: params.vision,
    existingSteps: params.existingSteps,
    existingHabits: params.existingHabits || [],
    notesContext: compactNotes(params.dayNotes),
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
}): Promise<PlannerOptimizationResult> {
  const payload = {
    targetDate: params.dateStr,
    dayTasks: params.dayTasks.map(t => ({
      title: t.title,
      time: t.time,
      duration: t.duration,
      priority: t.priority,
      completed: t.completed,
    })),
    dayEvents: params.dayEvents.map(e => ({ title: e.title, time: e.time, endTime: e.endTime })),
    unscheduledOrPendingTasks: params.backlogTasks.slice(0, 8).map(t => ({
      title: t.title,
      priority: t.priority,
      deadline: t.deadline,
    })),
    activeGoals: params.strategicGoals.slice(0, 5).map(g => ({ title: g.title, deadline: g.deadline })),
    recentNotesAndSummaries: compactNotes(params.dayNotes),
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
  fopSummary?: ReturnType<typeof calculateFopSummary> | null;
}): Promise<FinanceOptimizationResult> {
  return postAiJson<FinanceOptimizationResult>('/api/ai/finance', { params });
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
}): Promise<DaySummaryAIResult> {
  const dayTasks = params.tasks.filter(t => !t.date || t.date === params.dateStr);
  const dayTx = params.transactions.filter(t => t.date === params.dateStr);
  const dayEvents = params.calendarEvents.filter(ev => ev.date === params.dateStr);
  const daySnapshot = {
    dateStr: params.dateStr,
    tasksCompleted: dayTasks.filter(t => t.completed).map(t => ({ title: t.title, duration: t.duration })),
    tasksPending: dayTasks.filter(t => !t.completed).map(t => ({ title: t.title, priority: t.priority })),
    habitsCompleted: params.habits.filter(h => (h.completedDates || []).includes(params.dateStr) || (h.day === params.dateStr && h.completedToday)).map(h => h.name),
    habitsTotal: params.habits.length,
    pomodoroSessions: params.pomodoroLog?.completedSessions || 0,
    pomodoroFocusMinutes: params.pomodoroLog?.focusMinutes || 0,
    transactions: dayTx.map(t => ({ title: t.title, type: t.type, amount: t.amount, currency: t.currency || 'UAH', category: t.category })),
    events: dayEvents.map(e => ({ title: e.title, time: e.time, completed: Boolean(e.completed) })),
    activeGoals: params.strategicGoals.slice(0, 4).map(g => g.title),
    notesWrittenThatDay: params.existingNotesForDay.filter(n => n.source !== 'ai-summary').map(n => ({ title: n.title, content: n.content.slice(0, 400) })),
  };

  return postAiJson<DaySummaryAIResult>('/api/ai/day-summary', {
    dateStr: params.dateStr,
    daySnapshot,
  });
}
