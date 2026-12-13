import { describe, expect, it } from 'vitest';
import {
  eventMatchesDate,
  isEventCompletedOnDate,
  isInternalTransfer,
  rollHabit,
} from '../domainHelpers';
import type { CalendarEvent, Habit } from '../../context/AppContext';

describe('rollHabit streak & daily rollover', () => {
  const baseHabit: Habit = {
    id: 1,
    name: 'Workout',
    icon: '🏋️',
    streak: 7,
    completedToday: true,
    history: [true, true, true, true, true, true, true],
    day: '2026-12-08',
  };

  it('keeps same-day habit untouched', () => {
    expect(rollHabit(baseHabit, '2026-12-08')).toEqual(baseHabit);
  });

  it('preserves streak when moving to the next consecutive day after completing', () => {
    const rolled = rollHabit(baseHabit, '2026-12-09');
    expect(rolled.completedToday).toBe(false);
    expect(rolled.streak).toBe(7);
    expect(rolled.day).toBe('2026-12-09');
    expect(rolled.history).toHaveLength(7);
    expect(rolled.history[6]).toBe(true);
  });

  it('preserves completedDates history and uses 1-day flexible recovery buffer without punitive zeroing', () => {
    const skipped = rollHabit(baseHabit, '2026-12-10');
    expect(skipped.completedToday).toBe(false);
    expect(skipped.completedDates).toContain('2026-12-08');
    expect(skipped.streak).toBeGreaterThanOrEqual(1);
    expect(skipped.history).toHaveLength(7);

    const restDayHabit: Habit = {
      ...baseHabit,
      restDates: ['2026-12-09'],
    };
    const afterRest = rollHabit(restDayHabit, '2026-12-10');
    expect(afterRest.streak).toBeGreaterThanOrEqual(1);
  });
});

describe('eventMatchesDate & recurring event completion', () => {
  it('matches every_n_days correctly (e.g. every 2 days) and respects repeatUntil', () => {
    const ev: CalendarEvent = {
      id: 1,
      title: 'Gym',
      date: '2026-12-01',
      time: '18:00',
      description: '',
      color: 'blue',
      recurrence: 'every_n_days',
      repeatIntervalDays: 2,
      repeatUntil: '2026-12-07',
    };

    expect(eventMatchesDate(ev, '2026-11-30')).toBe(false);
    expect(eventMatchesDate(ev, '2026-12-01')).toBe(true);
    expect(eventMatchesDate(ev, '2026-12-02')).toBe(false);
    expect(eventMatchesDate(ev, '2026-12-03')).toBe(true);
    expect(eventMatchesDate(ev, '2026-12-07')).toBe(true);
    expect(eventMatchesDate(ev, '2026-12-09')).toBe(false);
  });

  it('matches weekly_days (Mon/Wed/Fri = 1,3,5)', () => {
    const ev: CalendarEvent = {
      id: 2,
      title: 'English',
      date: '2026-12-07', // Monday
      time: '19:00',
      description: '',
      color: 'emerald',
      recurrence: 'weekly_days',
      repeatDaysOfWeek: [1, 3, 5],
    };

    expect(eventMatchesDate(ev, '2026-12-07')).toBe(true); // Mon
    expect(eventMatchesDate(ev, '2026-12-08')).toBe(false); // Tue
    expect(eventMatchesDate(ev, '2026-12-09')).toBe(true); // Wed
    expect(eventMatchesDate(ev, '2026-12-11')).toBe(true); // Fri
  });

  it('matches yearly and monthly recurrences', () => {
    const birthday: CalendarEvent = {
      id: 3,
      title: 'Anniversary',
      date: '2025-12-31',
      time: '10:00',
      description: '',
      color: 'rose',
      recurrence: 'yearly',
    };
    expect(eventMatchesDate(birthday, '2026-12-31')).toBe(true);
    expect(eventMatchesDate(birthday, '2026-12-30')).toBe(false);

    const rent: CalendarEvent = {
      id: 4,
      title: 'Rent',
      date: '2026-01-05',
      time: '12:00',
      description: '',
      color: 'amber',
      recurrence: 'monthly',
    };
    expect(eventMatchesDate(rent, '2026-12-05')).toBe(true);
    expect(eventMatchesDate(rent, '2026-12-06')).toBe(false);
  });

  it('tracks per-occurrence completion for recurring events vs boolean for single events', () => {
    const recurring: CalendarEvent = {
      id: 5,
      title: 'Standup',
      date: '2026-12-01',
      time: '09:30',
      description: '',
      color: 'blue',
      recurrence: 'daily',
      completedDates: ['2026-12-08'],
    };
    expect(isEventCompletedOnDate(recurring, '2026-12-08')).toBe(true);
    expect(isEventCompletedOnDate(recurring, '2026-12-09')).toBe(false);

    const single: CalendarEvent = {
      id: 6,
      title: 'Call',
      date: '2026-12-09',
      time: '15:00',
      description: '',
      color: 'purple',
      completed: true,
    };
    expect(isEventCompletedOnDate(single, '2026-12-09')).toBe(true);
  });
});

describe('isInternalTransfer helper', () => {
  it('identifies internal transfers and reserve redirections cleanly', () => {
    expect(isInternalTransfer({ category: 'Їжа', isTransfer: false })).toBe(false);
    expect(isInternalTransfer({ category: 'Їжа', isTransfer: true })).toBe(true);
    expect(isInternalTransfer({ category: 'Переказ між рахунками' })).toBe(true);
    expect(isInternalTransfer({ category: 'Перенаправлення' })).toBe(true);
  });
});
