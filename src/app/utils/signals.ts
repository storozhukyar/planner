import type {
  BudgetCategory,
  CalendarEvent,
  FinanceAccount,
  Habit,
  StrategicGoal,
  StrategicStep,
  Task,
  Transaction,
} from '../context/AppContext';
import {
  eventMatchesDate,
  getHabitWeeklyAdherence,
  isInternalTransfer,
} from './domainHelpers';
import { getBudgetCategoryScope, getTransactionScope, toUahAmount, type FxRates } from './fop';

// ─── Inbox / Planned / Overdue Task Separation ───────────────────────────────

export function isInboxTask(task: Pick<Task, 'date' | 'completed'>): boolean {
  return !task.date;
}

export function getInboxTasks(tasks: Task[]): Task[] {
  return tasks.filter(t => !t.date && !t.completed);
}

export function getPlannedTasksForDate(tasks: Task[], dateStr: string): Task[] {
  return tasks.filter(t => t.date === dateStr);
}

export function getOverdueTasks(tasks: Task[], todayStr: string): Task[] {
  return tasks.filter(t => {
    if (t.completed) return false;
    if (t.deadline && t.deadline < todayStr) return true;
    if (t.date && t.date < todayStr) return true;
    return false;
  });
}

export function getDeadlineOverdueTasks(tasks: Task[], todayStr: string): Task[] {
  return tasks.filter(t => !t.completed && Boolean(t.deadline) && t.deadline! < todayStr);
}

// ─── Time-Based Workload Calculation ─────────────────────────────────────────

export function parseTimeToMinutes(hhmm?: string): number | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export function getEventDurationMinutes(ev: Pick<CalendarEvent, 'time' | 'endTime'>): number {
  const start = parseTimeToMinutes(ev.time);
  const end = parseTimeToMinutes(ev.endTime);
  if (start !== null && end !== null && end > start) {
    return Math.min(720, end - start);
  }
  return 60;
}

export interface DayWorkloadSummary {
  taskMinutes: number;
  eventMinutes: number;
  totalMinutes: number;
  capacityMinutes: number;
  loadPct: number;
  status: 'light' | 'balanced' | 'overloaded';
}

export function computeDayWorkload(
  tasks: Task[],
  events: CalendarEvent[],
  dateStr: string,
  weeklyWorkHours = 40,
  workDaysPerWeek = 5
): DayWorkloadSummary {
  const dayTasks = getPlannedTasksForDate(tasks, dateStr).filter(t => !t.completed);
  const taskMinutes = dayTasks.reduce((sum, t) => sum + Math.max(15, Number(t.duration) || 30), 0);

  const dayEvents = events.filter(ev => eventMatchesDate(ev, dateStr));
  const eventMinutes = dayEvents.reduce((sum, ev) => sum + getEventDurationMinutes(ev), 0);

  const totalMinutes = taskMinutes + eventMinutes;
  const safeWorkDays = Math.max(1, Math.min(7, Number(workDaysPerWeek) || 5));
  const dailyHours = Math.max(2, Math.min(14, (weeklyWorkHours || 40) / safeWorkDays));
  const capacityMinutes = Math.round(dailyHours * 60);
  const loadPct = capacityMinutes > 0 ? Math.min(180, Math.round((totalMinutes / capacityMinutes) * 100)) : 0;

  const status: DayWorkloadSummary['status'] =
    loadPct > 100 ? 'overloaded' : loadPct >= 55 ? 'balanced' : 'light';

  return {
    taskMinutes,
    eventMinutes,
    totalMinutes,
    capacityMinutes,
    loadPct,
    status,
  };
}

// ─── Strategic Goal & Step Progress Consistency ──────────────────────────────

export function normalizeStrategicStep(step: StrategicStep): StrategicStep {
  const done = Boolean(step.done || step.progress >= 100);
  return {
    ...step,
    done,
    progress: done ? 100 : Math.min(99, Math.max(0, Math.round(step.progress || 0))),
  };
}

export function normalizeStrategicGoal(goal: StrategicGoal): StrategicGoal {
  const normalizedSteps = (goal.steps || []).map(normalizeStrategicStep);
  return {
    ...goal,
    status: goal.status || 'active',
    steps: normalizedSteps,
  };
}

export function computeGoalProgressPct(goal: StrategicGoal, linkedTasks: Task[]): number {
  const steps = goal.steps || [];
  if (steps.length > 0) {
    const sum = steps.reduce((acc, s) => acc + (s.done ? 100 : Math.max(0, Math.min(99, s.progress || 0))), 0);
    return Math.round(sum / steps.length);
  }
  const goalTasks = linkedTasks.filter(t => t.goalId === goal.id);
  if (goalTasks.length > 0) {
    const doneCount = goalTasks.filter(t => t.completed).length;
    return Math.round((doneCount / goalTasks.length) * 100);
  }
  return goal.status === 'completed' ? 100 : 0;
}

// ─── Transparent Attention Signals (Replaces Risk Engine & Health Score) ──────

export type AttentionSignalKind =
  | 'overdue_deadlines'
  | 'calendar_overload'
  | 'habit_drop'
  | 'budget_exceeded';

export type AttentionSeverity = 'info' | 'warning' | 'critical';

export interface AttentionSignal {
  id: string;
  kind: AttentionSignalKind;
  severity: AttentionSeverity;
  metricValue: number;
  thresholdValue: number;
  actionPath: string;
  details: Record<string, string | number>;
}

export function computeAttentionSignals(params: {
  tasks: Task[];
  events: CalendarEvent[];
  habits: Habit[];
  transactions: Transaction[];
  budgetCategories: BudgetCategory[];
  financeAccounts: FinanceAccount[];
  todayStr: string;
  weeklyWorkHours?: number;
  fxRates?: FxRates;
  includeFinanceSignals?: boolean;
  includeHabitSignals?: boolean;
}): AttentionSignal[] {
  const {
    tasks,
    events,
    habits,
    transactions,
    budgetCategories,
    financeAccounts,
    todayStr,
    weeklyWorkHours = 40,
    fxRates,
    includeFinanceSignals = true,
    includeHabitSignals = true,
  } = params;

  const signals: AttentionSignal[] = [];

  // 1. Real overdue deadlines (strictly deadline < todayStr, or missed planned date)
  const overdueDeadlineTasks = getDeadlineOverdueTasks(tasks, todayStr);
  const missedPlannedTasks = tasks.filter(
    t => !t.completed && Boolean(t.date) && t.date! < todayStr && (!t.deadline || t.deadline >= todayStr)
  );
  const totalOverdue = overdueDeadlineTasks.length + missedPlannedTasks.length;
  if (totalOverdue > 0) {
    signals.push({
      id: 'sig_overdue_deadlines',
      kind: 'overdue_deadlines',
      severity: overdueDeadlineTasks.length >= 2 || totalOverdue >= 4 ? 'critical' : 'warning',
      metricValue: totalOverdue,
      thresholdValue: 0,
      actionPath: '/planner',
      details: {
        total: totalOverdue,
        deadlines: overdueDeadlineTasks.length,
        missedPlanned: missedPlannedTasks.length,
      },
    });
  }

  // 2. Calendar & day time overload (strictly minutes vs capacity)
  const load = computeDayWorkload(tasks, events, todayStr, weeklyWorkHours);
  if (load.totalMinutes > load.capacityMinutes) {
    const overMinutes = load.totalMinutes - load.capacityMinutes;
    signals.push({
      id: 'sig_calendar_overload',
      kind: 'calendar_overload',
      severity: load.loadPct >= 125 ? 'critical' : 'warning',
      metricValue: Math.round((load.totalMinutes / 60) * 10) / 10,
      thresholdValue: Math.round((load.capacityMinutes / 60) * 10) / 10,
      actionPath: '/planner',
      details: {
        plannedHours: Math.round((load.totalMinutes / 60) * 10) / 10,
        capacityHours: Math.round((load.capacityMinutes / 60) * 10) / 10,
        overMinutes,
        loadPct: load.loadPct,
      },
    });
  }

  // 3. Habit regularity drop (comparing this 7d vs previous 7d respecting schedules & rest days)
  if (includeHabitSignals && habits.length > 0) {
    const dropping = habits
      .map(h => ({ habit: h, metrics: getHabitWeeklyAdherence(h, todayStr) }))
      .filter(item => item.metrics.expectedDays >= 2 && item.metrics.adherencePct < 55 && item.metrics.deltaPct < -15);
    if (dropping.length > 0) {
      const worst = dropping.sort((a, b) => a.metrics.deltaPct - b.metrics.deltaPct)[0];
      signals.push({
        id: 'sig_habit_drop',
        kind: 'habit_drop',
        severity: dropping.length >= 2 ? 'warning' : 'info',
        metricValue: worst.metrics.adherencePct,
        thresholdValue: 70,
        actionPath: '/strategy',
        details: {
          count: dropping.length,
          habitName: worst.habit.name,
          adherencePct: worst.metrics.adherencePct,
          deltaPct: worst.metrics.deltaPct,
        },
      });
    }
  }

  // 4. Budget category exceedance (personal & operating spending this month, converted to UAH)
  if (includeFinanceSignals) {
    const monthPrefix = todayStr.slice(0, 7);
    const monthExpenses = transactions.filter(
      t =>
        t.type === 'expense' &&
        !isInternalTransfer(t) &&
        (t.date || '').startsWith(monthPrefix) &&
        getTransactionScope(t, financeAccounts) !== 'fop'
    );
    const exceeded = budgetCategories
      .filter(
        cat =>
          (cat.type || 'expense') === 'expense' &&
          cat.limit > 0 &&
          getBudgetCategoryScope(cat) !== 'fop'
      )
      .map(cat => {
        const spent = monthExpenses
          .filter(tx => tx.category === cat.name)
          .reduce((sum, tx) => sum + toUahAmount(tx.amount, tx.currency, fxRates), 0);
        return { cat, spent, ratio: spent / cat.limit };
      })
      .filter(item => item.spent > item.cat.limit)
      .sort((a, b) => b.ratio - a.ratio);

    if (exceeded.length > 0) {
      const top = exceeded[0];
      signals.push({
        id: 'sig_budget_exceeded',
        kind: 'budget_exceeded',
        severity: top.ratio >= 1.2 || exceeded.length >= 2 ? 'critical' : 'warning',
        metricValue: Math.round(top.spent),
        thresholdValue: Math.round(top.cat.limit),
        actionPath: '/finance',
        details: {
          count: exceeded.length,
          categoryName: top.cat.name,
          spent: Math.round(top.spent),
          limit: Math.round(top.cat.limit),
          pct: Math.round(top.ratio * 100),
        },
      });
    }
  }

  return signals;
}
