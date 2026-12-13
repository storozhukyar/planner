import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { format } from 'date-fns';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Coffee,
  Compass,
  FileText,
  Inbox,
  Link2,
  Plus,
  Sparkles,
  Target,
  Trash2,
  Wallet,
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
import { toDateStr } from '../utils/date';
import {
  isHabitScheduledForDate,
  isHabitRestDay,
} from '../utils/domainHelpers';
import {
  STAGE_DEFINITIONS,
  isModuleEnabled,
} from '../utils/evolution';
import { getNotesForTask } from '../utils/notes';
import {
  computeDayWorkload,
  computeGoalProgressPct,
  getInboxTasks,
  getOverdueTasks,
  getPlannedTasksForDate,
} from '../utils/signals';
import { computeTotalCashUah, getTransactionScope } from '../utils/fop';

export function Dashboard() {
  const {
    userProfile,
    evolution,
    dashboardPrefs,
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

  // Quick inline states
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickTaskTarget, setQuickTaskTarget] = useState<'today' | 'inbox'>('today');
  const [quickNoteTitle, setQuickNoteTitle] = useState('');
  const [quickNoteBody, setQuickNoteBody] = useState('');
  const [quickNoteLinkTarget, setQuickNoteLinkTarget] = useState('');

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
  const workload = useMemo(
    () => computeDayWorkload(tasks, calendarEvents, todayStr, userProfile.weeklyWorkHours),
    [tasks, calendarEvents, todayStr, userProfile.weeklyWorkHours]
  );

  const todayEvents = useMemo(
    () =>
      calendarEvents
        .filter(ev => eventMatchesDate(ev, todayStr))
        .sort((a, b) => (a.isHoliday ? -1 : 0) - (b.isHoliday ? -1 : 0) || (a.time || '').localeCompare(b.time || '')),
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

  const financeSummary = useMemo(() => {
    const monthPrefix = todayStr.slice(0, 7);
    const personalUah = transactions.filter(
      tx =>
        !isInternalTransfer(tx) &&
        (tx.currency || 'UAH') === 'UAH' &&
        getTransactionScope(tx, financeAccounts) === 'personal' &&
        (tx.date || '').startsWith(monthPrefix)
    );
    const monthIncome = personalUah.filter(tx => tx.type === 'income').reduce((s, tx) => s + tx.amount, 0);
    const monthExpense = personalUah.filter(tx => tx.type === 'expense').reduce((s, tx) => s + tx.amount, 0);
    const personalCash = computeTotalCashUah(transactions, financeAccounts, userProfile.fopConfig?.fxRates, 'personal');
    return { monthIncome, monthExpense, personalCash };
  }, [transactions, financeAccounts, todayStr, userProfile.fopConfig?.fxRates]);

  const stageDef = STAGE_DEFINITIONS[evolution.currentStage];
  const stageDoneCount = stageDef.milestonesToAdvance.filter(m =>
    evolution.completedMilestones.includes(m)
  ).length;
  const stageTotalCount = stageDef.milestonesToAdvance.length;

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

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 capitalize">
            {todayFormatted}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t('dashboard.greeting')}, {userProfile.firstName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openAiAssistant({ tab: 'co-plan', focus: 'general' })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 px-3.5 py-2 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100/70 transition-colors"
          >
            <Sparkles size={14} />
            <span>{isUk ? 'Спланувати з ШІ' : 'Co-plan with AI'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/planner?tab=inbox')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Inbox size={14} className="text-blue-600 dark:text-blue-400" />
            <span>{t('inbox.title')}</span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              · {inboxTasks.length}
            </span>
          </button>

          {overdueTasks.length > 0 && (
            <button
              type="button"
              onClick={() => navigate('/planner')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2 text-xs font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-100/70 transition-colors"
            >
              <AlertCircle size={14} />
              <span>
                {isUk ? 'Прострочено' : 'Overdue'}: <span className="font-mono tabular-nums">{overdueTasks.length}</span>
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Evolution Strip */}
      {dashboardPrefs.showEvolutionStrip && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Compass size={16} className="text-blue-600 dark:text-blue-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {t('evo.levelShort', { num: stageDef.levelNumber })} · {t(`evo.stage.${evolution.currentStage}.title`)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {stageTotalCount > 0
                  ? isUk
                    ? `Виконано віх до наступного етапу: ${stageDoneCount} з ${stageTotalCount}`
                    : `Milestones to next stage: ${stageDoneCount} of ${stageTotalCount}`
                  : t(`evo.stage.${evolution.currentStage}.subtitle`)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/evolution')}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            <span>{isUk ? 'Карта розвитку' : 'Evolution map'}</span>
            <ArrowRight size={13} />
          </button>
        </section>
      )}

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

      {/* Attention Signals (factual, non-judgmental) */}
      {dashboardPrefs.showSignals && attentionSignals.length > 0 && (
        <section className="space-y-2">
          {attentionSignals.map(sig => (
            <div
              key={sig.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-3"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle
                  size={16}
                  className={`shrink-0 mt-0.5 ${
                    sig.severity === 'critical'
                      ? 'text-red-600 dark:text-red-400'
                      : sig.severity === 'warning'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-blue-600 dark:text-blue-400'
                  }`}
                />
                <div className="min-w-0 text-xs">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    {t(`signal.${sig.kind}`)}
                  </p>
                  <p className="mt-0.5 text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {sig.kind === 'overdue_deadlines' &&
                      (isUk
                        ? `Потребують розбору: ${sig.details.total} задач`
                        : `${sig.details.total} tasks need triage`)}
                    {sig.kind === 'calendar_overload' &&
                      (isUk
                        ? `Заплановано ${sig.details.plannedHours} год при нормі ${sig.details.capacityHours} год (${sig.details.loadPct}%)`
                        : `${sig.details.plannedHours}h scheduled vs ${sig.details.capacityHours}h capacity (${sig.details.loadPct}%)`)}
                    {sig.kind === 'habit_drop' &&
                      (isUk
                        ? `${sig.details.habitName}: регулярність ${sig.details.adherencePct}% за 7 днів`
                        : `${sig.details.habitName}: ${sig.details.adherencePct}% adherence over 7 days`)}
                    {sig.kind === 'budget_exceeded' &&
                      (isUk
                        ? `${sig.details.categoryName}: ${sig.details.spent} ₴ із ліміту ${sig.details.limit} ₴`
                        : `${sig.details.categoryName}: ${sig.details.spent} / ${sig.details.limit} UAH`)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate(sig.actionPath)}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                {isUk ? 'Переглянути' : 'Review'} →
              </button>
            </div>
          ))}
        </section>
      )}

      {/* Primary Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Main Column: Today's Focus & Tasks */}
        <div className="lg:col-span-7 space-y-5">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {t('dashboard.focus_today')}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {completedTodayCount}/{todayTasks.length} {t('dashboard.completed_of')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/planner')}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                {t('nav.planner')} →
              </button>
            </div>

            {/* Inline Quick Capture */}
            <div className="flex flex-col sm:flex-row gap-2">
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
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
              />
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setQuickTaskTarget(prev => (prev === 'today' ? 'inbox' : 'today'))}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                  title={isUk ? 'Перемкнути Сьогодні / Вхідні' : 'Switch Today / Inbox'}
                >
                  {quickTaskTarget === 'today' ? t('nav.today') : 'Inbox'}
                </button>
                <button
                  type="button"
                  onClick={handleQuickAddTask}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                >
                  <Plus size={14} />
                  <span>{t('common.add')}</span>
                </button>
              </div>
            </div>

            {/* Today's Tasks List */}
            {todayTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {isUk ? 'На сьогодні ще немає запланованих задач' : 'No tasks scheduled for today yet'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {inboxTasks.length > 0
                    ? isUk
                      ? `У ваших Вхідних є ${inboxTasks.length} задач — оберіть 1–3 ключові на день.`
                      : `You have ${inboxTasks.length} tasks waiting in Inbox.`
                    : isUk
                      ? 'Додайте першу справу вище або перенесіть з Вхідних.'
                      : 'Add your first task above or pull one from Inbox.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
                {todayTasks.map(task => {
                  const goal = task.goalId ? strategicGoals.find(g => g.id === task.goalId) : null;
                  const linkedNotes = getNotesForTask(notes, task.id);
                  return (
                    <div
                      key={task.id}
                      className="flex items-start gap-3 py-3 first:pt-3 last:pb-0 group"
                    >
                      <button
                        type="button"
                        onClick={() => toggleTask(task.id)}
                        className={`mt-0.5 shrink-0 transition-colors ${
                          task.completed ? 'text-emerald-600' : 'text-slate-300 hover:text-blue-600 dark:text-slate-600'
                        }`}
                        aria-label={task.completed ? t('dashboard.cancel_done') : t('dashboard.mark_done')}
                      >
                        {task.completed ? <CheckCircle2 size={19} /> : <Circle size={19} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => openTaskDetail(task)}
                        className="flex-1 min-w-0 text-left"
                      >
                        <p
                          className={`text-sm font-medium leading-snug ${
                            task.completed
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          {task.time && (
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                              <Clock size={11} />
                              {task.time} · {task.duration || 30} {t('common.min')}
                            </span>
                          )}
                          {!task.time && task.duration && (
                            <span className="font-mono tabular-nums">
                              {task.duration} {t('common.min')}
                            </span>
                          )}
                          {task.priority === 'High' && (
                            <span className="text-red-600 dark:text-red-400 font-medium">
                              · {t('common.high')}
                            </span>
                          )}
                          {goal && (
                            <span className="truncate">
                              · {goal.title}
                            </span>
                          )}
                          {linkedNotes.length > 0 && (
                            <span className="truncate font-mono tabular-nums">
                              · {linkedNotes.length} {isUk ? 'нот.' : 'notes'}
                            </span>
                          )}
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Weekly Active Goals (Stage 2+) */}
          {goalsEnabled && dashboardPrefs.showActiveGoals && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Target size={16} className="text-blue-600 dark:text-blue-400" />
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {isUk ? 'Фокус-цілі тижня' : 'Weekly focus goals'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/strategy')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {t('nav.goals')} →
                </button>
              </div>

              {weeklyFocusGoals.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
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
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {goal.title}
                          </p>
                          <span className="font-mono text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400 shrink-0">
                            {pct}%
                          </span>
                        </div>
                        {goal.nextAction && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                            {isUk ? 'Наступна дія' : 'Next action'}: {goal.nextAction}
                          </p>
                        )}
                        <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div className="h-full bg-blue-600 transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Column: Day Workload & Schedule, Quick Note, Habits, Calm Finance */}
        <div className="lg:col-span-5 space-y-5">
          {/* Workload & Today's Schedule */}
          {dashboardPrefs.showSchedule && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar size={16} className="text-blue-600 dark:text-blue-400" />
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {isUk ? 'Розклад і ресурс дня' : 'Schedule & capacity'}
                  </h2>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {Math.round((workload.totalMinutes / 60) * 10) / 10} / {Math.round((workload.capacityMinutes / 60) * 10) / 10} {t('dash.hoursShort')}
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-600 dark:text-slate-300">{workloadLabel}</span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      workload.status === 'overloaded'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {workload.loadPct}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      workload.status === 'overloaded'
                        ? 'bg-red-500'
                        : workload.status === 'balanced'
                          ? 'bg-blue-600'
                          : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.min(100, workload.loadPct)}%` }}
                  />
                </div>
              </div>

              {todayEvents.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isUk ? 'Подій на сьогодні немає.' : 'No calendar events today.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
                  {todayEvents.map(ev => {
                    const done = isEventCompletedOnDate(ev, todayStr);
                    return (
                      <div key={ev.id} className="flex items-center gap-2.5 py-2.5 last:pb-0">
                        <button
                          type="button"
                          onClick={() => toggleCalendarEvent(ev.id, todayStr)}
                          className={done ? 'text-emerald-600 shrink-0' : 'text-slate-300 hover:text-blue-600 dark:text-slate-600 shrink-0'}
                          aria-label={ev.title}
                        >
                          {done ? <CheckCircle2 size={17} /> : <Circle size={17} />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className={`text-xs font-medium truncate ${done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                            {ev.title}
                          </p>
                          {!ev.isHoliday && ev.time && (
                            <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {ev.time}{ev.endTime ? `–${ev.endTime}` : ''}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Flexible Habits for Today (Stage 2+) */}
          {habitsEnabled && dashboardPrefs.showHabits && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {t('dashboard.habits')}
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('/strategy')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {isUk ? 'Керувати' : 'Manage'} →
                </button>
              </div>
              {todayHabits.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isUk ? 'Сьогодні запланованих звичок немає.' : 'No habits scheduled for today.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {todayHabits.map(h => {
                    const isRest = isHabitRestDay(h, todayStr);
                    return (
                      <div
                        key={h.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => toggleHabit(h.id, todayStr)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                        >
                          {h.completedToday ? (
                            <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                          ) : (
                            <Circle size={18} className="text-slate-300 dark:text-slate-600 shrink-0" />
                          )}
                          <span className="text-base shrink-0">{h.icon}</span>
                          <div className="min-w-0 flex-1">
                            <p className={`text-xs font-medium truncate ${h.completedToday ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                              {h.name}
                            </p>
                            <p className="text-[11px] font-mono tabular-nums text-slate-400">
                              {isRest ? (isUk ? 'День відпочинку' : 'Rest day') : `${h.streak} ${t('common.daysShort')}`}
                            </p>
                          </div>
                        </button>
                        {!h.completedToday && (
                          <button
                            type="button"
                            onClick={() => toggleHabitRestDay(h.id, todayStr)}
                            title={isUk ? 'Позначити як день відпочинку' : 'Mark rest day'}
                            className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                              isRest
                                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Coffee size={13} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Quick Knowledge Note Capture */}
          {notesEnabled && dashboardPrefs.showQuickNotes && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText size={16} className="text-blue-600 dark:text-blue-400" />
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {isUk ? 'Швидка нотатка' : 'Quick note'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/notes')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {t('nav.notes')} →
                </button>
              </div>

              <input
                value={quickNoteTitle}
                onChange={e => setQuickNoteTitle(e.target.value)}
                placeholder={isUk ? 'Заголовок нотатки (опційно)' : 'Title (optional)'}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
              />
              <textarea
                value={quickNoteBody}
                onChange={e => setQuickNoteBody(e.target.value)}
                rows={2}
                placeholder={isUk ? 'Зафіксуйте думку, ідею або важливий висновок...' : 'Capture a thought, idea, or key takeaway...'}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500 resize-none"
              />
              <div className="flex items-center gap-2">
                <Link2 size={13} className="text-slate-400 shrink-0" />
                <select
                  value={quickNoteLinkTarget}
                  onChange={e => setQuickNoteLinkTarget(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 outline-none"
                >
                  <option value="">{isUk ? 'Окрема нотатка (без прив’язки)' : 'Standalone note (unlinked)'}</option>
                  {goalsEnabled && strategicGoals.length > 0 && (
                    <optgroup label={isUk ? 'Цілі' : 'Goals'}>
                      {strategicGoals.filter(g => g.status !== 'completed').map(g => (
                        <option key={`g-${g.id}`} value={`goal:${g.id}`}>{g.title}</option>
                      ))}
                    </optgroup>
                  )}
                  {todayTasks.length > 0 && (
                    <optgroup label={isUk ? 'Задачі на сьогодні' : 'Today tasks'}>
                      {todayTasks.map(tk => (
                        <option key={`t-${tk.id}`} value={`task:${tk.id}`}>{tk.title}</option>
                      ))}
                    </optgroup>
                  )}
                  {todayEvents.length > 0 && (
                    <optgroup label={isUk ? 'Плани / події сьогодні' : 'Today plans / events'}>
                      {todayEvents.map(ev => (
                        <option key={`e-${ev.id}`} value={`event:${ev.id}`}>{ev.title}</option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
              <button
                type="button"
                onClick={handleQuickAddNote}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {t('dash.saveNoteBtn')}
              </button>

              {recentNotes.length > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                  {recentNotes.map(n => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => navigate(`/notes?note=${n.id}`)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {n.title || (isUk ? 'Без назви' : 'Untitled')}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">{n.category}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Calm Finance Summary (Stage 3+) */}
          {financeEnabled && dashboardPrefs.showFinanceSummary && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wallet size={16} className="text-blue-600 dark:text-blue-400" />
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {t('nav.finance')}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/finance')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {isUk ? 'Детальніше' : 'Details'} →
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
                  <p className="text-slate-500 dark:text-slate-400">{isUk ? 'Залишок' : 'Cash'}</p>
                  <p className="mt-1 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoney(financeSummary.personalCash, 'UAH', language)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
                  <p className="text-slate-500 dark:text-slate-400">{t('finance.income')}</p>
                  <p className="mt-1 font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatMoney(financeSummary.monthIncome, 'UAH', language)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
                  <p className="text-slate-500 dark:text-slate-400">{t('finance.expenses')}</p>
                  <p className="mt-1 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoney(financeSummary.monthExpense, 'UAH', language)}
                  </p>
                </div>
              </div>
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
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm font-medium text-slate-900 dark:text-slate-100 outline-none"
            />
            <textarea
              value={taskDraft.desc}
              onChange={e => setTaskDraft(d => (d ? { ...d, desc: e.target.value } : d))}
              rows={3}
              placeholder={t('dashboard.task_desc')}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100 outline-none resize-none"
            />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <label className="text-xs text-slate-500">
                {isUk ? 'Дата (пусто = Inbox)' : 'Date (empty = Inbox)'}
                <input
                  type="date"
                  value={taskDraft.date}
                  onChange={e => setTaskDraft(d => (d ? { ...d, date: e.target.value } : d))}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="text-xs text-slate-500">
                {t('planner.startTime')}
                <input
                  type="time"
                  value={taskDraft.time}
                  onChange={e => setTaskDraft(d => (d ? { ...d, time: e.target.value } : d))}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="text-xs text-slate-500">
                {t('planner.block_duration')}
                <input
                  type="number"
                  min={5}
                  max={480}
                  step={5}
                  value={taskDraft.duration}
                  onChange={e => setTaskDraft(d => (d ? { ...d, duration: Math.max(5, Number(e.target.value) || 30) } : d))}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>

            {notesEnabled && (() => {
              const linked = getNotesForTask(notes, selectedTask.id);
              const unlinked = notes.filter(n => !n.isArchived && !n.links.taskIds.includes(selectedTask.id));
              return (
                <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {isUk ? 'Прив’язані нотатки' : 'Linked notes'}
                  </p>
                  {linked.length > 0 && (
                    <div className="space-y-1.5">
                      {linked.map(n => (
                        <div key={n.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTask(null);
                              setTaskDraft(null);
                              navigate(`/notes?note=${n.id}`);
                            }}
                            className="flex-1 truncate text-left font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600"
                          >
                            {n.title || (isUk ? 'Без назви' : 'Untitled')}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateNote({
                                ...n,
                                links: { ...n.links, taskIds: n.links.taskIds.filter(id => id !== selectedTask.id) },
                              })
                            }
                            className="text-slate-400 hover:text-red-500"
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
                        className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                      >
                        <option value="">{isUk ? 'Прив’язати існуючу нотатку...' : 'Link existing note...'}</option>
                        {unlinked.map(n => (
                          <option key={n.id} value={n.id}>{n.title || (isUk ? 'Без назви' : 'Untitled')}</option>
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
                            links: { ...target.links, taskIds: [...target.links.taskIds, selectedTask.id] },
                          });
                          setTaskLinkNoteId('');
                          toast.success(isUk ? 'Нотатку прив’язано' : 'Note linked');
                        }}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                      >
                        {t('common.add')}
                      </button>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      value={newTaskNoteTitle}
                      onChange={e => setNewTaskNoteTitle(e.target.value)}
                      placeholder={isUk ? 'Створити нову нотатку до задачі...' : 'Create new note for task...'}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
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
                          links: { goalIds: [], stepIds: [], taskIds: [selectedTask.id], eventIds: [] },
                        });
                        setNewTaskNoteTitle('');
                        toast.success(isUk ? 'Нотатку створено і прив’язано' : 'Note created & linked');
                      }}
                      className="rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-3 py-1.5 text-xs font-medium disabled:opacity-40"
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
                className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline"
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
                  className="inline-flex items-center gap-1 rounded-xl border border-red-200 dark:border-red-900/50 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 size={14} />
                  <span>{t('common.delete')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveTaskDraft}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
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
