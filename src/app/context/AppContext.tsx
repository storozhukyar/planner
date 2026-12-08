import { createContext, useContext, useEffect, useRef, useState, useCallback, useMemo, ReactNode } from 'react';
import { Backend, useSyncedState } from '../data/sync';
import { Splash } from '../auth/AuthGate';
import type { AppUser } from '../auth/AuthContext';
import { toDateStr } from '../utils/date';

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
}

export interface Habit {
  id: number;
  name: string;
  icon: string;
  streak: number;
  completedToday: boolean;
  history: boolean[];
  /** Дата (РРРР-ММ-ДД), до якої належить completedToday; потрібна для щоденного скидання */
  day?: string;
}

export interface Transaction {
  id: number;
  title: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  date: string;
}

export interface CalendarEvent {
  id: number;
  title: string;
  date: string;
  time: string;
  endTime?: string;
  description: string;
  color: 'blue' | 'emerald' | 'amber' | 'purple' | 'rose';
}

export interface SavingsGoal {
  id: number;
  title: string;
  target: number;
  current: number;
  icon: string;
  color: string;
  kind: 'piggybank' | 'reserve' | 'cushion';
  strategicGoalId?: number;
  strategicStepId?: number;
}

export interface StrategicStep {
  id: number;
  title: string;
  progress: number;
  done: boolean;
  targetAmount?: number;
}

export interface StrategicGoal {
  id: number;
  title: string;
  deadline: string;
  steps: StrategicStep[];
}

export interface BudgetCategory {
  id: number;
  name: string;
  emoji: string;
  limit: number;
  type: 'income' | 'expense';
}

export type ActivityModule = 'tasks' | 'habits' | 'finance' | 'strategy' | 'system' | 'analytics';
export type ActivityStatus = 'success' | 'warning' | 'info' | 'error';
export type ActivityType =
  | 'task_completed' | 'task_added' | 'task_removed'
  | 'habit_checked' | 'habit_unchecked'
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

export interface UIPreferences {
  density: 'compact' | 'comfortable' | 'spacious';
  complexity: 'beginner' | 'intermediate' | 'advanced';
  language: 'uk' | 'en';
  notificationFrequency: 'minimal' | 'normal' | 'all';
  recommendationType: 'conservative' | 'balanced' | 'aggressive';
  automationLevel: 'manual' | 'assisted' | 'auto';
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
  mainChallenge: string;
  /** Особисте бачення (сторінка «Стратегія») */
  vision?: string;
  onboardingCompleted: boolean;
}

// ─── Context Type ─────────────────────────────────────────────────────────────

interface AppContextType {
  // Theme
  isDarkMode: boolean;
  toggleDarkMode: () => void;

  // User
  userProfile: UserProfile;
  updateUserProfile: (updates: Partial<UserProfile>) => void;
  completeOnboarding: (profile: Partial<UserProfile>) => void;

  // UI Preferences
  uiPreferences: UIPreferences;
  updateUIPreferences: (updates: Partial<UIPreferences>) => void;

  // Tasks
  tasks: Task[];
  toggleTask: (id: number) => void;
  addTask: (task: Omit<Task, 'id'>) => void;
  removeTask: (id: number) => void;

  // Habits
  habits: Habit[];
  toggleHabit: (id: number) => void;
  addHabit: (name: string, icon: string) => void;

  // Finance
  transactions: Transaction[];
  addTransaction: (t: Omit<Transaction, 'id'>) => void;
  savingsGoals: SavingsGoal[];
  addSavingsGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
  updateSavingsGoal: (goal: SavingsGoal) => void;
  removeSavingsGoal: (id: number) => void;
  strategicGoals: StrategicGoal[];
  addStrategicGoal: (goal: Omit<StrategicGoal, 'id'>) => void;
  updateStrategicGoal: (goal: StrategicGoal) => void;
  removeStrategicGoal: (id: number) => void;
  budgetCategories: BudgetCategory[];
  addBudgetCategory: (category: Omit<BudgetCategory, 'id'>) => void;
  updateBudgetCategory: (category: BudgetCategory) => void;
  removeBudgetCategory: (id: number) => void;
  calendarEvents: CalendarEvent[];
  addCalendarEvent: (event: Omit<CalendarEvent, 'id'>) => void;
  updateCalendarEvent: (event: CalendarEvent) => void;
  removeCalendarEvent: (id: number) => void;

  // Data
  clearData: (items: { tasks?: boolean; habits?: boolean; transactions?: boolean; goals?: boolean; all?: boolean }) => void;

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
    firstName: first || 'Друже',
    lastName: rest.join(' '),
    email: user.email,
    primaryFocus: 'balanced',
    goals: [],
    weeklyWorkHours: 40,
    monthlyIncome: 0,
    monthlyExpenseLimit: 0,
    monthlySavingsTarget: 0,
    mainChallenge: 'productivity',
    onboardingCompleted: false,
  };
}

const DEFAULT_BUDGET_CATEGORIES: BudgetCategory[] = [
  { id: 101, name: 'Зарплата', emoji: '💼', limit: 0, type: 'income' },
  { id: 102, name: 'Фриланс', emoji: '💻', limit: 0, type: 'income' },
  { id: 103, name: 'Подарунки', emoji: '🎁', limit: 0, type: 'income' },
  { id: 201, name: 'Їжа', emoji: '🍔', limit: 8000, type: 'expense' },
  { id: 202, name: 'Транспорт', emoji: '🚗', limit: 3500, type: 'expense' },
  { id: 203, name: 'Житло', emoji: '🏠', limit: 10000, type: 'expense' },
  { id: 204, name: 'Здоров’я', emoji: '💊', limit: 2500, type: 'expense' },
  { id: 205, name: 'Освіта', emoji: '🎓', limit: 2000, type: 'expense' },
  { id: 206, name: 'Відпочинок', emoji: '🎮', limit: 2500, type: 'expense' },
];

const DEFAULT_UI: UIPreferences = {
  density: 'comfortable',
  complexity: 'intermediate',
  language: 'uk',
  notificationFrequency: 'normal',
  recommendationType: 'balanced',
  automationLevel: 'assisted',
};

// ─── Щоденне скидання звичок ──────────────────────────────────────────────────

function daysBetween(from: string, to: string): number {
  const a = new Date(from + 'T00:00:00').getTime();
  const b = new Date(to + 'T00:00:00').getTime();
  return Math.max(0, Math.round((b - a) / 86400000));
}

/** Переносить звичку на новий день: записує пройдені дні в історію, скидає «виконано» і обнуляє серію після пропуску. */
export function rollHabit(h: Habit, today: string): Habit {
  if (!h.day) return { ...h, day: today };
  if (h.day === today) return h;
  const gap = daysBetween(h.day, today);
  if (gap <= 0) return { ...h, day: today };
  const passed = [h.completedToday, ...Array.from({ length: gap - 1 }, () => false)];
  const history = [...h.history, ...passed].slice(-7);
  const kept = gap === 1 && h.completedToday;
  return { ...h, history, completedToday: false, streak: kept ? h.streak : 0, day: today };
}

// ─── Recommendation Engine ────────────────────────────────────────────────────

function generateRecommendations(
  tasks: Task[],
  habits: Habit[],
  transactions: Transaction[],
  savingsGoals: SavingsGoal[]
): Recommendation[] {
  const recs: Recommendation[] = [];

  const incompleteTasks = tasks.filter(t => !t.completed);
  const highPri = incompleteTasks.filter(t => t.priority === 'High');
  const totalIncome = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome) * 100 : 0;
  const incompHabits = habits.filter(h => !h.completedToday);
  const streakAtRisk = habits.filter(h => h.streak > 3 && !h.completedToday);

  // R1: Too many high-priority tasks
  if (highPri.length >= 3) {
    recs.push({
      id: 1, title: 'Перевантаження пріоритетами',
      description: `${highPri.length} критичних задач одночасно. Делегуйте або перенесіть мінімум 2 з них.`,
      confidence: 88, type: 'productivity', priority: 'high', icon: '',
      action: { label: 'Переглянути задачі', path: '/planner' },
    });
  }

  // R2: Low savings rate
  if (savingsRate < 20 && totalIncome > 0) {
    recs.push({
      id: 2, title: 'Низька норма заощаджень',
      description: `Поточна: ${Math.round(savingsRate)}%. Ціль — мінімум 20%. Перегляньте великі категорії витрат.`,
      confidence: 93, type: 'finance', priority: 'high', icon: '💰',
      action: { label: 'Відкрити фінанси', path: '/finance' },
    });
  }

  // R3: Streak at risk
  if (streakAtRisk.length > 0) {
    recs.push({
      id: 3, title: 'Серія під загрозою',
      description: `"${streakAtRisk[0].name}" (серія ${streakAtRisk[0].streak} дн.) ще не виконано сьогодні.`,
      confidence: 82, type: 'health', priority: 'medium', icon: '🏃',
      action: { label: 'Відкрити звички', path: '/' },
    });
  }

  // R4: Good savings rate
  if (savingsRate >= 30 && totalIncome > 0) {
    recs.push({
      id: 4, title: 'Відмінна фінансова дисципліна',
      description: `Норма заощаджень ${Math.round(savingsRate)}%. Розгляньте інвестування надлишку.`,
      confidence: 76, type: 'finance', priority: 'low', icon: '📈',
    });
  }

  // R5: Low task completion
  if (tasks.length > 0) {
    const completionRate = (tasks.filter(t => t.completed).length / tasks.length) * 100;
    if (completionRate < 50 && tasks.length >= 3) {
      recs.push({
        id: 5, title: 'Низький рівень виконання',
        description: `${Math.round(completionRate)}% задач виконано. Спробуйте техніку "їж жабу" — почніть з найнеприємнішої.`,
        confidence: 79, type: 'productivity', priority: 'medium', icon: '🎯',
        action: { label: 'До планера', path: '/planner' },
      });
    }
  }

  // R6: Savings goal progress slow
  const slowGoals = savingsGoals.filter(g => (g.current / g.target) < 0.3);
  if (slowGoals.length > 0) {
    recs.push({
      id: 6, title: 'Ціль накопичення відстає',
      description: `"${slowGoals[0].title}" — лише ${Math.round((slowGoals[0].current / slowGoals[0].target) * 100)}% від цілі. Збільшіть щомісячний внесок.`,
      confidence: 71, type: 'strategy', priority: 'low', icon: '🏦',
      action: { label: 'Фінанси', path: '/finance' },
    });
  }

  return recs.sort((a, b) => {
    const pOrd = { high: 0, medium: 1, low: 2 };
    return pOrd[a.priority] - pOrd[b.priority];
  });
}

// ─── Risk Engine ──────────────────────────────────────────────────────────────

function calculateRiskScore(tasks: Task[], habits: Habit[], transactions: Transaction[]): RiskScore {
  const indicators: RiskIndicator[] = [];
  let total = 0;

  // Financial risk
  const income = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const savingsRate = income > 0 ? ((income - expenses) / income) * 100 : 0;
  const finRisk = Math.max(0, Math.min(100, 100 - savingsRate * 2));
  indicators.push({
    label: 'Фінансовий ризик', value: Math.round(finRisk), threshold: 50,
    status: finRisk < 30 ? 'low' : finRisk < 55 ? 'medium' : finRisk < 75 ? 'high' : 'critical',
    description: `Норма заощаджень: ${Math.round(savingsRate)}%`,
  });
  total += finRisk * 0.35;

  // Productivity risk
  const overdueTasks = tasks.filter(t => !t.completed && t.priority === 'High').length;
  const prodRisk = Math.min(100, overdueTasks * 20);
  indicators.push({
    label: 'Ризик продуктивності', value: Math.round(prodRisk), threshold: 40,
    status: prodRisk < 20 ? 'low' : prodRisk < 45 ? 'medium' : prodRisk < 70 ? 'high' : 'critical',
    description: `${overdueTasks} невиконаних критичних задач`,
  });
  total += prodRisk * 0.3;

  // Health/habits risk
  const incompHabits = habits.filter(h => !h.completedToday).length;
  const healthRisk = habits.length > 0 ? (incompHabits / habits.length) * 100 : 0;
  indicators.push({
    label: 'Ризик здоров\'я/звичок', value: Math.round(healthRisk), threshold: 50,
    status: healthRisk < 25 ? 'low' : healthRisk < 50 ? 'medium' : healthRisk < 75 ? 'high' : 'critical',
    description: `${incompHabits} з ${habits.length} звичок не виконано`,
  });
  total += healthRisk * 0.2;

  // Overload risk
  const todayStr = toDateStr();
  const todayTasks = tasks.filter(t => t.date === todayStr).length;
  const overloadRisk = Math.min(100, (todayTasks / 8) * 100);
  indicators.push({
    label: 'Ризик перевантаження', value: Math.round(overloadRisk), threshold: 60,
    status: overloadRisk < 40 ? 'low' : overloadRisk < 65 ? 'medium' : overloadRisk < 85 ? 'high' : 'critical',
    description: `${todayTasks} задач на сьогодні`,
  });
  total += overloadRisk * 0.15;

  const score = Math.round(total);
  const level: RiskLevel = score < 25 ? 'low' : score < 50 ? 'medium' : score < 75 ? 'high' : 'critical';

  return { total: score, level, indicators };
}

// ─── Context ──────────────────────────────────────────────────────────────────

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children, backend, user }: { children: ReactNode; backend: Backend; user: AppUser }) {
  // Тема зберігається окремо на кожному пристрої
  const [isDarkMode, setIsDarkMode] = useState(() => localStorage.getItem('psos_dark') === 'true');

  // Усе інше живе в хмарі й синхронізується між пристроями
  const [userProfile, setUserProfile, l1] = useSyncedState<UserProfile>(backend, 'profile', () => defaultProfile(user));
  const [uiPreferences, setUIPreferences, l2] = useSyncedState<UIPreferences>(backend, 'ui', () => DEFAULT_UI);
  const [tasks, setTasks, l3] = useSyncedState<Task[]>(backend, 'tasks', () => []);
  const [habits, setHabits, l4] = useSyncedState<Habit[]>(backend, 'habits', () => []);
  const [transactions, setTransactions, l5] = useSyncedState<Transaction[]>(backend, 'transactions', () => []);
  const [savingsGoals, setSavingsGoals, l6] = useSyncedState<SavingsGoal[]>(backend, 'goals', () => []);
  const [strategicGoals, setStrategicGoals, l7] = useSyncedState<StrategicGoal[]>(backend, 'strategic-goals', () => []);
  const [budgetCategories, setBudgetCategories, l8] = useSyncedState<BudgetCategory[]>(backend, 'budget-categories', () => DEFAULT_BUDGET_CATEGORIES);
  const [activityLog, setActivityLog, l9] = useSyncedState<ActivityEntry[]>(backend, 'activity', () => []);
  const [notifications, setNotifications, l10] = useSyncedState<AppNotification[]>(backend, 'notifications', () => []);
  const [calendarEvents, setCalendarEvents, l11] = useSyncedState<CalendarEvent[]>(backend, 'calendar-events', () => []);
  // Актуальні значення для дій, яким потрібен «свіжий» стан (перевірка бюджету тощо)
  const transactionsRef = useRef(transactions);
  transactionsRef.current = transactions;
  const categoriesRef = useRef(budgetCategories);
  categoriesRef.current = budgetCategories;
  const dataLoaded = l1 && l2 && l3 && l4 && l5 && l6 && l7 && l8 && l9 && l10 && l11;

  // ── Side effects ─────────────────────────────────────────────────────────────

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
    localStorage.setItem('psos_dark', String(isDarkMode));
  }, [isDarkMode]);

  useEffect(() => {
    if (!l8) return;
    if (budgetCategories.length === 0) {
      setBudgetCategories(DEFAULT_BUDGET_CATEGORIES);
    } else if (budgetCategories.some(category => !category.type)) {
      setBudgetCategories(current => current.map(category => ({ ...category, type: category.type || 'expense' })));
    }
  }, [l8, budgetCategories.length]);

  // Нова доба: звички скидаються (при запуску, поверненні в застосунок і щохвилини)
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
    () => generateRecommendations(tasks, habits, transactions, savingsGoals),
    [tasks, habits, transactions, savingsGoals]
  );

  const riskScore = useMemo(
    () => calculateRiskScore(tasks, habits, transactions),
    [tasks, habits, transactions]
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

  const updateUIPreferences = useCallback(
    (updates: Partial<UIPreferences>) => setUIPreferences(p => ({ ...p, ...updates })),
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
    setNotifications(prev => [{
      ...notif,
      id: newId(),
      timestamp: new Date().toISOString(),
      read: false,
    }, ...prev]);
  }, []);

  // Defined AFTER logActivity to guarantee closure correctness
  const completeOnboarding = useCallback((profile: Partial<UserProfile>) => {
    setUserProfile(p => ({ ...p, ...profile, onboardingCompleted: true }));
    logActivity({ type: 'onboarding_completed', title: 'Onboarding завершено', description: 'Профіль налаштовано успішно', module: 'system', status: 'success' });
  }, [logActivity]);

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
    setTasks(prev => prev.map(t => {
      if (t.id !== id) return t;
      const nowDone = !t.completed;
      logActivity({
        type: nowDone ? 'task_completed' : 'task_added',
        title: nowDone ? 'Задачу виконано' : 'Виконання скасовано',
        description: t.title,
        module: 'tasks',
        status: nowDone ? 'success' : 'info',
        params: { taskId: id, priority: t.priority },
      });
      return { ...t, completed: nowDone, progress: nowDone ? 100 : t.progress };
    }));
  }, [logActivity]);

  const addTask = useCallback((task: Omit<Task, 'id'>) => {
    const newTask = { ...task, id: newId() };
    setTasks(prev => [...prev, newTask]);
    logActivity({ type: 'task_added', title: 'Нову задачу додано', description: task.title, module: 'tasks', status: 'info', params: { priority: task.priority } });
  }, [logActivity]);

  const removeTask = useCallback((id: number) => {
    setTasks(prev => {
      const task = prev.find(t => t.id === id);
      if (task) logActivity({ type: 'task_removed', title: 'Задачу видалено', description: task.title, module: 'tasks', status: 'warning' });
      return prev.filter(t => t.id !== id);
    });
  }, [logActivity]);

  const toggleHabit = useCallback((id: number) => {
    setHabits(prev => prev.map(h => {
      if (h.id !== id) return h;
      const nowDone = !h.completedToday;
      logActivity({
        type: nowDone ? 'habit_checked' : 'habit_unchecked',
        title: nowDone ? `Звичку "${h.name}" виконано` : `Звичку "${h.name}" скасовано`,
        description: `Серія: ${nowDone ? h.streak + 1 : Math.max(0, h.streak - 1)} дн.`,
        module: 'habits', status: nowDone ? 'success' : 'info',
      });
      return { ...h, completedToday: nowDone, streak: nowDone ? h.streak + 1 : Math.max(0, h.streak - 1) };
    }));
  }, [logActivity]);

  const addHabit = useCallback((name: string, icon: string) => {
    const newHabit: Habit = { id: newId(), name, icon, streak: 0, completedToday: false, history: [false, false, false, false, false, false, false], day: toDateStr() };
    setHabits(prev => [...prev, newHabit]);
    logActivity({ type: 'habit_checked', title: `Нову звичку "${name}" додано`, description: `Починай відстежувати щодня`, module: 'habits', status: 'success' });
  }, [logActivity]);

  const addTransaction = useCallback((t: Omit<Transaction, 'id'>) => {
    const newTx: Transaction = { ...t, id: newId() };
    const next = [newTx, ...transactionsRef.current];
    transactionsRef.current = next;
    setTransactions(next);

    // Перевірка ліміту за вашими бюджетними категоріями
    if (t.type === 'expense') {
      const category = categoriesRef.current.find(c => c.name === t.category && (c.type || 'expense') === 'expense');
      if (category && category.limit > 0) {
        const catTotal = next
          .filter(tx => tx.type === 'expense' && tx.category === t.category)
          .reduce((sum, tx) => sum + tx.amount, 0);
        if (catTotal > category.limit) {
          addInternalNotification({
            type: 'critical',
            title: 'Бюджет перевищено',
            message: `"${t.category}": ₴${catTotal.toLocaleString('uk')} з ₴${category.limit.toLocaleString('uk')}. Ліміт перевищено!`,
            module: 'finance',
            action: { label: 'Переглянути', path: '/finance' },
          });
        }
      }
    }
    logActivity({
      type: 'transaction_added',
      title: `${t.type === 'income' ? 'Дохід' : 'Витрата'}: ${t.title}`,
      description: `₴${t.amount.toLocaleString('uk')} · ${t.category}`,
      module: 'finance',
      status: 'info',
      params: { amount: t.amount, type: t.type, category: t.category },
    });
  }, [logActivity, addInternalNotification]);

  const addSavingsGoal = useCallback((goal: Omit<SavingsGoal, 'id'>) => {
    const newGoal: SavingsGoal = { ...goal, id: newId() };
    setSavingsGoals(prev => [...prev, newGoal]);
    logActivity({ type: 'goal_updated', title: 'Нова ціль накопичення додана', description: goal.title, module: 'finance', status: 'info' });
  }, [logActivity]);

  const updateSavingsGoal = useCallback((goal: SavingsGoal) => {
    setSavingsGoals(prev => prev.map(g => {
      if (g.id !== goal.id) return g;
      logActivity({ type: 'goal_updated', title: 'Ціль накопичення оновлена', description: goal.title, module: 'finance', status: 'info' });
      return goal;
    }));
  }, [logActivity]);

  const removeSavingsGoal = useCallback((id: number) => {
    setSavingsGoals(prev => {
      const goal = prev.find(g => g.id === id);
      if (goal) logActivity({ type: 'goal_updated', title: 'Ціль накопичення видалена', description: goal.title, module: 'finance', status: 'warning' });
      return prev.filter(g => g.id !== id);
    });
  }, [logActivity]);

  const addStrategicGoal = useCallback((goal: Omit<StrategicGoal, 'id'>) => {
    setStrategicGoals(prev => [...prev, { ...goal, id: newId() }]);
    logActivity({ type: 'okr_updated', title: 'Нову стратегічну ціль додано', description: goal.title, module: 'strategy', status: 'info' });
  }, [logActivity]);

  const updateStrategicGoal = useCallback((goal: StrategicGoal) => {
    setStrategicGoals(prev => prev.map(item => item.id === goal.id ? goal : item));
  }, []);

  const removeStrategicGoal = useCallback((id: number) => {
    setStrategicGoals(prev => prev.filter(item => item.id !== id));
    // Фінансові цілі, прив'язані до видаленої стратегічної цілі, лишаються, але без зв'язку
    setSavingsGoals(prev => prev.map(g => g.strategicGoalId === id ? { ...g, strategicGoalId: undefined, strategicStepId: undefined } : g));
  }, []);

  const addBudgetCategory = useCallback((category: Omit<BudgetCategory, 'id'>) => {
    setBudgetCategories(prev => [...prev, { ...category, id: newId() }]);
  }, []);

  const updateBudgetCategory = useCallback((category: BudgetCategory) => {
    setBudgetCategories(prev => prev.map(item => item.id === category.id ? category : item));
  }, []);

  const removeBudgetCategory = useCallback((id: number) => {
    setBudgetCategories(prev => prev.filter(item => item.id !== id));
  }, []);

  const addCalendarEvent = useCallback((event: Omit<CalendarEvent, 'id'>) => {
    setCalendarEvents(prev => [...prev, { ...event, id: newId() }]);
    logActivity({ type: 'task_added', title: 'Подію додано до календаря', description: `${event.title} · ${event.date} ${event.time}`, module: 'tasks', status: 'info' });
  }, [logActivity]);

  const updateCalendarEvent = useCallback((event: CalendarEvent) => {
    setCalendarEvents(prev => prev.map(item => item.id === event.id ? event : item));
  }, []);

  const removeCalendarEvent = useCallback((id: number) => {
    setCalendarEvents(prev => prev.filter(item => item.id !== id));
  }, []);

  const clearData = useCallback((items: { tasks?: boolean; habits?: boolean; transactions?: boolean; goals?: boolean; all?: boolean }) => {
    if (items.all || items.tasks) { setTasks([]); setCalendarEvents([]); }
    if (items.all || items.habits) setHabits([]);
    if (items.all || items.transactions) setTransactions([]);
    if (items.all || items.goals) { setSavingsGoals([]); setStrategicGoals([]); }
    if (items.all) { setActivityLog([]); setNotifications([]); setBudgetCategories(DEFAULT_BUDGET_CATEGORIES); }
  }, []);

  if (!dataLoaded) return <Splash />;

  return (
    <AppContext.Provider value={{
      isDarkMode, toggleDarkMode,
      userProfile, updateUserProfile, completeOnboarding,
      uiPreferences, updateUIPreferences,
      tasks, toggleTask, addTask, removeTask,
      habits, toggleHabit, addHabit,
      transactions, addTransaction, savingsGoals, addSavingsGoal, updateSavingsGoal, removeSavingsGoal,
      strategicGoals, addStrategicGoal, updateStrategicGoal, removeStrategicGoal,
      budgetCategories, addBudgetCategory, updateBudgetCategory, removeBudgetCategory,
      calendarEvents, addCalendarEvent, updateCalendarEvent, removeCalendarEvent,
      clearData,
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
