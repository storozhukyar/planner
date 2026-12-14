import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { subMonths } from 'date-fns';
import { CURRENCY_META, isInternalTransfer, type CurrencyCode } from '../context/AppContext';
import type { AIAnalyticsAudit, SystemSnapshotInput } from '../ai/nexosAi';
import { getDateLocale, getIntlLocale } from '../i18n/LanguageContext';
import { getStoredLanguage, getTranslation, type Language } from '../i18n/translations';
import { DOCX_BUNDLES } from '../i18n/locales/docxStrings';
import {
  getBudgetCategoryScope,
  getSavingsGoalScope,
  getTransactionScope,
  matchesGoalScope,
} from './fop';
import { habitAnalytics, monthlyStats, weeklyStats } from './stats';

function heading(text: string, level: (typeof HeadingLevel)[keyof typeof HeadingLevel] = HeadingLevel.HEADING_2) {
  return new Paragraph({
    text,
    heading: level,
    spacing: { before: 280, after: 120 },
  });
}

function bodyParagraph(text: string, boldPrefix?: string) {
  return new Paragraph({
    spacing: { after: 100 },
    children: [
      ...(boldPrefix ? [new TextRun({ text: boldPrefix, bold: true })] : []),
      new TextRun({ text }),
    ],
  });
}

function bulletParagraph(text: string, boldPrefix?: string) {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 80 },
    children: [
      ...(boldPrefix ? [new TextRun({ text: boldPrefix, bold: true })] : []),
      new TextRun({ text }),
    ],
  });
}

function makeTable(headers: string[], rows: string[][]): Table {
  const border = { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' };
  const cellBorders = { top: border, bottom: border, left: border, right: border };

  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map(
      h =>
        new TableCell({
          borders: cellBorders,
          shading: { type: ShadingType.CLEAR, fill: 'EFF6FF' },
          children: [
            new Paragraph({
              spacing: { before: 80, after: 80 },
              children: [new TextRun({ text: h, bold: true, size: 20, color: '1E3A8A' })],
            }),
          ],
        })
    ),
  });

  const dataRows = rows.map(
    cols =>
      new TableRow({
        children: cols.map(
          val =>
            new TableCell({
              borders: cellBorders,
              children: [
                new Paragraph({
                  spacing: { before: 60, after: 60 },
                  children: [new TextRun({ text: val, size: 20 })],
                }),
              ],
            })
        ),
      })
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...dataRows],
  });
}

export async function generateAnalyticsDocxBlob(
  snapshot: SystemSnapshotInput,
  aiAudit?: AIAnalyticsAudit | null,
  lang?: Language
): Promise<Blob> {
  const activeLang = lang ?? getStoredLanguage();
  const L = DOCX_BUNDLES[activeLang] ?? DOCX_BUNDLES.en;
  const intlLoc = getIntlLocale(activeLang);
  const dateLoc = getDateLocale(activeLang);
  const fmtNum = (val: number) => Math.round(val).toLocaleString(intlLoc);

  const {
    userProfile,
    tasks,
    habits,
    transactions: rawTransactions,
    budgetCategories: rawBudgetCategories,
    savingsGoals: rawSavingsGoals,
    strategicGoals: rawStrategicGoals,
    financeAccounts = [],
    attentionSignals,
    evolutionStage = 'organizer',
    todayStr,
  } = snapshot;

  const transactions = rawTransactions.filter(t => getTransactionScope(t, financeAccounts) === 'personal');
  const budgetCategories = rawBudgetCategories.filter(c => getBudgetCategoryScope(c) !== 'fop');
  const savingsGoals = rawSavingsGoals.filter(g => getSavingsGoalScope(g) === 'personal');
  const strategicGoals = rawStrategicGoals.filter(g => matchesGoalScope(g, 'personal'));

  const week = weeklyStats(tasks, new Date(), dateLoc);
  const month = monthlyStats(tasks);
  const hStats = habitAnalytics(habits, new Date(), getTranslation(activeLang, 'common.today'));

  const uahOperating = transactions.filter(t => (t.currency || 'UAH') === 'UAH' && !isInternalTransfer(t));
  const income = uahOperating.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = uahOperating.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = income - expenses;
  const totalReserves = savingsGoals.reduce((s, g) => s + g.current, 0);

  const currentMonth = todayStr.slice(0, 7);
  const prevDate = subMonths(new Date(`${todayStr}T12:00:00`), 1);
  const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  const curMonthInc = uahOperating.filter(t => t.type === 'income' && t.date?.startsWith(currentMonth)).reduce((s, t) => s + t.amount, 0);
  const prevMonthInc = uahOperating.filter(t => t.type === 'income' && t.date?.startsWith(prevMonth)).reduce((s, t) => s + t.amount, 0);
  const curMonthExp = uahOperating.filter(t => t.type === 'expense' && t.date?.startsWith(currentMonth)).reduce((s, t) => s + t.amount, 0);
  const prevMonthExp = uahOperating.filter(t => t.type === 'expense' && t.date?.startsWith(prevMonth)).reduce((s, t) => s + t.amount, 0);
  const curTasksDone = tasks.filter(t => t.completed && (t.date || '').startsWith(currentMonth)).length;
  const prevTasksDone = tasks.filter(t => t.completed && (t.date || '').startsWith(prevMonth)).length;

  const foreignTotals = (['USD', 'EUR', 'PLN', 'GBP'] as CurrencyCode[])
    .map(cur => {
      const list = transactions.filter(t => (t.currency || 'UAH') === cur && !isInternalTransfer(t));
      const inc = list.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const exp = list.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      return { cur, inc, exp, net: inc - exp };
    })
    .filter(row => row.inc > 0 || row.exp > 0);

  const expenseCategories = budgetCategories.filter(c => (c.type || 'expense') === 'expense');

  const children: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 60 },
      children: [new TextRun({ text: L.reportTitle, bold: true, size: 32, color: '1D4ED8' })],
    }),
    new Paragraph({
      spacing: { after: 200 },
      children: [
        new TextRun({
          text:
            `${L.userPrefix}: ${`${userProfile.firstName} ${userProfile.lastName}`.trim()}` +
            `  ·  ${L.datePrefix}: ${todayStr}  ·  ${evolutionStage}`,
          size: 20,
          color: '64748B',
        }),
      ],
    }),
  ];

  // ── 1. AI Audit ──
  if (aiAudit) {
    children.push(heading(L.s1AiTitle, HeadingLevel.HEADING_1));
    children.push(bodyParagraph(aiAudit.executiveSummary));

    if (aiAudit.historicalAnalysis && aiAudit.historicalAnalysis.length > 0) {
      children.push(heading(L.histAnalysisTitle, HeadingLevel.HEADING_2));
      aiAudit.historicalAnalysis.forEach(item => {
        children.push(bulletParagraph(item));
      });
    }

    if (aiAudit.criticalPoints.length > 0) {
      children.push(heading(L.criticalPointsTitle, HeadingLevel.HEADING_2));
      aiAudit.criticalPoints.forEach(cp => {
        children.push(
          bulletParagraph(
            `${cp.details} → ${L.actionWord}: ${cp.action}`,
            `[${L.severity[cp.severity] || cp.severity}] ${cp.title}: `
          )
        );
      });
    }

    if (aiAudit.systemProposals && aiAudit.systemProposals.length > 0) {
      children.push(heading(L.proposalsTitle, HeadingLevel.HEADING_2));
      aiAudit.systemProposals.forEach(prop => {
        children.push(bulletParagraph(prop));
      });
    }

    if (aiAudit.strategicDirections && aiAudit.strategicDirections.length > 0) {
      children.push(heading(L.directionsTitle, HeadingLevel.HEADING_2));
      aiAudit.strategicDirections.forEach(dir => {
        children.push(
          bulletParagraph(
            `${dir.rationale}${dir.actions?.length ? ` ${L.stepsWord}: ${dir.actions.join('; ')}` : ''}`,
            `${dir.title} (${dir.horizon}): `
          )
        );
      });
    }

    if (aiAudit.budgetOptimizations.length > 0) {
      children.push(heading(L.budgetOptTitle, HeadingLevel.HEADING_2));
      children.push(
        makeTable(
          L.budgetHeaders,
          aiAudit.budgetOptimizations.map(b => [
            b.category,
            `₴${fmtNum(b.currentSpent)}`,
            `₴${fmtNum(b.currentLimit)}`,
            `₴${fmtNum(b.recommendedLimit)}`,
            `₴${fmtNum(b.potentialMonthlySaving)}`,
            b.reason,
          ])
        )
      );
    }

    if (aiAudit.planningImprovements.length > 0) {
      children.push(heading(L.planningImprTitle, HeadingLevel.HEADING_2));
      aiAudit.planningImprovements.forEach(p => {
        children.push(
          bulletParagraph(
            `${p.issue} ${L.adviceWord}: ${p.suggestion} (${L.effectWord}: ${p.expectedImpact})`,
            `${p.area}: `
          )
        );
      });
    }

    if (aiAudit.actionPlan7Days.length > 0) {
      children.push(heading(L.plan7DaysTitle, HeadingLevel.HEADING_2));
      aiAudit.actionPlan7Days.forEach((step, idx) => {
        children.push(bulletParagraph(step, `${L.stepWord} ${idx + 1}: `));
      });
    }
  } else {
    children.push(heading(L.s1RiskTitle, HeadingLevel.HEADING_1));
    children.push(bodyParagraph(L.noAuditNote));
    if (attentionSignals.length === 0) {
      children.push(bulletParagraph('OK'));
    } else {
      attentionSignals.forEach(sig => {
        children.push(bulletParagraph(`${sig.metricValue} / ${sig.thresholdValue} (${sig.actionPath})`, `[${L.severity[sig.severity] || sig.severity}] ${sig.kind}: `));
      });
    }
  }

  // ── 1B. Month comparison ──
  children.push(heading(L.monthCompareTitle, HeadingLevel.HEADING_2));
  children.push(
    makeTable(
      L.monthHeaders(prevMonth, currentMonth),
      [
        [
          L.opIncomeLabel,
          `₴${prevMonthInc.toLocaleString(intlLoc)}`,
          `₴${curMonthInc.toLocaleString(intlLoc)}`,
          `${curMonthInc - prevMonthInc >= 0 ? '+' : ''}₴${(curMonthInc - prevMonthInc).toLocaleString(intlLoc)}`,
        ],
        [
          L.opExpenseLabel,
          `₴${prevMonthExp.toLocaleString(intlLoc)}`,
          `₴${curMonthExp.toLocaleString(intlLoc)}`,
          `${curMonthExp - prevMonthExp >= 0 ? '+' : ''}₴${(curMonthExp - prevMonthExp).toLocaleString(intlLoc)}`,
        ],
        [
          L.tasksDoneLabel,
          String(prevTasksDone),
          String(curTasksDone),
          `${curTasksDone - prevTasksDone >= 0 ? '+' : ''}${curTasksDone - prevTasksDone}`,
        ],
        [
          L.habitDisciplineLabel,
          `${hStats.prevRate7d}%`,
          `${hStats.overallRate7d}%`,
          `${hStats.deltaPercent >= 0 ? '+' : ''}${hStats.deltaPercent}%`,
        ],
      ]
    )
  );

  // ── 2. Tasks ──
  children.push(heading(L.s2TasksTitle, HeadingLevel.HEADING_1));
  const doneCount = tasks.filter(t => t.completed).length;
  const overdueCount = tasks.filter(t => !t.completed && t.deadline && t.deadline < todayStr).length;
  children.push(bodyParagraph(L.tasksSummary(tasks.length, doneCount, overdueCount)));
  children.push(
    makeTable(
      L.weekHeaders,
      week.map(w => [w.name, String(w.tasks), String(w.done), `${w.productivity}%`, String(w.deepWork)])
    )
  );

  children.push(heading(L.monthBreakdownTitle, HeadingLevel.HEADING_2));
  children.push(
    makeTable(
      L.monthPeriodHeaders,
      month.map(m => [m.name, String(m.tasks), String(m.done), `${m.productivity}%`, String(m.deepWork)])
    )
  );

  // ── 3. Habits ──
  children.push(heading(L.s3HabitsTitle, HeadingLevel.HEADING_1));
  children.push(
    bodyParagraph(
      L.habitsSummary(hStats.overallRate7d, `${hStats.deltaPercent >= 0 ? '+' : ''}${hStats.deltaPercent}%`)
    )
  );
  if (hStats.perHabit.length > 0) {
    children.push(
      makeTable(
        L.habitHeaders,
        hStats.perHabit.map(h => [
          `${h.icon} ${h.name}`,
          String(h.streak),
          `${h.last7Count}/7`,
          `${h.delta >= 0 ? '+' : ''}${h.delta}`,
          `${h.rate7d}%`,
        ])
      )
    );
  } else {
    children.push(bodyParagraph(L.noHabitsNote));
  }

  // ── 4. Finance ──
  children.push(heading(L.s4FinanceTitle, HeadingLevel.HEADING_1));
  children.push(
    bodyParagraph(
      L.financeSummary(
        `₴${income.toLocaleString(intlLoc)}`,
        `₴${expenses.toLocaleString(intlLoc)}`,
        `₴${balance.toLocaleString(intlLoc)}`,
        `₴${totalReserves.toLocaleString(intlLoc)}`
      )
    )
  );

  if (foreignTotals.length > 0) {
    children.push(heading(L.foreignTitle, HeadingLevel.HEADING_2));
    children.push(
      makeTable(
        L.foreignHeaders,
        foreignTotals.map(f => {
          const sym = CURRENCY_META[f.cur].symbol;
          return [
            f.cur,
            `${sym}${f.inc.toLocaleString(intlLoc)}`,
            `${sym}${f.exp.toLocaleString(intlLoc)}`,
            `${sym}${f.net.toLocaleString(intlLoc)}`,
          ];
        })
      )
    );
  }

  if (expenseCategories.length > 0) {
    children.push(
      makeTable(
        L.expenseCatHeaders,
        expenseCategories.map(cat => {
          const spentMonth = uahOperating
            .filter(t => t.type === 'expense' && t.category === cat.name && t.date?.startsWith(currentMonth))
            .reduce((s, t) => s + t.amount, 0);
          const status =
            cat.limit > 0
              ? spentMonth > cat.limit
                ? L.overLimit(`₴${(spentMonth - cat.limit).toLocaleString(intlLoc)}`)
                : L.pctLimit(Math.round((spentMonth / cat.limit) * 100))
              : L.noLimit;
          const catKey = `cat.${cat.name}`;
          const localizedCat = getTranslation(activeLang, catKey);
          const displayCat = localizedCat === catKey ? cat.name : localizedCat;
          return [
            `${cat.emoji} ${displayCat}`,
            `₴${spentMonth.toLocaleString(intlLoc)}`,
            cat.limit > 0 ? `₴${cat.limit.toLocaleString(intlLoc)}` : '—',
            status,
          ];
        })
      )
    );
  }

  if (savingsGoals.length > 0) {
    children.push(heading(L.reservesTitle, HeadingLevel.HEADING_2));
    children.push(
      makeTable(
        L.reservesHeaders,
        savingsGoals.map(g => {
          const pct = g.target > 0 ? Math.round((g.current / g.target) * 100) : 0;
          const kindLabel =
            g.kind === 'reserve'
              ? L.reserveKinds.reserve
              : g.kind === 'cushion'
                ? L.reserveKinds.cushion
                : L.reserveKinds.pig;
          return [
            `${g.icon} ${g.title}`,
            kindLabel,
            `₴${g.current.toLocaleString(intlLoc)}`,
            `₴${g.target.toLocaleString(intlLoc)}`,
            `${pct}%`,
          ];
        })
      )
    );
  }

  // ── 5. Strategy ──
  children.push(heading(L.s5StrategyTitle, HeadingLevel.HEADING_1));
  if (userProfile.vision) {
    children.push(bodyParagraph(userProfile.vision, L.visionPrefix));
  }
  if (strategicGoals.length > 0) {
    children.push(
      makeTable(
        L.strategyHeaders,
        strategicGoals.map(g => {
          const doneSteps = g.steps.filter(s => s.done).length;
          const pct = g.steps.length > 0 ? Math.round((doneSteps / g.steps.length) * 100) : 0;
          return [g.title, g.deadline || '—', `${doneSteps} / ${g.steps.length}`, `${pct}%`];
        })
      )
    );
  } else {
    children.push(bodyParagraph(L.noStrategyNote));
  }

  const doc = new Document({
    sections: [{ children }],
  });

  return Packer.toBlob(doc);
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
