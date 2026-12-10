import type {
  BudgetCategory,
  CalendarEvent,
  Habit,
  RiskScore,
  SavingsGoal,
  StrategicGoal,
  Task,
  Transaction,
  UserProfile,
} from '../context/AppContext';
import { habitAnalytics, weeklyStats, monthlyStats } from '../utils/stats';

export class AIConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AIConfigError';
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

async function postAiJson<T>(endpoint: string, payload: unknown): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Не вдалося зʼєднатися з сервером ШІ: ${msg}`);
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    if (response.status === 405) {
      throw new AIConfigError(
        'Сервер ШІ недоступний за цією адресою (помилка 405). Статичний хостинг (наприклад GitHub Pages або vite preview) не виконує серверну частину server.ts. Запускайте додаток через Node.js-сервер (npm run dev / npm start) або вкажіть адресу бекенду у VITE_API_BASE_URL.'
      );
    }
    const errMessage =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Помилка сервера ШІ (${response.status})`;
    if (response.status === 503 || response.status === 403) {
      throw new AIConfigError(errMessage);
    }
    throw new Error(errMessage);
  }

  return data as T;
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
  type: 'income' | 'expense';
  category: string;
  date: string;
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

export interface NaturalLanguageParseResult {
  summary: string;
  tasks: ParsedTaskDraft[];
  events: ParsedEventDraft[];
  transactions: ParsedTransactionDraft[];
  habits: ParsedHabitDraft[];
  goals: ParsedGoalDraft[];
}

export async function parseNaturalLanguageInput(
  text: string,
  categories: BudgetCategory[],
  todayStr: string
): Promise<NaturalLanguageParseResult> {
  const expenseCats = categories.filter(c => (c.type || 'expense') === 'expense').map(c => c.name);
  const incomeCats = categories.filter(c => c.type === 'income').map(c => c.name);

  return postAiJson<NaturalLanguageParseResult>('/api/ai/parse', {
    text,
    expenseCats,
    incomeCats,
    todayStr,
  });
}

// ─── 2. Сканер чеків по фото ──────────────────────────────────────────────────

export interface ReceiptScanResult {
  merchant: string;
  title: string;
  totalAmount: number;
  date: string;
  category: string;
  items: { name: string; price: number }[];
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

// ─── 3. Повний ШІ-аудит та аналітика системи ─────────────────────────────────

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
}

export function buildCompactSystemSummary(input: SystemSnapshotInput) {
  const {
    userProfile, tasks, habits, transactions, budgetCategories,
    savingsGoals, strategicGoals, calendarEvents, riskScore, todayStr,
  } = input;

  const currentMonthPrefix = todayStr.slice(0, 7);
  const monthTx = transactions.filter(t => t.date?.startsWith(currentMonthPrefix));
  const totalIncome = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const monthIncome = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const monthExpenses = monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const categoryBreakdown = budgetCategories.map(cat => {
    const spentAll = transactions
      .filter(t => t.type === (cat.type || 'expense') && t.category === cat.name)
      .reduce((s, t) => s + t.amount, 0);
    const spentMonth = monthTx
      .filter(t => t.type === (cat.type || 'expense') && t.category === cat.name)
      .reduce((s, t) => s + t.amount, 0);
    return {
      id: cat.id,
      name: cat.name,
      type: cat.type || 'expense',
      limit: cat.limit,
      spentMonth,
      spentAll,
    };
  });

  const overdueTasks = tasks.filter(t => !t.completed && t.deadline && t.deadline < todayStr);
  const completedTasks = tasks.filter(t => t.completed);
  const hSummary = habitAnalytics(habits);
  const weekSummary = weeklyStats(tasks);
  const monthSummary = monthlyStats(tasks);

  return {
    todayStr,
    profile: {
      name: `${userProfile.firstName} ${userProfile.lastName}`.trim(),
      primaryFocus: userProfile.primaryFocus,
      weeklyWorkHours: userProfile.weeklyWorkHours,
      monthlyIncomeTarget: userProfile.monthlyIncome,
      monthlyExpenseLimit: userProfile.monthlyExpenseLimit,
      monthlySavingsTarget: userProfile.monthlySavingsTarget,
      vision: userProfile.vision || '',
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
      categories: categoryBreakdown,
      savingsGoals: savingsGoals.map(g => ({
        title: g.title,
        kind: g.kind,
        current: g.current,
        target: g.target,
      })),
    },
    strategy: strategicGoals.map(g => ({
      title: g.title,
      deadline: g.deadline,
      stepsTotal: g.steps.length,
      stepsDone: g.steps.filter(s => s.done).length,
      steps: g.steps.map(s => ({ title: s.title, done: s.done, deadline: s.deadline })),
    })),
    riskScore,
  };
}

export async function generateSystemAnalyticsAudit(input: SystemSnapshotInput): Promise<AIAnalyticsAudit> {
  const summary = buildCompactSystemSummary(input);
  return postAiJson<AIAnalyticsAudit>('/api/ai/audit', { summary });
}

// ─── 4. Помічник планування для Стратегії, Планера та Фінансів ──────────────

export interface StrategyDecompositionResult {
  advice: string;
  steps: { title: string; deadline: string; comment: string }[];
  tasks: { title: string; date: string; time: string; duration: number; priority: 'High' | 'Medium' | 'Low'; desc: string }[];
}

export async function generateStrategyDecomposition(params: {
  goalTitle: string;
  deadline: string;
  vision?: string;
  existingSteps: string[];
  todayStr: string;
}): Promise<StrategyDecompositionResult> {
  return postAiJson<StrategyDecompositionResult>('/api/ai/strategy', params);
}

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
  };

  return postAiJson<PlannerOptimizationResult>('/api/ai/planner', {
    dateStr: params.dateStr,
    payload,
  });
}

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
}): Promise<FinanceOptimizationResult> {
  return postAiJson<FinanceOptimizationResult>('/api/ai/finance', { params });
}
