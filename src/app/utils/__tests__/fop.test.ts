import { describe, expect, it } from 'vitest';
import {
  FOP_TAX_CATEGORY,
  buildGoalFlowMetrics,
  calculateFopSummary,
  generateFopTaxDeadlines,
  getDefaultFopConfig,
  toUahAmount,
  type FopDeadlineLabels,
} from '../fop';
import type {
  FinanceAccount,
  SavingsGoal,
  StrategicGoal,
  Task,
  Transaction,
} from '../../context/AppContext';

const TEST_LABELS: FopDeadlineLabels = {
  epVzMonthlyTitle: m => `Monthly EP+VZ (${m})`,
  epVzMonthlyDesc: a => `Pay ${a}`,
  annualDeclTitle: y => `Annual Decl ${y}`,
  annualDeclDesc: 'Annual declaration',
  qDeclTitle: q => `Decl ${q}`,
  qDeclDesc: 'Quarterly declaration',
  qTaxTitle: q => `Tax ${q}`,
  qTaxDesc: r => `Pay ${r}`,
  qEsvTitle: q => `ESV ${q}`,
  qEsvDesc: a => `Pay ${a}`,
  monthNames: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

describe('FOP tax calculator & Goal-Task-Money flow', () => {
  it('provides accurate presets for FOP groups 1, 2, and 3', () => {
    const g1 = getDefaultFopConfig(1);
    const g2 = getDefaultFopConfig(2);
    const g3 = getDefaultFopConfig(3);

    expect(g1.group).toBe(1);
    expect(g1.fixedMonthlySingleTaxUah).toBeGreaterThan(0);
    expect(g2.group).toBe(2);
    expect(g2.fixedMonthlySingleTaxUah).toBeGreaterThan(g1.fixedMonthlySingleTaxUah);
    expect(g3.group).toBe(3);
    expect(g3.singleTaxRatePct).toBe(5);
    expect(g3.militaryLevyPct).toBe(1);
    expect(g3.annualLimitUah).toBeGreaterThan(g2.annualLimitUah);
  });

  it('converts foreign currency amounts to UAH using provided FX rates', () => {
    expect(toUahAmount(1000, 'UAH', { USD: 42 })).toBe(1000);
    expect(toUahAmount(1000, 'USD', { USD: 42 })).toBe(42000);
    expect(toUahAmount(500, 'EUR', { EUR: 45 })).toBe(22500);
  });

  it('computes Group 3 FOP income, accrued taxes, tax payments, net spendable, and warning thresholds', () => {
    const refDate = new Date(2026, 2, 15, 12, 0, 0); // March 2026 -> Q1, 3 months elapsed
    const accounts: FinanceAccount[] = [
      { id: 1, name: 'FOP UAH', kind: 'card', icon: '🏦', color: 'blue', currency: 'UAH', initialBalance: 50000 },
    ];
    const transactions: Transaction[] = [
      {
        id: 1,
        title: 'Client retainer',
        amount: 1000,
        currency: 'USD',
        type: 'income',
        category: 'Фріланс',
        date: '2026-03-05',
        accountId: 1,
      },
      {
        id: 2,
        title: 'Goal consulting',
        amount: 20000,
        currency: 'UAH',
        type: 'income',
        category: 'Інший дохід',
        date: '2026-02-12',
        goalId: 10,
        accountId: 1,
      },
      {
        id: 3,
        title: 'Cashback',
        amount: 500,
        currency: 'UAH',
        type: 'income',
        category: 'Кешбек',
        date: '2026-03-10',
        isFopIncome: false,
        accountId: 1,
      },
      {
        id: 4,
        title: 'Internal move',
        amount: 10000,
        currency: 'UAH',
        type: 'expense',
        category: 'Переказ між рахунками',
        date: '2026-03-11',
        isTransfer: true,
        accountId: 1,
      },
      {
        id: 5,
        title: 'ЄСВ оплата',
        amount: 2000,
        currency: 'UAH',
        type: 'expense',
        category: FOP_TAX_CATEGORY,
        date: '2026-03-12',
        isTaxPayment: true,
        accountId: 1,
      },
    ];

    const cfg = {
      ...getDefaultFopConfig(3),
      singleTaxRatePct: 5,
      militaryLevyPct: 1,
      monthlyEsvUah: 1902,
      annualLimitUah: 75000,
      fxRates: { USD: 42, EUR: 45, PLN: 10, GBP: 50 },
    };

    const summary = calculateFopSummary(transactions, accounts, cfg, refDate);
    // Taxable income: 1000 * 42 + 20000 = 62000 UAH (cashback excluded)
    expect(summary.ytdFopIncomeUah).toBe(62000);
    expect(summary.monthFopIncomeUah).toBe(42000);
    // Month taxes: 42000 * 5% = 2100 EP, 42000 * 1% = 420 VZ, 1902 ESV
    expect(summary.monthSingleTaxUah).toBe(2100);
    expect(summary.monthMilitaryLevyUah).toBe(420);
    expect(summary.monthEsvUah).toBe(1902);
    expect(summary.monthTotalTaxUah).toBe(4422);
    // YTD taxes: 62000 * 6% = 3720 + 3 * 1902 (5706) = 9426; Paid YTD = 2000 => Remaining = 7426
    expect(summary.ytdTaxAccruedUah).toBe(9426);
    expect(summary.ytdTaxPaidUah).toBe(2000);
    expect(summary.taxReserveRemainingUah).toBe(7426);
    // Limit status: 62000 / 75000 = 82.7% -> warning
    expect(summary.limitUsedPct).toBe(82.7);
    expect(summary.limitStatus).toBe('warning');
    expect(summary.netSpendableAfterTaxUah).toBe(summary.totalCashUah - 7426);
  });

  it('computes Group 2 fixed monthly taxes regardless of revenue', () => {
    const refDate = new Date(2026, 3, 10); // April -> 4 months elapsed
    const cfg = {
      ...getDefaultFopConfig(2),
      fixedMonthlySingleTaxUah: 1700,
      fixedMonthlyMilitaryLevyUah: 800,
      monthlyEsvUah: 1900,
      annualLimitUah: 7000000,
    };

    const summary = calculateFopSummary([], [], cfg, refDate);
    expect(summary.monthTotalTaxUah).toBe(4400);
    expect(summary.ytdTaxAccruedUah).toBe(4400 * 4);
    expect(summary.limitStatus).toBe('safe');
  });

  it('generates deterministic Group 2 and Group 3 deadlines and tracks completed keys', () => {
    expect(generateFopTaxDeadlines({ enabled: false }, 2026, TEST_LABELS)).toHaveLength(0);

    const g2Deadlines = generateFopTaxDeadlines(
      getDefaultFopConfig(2),
      2026,
      TEST_LABELS,
      ['fop-2026-g2-m01-bundle']
    );
    // 12 monthly payments + 1 annual return = 13
    expect(g2Deadlines).toHaveLength(13);
    expect(g2Deadlines.find(d => d.deadlineKey === 'fop-2026-g2-m01-bundle')?.completed).toBe(true);
    expect(g2Deadlines.some(d => d.date === '2026-03-01' && d.taxKind === 'declaration')).toBe(true);

    const g3Deadlines = generateFopTaxDeadlines(getDefaultFopConfig(3), 2026, TEST_LABELS);
    // 4 ESV + 4 Declarations + 4 EP/VZ payments = 12
    expect(g3Deadlines).toHaveLength(12);
    expect(g3Deadlines[0].date <= g3Deadlines[g3Deadlines.length - 1].date).toBe(true);
  });

  it('builds Goal -> Tasks -> Money unit economics and hourly rates', () => {
    const goals: StrategicGoal[] = [
      {
        id: 10,
        title: 'Launch SaaS MVP',
        deadline: '2026-12-31',
        steps: [
          { id: 1, title: 'Design', progress: 100, done: true },
          { id: 2, title: 'Deploy', progress: 0, done: false },
        ],
      },
    ];
    const tasks: Task[] = [
      {
        id: 1,
        title: 'API build',
        completed: true,
        progress: 100,
        desc: '',
        priority: 'High',
        duration: 120,
        goalId: 10,
      },
      {
        id: 2,
        title: 'Landing polish',
        completed: false,
        progress: 0,
        desc: '',
        priority: 'Medium',
        duration: 60,
        goalId: 10,
      },
    ];
    const transactions: Transaction[] = [
      {
        id: 1,
        title: 'Client milestone',
        amount: 500,
        currency: 'USD',
        type: 'income',
        category: 'Фріланс',
        date: '2026-12-01',
        goalId: 10,
      },
      {
        id: 2,
        title: 'Cloud hosting',
        amount: 1000,
        currency: 'UAH',
        type: 'expense',
        category: 'Бізнес',
        date: '2026-12-02',
        goalId: 10,
      },
    ];
    const savingsGoals: SavingsGoal[] = [
      { id: 1, title: 'SaaS Tax Reserve', target: 10000, current: 4500, icon: '🛡️', color: 'emerald', kind: 'reserve', strategicGoalId: 10 },
    ];

    const metrics = buildGoalFlowMetrics(goals, tasks, transactions, savingsGoals, {
      fxRates: { USD: 40, EUR: 44, PLN: 10, GBP: 50 },
    });

    expect(metrics).toHaveLength(1);
    const m = metrics[0];
    expect(m.progressPct).toBe(50);
    expect(m.tasksDone).toBe(1);
    expect(m.tasksTotal).toBe(2);
    expect(m.focusHours).toBe(2); // only completed deep-work task (120m = 2h)
    expect(m.incomeUah).toBe(20000);
    expect(m.expenseUah).toBe(1000);
    expect(m.netMoneyUah).toBe(19000);
    expect(m.reservedUah).toBe(4500);
    expect(m.effectiveHourlyRateUah).toBe(9500);
  });
});
