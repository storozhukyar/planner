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
  CheckSquare,
  Clock,
  Compass,
  FileDown,
  FileText,
  Layers,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { AiErrorCallout } from '../components/AiErrorCallout';
import { PageHero } from '../components/PageHero';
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
  getAccountScope,
  getBudgetCategoryScope,
  getSavingsGoalScope,
  getTransactionScope,
  matchesGoalScope,
} from '../utils/fop';
import { computeGoalProgressPct } from '../utils/signals';
import {
  financialChartData,
  habitAnalytics,
  heatmap,
  monthlyStats,
  weeklyStats,
} from '../utils/stats';
import { getEffectiveThemeTokens } from '../themes/colorPalettes';

const AREA_DOT_MAP: Record<string, string> = {
  blue: 'bg-sky-500',
  indigo: 'bg-indigo-500',
  teal: 'bg-teal-500',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  slate: 'bg-slate-500',
  rose: 'bg-rose-500',
  stone: 'bg-stone-500',
};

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
    uiPreferences,
    isDarkMode,
  } = useAppContext();
  const { t, language, dateLocale } = useLanguage();
  const navigate = useNavigate();
  const isUk = language === 'uk';
  const todayStr = toDateStr();
  const themeTokens = useMemo(
    () =>
      getEffectiveThemeTokens(uiPreferences.designTheme, isDarkMode, {
        primaryHex: uiPreferences.customPrimaryHex,
        chartAccentHex: uiPreferences.customChartHex,
      }),
    [uiPreferences.designTheme, uiPreferences.customPrimaryHex, uiPreferences.customChartHex, isDarkMode]
  );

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
    if (advancedEnabled) {
      markAnalyticsVisited();
    }
  }, [advancedEnabled, markAnalyticsVisited]);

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

  const personalAccounts = useMemo(
    () => financeAccounts.filter(a => getAccountScope(a) === 'personal'),
    [financeAccounts]
  );

  const personalTransactions = useMemo(
    () => transactions.filter(tx => getTransactionScope(tx, financeAccounts) === 'personal'),
    [transactions, financeAccounts]
  );

  const personalSavingsGoals = useMemo(
    () => savingsGoals.filter(sg => getSavingsGoalScope(sg) === 'personal'),
    [savingsGoals]
  );

  const personalStrategicGoals = useMemo(
    () => strategicGoals.filter(g => matchesGoalScope(g, 'personal')),
    [strategicGoals]
  );

  const personalBudgetCategories = useMemo(
    () => budgetCategories.filter(c => getBudgetCategoryScope(c) !== 'fop'),
    [budgetCategories]
  );

  const personalChartData = useMemo(
    () =>
      financialChartData(
        personalTransactions,
        personalSavingsGoals,
        new Date(),
        dateLocale,
        userProfile.fopConfig?.fxRates
      ),
    [personalTransactions, personalSavingsGoals, dateLocale, userProfile.fopConfig?.fxRates]
  );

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
      const areaGoals = personalStrategicGoals.filter(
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
  }, [lifeAreas, personalStrategicGoals, tasks, activeNotes]);

  const goalFlowMetrics = useMemo(
    () =>
      buildGoalFlowMetrics(
        personalStrategicGoals,
        tasks,
        personalTransactions,
        personalSavingsGoals,
        userProfile.fopConfig
      ).slice(0, 6),
    [personalStrategicGoals, tasks, personalTransactions, personalSavingsGoals, userProfile.fopConfig]
  );

  const buildSnapshot = (): SystemSnapshotInput => ({
    userProfile,
    tasks,
    habits,
    transactions: personalTransactions,
    budgetCategories: personalBudgetCategories,
    savingsGoals: personalSavingsGoals,
    strategicGoals: personalStrategicGoals,
    calendarEvents,
    attentionSignals,
    todayStr,
    dayNotes,
    knowledgeNotes: notes,
    pomodoroLogs,
    financeAccounts: personalAccounts,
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
    <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-[1440px] mx-auto">
      {/* Header */}
      <PageHero
        icon={<BarChart3 className="h-4.5 w-4.5" />}
        iconClassName="bg-teal-500/12 text-teal-600 dark:text-teal-400"
        title={t('nav.analytics')}
        subtitle={
          isUk
            ? 'Об’єктивна картина ритму, навантаження та балансу без оціночного тиску'
            : 'Objective view of execution, capacity, and balance without vanity scores'
        }
        actions={
          <>
            <button
              type="button"
              onClick={handleWeeklyReview}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover transition-colors whitespace-nowrap"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isUk ? 'Підбити підсумок тижня' : 'Record weekly review'}</span>
            </button>

            <button
              type="button"
              disabled={docxExporting}
              onClick={() => void handleExportDocx()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-muted/70 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              <span>{docxExporting ? '...' : 'DOCX'}</span>
            </button>
          </>
        }
      />

      {/* Attention Signals (Factual, Non-Alarmist) */}
      {attentionSignals.length > 0 && (
        <section className="rounded-2xl border border-border bg-card divide-y divide-border/80 shadow-xs overflow-hidden">
          {attentionSignals.map(sig => (
            <div
              key={sig.id}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-muted/30 transition-colors"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle
                  size={16}
                  className={`shrink-0 mt-0.5 ${
                    sig.severity === 'critical'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                />
                <div className="min-w-0 text-xs">
                  <span className="font-semibold text-foreground">
                    {t(`signal.${sig.kind}`)}
                  </span>
                  <span className="mx-1.5 text-muted-foreground">·</span>
                  <span className="text-muted-foreground font-mono tabular-nums">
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
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate(sig.actionPath)}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary-ink hover:underline whitespace-nowrap"
              >
                <span>{isUk ? 'Переглянути' : 'Review'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </section>
      )}

      {/* TIER 1: Basic Execution Review (Levels 1-3) */}
      <section className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between gap-3 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <CheckSquare size={18} />
              </div>
              <span className="text-xs font-medium text-muted-foreground truncate">
                {isUk ? 'Виконано за тиждень' : 'Done this week'}
              </span>
            </div>
            <div>
              <p className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-foreground leading-none">
                {weekTotals.done} / {weekTotals.planned}
              </p>
              <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium truncate">
                {isUk ? 'задач завершено' : 'tasks completed'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between gap-3 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
                <BarChart3 size={18} />
              </div>
              <span className="text-xs font-medium text-muted-foreground truncate">
                {isUk ? 'Ритм виконання' : 'Completion rate'}
              </span>
            </div>
            <div className="space-y-2">
              <p className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400 leading-none">
                {weekTotals.rate}%
              </p>
              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-sky-500 transition-all"
                  style={{ width: `${Math.max(weekTotals.rate > 0 ? 6 : 0, weekTotals.rate)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between gap-3 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
                <Clock size={18} />
              </div>
              <span className="text-xs font-medium text-muted-foreground truncate">
                {isUk ? 'Глибокий фокус (тиждень)' : 'Deep focus (week)'}
              </span>
            </div>
            <div>
              <p className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-foreground leading-none">
                {weekTotals.focusHours} {isUk ? 'год' : 'h'}
              </p>
              <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400 font-medium truncate">
                {isUk ? 'концентрованої роботи' : 'deep work hours'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between gap-3 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-400">
                <FileText size={18} />
              </div>
              <span className="text-xs font-medium text-muted-foreground truncate">
                {isUk ? 'Нотатки зі зв’язками' : 'Linked knowledge notes'}
              </span>
            </div>
            <div>
              <p className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-foreground leading-none">
                {linkedNotesCount} / {activeNotes.length}
              </p>
              <p className="mt-1 text-[11px] text-violet-600 dark:text-violet-400 font-medium truncate">
                {isUk ? 'прив’язані до системи' : 'connected notes'}
              </p>
            </div>
          </div>
        </div>

        {/* Execution Chart */}
        <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-border">
            <h2 className="text-sm sm:text-base font-semibold text-foreground flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <span>{isUk ? 'Динаміка задач' : 'Task execution'}</span>
            </h2>
            <div className="inline-flex rounded-xl border border-border bg-muted/50 p-0.5 text-xs">
              {(['week', 'month'] as const).map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setChartPeriod(p)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                    chartPeriod === p
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {p === 'week' ? (isUk ? 'Тиждень' : 'Week') : (isUk ? 'Місяць' : 'Month')}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={themeTokens.chartGrid} vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: themeTokens.mutedForeground }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: themeTokens.mutedForeground }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip />
                  <Bar
                    dataKey="tasks"
                    name={isUk ? 'Заплановано' : 'Planned'}
                    fill={isDarkMode ? '#818CF8' : '#6366F1'}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="done"
                    name={isUk ? 'Виконано' : 'Completed'}
                    fill={isDarkMode ? '#34D399' : '#10B981'}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* TIER 2: Advanced Analytics (Level 4 or Early Activation) */}
      {!advancedEnabled ? (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm sm:text-base font-semibold text-foreground">
              {isUk ? 'Розширена аналітика' : 'Advanced analytics'}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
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
            className="rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2 text-xs font-semibold shrink-0"
          >
            {isUk ? 'Активувати розділ' : 'Enable section'}
          </button>
        </section>
      ) : (
        <section className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Habit Consistency */}
            {habitsEnabled && (
              <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                  <p className="text-sm sm:text-base font-semibold text-foreground">
                    {isUk ? 'Ритм звичок (7 днів)' : 'Habit consistency (7d)'}
                  </p>
                  <span
                    className={`text-xs font-semibold font-mono tabular-nums ${
                      habitSummary.deltaPercent >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {habitSummary.overallRate7d}% ({habitSummary.deltaPercent >= 0 ? '+' : ''}
                    {habitSummary.deltaPercent}%)
                  </span>
                </div>

                <div className="p-4 sm:p-5">
                  {habitSummary.perHabit.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      {isUk ? 'Звичок поки немає' : 'No habits tracked yet'}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {habitSummary.perHabit.map(h => (
                        <div key={h.id} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-foreground truncate">
                              {h.icon} {h.name}
                            </span>
                            <span className="text-muted-foreground font-mono tabular-nums">
                              {h.rate7d}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                h.rate7d >= 75
                                  ? 'bg-emerald-500'
                                  : h.rate7d >= 40
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                              }`}
                              style={{ width: `${h.rate7d}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 35-day Activity Heatmap */}
            <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-border">
                <p className="text-sm sm:text-base font-semibold text-foreground">
                  {isUk ? 'Активність за останні 5 тижнів' : '5-week execution cadence'}
                </p>
              </div>
              <div className="p-4 sm:p-5">
                <div className="grid grid-cols-7 gap-1.5">
                  {activityHeatmap.map(cell => {
                    const tone =
                      cell.value === 0
                        ? 'bg-muted text-muted-foreground'
                        : cell.value === 1
                        ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                        : cell.value === 2
                        ? 'bg-emerald-500/60 text-white'
                        : 'bg-emerald-600 text-white';
                    return (
                      <div
                        key={cell.date}
                        title={`${cell.date}: ${cell.doneCount}`}
                        className={`h-7 rounded-md ${tone} flex items-center justify-center text-[10px] font-medium font-mono tabular-nums`}
                      >
                        {cell.doneCount > 0 ? cell.doneCount : ''}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* 6-month Personal Finance Chart */}
          {financeEnabled && (
            <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm sm:text-base font-semibold text-foreground">
                  {isUk ? 'Особисті фінанси за 6 місяців (UAH)' : 'Personal finance 6-month trend (UAH)'}
                </p>
                <div className="flex items-center gap-3 text-[11px] font-medium">
                  <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    {isUk ? 'Доходи' : 'Income'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    {isUk ? 'Витрати' : 'Expenses'}
                  </span>
                </div>
              </div>
              <div className="p-4 sm:p-5">
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={personalChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={themeTokens.chartGrid} vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: themeTokens.mutedForeground }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: themeTokens.mutedForeground }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="income"
                        name={isUk ? 'Дохід' : 'Income'}
                        stroke={isDarkMode ? '#34D399' : '#10B981'}
                        fill={isDarkMode ? 'rgba(52, 211, 153, 0.22)' : 'rgba(16, 185, 129, 0.20)'}
                      />
                      <Area
                        type="monotone"
                        dataKey="expenses"
                        name={isUk ? 'Витрати' : 'Expenses'}
                        stroke={isDarkMode ? '#FB7185' : '#E11D48'}
                        fill={isDarkMode ? 'rgba(251, 113, 133, 0.22)' : 'rgba(225, 29, 72, 0.18)'}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TIER 3: Life Architecture & Cross-Area AI Audit (Level 5 or Early Activation) */}
      {!lifeArchEnabled ? (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm sm:text-base font-semibold text-foreground">
              {isUk ? 'Архітектура життя та системний ШІ-аудит' : 'Life Architecture & Cross-Area AI'}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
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
            className="rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2 text-xs font-semibold shrink-0"
          >
            {isUk ? 'Активувати розділ' : 'Enable section'}
          </button>
        </section>
      ) : (
        <section className="space-y-5">
          {/* Life Areas Balance */}
          <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
              <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-sm sm:text-base font-semibold text-foreground">
                {isUk ? 'Баланс сфер життя' : 'Life areas balance'}
              </h2>
            </div>

            <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {lifeAreaBalance.map(({ area, goalsCount, tasksCount, notesCount, avgProgress }) => (
                <div
                  key={area.id}
                  className="rounded-2xl border border-border bg-muted/20 p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground truncate">
                      <span className={`h-2 w-2 rounded-full shrink-0 ${AREA_DOT_MAP[area.color] || 'bg-sky-500'}`} />
                      <span className="truncate">{area.name}</span>
                    </p>
                    <span
                      className={`text-xs font-semibold font-mono tabular-nums ${
                        avgProgress >= 70
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {avgProgress}%
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground font-mono tabular-nums">
                    {goalsCount} {isUk ? 'ціл.' : 'goals'} · {tasksCount} {isUk ? 'зад.' : 'tasks'} · {notesCount} {isUk ? 'нот.' : 'notes'}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Goal Resource Flow */}
          {goalsEnabled && goalFlowMetrics.length > 0 && (
            <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-border">
                <h2 className="text-sm sm:text-base font-semibold text-foreground flex items-center gap-2">
                  <Compass className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                  <span>{isUk ? 'Час і ресурси на цілі' : 'Time & resource flow per goal'}</span>
                </h2>
              </div>
              <div className="divide-y divide-border/80 text-xs">
                {goalFlowMetrics.map(item => (
                  <div key={item.goal.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-muted/30 transition-colors">
                    <span className="font-medium text-foreground">{item.goal.title}</span>
                    <span className="text-muted-foreground font-mono tabular-nums">
                      {item.progressPct}% · {item.focusHours} {isUk ? 'год фокусу' : 'h focus'}
                      {financeEnabled && item.netMoneyUah !== 0 ? (
                        <span
                          className={
                            item.netMoneyUah >= 0
                              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                              : 'text-rose-600 dark:text-rose-400 font-semibold'
                          }
                        >
                          {' · '}
                          {item.netMoneyUah > 0 ? '+' : ''}
                          {formatMoney(item.netMoneyUah, 'UAH', language)}
                        </span>
                      ) : null}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Cross-Area AI Audit */}
          <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-border">
              <div>
                <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                  <span>{isUk ? 'Системний ШІ-огляд NEXOS' : 'NEXOS Cross-Area AI Review'}</span>
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {isUk
                    ? 'Аналізує лише дозволені вами в Приватності розділи та формує спокійні міжроздільні висновки.'
                    : 'Reads only categories enabled in AI Privacy and produces cross-area insights.'}
                </p>
              </div>

              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void handleRunAiAudit()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 text-primary-foreground px-4 py-2 text-xs font-medium"
              >
                {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span>{aiLoading ? (isUk ? 'Аналізуємо...' : 'Analyzing...') : (isUk ? 'Сформувати огляд' : 'Run review')}</span>
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
            <AiErrorCallout
              error={aiError as string | Error | null}
              onRetry={() => void handleRunAiAudit()}
            />

            {aiAudit && (
              <div className="space-y-4">
                <p className="text-sm text-foreground leading-relaxed">
                  {aiAudit.executiveSummary}
                </p>

                {aiAudit.crossAreaInsights && aiAudit.crossAreaInsights.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {isUk ? 'Міжроздільні спостереження' : 'Cross-area insights'}
                    </p>
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {aiAudit.crossAreaInsights.map((ins, idx) => (
                        <li key={idx}>• {ins}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {aiAudit.citedNotes && aiAudit.citedNotes.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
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
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary-ink hover:underline"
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
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {isUk ? 'План на 7 днів' : '7-day action plan'}
                    </p>
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {aiAudit.actionPlan7Days.map((step, idx) => (
                        <li key={idx}>{idx + 1}. {step}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
