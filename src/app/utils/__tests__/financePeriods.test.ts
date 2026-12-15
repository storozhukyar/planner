import { describe, expect, it } from 'vitest';
import { uk } from 'date-fns/locale';
import type { Transaction } from '../../context/AppContext';
import {
  buildPeriodBreakdowns,
  getPeriodComparison,
  getPeriodKey,
  transactionMatchesPeriodKey,
} from '../financePeriods';

const sampleTx: Transaction[] = [
  {
    id: 1,
    title: 'Salary',
    amount: 50000,
    type: 'income',
    category: 'Зарплата',
    currency: 'UAH',
    date: '2026-01-15',
  },
  {
    id: 2,
    title: 'Groceries',
    amount: 1200,
    type: 'expense',
    category: 'Продукти',
    currency: 'UAH',
    date: '2026-01-15',
  },
  {
    id: 3,
    title: 'USD Freelance',
    amount: 100,
    type: 'income',
    category: 'Фріланс',
    currency: 'USD',
    date: '2026-02-04',
  },
  {
    id: 4,
    title: 'Internal card transfer',
    amount: 10000,
    type: 'expense',
    category: 'Переказ між рахунками',
    currency: 'UAH',
    date: '2026-02-04',
    isTransfer: true,
  },
  {
    id: 5,
    title: 'Rent',
    amount: 15000,
    type: 'expense',
    category: 'Житло',
    currency: 'UAH',
    date: '2026-04-10',
  },
];

describe('financePeriods helpers', () => {
  it('computes period keys across all granularities', () => {
    expect(getPeriodKey('2026-04-10', 'day')).toBe('2026-04-10');
    expect(getPeriodKey('2026-04-10', 'week')).toBe('2026-04-06');
    expect(getPeriodKey('2026-04-10', 'month')).toBe('2026-04');
    expect(getPeriodKey('2026-04-10', 'quarter')).toBe('2026-Q2');
    expect(getPeriodKey('2026-04-10', 'year')).toBe('2026');
  });

  it('aggregates quarterly breakdowns excluding internal transfers and converting USD to UAH', () => {
    const { rowsDesc, chartAsc } = buildPeriodBreakdowns({
      transactions: sampleTx,
      fxRates: { USD: 41, EUR: 44, PLN: 10, GBP: 52 },
      granularity: 'quarter',
      dateLocale: uk,
      isUk: true,
    });

    expect(chartAsc.map(b => b.key)).toEqual(['2026-Q1', '2026-Q2']);
    expect(rowsDesc[0].key).toBe('2026-Q2');
    expect(rowsDesc[0].expenseUah).toBe(15000);

    const q1 = chartAsc[0];
    expect(q1.incomeUah).toBe(54100);
    expect(q1.expenseUah).toBe(1200);
    expect(q1.netUah).toBe(52900);
    expect(q1.txCount).toBe(3);
  });

  it('groups daily, weekly, monthly and yearly buckets accurately', () => {
    const dayRes = buildPeriodBreakdowns({
      transactions: sampleTx,
      granularity: 'day',
      dateLocale: uk,
      isUk: true,
    });
    expect(dayRes.rowsDesc).toHaveLength(3);
    expect(transactionMatchesPeriodKey('2026-01-15', '2026-01-15', 'day')).toBe(true);

    const weekRes = buildPeriodBreakdowns({
      transactions: sampleTx,
      granularity: 'week',
      dateLocale: uk,
      isUk: true,
    });
    expect(weekRes.rowsDesc).toHaveLength(3);

    const monthRes = buildPeriodBreakdowns({
      transactions: sampleTx,
      granularity: 'month',
      dateLocale: uk,
      isUk: true,
    });
    expect(monthRes.chartAsc.map(b => b.key)).toEqual(['2026-01', '2026-02', '2026-04']);

    const yearRes = buildPeriodBreakdowns({
      transactions: sampleTx,
      granularity: 'year',
      dateLocale: uk,
      isUk: true,
    });
    expect(yearRes.rowsDesc).toHaveLength(1);
    expect(yearRes.rowsDesc[0].key).toBe('2026');
  });

  it('computes period comparison deltas and averages accurately', () => {
    const monthRes = buildPeriodBreakdowns({
      transactions: sampleTx,
      granularity: 'month',
      dateLocale: uk,
      isUk: true,
    });
    // rowsDesc: 2026-04 (inc 0, exp 15000, net -15000), 2026-02 (inc 4100/USD, exp 0), 2026-01 (inc 50000, exp 1200)
    const cmpLatest = getPeriodComparison(monthRes.rowsDesc, '2026-04');
    expect(cmpLatest.prevBucket?.key).toBe('2026-02');
    expect(cmpLatest.expenseDeltaPct).toBe(100);
    expect(cmpLatest.avgExpenseUah).toBe(5400);

    const cmpOldest = getPeriodComparison(monthRes.rowsDesc, '2026-01');
    expect(cmpOldest.prevBucket).toBeNull();
    expect(cmpOldest.netDeltaUah).toBeNull();
  });
});
