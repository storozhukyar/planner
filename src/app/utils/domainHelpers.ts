import type { CalendarEvent, Habit, Transaction } from '../context/AppContext';

export function isInternalTransfer(tx: Pick<Transaction, 'category' | 'isTransfer'>): boolean {
  return Boolean(tx.isTransfer) || tx.category === 'Переказ між рахунками' || tx.category === 'Перенаправлення';
}

function daysBetween(from: string, to: string): number {
  const a = new Date(from + 'T00:00:00').getTime();
  const b = new Date(to + 'T00:00:00').getTime();
  return Math.max(0, Math.round((b - a) / 86400000));
}

function addDaysToDateStr(dateStr: string, offset: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offset));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getHabitDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return -1;
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isHabitScheduledForDate(habit: Pick<Habit, 'scheduleType' | 'daysOfWeek' | 'restDates'>, dateStr: string): boolean {
  if (habit.restDates?.includes(dateStr)) return false;
  const type = habit.scheduleType || 'daily';
  if (type === 'selected_days') {
    const days = habit.daysOfWeek && habit.daysOfWeek.length > 0 ? habit.daysOfWeek : [1, 3, 5];
    return days.includes(getHabitDayOfWeek(dateStr));
  }
  return true;
}

export function isHabitRestDay(habit: Pick<Habit, 'restDates'>, dateStr: string): boolean {
  return Boolean(habit.restDates?.includes(dateStr));
}

export function isHabitDoneForDate(habit: Pick<Habit, 'completedDates' | 'completedToday' | 'day'>, dateStr: string): boolean {
  if (habit.completedDates && habit.completedDates.includes(dateStr)) return true;
  return Boolean(habit.day === dateStr && habit.completedToday);
}

/**
 * Гнучкий розрахунок ритму звички:
 * - враховує restDates та вибрані дні тижня;
 * - не обнуляє весь прогрес через один пропущений день (передбачає м'який 1-денний буфер відновлення).
 */
export function computeHabitFlexibleStreak(habit: Habit, refDateStr: string): number {
  const doneSet = new Set(habit.completedDates || []);
  if (habit.day && habit.completedToday) doneSet.add(habit.day);

  const scheduleType = habit.scheduleType || 'daily';
  if (scheduleType === 'weekly_target') {
    let count = 0;
    for (let i = 0; i < 28; i++) {
      const d = addDaysToDateStr(refDateStr, -i);
      if (doneSet.has(d)) count += 1;
    }
    return count;
  }

  let streak = 0;
  let missedScheduledBuffer = 1; // 1 пропущений запланований день не обнуляє весь прогрес
  const hasToday = doneSet.has(refDateStr);
  const startOffset = hasToday ? 0 : 1;

  for (let i = startOffset; i < 90; i++) {
    const d = addDaysToDateStr(refDateStr, -i);
    if (doneSet.has(d)) {
      streak += 1;
      continue;
    }
    if (!isHabitScheduledForDate(habit, d) || isHabitRestDay(habit, d)) {
      continue;
    }
    if (missedScheduledBuffer > 0) {
      missedScheduledBuffer -= 1;
      continue;
    }
    break;
  }

  return Math.max(streak, hasToday ? 1 : 0);
}

export interface HabitWeeklyAdherence {
  completedDays: number;
  expectedDays: number;
  adherencePct: number;
  prevCompletedDays: number;
  prevExpectedDays: number;
  prevAdherencePct: number;
  deltaPct: number;
}

export function getHabitWeeklyAdherence(habit: Habit, todayStr: string): HabitWeeklyAdherence {
  const doneSet = new Set(habit.completedDates || []);
  if (habit.day && habit.completedToday) doneSet.add(habit.day);

  const last7 = Array.from({ length: 7 }, (_, i) => addDaysToDateStr(todayStr, -i));
  const prev7 = Array.from({ length: 7 }, (_, i) => addDaysToDateStr(todayStr, -7 - i));

  const completedDays = last7.filter(d => doneSet.has(d)).length;
  const prevCompletedDays = prev7.filter(d => doneSet.has(d)).length;

  const scheduleType = habit.scheduleType || 'daily';
  const expectedForWindow = (dates: string[]): number => {
    if (scheduleType === 'weekly_target') {
      return Math.max(1, Math.min(7, Number(habit.weeklyTarget) || 3));
    }
    if (scheduleType === 'selected_days') {
      const scheduledCount = dates.filter(d => isHabitScheduledForDate(habit, d)).length;
      return Math.max(1, scheduledCount);
    }
    const activeDays = dates.filter(d => !isHabitRestDay(habit, d)).length;
    return Math.max(1, activeDays);
  };

  const expectedDays = expectedForWindow(last7);
  const prevExpectedDays = expectedForWindow(prev7);
  const adherencePct = Math.min(100, Math.round((completedDays / expectedDays) * 100));
  const prevAdherencePct = Math.min(100, Math.round((prevCompletedDays / prevExpectedDays) * 100));

  return {
    completedDays,
    expectedDays,
    adherencePct,
    prevCompletedDays,
    prevExpectedDays,
    prevAdherencePct,
    deltaPct: adherencePct - prevAdherencePct,
  };
}

export function formatHabitRhythmLabel(
  habit: Habit,
  todayStr: string,
  daysShort: string,
  isUk = true
): string {
  if ((habit.scheduleType || 'daily') === 'weekly_target') {
    const adh = getHabitWeeklyAdherence(habit, todayStr);
    return `${adh.completedDays}/${adh.expectedDays} ${isUk ? 'за 7д' : '7d'}`;
  }
  return `${habit.streak}${daysShort}`;
}

/**
 * Переносить звичку на новий день без карального обнулення прогресу:
 * зберігає пройдені дати у completedDates, оновлює 7-денну історію та підраховує гнучку серію.
 */
export function rollHabit(h: Habit, today: string): Habit {
  if (h.day === today) {
    return h;
  }

  const existingDates = new Set(h.completedDates || []);
  if ((!h.completedDates || h.completedDates.length === 0) && h.day && Array.isArray(h.history)) {
    const len = h.history.length;
    h.history.forEach((done, idx) => {
      if (done) {
        const offset = idx - (len - 1);
        existingDates.add(addDaysToDateStr(h.day!, offset));
      }
    });
  }
  if (h.day && h.completedToday) {
    existingDates.add(h.day);
  }
  const normalizedDates = Array.from(existingDates).sort();

  if (!h.day) {
    return {
      ...h,
      day: today,
      completedDates: normalizedDates,
      completedToday: existingDates.has(today),
    };
  }
  const gap = daysBetween(h.day, today);
  if (gap <= 0) {
    return { ...h, day: today, completedDates: normalizedDates };
  }

  const history = Array.from({ length: 7 }, (_, idx) => {
    const d = addDaysToDateStr(today, idx - 7);
    return existingDates.has(d);
  });

  const nextCompletedToday = existingDates.has(today);
  const nextStreak = computeHabitFlexibleStreak(
    { ...h, completedDates: normalizedDates, completedToday: nextCompletedToday, day: today },
    today
  );

  return {
    ...h,
    history,
    completedDates: normalizedDates,
    completedToday: nextCompletedToday,
    streak: nextStreak,
    day: today,
  };
}

function parseUtcDateMs(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return NaN;
  return Date.UTC(y, m - 1, d);
}

function getUtcDayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return -1;
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function eventMatchesDate(event: CalendarEvent, dateStr: string): boolean {
  if (!event.date || !dateStr) return false;
  if (event.date === dateStr) return true;
  const recurrence = event.recurrence || 'none';
  if (recurrence === 'none') return false;
  if (dateStr < event.date) return false;
  if (event.repeatUntil && dateStr > event.repeatUntil) return false;

  if (recurrence === 'daily') return true;

  if (recurrence === 'every_n_days') {
    const startMs = parseUtcDateMs(event.date);
    const targetMs = parseUtcDateMs(dateStr);
    if (Number.isNaN(startMs) || Number.isNaN(targetMs)) return false;
    const diffDays = Math.round((targetMs - startMs) / 86400000);
    const interval = Math.max(1, Number(event.repeatIntervalDays) || 2);
    return diffDays >= 0 && diffDays % interval === 0;
  }

  if (recurrence === 'weekly_days') {
    const days =
      event.repeatDaysOfWeek && event.repeatDaysOfWeek.length > 0
        ? event.repeatDaysOfWeek
        : [getUtcDayOfWeek(event.date)];
    return days.includes(getUtcDayOfWeek(dateStr));
  }

  if (recurrence === 'yearly') {
    return event.date.slice(5) === dateStr.slice(5);
  }

  if (recurrence === 'monthly') {
    return event.date.slice(8) === dateStr.slice(8);
  }

  return false;
}

export function isEventCompletedOnDate(event: CalendarEvent, dateStr: string): boolean {
  if (event.recurrence && event.recurrence !== 'none') {
    return Boolean(event.completedDates?.includes(dateStr));
  }
  return Boolean(event.completed);
}
