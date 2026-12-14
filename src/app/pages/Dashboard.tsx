import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { format } from 'date-fns';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Circle,
  Coffee,
  Inbox,
  Link2,
  Mic,
  MicOff,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '../components/Modal';
import { EvolutionHint } from '../components/EvolutionHint';
import {
  eventMatchesDate,
  formatMoney,
  isEventCompletedOnDate,
  isInternalTransfer,
  useAppContext,
  type Task,
} from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { translateBuiltInCategory } from '../i18n/helpers';
import { toDateStr } from '../utils/date';
import {
  isHabitScheduledForDate,
  isHabitRestDay,
} from '../utils/domainHelpers';
import { isModuleEnabled } from '../utils/evolution';
import { getNotesForTask } from '../utils/notes';
import {
  computeDayWorkload,
  computeGoalProgressPct,
  getInboxTasks,
  getOverdueTasks,
  getPlannedTasksForDate,
} from '../utils/signals';
import { computeTotalCashUah, getTransactionScope, toUahAmount } from '../utils/fop';
import { useVoiceDictation } from '../utils/speechDictation';
import { weeklyStats } from '../utils/stats';
import { getEffectiveThemeTokens, getThemePreset } from '../themes/colorPalettes';

export function Dashboard() {
  const {
    userProfile,
    evolution,
    dashboardPrefs,
    uiPreferences,
    isDarkMode,
    tasks,
    toggleTask,
    addTask,
    updateTask,
    removeTask,
    habits,
    toggleHabit,
    toggleHabitRestDay,
    notes,
    addNote,
    updateNote,
    calendarEvents,
    toggleCalendarEvent,
    strategicGoals,
    transactions,
    financeAccounts,
    attentionSignals,
    openAiAssistant,
  } = useAppContext();
  const { t, dateLocale, language } = useLanguage();
  const navigate = useNavigate();
  const isUk = language === 'uk';

  const todayStr = toDateStr();
  const todayFormatted = format(new Date(), 'EEEE, d MMMM', { locale: dateLocale });

  const activePreset = useMemo(
    () => getThemePreset(uiPreferences.designTheme),
    [uiPreferences.designTheme]
  );
  const themeTokens = useMemo(
    () =>
      getEffectiveThemeTokens(uiPreferences.designTheme, isDarkMode, {
        primaryHex: uiPreferences.customPrimaryHex,
        chartAccentHex: uiPreferences.customChartHex,
      }),
    [uiPreferences.designTheme, uiPreferences.customPrimaryHex, uiPreferences.customChartHex, isDarkMode]
  );

  // Quick inline states
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickTaskTarget, setQuickTaskTarget] = useState<'today' | 'inbox'>('today');
  const [quickNoteTitle, setQuickNoteTitle] = useState('');
  const [quickNoteBody, setQuickNoteBody] = useState('');
  const [quickNoteLinkTarget, setQuickNoteLinkTarget] = useState('');
  const [insightsTab, setInsightsTab] = useState<'weekly' | 'structure' | 'expenses'>('weekly');

  // Task detail modal state
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskDraft, setTaskDraft] = useState<{
    title: string;
    desc: string;
    date: string;
    time: string;
    duration: number;
    priority: 'High' | 'Medium' | 'Low';
    goalId?: number;
  } | null>(null);
  const [taskLinkNoteId, setTaskLinkNoteId] = useState('');
  const [newTaskNoteTitle, setNewTaskNoteTitle] = useState('');

  const todayTasks = useMemo(() => getPlannedTasksForDate(tasks, todayStr), [tasks, todayStr]);
  const inboxTasks = useMemo(() => getInboxTasks(tasks), [tasks]);
  const overdueTasks = useMemo(() => getOverdueTasks(tasks, todayStr), [tasks, todayStr]);

  const completedTodayCount = todayTasks.filter(item => item.completed).length;
  const taskCompletionPct = todayTasks.length
    ? Math.round((completedTodayCount / todayTasks.length) * 100)
    : 0;

  const workload = useMemo(
    () => computeDayWorkload(tasks, calendarEvents, todayStr, userProfile.weeklyWorkHours),
    [tasks, calendarEvents, todayStr, userProfile.weeklyWorkHours]
  );

  const todayEvents = useMemo(
    () =>
      calendarEvents
        .filter(ev => eventMatchesDate(ev, todayStr))
        .sort(
          (a, b) =>
            (a.isHoliday ? -1 : 0) - (b.isHoliday ? -1 : 0) ||
            (a.time || '').localeCompare(b.time || '')
        ),
    [calendarEvents, todayStr]
  );

  const recentNotes = useMemo(
    () =>
      notes
        .filter(n => !n.isArchived)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 3),
    [notes]
  );

  const goalsEnabled = isModuleEnabled(evolution, 'goals');
  const habitsEnabled = isModuleEnabled(evolution, 'habits');
  const financeEnabled = isModuleEnabled(evolution, 'finance');
  const notesEnabled = isModuleEnabled(evolution, 'notes');

  const weeklyFocusGoals = useMemo(() => {
    const active = strategicGoals.filter(g => g.status !== 'completed');
    const marked = active.filter(g => g.isWeeklyActive);
    return (marked.length > 0 ? marked : active).slice(0, 3);
  }, [strategicGoals]);

  const todayHabits = useMemo(
    () => habits.filter(h => isHabitScheduledForDate(h, todayStr) || isHabitRestDay(h, todayStr)),
    [habits, todayStr]
  );
  const completedHabitsToday = todayHabits.filter(h => h.completedToday).length;

  const financeSummary = useMemo(() => {
    const monthPrefix = todayStr.slice(0, 7);
    const fxRates = userProfile.fopConfig?.fxRates;
    const personalMonth = transactions.filter(
      tx =>
        !isInternalTransfer(tx) &&
        getTransactionScope(tx, financeAccounts) === 'personal' &&
        (tx.date || '').startsWith(monthPrefix)
    );
    const monthIncome = Math.round(
      personalMonth
        .filter(tx => tx.type === 'income')
        .reduce((s, tx) => s + toUahAmount(tx.amount, tx.currency, fxRates), 0)
    );
    const monthExpense = Math.round(
      personalMonth
        .filter(tx => tx.type === 'expense')
        .reduce((s, tx) => s + toUahAmount(tx.amount, tx.currency, fxRates), 0)
    );
    const personalCash = computeTotalCashUah(transactions, financeAccounts, fxRates, 'personal');

    const catMap = new Map<string, number>();
    personalMonth
      .filter(tx => tx.type === 'expense')
      .forEach(tx => {
        const label = translateBuiltInCategory(tx.category || 'Інше', t);
        catMap.set(label, (catMap.get(label) || 0) + toUahAmount(tx.amount, tx.currency, fxRates));
      });
    const sortedCats = Array.from(catMap.entries())
      .map(([name, value]) => ({ name, value: Math.round(value) }))
      .sort((a, b) => b.value - a.value);
    const topCats = sortedCats.slice(0, 4);
    const otherTotal = sortedCats.slice(4).reduce((s, item) => s + item.value, 0);
    if (otherTotal > 0) {
      topCats.push({ name: isUk ? 'Інше' : 'Other', value: otherTotal });
    }

    return { monthIncome, monthExpense, personalCash, expenseSlices: topCats };
  }, [transactions, financeAccounts, todayStr, userProfile.fopConfig?.fxRates, t, isUk]);

  const weekData = useMemo(
    () => weeklyStats(tasks, new Date(), dateLocale),
    [tasks, dateLocale]
  );

  const weeklyTotals = useMemo(() => {
    const total = weekData.reduce((s, d) => s + d.tasks, 0);
    const done = weekData.reduce((s, d) => s + d.done, 0);
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
  }, [weekData]);

  const chartSeriesColors = useMemo(() => {
    const base = [
      themeTokens.chartPrimary,
      themeTokens.chartSecondary,
      themeTokens.chartTertiary,
      ...activePreset.swatches.map(s => s.hex),
    ];
    return Array.from(new Set(base.map(c => c.toUpperCase()))).slice(0, 5);
  }, [themeTokens.chartPrimary, themeTokens.chartSecondary, themeTokens.chartTertiary, activePreset.swatches]);

  const taskStructureRows = useMemo(() => {
    const doneCount = todayTasks.filter(tk => tk.completed).length;
    const highActive = todayTasks.filter(tk => !tk.completed && tk.priority === 'High').length;
    const activeRest = todayTasks.filter(tk => !tk.completed && tk.priority !== 'High').length;
    const inboxCount = inboxTasks.length;

    const raw = [
      { name: isUk ? 'Виконано сьогодні' : 'Done today', value: doneCount },
      { name: isUk ? 'Високий пріоритет' : 'High priority', value: highActive },
      { name: isUk ? 'Заплановано на день' : 'Scheduled today', value: activeRest },
      { name: isUk ? 'У Вхідних (Inbox)' : 'In Inbox', value: inboxCount },
    ];
    const total = raw.reduce((s, item) => s + item.value, 0) || 1;
    return raw.map((item, idx) => ({
      ...item,
      pct: item.value === 0 ? 0 : Math.round((item.value / total) * 100),
      color: chartSeriesColors[idx % chartSeriesColors.length],
    }));
  }, [todayTasks, inboxTasks.length, isUk, chartSeriesColors]);

  const expenseBreakdownRows = useMemo(() => {
    const total = financeSummary.expenseSlices.reduce((s, item) => s + item.value, 0) || 1;
    return financeSummary.expenseSlices.map((item, idx) => ({
      ...item,
      pct: Math.round((item.value / total) * 100),
      color: chartSeriesColors[idx % chartSeriesColors.length],
    }));
  }, [financeSummary.expenseSlices, chartSeriesColors]);

  const momentumStats = useMemo(() => {
    const nonHolidayEvents = todayEvents.filter(ev => !ev.isHoliday);
    const doneEvents = nonHolidayEvents.filter(ev => isEventCompletedOnDate(ev, todayStr)).length;
    const totalItems =
      todayTasks.length +
      nonHolidayEvents.length +
      (habitsEnabled ? todayHabits.length : 0);
    const doneItems =
      completedTodayCount +
      doneEvents +
      (habitsEnabled ? completedHabitsToday : 0);
    const pct = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;
    return { totalItems, doneItems, pct };
  }, [todayEvents, todayStr, todayTasks.length, habitsEnabled, todayHabits.length, completedTodayCount, completedHabitsToday]);

  const quickNoteDictation = useVoiceDictation({
    language,
    onFinalChunk: chunk => {
      setQuickNoteBody(prev => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk));
    },
    onError: code => {
      if (code === 'unsupported') {
        toast.error(isUk ? 'Диктування не підтримується у цьому браузері' : 'Speech recognition unsupported');
      } else if (code === 'not-allowed' || code === 'service-not-allowed') {
        toast.error(isUk ? 'Доступ до мікрофона заборонено' : 'Microphone permission denied');
      }
    },
  });

  const handleQuickAddTask = () => {
    if (!quickTaskTitle.trim()) return;
    addTask({
      title: quickTaskTitle.trim(),
      completed: false,
      progress: 0,
      desc: '',
      priority: 'Medium',
      duration: 30,
      date: quickTaskTarget === 'today' ? todayStr : '',
      deadline: quickTaskTarget === 'today' ? todayStr : undefined,
    });
    setQuickTaskTitle('');
    toast.success(
      quickTaskTarget === 'today'
        ? isUk
          ? 'Задачу додано на сьогодні'
          : 'Added to Today'
        : isUk
          ? 'Збережено у Вхідні (Inbox)'
          : 'Saved to Inbox'
    );
  };

  const handleQuickAddNote = () => {
    if (!quickNoteTitle.trim() && !quickNoteBody.trim()) return;
    const [kind, rawId] = quickNoteLinkTarget.split(':');
    const numericId = Number(rawId);
    addNote({
      title: quickNoteTitle.trim() || (isUk ? 'Швидкий запис' : 'Quick note'),
      content: quickNoteBody.trim(),
      category: 'quick',
      tags: [],
      links: {
        goalIds: kind === 'goal' && numericId ? [numericId] : [],
        stepIds: [],
        taskIds: kind === 'task' && numericId ? [numericId] : [],
        eventIds: kind === 'event' && numericId ? [numericId] : [],
      },
    });
    quickNoteDictation.stop();
    setQuickNoteTitle('');
    setQuickNoteBody('');
    setQuickNoteLinkTarget('');
    toast.success(isUk ? 'Нотатку збережено' : 'Note saved');
  };

  const openTaskDetail = (task: Task) => {
    setSelectedTask(task);
    setTaskLinkNoteId('');
    setNewTaskNoteTitle('');
    setTaskDraft({
      title: task.title,
      desc: task.desc || '',
      date: task.date || '',
      time: task.time || '',
      duration: task.duration || 30,
      priority: task.priority || 'Medium',
      goalId: task.goalId,
    });
  };

  const handleSaveTaskDraft = () => {
    if (!selectedTask || !taskDraft || !taskDraft.title.trim()) return;
    updateTask({
      ...selectedTask,
      title: taskDraft.title.trim(),
      desc: taskDraft.desc.trim(),
      date: taskDraft.date || '',
      deadline: taskDraft.date || undefined,
      time: taskDraft.time || undefined,
      duration: taskDraft.duration || 30,
      priority: taskDraft.priority,
      goalId: taskDraft.goalId,
    });
    setSelectedTask(null);
    setTaskDraft(null);
  };

  const workloadLabel =
    workload.status === 'overloaded'
      ? isUk
        ? 'Високе навантаження'
        : 'Overloaded'
      : workload.status === 'balanced'
        ? isUk
          ? 'Збалансований день'
          : 'Balanced day'
        : isUk
          ? 'Спокійний темп'
          : 'Light schedule';

  const plannedHours = Math.round((workload.totalMinutes / 60) * 10) / 10;
  const capacityHours = Math.round((workload.capacityMinutes / 60) * 10) / 10;
  const effectiveInsightsTab =
    insightsTab === 'expenses' && !(financeEnabled && expenseBreakdownRows.length > 0)
      ? 'weekly'
      : insightsTab;

  const hasAgendaOrGoals =
    dashboardPrefs.showSchedule ||
    (habitsEnabled && dashboardPrefs.showHabits && todayHabits.length > 0) ||
    (habitsEnabled && dashboardPrefs.showHabits) ||
    (goalsEnabled && dashboardPrefs.showActiveGoals);

  const hasNotesOrFinance =
    (notesEnabled && dashboardPrefs.showQuickNotes) ||
    (financeEnabled && dashboardPrefs.showFinanceSummary);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Editorial Workspace Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground capitalize">
            {todayFormatted}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {t('dashboard.greeting')}, {userProfile.firstName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openAiAssistant({ tab: 'co-plan', focus: 'general' })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors whitespace-nowrap"
          >
            <Sparkles size={13} className="text-primary-ink" />
            <span>{isUk ? 'Спланувати з ШІ' : 'Co-plan with AI'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/planner?tab=inbox')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors whitespace-nowrap"
          >
            <Inbox size={13} className="text-primary-ink" />
            <span>{t('inbox.title')}</span>
            <span className="font-mono tabular-nums text-muted-foreground">
              · {inboxTasks.length}
            </span>
          </button>

          {overdueTasks.length > 0 && (
            <button
              type="button"
              onClick={() => navigate('/planner')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive hover:bg-destructive/15 transition-colors whitespace-nowrap"
            >
              <AlertCircle size={13} />
              <span>
                {isUk ? 'Прострочено' : 'Overdue'} ·{' '}
                <span className="font-mono tabular-nums">{overdueTasks.length}</span>
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Dismissible Hint */}
      <EvolutionHint
        hintId="hint_today_inbox"
        title={isUk ? '«Сьогодні» — лише для обраних справ на день' : '“Today” holds only today’s commitments'}
        description={
          isUk
            ? 'Усе, що з’являється спонтанно і не має точної дати, зберігайте у Вхідних (Inbox), щоб не перевантажувати свій день.'
            : 'Keep spontaneous ideas and undated items in Inbox so your Today view stays calm and realistic.'
        }
        actionLabel={isUk ? 'Відкрити Вхідні' : 'Open Inbox'}
        actionPath="/planner?tab=inbox"
      />

      {/* Attention Signals */}
      {dashboardPrefs.showSignals && attentionSignals.length > 0 && (
        <section className="rounded-xl border border-border bg-card divide-y divide-border">
          {attentionSignals.map(sig => (
            <div
              key={sig.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle
                  size={15}
                  className={`shrink-0 mt-0.5 ${
                    sig.severity === 'critical'
                      ? 'text-destructive'
                      : sig.severity === 'warning'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-primary-ink'
                  }`}
                />
                <div className="min-w-0 text-xs">
                  <span className="font-semibold text-foreground">{t(`signal.${sig.kind}`)}</span>
                  <span className="mx-1.5 text-muted-foreground">·</span>
                  <span className="text-muted-foreground font-mono tabular-nums">
                    {sig.kind === 'overdue_deadlines' &&
                      (isUk
                        ? `Потребують розбору: ${sig.details.total}`
                        : `${sig.details.total} tasks need triage`)}
                    {sig.kind === 'calendar_overload' &&
                      (isUk
                        ? `Заплановано ${sig.details.plannedHours} / ${sig.details.capacityHours} год (${sig.details.loadPct}%)`
                        : `${sig.details.plannedHours}h / ${sig.details.capacityHours}h (${sig.details.loadPct}%)`)}
                    {sig.kind === 'habit_drop' &&
                      (isUk
                        ? `${sig.details.habitName}: ${sig.details.adherencePct}% за 7 днів`
                        : `${sig.details.habitName}: ${sig.details.adherencePct}% over 7d`)}
                    {sig.kind === 'budget_exceeded' &&
                      (isUk
                        ? `${sig.details.categoryName}: ${sig.details.spent} / ${sig.details.limit} ₴`
                        : `${sig.details.categoryName}: ${sig.details.spent} / ${sig.details.limit} UAH`)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate(sig.actionPath)}
                className="text-xs font-medium text-primary-ink hover:underline whitespace-nowrap"
              >
                {isUk ? 'Переглянути' : 'Review'} →
              </button>
            </div>
          ))}
        </section>
      )}

      {/* Unified Mercury-style Key Figures Strip (uniform 1px hairline grid across mobile, tablet, desktop) */}
      <section className="rounded-xl border border-border bg-border grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-px overflow-hidden">
        <button
          type="button"
          onClick={() => navigate('/planner')}
          className="bg-card p-3.5 sm:p-4 text-left hover:bg-muted/35 transition-colors"
        >
          <p className="text-xs text-muted-foreground">
            {isUk ? 'Задачі сьогодні' : 'Tasks today'}
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-foreground">
            {todayTasks.length}
          </p>
          <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
            {Math.max(0, todayTasks.length - completedTodayCount)}{' '}
            {isUk ? 'залишилось' : 'remaining'}
          </p>
        </button>

        <div className="bg-card p-3.5 sm:p-4">
          <p className="text-xs text-muted-foreground">
            {isUk ? 'Виконано' : 'Completed'}
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-foreground">
            {completedTodayCount}
          </p>
          <p className="mt-1 text-[11px] font-medium tabular-nums text-primary-ink">
            {taskCompletionPct}% {isUk ? 'денного плану' : 'of daily plan'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/planner?tab=inbox')}
          className="bg-card p-3.5 sm:p-4 text-left hover:bg-muted/35 transition-colors"
        >
          <p className="text-xs text-muted-foreground">
            {isUk ? 'Вхідні (Inbox)' : 'Inbox'}
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-foreground">
            {inboxTasks.length}
          </p>
          <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
            {overdueTasks.length > 0
              ? `${overdueTasks.length} ${isUk ? 'прострочено' : 'overdue'}`
              : isUk
                ? 'без дати'
                : 'undated'}
          </p>
        </button>

        <div className="bg-card p-3.5 sm:p-4">
          <p className="text-xs text-muted-foreground">
            {isUk ? 'Ресурс дня' : 'Day capacity'}
          </p>
          <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-foreground">
            {plannedHours}{' '}
            <span className="text-sm font-normal text-muted-foreground">{t('dash.hoursShort')}</span>
          </p>
          <p
            className={`mt-1 text-[11px] tabular-nums ${
              workload.status === 'overloaded' ? 'text-destructive font-medium' : 'text-muted-foreground'
            }`}
          >
            {workload.loadPct}% · {workloadLabel}
          </p>
        </div>

        {financeEnabled ? (
          <button
            type="button"
            onClick={() => navigate('/finance')}
            className="col-span-2 sm:col-span-2 lg:col-span-1 bg-card p-3.5 sm:p-4 text-left hover:bg-muted/35 transition-colors"
          >
            <p className="text-xs text-muted-foreground">
              {isUk ? 'Особистий баланс' : 'Personal balance'}
            </p>
            <p className="mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-foreground truncate">
              {formatMoney(financeSummary.personalCash, 'UAH', language)}
            </p>
            <p className="mt-1 text-[11px] tabular-nums text-muted-foreground truncate">
              {isUk ? 'Витрати міс.' : 'Month exp.'}:{' '}
              {formatMoney(financeSummary.monthExpense, 'UAH', language)}
            </p>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('/analytics')}
            className="col-span-2 sm:col-span-2 lg:col-span-1 bg-card p-3.5 sm:p-4 text-left hover:bg-muted/35 transition-colors"
          >
            <p className="text-xs text-muted-foreground">
              {isUk ? 'Ритм тижня' : 'Weekly pace'}
            </p>
            <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-foreground">
              {weeklyTotals.pct}%
            </p>
            <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
              {weeklyTotals.done}/{weeklyTotals.total} {isUk ? 'за тиждень' : 'this week'}
            </p>
          </button>
        )}
      </section>

      {/* Primary Asymmetric Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Primary Column (7 cols): Tasks Sheet + Linear-style Insights */}
        <div className="min-w-0 lg:col-span-7 space-y-5">
          {/* Today's Tasks Sheet */}
          <section className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-border">
              <div className="flex items-baseline gap-2.5 min-w-0">
                <h2 className="text-sm font-semibold text-foreground">
                  {t('dashboard.focus_today')}
                </h2>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {completedTodayCount}/{todayTasks.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/planner')}
                className="text-xs font-medium text-primary-ink hover:underline whitespace-nowrap"
              >
                {t('nav.planner')} →
              </button>
            </div>

            {/* Integrated Borderless Quick Capture Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 px-4 py-2.5 border-b border-border bg-muted/25">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <Plus size={15} className="text-muted-foreground shrink-0" />
                <input
                  value={quickTaskTitle}
                  onChange={e => setQuickTaskTitle(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleQuickAddTask()}
                  placeholder={
                    quickTaskTarget === 'today'
                      ? isUk
                        ? 'Додати задачу на сьогодні...'
                        : 'Add a task for today...'
                      : isUk
                        ? 'Швидка думка у Вхідні (без дати)...'
                        : 'Capture undated task into Inbox...'
                  }
                  className="w-full bg-transparent py-1 text-sm text-foreground placeholder:text-muted-foreground outline-none"
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setQuickTaskTarget(prev => (prev === 'today' ? 'inbox' : 'today'))}
                  className="rounded-md border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
                  title={isUk ? 'Перемкнути Сьогодні / Вхідні' : 'Switch Today / Inbox'}
                >
                  {quickTaskTarget === 'today' ? t('nav.today') : 'Inbox'}
                </button>
                <button
                  type="button"
                  onClick={handleQuickAddTask}
                  className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors whitespace-nowrap"
                >
                  {t('common.add')}
                </button>
              </div>
            </div>

            {/* Clean Things-style Task Rows */}
            {todayTasks.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <p className="text-sm font-medium text-foreground">
                  {isUk ? 'На сьогодні ще немає запланованих задач' : 'No tasks scheduled for today yet'}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {inboxTasks.length > 0
                    ? isUk
                      ? `У Вхідних є ${inboxTasks.length} задач — оберіть кілька ключових на день.`
                      : `You have ${inboxTasks.length} tasks waiting in Inbox.`
                    : isUk
                      ? 'Введіть першу справу у рядку вище або перенесіть з Вхідних.'
                      : 'Add your first task above or pull one from Inbox.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {todayTasks.map(task => {
                  const goal = task.goalId
                    ? strategicGoals.find(g => g.id === task.goalId)
                    : null;
                  const linkedNotes = getNotesForTask(notes, task.id);
                  const metaParts: string[] = [];
                  if (task.time) metaParts.push(task.time);
                  if (task.duration) metaParts.push(`${task.duration} ${t('common.min')}`);
                  if (task.priority === 'High' && !task.completed) metaParts.push(t('common.high'));
                  if (goal) metaParts.push(goal.title);
                  if (linkedNotes.length > 0) {
                    metaParts.push(`${linkedNotes.length} ${isUk ? 'нот.' : 'notes'}`);
                  }

                  return (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => toggleTask(task.id)}
                          className={`mt-0.5 shrink-0 transition-colors ${
                            task.completed
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-muted-foreground/60 hover:text-primary-ink'
                          }`}
                          aria-label={
                            task.completed
                              ? t('dashboard.cancel_done')
                              : t('dashboard.mark_done')
                          }
                        >
                          {task.completed ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => openTaskDetail(task)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p
                            className={`text-sm font-medium leading-snug ${
                              task.completed
                                ? 'line-through text-muted-foreground'
                                : 'text-foreground'
                            }`}
                          >
                            {task.title}
                          </p>
                          {metaParts.length > 0 && (
                            <p className="mt-0.5 text-xs text-muted-foreground truncate tabular-nums">
                              {metaParts.join(' · ')}
                            </p>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Linear-style Unified Insights Panel */}
          <section className="rounded-xl border border-border bg-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  {effectiveInsightsTab === 'weekly'
                    ? isUk
                      ? 'Ритм тижня'
                      : 'Weekly rhythm'
                    : effectiveInsightsTab === 'structure'
                      ? isUk
                        ? 'Розподіл задач'
                        : 'Task breakdown'
                      : isUk
                        ? 'Витрати місяця'
                        : 'Monthly expenses'}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {effectiveInsightsTab === 'weekly'
                    ? isUk
                      ? `${weeklyTotals.done} з ${weeklyTotals.total} задач виконано (Пн–Нд)`
                      : `${weeklyTotals.done} of ${weeklyTotals.total} tasks completed (Mon–Sun)`
                    : effectiveInsightsTab === 'structure'
                      ? isUk
                        ? 'Поточний стан задач сьогодні та у Вхідних'
                        : 'Current state across Today and Inbox'
                      : isUk
                        ? 'Структура особистих витрат за категоріями'
                        : 'Personal spending by category'}
                </p>
              </div>

              <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5 text-xs shrink-0">
                <button
                  type="button"
                  onClick={() => setInsightsTab('weekly')}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                    effectiveInsightsTab === 'weekly'
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {isUk ? 'Тиждень' : 'Week'}
                </button>
                <button
                  type="button"
                  onClick={() => setInsightsTab('structure')}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                    effectiveInsightsTab === 'structure'
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {isUk ? 'Задачі' : 'Tasks'}
                </button>
                {financeEnabled && expenseBreakdownRows.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setInsightsTab('expenses')}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      effectiveInsightsTab === 'expenses'
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {isUk ? 'Витрати' : 'Spend'}
                  </button>
                )}
              </div>
            </div>

            {effectiveInsightsTab === 'weekly' && (
              <>
                <div className="h-[176px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={weekData} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
                      <CartesianGrid
                        vertical={false}
                        strokeDasharray="3 3"
                        stroke={themeTokens.chartGrid}
                      />
                      <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: themeTokens.mutedForeground }}
                      />
                      <YAxis
                        domain={[0, 100]}
                        ticks={[0, 50, 100]}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={v => `${v}%`}
                        tick={{ fontSize: 10, fill: themeTokens.mutedForeground }}
                      />
                      <Tooltip
                        cursor={{ fill: themeTokens.muted, opacity: 0.35 }}
                        formatter={(value: number, _name, item) => [
                          `${value}% (${item?.payload?.done ?? 0}/${item?.payload?.tasks ?? 0})`,
                          isUk ? 'Виконання' : 'Completion',
                        ]}
                        contentStyle={{
                          backgroundColor: themeTokens.card,
                          borderColor: themeTokens.border,
                          borderRadius: '0.5rem',
                          color: themeTokens.cardForeground,
                          fontSize: '12px',
                        }}
                      />
                      <Bar
                        dataKey="productivity"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={28}
                        background={{ fill: themeTokens.muted, radius: 4 }}
                      >
                        {weekData.map((entry, idx) => (
                          <Cell
                            key={`wk-bar-${entry.name}-${idx}`}
                            fill={
                              entry.active
                                ? themeTokens.chartSecondary
                                : themeTokens.chartPrimary
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2.5 sm:gap-4 border-t border-border pt-3 text-xs">
                  <div className="min-w-0">
                    <p className="text-muted-foreground truncate">{isUk ? 'Ритм дня' : 'Today score'}</p>
                    <p className="mt-0.5 font-mono font-semibold tabular-nums text-foreground">
                      {momentumStats.pct}% · {momentumStats.doneItems}/{momentumStats.totalItems}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-muted-foreground truncate">{isUk ? 'Середній тиждень' : 'Weekly rate'}</p>
                    <p className="mt-0.5 font-mono font-semibold tabular-nums text-foreground">
                      {weeklyTotals.pct}%
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-muted-foreground truncate">{isUk ? 'Події сьогодні' : 'Events today'}</p>
                    <p className="mt-0.5 font-mono font-semibold tabular-nums text-foreground">
                      {todayEvents.length}
                    </p>
                  </div>
                </div>
              </>
            )}

            {(effectiveInsightsTab === 'structure' || effectiveInsightsTab === 'expenses') && (
              <div className="space-y-3 pt-1">
                {(effectiveInsightsTab === 'expenses'
                  ? expenseBreakdownRows
                  : taskStructureRows
                ).map((row, idx) => (
                  <div key={`insight-row-${idx}`} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-foreground truncate">{row.name}</span>
                      <span className="font-mono tabular-nums text-muted-foreground shrink-0">
                        {effectiveInsightsTab === 'expenses'
                          ? `${formatMoney(row.value, 'UAH', language)} · ${row.pct}%`
                          : `${row.value} · ${row.pct}%`}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.max(row.pct > 0 ? 4 : 0, row.pct)}%`,
                          backgroundColor: row.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Context Rail (5 cols): Agenda Ledger + Notes & Finance Sheet */}
        <div className="min-w-0 lg:col-span-5 space-y-5">
          {hasAgendaOrGoals && (
            <section className="rounded-xl border border-border bg-card divide-y divide-border">
              {/* Schedule & Capacity */}
              {dashboardPrefs.showSchedule && (
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Calendar size={15} className="text-primary-ink" />
                      <h2 className="text-sm font-semibold text-foreground">
                        {isUk ? 'Розклад і ресурс дня' : 'Schedule & capacity'}
                      </h2>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      {plannedHours} / {capacityHours} {t('dash.hoursShort')} ({workload.loadPct}%)
                    </span>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${Math.min(100, workload.loadPct)}%`,
                        backgroundColor:
                          workload.status === 'overloaded'
                            ? themeTokens.chartTertiary
                            : themeTokens.chartPrimary,
                      }}
                    />
                  </div>

                  {todayEvents.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      {isUk ? 'Подій на сьогодні немає.' : 'No calendar events today.'}
                    </p>
                  ) : (
                    <div className="divide-y divide-border pt-1">
                      {todayEvents.map(ev => {
                        const done = isEventCompletedOnDate(ev, todayStr);
                        return (
                          <div
                            key={ev.id}
                            className="flex items-center gap-2.5 py-2 first:pt-1 last:pb-0"
                          >
                            <button
                              type="button"
                              onClick={() => toggleCalendarEvent(ev.id, todayStr)}
                              className={
                                done
                                  ? 'text-emerald-600 dark:text-emerald-400 shrink-0'
                                  : 'text-muted-foreground/60 hover:text-primary-ink shrink-0'
                              }
                              aria-label={ev.title}
                            >
                              {done ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                            </button>
                            <span
                              className={`flex-1 text-xs font-medium truncate ${
                                done ? 'line-through text-muted-foreground' : 'text-foreground'
                              }`}
                            >
                              {ev.title}
                            </span>
                            {!ev.isHoliday && ev.time && (
                              <span className="text-[11px] font-mono tabular-nums text-muted-foreground shrink-0">
                                {ev.time}
                                {ev.endTime ? `–${ev.endTime}` : ''}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Habits */}
              {habitsEnabled && dashboardPrefs.showHabits && (
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-foreground">{t('dashboard.habits')}</h2>
                    <button
                      type="button"
                      onClick={() => navigate('/strategy')}
                      className="text-xs font-medium text-primary-ink hover:underline"
                    >
                      {isUk ? 'Керувати' : 'Manage'} →
                    </button>
                  </div>
                  {todayHabits.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      {isUk ? 'Сьогодні запланованих звичок немає.' : 'No habits scheduled for today.'}
                    </p>
                  ) : (
                    <div className="divide-y divide-border">
                      {todayHabits.map(h => {
                        const isRest = isHabitRestDay(h, todayStr);
                        return (
                          <div
                            key={h.id}
                            className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                          >
                            <button
                              type="button"
                              onClick={() => toggleHabit(h.id, todayStr)}
                              className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                            >
                              {h.completedToday ? (
                                <CheckCircle2
                                  size={16}
                                  className="text-emerald-600 dark:text-emerald-400 shrink-0"
                                />
                              ) : (
                                <Circle size={16} className="text-muted-foreground/60 shrink-0" />
                              )}
                              <span className="text-sm shrink-0">{h.icon}</span>
                              <span
                                className={`text-xs font-medium truncate ${
                                  h.completedToday
                                    ? 'line-through text-muted-foreground'
                                    : 'text-foreground'
                                }`}
                              >
                                {h.name}
                              </span>
                            </button>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[11px] font-mono tabular-nums text-muted-foreground">
                                {isRest
                                  ? isUk
                                    ? 'Відпочинок'
                                    : 'Rest'
                                  : `${h.streak}${t('common.daysShort')}`}
                              </span>
                              {!h.completedToday && (
                                <button
                                  type="button"
                                  onClick={() => toggleHabitRestDay(h.id, todayStr)}
                                  title={isUk ? 'Позначити як день відпочинку' : 'Mark rest day'}
                                  className={`rounded p-1 transition-colors ${
                                    isRest
                                      ? 'bg-primary text-primary-foreground'
                                      : 'text-muted-foreground hover:bg-muted'
                                  }`}
                                >
                                  <Coffee size={12} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Weekly Focus Goals */}
              {goalsEnabled && dashboardPrefs.showActiveGoals && (
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-foreground">
                      {isUk ? 'Фокус-цілі тижня' : 'Weekly focus goals'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => navigate('/strategy')}
                      className="text-xs font-medium text-primary-ink hover:underline"
                    >
                      {t('nav.goals')} →
                    </button>
                  </div>

                  {weeklyFocusGoals.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      {isUk
                        ? 'Додайте 1–3 цілі на тиждень у розділі «Цілі».'
                        : 'Set 1–3 focus goals for the week in Goals.'}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {weeklyFocusGoals.map(goal => {
                        const pct = computeGoalProgressPct(goal, tasks);
                        return (
                          <div
                            key={goal.id}
                            onClick={() => navigate('/strategy')}
                            role="button"
                            tabIndex={0}
                            onKeyDown={e => e.key === 'Enter' && navigate('/strategy')}
                            className="cursor-pointer space-y-1.5 hover:opacity-85 transition-opacity"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-foreground truncate">
                                {goal.title}
                              </span>
                              <span className="font-mono font-semibold tabular-nums text-primary-ink shrink-0">
                                {pct}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                              <div
                                className="h-full bg-primary transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {hasNotesOrFinance && (
            <section className="rounded-xl border border-border bg-card divide-y divide-border">
              {/* Quick Note Scratchpad */}
              {notesEnabled && dashboardPrefs.showQuickNotes && (
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-foreground">
                      {isUk ? 'Швидка нотатка' : 'Quick note'}
                    </h2>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={quickNoteDictation.toggle}
                        disabled={!quickNoteDictation.isSupported}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors disabled:opacity-40 ${
                          quickNoteDictation.isRecording
                            ? 'bg-destructive text-destructive-foreground'
                            : 'border border-border bg-muted/50 text-foreground hover:bg-muted'
                        }`}
                      >
                        {quickNoteDictation.isRecording ? <MicOff size={12} /> : <Mic size={12} />}
                        <span>
                          {quickNoteDictation.isRecording
                            ? isUk
                              ? 'Стоп'
                              : 'Stop'
                            : isUk
                              ? 'Диктувати'
                              : 'Dictate'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/notes')}
                        className="text-xs font-medium text-primary-ink hover:underline"
                      >
                        {t('nav.notes')} →
                      </button>
                    </div>
                  </div>

                  <input
                    value={quickNoteTitle}
                    onChange={e => setQuickNoteTitle(e.target.value)}
                    placeholder={isUk ? 'Заголовок (опційно)' : 'Title (optional)'}
                    className="w-full rounded-lg border border-border bg-muted/35 px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
                  />
                  {quickNoteDictation.interimText && (
                    <p className="text-[11px] text-primary-ink italic">
                      {quickNoteDictation.interimText}
                    </p>
                  )}
                  <textarea
                    value={quickNoteBody}
                    onChange={e => setQuickNoteBody(e.target.value)}
                    rows={2}
                    placeholder={
                      isUk
                        ? 'Зафіксуйте або надиктуйте думку, ідею, висновок...'
                        : 'Capture or dictate a thought, idea, or key takeaway...'
                    }
                    className="w-full rounded-lg border border-border bg-muted/35 p-3 text-xs text-foreground outline-none focus:border-primary resize-none"
                  />
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <Link2 size={13} className="text-muted-foreground shrink-0" />
                    <select
                      value={quickNoteLinkTarget}
                      onChange={e => setQuickNoteLinkTarget(e.target.value)}
                      className="min-w-[140px] flex-1 rounded-lg border border-border bg-muted/35 px-2.5 py-1.5 text-xs text-foreground outline-none"
                    >
                      <option value="">
                        {isUk ? 'Без прив’язки' : 'Standalone note'}
                      </option>
                      {goalsEnabled && strategicGoals.length > 0 && (
                        <optgroup label={isUk ? 'Цілі' : 'Goals'}>
                          {strategicGoals
                            .filter(g => g.status !== 'completed')
                            .map(g => (
                              <option key={`g-${g.id}`} value={`goal:${g.id}`}>
                                {g.title}
                              </option>
                            ))}
                        </optgroup>
                      )}
                      {todayTasks.length > 0 && (
                        <optgroup label={isUk ? 'Задачі на сьогодні' : 'Today tasks'}>
                          {todayTasks.map(tk => (
                            <option key={`t-${tk.id}`} value={`task:${tk.id}`}>
                              {tk.title}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {todayEvents.length > 0 && (
                        <optgroup label={isUk ? 'Плани / події сьогодні' : 'Today plans / events'}>
                          {todayEvents.map(ev => (
                            <option key={`e-${ev.id}`} value={`event:${ev.id}`}>
                              {ev.title}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                    <button
                      type="button"
                      onClick={handleQuickAddNote}
                      className="rounded-lg border border-border bg-muted/60 px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors whitespace-nowrap"
                    >
                      {t('dash.saveNoteBtn')}
                    </button>
                  </div>

                  {recentNotes.length > 0 && (
                    <div className="pt-2 border-t border-border divide-y divide-border">
                      {recentNotes.map(n => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => navigate(`/notes?note=${n.id}`)}
                          className="flex w-full items-center justify-between gap-2 py-2 text-left text-xs hover:text-primary-ink transition-colors"
                        >
                          <span className="font-medium text-foreground truncate">
                            {n.title || (isUk ? 'Без назви' : 'Untitled')}
                          </span>
                          <span className="text-[11px] text-muted-foreground shrink-0">
                            {n.category}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Calm Finance Summary */}
              {financeEnabled && dashboardPrefs.showFinanceSummary && (
                <div className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-foreground">{t('nav.finance')}</h2>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openAiAssistant({ tab: 'receipt' })}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 hover:bg-muted px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors whitespace-nowrap"
                      >
                        <Receipt size={12} className="text-primary-ink" />
                        <span>{isUk ? 'Завантажити чек' : 'Upload receipt'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/finance')}
                        className="text-xs font-medium text-primary-ink hover:underline whitespace-nowrap"
                      >
                        {isUk ? 'Детальніше' : 'Details'} →
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 min-[400px]:grid-cols-3 gap-2.5 sm:gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="text-muted-foreground truncate">{isUk ? 'Залишок' : 'Cash'}</p>
                      <p className="mt-1 font-mono font-semibold tabular-nums text-foreground truncate">
                        {formatMoney(financeSummary.personalCash, 'UAH', language)}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-muted-foreground truncate">{t('finance.income')}</p>
                      <p className="mt-1 font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400 truncate">
                        {formatMoney(financeSummary.monthIncome, 'UAH', language)}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-muted-foreground truncate">{t('finance.expenses')}</p>
                      <p className="mt-1 font-mono font-semibold tabular-nums text-foreground truncate">
                        {formatMoney(financeSummary.monthExpense, 'UAH', language)}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {/* Edit Task Modal */}
      <Modal
        isOpen={Boolean(selectedTask && taskDraft)}
        onClose={() => {
          setSelectedTask(null);
          setTaskDraft(null);
        }}
        title={t('dashboard.details')}
      >
        {selectedTask && taskDraft && (
          <div className="space-y-4">
            <input
              value={taskDraft.title}
              onChange={e => setTaskDraft(d => (d ? { ...d, title: e.target.value } : d))}
              className="w-full rounded-lg border border-border bg-card p-3 text-sm font-medium text-foreground outline-none"
            />
            <textarea
              value={taskDraft.desc}
              onChange={e => setTaskDraft(d => (d ? { ...d, desc: e.target.value } : d))}
              rows={3}
              placeholder={t('dashboard.task_desc')}
              className="w-full rounded-lg border border-border bg-card p-3 text-sm text-foreground outline-none resize-none"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="text-xs text-muted-foreground">
                {isUk ? 'Дата (пусто = Inbox)' : 'Date (empty = Inbox)'}
                <input
                  type="date"
                  value={taskDraft.date}
                  onChange={e => setTaskDraft(d => (d ? { ...d, date: e.target.value } : d))}
                  className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-xs text-foreground"
                />
              </label>
              <label className="text-xs text-muted-foreground">
                {t('planner.startTime')}
                <input
                  type="time"
                  value={taskDraft.time}
                  onChange={e => setTaskDraft(d => (d ? { ...d, time: e.target.value } : d))}
                  className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-xs text-foreground"
                />
              </label>
              <label className="text-xs text-muted-foreground">
                {t('planner.block_duration')}
                <input
                  type="number"
                  min={5}
                  max={480}
                  step={5}
                  value={taskDraft.duration}
                  onChange={e =>
                    setTaskDraft(d =>
                      d ? { ...d, duration: Math.max(5, Number(e.target.value) || 30) } : d
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-xs font-mono text-foreground"
                />
              </label>
            </div>

            {notesEnabled &&
              (() => {
                const linked = getNotesForTask(notes, selectedTask.id);
                const unlinked = notes.filter(
                  n => !n.isArchived && !n.links.taskIds.includes(selectedTask.id)
                );
                return (
                  <div className="space-y-2 border-t border-border pt-3">
                    <p className="text-xs font-semibold text-foreground">
                      {isUk ? 'Прив’язані нотатки' : 'Linked notes'}
                    </p>
                    {linked.length > 0 && (
                      <div className="space-y-1.5">
                        {linked.map(n => (
                          <div
                            key={n.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-1.5 text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTask(null);
                                setTaskDraft(null);
                                navigate(`/notes?note=${n.id}`);
                              }}
                              className="flex-1 truncate text-left font-medium text-foreground hover:text-primary-ink"
                            >
                              {n.title || (isUk ? 'Без назви' : 'Untitled')}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateNote({
                                  ...n,
                                  links: {
                                    ...n.links,
                                    taskIds: n.links.taskIds.filter(id => id !== selectedTask.id),
                                  },
                                })
                              }
                              className="text-muted-foreground hover:text-destructive"
                              title={isUk ? 'Відв’язати нотатку' : 'Unlink note'}
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {unlinked.length > 0 && (
                      <div className="flex gap-2">
                        <select
                          value={taskLinkNoteId}
                          onChange={e => setTaskLinkNoteId(e.target.value)}
                          className="flex-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground"
                        >
                          <option value="">
                            {isUk ? 'Прив’язати існуючу нотатку...' : 'Link existing note...'}
                          </option>
                          {unlinked.map(n => (
                            <option key={n.id} value={n.id}>
                              {n.title || (isUk ? 'Без назви' : 'Untitled')}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!taskLinkNoteId}
                          onClick={() => {
                            const target = notes.find(n => n.id === Number(taskLinkNoteId));
                            if (!target) return;
                            updateNote({
                              ...target,
                              links: {
                                ...target.links,
                                taskIds: [...target.links.taskIds, selectedTask.id],
                              },
                            });
                            setTaskLinkNoteId('');
                            toast.success(isUk ? 'Нотатку прив’язано' : 'Note linked');
                          }}
                          className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                        >
                          {t('common.add')}
                        </button>
                      </div>
                    )}
                    <div className="flex gap-2">
                      <input
                        value={newTaskNoteTitle}
                        onChange={e => setNewTaskNoteTitle(e.target.value)}
                        placeholder={
                          isUk ? 'Створити нову нотатку до задачі...' : 'Create new note for task...'
                        }
                        className="flex-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground"
                      />
                      <button
                        type="button"
                        disabled={!newTaskNoteTitle.trim()}
                        onClick={() => {
                          if (!newTaskNoteTitle.trim()) return;
                          addNote({
                            title: newTaskNoteTitle.trim(),
                            content: '',
                            category: 'work',
                            links: {
                              goalIds: [],
                              stepIds: [],
                              taskIds: [selectedTask.id],
                              eventIds: [],
                            },
                          });
                          setNewTaskNoteTitle('');
                          toast.success(isUk ? 'Нотатку створено і прив’язано' : 'Note created & linked');
                        }}
                        className="rounded-lg bg-primary text-primary-foreground px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })()}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTaskDraft(d => (d ? { ...d, date: '' } : d))}
                className="text-xs font-medium text-muted-foreground hover:underline"
              >
                {isUk ? 'Перенести у Вхідні (прибрати дату)' : 'Move to Inbox (clear date)'}
              </button>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    removeTask(selectedTask.id);
                    setSelectedTask(null);
                    setTaskDraft(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-destructive/30 px-3 py-2 text-xs font-medium text-destructive hover:bg-destructive/10"
                >
                  <Trash2 size={14} />
                  <span>{t('common.delete')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveTaskDraft}
                  className="rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-hover"
                >
                  {t('common.save')}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
