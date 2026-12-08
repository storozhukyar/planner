import { createContext, useContext, useEffect, useState, useCallback, useMemo, ReactNode } from 'react';
import { Backend, useSyncedState } from '../data/sync';
import type { AppUser } from '../auth/AuthContext';
import { Splash } from '../auth/AuthGate';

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
}

export interface Habit {
  id: number;
  name: string;
  icon: string;
  streak: number;
  completedToday: boolean;
  history: boolean[];
}

export interface Transaction {
  id: number;
  title: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  date: string;
}

export interface SavingsGoal {
  id: number;
  title: string;
  target: number;
  current: number;
  icon: string;
  color: string;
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
  mainChallenge: string;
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
    mainChallenge: 'productivity',
    onboardingCompleted: false,
  };
}

const DEFAULT_UI: UIPreferences = {
  density: 'comfortable',
  complexity: 'intermediate',
  language: 'uk',
  notificationFrequency: 'normal',
  recommendationType: 'balanced',
  automationLevel: 'assisted',
};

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
      id: 3, title: 'Streak під загрозою',
      description: `"${streakAtRisk[0].name}" (${streakAtRisk[0].streak}д streak) ще не виконано сьогодні.`,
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
  const todayStr = new Date().toISOString().split('T')[0];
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
  const [activityLog, setActivityLog, l7] = useSyncedState<ActivityEntry[]>(backend, 'activity', () => []);
  const [notifications, setNotifications, l8] = useSyncedState<AppNotification[]>(backend, 'notifications', () => []);
  const dataLoaded = l1 && l2 && l3 && l4 && l5 && l6 && l7 && l8;

  // ── Side effects ─────────────────────────────────────────────────────────────

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
    localStorage.setItem('psos_dark', String(isDarkMode));
  }, [isDarkMode]);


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
      id: Date.now(),
      timestamp: new Date().toISOString(),
    }, ...prev.slice(0, 199)]);
  }, []);

  const addInternalNotification = useCallback((notif: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) => {
    setNotifications(prev => [{
      ...notif,
      id: Date.now(),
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
    const newTask = { ...task, id: Date.now() };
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
        description: `Streak: ${nowDone ? h.streak + 1 : Math.max(0, h.streak - 1)} дн.`,
        module: 'habits', status: nowDone ? 'success' : 'info',
      });
      return { ...h, completedToday: nowDone, streak: nowDone ? h.streak + 1 : Math.max(0, h.streak - 1) };
    }));
  }, [logActivity]);

  const addHabit = useCallback((name: string, icon: string) => {
    const newHabit: Habit = { id: Date.now(), name, icon, streak: 0, completedToday: false, history: [false, false, false, false, false, false, false] };
    setHabits(prev => [...prev, newHabit]);
    logActivity({ type: 'habit_checked', title: `Нову звичку "${name}" додано`, description: `Починай відстежувати щодня`, module: 'habits', status: 'success' });
  }, [logActivity]);

  const addTransaction = useCallback((t: Omit<Transaction, 'id'>) => {
    const newTx: Transaction = { ...t, id: Date.now() };
    setTransactions(prev => {
      // Budget check with fresh state
      if (t.type === 'expense') {
        const LIMITS: Record<string, number> = { 'Їжа': 8000, 'Транспорт': 3500, 'Житло': 9800, 'Спорт': 3000, 'Освіта': 2000 };
        const limit = LIMITS[t.category];
        if (limit) {
          const catTotal = [...prev, newTx]
            .filter(tx => tx.type === 'expense' && tx.category === t.category)
            .reduce((s, tx) => s + tx.amount, 0);
          if (catTotal > limit) {
            addInternalNotification({
              type: 'critical',
              title: 'Бюджет перевищено',
              message: `"${t.category}": ₴${catTotal.toLocaleString('uk')} з ₴${limit.toLocaleString('uk')}. Ліміт перевищено!`,
              module: 'finance',
              action: { label: 'Переглянути', path: '/finance' },
            });
          }
        }
      }
      return [newTx, ...prev];
    });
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
    const newGoal: SavingsGoal = { ...goal, id: Date.now() };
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

  const clearData = useCallback((items: { tasks?: boolean; habits?: boolean; transactions?: boolean; goals?: boolean; all?: boolean }) => {
    if (items.all || items.tasks) setTasks([]);
    if (items.all || items.habits) setHabits([]);
    if (items.all || items.transactions) setTransactions([]);
    if (items.all || items.goals) setSavingsGoals([]);
    if (items.all) { setActivityLog([]); setNotifications([]); }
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