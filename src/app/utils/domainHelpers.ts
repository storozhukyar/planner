import type { CalendarEvent, Habit, Transaction } from '../context/AppContext';

export function isInternalTransfer(tx: Pick<Transaction, 'category' | 'isTransfer'>): boolean {
  return Boolean(tx.isTransfer) || tx.category === 'Переказ між рахунками' || tx.category === 'Перенаправлення';
}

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
