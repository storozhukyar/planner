import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Compass,
  FileDown,
  FileText,
  Layers,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { AiErrorCallout } from '../components/AiErrorCallout';
import {
  formatMoney,
  useAppContext,
} from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import {
  generateSystemAnalyticsAudit,
  type AIAnalyticsAudit,
  type SystemSnapshotInput,
} from '../ai/nexosAi';
import { toDateStr } from '../utils/date';
import { isModuleEnabled } from '../utils/evolution';
import {
  buildGoalFlowMetrics,
  getSavingsGoalScope,
  getTransactionScope,
} from '../utils/fop';
import { computeGoalProgressPct } from '../utils/signals';
import {
  financialChartData,
  habitAnalytics,
  heatmap,
  monthlyStats,
  weeklyStats,
} from '../utils/stats';

export function Analytics() {
  const {
    userProfile,
    evolution,
    activateEvolutionModule,
    markAnalyticsVisited,
    recordWeeklyReview,
    lifeAreas,
    aiPrivacy,
    tasks,
    habits,
    notes,
    dayNotes,
    transactions,
    budgetCategories,
    savingsGoals,
    strategicGoals,
    calendarEvents,
    financeAccounts,
    pomodoroLogs,
    attentionSignals,
  } = useAppContext();
  const { t, language, dateLocale } = useLanguage();
  const navigate = useNavigate();
  const isUk = language === 'uk';
  const todayStr = toDateStr();

  const [chartPeriod, setChartPeriod] = useState<'week' | 'month'>('week');
  const [aiAudit, setAiAudit] = useState<AIAnalyticsAudit | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<unknown>(null);
  const [docxExporting, setDocxExporting] = useState(false);

  const goalsEnabled = isModuleEnabled(evolution, 'goals');
  const habitsEnabled = isModuleEnabled(evolution, 'habits');
  const financeEnabled = isModuleEnabled(evolution, 'finance');
  const advancedEnabled = isModuleEnabled(evolution, 'advanced_analytics');
  const lifeArchEnabled = isModuleEnabled(evolution, 'life_architecture');

  useEffect(() => {
    markAnalyticsVisited();
  }, [markAnalyticsVisited]);

  const weekData = useMemo(
    () => weeklyStats(tasks, new Date(), dateLocale),
    [tasks, dateLocale]
  );
  const monthData = useMemo(() => monthlyStats(tasks, new Date()), [tasks]);
  const chartData = chartPeriod === 'week' ? weekData : monthData;

  const weekTotals = useMemo(() => {
    const planned = weekData.reduce((s, d) => s + d.tasks, 0);
    const done = weekData.reduce((s, d) => s + d.done, 0);
    const focusHours = Math.round(weekData.reduce((s, d) => s + d.deepWork, 0) * 10) / 10;
    const rate = planned > 0 ? Math.round((done / planned) * 100) : 0;
    return { planned, done, focusHours, rate };
  }, [weekData]);

  const habitSummary = useMemo(
    () => habitAnalytics(habits, new Date(), t('common.today')),
    [habits, t]
  );

  const activityHeatmap = useMemo(() => heatmap(tasks, new Date()), [tasks]);

  const personalChartData = useMemo(() => {
    const personalTx = transactions.filter(
      tx => getTransactionScope(tx, financeAccounts) === 'personal'
    );
    const personalSavings = savingsGoals.filter(
      sg => getSavingsGoalScope(sg) === 'personal'
    );
    return financialChartData(personalTx, personalSavings, new Date(), dateLocale);
  }, [transactions, financeAccounts, savingsGoals, dateLocale]);

  const activeNotes = useMemo(() => notes.filter(n => !n.isArchived), [notes]);
  const linkedNotesCount = useMemo(
    () =>
      activeNotes.filter(
        n =>
          n.links.goalIds.length +
            n.links.stepIds.length +
            n.links.taskIds.length +
            n.links.eventIds.length >
          0
      ).length,
    [activeNotes]
  );

  const lifeAreaBalance = useMemo(() => {
    return lifeAreas.map(area => {
      const areaGoals = strategicGoals.filter(
        g => (g.lifeAreaId || 'personal_growth') === area.id
      );
      const areaGoalIds = new Set(areaGoals.map(g => g.id));
      const areaTasks = tasks.filter(tk => tk.goalId && areaGoalIds.has(tk.goalId));
      const areaNotes = activeNotes.filter(n =>
        n.links.goalIds.some(id => areaGoalIds.has(id))
      );
      const avgProgress =
        areaGoals.length > 0
          ? Math.round(
              areaGoals.reduce((s, g) => s + computeGoalProgressPct(g, tasks), 0) /
                areaGoals.length
            )
          : 0;
      return {
        area,
        goalsCount: areaGoals.length,
        tasksCount: areaTasks.length,
        notesCount: areaNotes.length,
        avgProgress,
      };
    });
  }, [lifeAreas, strategicGoals, tasks, activeNotes]);

  const goalFlowMetrics = useMemo(
    () =>
      buildGoalFlowMetrics(
        strategicGoals,
        tasks,
        transactions,
        savingsGoals,
        userProfile.fopConfig
      ).slice(0, 6),
    [strategicGoals, tasks, transactions, savingsGoals, userProfile.fopConfig]
  );

  const buildSnapshot = (): SystemSnapshotInput => ({
    userProfile,
    tasks,
    habits,
    transactions,
    budgetCategories,
    savingsGoals,
    strategicGoals,
    calendarEvents,
    attentionSignals,
    todayStr,
    dayNotes,
    knowledgeNotes: notes,
    pomodoroLogs,
    financeAccounts,
    activeWorkspaceMode: 'personal',
    evolutionStage: evolution.currentStage,
    aiPrivacy,
  });

  const handleRunAiAudit = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const audit = await generateSystemAnalyticsAudit(buildSnapshot());
      setAiAudit(audit);
    } catch (err) {
      setAiError(err);
    } finally {
      setAiLoading(false);
    }
  };

  const handleExportDocx = async () => {
    setDocxExporting(true);
    try {
      const snapshot = buildSnapshot();
      const { generateAnalyticsDocxBlob, triggerBlobDownload } = await import(
        '../utils/docxExport'
      );
      const blob = await generateAnalyticsDocxBlob(snapshot, aiAudit, language);
      triggerBlobDownload(blob, `nexos-analytics-${todayStr}.docx`);
      toast.success(isUk ? 'Звіт .docx збережено' : 'Report .docx exported');
    } catch {
      toast.error(isUk ? 'Не вдалось сформувати .docx' : 'Failed to build .docx');
    } finally {
      setDocxExporting(false);
    }
  };

  const handleWeeklyReview = () => {
    recordWeeklyReview();
    toast.success(
      isUk
        ? 'Тижневий підсумок зафіксовано у вашому прогресі'
        : 'Weekly review recorded'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('nav.analytics')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isUk
              ? 'Об’єктивна картина ритму, навантаження та балансу без оціночного тиску'
              : 'Objective view of execution, capacity, and balance without vanity scores'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleWeeklyReview}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-3.5 py-2 text-xs font-medium"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            <span>{isUk ? 'Підбити підсумок тижня' : 'Record weekly review'}</span>
          </button>

          <button
            type="button"
            disabled={docxExporting}
            onClick={() => void handleExportDocx()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-3.5 py-2 text-xs font-medium disabled:opacity-50"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>{docxExporting ? '...' : 'DOCX'}</span>
          </button>
        </div>
      </div>

      {/* Attention Signals (Factual, Non-Alarmist) */}
      {attentionSignals.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {isUk ? 'Сигнали уваги' : 'Attention signals'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {attentionSignals.map(sig => (
              <button
                key={sig.id}
                type="button"
                onClick={() => navigate(sig.actionPath)}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left hover:border-blue-300 dark:hover:border-blue-800 transition-colors"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertCircle
                    className={`h-4 w-4 shrink-0 mt-0.5 ${
                      sig.severity === 'critical'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {t(`signal.${sig.kind}`)}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                      {sig.kind === 'overdue_deadlines' &&
                        (isUk
                          ? `Кількість: ${sig.metricValue}`
                          : `Count: ${sig.metricValue}`)}
                      {sig.kind === 'calendar_overload' &&
                        (isUk
                          ? `Заплановано ${sig.details.plannedHours} год при нормі ${sig.details.capacityHours} год`
                          : `Planned ${sig.details.plannedHours}h vs ${sig.details.capacityHours}h capacity`)}
                      {sig.kind === 'habit_drop' &&
                        (isUk
                          ? `${sig.details.habitName}: ${sig.details.adherencePct}% за 7 дн.`
                          : `${sig.details.habitName}: ${sig.details.adherencePct}% over 7d`)}
                      {sig.kind === 'budget_exceeded' &&
                        (isUk
                          ? `${sig.details.categoryName}: ${sig.details.pct}% від ліміту`
                          : `${sig.details.categoryName}: ${sig.details.pct}% of limit`)}
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* TIER 1: Basic Execution Review (Levels 1-3) */}
      <section className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isUk ? 'Виконано за тиждень' : 'Done this week'}
            </p>
            <p className="mt-1.5 text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {weekTotals.done} / {weekTotals.planned}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isUk ? 'Ритм виконання' : 'Completion rate'}
            </p>
            <p className="mt-1.5 text-xl font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
              {weekTotals.rate}%
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isUk ? 'Глибокий фокус (тиждень)' : 'Deep focus (week)'}
            </p>
            <p className="mt-1.5 text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {weekTotals.focusHours} {isUk ? 'год' : 'h'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isUk ? 'Нотатки зі зв’язками' : 'Linked knowledge notes'}
            </p>
            <p className="mt-1.5 text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {linkedNotesCount} / {activeNotes.length}
            </p>
          </div>
        </div>

        {/* Execution Chart */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>{isUk ? 'Динаміка задач' : 'Task execution'}</span>
            </h2>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 text-xs">
              {(['week', 'month'] as const).map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setChartPeriod(p)}
                  className={`px-2.5 py-1 rounded-md font-medium ${
                    chartPeriod === p
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {p === 'week' ? (isUk ? 'Тиждень' : 'Week') : (isUk ? 'Місяць' : 'Month')}
                </button>
              ))}
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="tasks" name={isUk ? 'Заплановано' : 'Planned'} fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="done" name={isUk ? 'Виконано' : 'Completed'} fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* TIER 2: Advanced Analytics (Level 4 or Early Activation) */}
      {!advancedEnabled ? (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isUk ? 'Розширена аналітика (Рівень 4)' : 'Advanced analytics (Level 4)'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isUk
                ? 'Тренди гнучких звичок, 35-денна теплова мапа активності та 6-місячна фінансова динаміка.'
                : 'Flexible habit adherence trends, 35-day activity map, and 6-month finance trajectory.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              activateEvolutionModule('advanced_analytics');
              toast.success(isUk ? 'Розширену аналітику активовано' : 'Advanced analytics enabled');
            }}
            className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-xs font-medium shrink-0"
          >
            {isUk ? 'Активувати достроково' : 'Activate early'}
          </button>
        </section>
      ) : (
        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {isUk ? 'Тенденції та регулярність' : 'Trends & consistency'}
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Habit Consistency */}
            {habitsEnabled && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {isUk ? 'Ритм звичок (7 днів)' : 'Habit consistency (7d)'}
                  </p>
                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                    {habitSummary.overallRate7d}% ({habitSummary.deltaPercent >= 0 ? '+' : ''}
                    {habitSummary.deltaPercent}%)
                  </span>
                </div>

                {habitSummary.perHabit.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isUk ? 'Звичок поки немає' : 'No habits tracked yet'}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {habitSummary.perHabit.map(h => (
                      <div key={h.id} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-700 dark:text-slate-200 truncate">
                            {h.icon} {h.name}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                            {h.rate7d}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-600"
                            style={{ width: `${h.rate7d}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 35-day Activity Heatmap */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isUk ? 'Активність за останні 5 тижнів' : '5-week execution cadence'}
              </p>
              <div className="grid grid-cols-7 gap-1.5">
                {activityHeatmap.map(cell => {
                  const tone =
                    cell.value === 0
                      ? 'bg-slate-100 dark:bg-slate-800'
                      : cell.value === 1
                      ? 'bg-blue-200 dark:bg-blue-900/60'
                      : cell.value === 2
                      ? 'bg-blue-400 dark:bg-blue-700'
                      : 'bg-blue-600 dark:bg-blue-500';
                  return (
                    <div
                      key={cell.date}
                      title={`${cell.date}: ${cell.doneCount}`}
                      className={`h-7 rounded-md ${tone} flex items-center justify-center text-[10px] font-medium tabular-nums ${
                        cell.value >= 2 ? 'text-white' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {cell.doneCount > 0 ? cell.doneCount : ''}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 6-month Personal Finance Chart */}
          {financeEnabled && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isUk ? 'Особисті фінанси за 6 місяців (UAH)' : 'Personal finance 6-month trend (UAH)'}
              </p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={personalChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Area type="monotone" dataKey="income" name={isUk ? 'Дохід' : 'Income'} stroke="#059669" fill="#10b98122" />
                    <Area type="monotone" dataKey="expenses" name={isUk ? 'Витрати' : 'Expenses'} stroke="#2563eb" fill="#2563eb22" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TIER 3: Life Architecture & Cross-Area AI Audit (Level 5 or Early Activation) */}
      {!lifeArchEnabled ? (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isUk ? 'Архітектура життя та системний ШІ-аудит (Рівень 5)' : 'Life Architecture & Cross-Area AI (Level 5)'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isUk
                ? 'Баланс сфер життя, ресурсна вартість цілей та глибокий ШІ-аудит із цитуванням ваших нотаток.'
                : 'Life area balance, goal resource flow, and deep AI review citing your knowledge base.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              activateEvolutionModule('life_architecture');
              toast.success(isUk ? 'Архітектуру життя активовано' : 'Life architecture enabled');
            }}
            className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-xs font-medium shrink-0"
          >
            {isUk ? 'Активувати достроково' : 'Activate early'}
          </button>
        </section>
      ) : (
        <section className="space-y-5">
          {/* Life Areas Balance */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isUk ? 'Баланс сфер життя' : 'Life areas balance'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {lifeAreaBalance.map(({ area, goalsCount, tasksCount, notesCount, avgProgress }) => (
                <div
                  key={area.id}
                  className="rounded-xl border border-slate-100 dark:border-slate-800 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {area.name}
                    </p>
                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                      {avgProgress}%
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {goalsCount} {isUk ? 'ціл.' : 'goals'} · {tasksCount} {isUk ? 'зад.' : 'tasks'} · {notesCount} {isUk ? 'нот.' : 'notes'}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Goal Resource Flow */}
          {goalsEnabled && goalFlowMetrics.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Compass className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>{isUk ? 'Час і ресурси на цілі' : 'Time & resource flow per goal'}</span>
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {goalFlowMetrics.map(item => (
                  <div key={item.goal.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{item.goal.title}</span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {item.progressPct}% · {item.focusHours} {isUk ? 'год фокусу' : 'h focus'}
                      {financeEnabled && item.netMoneyUah !== 0
                        ? ` · ${formatMoney(item.netMoneyUah, 'UAH', language)}`
                        : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Cross-Area AI Audit */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <span>{isUk ? 'Системний ШІ-огляд NEXOS' : 'NEXOS Cross-Area AI Review'}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isUk
                    ? 'Аналізує лише дозволені вами в Приватності розділи та формує спокійні міжроздільні висновки.'
                    : 'Reads only categories enabled in AI Privacy and produces cross-area insights.'}
                </p>
              </div>

              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void handleRunAiAudit()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 text-xs font-medium"
              >
                {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span>{aiLoading ? (isUk ? 'Аналізуємо...' : 'Analyzing...') : (isUk ? 'Сформувати огляд' : 'Run review')}</span>
              </button>
            </div>

            <AiErrorCallout
              error={aiError as string | Error | null}
              onRetry={() => void handleRunAiAudit()}
            />

            {aiAudit && (
              <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {aiAudit.executiveSummary}
                </p>

                {aiAudit.crossAreaInsights && aiAudit.crossAreaInsights.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {isUk ? 'Міжроздільні спостереження' : 'Cross-area insights'}
                    </p>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {aiAudit.crossAreaInsights.map((ins, idx) => (
                        <li key={idx}>• {ins}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {aiAudit.citedNotes && aiAudit.citedNotes.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {isUk ? 'Використані нотатки' : 'Referenced notes'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {aiAudit.citedNotes.map((cn, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            if (cn.id) navigate(`/notes?note=${cn.id}`);
                            else navigate('/notes');
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>{cn.title}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {aiAudit.actionPlan7Days.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {isUk ? 'План на 7 днів' : '7-day action plan'}
                    </p>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {aiAudit.actionPlan7Days.map((step, idx) => (
                        <li key={idx}>{idx + 1}. {step}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
