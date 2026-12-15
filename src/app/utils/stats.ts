import { addDays, endOfMonth, startOfMonth, startOfWeek, subMonths, type Locale } from 'date-fns';
import type { Habit, SavingsGoal, Task, Transaction } from '../context/AppContext';
import { isInternalTransfer } from './domainHelpers';
import { toUahAmount, type FxRates } from './fop';
import { toDateStr } from './date';
import { getDateLocale } from '../i18n/LanguageContext';
import { getLocalizedDateUnits } from '../i18n/helpers';
import { getStoredLanguage, getTranslation } from '../i18n/translations';

export interface StatPoint {
  name: string;
  tasks: number;        // скільки задач заплановано
  done: number;         // скільки виконано
  deepWork: number;     // годин «глибокої роботи»
  productivity: number; // % виконання
  active?: boolean;     // поточний день / період
}

/** Глибока робота: виконана задача тривалістю від 60 хв (або з міткою Deep Work). */
export const DEEP_WORK_MIN_MINUTES = 60;

export function deepWorkMinutes(task: Task): number {
  if (!task.completed) return 0;
  const minutes = task.duration || 0;
  return task.tag === 'Deep Work' || minutes >= DEEP_WORK_MIN_MINUTES ? minutes : 0;
}

function summarize(name: string, list: Task[], active = false): StatPoint {
  const done = list.filter(t => t.completed).length;
  const minutes = list.reduce((sum, t) => sum + deepWorkMinutes(t), 0);
  return {
    name,
    tasks: list.length,
    done,
    deepWork: Math.round(minutes / 6) / 10,
    productivity: list.length ? Math.round((done / list.length) * 100) : 0,
    active,
  };
}

export function weeklyStats(tasks: Task[], now = new Date(), dateLocale?: Locale): StatPoint[] {
  const loc = dateLocale ?? getDateLocale(getStoredLanguage());
  const { weekdaysMonSun } = getLocalizedDateUnits(loc);
  const monday = startOfWeek(now, { weekStartsOn: 1 });
  const today = toDateStr(now);
  return weekdaysMonSun.map((name, i) => {
    const day = toDateStr(addDays(monday, i));
    return summarize(name, tasks.filter(t => t.date === day), day === today);
  });
}

export function monthlyStats(tasks: Task[], now = new Date()): StatPoint[] {
  const first = startOfMonth(now);
  const lastDay = endOfMonth(now).getDate();
  const bounds: [number, number][] = [[1, 7], [8, 14], [15, 21], [22, 28], [29, lastDay]];
  return bounds
    .filter(([from]) => from <= lastDay)
    .map(([from, to]) => {
      const list = tasks.filter(t => {
        if (!t.date) return false;
        const d = new Date(t.date + 'T00:00:00');
        return d.getFullYear() === first.getFullYear() && d.getMonth() === first.getMonth() && d.getDate() >= from && d.getDate() <= to;
      });
      const active = now.getDate() >= from && now.getDate() <= to;
      return summarize(from === to ? String(from) : `${from}–${to}`, list, active);
    });
}

/** 35 днів (5 тижнів, Пн–Нд), останній рядок — поточний тиждень. */
export function heatmap(tasks: Task[], now = new Date()): { day: number; value: number; date: string; doneCount: number }[] {
  const start = addDays(startOfWeek(now, { weekStartsOn: 1 }), -28);
  const today = toDateStr(now);
  return Array.from({ length: 35 }, (_, day) => {
    const date = toDateStr(addDays(start, day));
    if (date > today) return { day, value: 0, date, doneCount: 0 };
    const done = tasks.filter(t => t.date === date && t.completed).length;
    return {
      day,
      value: done === 0 ? 0 : done === 1 ? 1 : done === 2 ? 2 : done <= 4 ? 3 : 4,
      date,
      doneCount: done,
    };
  });
}

function isHabitDoneOnDate(habit: Habit, dateStr: string, todayStr: string, now: Date): boolean {
  if (habit.completedDates && habit.completedDates.length > 0) {
    return habit.completedDates.includes(dateStr);
  }
  if (dateStr === todayStr) return habit.completedToday;
  const target = new Date(dateStr + 'T00:00:00');
  const today = new Date(todayStr + 'T00:00:00');
  const diffDays = Math.round((today.getTime() - target.getTime()) / 86400000);
  if (diffDays > 0 && diffDays <= 7 && habit.history?.length) {
    const idx = habit.history.length - diffDays;
    return idx >= 0 ? Boolean(habit.history[idx]) : false;
  }
  void now;
  return false;
}

export interface HabitDailyPoint {
  name: string;
  date: string;
  completed: number;
  rate: number;
}

export interface PerHabitStat {
  id: number;
  name: string;
  icon: string;
  streak: number;
  completedToday: boolean;
  last7Count: number;
  prev7Count: number;
  delta: number;
  rate7d: number;
  last7Flags: boolean[];
}

export interface HabitAnalyticsSummary {
  overallRate7d: number;
  prevRate7d: number;
  deltaPercent: number;
  totalCheckins7d: number;
  prevCheckins7d: number;
  dailyTrend: HabitDailyPoint[];
  perHabit: PerHabitStat[];
}

export function habitAnalytics(habits: Habit[], now = new Date(), todayLabel?: string): HabitAnalyticsSummary {
  const todayStr = toDateStr(now);
  const resolvedToday = todayLabel ?? getTranslation(getStoredLanguage(), 'common.today');
  const last7Dates = Array.from({ length: 7 }, (_, i) => toDateStr(addDays(now, i - 6)));
  const prev7Dates = Array.from({ length: 7 }, (_, i) => toDateStr(addDays(now, i - 13)));
  const last14Dates = [...prev7Dates, ...last7Dates];

  const dailyTrend: HabitDailyPoint[] = last14Dates.map((dateStr, idx) => {
    const d = new Date(dateStr + 'T00:00:00');
    const count = habits.reduce((sum, h) => sum + (isHabitDoneOnDate(h, dateStr, todayStr, now) ? 1 : 0), 0);
    const rate = habits.length ? Math.round((count / habits.length) * 100) : 0;
    const label = idx === last14Dates.length - 1 ? resolvedToday : `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}`;
    return { name: label, date: dateStr, completed: count, rate };
  });

  const perHabit: PerHabitStat[] = habits.map(h => {
    const last7Flags = last7Dates.map(d => isHabitDoneOnDate(h, d, todayStr, now));
    const last7Count = last7Flags.filter(Boolean).length;
    const prev7Count = prev7Dates.filter(d => isHabitDoneOnDate(h, d, todayStr, now)).length;
    const delta = last7Count - prev7Count;
    const scheduleType = h.scheduleType || 'daily';
    let targetDays = 7;
    if (scheduleType === 'weekly_target') {
      targetDays = Math.max(1, Math.min(7, Number(h.weeklyTarget) || 3));
    } else if (scheduleType === 'selected_days') {
      const days = h.daysOfWeek && h.daysOfWeek.length > 0 ? h.daysOfWeek : [1, 3, 5];
      targetDays = Math.max(
        1,
        last7Dates.filter(d => {
          const dt = new Date(d + 'T00:00:00');
          return days.includes(dt.getDay()) && !(h.restDates || []).includes(d);
        }).length
      );
    } else if (h.restDates && h.restDates.length > 0) {
      targetDays = Math.max(1, last7Dates.filter(d => !h.restDates!.includes(d)).length);
    }
    const rate7d = Math.min(100, Math.round((last7Count / targetDays) * 100));
    return {
      id: h.id,
      name: h.name,
      icon: h.icon,
      streak: h.streak,
      completedToday: h.completedToday,
      last7Count,
      prev7Count,
      delta,
      rate7d,
      last7Flags,
    };
  });

  const totalCheckins7d = perHabit.reduce((sum, h) => sum + h.last7Count, 0);
  const prevCheckins7d = perHabit.reduce((sum, h) => sum + h.prev7Count, 0);
  const possible = habits.reduce((sum, h) => {
    if (h.scheduleType === 'weekly_target') return sum + Math.max(1, Math.min(7, Number(h.weeklyTarget) || 3));
    if (h.scheduleType === 'selected_days') {
      const days = h.daysOfWeek && h.daysOfWeek.length > 0 ? h.daysOfWeek : [1, 3, 5];
      return sum + Math.max(1, last7Dates.filter(d => days.includes(new Date(d + 'T00:00:00').getDay())).length);
    }
    return sum + 7;
  }, 0);
  const overallRate7d = possible > 0 ? Math.min(100, Math.round((totalCheckins7d / possible) * 100)) : 0;
  const prevRate7d = possible > 0 ? Math.min(100, Math.round((prevCheckins7d / possible) * 100)) : 0;
  const deltaPercent = overallRate7d - prevRate7d;

  return {
    overallRate7d,
    prevRate7d,
    deltaPercent,
    totalCheckins7d,
    prevCheckins7d,
    dailyTrend,
    perHabit,
  };
}

export interface ActivityPeriodPoint {
  key: string;
  label: string;
  tasksDone: number;
  tasksTotal: number;
  habitsDone: number;
  totalActivity: number;
  deepWorkHours: number;
  active?: boolean;
}

export function activityStats(
  tasks: Task[],
  habits: Habit[],
  period: 'day' | 'month' | 'year',
  year = new Date().getFullYear(),
  now = new Date(),
  dateLocale?: Locale,
  todayLabel?: string
): ActivityPeriodPoint[] {
  const todayStr = toDateStr(now);
  const resolvedToday = todayLabel ?? getTranslation(getStoredLanguage(), 'common.today');
  const loc = dateLocale ?? getDateLocale(getStoredLanguage());
  const { monthsShort } = getLocalizedDateUnits(loc);

  if (period === 'day') {
    return Array.from({ length: 14 }, (_, idx) => {
      const d = addDays(now, idx - 13);
      const dateStr = toDateStr(d);
      const dayTasks = tasks.filter(t => t.date === dateStr);
      const tasksDone = dayTasks.filter(t => t.completed).length;
      const habitsDone = habits.reduce((sum, h) => sum + (isHabitDoneOnDate(h, dateStr, todayStr, now) ? 1 : 0), 0);
      const dwMin = dayTasks.reduce((sum, t) => sum + deepWorkMinutes(t), 0);
      return {
        key: dateStr,
        label: idx === 13 ? resolvedToday : `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}`,
        tasksDone,
        tasksTotal: dayTasks.length,
        habitsDone,
        totalActivity: tasksDone + habitsDone,
        deepWorkHours: Math.round(dwMin / 6) / 10,
        active: dateStr === todayStr,
      };
    });
  }

  if (period === 'month') {
    return monthsShort.map((label, monthIdx) => {
      const prefix = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
      const monthTasks = tasks.filter(t => t.date?.startsWith(prefix));
      const tasksDone = monthTasks.filter(t => t.completed).length;
      const habitsDone = habits.reduce((sum, h) => {
        const datedCount = (h.completedDates || []).filter(d => d.startsWith(prefix)).length;
        if (datedCount > 0) return sum + datedCount;
        if (year === now.getFullYear() && monthIdx === now.getMonth() && h.completedToday) return sum + 1;
        return sum;
      }, 0);
      const dwMin = monthTasks.reduce((sum, t) => sum + deepWorkMinutes(t), 0);
      return {
        key: prefix,
        label,
        tasksDone,
        tasksTotal: monthTasks.length,
        habitsDone,
        totalActivity: tasksDone + habitsDone,
        deepWorkHours: Math.round(dwMin / 6) / 10,
        active: year === now.getFullYear() && monthIdx === now.getMonth(),
      };
    });
  }

  const yearsSet = new Set<number>([now.getFullYear() - 2, now.getFullYear() - 1, now.getFullYear()]);
  tasks.forEach(t => {
    if (t.date && t.date.length >= 4) {
      const y = Number(t.date.slice(0, 4));
      if (!Number.isNaN(y)) yearsSet.add(y);
    }
  });
  const years = Array.from(yearsSet).sort((a, b) => a - b);

  return years.map(y => {
    const prefix = `${y}-`;
    const yearTasks = tasks.filter(t => t.date?.startsWith(prefix));
    const tasksDone = yearTasks.filter(t => t.completed).length;
    const habitsDone = habits.reduce((sum, h) => {
      const dated = (h.completedDates || []).filter(d => d.startsWith(prefix)).length;
      if (dated > 0) return sum + dated;
      if (y === now.getFullYear() && h.completedToday) return sum + 1;
      return sum;
    }, 0);
    const dwMin = yearTasks.reduce((sum, t) => sum + deepWorkMinutes(t), 0);
    return {
      key: String(y),
      label: String(y),
      tasksDone,
      tasksTotal: yearTasks.length,
      habitsDone,
      totalActivity: tasksDone + habitsDone,
      deepWorkHours: Math.round(dwMin / 6) / 10,
      active: y === now.getFullYear(),
    };
  });
}

export interface FinancialChartPoint {
  monthKey: string;
  label: string;
  income: number;
  expenses: number;
  reserves: number;
  netResult: number;
}

export function financialChartData(
  transactions: Transaction[],
  savingsGoals: SavingsGoal[],
  now = new Date(),
  dateLocale?: Locale,
  fxRates?: FxRates
): FinancialChartPoint[] {
  const loc = dateLocale ?? getDateLocale(getStoredLanguage());
  const { monthsShort } = getLocalizedDateUnits(loc);
  const totalReserves = savingsGoals.reduce((sum, g) => sum + g.current, 0);
  const months = Array.from({ length: 6 }, (_, i) => subMonths(now, 5 - i));

  let runningReserves = Math.max(0, totalReserves);
  const raw = months.map(m => {
    const key = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
    const label = monthsShort[m.getMonth()];
    const monthTx = transactions.filter(t => t.date?.startsWith(key));
    const operatingTx = monthTx.filter(t => !isInternalTransfer(t));
    const income = Math.round(
      operatingTx
        .filter(t => t.type === 'income')
        .reduce((s, t) => s + toUahAmount(t.amount, t.currency, fxRates), 0)
    );
    const expenses = Math.round(
      operatingTx
        .filter(t => t.type === 'expense')
        .reduce((s, t) => s + toUahAmount(t.amount, t.currency, fxRates), 0)
    );
    const reserveTransfers = monthTx
      .filter(t => t.category === 'Перенаправлення')
      .reduce(
        (s, t) => s + (t.type === 'expense' ? toUahAmount(t.amount, t.currency, fxRates) : -toUahAmount(t.amount, t.currency, fxRates)),
        0
      );
    return { monthKey: key, label, income, expenses, netResult: income - expenses, reserveTransfers };
  });

  // Обчислюємо історію резервів у зворотному порядку від поточного стану
  const reservesSeries = new Array<number>(raw.length).fill(totalReserves);
  let cursor = runningReserves;
  for (let i = raw.length - 1; i >= 0; i--) {
    reservesSeries[i] = Math.max(0, cursor);
    cursor = Math.max(0, cursor - raw[i].reserveTransfers);
  }

  return raw.map((item, i) => ({
    monthKey: item.monthKey,
    label: item.label,
    income: item.income,
    expenses: item.expenses,
    reserves: reservesSeries[i],
    netResult: item.netResult,
  }));
}
