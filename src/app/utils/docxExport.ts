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
  aiAudit?: AIAnalyticsAudit | null
): Promise<Blob> {
  const {
    userProfile,
    tasks,
    habits,
    transactions,
    budgetCategories,
    savingsGoals,
    strategicGoals,
    riskScore,
    todayStr,
  } = snapshot;

  const week = weeklyStats(tasks);
  const month = monthlyStats(tasks);
  const hStats = habitAnalytics(habits);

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

  const severityLabel: Record<string, string> = {
    critical: 'КРИТИЧНО',
    warning: 'УВАГА',
    info: 'ІНФО',
  };

  const riskLabel: Record<string, string> = {
    low: 'Низький',
    medium: 'Середній',
    high: 'Високий',
    critical: 'Критичний',
  };

  const children: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 60 },
      children: [new TextRun({ text: 'NEXOS — АНАЛІТИЧНИЙ ЗВІТ СИСТЕМИ', bold: true, size: 32, color: '1D4ED8' })],
    }),
    new Paragraph({
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: `Користувач: ${userProfile.firstName} ${userProfile.lastName}`.trim() +
            `  ·  Дата формування: ${todayStr}  ·  Індекс ризиків: ${riskScore.total}/100 (${riskLabel[riskScore.level] || riskScore.level})`,
          size: 20,
          color: '64748B',
        }),
      ],
    }),
  ];

  // ── 1. ШІ-аудит (якщо сформовано) ──
  if (aiAudit) {
    children.push(heading('1. ШІ-висновок та критичні точки', HeadingLevel.HEADING_1));
    children.push(bodyParagraph(`${aiAudit.healthScore}/100`, 'Оцінка стану системи (ШІ): '));
    children.push(bodyParagraph(aiAudit.executiveSummary));

    if (aiAudit.historicalAnalysis && aiAudit.historicalAnalysis.length > 0) {
      children.push(heading('Аналітика минулих періодів (ШІ)', HeadingLevel.HEADING_2));
      aiAudit.historicalAnalysis.forEach(item => {
        children.push(bulletParagraph(item));
      });
    }

    if (aiAudit.criticalPoints.length > 0) {
      children.push(heading('Критичні точки та недоліки', HeadingLevel.HEADING_2));
      aiAudit.criticalPoints.forEach(cp => {
        children.push(
          bulletParagraph(
            `${cp.details} → Дія: ${cp.action}`,
            `[${severityLabel[cp.severity] || cp.severity}] ${cp.title}: `
          )
        );
      });
    }

    if (aiAudit.systemProposals && aiAudit.systemProposals.length > 0) {
      children.push(heading('Пропозиції ШІ для розвитку системи', HeadingLevel.HEADING_2));
      aiAudit.systemProposals.forEach(prop => {
        children.push(bulletParagraph(prop));
      });
    }

    if (aiAudit.strategicDirections && aiAudit.strategicDirections.length > 0) {
      children.push(heading('Стратегічні напрямки та поради', HeadingLevel.HEADING_2));
      aiAudit.strategicDirections.forEach(dir => {
        children.push(bulletParagraph(`${dir.rationale}${dir.actions?.length ? ` Кроки: ${dir.actions.join('; ')}` : ''}`, `${dir.title} (${dir.horizon}): `));
      });
    }

    if (aiAudit.budgetOptimizations.length > 0) {
      children.push(heading('Поради ШІ щодо оптимізації витрат і лімітів', HeadingLevel.HEADING_2));
      children.push(
        makeTable(
          ['Категорія', 'Витрачено', 'Поточний ліміт', 'Рекомендований ліміт', 'Економія/міс', 'Пояснення'],
          aiAudit.budgetOptimizations.map(b => [
            b.category,
            `₴${Math.round(b.currentSpent).toLocaleString('uk')}`,
            `₴${Math.round(b.currentLimit).toLocaleString('uk')}`,
            `₴${Math.round(b.recommendedLimit).toLocaleString('uk')}`,
            `₴${Math.round(b.potentialMonthlySaving).toLocaleString('uk')}`,
            b.reason,
          ])
        )
      );
    }

    if (aiAudit.planningImprovements.length > 0) {
      children.push(heading('Покращення планування та елементів системи', HeadingLevel.HEADING_2));
      aiAudit.planningImprovements.forEach(p => {
        children.push(bulletParagraph(`${p.issue} Порада: ${p.suggestion} (Ефект: ${p.expectedImpact})`, `${p.area}: `));
      });
    }

    if (aiAudit.actionPlan7Days.length > 0) {
      children.push(heading('План дій на наступні 7 днів', HeadingLevel.HEADING_2));
      aiAudit.actionPlan7Days.forEach((step, idx) => {
        children.push(bulletParagraph(step, `Крок ${idx + 1}: `));
      });
    }
  } else {
    children.push(heading('1. Системні індикатори ризику', HeadingLevel.HEADING_1));
    children.push(
      bodyParagraph('ШІ-аудит не запускався перед експортом. Нижче наведено автоматичні системні метрики.')
    );
    riskScore.indicators.forEach(ind => {
      children.push(bulletParagraph(`${ind.value}% (${ind.description})`, `${ind.label}: `));
    });
  }

  // ── 1Б. Порівняння з минулим періодом ──
  children.push(heading('Порівняння поточного та минулого місяця', HeadingLevel.HEADING_2));
  children.push(
    makeTable(
      ['Показник', `Минулий (${prevMonth})`, `Поточний (${currentMonth})`, 'Зміна'],
      [
        [
          'Операційні доходи (UAH)',
          `₴${prevMonthInc.toLocaleString('uk')}`,
          `₴${curMonthInc.toLocaleString('uk')}`,
          `${curMonthInc - prevMonthInc >= 0 ? '+' : ''}₴${(curMonthInc - prevMonthInc).toLocaleString('uk')}`,
        ],
        [
          'Операційні витрати (UAH)',
          `₴${prevMonthExp.toLocaleString('uk')}`,
          `₴${curMonthExp.toLocaleString('uk')}`,
          `${curMonthExp - prevMonthExp >= 0 ? '+' : ''}₴${(curMonthExp - prevMonthExp).toLocaleString('uk')}`,
        ],
        [
          'Виконано задач',
          String(prevTasksDone),
          String(curTasksDone),
          `${curTasksDone - prevTasksDone >= 0 ? '+' : ''}${curTasksDone - prevTasksDone}`,
        ],
        [
          'Дисципліна звичок (7 дн.)',
          `${hStats.prevRate7d}%`,
          `${hStats.overallRate7d}%`,
          `${hStats.deltaPercent >= 0 ? '+' : ''}${hStats.deltaPercent}%`,
        ],
      ]
    )
  );

  // ── 2. Продуктивність задач ──
  children.push(heading('2. Продуктивність задач та фокус', HeadingLevel.HEADING_1));
  const doneCount = tasks.filter(t => t.completed).length;
  const overdueCount = tasks.filter(t => !t.completed && t.deadline && t.deadline < todayStr).length;
  children.push(
    bodyParagraph(
      `Усього задач: ${tasks.length} · Виконано: ${doneCount} · Прострочено: ${overdueCount}`
    )
  );
  children.push(
    makeTable(
      ['День тижня', 'Заплановано', 'Виконано', 'Продуктивність', 'Глибока робота (год)'],
      week.map(w => [w.name, String(w.tasks), String(w.done), `${w.productivity}%`, String(w.deepWork)])
    )
  );

  children.push(heading('Розбивка поточного місяця по періодах', HeadingLevel.HEADING_2));
  children.push(
    makeTable(
      ['Період місяця', 'Задачі', 'Виконано', 'Продуктивність', 'Глибока робота (год)'],
      month.map(m => [m.name, String(m.tasks), String(m.done), `${m.productivity}%`, String(m.deepWork)])
    )
  );

  // ── 3. Звички ──
  children.push(heading('3. Звички та дисципліна (останні 7 днів)', HeadingLevel.HEADING_1));
  children.push(
    bodyParagraph(
      `Середнє виконання за 7 днів: ${hStats.overallRate7d}% (зміна: ${hStats.deltaPercent >= 0 ? '+' : ''}${hStats.deltaPercent}% до попереднього тижня).`
    )
  );
  if (hStats.perHabit.length > 0) {
    children.push(
      makeTable(
        ['Звичка', 'Серія (дн.)', 'За 7 днів', 'Динаміка', 'Виконання'],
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
    children.push(bodyParagraph('Звички ще не додані.'));
  }

  // ── 4. Фінанси ──
  children.push(heading('4. Фінанси, категорії витрат та резерви (UAH, без внутрішніх переказів)', HeadingLevel.HEADING_1));
  children.push(
    bodyParagraph(
      `Операційні доходи: ₴${income.toLocaleString('uk')} · Операційні витрати: ₴${expenses.toLocaleString('uk')} · Чистий потік: ₴${balance.toLocaleString('uk')} · Резерви: ₴${totalReserves.toLocaleString('uk')}`
    )
  );

  if (foreignTotals.length > 0) {
    children.push(heading('Операції в іноземних валютах (без конвертації)', HeadingLevel.HEADING_2));
    children.push(
      makeTable(
        ['Валюта', 'Доходи', 'Витрати', 'Чистий результат'],
        foreignTotals.map(f => {
          const sym = CURRENCY_META[f.cur].symbol;
          return [
            f.cur,
            `${sym}${f.inc.toLocaleString('uk')}`,
            `${sym}${f.exp.toLocaleString('uk')}`,
            `${sym}${f.net.toLocaleString('uk')}`,
          ];
        })
      )
    );
  }

  if (expenseCategories.length > 0) {
    children.push(
      makeTable(
        ['Категорія витрат', 'Витрачено цього місяця', 'Місячний ліміт', 'Стан'],
        expenseCategories.map(cat => {
          const spentMonth = uahOperating
            .filter(t => t.type === 'expense' && t.category === cat.name && t.date?.startsWith(currentMonth))
            .reduce((s, t) => s + t.amount, 0);
          const status =
            cat.limit > 0
              ? spentMonth > cat.limit
                ? `Перевищено на ₴${(spentMonth - cat.limit).toLocaleString('uk')}`
                : `${Math.round((spentMonth / cat.limit) * 100)}% ліміту`
              : 'Без ліміту';
          return [
            `${cat.emoji} ${cat.name}`,
            `₴${spentMonth.toLocaleString('uk')}`,
            cat.limit > 0 ? `₴${cat.limit.toLocaleString('uk')}` : '—',
            status,
          ];
        })
      )
    );
  }

  if (savingsGoals.length > 0) {
    children.push(heading('Фінансові резерви та цілі накопичення', HeadingLevel.HEADING_2));
    children.push(
      makeTable(
        ['Назва', 'Тип', 'Накопичено', 'Ціль', 'Прогрес'],
        savingsGoals.map(g => {
          const pct = g.target > 0 ? Math.round((g.current / g.target) * 100) : 0;
          return [
            `${g.icon} ${g.title}`,
            g.kind === 'reserve' ? 'Резерв' : g.kind === 'cushion' ? 'Подушка' : 'Скарбничка',
            `₴${g.current.toLocaleString('uk')}`,
            `₴${g.target.toLocaleString('uk')}`,
            `${pct}%`,
          ];
        })
      )
    );
  }

  // ── 5. Стратегія та місії ──
  children.push(heading('5. Стратегічні цілі (місії) та кроки', HeadingLevel.HEADING_1));
  if (userProfile.vision) {
    children.push(bodyParagraph(userProfile.vision, 'Особисте бачення: '));
  }
  if (strategicGoals.length > 0) {
    children.push(
      makeTable(
        ['Стратегічна ціль', 'Дедлайн', 'Кроки виконано', 'Прогрес'],
        strategicGoals.map(g => {
          const doneSteps = g.steps.filter(s => s.done).length;
          const pct = g.steps.length > 0 ? Math.round((doneSteps / g.steps.length) * 100) : 0;
          return [g.title, g.deadline || '—', `${doneSteps} / ${g.steps.length}`, `${pct}%`];
        })
      )
    );
  } else {
    children.push(bodyParagraph('Стратегічні цілі ще не створені.'));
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
