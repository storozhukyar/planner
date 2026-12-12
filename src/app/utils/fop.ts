import type {
  CalendarEvent,
  CurrencyCode,
  FinanceAccount,
  SavingsGoal,
  StrategicGoal,
  Task,
  Transaction,
} from '../context/AppContext';
import { isInternalTransfer } from './domainHelpers';
import { deepWorkMinutes } from './stats';

export type FopGroup = 1 | 2 | 3;

export interface FopFxRates {
  USD: number;
  EUR: number;
  PLN: number;
  GBP: number;
}

export interface FopConfig {
  enabled: boolean;
  group: FopGroup;
  singleTaxRatePct: number;
  fixedMonthlySingleTaxUah: number;
  militaryLevyPct: number;
  fixedMonthlyMilitaryLevyUah: number;
  monthlyEsvUah: number;
  annualLimitUah: number;
  fxRates: FopFxRates;
  showTaxDeadlines?: boolean;
  includeAllNonTransferIncome?: boolean;
}

export interface FopTaxDeadline extends CalendarEvent {
  isFopTaxDeadline: true;
  deadlineKey: string;
  taxKind: 'ep_vz' | 'esv' | 'declaration' | 'monthly_bundle';
  suggestedAmountUah?: number;
}

export interface FopSummary {
  year: number;
  quarter: 1 | 2 | 3 | 4;
  group: FopGroup;
  ytdFopIncomeUah: number;
  monthFopIncomeUah: number;
  quarterFopIncomeUah: number;
  annualLimitUah: number;
  limitUsedPct: number;
  limitRemainingUah: number;
  limitStatus: 'safe' | 'warning' | 'danger';
  monthSingleTaxUah: number;
  monthMilitaryLevyUah: number;
  monthEsvUah: number;
  monthTotalTaxUah: number;
  quarterTaxAccruedUah: number;
  ytdSingleTaxUah: number;
  ytdMilitaryLevyUah: number;
  ytdEsvUah: number;
  ytdTaxAccruedUah: number;
  ytdTaxPaidUah: number;
  monthTaxPaidUah: number;
  taxReserveRemainingUah: number;
  totalCashUah: number;
  netSpendableAfterTaxUah: number;
  effectiveTaxRatePct: number;
}

export interface GoalFlowItem {
  goal: StrategicGoal;
  stepsDone: number;
  stepsTotal: number;
  tasksDone: number;
  tasksTotal: number;
  progressPct: number;
  focusMinutes: number;
  focusHours: number;
  incomeUah: number;
  expenseUah: number;
  netMoneyUah: number;
  reservedUah: number;
  effectiveHourlyRateUah: number | null;
  transactionCount: number;
}

export interface FopDeadlineLabels {
  epVzMonthlyTitle: (monthLabel: string) => string;
  epVzMonthlyDesc: (amountLabel: string) => string;
  annualDeclTitle: (prevYear: number) => string;
  annualDeclDesc: string;
  qDeclTitle: (quarterLabel: string) => string;
  qDeclDesc: string;
  qTaxTitle: (quarterLabel: string) => string;
  qTaxDesc: (rateLabel: string) => string;
  qEsvTitle: (quarterLabel: string) => string;
  qEsvDesc: (amountLabel: string) => string;
  monthNames: string[];
}

export const FOP_TAX_CATEGORY = 'Податки ФОП';

export const DEFAULT_FOP_FX_RATES: FopFxRates = {
  USD: 41.5,
  EUR: 44.8,
  PLN: 10.4,
  GBP: 52.5,
};

export const FOP_DEFAULT_INCOME_CATEGORIES = new Set([
  'Фріланс',
  'Фриланс',
  'Консультації',
  'Бізнес',
  'Дохід ФОП',
  'Проєкти',
  'Freelance',
]);

export const FOP_TAX_KEYWORDS = [
  'податок',
  'податк',
  'єдиний податок',
  'єп',
  'єсв',
  'військовий збір',
  'вз ',
  'дпс',
  'tax',
  'single tax',
  'military levy',
  'esv',
];

export function getDefaultFopConfig(group: FopGroup = 3): FopConfig {
  if (group === 1) {
    return {
      enabled: true,
      group: 1,
      singleTaxRatePct: 0,
      fixedMonthlySingleTaxUah: 332.8,
      militaryLevyPct: 0,
      fixedMonthlyMilitaryLevyUah: 865,
      monthlyEsvUah: 1902,
      annualLimitUah: 1444049,
      fxRates: { ...DEFAULT_FOP_FX_RATES },
      showTaxDeadlines: true,
      includeAllNonTransferIncome: false,
    };
  }
  if (group === 2) {
    return {
      enabled: true,
      group: 2,
      singleTaxRatePct: 0,
      fixedMonthlySingleTaxUah: 1729,
      militaryLevyPct: 0,
      fixedMonthlyMilitaryLevyUah: 865,
      monthlyEsvUah: 1902,
      annualLimitUah: 7211598,
      fxRates: { ...DEFAULT_FOP_FX_RATES },
      showTaxDeadlines: true,
      includeAllNonTransferIncome: false,
    };
  }
  return {
    enabled: true,
    group: 3,
    singleTaxRatePct: 5,
    fixedMonthlySingleTaxUah: 0,
    militaryLevyPct: 1,
    fixedMonthlyMilitaryLevyUah: 0,
    monthlyEsvUah: 1902,
    annualLimitUah: 10091049,
    fxRates: { ...DEFAULT_FOP_FX_RATES },
    showTaxDeadlines: true,
    includeAllNonTransferIncome: false,
  };
}

export function normalizeFopConfig(raw?: Partial<FopConfig> | null): FopConfig {
  const group: FopGroup = raw?.group === 1 || raw?.group === 2 || raw?.group === 3 ? raw.group : 3;
  const base = getDefaultFopConfig(group);
  return {
    ...base,
    ...raw,
    enabled: Boolean(raw?.enabled),
    group,
    fxRates: {
      ...DEFAULT_FOP_FX_RATES,
      ...(raw?.fxRates || {}),
    },
    showTaxDeadlines: raw?.showTaxDeadlines !== false,
    includeAllNonTransferIncome: Boolean(raw?.includeAllNonTransferIncome),
  };
}

export function toUahAmount(
  amount: number,
  currency?: CurrencyCode,
  fxRates: Partial<FopFxRates> = DEFAULT_FOP_FX_RATES
): number {
  const safeAmt = Number(amount) || 0;
  if (!currency || currency === 'UAH') return safeAmt;
  const rate = Number(fxRates[currency]) || DEFAULT_FOP_FX_RATES[currency] || 1;
  return safeAmt * rate;
}

export function isTaxPaymentTx(
  tx: Pick<Transaction, 'type' | 'category' | 'title' | 'isTaxPayment' | 'isTransfer'>
): boolean {
  if (tx.type !== 'expense' || isInternalTransfer(tx)) return false;
  if (tx.isTaxPayment === true) return true;
  if (tx.isTaxPayment === false) return false;
  if (tx.category === FOP_TAX_CATEGORY) return true;
  const hay = `${tx.title || ''} ${tx.category || ''}`.toLowerCase();
  return FOP_TAX_KEYWORDS.some(k => hay.includes(k));
}

export function isFopTaxableIncomeTx(
  tx: Pick<Transaction, 'type' | 'category' | 'isFopIncome' | 'isTransfer' | 'goalId'>,
  fopConfig?: Partial<FopConfig> | null
): boolean {
  if (tx.type !== 'income' || isInternalTransfer(tx)) return false;
  if (tx.isFopIncome === true) return true;
  if (tx.isFopIncome === false) return false;
  if (fopConfig?.includeAllNonTransferIncome) return true;
  if (tx.goalId !== undefined) return true;
  return FOP_DEFAULT_INCOME_CATEGORIES.has(tx.category || '');
}

export function computeTotalCashUah(
  transactions: Transaction[],
  accounts: FinanceAccount[],
  fxRates: Partial<FopFxRates> = DEFAULT_FOP_FX_RATES
): number {
  const accIds = new Set(accounts.map(a => a.id));
  const accountsTotal = accounts.reduce((sum, acc) => {
    const delta = transactions
      .filter(t => t.accountId === acc.id)
      .reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);
    return sum + toUahAmount(acc.initialBalance + delta, acc.currency, fxRates);
  }, 0);

  const unlinkedTotal = transactions
    .filter(t => (!t.accountId || !accIds.has(t.accountId)) && !isInternalTransfer(t))
    .reduce(
      (sum, t) => sum + (t.type === 'income' ? 1 : -1) * toUahAmount(t.amount, t.currency, fxRates),
      0
    );

  return Math.round(accountsTotal + unlinkedTotal);
}

export function calculateFopSummary(
  transactions: Transaction[],
  accounts: FinanceAccount[],
  rawConfig?: Partial<FopConfig> | null,
  refDate: Date = new Date()
): FopSummary {
  const cfg = normalizeFopConfig(rawConfig);
  const year = refDate.getFullYear();
  const monthIdx = refDate.getMonth(); // 0..11
  const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
  const quarter = (Math.floor(monthIdx / 3) + 1) as 1 | 2 | 3 | 4;
  const qStartMonth = (quarter - 1) * 3;
  const qEndMonth = qStartMonth + 2;

  let ytdFopIncomeUah = 0;
  let monthFopIncomeUah = 0;
  let quarterFopIncomeUah = 0;
  let ytdTaxPaidUah = 0;
  let monthTaxPaidUah = 0;

  for (const tx of transactions) {
    if (!tx.date) continue;
    const txYear = Number(tx.date.slice(0, 4));
    if (txYear !== year) continue;
    const txMonthIdx = Number(tx.date.slice(5, 7)) - 1;
    const amountUah = toUahAmount(tx.amount, tx.currency, cfg.fxRates);

    if (isFopTaxableIncomeTx(tx, cfg)) {
      ytdFopIncomeUah += amountUah;
      if (tx.date.startsWith(monthKey)) {
        monthFopIncomeUah += amountUah;
      }
      if (txMonthIdx >= qStartMonth && txMonthIdx <= qEndMonth) {
        quarterFopIncomeUah += amountUah;
      }
    } else if (isTaxPaymentTx(tx)) {
      ytdTaxPaidUah += amountUah;
      if (tx.date.startsWith(monthKey)) {
        monthTaxPaidUah += amountUah;
      }
    }
  }

  const monthsElapsedYtd = monthIdx + 1;
  const monthsElapsedQuarter = monthIdx - qStartMonth + 1;

  let monthSingleTaxUah = 0;
  let monthMilitaryLevyUah = 0;
  let ytdSingleTaxUah = 0;
  let ytdMilitaryLevyUah = 0;
  let quarterTaxAccruedUah = 0;

  const monthEsvUah = Math.max(0, cfg.monthlyEsvUah);
  const ytdEsvUah = monthEsvUah * monthsElapsedYtd;

  if (cfg.group === 3) {
    const epRate = Math.max(0, cfg.singleTaxRatePct) / 100;
    const vzRate = Math.max(0, cfg.militaryLevyPct) / 100;
    monthSingleTaxUah = monthFopIncomeUah * epRate;
    monthMilitaryLevyUah = monthFopIncomeUah * vzRate;
    ytdSingleTaxUah = ytdFopIncomeUah * epRate;
    ytdMilitaryLevyUah = ytdFopIncomeUah * vzRate;
    quarterTaxAccruedUah =
      quarterFopIncomeUah * (epRate + vzRate) + monthEsvUah * Math.max(1, monthsElapsedQuarter);
  } else {
    monthSingleTaxUah = Math.max(0, cfg.fixedMonthlySingleTaxUah);
    monthMilitaryLevyUah = Math.max(0, cfg.fixedMonthlyMilitaryLevyUah);
    ytdSingleTaxUah = monthSingleTaxUah * monthsElapsedYtd;
    ytdMilitaryLevyUah = monthMilitaryLevyUah * monthsElapsedYtd;
    quarterTaxAccruedUah =
      (monthSingleTaxUah + monthMilitaryLevyUah + monthEsvUah) * Math.max(1, monthsElapsedQuarter);
  }

  const monthTotalTaxUah = monthSingleTaxUah + monthMilitaryLevyUah + monthEsvUah;
  const ytdTaxAccruedUah = ytdSingleTaxUah + ytdMilitaryLevyUah + ytdEsvUah;
  const taxReserveRemainingUah = Math.max(0, Math.round(ytdTaxAccruedUah - ytdTaxPaidUah));

  const annualLimitUah = Math.max(1, cfg.annualLimitUah);
  const limitUsedPct = Math.round((ytdFopIncomeUah / annualLimitUah) * 1000) / 10;
  const limitRemainingUah = Math.max(0, Math.round(annualLimitUah - ytdFopIncomeUah));
  const limitStatus: 'safe' | 'warning' | 'danger' =
    limitUsedPct >= 95 ? 'danger' : limitUsedPct >= 80 ? 'warning' : 'safe';

  const totalCashUah = computeTotalCashUah(transactions, accounts, cfg.fxRates);
  const netSpendableAfterTaxUah = Math.round(totalCashUah - taxReserveRemainingUah);
  const effectiveTaxRatePct =
    ytdFopIncomeUah > 0 ? Math.round((ytdTaxAccruedUah / ytdFopIncomeUah) * 1000) / 10 : 0;

  return {
    year,
    quarter,
    group: cfg.group,
    ytdFopIncomeUah: Math.round(ytdFopIncomeUah),
    monthFopIncomeUah: Math.round(monthFopIncomeUah),
    quarterFopIncomeUah: Math.round(quarterFopIncomeUah),
    annualLimitUah,
    limitUsedPct,
    limitRemainingUah,
    limitStatus,
    monthSingleTaxUah: Math.round(monthSingleTaxUah),
    monthMilitaryLevyUah: Math.round(monthMilitaryLevyUah),
    monthEsvUah: Math.round(monthEsvUah),
    monthTotalTaxUah: Math.round(monthTotalTaxUah),
    quarterTaxAccruedUah: Math.round(quarterTaxAccruedUah),
    ytdSingleTaxUah: Math.round(ytdSingleTaxUah),
    ytdMilitaryLevyUah: Math.round(ytdMilitaryLevyUah),
    ytdEsvUah: Math.round(ytdEsvUah),
    ytdTaxAccruedUah: Math.round(ytdTaxAccruedUah),
    ytdTaxPaidUah: Math.round(ytdTaxPaidUah),
    monthTaxPaidUah: Math.round(monthTaxPaidUah),
    taxReserveRemainingUah,
    totalCashUah,
    netSpendableAfterTaxUah,
    effectiveTaxRatePct,
  };
}

export function generateFopTaxDeadlines(
  rawConfig: Partial<FopConfig> | null | undefined,
  year: number,
  labels: FopDeadlineLabels,
  completedKeys: string[] = []
): FopTaxDeadline[] {
  const cfg = normalizeFopConfig(rawConfig);
  if (!cfg.enabled || cfg.showTaxDeadlines === false) return [];

  const doneSet = new Set(completedKeys);
  const items: FopTaxDeadline[] = [];
  let seq = 1;

  const pushItem = (
    date: string,
    title: string,
    description: string,
    color: CalendarEvent['color'],
    deadlineKey: string,
    taxKind: FopTaxDeadline['taxKind'],
    suggestedAmountUah?: number
  ) => {
    items.push({
      id: -(910000 + seq++),
      title,
      date,
      time: '10:00',
      description,
      color,
      recurrence: 'none',
      completed: doneSet.has(deadlineKey),
      isFopTaxDeadline: true,
      deadlineKey,
      taxKind,
      suggestedAmountUah,
    });
  };

  if (cfg.group === 1 || cfg.group === 2) {
    const monthlyTotal = Math.round(
      cfg.fixedMonthlySingleTaxUah + cfg.fixedMonthlyMilitaryLevyUah + cfg.monthlyEsvUah
    );
    const amountLabel = `₴${monthlyTotal.toLocaleString('uk-UA')}`;
    for (let m = 0; m < 12; m++) {
      const mm = String(m + 1).padStart(2, '0');
      const monthLabel = labels.monthNames[m] || mm;
      const key = `fop-${year}-g${cfg.group}-m${mm}-bundle`;
      pushItem(
        `${year}-${mm}-20`,
        labels.epVzMonthlyTitle(monthLabel),
        labels.epVzMonthlyDesc(amountLabel),
        'amber',
        key,
        'monthly_bundle',
        monthlyTotal
      );
    }
    const declKey = `fop-${year}-g${cfg.group}-annual-decl`;
    pushItem(
      `${year}-03-01`,
      labels.annualDeclTitle(year - 1),
      labels.annualDeclDesc,
      'blue',
      declKey,
      'declaration'
    );
  } else {
    const quarterEsvTotal = Math.round(cfg.monthlyEsvUah * 3);
    const esvLabel = `₴${quarterEsvTotal.toLocaleString('uk-UA')}`;
    const rateLabel = `${cfg.singleTaxRatePct}% + ${cfg.militaryLevyPct}%`;

    const esvDates: Array<{ date: string; qLabel: string; key: string }> = [
      { date: `${year}-01-19`, qLabel: `Q4 ${year - 1}`, key: `fop-${year}-g3-q4prev-esv` },
      { date: `${year}-04-20`, qLabel: `Q1 ${year}`, key: `fop-${year}-g3-q1-esv` },
      { date: `${year}-07-20`, qLabel: `Q2 ${year}`, key: `fop-${year}-g3-q2-esv` },
      { date: `${year}-10-20`, qLabel: `Q3 ${year}`, key: `fop-${year}-g3-q3-esv` },
    ];
    for (const d of esvDates) {
      pushItem(
        d.date,
        labels.qEsvTitle(d.qLabel),
        labels.qEsvDesc(esvLabel),
        'amber',
        d.key,
        'esv',
        quarterEsvTotal
      );
    }

    const declDates: Array<{ date: string; qLabel: string; key: string }> = [
      { date: `${year}-02-09`, qLabel: `Q4 ${year - 1}`, key: `fop-${year}-g3-q4prev-decl` },
      { date: `${year}-05-10`, qLabel: `Q1 ${year}`, key: `fop-${year}-g3-q1-decl` },
      { date: `${year}-08-09`, qLabel: `Q2 ${year}`, key: `fop-${year}-g3-q2-decl` },
      { date: `${year}-11-09`, qLabel: `Q3 ${year}`, key: `fop-${year}-g3-q3-decl` },
    ];
    for (const d of declDates) {
      pushItem(
        d.date,
        labels.qDeclTitle(d.qLabel),
        labels.qDeclDesc,
        'blue',
        d.key,
        'declaration'
      );
    }

    const taxDates: Array<{ date: string; qLabel: string; key: string }> = [
      { date: `${year}-02-19`, qLabel: `Q4 ${year - 1}`, key: `fop-${year}-g3-q4prev-tax` },
      { date: `${year}-05-20`, qLabel: `Q1 ${year}`, key: `fop-${year}-g3-q1-tax` },
      { date: `${year}-08-19`, qLabel: `Q2 ${year}`, key: `fop-${year}-g3-q2-tax` },
      { date: `${year}-11-19`, qLabel: `Q3 ${year}`, key: `fop-${year}-g3-q3-tax` },
    ];
    for (const d of taxDates) {
      pushItem(
        d.date,
        labels.qTaxTitle(d.qLabel),
        labels.qTaxDesc(rateLabel),
        'rose',
        d.key,
        'ep_vz'
      );
    }
  }

  return items.sort((a, b) => a.date.localeCompare(b.date));
}

export function buildGoalFlowMetrics(
  strategicGoals: StrategicGoal[],
  tasks: Task[],
  transactions: Transaction[],
  savingsGoals: SavingsGoal[],
  fopConfig?: Partial<FopConfig> | null
): GoalFlowItem[] {
  const fxRates = fopConfig?.fxRates || DEFAULT_FOP_FX_RATES;

  return strategicGoals.map(goal => {
    const stepsTotal = goal.steps?.length || 0;
    const stepsDone = goal.steps?.filter(s => s.done).length || 0;
    const goalTasks = tasks.filter(t => t.goalId === goal.id);
    const tasksTotal = goalTasks.length;
    const tasksDone = goalTasks.filter(t => t.completed).length;

    let progressPct = 0;
    if (stepsTotal > 0) {
      progressPct = Math.round((stepsDone / stepsTotal) * 100);
    } else if (tasksTotal > 0) {
      progressPct = Math.round((tasksDone / tasksTotal) * 100);
    }

    const focusMinutes = goalTasks.reduce((sum, t) => sum + deepWorkMinutes(t), 0);
    const focusHours = Math.round((focusMinutes / 60) * 10) / 10;

    const linkedTx = transactions.filter(tx => tx.goalId === goal.id && !isInternalTransfer(tx));
    let incomeUah = 0;
    let expenseUah = 0;
    for (const tx of linkedTx) {
      const uah = toUahAmount(tx.amount, tx.currency, fxRates);
      if (tx.type === 'income') incomeUah += uah;
      else expenseUah += uah;
    }

    const netMoneyUah = Math.round(incomeUah - expenseUah);
    const reservedUah = Math.round(
      savingsGoals
        .filter(sg => sg.strategicGoalId === goal.id)
        .reduce((sum, sg) => sum + (sg.current || 0), 0)
    );

    const effectiveHourlyRateUah =
      focusHours >= 0.5 && netMoneyUah > 0 ? Math.round(netMoneyUah / focusHours) : null;

    return {
      goal,
      stepsDone,
      stepsTotal,
      tasksDone,
      tasksTotal,
      progressPct,
      focusMinutes,
      focusHours,
      incomeUah: Math.round(incomeUah),
      expenseUah: Math.round(expenseUah),
      netMoneyUah,
      reservedUah,
      effectiveHourlyRateUah,
      transactionCount: linkedTx.length,
    };
  });
}
