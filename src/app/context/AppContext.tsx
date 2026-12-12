import { createContext, useContext, useEffect, useRef, useState, useCallback, useMemo, ReactNode } from 'react';
import { Backend, useMonthlyTransactions, useSyncedState } from '../data/sync';
import { setSyncedAiStyle } from '../ai/nexosAi';
import { showWebNotification } from '../utils/webNotifications';
import {
  isInternalTransfer,
  rollHabit,
  eventMatchesDate,
  isEventCompletedOnDate,
} from '../utils/domainHelpers';

export { isInternalTransfer, rollHabit, eventMatchesDate, isEventCompletedOnDate };
import { Splash } from '../auth/AuthGate';
import type { AppUser } from '../auth/AuthContext';
import { toDateStr } from '../utils/date';
import { getDateLocale, getIntlLocale, useLanguage } from '../i18n/LanguageContext';
import { getStoredLanguage, getTranslation, LANGUAGES, LANG_STORAGE_KEY, type Language } from '../i18n/translations';
import {
  FOP_TAX_CATEGORY,
  generateFopTaxDeadlines,
  getAccountScope,
  getBudgetCategoryScope,
  getDefaultFopConfig,
  getTransactionScope,
  type CategoryScope,
  type FopConfig,
  type WorkspaceMode,
} from '../utils/fop';
import { buildFopDeadlineLabels } from '../i18n/helpers';

export const SCHEMA_VERSION = 2;

// Унікальні числові ID: кілька записів, створених в одну мілісекунду, не збігаються
let lastId = 0;
export function newId(): number {
  const now = Date.now();
  lastId = now > lastId ? now : lastId + 1;
  return lastId;
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Task {
  id: number;
  title: string;
  completed: boolean;
  tag?: string;
  progress: number;
  desc: string;
  time?: string;
  duration?: number;
  priority?: 'High' | 'Medium' | 'Low';
  goalId?: number;
  date?: string;
  deadline?: string;
  deadlineTime?: string;
  completedAt?: string;
}

export interface Habit {
  id: number;
  name: string;
  icon: string;
  streak: number;
  completedToday: boolean;
  history: boolean[];
  /** Дати виконання у форматі РРРР-ММ-ДД для точної аналітики звичок */
  completedDates?: string[];
  /** Дата (РРРР-ММ-ДД), до якої належить completedToday; потрібна для щоденного скидання */
  day?: string;
}

export type CurrencyCode = 'UAH' | 'USD' | 'EUR' | 'PLN' | 'GBP';

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; label: string }> = {
  UAH: { symbol: '₴', label: 'Гривня (UAH)' },
  USD: { symbol: '$', label: 'Долар (USD)' },
  EUR: { symbol: '€', label: 'Євро (EUR)' },
  PLN: { symbol: 'zł', label: 'Злотий (PLN)' },
  GBP: { symbol: '£', label: 'Фунт (GBP)' },
};

export function formatMoney(amount: number, currency: CurrencyCode = 'UAH', lang?: Language): string {
  const sym = CURRENCY_META[currency]?.symbol || '₴';
  const intlLoc = getIntlLocale(lang ?? getStoredLanguage());
  return `${sym}${Number(amount || 0).toLocaleString(intlLoc, { maximumFractionDigits: 2 })}`;
}

export interface TransactionItem {
  name: string;
  price: number;
  qty?: number;
}

export interface Transaction {
  id: number;
  title: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  date: string;
  currency?: CurrencyCode;
  accountId?: number;
  merchant?: string;
  items?: TransactionItem[];
  note?: string;
  isTransfer?: boolean;
  externalId?: string;
  goalId?: number;
  scope?: WorkspaceMode;
  isFopIncome?: boolean;
  isTaxPayment?: boolean;
}

export interface FinanceAccount {
  id: number;
  name: string;
  kind: 'card' | 'cash' | 'savings';
  currency: CurrencyCode;
  initialBalance: number;
  scope?: WorkspaceMode;
  color?: string;
  icon?: string;
}

export type EventRecurrence = 'none' | 'daily' | 'every_n_days' | 'weekly_days' | 'monthly' | 'yearly';

export interface CalendarEvent {
  id: number;
  title: string;
  date: string;
  time: string;
  endTime?: string;
  description: string;
  color: 'blue' | 'emerald' | 'amber' | 'purple' | 'rose';
  completed?: boolean;
  completedDates?: string[];
  recurrence?: EventRecurrence;
  repeatIntervalDays?: number;
  repeatDaysOfWeek?: number[];
  repeatUntil?: string;
  isHoliday?: boolean;
}

export interface SavingsGoal {
  id: number;
  title: string;
  target: number;
  current: number;
  icon: string;
  color: string;
  kind: 'piggybank' | 'reserve' | 'cushion';
  scope?: WorkspaceMode;
  strategicGoalId?: number;
  strategicStepId?: number;
}

export interface StrategicStep {
  id: number;
  title: string;
  progress: number;
  done: boolean;
  targetAmount?: number;
  deadline?: string;
  comment?: string;
}

export interface StrategicGoal {
  id: number;
  title: string;
  deadline: string;
  steps: StrategicStep[];
  scope?: WorkspaceMode;
  approach?: string;
  linkedHabitIds?: number[];
}

export interface BudgetCategory {
  id: number;
  name: string;
  emoji: string;
  limit: number;
  type: 'income' | 'expense';
  scope?: CategoryScope;
}

export interface PomodoroSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLongBreak: number;
  autoStartBreak: boolean;
}

export interface PomodoroSessionLog {
  date: string;
  completedSessions: number;
  focusMinutes: number;
}

export interface DayNote {
  id: number;
  date: string;
  title: string;
  content: string;
  source: 'manual' | 'ai-summary' | 'photo-note';
  highlights?: string[];
  nextDayFocus?: string[];
  mood?: string;
  autoGenerated?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type ActivityModule = 'tasks' | 'habits' | 'finance' | 'strategy' | 'system' | 'analytics';
export type ActivityStatus = 'success' | 'warning' | 'info' | 'error';
export type ActivityType =
  | 'task_completed' | 'task_added' | 'task_removed'
  | 'habit_checked' | 'habit_unchecked' | 'habit_removed'
  | 'transaction_added'
  | 'goal_updated' | 'okr_updated' | 'kr_completed'
  | 'onboarding_completed' | 'system' | 'login'
  | 'settings_changed' | 'plan_upgraded';

export interface ActivityEntry {
  id: number;
  type: ActivityType;
  title: string;
  description: string;
  timestamp: string;
  module: ActivityModule;
  status: ActivityStatus;
  params?: Record<string, unknown>;
}

export type NotificationType = 'warning' | 'info' | 'critical';

export interface AppNotification {
  id: number;
  type: NotificationType;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  module: ActivityModule;
  action?: { label: string; path: string };
}

export interface NotificationPreferences {
  activeHoursEnabled: boolean;
  activeStart: string;
  activeEnd: string;
  quietHoursEnabled: boolean;
  quietStart: string;
  quietEnd: string;
  categories: {
    finance: {
      enabled: boolean;
      sub: { budgetLimit: boolean; largeExpense: boolean; savingsGoal: boolean };
    };
    tasks: {
      enabled: boolean;
      sub: { deadlines: boolean; overload: boolean; dailyFocus: boolean };
    };
    habits: {
      enabled: boolean;
      sub: { streakRisk: boolean; dailyReminder: boolean; milestones: boolean };
    };
    strategy: {
      enabled: boolean;
      sub: { stepDeadlines: boolean; goalProgress: boolean };
    };
    analytics: {
      enabled: boolean;
      sub: { weeklyReport: boolean; riskAlerts: boolean };
    };
  };
}

export type AnalyticsWidgetId =
  | 'productivity'
  | 'habits'
  | 'charts'
  | 'activity'
  | 'financeChart'
  | 'strategyProgress'
  | 'scenarios'
  | 'riskSummary';

export interface AnalyticsConfig {
  order: AnalyticsWidgetId[];
  hidden: AnalyticsWidgetId[];
  defaultActivityPeriod: 'day' | 'month' | 'year';
}

export type RecommendationType = 'productivity' | 'finance' | 'health' | 'strategy';

export interface Recommendation {
  id: number;
  title: string;
  description: string;
  confidence: number;
  type: RecommendationType;
  priority: 'high' | 'medium' | 'low';
  icon: string;
  action?: { label: string; path: string };
}

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface RiskIndicator {
  label: string;
  value: number;
  threshold: number;
  status: RiskLevel;
  description: string;
}

export interface RiskScore {
  total: number;
  level: RiskLevel;
  indicators: RiskIndicator[];
}

export type DesignTheme = 'classic' | 'minimal' | 'editorial' | 'festive';
export type LayoutFormat = 'standard' | 'compact' | 'executive';
export type AIStyle =
  | 'friendly'
  | 'aggressive'
  | 'instructive'
  | 'analytical'
  | 'conversational'
  | 'gopstop'
  | 'director';

export const AI_STYLES: Record<AIStyle, { label: string; emoji: string; shortDesc: string }> = {
  friendly: { label: 'Дружній', emoji: '🤝', shortDesc: 'Тепла підтримка й партнерський тон' },
  aggressive: { label: 'Агресивний', emoji: '🔥', shortDesc: 'Жорстко, без відмазок і жалю' },
  instructive: { label: 'Повчальний', emoji: '🎓', shortDesc: 'Мудрий ментор з уроками й порадами' },
  analytical: { label: 'Аналітичний', emoji: '📊', shortDesc: 'Сухі факти, цифри й логіка' },
  conversational: { label: 'Розмовний', emoji: '💬', shortDesc: 'Легкий, живий діалог без офіціозу' },
  gopstop: { label: 'Гоп-стоп', emoji: '😎', shortDesc: 'Зухвалий районний сленг по суті' },
  director: { label: 'Директорський', emoji: '👔', shortDesc: 'Діловий тон CEO: KPI, чіткі задачі' },
};

export interface UIPreferences {
  density: 'compact' | 'comfortable' | 'spacious';
  complexity: 'beginner' | 'intermediate' | 'advanced';
  language: Language;
  notificationFrequency: 'minimal' | 'normal' | 'all';
  recommendationType: 'conservative' | 'balanced' | 'aggressive';
  automationLevel: 'manual' | 'assisted' | 'auto';
  designTheme?: DesignTheme;
  layoutFormat?: LayoutFormat;
  festiveMode?: boolean;
  aiStyle?: AIStyle;
  workspaceMode?: WorkspaceMode;
}

export interface FeedbackEntry {
  id: number;
  kind: 'comment' | 'suggestion' | 'bug';
  title: string;
  message: string;
  area: string;
  resolved: boolean;
  createdAt: string;
}

export interface UserProfile {
  firstName: string;
  lastName: string;
  email: string;
  avatar?: string;
  primaryFocus: 'productivity' | 'finance' | 'health' | 'balanced';
  goals: string[];
  weeklyWorkHours: number;
  monthlyIncome: number;
  monthlyExpenseLimit: number;
  monthlySavingsTarget: number;
  fopMonthlyIncome?: number;
  fopMonthlyExpenseLimit?: number;
  fopMonthlySavingsTarget?: number;
  mainChallenge: string;
  /** Особисте бачення (сторінка «Стратегія») */
  vision?: string;
  /** Автоматичне формування щоденних ШІ-підсумків дня */
  autoDaySummary?: boolean;
  /** Версія схеми даних профілю */
  schemaVersion?: number;
  /** Профіль українського ФОП / фрилансера */
  fopConfig?: FopConfig;
  /** Позначені виконаними ключі дедлайнів ФОП */
  completedFopDeadlines?: string[];
  onboardingCompleted: boolean;
}

export interface NexosFullBackup {
  app: 'NEXOS';
  schemaVersion: number;
  exportedAt: string;
  data: {
    userProfile?: Partial<UserProfile>;
    uiPreferences?: Partial<UIPreferences>;
    tasks?: Task[];
    habits?: Habit[];
    transactions?: Transaction[];
    financeAccounts?: FinanceAccount[];
    savingsGoals?: SavingsGoal[];
    strategicGoals?: StrategicGoal[];
    budgetCategories?: BudgetCategory[];
    calendarEvents?: CalendarEvent[];
    analyticsConfig?: Partial<AnalyticsConfig>;
    notificationPreferences?: Partial<NotificationPreferences>;
    pomodoroSettings?: Partial<PomodoroSettings>;
    pomodoroLogs?: PomodoroSessionLog[];
    dayNotes?: DayNote[];
    feedbackEntries?: FeedbackEntry[];
  };
}

// ─── Context Type ─────────────────────────────────────────────────────────────

interface AppContextType {
  // Theme
  isDarkMode: boolean;
  toggleDarkMode: () => void;

  // User
  userProfile: UserProfile;
  updateUserProfile: (updates: Partial<UserProfile>) => void;
  toggleFopDeadline: (deadlineKey: string) => void;
  completeOnboarding: (profile: Partial<UserProfile>) => void;
  reopenOnboarding: () => void;

  // UI Preferences & Workspace Mode
  uiPreferences: UIPreferences;
  updateUIPreferences: (updates: Partial<UIPreferences>) => void;
  workspaceMode: WorkspaceMode;
  setWorkspaceMode: (mode: WorkspaceMode) => void;

  // Analytics Config
  analyticsConfig: AnalyticsConfig;
  updateAnalyticsConfig: (updates: Partial<AnalyticsConfig>) => void;

  // Notification Preferences
  notificationPreferences: NotificationPreferences;
  updateNotificationPreferences: (updates: Partial<NotificationPreferences>) => void;

  // Tasks
  tasks: Task[];
  toggleTask: (id: number) => void;
  completeTaskWithTime: (id: number, actualTime?: string, actualDuration?: number) => void;
  addTask: (task: Omit<Task, 'id'>) => void;
  updateTask: (task: Task) => void;
  removeTask: (id: number) => void;

  // Habits
  habits: Habit[];
  toggleHabit: (id: number) => void;
  addHabit: (name: string, icon: string) => Habit;
  removeHabit: (id: number) => void;

  // Finance
  transactions: Transaction[];
  addTransaction: (t: Omit<Transaction, 'id'>) => void;
  updateTransaction: (t: Transaction) => void;
  removeTransaction: (id: number) => void;
  financeAccounts: FinanceAccount[];
  addFinanceAccount: (acc: Omit<FinanceAccount, 'id'>) => FinanceAccount;
  updateFinanceAccount: (acc: FinanceAccount) => void;
  removeFinanceAccount: (id: number) => void;
  transferBetweenAccounts: (params: {
    fromAccountId: number;
    toAccountId: number;
    amount: number;
    targetAmount?: number;
    note?: string;
    date?: string;
  }) => void;
  getAccountBalance: (accountId: number) => number;
  savingsGoals: SavingsGoal[];
  addSavingsGoal: (goal: Omit<SavingsGoal, 'id'>) => SavingsGoal;
  updateSavingsGoal: (goal: SavingsGoal) => void;
  removeSavingsGoal: (id: number) => void;
  transferSavingsFunds: (
    fromId: number | 'balance',
    toId: number | 'balance',
    amount: number,
    note?: string,
    scope?: WorkspaceMode
  ) => void;
  strategicGoals: StrategicGoal[];
  addStrategicGoal: (goal: Omit<StrategicGoal, 'id'>) => StrategicGoal;
  updateStrategicGoal: (goal: StrategicGoal) => void;
  removeStrategicGoal: (id: number) => void;
  budgetCategories: BudgetCategory[];
  addBudgetCategory: (category: Omit<BudgetCategory, 'id'>) => BudgetCategory;
  ensureBudgetCategory: (
    name: string,
    type: 'income' | 'expense',
    emoji?: string,
    limit?: number,
    scope?: CategoryScope
  ) => BudgetCategory;
  updateBudgetCategory: (category: BudgetCategory) => void;
  removeBudgetCategory: (id: number) => void;
  calendarEvents: CalendarEvent[];
  addCalendarEvent: (event: Omit<CalendarEvent, 'id'>) => void;
  updateCalendarEvent: (event: CalendarEvent) => void;
  toggleCalendarEvent: (id: number, dateStr?: string) => void;
  removeCalendarEvent: (id: number) => void;

  // Pomodoro & Focus
  pomodoroSettings: PomodoroSettings;
  updatePomodoroSettings: (updates: Partial<PomodoroSettings>) => void;
  pomodoroLogs: PomodoroSessionLog[];
  recordPomodoroSession: (focusMinutes: number, dateStr?: string) => void;

  // Notes & Daily Summaries
  dayNotes: DayNote[];
  addDayNote: (note: Omit<DayNote, 'id' | 'createdAt'>) => DayNote;
  updateDayNote: (note: DayNote) => void;
  removeDayNote: (id: number) => void;
  upsertDailySummaryNote: (dateStr: string, note: Omit<DayNote, 'id' | 'date' | 'createdAt'>) => DayNote;

  // Feedback
  feedbackEntries: FeedbackEntry[];
  addFeedback: (entry: Omit<FeedbackEntry, 'id' | 'resolved' | 'createdAt'>) => FeedbackEntry;
  toggleFeedbackResolved: (id: number) => void;
  removeFeedback: (id: number) => void;

  // Data & Backup
  clearData: (items: { tasks?: boolean; habits?: boolean; transactions?: boolean; goals?: boolean; all?: boolean }) => void;
  exportFullBackup: () => NexosFullBackup;
  importFullBackup: (raw: unknown) => boolean;

  // Activity Log
  activityLog: ActivityEntry[];
  logActivity: (entry: Omit<ActivityEntry, 'id' | 'timestamp'>) => void;

  // Notifications
  notifications: AppNotification[];
  markNotificationRead: (id: number) => void;
  markAllRead: () => void;
  dismissNotification: (id: number) => void;
  unreadCount: number;

  // Computed / Engines
  recommendations: Recommendation[];
  riskScore: RiskScore;
}

// ─── Defaults ─────────────────────────────────────────────────────────────────

function defaultProfile(user: AppUser): UserProfile {
  const [first, ...rest] = (user.name || '').split(' ');
  return {
    firstName: first || getTranslation(getStoredLanguage(), 'app.defaultUserName'),
    lastName: rest.join(' '),
    email: user.email,
    avatar: '',
    primaryFocus: 'balanced',
    goals: [],
    weeklyWorkHours: 40,
    monthlyIncome: 0,
    monthlyExpenseLimit: 0,
    monthlySavingsTarget: 0,
    mainChallenge: 'productivity',
    autoDaySummary: true,
    schemaVersion: SCHEMA_VERSION,
    onboardingCompleted: false,
  };
}

export const DEFAULT_POMODORO: PomodoroSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4,
  autoStartBreak: false,
};

const DEFAULT_BUDGET_CATEGORIES: BudgetCategory[] = [
  { id: 101, name: 'Зарплата', emoji: '💼', limit: 0, type: 'income', scope: 'personal' },
  { id: 102, name: 'Фриланс', emoji: '💻', limit: 0, type: 'income', scope: 'both' },
  { id: 103, name: 'Подарунки', emoji: '🎁', limit: 0, type: 'income', scope: 'personal' },
  { id: 104, name: 'Дохід ФОП', emoji: '🏦', limit: 0, type: 'income', scope: 'fop' },
  { id: 201, name: 'Їжа', emoji: '🍔', limit: 8000, type: 'expense', scope: 'personal' },
  { id: 202, name: 'Транспорт', emoji: '🚗', limit: 3500, type: 'expense', scope: 'personal' },
  { id: 203, name: 'Житло', emoji: '🏠', limit: 10000, type: 'expense', scope: 'personal' },
  { id: 204, name: 'Здоров’я', emoji: '💊', limit: 2500, type: 'expense', scope: 'personal' },
  { id: 205, name: 'Освіта', emoji: '🎓', limit: 2000, type: 'expense', scope: 'both' },
  { id: 206, name: 'Відпочинок', emoji: '🎮', limit: 2500, type: 'expense', scope: 'personal' },
  { id: 207, name: FOP_TAX_CATEGORY, emoji: '🧾', limit: 0, type: 'expense', scope: 'fop' },
  { id: 208, name: 'Бізнес', emoji: '🏢', limit: 0, type: 'expense', scope: 'fop' },
  { id: 209, name: 'Реклама та сервіси', emoji: '📣', limit: 0, type: 'expense', scope: 'fop' },
];

const DEFAULT_UI: UIPreferences = {
  density: 'comfortable',
  complexity: 'intermediate',
  language: 'uk',
  notificationFrequency: 'normal',
  recommendationType: 'balanced',
  automationLevel: 'assisted',
  designTheme: 'classic',
  layoutFormat: 'standard',
  festiveMode: false,
  aiStyle: 'friendly',
  workspaceMode: 'personal',
};

export const DEFAULT_ANALYTICS_CONFIG: AnalyticsConfig = {
  order: ['productivity', 'habits', 'charts', 'activity', 'financeChart', 'strategyProgress', 'scenarios', 'riskSummary'],
  hidden: [],
  defaultActivityPeriod: 'day',
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  activeHoursEnabled: true,
  activeStart: '08:00',
  activeEnd: '22:00',
  quietHoursEnabled: true,
  quietStart: '22:00',
  quietEnd: '08:00',
  categories: {
    finance: {
      enabled: true,
      sub: { budgetLimit: true, largeExpense: true, savingsGoal: true },
    },
    tasks: {
      enabled: true,
      sub: { deadlines: true, overload: true, dailyFocus: true },
    },
    habits: {
      enabled: true,
      sub: { streakRisk: true, dailyReminder: true, milestones: true },
    },
    strategy: {
      enabled: true,
      sub: { stepDeadlines: true, goalProgress: true },
    },
    analytics: {
      enabled: true,
      sub: { weeklyReport: false, riskAlerts: true },
    },
  },
};

// ─── Habit rollover imported from ../utils/domainHelpers ─────────────────────

function isQuietTimeNow(prefs: NotificationPreferences): boolean {
  if (!prefs.quietHoursEnabled) return false;
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const [qsH, qsM] = prefs.quietStart.split(':').map(Number);
  const [qeH, qeM] = prefs.quietEnd.split(':').map(Number);
  const start = qsH * 60 + qsM;
  const end = qeH * 60 + qeM;
  if (start <= end) return mins >= start && mins < end;
  return mins >= start || mins < end;
}

// ─── Recommendation Engine ────────────────────────────────────────────────────

function generateRecommendations(
  tasks: Task[],
  habits: Habit[],
  transactions: Transaction[],
  savingsGoals: SavingsGoal[],
  lang: Language = 'uk'
): Recommendation[] {
  const recs: Recommendation[] = [];

  const incompleteTasks = tasks.filter(t => !t.completed);
  const highPri = incompleteTasks.filter(t => t.priority === 'High');
  const operatingUah = transactions.filter(t => (t.currency || 'UAH') === 'UAH' && !isInternalTransfer(t));
  const totalIncome = operatingUah.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = operatingUah.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome) * 100 : 0;
  const streakAtRisk = habits.filter(h => h.streak > 3 && !h.completedToday);

  if (highPri.length >= 3) {
    recs.push({
      id: 1, title: getTranslation(lang, 'recEng.1.title'),
      description: getTranslation(lang, 'recEng.1.desc', { count: highPri.length }),
      confidence: 88, type: 'productivity', priority: 'high', icon: '⚡',
      action: { label: getTranslation(lang, 'recEng.1.action'), path: '/planner' },
    });
  }

  if (savingsRate < 20 && totalIncome > 0) {
    recs.push({
      id: 2, title: getTranslation(lang, 'recEng.2.title'),
      description: getTranslation(lang, 'recEng.2.desc', { rate: Math.round(savingsRate) }),
      confidence: 93, type: 'finance', priority: 'high', icon: '💰',
      action: { label: getTranslation(lang, 'recEng.2.action'), path: '/finance' },
    });
  }

  if (streakAtRisk.length > 0) {
    recs.push({
      id: 3, title: getTranslation(lang, 'recEng.3.title'),
      description: getTranslation(lang, 'recEng.3.desc', { name: streakAtRisk[0].name, streak: streakAtRisk[0].streak }),
      confidence: 82, type: 'health', priority: 'medium', icon: '🏃',
      action: { label: getTranslation(lang, 'recEng.3.action'), path: '/' },
    });
  }

  if (savingsRate >= 30 && totalIncome > 0) {
    recs.push({
      id: 4, title: getTranslation(lang, 'recEng.4.title'),
      description: getTranslation(lang, 'recEng.4.desc', { rate: Math.round(savingsRate) }),
      confidence: 76, type: 'finance', priority: 'low', icon: '📈',
    });
  }

  if (tasks.length > 0) {
    const completionRate = (tasks.filter(t => t.completed).length / tasks.length) * 100;
    if (completionRate < 50 && tasks.length >= 3) {
      recs.push({
        id: 5, title: getTranslation(lang, 'recEng.5.title'),
        description: getTranslation(lang, 'recEng.5.desc', { rate: Math.round(completionRate) }),
        confidence: 79, type: 'productivity', priority: 'medium', icon: '🎯',
        action: { label: getTranslation(lang, 'recEng.5.action'), path: '/planner' },
      });
    }
  }

  const slowGoals = savingsGoals.filter(g => g.target > 0 && (g.current / g.target) < 0.3);
  if (slowGoals.length > 0) {
    recs.push({
      id: 6, title: getTranslation(lang, 'recEng.6.title'),
      description: getTranslation(lang, 'recEng.6.desc', {
        title: slowGoals[0].title,
        pct: Math.round((slowGoals[0].current / slowGoals[0].target) * 100),
      }),
      confidence: 71, type: 'strategy', priority: 'low', icon: '🏦',
      action: { label: getTranslation(lang, 'recEng.6.action'), path: '/finance' },
    });
  }

  return recs.sort((a, b) => {
    const pOrd = { high: 0, medium: 1, low: 2 };
    return pOrd[a.priority] - pOrd[b.priority];
  });
}

// ─── Risk Engine ──────────────────────────────────────────────────────────────

function calculateRiskScore(
  tasks: Task[],
  habits: Habit[],
  transactions: Transaction[],
  lang: Language = 'uk'
): RiskScore {
  const indicators: RiskIndicator[] = [];
  let total = 0;

  const operatingUah = transactions.filter(t => (t.currency || 'UAH') === 'UAH' && !isInternalTransfer(t));
  const income = operatingUah.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = operatingUah.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const savingsRate = income > 0 ? ((income - expenses) / income) * 100 : 0;
  const finRisk = Math.max(0, Math.min(100, 100 - savingsRate * 2));
  indicators.push({
    label: getTranslation(lang, 'riskEng.fin.label'), value: Math.round(finRisk), threshold: 50,
    status: finRisk < 30 ? 'low' : finRisk < 55 ? 'medium' : finRisk < 75 ? 'high' : 'critical',
    description: getTranslation(lang, 'riskEng.fin.desc', { rate: Math.round(savingsRate) }),
  });
  total += finRisk * 0.35;

  const overdueTasks = tasks.filter(t => !t.completed && t.priority === 'High').length;
  const prodRisk = Math.min(100, overdueTasks * 20);
  indicators.push({
    label: getTranslation(lang, 'riskEng.prod.label'), value: Math.round(prodRisk), threshold: 40,
    status: prodRisk < 20 ? 'low' : prodRisk < 45 ? 'medium' : prodRisk < 70 ? 'high' : 'critical',
    description: getTranslation(lang, 'riskEng.prod.desc', { count: overdueTasks }),
  });
  total += prodRisk * 0.3;

  const incompHabits = habits.filter(h => !h.completedToday).length;
  const healthRisk = habits.length > 0 ? (incompHabits / habits.length) * 100 : 0;
  indicators.push({
    label: getTranslation(lang, 'riskEng.hab.label'), value: Math.round(healthRisk), threshold: 50,
    status: healthRisk < 25 ? 'low' : healthRisk < 50 ? 'medium' : healthRisk < 75 ? 'high' : 'critical',
    description: getTranslation(lang, 'riskEng.hab.desc', { done: incompHabits, total: habits.length }),
  });
  total += healthRisk * 0.2;

  const todayStr = toDateStr();
  const todayTasks = tasks.filter(t => t.date === todayStr).length;
  const overloadRisk = Math.min(100, (todayTasks / 8) * 100);
  indicators.push({
    label: getTranslation(lang, 'riskEng.ovl.label'), value: Math.round(overloadRisk), threshold: 60,
    status: overloadRisk < 40 ? 'low' : overloadRisk < 65 ? 'medium' : overloadRisk < 85 ? 'high' : 'critical',
    description: getTranslation(lang, 'riskEng.ovl.desc', { count: todayTasks }),
  });
  total += overloadRisk * 0.15;

  const score = Math.round(total);
  const level: RiskLevel = score < 25 ? 'low' : score < 50 ? 'medium' : score < 75 ? 'high' : 'critical';

  return { total: score, level, indicators };
}

// ─── Recurring calendar event helpers imported from ../utils/domainHelpers ────

// ─── Context ──────────────────────────────────────────────────────────────────

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children, backend, user, holdSplash = false, onSkipSplash, onSplashInteract }: { children: ReactNode; backend: Backend; user: AppUser; holdSplash?: boolean; onSkipSplash?: () => void; onSplashInteract?: () => void }) {
  const [isDarkMode, setIsDarkMode] = useState(() => localStorage.getItem('psos_dark') === 'true');

  const [userProfile, setUserProfile, l1] = useSyncedState<UserProfile>(backend, 'profile', () => defaultProfile(user));
  const [uiPreferences, setUIPreferences, l2] = useSyncedState<UIPreferences>(backend, 'ui', () => DEFAULT_UI);
  const [tasks, setTasks, l3] = useSyncedState<Task[]>(backend, 'tasks', () => []);
  const [habits, setHabits, l4] = useSyncedState<Habit[]>(backend, 'habits', () => []);
  const [transactions, setTransactions, l5] = useMonthlyTransactions<Transaction>(backend);
  const [savingsGoals, setSavingsGoals, l6] = useSyncedState<SavingsGoal[]>(backend, 'goals', () => []);
  const [strategicGoals, setStrategicGoals, l7] = useSyncedState<StrategicGoal[]>(backend, 'strategic-goals', () => []);
  const [budgetCategories, setBudgetCategories, l8] = useSyncedState<BudgetCategory[]>(backend, 'budget-categories', () => DEFAULT_BUDGET_CATEGORIES);
  const [activityLog, setActivityLog, l9] = useSyncedState<ActivityEntry[]>(backend, 'activity', () => []);
  const [notifications, setNotifications, l10] = useSyncedState<AppNotification[]>(backend, 'notifications', () => []);
  const [calendarEvents, setCalendarEvents, l11] = useSyncedState<CalendarEvent[]>(backend, 'calendar-events', () => []);
  const [analyticsConfig, setAnalyticsConfig, l12] = useSyncedState<AnalyticsConfig>(backend, 'analytics-config', () => DEFAULT_ANALYTICS_CONFIG);
  const [notificationPreferences, setNotificationPreferences, l13] = useSyncedState<NotificationPreferences>(backend, 'notif-prefs', () => DEFAULT_NOTIFICATION_PREFS);
  const [financeAccounts, setFinanceAccounts, l14] = useSyncedState<FinanceAccount[]>(backend, 'accounts', () => []);
  const [pomodoroSettings, setPomodoroSettings, l15] = useSyncedState<PomodoroSettings>(backend, 'pomodoro-settings', () => DEFAULT_POMODORO);
  const { language, setLanguage } = useLanguage();
  const languageRef = useRef(language);
  languageRef.current = language;
  const [pomodoroLogs, setPomodoroLogs, l16] = useSyncedState<PomodoroSessionLog[]>(backend, 'pomodoro-logs', () => []);
  const [dayNotes, setDayNotes, l17] = useSyncedState<DayNote[]>(backend, 'day-notes', () => []);
  const [feedbackEntries, setFeedbackEntries, l18] = useSyncedState<FeedbackEntry[]>(backend, 'feedback', () => []);

  const transactionsRef = useRef(transactions);
  transactionsRef.current = transactions;
  const categoriesRef = useRef(budgetCategories);
  categoriesRef.current = budgetCategories;
  const notifPrefsRef = useRef(notificationPreferences);
  notifPrefsRef.current = notificationPreferences;
  const accountsRef = useRef(financeAccounts);
  accountsRef.current = financeAccounts;
  const dayNotesRef = useRef(dayNotes);
  dayNotesRef.current = dayNotes;
  const langInitializedRef = useRef(false);

  const dataLoaded = l1 && l2 && l3 && l4 && l5 && l6 && l7 && l8 && l9 && l10 && l11 && l12 && l13 && l14 && l15 && l16 && l17 && l18;

  // ── Side effects ─────────────────────────────────────────────────────────────

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
    localStorage.setItem('psos_dark', String(isDarkMode));
  }, [isDarkMode]);

  useEffect(() => {
    const theme = uiPreferences.designTheme || (uiPreferences.festiveMode ? 'festive' : 'classic');
    const format = uiPreferences.layoutFormat || 'standard';
    const density = uiPreferences.density || 'comfortable';
    const style = uiPreferences.aiStyle && uiPreferences.aiStyle in AI_STYLES ? uiPreferences.aiStyle : 'friendly';
    document.documentElement.setAttribute('data-design', theme);
    document.documentElement.setAttribute('data-format', format);
    document.documentElement.setAttribute('data-density', density);
    document.documentElement.setAttribute('data-festive', String(Boolean(uiPreferences.festiveMode || theme === 'festive')));
    setSyncedAiStyle(style);
    try {
      localStorage.setItem('nexos_ai_style', style);
    } catch {
      // ignore storage errors
    }
  }, [uiPreferences.designTheme, uiPreferences.layoutFormat, uiPreferences.density, uiPreferences.festiveMode, uiPreferences.aiStyle]);

  useEffect(() => {
    if (!l1) return;
    if ((userProfile.schemaVersion ?? 1) < SCHEMA_VERSION) {
      setUserProfile(p => ({ ...p, schemaVersion: SCHEMA_VERSION }));
    }
  }, [l1, userProfile.schemaVersion]);

  useEffect(() => {
    if (!l2 || langInitializedRef.current) return;
    langInitializedRef.current = true;
    let storedLang: string | null = null;
    try {
      storedLang = localStorage.getItem(LANG_STORAGE_KEY);
    } catch {
      storedLang = null;
    }
    if (storedLang && storedLang in LANGUAGES) {
      if (uiPreferences.language !== storedLang) {
        setUIPreferences(p => ({ ...p, language: storedLang as Language }));
      }
    } else if (uiPreferences.language && uiPreferences.language in LANGUAGES) {
      setLanguage(uiPreferences.language);
    }
  }, [l2, uiPreferences.language, setLanguage]);

  useEffect(() => {
    if (!l8) return;
    if (budgetCategories.length === 0) {
      setBudgetCategories(DEFAULT_BUDGET_CATEGORIES);
    } else if (budgetCategories.some(category => !category.type)) {
      setBudgetCategories(current => current.map(category => ({ ...category, type: category.type || 'expense' })));
    }
  }, [l8, budgetCategories.length]);

  useEffect(() => {
    if (!l4) return;
    const roll = () => {
      const today = toDateStr();
      setHabits(prev => prev.some(h => h.day !== today) ? prev.map(h => rollHabit(h, today)) : prev);
    };
    roll();
    const timer = setInterval(roll, 60_000);
    document.addEventListener('visibilitychange', roll);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', roll); };
  }, [l4]);

  // ── Computed (memoized) ────────────────────────────────────────────────────────

  const recommendations = useMemo(
    () => generateRecommendations(tasks, habits, transactions, savingsGoals, language),
    [tasks, habits, transactions, savingsGoals, language]
  );

  const riskScore = useMemo(
    () => calculateRiskScore(tasks, habits, transactions, language),
    [tasks, habits, transactions, language]
  );

  const unreadCount = useMemo(
    () => notifications.filter(n => !n.read).length,
    [notifications]
  );

  // ── Actions ───────────────────────────────────────────────────────────────────

  const toggleDarkMode = useCallback(() => setIsDarkMode(p => !p), []);

  const updateUserProfile = useCallback(
    (updates: Partial<UserProfile>) => setUserProfile(p => ({ ...p, ...updates })),
    []
  );

  const toggleFopDeadline = useCallback((deadlineKey: string) => {
    setUserProfile(p => {
      const current = p.completedFopDeadlines || [];
      const exists = current.includes(deadlineKey);
      const next = exists ? current.filter(k => k !== deadlineKey) : [...current, deadlineKey];
      return { ...p, completedFopDeadlines: next };
    });
  }, []);

  const workspaceMode: WorkspaceMode = uiPreferences.workspaceMode === 'fop' ? 'fop' : 'personal';

  const setWorkspaceMode = useCallback((mode: WorkspaceMode) => {
    setUIPreferences(prev => (prev.workspaceMode === mode ? prev : { ...prev, workspaceMode: mode }));
    if (mode === 'fop') {
      setUserProfile(prev => {
        if (prev.fopConfig?.enabled) return prev;
        const nextCfg = prev.fopConfig
          ? { ...prev.fopConfig, enabled: true }
          : getDefaultFopConfig(3);
        return { ...prev, fopConfig: nextCfg };
      });
      setBudgetCategories(prev => {
        const names = new Set(prev.map(c => c.name.trim().toLowerCase()));
        const additions: BudgetCategory[] = [];
        if (!names.has(FOP_TAX_CATEGORY.toLowerCase())) {
          additions.push({ id: 207, name: FOP_TAX_CATEGORY, emoji: '🧾', limit: 0, type: 'expense', scope: 'fop' });
        }
        if (!names.has('бізнес')) {
          additions.push({ id: newId(), name: 'Бізнес', emoji: '🏢', limit: 0, type: 'expense', scope: 'fop' });
        }
        if (!names.has('реклама та сервіси')) {
          additions.push({ id: newId(), name: 'Реклама та сервіси', emoji: '📣', limit: 0, type: 'expense', scope: 'fop' });
        }
        if (!names.has('дохід фоп')) {
          additions.push({ id: newId(), name: 'Дохід ФОП', emoji: '🏦', limit: 0, type: 'income', scope: 'fop' });
        }
        if (additions.length === 0) return prev;
        const next = [...prev, ...additions];
        categoriesRef.current = next;
        return next;
      });
    }
  }, []);

  const updateUIPreferences = useCallback(
    (updates: Partial<UIPreferences>) => {
      if (updates.language && updates.language in LANGUAGES) {
        setLanguage(updates.language);
      }
      if (updates.aiStyle && updates.aiStyle in AI_STYLES) {
        try {
          localStorage.setItem('nexos_ai_style', updates.aiStyle);
        } catch {
          // ignore
        }
      }
      setUIPreferences(p => ({ ...p, ...updates }));
    },
    [setLanguage]
  );

  const updateAnalyticsConfig = useCallback(
    (updates: Partial<AnalyticsConfig>) => setAnalyticsConfig(p => ({ ...p, ...updates })),
    []
  );

  const updateNotificationPreferences = useCallback(
    (updates: Partial<NotificationPreferences>) => setNotificationPreferences(p => ({ ...p, ...updates })),
    []
  );

  const logActivity = useCallback((entry: Omit<ActivityEntry, 'id' | 'timestamp'>) => {
    setActivityLog(prev => [{
      ...entry,
      id: newId(),
      timestamp: new Date().toISOString(),
    }, ...prev.slice(0, 199)]);
  }, []);

  const addInternalNotification = useCallback((notif: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) => {
    if (isQuietTimeNow(notifPrefsRef.current)) return;
    setNotifications(prev => [{
      ...notif,
      id: newId(),
      timestamp: new Date().toISOString(),
      read: false,
    }, ...prev.slice(0, 199)]);
  }, []);

  const completeOnboarding = useCallback((profile: Partial<UserProfile>) => {
    setUserProfile(p => ({ ...p, ...profile, onboardingCompleted: true }));
    const lang = languageRef.current;
    logActivity({
      type: 'onboarding_completed',
      title: getTranslation(lang, 'sysLog.onboardingDoneTitle'),
      description: getTranslation(lang, 'sysLog.onboardingDoneDesc'),
      module: 'system',
      status: 'success',
    });
  }, [logActivity]);

  const reopenOnboarding = useCallback(() => {
    setUserProfile(p => ({ ...p, onboardingCompleted: false }));
  }, []);

  const markNotificationRead = useCallback(
    (id: number) => setNotifications(p => p.map(n => n.id === id ? { ...n, read: true } : n)),
    []
  );

  const markAllRead = useCallback(
    () => setNotifications(p => p.map(n => ({ ...n, read: true }))),
    []
  );

  const dismissNotification = useCallback(
    (id: number) => setNotifications(p => p.filter(n => n.id !== id)),
    []
  );

  const toggleTask = useCallback((id: number) => {
    const lang = languageRef.current;
    setTasks(prev => prev.map(t => {
      if (t.id !== id) return t;
      const nowDone = !t.completed;
      logActivity({
        type: nowDone ? 'task_completed' : 'task_added',
        title: getTranslation(lang, nowDone ? 'sysLog.taskDoneTitle' : 'sysLog.taskUndoneTitle'),
        description: t.title,
        module: 'tasks',
        status: nowDone ? 'success' : 'info',
        params: { taskId: id, priority: t.priority },
      });
      return {
        ...t,
        completed: nowDone,
        progress: nowDone ? 100 : t.progress,
        completedAt: nowDone ? new Date().toISOString() : undefined,
      };
    }));
  }, [logActivity]);

  const completeTaskWithTime = useCallback((id: number, actualTime?: string, actualDuration?: number) => {
    const lang = languageRef.current;
    setTasks(prev => prev.map(t => {
      if (t.id !== id) return t;
      const timeUsed = actualTime ?? t.time;
      const durUsed = actualDuration ?? t.duration ?? 30;
      const minLabel = getTranslation(lang, 'common.min');
      logActivity({
        type: 'task_completed',
        title: getTranslation(lang, 'sysLog.taskDoneTitle'),
        description: `${t.title}${timeUsed ? ` · ${timeUsed} (${durUsed} ${minLabel})` : ''}`,
        module: 'tasks',
        status: 'success',
        params: { taskId: id, priority: t.priority, actualTime: timeUsed, actualDuration: durUsed },
      });
      return {
        ...t,
        completed: true,
        progress: 100,
        time: timeUsed,
        duration: durUsed,
        completedAt: new Date().toISOString(),
      };
    }));
  }, [logActivity]);

  const addTask = useCallback((task: Omit<Task, 'id'>) => {
    const newTask = { ...task, id: newId() };
    setTasks(prev => [...prev, newTask]);
    logActivity({
      type: 'task_added',
      title: getTranslation(languageRef.current, 'sysLog.taskAddedTitle'),
      description: task.title,
      module: 'tasks',
      status: 'info',
      params: { priority: task.priority },
    });
  }, [logActivity]);

  const updateTask = useCallback((task: Task) => {
    setTasks(prev => prev.map(t => t.id === task.id ? task : t));
  }, []);

  const removeTask = useCallback((id: number) => {
    const lang = languageRef.current;
    setTasks(prev => {
      const task = prev.find(t => t.id === id);
      if (task) {
        logActivity({
          type: 'task_removed',
          title: getTranslation(lang, 'sysLog.taskRemovedTitle'),
          description: task.title,
          module: 'tasks',
          status: 'warning',
        });
      }
      return prev.filter(t => t.id !== id);
    });
  }, [logActivity]);

  const toggleHabit = useCallback((id: number) => {
    const today = toDateStr();
    const lang = languageRef.current;
    setHabits(prev => prev.map(h => {
      if (h.id !== id) return h;
      const nowDone = !h.completedToday;
      const existingDates = h.completedDates || [];
      const nextDates = nowDone
        ? (existingDates.includes(today) ? existingDates : [...existingDates, today])
        : existingDates.filter(d => d !== today);
      const nextStreak = nowDone ? h.streak + 1 : Math.max(0, h.streak - 1);
      logActivity({
        type: nowDone ? 'habit_checked' : 'habit_unchecked',
        title: getTranslation(lang, nowDone ? 'sysLog.habitCheckedTitle' : 'sysLog.habitUncheckedTitle', { name: h.name }),
        description: getTranslation(lang, 'sysLog.habitStreakDesc', { days: nextStreak }),
        module: 'habits',
        status: nowDone ? 'success' : 'info',
      });
      return {
        ...h,
        completedToday: nowDone,
        streak: nextStreak,
        completedDates: nextDates,
      };
    }));
  }, [logActivity]);

  const addHabit = useCallback((name: string, icon: string): Habit => {
    const newHabit: Habit = {
      id: newId(),
      name,
      icon,
      streak: 0,
      completedToday: false,
      history: [false, false, false, false, false, false, false],
      completedDates: [],
      day: toDateStr(),
    };
    setHabits(prev => [...prev, newHabit]);
    const lang = languageRef.current;
    logActivity({
      type: 'habit_checked',
      title: getTranslation(lang, 'sysLog.habitAddedTitle', { name }),
      description: getTranslation(lang, 'sysLog.habitAddedDesc'),
      module: 'habits',
      status: 'success',
    });
    return newHabit;
  }, [logActivity]);

  const removeHabit = useCallback((id: number) => {
    const lang = languageRef.current;
    setHabits(prev => {
      const habit = prev.find(h => h.id === id);
      if (habit) {
        logActivity({
          type: 'habit_removed',
          title: getTranslation(lang, 'sysLog.habitRemovedTitle', { name: habit.name }),
          description: getTranslation(lang, 'sysLog.habitRemovedDesc', { days: habit.streak }),
          module: 'habits',
          status: 'warning',
        });
      }
      return prev.filter(h => h.id !== id);
    });
  }, [logActivity]);

  const addTransaction = useCallback((t: Omit<Transaction, 'id'>) => {
    const lang = languageRef.current;
    const tr = (key: string, vars?: Record<string, string | number>) => getTranslation(lang, key, vars);
    const catKey = `cat.${t.category}`;
    const catLabel = t.category ? (tr(catKey) === catKey ? t.category : tr(catKey)) : '';

    const account = t.accountId ? accountsRef.current.find(a => a.id === t.accountId) : undefined;
    const currency: CurrencyCode = t.currency || account?.currency || 'UAH';
    const txScope: WorkspaceMode = t.scope ?? (
      account
        ? getAccountScope(account)
        : (t.isTaxPayment || t.category === FOP_TAX_CATEGORY || t.isFopIncome ? 'fop' : 'personal')
    );
    const newTx: Transaction = { ...t, currency, scope: txScope, id: newId() };
    const next = [newTx, ...transactionsRef.current];
    transactionsRef.current = next;
    setTransactions(next);

    const finPrefs = notifPrefsRef.current.categories.finance;
    const monthPrefix = (t.date || toDateStr()).slice(0, 7);
    if (currency === 'UAH' && t.type === 'expense' && !isInternalTransfer(newTx) && finPrefs.enabled && finPrefs.sub.budgetLimit) {
      const category = categoriesRef.current.find(c => c.name === t.category && (c.type || 'expense') === 'expense');
      if (category && category.limit > 0) {
        const catScope = getBudgetCategoryScope(category);
        const catTotal = next
          .filter(
            tx =>
              (tx.currency || 'UAH') === 'UAH' &&
              tx.type === 'expense' &&
              !isInternalTransfer(tx) &&
              tx.category === t.category &&
              (tx.date || '').startsWith(monthPrefix) &&
              (catScope === 'both' || getTransactionScope(tx, accountsRef.current) === txScope)
          )
          .reduce((sum, tx) => sum + tx.amount, 0);
        if (catTotal > category.limit) {
          addInternalNotification({
            type: 'critical',
            title: tr('sysNotif.budgetExceededTitle'),
            message: `"${catLabel}" (${monthPrefix}): ${formatMoney(catTotal, 'UAH', lang)} / ${formatMoney(category.limit, 'UAH', lang)}.`,
            module: 'finance',
            action: { label: tr('sysNotif.viewAction'), path: '/finance' },
          });
        }
      }
    }
    logActivity({
      type: 'transaction_added',
      title: `${tr(t.type === 'income' ? 'finance.income' : 'finance.expenses')}: ${t.title}`,
      description: `${formatMoney(t.amount, currency, lang)} · ${catLabel}${account ? ` (${account.name})` : ''}`,
      module: 'finance',
      status: 'info',
      params: { amount: t.amount, type: t.type, category: t.category, currency },
    });
  }, [logActivity, addInternalNotification]);

  const updateTransaction = useCallback((updated: Transaction) => {
    setTransactions(prev => {
      const next = prev.map(tx => (tx.id === updated.id ? updated : tx));
      transactionsRef.current = next;
      return next;
    });
  }, []);

  const removeTransaction = useCallback((id: number) => {
    setTransactions(prev => {
      const next = prev.filter(tx => tx.id !== id);
      transactionsRef.current = next;
      return next;
    });
  }, []);

  const addFinanceAccount = useCallback((acc: Omit<FinanceAccount, 'id'>): FinanceAccount => {
    const lang = languageRef.current;
    const tr = (key: string, vars?: Record<string, string | number>) => getTranslation(lang, key, vars);
    const created: FinanceAccount = { ...acc, id: newId() };
    setFinanceAccounts(prev => {
      const next = [...prev, created];
      accountsRef.current = next;
      return next;
    });
    const kindLabel = tr(
      created.kind === 'card'
        ? 'sysLog.accountKindCard'
        : created.kind === 'cash'
          ? 'sysLog.accountKindCash'
          : 'sysLog.accountKindSavings'
    );
    logActivity({
      type: 'goal_updated',
      title: tr('sysLog.accountCreatedTitle', { name: created.name }),
      description: `${kindLabel} · ${formatMoney(created.initialBalance, created.currency, lang)}`,
      module: 'finance',
      status: 'info',
    });
    return created;
  }, [logActivity]);

  const updateFinanceAccount = useCallback((acc: FinanceAccount) => {
    setFinanceAccounts(prev => {
      const next = prev.map(a => (a.id === acc.id ? acc : a));
      accountsRef.current = next;
      return next;
    });
  }, []);

  const removeFinanceAccount = useCallback((id: number) => {
    setFinanceAccounts(prev => {
      const next = prev.filter(a => a.id !== id);
      accountsRef.current = next;
      return next;
    });
  }, []);

  const transferBetweenAccounts = useCallback(
    (params: { fromAccountId: number; toAccountId: number; amount: number; targetAmount?: number; note?: string; date?: string }) => {
      const fromAcc = accountsRef.current.find(a => a.id === params.fromAccountId);
      const toAcc = accountsRef.current.find(a => a.id === params.toAccountId);
      if (!fromAcc || !toAcc || fromAcc.id === toAcc.id || params.amount <= 0) return;
      const lang = languageRef.current;
      const tr = (key: string, vars?: Record<string, string | number>) => getTranslation(lang, key, vars);
      const dateStr = params.date || toDateStr();
      const received = fromAcc.currency === toAcc.currency ? params.amount : Math.max(0.01, params.targetAmount ?? params.amount);
      const label = params.note?.trim() || tr('sysLog.transferDefaultTitle', { from: fromAcc.name, to: toAcc.name });
      addTransaction({
        title: label,
        amount: params.amount,
        type: 'expense',
        category: 'Переказ між рахунками',
        date: dateStr,
        currency: fromAcc.currency,
        accountId: fromAcc.id,
        scope: getAccountScope(fromAcc),
        note: tr('sysLog.transferToNote', { name: toAcc.name }),
        isTransfer: true,
      });
      addTransaction({
        title: label,
        amount: received,
        type: 'income',
        category: 'Переказ між рахунками',
        date: dateStr,
        currency: toAcc.currency,
        accountId: toAcc.id,
        scope: getAccountScope(toAcc),
        note: tr('sysLog.transferFromNote', { name: fromAcc.name }),
        isTransfer: true,
      });
    },
    [addTransaction]
  );

  const getAccountBalance = useCallback(
    (accountId: number): number => {
      const acc = financeAccounts.find(a => a.id === accountId);
      if (!acc) return 0;
      const delta = transactions
        .filter(t => t.accountId === accountId)
        .reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);
      return acc.initialBalance + delta;
    },
    [financeAccounts, transactions]
  );

  const addSavingsGoal = useCallback((goal: Omit<SavingsGoal, 'id'>): SavingsGoal => {
    const newGoal: SavingsGoal = { ...goal, id: newId() };
    setSavingsGoals(prev => [...prev, newGoal]);
    logActivity({
      type: 'goal_updated',
      title: getTranslation(languageRef.current, 'sysLog.finGoalAddedTitle'),
      description: goal.title,
      module: 'finance',
      status: 'info',
    });
    return newGoal;
  }, [logActivity]);

  const updateSavingsGoal = useCallback((goal: SavingsGoal) => {
    const lang = languageRef.current;
    setSavingsGoals(prev => prev.map(g => {
      if (g.id !== goal.id) return g;
      logActivity({
        type: 'goal_updated',
        title: getTranslation(lang, 'sysLog.finGoalUpdatedTitle'),
        description: `${goal.title}: ${formatMoney(goal.current, 'UAH', lang)} / ${formatMoney(goal.target, 'UAH', lang)}`,
        module: 'finance',
        status: 'info',
      });
      return goal;
    }));
  }, [logActivity]);

  const removeSavingsGoal = useCallback((id: number) => {
    const lang = languageRef.current;
    setSavingsGoals(prev => {
      const goal = prev.find(g => g.id === id);
      if (goal) {
        logActivity({
          type: 'goal_updated',
          title: getTranslation(lang, 'sysLog.finGoalRemovedTitle'),
          description: goal.title,
          module: 'finance',
          status: 'warning',
        });
      }
      return prev.filter(g => g.id !== id);
    });
  }, [logActivity]);

  const transferSavingsFunds = useCallback((
    fromId: number | 'balance',
    toId: number | 'balance',
    amount: number,
    note?: string,
    scope?: WorkspaceMode
  ) => {
    if (amount <= 0 || fromId === toId) return;
    const lang = languageRef.current;
    const tr = (key: string, vars?: Record<string, string | number>) => getTranslation(lang, key, vars);
    let fromLabel = tr('sysLog.freeBalance');
    let toLabel = tr('sysLog.freeBalance');
    let inferredScope: WorkspaceMode = scope || 'personal';

    setSavingsGoals(prev => {
      const fromGoal = fromId === 'balance' ? null : prev.find(g => g.id === fromId);
      const toGoal = toId === 'balance' ? null : prev.find(g => g.id === toId);
      if (fromGoal) {
        fromLabel = fromGoal.title;
        if (!scope && fromGoal.scope) inferredScope = fromGoal.scope;
      }
      if (toGoal) {
        toLabel = toGoal.title;
        if (!scope && toGoal.scope) inferredScope = toGoal.scope;
      }

      return prev.map(g => {
        if (g.id === fromId) return { ...g, current: Math.max(0, g.current - amount) };
        if (g.id === toId) return { ...g, current: g.current + amount };
        return g;
      });
    });

    if (fromId === 'balance' && toId !== 'balance') {
      addTransaction({
        title: note?.trim() || tr('sysLog.transferToSavings'),
        amount,
        type: 'expense',
        category: 'Перенаправлення',
        date: toDateStr(),
        scope: inferredScope,
        isTransfer: true,
      });
    } else if (toId === 'balance' && fromId !== 'balance') {
      addTransaction({
        title: note?.trim() || tr('sysLog.returnFromSavings'),
        amount,
        type: 'income',
        category: 'Перенаправлення',
        date: toDateStr(),
        scope: inferredScope,
        isTransfer: true,
      });
    }

    logActivity({
      type: 'goal_updated',
      title: tr('sysLog.fundsRedirectedTitle'),
      description: `${formatMoney(amount, 'UAH', lang)}: ${fromLabel} → ${toLabel}`,
      module: 'finance',
      status: 'success',
    });
  }, [addTransaction, logActivity]);

  const addStrategicGoal = useCallback((goal: Omit<StrategicGoal, 'id'>): StrategicGoal => {
    const created: StrategicGoal = { ...goal, id: newId() };
    setStrategicGoals(prev => [...prev, created]);
    logActivity({
      type: 'okr_updated',
      title: getTranslation(languageRef.current, 'sysLog.strategicGoalAddedTitle'),
      description: goal.title,
      module: 'strategy',
      status: 'info',
    });
    return created;
  }, [logActivity]);

  const updateStrategicGoal = useCallback((goal: StrategicGoal) => {
    setStrategicGoals(prev => prev.map(item => item.id === goal.id ? goal : item));
  }, []);

  const removeStrategicGoal = useCallback((id: number) => {
    setStrategicGoals(prev => prev.filter(item => item.id !== id));
    setSavingsGoals(prev => prev.map(g => g.strategicGoalId === id ? { ...g, strategicGoalId: undefined, strategicStepId: undefined } : g));
  }, []);

  const addBudgetCategory = useCallback((category: Omit<BudgetCategory, 'id'>): BudgetCategory => {
    const created: BudgetCategory = { ...category, id: newId() };
    setBudgetCategories(prev => {
      const next = [...prev, created];
      categoriesRef.current = next;
      return next;
    });
    return created;
  }, []);

  const ensureBudgetCategory = useCallback(
    (name: string, type: 'income' | 'expense', emoji?: string, limit = 0, scope?: CategoryScope): BudgetCategory => {
      const cleanName = name.trim();
      const existing = categoriesRef.current.find(
        c => (c.type || 'expense') === type && c.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (existing) return existing;
      const created = addBudgetCategory({
        name: cleanName || (type === 'income' ? 'Інший дохід' : 'Інші витрати'),
        type,
        emoji: emoji || (type === 'income' ? '💰' : '📦'),
        limit: Math.max(0, Number(limit) || 0),
        scope: scope || 'both',
      });
      const lang = languageRef.current;
      const tr = (key: string, vars?: Record<string, string | number>) => getTranslation(lang, key, vars);
      logActivity({
        type: 'settings_changed',
        title: tr('sysLog.categoryCreatedTitle', { name: created.name }),
        description: `${created.emoji} ${tr(type === 'income' ? 'finance.income' : 'finance.expenses')} (${tr('sysLog.categoryAutoAi')})`,
        module: 'finance',
        status: 'info',
      });
      return created;
    },
    [addBudgetCategory, logActivity]
  );

  const updateBudgetCategory = useCallback((category: BudgetCategory) => {
    setBudgetCategories(prev => {
      const next = prev.map(item => item.id === category.id ? category : item);
      categoriesRef.current = next;
      return next;
    });
  }, []);

  const removeBudgetCategory = useCallback((id: number) => {
    setBudgetCategories(prev => {
      const next = prev.filter(item => item.id !== id);
      categoriesRef.current = next;
      return next;
    });
  }, []);

  const addCalendarEvent = useCallback((event: Omit<CalendarEvent, 'id'>) => {
    setCalendarEvents(prev => [...prev, { ...event, id: newId() }]);
    logActivity({
      type: 'task_added',
      title: getTranslation(languageRef.current, event.isHoliday ? 'sysLog.holidayAddedTitle' : 'sysLog.eventAddedTitle'),
      description: `${event.title} · ${event.date} ${event.time}`,
      module: 'tasks',
      status: 'info',
    });
  }, [logActivity]);

  const updateCalendarEvent = useCallback((event: CalendarEvent) => {
    setCalendarEvents(prev => prev.map(item => item.id === event.id ? event : item));
  }, []);

  const toggleCalendarEvent = useCallback((id: number, dateStr = toDateStr()) => {
    setCalendarEvents(prev => prev.map(ev => {
      if (ev.id !== id) return ev;
      if (ev.recurrence && ev.recurrence !== 'none') {
        const list = ev.completedDates || [];
        const exists = list.includes(dateStr);
        return {
          ...ev,
          completedDates: exists ? list.filter(d => d !== dateStr) : [...list, dateStr],
        };
      }
      return { ...ev, completed: !ev.completed };
    }));
  }, []);

  const removeCalendarEvent = useCallback((id: number) => {
    setCalendarEvents(prev => prev.filter(item => item.id !== id));
  }, []);

  const updatePomodoroSettings = useCallback((updates: Partial<PomodoroSettings>) => {
    setPomodoroSettings(prev => ({ ...prev, ...updates }));
  }, []);

  const recordPomodoroSession = useCallback((focusMinutes: number, dateStr = toDateStr()) => {
    setPomodoroLogs(prev => {
      const idx = prev.findIndex(item => item.date === dateStr);
      if (idx === -1) {
        return [{ date: dateStr, completedSessions: 1, focusMinutes }, ...prev.slice(0, 60)];
      }
      return prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              completedSessions: item.completedSessions + 1,
              focusMinutes: item.focusMinutes + focusMinutes,
            }
          : item
      );
    });
  }, []);

  const addDayNote = useCallback((note: Omit<DayNote, 'id' | 'createdAt'>): DayNote => {
    const created: DayNote = {
      ...note,
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    setDayNotes(prev => {
      const next = [created, ...prev];
      dayNotesRef.current = next;
      return next;
    });
    logActivity({
      type: 'system',
      title: getTranslation(languageRef.current, 'sysLog.noteAddedTitle', { title: created.title }),
      description: `${created.date}`,
      module: 'analytics',
      status: 'info',
    });
    return created;
  }, [logActivity]);

  const updateDayNote = useCallback((note: DayNote) => {
    setDayNotes(prev => {
      const next = prev.map(item => (item.id === note.id ? { ...note, updatedAt: new Date().toISOString() } : item));
      dayNotesRef.current = next;
      return next;
    });
  }, []);

  const removeDayNote = useCallback((id: number) => {
    setDayNotes(prev => {
      const next = prev.filter(item => item.id !== id);
      dayNotesRef.current = next;
      return next;
    });
  }, []);

  const upsertDailySummaryNote = useCallback(
    (dateStr: string, note: Omit<DayNote, 'id' | 'date' | 'createdAt'>): DayNote => {
      const existing = dayNotesRef.current.find(n => n.date === dateStr && n.source === 'ai-summary');
      if (existing) {
        const updated: DayNote = {
          ...existing,
          ...note,
          date: dateStr,
          source: 'ai-summary',
          updatedAt: new Date().toISOString(),
        };
        setDayNotes(prev => {
          const next = prev.map(item => (item.id === existing.id ? updated : item));
          dayNotesRef.current = next;
          return next;
        });
        return updated;
      }
      const created: DayNote = {
        ...note,
        id: newId(),
        date: dateStr,
        source: 'ai-summary',
        createdAt: new Date().toISOString(),
      };
      setDayNotes(prev => {
        const next = [created, ...prev];
        dayNotesRef.current = next;
        return next;
      });
      return created;
    },
    []
  );

  const addFeedback = useCallback(
    (entry: Omit<FeedbackEntry, 'id' | 'resolved' | 'createdAt'>): FeedbackEntry => {
      const created: FeedbackEntry = {
        ...entry,
        id: newId(),
        resolved: false,
        createdAt: new Date().toISOString(),
      };
      setFeedbackEntries(prev => [created, ...prev]);
      const lang = languageRef.current;
      const kindLabel = getTranslation(
        lang,
        entry.kind === 'bug' ? 'feedback.typeBug' : entry.kind === 'suggestion' ? 'feedback.typeSuggestion' : 'feedback.typeComment'
      );
      logActivity({
        type: 'system',
        title: getTranslation(lang, 'sysLog.feedbackLogTitle', { kind: kindLabel, title: entry.title }),
        description: entry.area,
        module: 'system',
        status: 'info',
      });
      return created;
    },
    [logActivity]
  );

  const toggleFeedbackResolved = useCallback((id: number) => {
    setFeedbackEntries(prev => prev.map(item => (item.id === id ? { ...item, resolved: !item.resolved } : item)));
  }, []);

  const removeFeedback = useCallback((id: number) => {
    setFeedbackEntries(prev => prev.filter(item => item.id !== id));
  }, []);

  const clearData = useCallback((items: { tasks?: boolean; habits?: boolean; transactions?: boolean; goals?: boolean; all?: boolean }) => {
    if (items.all || items.tasks) { setTasks([]); setCalendarEvents([]); }
    if (items.all || items.habits) setHabits([]);
    if (items.all || items.transactions) { setTransactions([]); if (items.all) setFinanceAccounts([]); }
    if (items.all || items.goals) { setSavingsGoals([]); setStrategicGoals([]); }
    if (items.all) {
      setActivityLog([]);
      setNotifications([]);
      setBudgetCategories(DEFAULT_BUDGET_CATEGORIES);
      setDayNotes([]);
      setPomodoroLogs([]);
      setFeedbackEntries([]);
    }
  }, []);

  const exportFullBackup = useCallback((): NexosFullBackup => {
    return {
      app: 'NEXOS',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data: {
        userProfile,
        uiPreferences,
        tasks,
        habits,
        transactions,
        financeAccounts,
        savingsGoals,
        strategicGoals,
        budgetCategories,
        calendarEvents,
        analyticsConfig,
        notificationPreferences,
        pomodoroSettings,
        pomodoroLogs,
        dayNotes,
        feedbackEntries,
      },
    };
  }, [
    userProfile,
    uiPreferences,
    tasks,
    habits,
    transactions,
    financeAccounts,
    savingsGoals,
    strategicGoals,
    budgetCategories,
    calendarEvents,
    analyticsConfig,
    notificationPreferences,
    pomodoroSettings,
    pomodoroLogs,
    dayNotes,
    feedbackEntries,
  ]);

  const importFullBackup = useCallback(
    (raw: unknown): boolean => {
      if (!raw || typeof raw !== 'object') return false;
      const obj = raw as Record<string, unknown>;
      if (obj.app !== 'NEXOS' || !obj.data || typeof obj.data !== 'object') return false;
      const d = obj.data as NexosFullBackup['data'];

      if (d.userProfile && typeof d.userProfile === 'object') {
        setUserProfile(prev => ({ ...prev, ...d.userProfile, schemaVersion: SCHEMA_VERSION }));
      }
      if (d.uiPreferences && typeof d.uiPreferences === 'object') {
        setUIPreferences(prev => ({ ...prev, ...d.uiPreferences }));
        if (d.uiPreferences.language && d.uiPreferences.language in LANGUAGES) {
          setLanguage(d.uiPreferences.language);
        }
      }
      if (Array.isArray(d.tasks)) setTasks(d.tasks);
      if (Array.isArray(d.habits)) setHabits(d.habits);
      if (Array.isArray(d.transactions)) {
        transactionsRef.current = d.transactions;
        setTransactions(d.transactions);
      }
      if (Array.isArray(d.financeAccounts)) {
        accountsRef.current = d.financeAccounts;
        setFinanceAccounts(d.financeAccounts);
      }
      if (Array.isArray(d.savingsGoals)) setSavingsGoals(d.savingsGoals);
      if (Array.isArray(d.strategicGoals)) setStrategicGoals(d.strategicGoals);
      if (Array.isArray(d.budgetCategories) && d.budgetCategories.length > 0) {
        const normalizedCats = d.budgetCategories.map(c => ({ ...c, type: c.type || 'expense' }));
        categoriesRef.current = normalizedCats;
        setBudgetCategories(normalizedCats);
      }
      if (Array.isArray(d.calendarEvents)) setCalendarEvents(d.calendarEvents);
      if (d.analyticsConfig && typeof d.analyticsConfig === 'object') {
        setAnalyticsConfig(prev => ({ ...prev, ...d.analyticsConfig }));
      }
      if (d.notificationPreferences && typeof d.notificationPreferences === 'object') {
        setNotificationPreferences(prev => ({ ...prev, ...d.notificationPreferences }));
      }
      if (d.pomodoroSettings && typeof d.pomodoroSettings === 'object') {
        setPomodoroSettings(prev => ({ ...prev, ...d.pomodoroSettings }));
      }
      if (Array.isArray(d.pomodoroLogs)) setPomodoroLogs(d.pomodoroLogs);
      if (Array.isArray(d.dayNotes)) {
        dayNotesRef.current = d.dayNotes;
        setDayNotes(d.dayNotes);
      }
      if (Array.isArray(d.feedbackEntries)) setFeedbackEntries(d.feedbackEntries);

      logActivity({
        type: 'system',
        title: getTranslation(languageRef.current, 'backup.importDone'),
        description: `v${typeof obj.schemaVersion === 'number' ? obj.schemaVersion : 1}`,
        module: 'system',
        status: 'success',
      });
      return true;
    },
    [logActivity, setLanguage]
  );

  // Браузерні / Push-нагадування про події, задачі та вечірні звички
  useEffect(() => {
    if (!dataLoaded) return;
    const checkReminders = () => {
      if (isQuietTimeNow(notifPrefsRef.current)) return;
      const now = new Date();
      const today = toDateStr(now);
      const currentMin = now.getHours() * 60 + now.getMinutes();
      const lang = languageRef.current;

      const parseTime = (hhmm?: string): number | null => {
        if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return null;
        const [h, m] = hhmm.split(':').map(Number);
        return h * 60 + m;
      };

      const fireOnce = (dedupKey: string, title: string, body: string, module: ActivityModule, path: string) => {
        try {
          if (sessionStorage.getItem(dedupKey)) return;
          sessionStorage.setItem(dedupKey, '1');
        } catch {
          // ignore sessionStorage errors
        }
        addInternalNotification({
          type: 'info',
          title,
          message: body,
          module,
          action: { label: getTranslation(lang, 'sysNotif.viewAction'), path },
        });
        void showWebNotification(title, body, dedupKey);
      };

      if (notifPrefsRef.current.categories.tasks.enabled && notifPrefsRef.current.categories.tasks.sub.deadlines) {
        tasks.forEach(task => {
          if (task.completed) return;
          const targetDate = task.date || task.deadline;
          if (targetDate !== today) return;
          const mins = parseTime(task.time || task.deadlineTime);
          if (mins === null) return;
          const diff = mins - currentMin;
          if (diff >= 0 && diff <= 15) {
            fireOnce(
              `nexos_rem_task_${today}_${task.id}`,
              `✅ ${task.title}`,
              `${task.time || task.deadlineTime}`,
              'tasks',
              '/planner'
            );
          }
        });

        calendarEvents.forEach(ev => {
          if (!eventMatchesDate(ev, today) || isEventCompletedOnDate(ev, today)) return;
          const mins = parseTime(ev.time);
          if (mins === null) return;
          const diff = mins - currentMin;
          if (diff >= 0 && diff <= 15) {
            fireOnce(
              `nexos_rem_ev_${today}_${ev.id}`,
              `📅 ${ev.title}`,
              `${ev.time}${ev.endTime ? `–${ev.endTime}` : ''}`,
              'tasks',
              '/planner'
            );
          }
        });
      }

      if (
        notifPrefsRef.current.categories.habits.enabled &&
        notifPrefsRef.current.categories.habits.sub.dailyReminder &&
        now.getHours() >= 19
      ) {
        const pendingHabits = habits.filter(h => !h.completedToday);
        if (pendingHabits.length > 0) {
          fireOnce(
            `nexos_rem_habits_${today}`,
            getTranslation(lang, 'notif.habitReminderTitle'),
            pendingHabits.slice(0, 3).map(h => `${h.icon} ${h.name}`).join(', '),
            'habits',
            '/'
          );
        }
      }
      if (
        userProfile.fopConfig?.enabled &&
        userProfile.fopConfig.showTaxDeadlines !== false &&
        notifPrefsRef.current.categories.finance.enabled
      ) {
        const tr = (key: string, vars?: Record<string, string | number>) => getTranslation(lang, key, vars);
        const labels = buildFopDeadlineLabels(tr, getDateLocale(lang));
        const fopDeadlines = generateFopTaxDeadlines(
          userProfile.fopConfig,
          now.getFullYear(),
          labels,
          userProfile.completedFopDeadlines || []
        );
        const todayDeadlines = fopDeadlines.filter(d => !d.completed && d.date === today);
        todayDeadlines.forEach(d => {
          fireOnce(
            `nexos_rem_fop_${today}_${d.deadlineKey}`,
            `🧾 ${d.title}`,
            d.description,
            'finance',
            '/finance'
          );
        });
      }
    };

    checkReminders();
    const id = setInterval(checkReminders, 60_000);
    return () => clearInterval(id);
  }, [dataLoaded, tasks, calendarEvents, habits, userProfile.fopConfig, userProfile.completedFopDeadlines, addInternalNotification]);

  if (!dataLoaded || holdSplash) return <Splash readyToEnter={dataLoaded} onSkip={onSkipSplash} onInteract={onSplashInteract} />;

  return (
    <AppContext.Provider value={{
      isDarkMode, toggleDarkMode,
      userProfile, updateUserProfile, toggleFopDeadline, completeOnboarding, reopenOnboarding,
      uiPreferences, updateUIPreferences, workspaceMode, setWorkspaceMode,
      analyticsConfig, updateAnalyticsConfig,
      notificationPreferences, updateNotificationPreferences,
      tasks, toggleTask, completeTaskWithTime, addTask, updateTask, removeTask,
      habits, toggleHabit, addHabit, removeHabit,
      transactions, addTransaction, updateTransaction, removeTransaction,
      financeAccounts, addFinanceAccount, updateFinanceAccount, removeFinanceAccount, transferBetweenAccounts, getAccountBalance,
      savingsGoals, addSavingsGoal, updateSavingsGoal, removeSavingsGoal, transferSavingsFunds,
      strategicGoals, addStrategicGoal, updateStrategicGoal, removeStrategicGoal,
      budgetCategories, addBudgetCategory, ensureBudgetCategory, updateBudgetCategory, removeBudgetCategory,
      calendarEvents, addCalendarEvent, updateCalendarEvent, toggleCalendarEvent, removeCalendarEvent,
      pomodoroSettings, updatePomodoroSettings, pomodoroLogs, recordPomodoroSession,
      dayNotes, addDayNote, updateDayNote, removeDayNote, upsertDailySummaryNote,
      feedbackEntries, addFeedback, toggleFeedbackResolved, removeFeedback,
      clearData,
      exportFullBackup,
      importFullBackup,
      activityLog, logActivity,
      notifications, markNotificationRead, markAllRead, dismissNotification, unreadCount,
      recommendations, riskScore,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used within AppProvider');
  return ctx;
}
