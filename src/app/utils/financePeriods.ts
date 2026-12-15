import { format, startOfWeek, addDays, type Locale } from 'date-fns';
import type { Transaction } from '../context/AppContext';
import { isInternalTransfer } from './domainHelpers';
import { toUahAmount, type FopFxRates } from './fop';

export type FinancePeriodGranularity = 'day' | 'week' | 'month' | 'quarter' | 'year';

export interface PeriodCategoryTotal {
  category: string;
  type: 'income' | 'expense';
  totalUah: number;
  count: number;
}

export interface FinancePeriodBucket {
  key: string;
  label: string;
  shortLabel: string;
  incomeUah: number;
  expenseUah: number;
  netUah: number;
  txCount: number;
  topExpenses: PeriodCategoryTotal[];
  topIncome: PeriodCategoryTotal[];
}

function parseIsoDateSafe(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  if (Number.isNaN(dt.getTime())) return null;
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

export function getPeriodKey(dateStr: string, granularity: FinancePeriodGranularity): string | null {
  const dt = parseIsoDateSafe(dateStr);
  if (!dt) return null;

  const y = dt.getFullYear();
  const m = dt.getMonth() + 1;

  if (granularity === 'day') {
    return dateStr;
  }
  if (granularity === 'week') {
    const monday = startOfWeek(dt, { weekStartsOn: 1 });
    return format(monday, 'yyyy-MM-dd');
  }
  if (granularity === 'month') {
    return `${y}-${String(m).padStart(2, '0')}`;
  }
  if (granularity === 'quarter') {
    const q = Math.floor((m - 1) / 3) + 1;
    return `${y}-Q${q}`;
  }
  return String(y);
}

export function transactionMatchesPeriodKey(
  dateStr: string | undefined,
  key: string,
  granularity: FinancePeriodGranularity
): boolean {
  if (!dateStr) return false;
  return getPeriodKey(dateStr, granularity) === key;
}

export function formatPeriodLabel(
  key: string,
  granularity: FinancePeriodGranularity,
  dateLocale: Locale,
  isUk: boolean
): string {
  if (granularity === 'day') {
    const dt = parseIsoDateSafe(key);
    return dt ? format(dt, 'd MMMM yyyy', { locale: dateLocale }) : key;
  }
  if (granularity === 'week') {
    const monday = parseIsoDateSafe(key);
    if (!monday) return key;
    const sunday = addDays(monday, 6);
    const sameMonth = monday.getMonth() === sunday.getMonth();
    return sameMonth
      ? `${format(monday, 'd', { locale: dateLocale })}–${format(sunday, 'd MMM yyyy', { locale: dateLocale })}`
      : `${format(monday, 'd MMM', { locale: dateLocale })} – ${format(sunday, 'd MMM yyyy', { locale: dateLocale })}`;
  }
  if (granularity === 'month') {
    const [y, m] = key.split('-').map(Number);
    if (!y || !m) return key;
    const dt = new Date(y, m - 1, 1, 12, 0, 0);
    const raw = format(dt, 'LLLL yyyy', { locale: dateLocale });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }
  if (granularity === 'quarter') {
    const match = key.match(/^(\d{4})-Q([1-4])$/);
    if (!match) return key;
    return isUk ? `${match[2]} кв. ${match[1]}` : `Q${match[2]} ${match[1]}`;
  }
  return isUk ? `${key} рік` : key;
}

export function formatPeriodShortLabel(
  key: string,
  granularity: FinancePeriodGranularity,
  dateLocale: Locale
): string {
  if (granularity === 'day') {
    const dt = parseIsoDateSafe(key);
    return dt ? format(dt, 'd.MM', { locale: dateLocale }) : key;
  }
  if (granularity === 'week') {
    const monday = parseIsoDateSafe(key);
    return monday ? format(monday, 'd.MM', { locale: dateLocale }) : key;
  }
  if (granularity === 'month') {
    const [y, m] = key.split('-').map(Number);
    if (!y || !m) return key;
    const dt = new Date(y, m - 1, 1, 12, 0, 0);
    return format(dt, 'LLL yy', { locale: dateLocale });
  }
  if (granularity === 'quarter') {
    const match = key.match(/^(\d{4})-Q([1-4])$/);
    return match ? `Q${match[2]} '${match[1].slice(2)}` : key;
  }
  return key;
}

export function buildPeriodBreakdowns(params: {
  transactions: Transaction[];
  fxRates?: FopFxRates;
  granularity: FinancePeriodGranularity;
  dateLocale: Locale;
  isUk: boolean;
  maxChartBuckets?: number;
}): {
  rowsDesc: FinancePeriodBucket[];
  chartAsc: FinancePeriodBucket[];
} {
  const { transactions, fxRates, granularity, dateLocale, isUk, maxChartBuckets = 12 } = params;

  const bucketMap = new Map<
    string,
    {
      incomeUah: number;
      expenseUah: number;
      txCount: number;
      catMap: Map<string, PeriodCategoryTotal>;
    }
  >();

  for (const tx of transactions) {
    if (isInternalTransfer(tx)) continue;
    const key = getPeriodKey(tx.date || '', granularity);
    if (!key) continue;

    const amountUah = toUahAmount(tx.amount, tx.currency, fxRates);
    let bucket = bucketMap.get(key);
    if (!bucket) {
      bucket = {
        incomeUah: 0,
        expenseUah: 0,
        txCount: 0,
        catMap: new Map(),
      };
      bucketMap.set(key, bucket);
    }

    if (tx.type === 'income') {
      bucket.incomeUah += amountUah;
    } else {
      bucket.expenseUah += amountUah;
    }
    bucket.txCount += 1;

    const catName = tx.category || (isUk ? 'Інше' : 'Other');
    const catKey = `${tx.type}:${catName}`;
    const existingCat = bucket.catMap.get(catKey);
    if (existingCat) {
      existingCat.totalUah += amountUah;
      existingCat.count += 1;
    } else {
      bucket.catMap.set(catKey, {
        category: catName,
        type: tx.type,
        totalUah: amountUah,
        count: 1,
      });
    }
  }

  const keysAsc = Array.from(bucketMap.keys()).sort((a, b) => a.localeCompare(b));
  const allAsc: FinancePeriodBucket[] = keysAsc.map(key => {
    const b = bucketMap.get(key)!;
    const cats = Array.from(b.catMap.values()).map(c => ({
      ...c,
      totalUah: Math.round(c.totalUah),
    }));
    const topExpenses = cats
      .filter(c => c.type === 'expense')
      .sort((a, b2) => b2.totalUah - a.totalUah)
      .slice(0, 5);
    const topIncome = cats
      .filter(c => c.type === 'income')
      .sort((a, b2) => b2.totalUah - a.totalUah)
      .slice(0, 5);

    const incomeUah = Math.round(b.incomeUah);
    const expenseUah = Math.round(b.expenseUah);

    return {
      key,
      label: formatPeriodLabel(key, granularity, dateLocale, isUk),
      shortLabel: formatPeriodShortLabel(key, granularity, dateLocale),
      incomeUah,
      expenseUah,
      netUah: incomeUah - expenseUah,
      txCount: b.txCount,
      topExpenses,
      topIncome,
    };
  });

  const chartAsc = allAsc.slice(-maxChartBuckets);
  const rowsDesc = [...allAsc].reverse();

  return { rowsDesc, chartAsc };
}

export interface PeriodComparisonSummary {
  prevBucket: FinancePeriodBucket | null;
  incomeDeltaPct: number | null;
  expenseDeltaPct: number | null;
  netDeltaUah: number | null;
  avgIncomeUah: number;
  avgExpenseUah: number;
  avgNetUah: number;
}

export function getPeriodComparison(
  rowsDesc: FinancePeriodBucket[],
  activeKey: string | null | undefined
): PeriodComparisonSummary {
  if (rowsDesc.length === 0) {
    return {
      prevBucket: null,
      incomeDeltaPct: null,
      expenseDeltaPct: null,
      netDeltaUah: null,
      avgIncomeUah: 0,
      avgExpenseUah: 0,
      avgNetUah: 0,
    };
  }

  const idx = activeKey ? rowsDesc.findIndex(b => b.key === activeKey) : 0;
  const activeIdx = idx >= 0 ? idx : 0;
  const active = rowsDesc[activeIdx];
  const prevBucket = activeIdx + 1 < rowsDesc.length ? rowsDesc[activeIdx + 1] : null;

  const pctChange = (cur: number, prev: number): number | null => {
    if (prev <= 0) return cur > 0 ? 100 : null;
    return Math.round(((cur - prev) / prev) * 100);
  };

  const count = rowsDesc.length;
  const totalInc = rowsDesc.reduce((s, b) => s + b.incomeUah, 0);
  const totalExp = rowsDesc.reduce((s, b) => s + b.expenseUah, 0);

  return {
    prevBucket,
    incomeDeltaPct: prevBucket ? pctChange(active.incomeUah, prevBucket.incomeUah) : null,
    expenseDeltaPct: prevBucket ? pctChange(active.expenseUah, prevBucket.expenseUah) : null,
    netDeltaUah: prevBucket ? active.netUah - prevBucket.netUah : null,
    avgIncomeUah: Math.round(totalInc / count),
    avgExpenseUah: Math.round(totalExp / count),
    avgNetUah: Math.round((totalInc - totalExp) / count),
  };
}
