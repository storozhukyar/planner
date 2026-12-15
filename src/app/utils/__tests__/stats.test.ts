import { describe, expect, it } from 'vitest';
import { enUS } from 'date-fns/locale';
import {
  deepWorkMinutes,
  financialChartData,
  habitAnalytics,
  heatmap,
  monthlyStats,
  weeklyStats,
} from '../stats';
import type { Habit, SavingsGoal, Task, Transaction } from '../../context/AppContext';

describe('stats calculations', () => {
  it('computes deepWorkMinutes only for completed tasks >= 60m or tagged Deep Work', () => {
    const completedLong: Task = {
      id: 1,
      title: 'Architecture refactor',
      completed: true,
      progress: 100,
      desc: '',
      priority: 'High',
      duration: 90,
    };
    const incompleteLong: Task = { ...completedLong, id: 2, completed: false };
    const deepTaggedShort: Task = {
      id: 3,
      title: 'Sprint review',
      completed: true,
      progress: 100,
      desc: '',
      priority: 'Medium',
      duration: 30,
      tag: 'Deep Work',
    };
    const regularShort: Task = { ...deepTaggedShort, id: 4, tag: undefined };

    expect(deepWorkMinutes(completedLong)).toBe(90);
    expect(deepWorkMinutes(incompleteLong)).toBe(0);
    expect(deepWorkMinutes(deepTaggedShort)).toBe(30);
    expect(deepWorkMinutes(regularShort)).toBe(0);
  });

  it('builds weeklyStats across Mon-Sun and marks active today', () => {
    const wednesday = new Date(2026, 11, 9, 10, 0, 0); // 2026-12-09 (Wednesday)
    const tasks: Task[] = [
      { id: 1, title: 'Mon task', completed: true, progress: 100, desc: '', priority: 'High', date: '2026-12-07', duration: 60 },
      { id: 2, title: 'Wed task 1', completed: true, progress: 100, desc: '', priority: 'High', date: '2026-12-09', duration: 30 },
      { id: 3, title: 'Wed task 2', completed: false, progress: 0, desc: '', priority: 'Low', date: '2026-12-09', duration: 30 },
    ];

    const res = weeklyStats(tasks, wednesday, enUS);
    expect(res).toHaveLength(7);
    expect(res[0]).toMatchObject({ tasks: 1, done: 1, deepWork: 1, productivity: 100, active: false });
    expect(res[2]).toMatchObject({ tasks: 2, done: 1, productivity: 50, active: true });
    expect(res[6]).toMatchObject({ tasks: 0, done: 0, productivity: 0, active: false });
  });

  it('summarizes monthlyStats buckets properly', () => {
    const date = new Date(2026, 11, 16, 12, 0, 0);
    const tasks: Task[] = [
      { id: 1, title: 'A', completed: true, progress: 100, desc: '', priority: 'Medium', date: '2026-12-02' },
      { id: 2, title: 'B', completed: false, progress: 0, desc: '', priority: 'Medium', date: '2026-12-16' },
      { id: 3, title: 'C', completed: true, progress: 100, desc: '', priority: 'Medium', date: '2026-12-30' },
    ];

    const res = monthlyStats(tasks, date);
    expect(res).toHaveLength(5);
    expect(res[0].done).toBe(1);
    expect(res[2].active).toBe(true);
    expect(res[4]).toMatchObject({ name: '29–31', done: 1, tasks: 1 });
  });

  it('builds 35-day heatmap ignoring future dates', () => {
    const now = new Date(2026, 11, 9, 12, 0, 0);
    const tasks: Task[] = [
      { id: 1, title: 'Done today', completed: true, progress: 100, desc: '', priority: 'High', date: '2026-12-09' },
      { id: 2, title: 'Future done', completed: true, progress: 100, desc: '', priority: 'High', date: '2026-12-10' },
    ];

    const grid = heatmap(tasks, now);
    expect(grid).toHaveLength(35);
    expect(grid.find(c => c.date === '2026-12-09')?.doneCount).toBe(1);
    expect(grid.find(c => c.date === '2026-12-10')?.doneCount).toBe(0);
  });

  it('computes habitAnalytics over 7-day and previous 7-day windows', () => {
    const now = new Date(2026, 11, 9, 12, 0, 0);
    const habits: Habit[] = [
      {
        id: 1,
        name: 'Reading',
        icon: '📚',
        streak: 5,
        completedToday: true,
        history: [true, true, true, true, true, true, true],
        completedDates: ['2026-12-09', '2026-12-08', '2026-12-07', '2026-12-01'],
      },
    ];

    const summary = habitAnalytics(habits, now, 'Today');
    expect(summary.totalCheckins7d).toBe(3);
    expect(summary.prevCheckins7d).toBe(1);
    expect(summary.perHabit[0].delta).toBe(2);
    expect(summary.overallRate7d).toBe(Math.round((3 / 7) * 100));
  });

  it('excludes internal transfers and converts foreign currency to UAH in financialChartData', () => {
    const now = new Date(2026, 11, 9, 12, 0, 0);
    const transactions: Transaction[] = [
      { id: 1, title: 'Salary', amount: 50000, type: 'income', category: 'Зарплата', date: '2026-12-05', currency: 'UAH' },
      { id: 2, title: 'Food', amount: 12000, type: 'expense', category: 'Їжа', date: '2026-12-06', currency: 'UAH' },
      { id: 3, title: 'Card to card', amount: 10000, type: 'expense', category: 'Переказ між рахунками', date: '2026-12-07', currency: 'UAH', isTransfer: true },
      { id: 4, title: 'USD freelance', amount: 1000, type: 'income', category: 'Фріланс', date: '2026-12-07', currency: 'USD' },
      { id: 5, title: 'Reserve top-up', amount: 5000, type: 'expense', category: 'Перенаправлення', date: '2026-12-08', currency: 'UAH' },
    ];
    const savingsGoals: SavingsGoal[] = [
      { id: 1, title: 'Emergency', target: 100000, current: 30000, icon: '🛡️', color: 'emerald', kind: 'reserve' },
    ];

    const series = financialChartData(transactions, savingsGoals, now, enUS, { USD: 41.5, EUR: 45 });
    expect(series).toHaveLength(6);
    const dec = series[5];
    expect(dec.monthKey).toBe('2026-12');
    expect(dec.income).toBe(91500);
    expect(dec.expenses).toBe(12000);
    expect(dec.netResult).toBe(79500);
    expect(dec.reserves).toBe(30000);
    // Reserve transfer of +5000 in Dec means prior month had 25000
    expect(series[4].reserves).toBe(25000);
  });
});
