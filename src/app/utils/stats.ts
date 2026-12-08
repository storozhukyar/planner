import { addDays, endOfMonth, startOfMonth, startOfWeek } from 'date-fns';
import type { Task } from '../context/AppContext';
import { toDateStr } from './date';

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
    deepWork: Math.round(minutes / 6) / 10, // години з одним знаком
    productivity: list.length ? Math.round((done / list.length) * 100) : 0,
    active,
  };
}

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

export function weeklyStats(tasks: Task[], now = new Date()): StatPoint[] {
  const monday = startOfWeek(now, { weekStartsOn: 1 });
  const today = toDateStr(now);
  return WEEKDAYS.map((name, i) => {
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

/** 35 днів (5 тижнів, Пн–Нд), останній рядок — поточний тиждень. Рівень 0–4 за кількістю виконаних задач. */
export function heatmap(tasks: Task[], now = new Date()): { day: number; value: number; date: string }[] {
  const start = addDays(startOfWeek(now, { weekStartsOn: 1 }), -28);
  const today = toDateStr(now);
  return Array.from({ length: 35 }, (_, day) => {
    const date = toDateStr(addDays(start, day));
    if (date > today) return { day, value: 0, date };
    const done = tasks.filter(t => t.date === date && t.completed).length;
    return { day, value: done === 0 ? 0 : done === 1 ? 1 : done === 2 ? 2 : done <= 4 ? 3 : 4, date };
  });
}
