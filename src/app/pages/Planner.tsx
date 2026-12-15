import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import {
  AlertCircle,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  ExternalLink,
  FileText,
  Inbox,
  Link2,
  Loader2,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '../components/Modal';
import { AiErrorCallout } from '../components/AiErrorCallout';
import { CalendarConnectionsModal } from '../components/CalendarConnectionsModal';
import { EvolutionHint } from '../components/EvolutionHint';
import { ExternalEventModal } from '../components/ExternalEventModal';
import { PageHero } from '../components/PageHero';
import {
  DEFAULT_POMODORO,
  eventMatchesDate,
  isEventCompletedOnDate,
  useAppContext,
  type CalendarEvent,
  type EventRecurrence,
  type Task,
} from '../context/AppContext';
import { useExternalCalendars } from '../context/ExternalCalendarContext';
import { useLanguage, type TranslateFn } from '../i18n/LanguageContext';
import { getLocalizedDateUnits } from '../i18n/helpers';
import { toDateStr } from '../utils/date';
import { sanitizeExternalHttpUrl, type ExternalCalendarEvent } from '../utils/icsParser';
import { generatePlannerOptimization, type PlannerOptimizationResult } from '../ai/nexosAi';
import { isModuleEnabled } from '../utils/evolution';
import { formatHabitRhythmLabel } from '../utils/domainHelpers';
import { getNotesForEvent, getNotesForTask } from '../utils/notes';
import {
  computeDayWorkload,
  getInboxTasks,
  getOverdueTasks,
  getPlannedTasksForDate,
} from '../utils/signals';

type ViewMode = 'inbox' | 'day' | 'week' | 'month';

const WEEKDAY_NUMS = [1, 2, 3, 4, 5, 6, 0];
const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];
const EVENT_DOT_COLORS = {
  blue: 'bg-sky-500',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  purple: 'bg-violet-500',
  rose: 'bg-rose-500',
} as const;

function formatRecurrenceLabel(
  ev: Pick<CalendarEvent, 'recurrence' | 'repeatIntervalDays' | 'repeatDaysOfWeek' | 'isHoliday'>,
  weekdaysMonSun: string[],
  t: TranslateFn
): string {
  const rec = ev.recurrence || 'none';
  if (rec === 'daily') return t('planner.recurrenceDaily');
  if (rec === 'every_n_days') {
    const n = Math.max(2, Math.round(ev.repeatIntervalDays || 2));
    return n === 2 ? t('planner.recFormatEveryOther') : t('planner.recurrenceEveryNDaysLabel', { n });
  }
  if (rec === 'weekly_days') {
    const days = ev.repeatDaysOfWeek || [];
    if (days.length === 0) return t('planner.recFormatWeekly');
    const labels = WEEKDAY_NUMS
      .map((dayNum, idx) => ({ dayNum, label: weekdaysMonSun[idx] || '' }))
      .filter(w => days.includes(w.dayNum))
      .map(w => w.label);
    return t('planner.recFormatWeeklyList', { days: labels.join(', ') });
  }
  if (rec === 'monthly') return t('planner.recOptMonthly');
  if (rec === 'yearly') return ev.isHoliday ? t('planner.recFormatHolidayYearly') : t('planner.recFormatYearly');
  return t('planner.recFormatOnce');
}

function getNowTimeStr() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function Planner() {
  const {
    tasks,
    toggleTask,
    completeTaskWithTime,
    addTask,
    updateTask,
    removeTask,
    habits,
    notes,
    addNote,
    updateNote,
    calendarEvents,
    addCalendarEvent,
    updateCalendarEvent,
    toggleCalendarEvent,
    removeCalendarEvent,
    strategicGoals,
    dayNotes,
    userProfile,
    evolution,
    aiPrivacy,
    pomodoroSettings,
    pomodoroLogs,
    recordPomodoroSession,
    openAiAssistant,
  } = useAppContext();
  const { externalEvents, connectedSourceCount } = useExternalCalendars();
  const { t, dateLocale, language } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isUk = language === 'uk';
  const { weekdaysMonSun } = useMemo(() => getLocalizedDateUnits(dateLocale), [dateLocale]);

  const initialTab = searchParams.get('tab') === 'inbox' ? 'inbox' : 'day';
  const [viewMode, setViewMode] = useState<ViewMode>(initialTab);
  const [activeDate, setActiveDate] = useState(new Date());
  const [currentMonth, setCurrentMonth] = useState(new Date());

  useEffect(() => {
    if (searchParams.get('tab') === 'inbox') {
      setViewMode('inbox');
    }
  }, [searchParams]);

  const changeViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    if (mode === 'inbox') {
      setSearchParams({ tab: 'inbox' }, { replace: true });
    } else if (searchParams.get('tab')) {
      setSearchParams({}, { replace: true });
    }
  };

  const realToday = toDateStr();
  const activeDateStr = toDateStr(activeDate);

  // Inbox quick input
  const [inboxInput, setInboxInput] = useState('');
  const [scheduleDatePickerId, setScheduleDatePickerId] = useState<number | null>(null);
  const [scheduleDateVal, setScheduleDateVal] = useState(realToday);

  // Overdue triage drawer
  const [overdueExpanded, setOverdueExpanded] = useState(false);

  // Focus timer toggle
  const [timerOpen, setTimerOpen] = useState(false);

  // Modals
  const [addTaskModal, setAddTaskModal] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    time: '',
    duration: 30,
    priority: 'Medium' as 'High' | 'Medium' | 'Low',
    desc: '',
    date: activeDateStr,
    goalId: undefined as number | undefined,
  });

  const [taskDetailModal, setTaskDetailModal] = useState<Task | null>(null);
  const [linkNoteSelectId, setLinkNoteSelectId] = useState('');
  const [quickTaskNoteTitle, setQuickTaskNoteTitle] = useState('');

  const [confirmCompleteTask, setConfirmCompleteTask] = useState<Task | null>(null);
  const [confirmTime, setConfirmTime] = useState('09:00');
  const [confirmDuration, setConfirmDuration] = useState(30);

  const [eventModal, setEventModal] = useState(false);
  const [connectionsOpen, setConnectionsOpen] = useState(false);
  const [selectedExternalEvent, setSelectedExternalEvent] = useState<ExternalCalendarEvent | null>(null);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [linkEventNoteSelectId, setLinkEventNoteSelectId] = useState('');
  const [quickEventNoteTitle, setQuickEventNoteTitle] = useState('');
  const [newEvent, setNewEvent] = useState({
    title: '',
    date: realToday,
    time: '10:00',
    endTime: '11:00',
    description: '',
    color: 'blue' as 'blue' | 'emerald' | 'amber' | 'purple' | 'rose',
    recurrence: 'none' as EventRecurrence,
    repeatIntervalDays: 2,
    repeatDaysOfWeek: [1, 3, 5] as number[],
    repeatUntil: '',
    isHoliday: false,
  });

  // AI Plan optimization
  const [aiPlanOpen, setAiPlanOpen] = useState(false);
  const [aiPlanLoading, setAiPlanLoading] = useState(false);
  const [aiPlanError, setAiPlanError] = useState<unknown>(null);
  const [aiPlanResult, setAiPlanResult] = useState<PlannerOptimizationResult | null>(null);
  const [selectedAiTasks, setSelectedAiTasks] = useState<Record<number, boolean>>({});
  const [selectedAiEvents, setSelectedAiEvents] = useState<Record<number, boolean>>({});

  const inboxTasks = useMemo(() => getInboxTasks(tasks), [tasks]);
  const overdueTasks = useMemo(() => getOverdueTasks(tasks, realToday), [tasks, realToday]);
  const dayTasks = useMemo(() => {
    return getPlannedTasksForDate(tasks, activeDateStr).sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.time && b.time) return a.time.localeCompare(b.time);
      if (a.time) return -1;
      if (b.time) return 1;
      return 0;
    });
  }, [tasks, activeDateStr]);

  const workload = useMemo(
    () => computeDayWorkload(tasks, calendarEvents, activeDateStr, userProfile.weeklyWorkHours),
    [tasks, calendarEvents, activeDateStr, userProfile.weeklyWorkHours]
  );

  const allEvents = calendarEvents;

  const dayEvents = useMemo(
    () =>
      allEvents
        .filter(ev => eventMatchesDate(ev, activeDateStr))
        .sort((a, b) => (a.isHoliday ? -1 : 0) - (b.isHoliday ? -1 : 0) || (a.time || '').localeCompare(b.time || '')),
    [allEvents, activeDateStr]
  );

  const dayExternalEvents = useMemo(
    () => externalEvents.filter(ev => ev.date === activeDateStr),
    [externalEvents, activeDateStr]
  );

  const dayPickerDays = useMemo(() => {
    const start = startOfWeek(activeDate, { weekStartsOn: 1 });
    return Array.from({ length: 7 }).map((_, i) => addDays(start, i));
  }, [activeDate]);

  const notesEnabled = isModuleEnabled(evolution, 'notes');
  const goalsEnabled = isModuleEnabled(evolution, 'goals');
  const habitsEnabled = isModuleEnabled(evolution, 'habits');

  const handleQuickAddInbox = () => {
    if (!inboxInput.trim()) return;
    addTask({
      title: inboxInput.trim(),
      completed: false,
      progress: 0,
      desc: '',
      priority: 'Medium',
      duration: 30,
      date: '',
    });
    setInboxInput('');
    toast.success(isUk ? 'Додано у Вхідні' : 'Added to Inbox');
  };

  const handleAssignTaskDate = (task: Task, nextDate: string) => {
    updateTask({
      ...task,
      date: nextDate,
      deadline: nextDate || undefined,
    });
    setScheduleDatePickerId(null);
    toast.success(
      nextDate
        ? isUk
          ? `Заплановано на ${nextDate}`
          : `Scheduled for ${nextDate}`
        : isUk
          ? 'Перенесено у Вхідні'
          : 'Moved to Inbox'
    );
  };

  const handleOpenAddTaskForDay = () => {
    setNewTask({
      title: '',
      time: '',
      duration: 30,
      priority: 'Medium',
      desc: '',
      date: activeDateStr,
      goalId: undefined,
    });
    setAddTaskModal(true);
  };

  const handleCreateTask = () => {
    if (!newTask.title.trim()) return;
    addTask({
      title: newTask.title.trim(),
      time: newTask.time || undefined,
      duration: newTask.duration || 30,
      priority: newTask.priority,
      desc: newTask.desc.trim(),
      goalId: newTask.goalId,
      completed: false,
      progress: 0,
      date: newTask.date || '',
      deadline: newTask.date || undefined,
    });
    setAddTaskModal(false);
    toast.success(t('planner.taskAddedToast', { title: newTask.title.trim() }));
  };

  const requestTaskToggle = (task: Task) => {
    if (task.completed) {
      toggleTask(task.id);
      return;
    }
    setConfirmTime(task.time || getNowTimeStr());
    setConfirmDuration(task.duration || 30);
    setConfirmCompleteTask(task);
  };

  const submitConfirmedCompletion = () => {
    if (!confirmCompleteTask) return;
    completeTaskWithTime(confirmCompleteTask.id, confirmTime, confirmDuration);
    setConfirmCompleteTask(null);
  };

  const openNewEventModal = () => {
    setEditingEventId(null);
    setNewEvent({
      title: '',
      date: activeDateStr,
      time: '10:00',
      endTime: '11:00',
      description: '',
      color: 'blue',
      recurrence: 'none',
      repeatIntervalDays: 2,
      repeatDaysOfWeek: [activeDate.getDay()],
      repeatUntil: '',
      isHoliday: false,
    });
    setEventModal(true);
  };

  const openEditEventModal = (ev: CalendarEvent) => {
    setEditingEventId(ev.id);
    setNewEvent({
      title: ev.title,
      date: ev.date,
      time: ev.time || '10:00',
      endTime: ev.endTime || '11:00',
      description: ev.description || '',
      color: ev.color || 'blue',
      recurrence: ev.recurrence || 'none',
      repeatIntervalDays: ev.repeatIntervalDays || 2,
      repeatDaysOfWeek: ev.repeatDaysOfWeek && ev.repeatDaysOfWeek.length > 0 ? ev.repeatDaysOfWeek : [1, 3, 5],
      repeatUntil: ev.repeatUntil || '',
      isHoliday: Boolean(ev.isHoliday),
    });
    setSelectedEvent(null);
    setEventModal(true);
  };

  const handleSaveEvent = () => {
    if (!newEvent.title.trim()) return;
    const effectiveRecurrence: EventRecurrence =
      newEvent.isHoliday && newEvent.recurrence === 'none' ? 'yearly' : newEvent.recurrence;

    const payload = {
      title: newEvent.title.trim(),
      time: newEvent.isHoliday ? '00:00' : newEvent.time,
      endTime: newEvent.isHoliday ? '' : newEvent.endTime,
      description: newEvent.description.trim(),
      color: newEvent.isHoliday ? ('rose' as const) : newEvent.color,
      recurrence: effectiveRecurrence,
      repeatIntervalDays: effectiveRecurrence === 'every_n_days' ? Math.max(2, newEvent.repeatIntervalDays || 2) : undefined,
      repeatDaysOfWeek:
        effectiveRecurrence === 'weekly_days'
          ? newEvent.repeatDaysOfWeek.length > 0
            ? newEvent.repeatDaysOfWeek
            : [activeDate.getDay()]
          : undefined,
      repeatUntil: effectiveRecurrence !== 'none' && newEvent.repeatUntil ? newEvent.repeatUntil : undefined,
      isHoliday: newEvent.isHoliday,
      date: newEvent.date || activeDateStr,
    };

    if (editingEventId !== null) {
      const existing = calendarEvents.find(ev => ev.id === editingEventId);
      if (existing) {
        updateCalendarEvent({ ...existing, ...payload });
        toast.success(t('planner.eventUpdatedToast'));
      }
    } else {
      addCalendarEvent({ ...payload, completed: false });
      toast.success(payload.recurrence !== 'none' ? t('planner.eventRecurringToast') : t('planner.eventAddedToast'));
    }

    setEditingEventId(null);
    setEventModal(false);
  };

  const handleToggleAnyEvent = (ev: CalendarEvent, dateStr: string) => {
    toggleCalendarEvent(ev.id, dateStr);
  };

  const runAiScheduleOptimization = async () => {
    setAiPlanOpen(true);
    setAiPlanLoading(true);
    setAiPlanError(null);
    setAiPlanResult(null);
    try {
      const backlog = tasks.filter(tk => !tk.completed && tk.date !== activeDateStr);
      const res = await generatePlannerOptimization({
        dateStr: activeDateStr,
        dayTasks,
        dayEvents,
        backlogTasks: backlog,
        strategicGoals,
        dayNotes,
        knowledgeNotes: notes,
        aiPrivacy,
      });
      setAiPlanResult(res);
      const taskChecks: Record<number, boolean> = {};
      res.suggestedTasks.forEach((_, i) => {
        taskChecks[i] = true;
      });
      const evChecks: Record<number, boolean> = {};
      res.suggestedEvents.forEach((_, i) => {
        evChecks[i] = true;
      });
      setSelectedAiTasks(taskChecks);
      setSelectedAiEvents(evChecks);
    } catch (err) {
      setAiPlanError(err);
    } finally {
      setAiPlanLoading(false);
    }
  };

  const applySelectedAiPlan = () => {
    if (!aiPlanResult) return;
    let addedCount = 0;
    aiPlanResult.suggestedTasks.forEach((st, idx) => {
      if (!selectedAiTasks[idx]) return;
      addTask({
        title: st.title,
        time: st.time || undefined,
        duration: st.duration || 30,
        priority: st.priority,
        desc: st.desc,
        date: activeDateStr,
        deadline: activeDateStr,
        completed: false,
        progress: 0,
      });
      addedCount += 1;
    });
    aiPlanResult.suggestedEvents.forEach((ev, idx) => {
      if (!selectedAiEvents[idx]) return;
      addCalendarEvent({
        title: ev.title,
        date: activeDateStr,
        time: ev.time,
        endTime: ev.endTime,
        description: ev.description,
        color: ev.color,
        completed: false,
      });
      addedCount += 1;
    });
    setAiPlanOpen(false);
    if (addedCount > 0) {
      toast.success(isUk ? `Додано до плану: ${addedCount}` : `Added ${addedCount} items to schedule`);
    }
  };

  const linkNoteToTask = (noteId: number, taskId: number) => {
    const target = notes.find(n => n.id === noteId);
    if (!target) return;
    if (target.links.taskIds.includes(taskId)) return;
    updateNote({
      ...target,
      links: {
        ...target.links,
        taskIds: [...target.links.taskIds, taskId],
      },
    });
    setLinkNoteSelectId('');
    toast.success(isUk ? 'Нотатку прив’язано до задачі' : 'Note linked to task');
  };

  const linkNoteToEvent = (noteId: number, eventId: number) => {
    const target = notes.find(n => n.id === noteId);
    if (!target) return;
    if (target.links.eventIds.includes(eventId)) return;
    updateNote({
      ...target,
      links: {
        ...target.links,
        eventIds: [...target.links.eventIds, eventId],
      },
    });
    setLinkEventNoteSelectId('');
    toast.success(isUk ? 'Нотатку прив’язано до події' : 'Note linked to event');
  };

  return (
    <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-[1440px] mx-auto">
      {/* Header */}
      <PageHero
        title={t('planner.title')}
        icon={<CalendarDays className="h-5 w-5" />}
        iconClassName="bg-indigo-500/12 text-indigo-600 dark:text-indigo-400"
        subtitle={
          isUk
            ? 'Вхідні задачі, реалістичний розклад дня та календар'
            : 'Inbox capture, realistic day capacity, and calendar'
        }
        actions={
          <>
            <button
              type="button"
              onClick={openNewEventModal}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover transition-colors whitespace-nowrap"
            >
              <CalendarPlus size={15} />
              <span>{t('planner.addEvent')}</span>
            </button>

            <button
              type="button"
              onClick={() => openAiAssistant({ tab: 'co-plan', focus: 'plan' })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors whitespace-nowrap"
            >
              <Sparkles size={14} className="text-violet-600 dark:text-violet-400" />
              <span>{isUk ? 'Діалог з ШІ' : 'AI Co-plan'}</span>
            </button>

            <button
              type="button"
              onClick={runAiScheduleOptimization}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors whitespace-nowrap"
            >
              <Sparkles size={14} className="text-violet-600 dark:text-violet-400" />
              <span>{t('planner.aiPlanBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => setTimerOpen(o => !o)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                timerOpen
                  ? 'border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300 shadow-xs'
                  : 'border-border bg-card/90 backdrop-blur-xs text-foreground hover:bg-muted/70'
              }`}
            >
              <Timer size={14} className="text-amber-600 dark:text-amber-400" />
              <span>{isUk ? 'Фокус-таймер' : 'Focus timer'}</span>
            </button>

            <button
              type="button"
              onClick={() => setConnectionsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors whitespace-nowrap"
            >
              <Link2 size={14} className="text-sky-600 dark:text-sky-400" />
              <span>{isUk ? 'Google / Teams' : 'Google / Teams'}</span>
              {connectedSourceCount > 0 && (
                <span className="rounded-md bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-sky-700 dark:text-sky-300">
                  {connectedSourceCount}
                </span>
              )}
            </button>
          </>
        }
      />

      {/* Segmented View Switcher */}
      <div className="grid w-full sm:max-w-xl grid-cols-4 items-center gap-1 rounded-xl border border-border bg-muted/50 p-1">
        <button
          type="button"
          onClick={() => changeViewMode('inbox')}
          className={`min-w-0 truncate rounded-lg py-2 px-1.5 sm:px-3 text-[11px] sm:text-xs font-medium transition-colors ${
            viewMode === 'inbox'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {isUk ? 'Вхідні' : 'Inbox'} <span className="font-mono tabular-nums">({inboxTasks.length})</span>
        </button>
        <button
          type="button"
          onClick={() => changeViewMode('day')}
          className={`min-w-0 truncate rounded-lg py-2 px-1.5 sm:px-3 text-[11px] sm:text-xs font-medium transition-colors ${
            viewMode === 'day'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {t('planner.day')}
        </button>
        <button
          type="button"
          onClick={() => changeViewMode('week')}
          className={`min-w-0 truncate rounded-lg py-2 px-1.5 sm:px-3 text-[11px] sm:text-xs font-medium transition-colors ${
            viewMode === 'week'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {t('planner.week')}
        </button>
        <button
          type="button"
          onClick={() => changeViewMode('month')}
          className={`min-w-0 truncate rounded-lg py-2 px-1.5 sm:px-3 text-[11px] sm:text-xs font-medium transition-colors ${
            viewMode === 'month'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {t('planner.month')}
        </button>
      </div>

      {/* Collapsible Focus Timer */}
      {timerOpen && (
        <CompactFocusTimer
          pomodoroSettings={pomodoroSettings || DEFAULT_POMODORO}
          pomodoroLogs={pomodoroLogs}
          recordPomodoroSession={recordPomodoroSession}
          t={t}
        />
      )}

      {/* ── INBOX VIEW ─────────────────────────────────────────────────────── */}
      {viewMode === 'inbox' && (
        <div className="space-y-4">
          <EvolutionHint
            hintId="hint_inbox_workflow"
            title={t('inbox.title')}
            description={t('inbox.subtitle')}
          />

          <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border">
              <div className="flex items-center gap-2 min-w-0">
                <Inbox size={17} className="text-sky-600 dark:text-sky-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-semibold text-foreground truncate">
                  {t('inbox.title')}
                </h2>
                <span className="text-xs font-mono tabular-nums text-sky-600 dark:text-sky-400 font-semibold">
                  {inboxTasks.length}
                </span>
              </div>
            </div>

            <div className="p-4 sm:p-5 border-b border-border/80 bg-muted/20 flex flex-col sm:flex-row gap-2">
              <input
                value={inboxInput}
                onChange={e => setInboxInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleQuickAddInbox()}
                placeholder={isUk ? 'Швидко зафіксувати задачу або думку без дати...' : 'Capture an undated task or idea...'}
                className="min-w-0 flex-1 rounded-xl border border-border bg-muted/60 px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={handleQuickAddInbox}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors whitespace-nowrap shrink-0"
              >
                <Plus size={14} />
                <span>{t('common.add')}</span>
              </button>
            </div>

            {inboxTasks.length === 0 ? (
              <div className="m-4 sm:m-5 rounded-xl border border-dashed border-border p-8 text-center">
                <Inbox size={22} className="mx-auto mb-2 text-sky-500/70" />
                <p className="text-sm font-medium text-foreground">
                  {isUk ? 'У Вхідних чисто' : 'Inbox is clear'}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {isUk
                    ? 'Сюди потрапляють задачі без конкретної дати — звідси ви легко переносите їх на потрібний день.'
                    : 'Undated tasks land here until you choose the right day to work on them.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border/80">
                {inboxTasks.map(task => {
                  const linkedNotes = getNotesForTask(notes, task.id);
                  const goal = task.goalId ? strategicGoals.find(g => g.id === task.goalId) : null;
                  return (
                    <div key={task.id} className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-muted/30 transition-colors">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => requestTaskToggle(task)}
                          className="mt-0.5 text-muted-foreground/60 hover:text-emerald-600 dark:hover:text-emerald-400 shrink-0"
                          aria-label={t('dashboard.mark_done')}
                        >
                          <Circle size={18} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setTaskDetailModal(task)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="text-sm font-medium text-foreground truncate">
                            {task.title}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span
                              className={
                                task.priority === 'High'
                                  ? 'text-rose-600 dark:text-rose-400 font-medium'
                                  : task.priority === 'Low'
                                    ? 'text-sky-600 dark:text-sky-400'
                                    : 'text-amber-600 dark:text-amber-400'
                              }
                            >
                              {task.priority === 'High' ? t('common.high') : task.priority === 'Low' ? t('common.low') : t('common.medium')}
                            </span>
                            {goal && <span>· {goal.title}</span>}
                            {linkedNotes.length > 0 && (
                              <span>· {linkedNotes.length} {isUk ? 'нотаток' : 'notes'}</span>
                            )}
                          </div>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          onClick={() => handleAssignTaskDate(task, realToday)}
                          className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60 whitespace-nowrap"
                        >
                          {isUk ? 'На сьогодні' : 'Today'}
                        </button>

                        {scheduleDatePickerId === task.id ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="date"
                              value={scheduleDateVal}
                              onChange={e => setScheduleDateVal(e.target.value)}
                              className="rounded-lg border border-border bg-card px-2 py-1 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleAssignTaskDate(task, scheduleDateVal)}
                              className="rounded-lg bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground"
                            >
                              OK
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setScheduleDateVal(realToday);
                              setScheduleDatePickerId(task.id);
                            }}
                            className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 whitespace-nowrap"
                          >
                            {isUk ? 'Дата' : 'Date'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => removeTask(task.id)}
                          className="rounded-lg p-1.5 text-rose-600/80 dark:text-rose-400/85 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/12 transition-colors"
                          aria-label={t('common.delete')}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ── DAY VIEW ───────────────────────────────────────────────────────── */}
      {viewMode === 'day' && (
        <div className="space-y-5">
          {/* Overdue Triage Banner */}
          {overdueTasks.length > 0 && (
            <section className="rounded-2xl border border-rose-500/30 bg-rose-500/8 p-4 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  <AlertCircle size={15} className="text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>
                    {isUk
                      ? `Прострочено або не розібрано з минулих днів: ${overdueTasks.length}`
                      : `Overdue tasks from previous days: ${overdueTasks.length}`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOverdueExpanded(x => !x)}
                    className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    {overdueExpanded ? (isUk ? 'Згорнути' : 'Hide') : (isUk ? 'Розібрати' : 'Triage')}
                  </button>
                </div>
              </div>

              {overdueExpanded && (
                <div className="divide-y divide-border border-t border-rose-500/20 pt-2">
                  {overdueTasks.map(ot => (
                    <div key={ot.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-foreground truncate">{ot.title}</p>
                        <p className="text-[11px] font-mono text-rose-600/80 dark:text-rose-400/80">
                          {ot.deadline || ot.date}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleAssignTaskDate(ot, realToday)}
                          className="rounded-lg border border-border bg-card px-2.5 py-1 font-medium text-foreground hover:bg-muted"
                        >
                          {isUk ? 'На сьогодні' : 'Today'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAssignTaskDate(ot, '')}
                          className="rounded-lg border border-border bg-card px-2.5 py-1 font-medium text-muted-foreground hover:text-foreground"
                        >
                          {isUk ? 'У Вхідні' : 'Inbox'}
                        </button>
                        <button
                          type="button"
                          onClick={() => requestTaskToggle(ot)}
                          className="rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-1 font-medium text-emerald-700 dark:text-emerald-300 hover:opacity-90"
                        >
                          ✓
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 7-Day Selector Strip */}
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setActiveDate(d => addDays(d, -7))}
              className="flex h-10 w-7 sm:w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground"
              aria-label="Previous week"
            >
              <ChevronLeft size={16} />
            </button>

            <div className="grid min-w-0 flex-1 grid-cols-7 gap-1 sm:gap-1.5">
              {dayPickerDays.map(date => {
                const dateStr = toDateStr(date);
                const isActive = isSameDay(date, activeDate);
                const isToday = dateStr === realToday;
                const countTasks = tasks.filter(tk => tk.date === dateStr && !tk.completed).length;
                const countEvents =
                  allEvents.filter(ev => eventMatchesDate(ev, dateStr)).length +
                  externalEvents.filter(ev => ev.date === dateStr).length;
                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => setActiveDate(date)}
                    className={`min-w-0 flex flex-col items-center justify-center rounded-2xl border py-2.5 px-0.5 sm:px-1 transition-colors shadow-xs ${
                      isActive
                        ? 'border-primary bg-primary text-primary-foreground'
                        : isToday
                          ? 'border-primary/40 bg-card text-foreground'
                          : 'border-border bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                    }`}
                  >
                    <span className="text-[10px] font-medium uppercase opacity-75 truncate max-w-full">
                      {format(date, 'eee', { locale: dateLocale })}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold font-mono tabular-nums">
                      {format(date, 'd')}
                    </span>
                    <span className={`mt-0.5 text-[10px] font-mono tabular-nums ${isActive ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
                      {countTasks + countEvents > 0 ? `${countTasks + countEvents}` : '·'}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setActiveDate(d => addDays(d, 7))}
              className="flex h-10 w-7 sm:w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground"
              aria-label="Next week"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Tasks & Time Load */}
            <div className="min-w-0 lg:col-span-7 space-y-4">
              {/* Time-Based Load Meter */}
              <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-2.5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-foreground capitalize">
                    {format(activeDate, 'EEEE, d MMMM', { locale: dateLocale })}
                  </span>
                  <span
                    className={`font-mono tabular-nums ${
                      workload.status === 'overloaded'
                        ? 'text-rose-600 dark:text-rose-400 font-semibold'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {Math.round((workload.totalMinutes / 60) * 10) / 10} / {Math.round((workload.capacityMinutes / 60) * 10) / 10} {t('dash.hoursShort')} · {workload.loadPct}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      workload.status === 'overloaded'
                        ? 'bg-rose-600 dark:bg-rose-500'
                        : workload.loadPct >= 80
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.min(100, workload.loadPct)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {workload.status === 'overloaded'
                    ? isUk
                      ? 'Заплановано більше робочих годин за денний орієнтир. Можна перенести менш термінові задачі.'
                      : 'Scheduled minutes exceed daily capacity. Consider moving lower-priority tasks.'
                    : workload.totalMinutes === 0
                      ? t('planner.free_day')
                      : t('planner.optimal_load')}
                </p>
              </section>

              {/* Day Tasks Card */}
              <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
                <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border">
                  <div className="flex items-center gap-2 min-w-0">
                    <Clock size={17} className="text-sky-600 dark:text-sky-400 shrink-0" />
                    <h2 className="text-sm sm:text-base font-semibold text-foreground truncate">
                      {isUk ? 'Задачі на день' : 'Tasks for the day'}
                    </h2>
                    <span className="text-xs font-mono tabular-nums text-muted-foreground">
                      {dayTasks.filter(tk => tk.completed).length}/{dayTasks.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenAddTaskForDay}
                    className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors whitespace-nowrap"
                  >
                    <Plus size={14} />
                    <span>{t('planner.add_task')}</span>
                  </button>
                </div>

                {dayTasks.length === 0 ? (
                  <div className="m-4 sm:m-5 rounded-xl border border-dashed border-border p-6 text-center">
                    <p className="text-xs text-muted-foreground">
                      {isUk ? 'На цю дату ще не заплановано задач.' : 'No tasks scheduled for this date.'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-border/80">
                    {dayTasks.map(task => {
                      const linkedNotes = getNotesForTask(notes, task.id);
                      const goal = task.goalId ? strategicGoals.find(g => g.id === task.goalId) : null;
                      return (
                        <div key={task.id} className="px-4 sm:px-5 py-3 flex items-start gap-3 hover:bg-muted/30 transition-colors">
                          <button
                            type="button"
                            onClick={() => requestTaskToggle(task)}
                            className={`mt-0.5 shrink-0 ${
                              task.completed
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-muted-foreground/50 hover:text-emerald-600 dark:hover:text-emerald-400'
                            }`}
                            aria-label={task.completed ? t('dashboard.cancel_done') : t('dashboard.mark_done')}
                          >
                            {task.completed ? <CheckCircle2 size={19} /> : <Circle size={19} />}
                          </button>

                          <button
                            type="button"
                            onClick={() => setTaskDetailModal(task)}
                            className="flex-1 min-w-0 text-left"
                          >
                            <p
                              className={`text-sm font-medium ${
                                task.completed
                                  ? 'line-through text-muted-foreground'
                                  : 'text-foreground'
                              }`}
                            >
                              {task.title}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              {task.time && (
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                  <Clock size={11} />
                                  {task.time}
                                </span>
                              )}
                              <span className="font-mono tabular-nums">
                                {task.time ? '· ' : ''}{task.duration || 30} {t('common.min')}
                              </span>
                              {task.priority === 'High' && (
                                <span className="text-rose-600 dark:text-rose-400 font-medium">· {t('common.high')}</span>
                              )}
                              {goal && <span>· {goal.title}</span>}
                              {linkedNotes.length > 0 && (
                                <span>· {linkedNotes.length} {isUk ? 'нотаток' : 'notes'}</span>
                              )}
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleAssignTaskDate(task, '')}
                            title={isUk ? 'Перенести у Вхідні' : 'Move to Inbox'}
                            className="rounded-lg p-1.5 text-muted-foreground hover:text-sky-600 dark:hover:text-sky-400"
                          >
                            <Inbox size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>

            {/* Right Column: Events & Quick Notes Link */}
            <div className="lg:col-span-5 space-y-4">
              <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
                <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border">
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-semibold text-foreground truncate">
                      {t('planner.eventsTodayTitle')}
                    </h2>
                    <p className="text-xs text-muted-foreground font-mono tabular-nums">
                      {dayEvents.filter(ev => isEventCompletedOnDate(ev, activeDateStr)).length}/
                      {dayEvents.length + dayExternalEvents.length}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConnectionsOpen(true)}
                      className="rounded-xl border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors whitespace-nowrap"
                      title={isUk ? 'Підключити Google або Teams' : 'Connect Google or Teams'}
                    >
                      <Link2 size={13} className="inline mr-1" />
                      {connectedSourceCount > 0 ? connectedSourceCount : (isUk ? 'Синхр.' : 'Sync')}
                    </button>
                    <button
                      type="button"
                      onClick={openNewEventModal}
                      className="rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors whitespace-nowrap"
                    >
                      + {t('planner.addEvent')}
                    </button>
                  </div>
                </div>

                {dayEvents.length === 0 && dayExternalEvents.length === 0 ? (
                  <p className="text-xs text-muted-foreground px-5 py-4">
                    {isUk ? 'Подій на обрану дату немає.' : 'No events on this date.'}
                  </p>
                ) : (
                  <div className="divide-y divide-border/80">
                    {dayEvents.map(ev => {
                      const done = isEventCompletedOnDate(ev, activeDateStr);
                      const isRecurring = ev.recurrence && ev.recurrence !== 'none';
                      const linkedNotes = getNotesForEvent(notes, ev.id);
                      return (
                        <div key={ev.id} className="px-4 sm:px-5 py-3 flex items-start gap-2.5 hover:bg-muted/30 transition-colors">
                          <button
                            type="button"
                            onClick={() => handleToggleAnyEvent(ev, activeDateStr)}
                            className={`mt-0.5 shrink-0 ${
                              done
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-muted-foreground/50 hover:text-emerald-600 dark:hover:text-emerald-400'
                            }`}
                            aria-label={ev.title}
                          >
                            {done ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedEvent(ev)}
                            className="flex-1 min-w-0 text-left"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className={`h-2 w-2 rounded-full shrink-0 ${EVENT_DOT_COLORS[ev.color] || 'bg-sky-500'}`} />
                              <p className={`text-sm font-medium truncate ${done ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                                {ev.title}
                              </p>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              {!ev.isHoliday && ev.time && (
                                <span className="font-mono tabular-nums">
                                  {ev.time}{ev.endTime ? `–${ev.endTime}` : ''}
                                </span>
                              )}
                              {isRecurring && (
                                <span className="inline-flex items-center gap-1">
                                  · <Repeat size={10} /> {formatRecurrenceLabel(ev, weekdaysMonSun, t)}
                                </span>
                              )}
                              {linkedNotes.length > 0 && (
                                <span>· {linkedNotes.length} {isUk ? 'нотаток' : 'notes'}</span>
                              )}
                            </div>
                          </button>
                        </div>
                      );
                    })}

                    {dayExternalEvents.map(ext => {
                      const safeMeetingUrl = sanitizeExternalHttpUrl(ext.meetingUrl);
                      const badgeText =
                        ext.source === 'teams'
                          ? 'Teams'
                          : ext.source === 'google'
                            ? 'Google'
                            : 'iCal';
                      const sourceBadgeClass =
                        ext.source === 'teams'
                          ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                          : ext.source === 'google'
                            ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                            : 'bg-teal-500/15 text-teal-700 dark:text-teal-300';
                      const joinBtnClass =
                        ext.source === 'teams'
                          ? 'border-indigo-500/30 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                          : 'border-sky-500/30 bg-sky-500/12 text-sky-700 dark:text-sky-300';
                      return (
                        <div
                          key={ext.id}
                          className="px-4 sm:px-5 py-3 flex items-start gap-2.5 hover:bg-muted/30 transition-colors"
                        >
                          <span
                            className="mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 border border-black/10"
                            style={{ backgroundColor: ext.color || 'var(--primary)' }}
                          />
                          <button
                            type="button"
                            onClick={() => setSelectedExternalEvent(ext)}
                            className="flex-1 min-w-0 text-left"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <p className="text-sm font-medium text-foreground truncate">
                                {ext.title}
                              </p>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                              <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold shrink-0 ${sourceBadgeClass}`}>
                                {badgeText}
                              </span>
                              {ext.isAllDay ? (
                                <span>{isUk ? 'Увесь день' : 'All day'}</span>
                              ) : ext.time ? (
                                <span className="font-mono tabular-nums">
                                  {ext.time}{ext.endTime ? `–${ext.endTime}` : ''}
                                </span>
                              ) : null}
                              <span className="truncate opacity-80">· {ext.calendarName}</span>
                            </div>
                          </button>

                          {safeMeetingUrl && (
                            <a
                              href={safeMeetingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium hover:opacity-90 shrink-0 ${joinBtnClass}`}
                              title={isUk ? 'Приєднатися до зустрічі' : 'Join meeting'}
                            >
                              <Video size={12} />
                              <span className="hidden sm:inline">{isUk ? 'Дзвінок' : 'Join'}</span>
                              <ExternalLink size={10} />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {notesEnabled && (
                <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                    <div className="flex items-center gap-2">
                      <FileText size={16} className="text-amber-600 dark:text-amber-400" />
                      <h3 className="text-sm sm:text-base font-semibold text-foreground">
                        {t('nav.notes')}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/notes')}
                      className="text-xs font-medium text-primary-ink hover:underline"
                    >
                      {isUk ? 'Всі нотатки' : 'All notes'} →
                    </button>
                  </div>
                  <p className="px-5 py-4 text-xs text-muted-foreground leading-relaxed">
                    {isUk
                      ? 'Натисніть на будь-яку задачу або подію, щоб прив’язати чи переглянути пов’язані нотатки.'
                      : 'Click any task or event to attach or inspect linked knowledge notes.'}
                  </p>
                </section>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── WEEK VIEW ──────────────────────────────────────────────────────── */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-4">
            <WeekView
              activeDate={activeDate}
              tasks={tasks}
              events={allEvents}
              externalEvents={externalEvents}
              dateLocale={dateLocale}
              t={t}
              onSelectDay={d => {
                setActiveDate(d);
                changeViewMode('day');
              }}
            />
          </div>
          {habitsEnabled && (
            <section className="lg:col-span-4 rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                <h3 className="text-sm sm:text-base font-semibold text-foreground">
                  {t('planner.habits_week')}
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('/strategy')}
                  className="text-xs font-medium text-primary-ink hover:underline"
                >
                  {t('nav.goals')} →
                </button>
              </div>
              <div className="p-5">
              {habits.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t('dashboard.no_habits')}</p>
              ) : (
                <div className="space-y-3">
                  {habits.map(h => (
                    <div key={h.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-foreground">
                          {h.icon} {h.name}
                        </span>
                        <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400">
                          {formatHabitRhythmLabel(h, realToday, t('common.daysShort'), isUk)}
                        </span>
                      </div>
                      <div className="flex gap-1">
                        {h.history.map((done, i) => (
                          <div
                            key={i}
                            className={`h-1.5 flex-1 rounded-full ${
                              done ? 'bg-emerald-500' : 'bg-muted'
                            }`}
                          />
                        ))}
                        <div
                          className={`h-1.5 flex-1 rounded-full ${
                            h.completedToday ? 'bg-emerald-500' : 'bg-muted'
                          }`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ── MONTH VIEW ─────────────────────────────────────────────────────── */}
      {viewMode === 'month' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between max-w-2xl mx-auto">
            <button
              type="button"
              onClick={() => setCurrentMonth(m => addDays(startOfMonth(m), -1))}
              className="rounded-lg border border-border p-2 text-muted-foreground hover:text-foreground hover:bg-muted/60"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="text-sm font-semibold text-foreground capitalize">
              {format(currentMonth, 'LLLL yyyy', { locale: dateLocale })}
            </span>
            <button
              type="button"
              onClick={() => setCurrentMonth(m => addDays(endOfMonth(m), 1))}
              className="rounded-lg border border-border p-2 text-muted-foreground hover:text-foreground hover:bg-muted/60"
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <MonthView
            month={currentMonth}
            tasks={tasks}
            events={allEvents}
            externalEvents={externalEvents}
            weekdaysMonSun={weekdaysMonSun}
            t={t}
            onSelectDay={d => {
              setActiveDate(d);
              changeViewMode('day');
            }}
          />
        </div>
      )}

      {/* Add Task Modal */}
      <Modal isOpen={addTaskModal} onClose={() => setAddTaskModal(false)} title={t('planner.add_task')}>
        <div className="space-y-3.5">
          <input
            autoFocus
            value={newTask.title}
            onChange={e => setNewTask(p => ({ ...p, title: e.target.value }))}
            placeholder={t('dashboard.task_title')}
            className="w-full rounded-xl border border-border bg-card p-3 text-sm text-foreground outline-none"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="text-xs text-muted-foreground">
              {isUk ? 'Дата' : 'Date'}
              <input
                type="date"
                value={newTask.date}
                onChange={e => setNewTask(p => ({ ...p, date: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-xs text-foreground"
              />
            </label>
            <label className="text-xs text-muted-foreground">
              {t('planner.startTime')}
              <input
                type="time"
                value={newTask.time}
                onChange={e => setNewTask(p => ({ ...p, time: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-xs text-foreground"
              />
            </label>
            <label className="text-xs text-muted-foreground">
              {t('dashboard.task_priority')}
              <select
                value={newTask.priority}
                onChange={e => setNewTask(p => ({ ...p, priority: e.target.value as 'High' | 'Medium' | 'Low' }))}
                className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-xs text-foreground"
              >
                <option value="High">{t('common.high')}</option>
                <option value="Medium">{t('common.medium')}</option>
                <option value="Low">{t('common.low')}</option>
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {DURATION_OPTIONS.map(d => (
              <button
                key={d}
                type="button"
                onClick={() => setNewTask(p => ({ ...p, duration: d }))}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium font-mono ${
                  newTask.duration === d
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                {d} {t('common.min')}
              </button>
            ))}
          </div>
          {goalsEnabled && strategicGoals.length > 0 && (
            <select
              value={newTask.goalId ?? ''}
              onChange={e => setNewTask(p => ({ ...p, goalId: e.target.value ? Number(e.target.value) : undefined }))}
              className="w-full rounded-xl border border-border bg-card p-2.5 text-xs text-foreground outline-none"
            >
              <option value="">{t('hub.noGoalOption')}</option>
              {strategicGoals.map(g => (
                <option key={g.id} value={g.id}>{g.title}</option>
              ))}
            </select>
          )}
          <textarea
            value={newTask.desc}
            onChange={e => setNewTask(p => ({ ...p, desc: e.target.value }))}
            rows={2}
            placeholder={t('planner.details')}
            className="w-full rounded-xl border border-border bg-card p-2.5 text-sm text-foreground outline-none resize-none"
          />
          <button
            type="button"
            onClick={handleCreateTask}
            className="w-full rounded-xl bg-primary py-3 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
          >
            {t('planner.add_task')}
          </button>
        </div>
      </Modal>

      {/* Task Detail + Linked Notes Modal */}
      <Modal
        isOpen={Boolean(taskDetailModal)}
        onClose={() => setTaskDetailModal(null)}
        title={taskDetailModal?.title || ''}
      >
        {taskDetailModal && (() => {
          const linkedNotes = getNotesForTask(notes, taskDetailModal.id);
          const unlinkedNotes = notes.filter(n => !n.isArchived && !n.links.taskIds.includes(taskDetailModal.id));
          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>{taskDetailModal.completed ? t('common.completed') : t('common.in_progress')}</span>
                <span>·</span>
                <span>{taskDetailModal.date || (isUk ? 'Вхідні (без дати)' : 'Inbox')}</span>
                {taskDetailModal.time && (
                  <>
                    <span>·</span>
                    <span className="font-mono tabular-nums">{taskDetailModal.time}</span>
                  </>
                )}
                <span>·</span>
                <span className="font-mono tabular-nums">{taskDetailModal.duration || 30} {t('common.min')}</span>
              </div>

              {taskDetailModal.desc && (
                <p className="rounded-xl border border-border bg-muted/50 p-3 text-sm text-foreground">
                  {taskDetailModal.desc}
                </p>
              )}

              {/* Linked Notes Section */}
              {notesEnabled && (
                <div className="space-y-2.5 border-t border-border pt-3">
                  <p className="text-xs font-semibold text-foreground">
                    {isUk ? 'Прив’язані нотатки знань' : 'Linked knowledge notes'}
                  </p>
                  {linkedNotes.length > 0 && (
                    <div className="space-y-1.5">
                      {linkedNotes.map(n => (
                        <div
                          key={n.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs hover:bg-muted/60"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setTaskDetailModal(null);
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
                                  taskIds: n.links.taskIds.filter(id => id !== taskDetailModal.id),
                                },
                              })
                            }
                            className="text-muted-foreground hover:text-destructive shrink-0"
                            title={isUk ? 'Відв’язати нотатку' : 'Unlink note'}
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {unlinkedNotes.length > 0 && (
                    <div className="flex gap-2">
                      <select
                        value={linkNoteSelectId}
                        onChange={e => setLinkNoteSelectId(e.target.value)}
                        className="flex-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                      >
                        <option value="">{isUk ? 'Прив’язати існуючу нотатку...' : 'Link existing note...'}</option>
                        {unlinkedNotes.map(n => (
                          <option key={n.id} value={n.id}>{n.title}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!linkNoteSelectId}
                        onClick={() => linkNoteSelectId && linkNoteToTask(Number(linkNoteSelectId), taskDetailModal.id)}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                      >
                        {t('common.add')}
                      </button>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      value={quickTaskNoteTitle}
                      onChange={e => setQuickTaskNoteTitle(e.target.value)}
                      placeholder={isUk ? 'Створити нову нотатку до задачі...' : 'Create new note for this task...'}
                      className="flex-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={!quickTaskNoteTitle.trim()}
                      onClick={() => {
                        if (!quickTaskNoteTitle.trim()) return;
                        addNote({
                          title: quickTaskNoteTitle.trim(),
                          content: '',
                          category: 'work',
                          links: { goalIds: [], stepIds: [], taskIds: [taskDetailModal.id], eventIds: [] },
                        });
                        setQuickTaskNoteTitle('');
                        toast.success(isUk ? 'Нотатку створено і прив’язано' : 'Note created & linked');
                      }}
                      className="rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = taskDetailModal;
                    setTaskDetailModal(null);
                    requestTaskToggle(target);
                  }}
                  className="flex-1 rounded-xl bg-primary py-2.5 text-xs font-medium text-primary-foreground hover:bg-primary-hover"
                >
                  {taskDetailModal.completed ? t('dashboard.cancel_done') : t('dashboard.mark_done')}
                </button>
                {taskDetailModal.date && (
                  <button
                    type="button"
                    onClick={() => {
                      handleAssignTaskDate(taskDetailModal, '');
                      setTaskDetailModal(null);
                    }}
                    className="rounded-xl border border-border px-3 py-2.5 text-xs font-medium text-foreground hover:bg-muted/60"
                  >
                    {isUk ? 'У Вхідні' : 'Inbox'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    removeTask(taskDetailModal.id);
                    setTaskDetailModal(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 transition-colors"
                >
                  <Trash2 size={13} />
                  <span>{t('common.delete')}</span>
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Confirm Task Execution Time Modal */}
      <Modal
        isOpen={Boolean(confirmCompleteTask)}
        onClose={() => setConfirmCompleteTask(null)}
        title={t('planner.completionModalTitle')}
      >
        {confirmCompleteTask && (
          <div className="space-y-4">
            <p className="text-sm font-medium text-foreground">{confirmCompleteTask.title}</p>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-muted-foreground">
                {t('planner.execTimeLabel')}
                <input
                  type="time"
                  value={confirmTime}
                  onChange={e => setConfirmTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-card p-2.5 text-sm font-mono text-foreground"
                />
              </label>
              <label className="text-xs text-muted-foreground">
                {t('planner.block_duration')}
                <input
                  type="number"
                  min={5}
                  max={480}
                  step={5}
                  value={confirmDuration}
                  onChange={e => setConfirmDuration(Math.max(5, Number(e.target.value) || 5))}
                  className="mt-1 w-full rounded-xl border border-border bg-card p-2.5 text-sm font-mono text-foreground"
                />
              </label>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmCompleteTask(null)}
                className="flex-1 rounded-xl border border-border py-2.5 text-xs font-medium text-foreground hover:bg-muted/60"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={submitConfirmedCompletion}
                className="flex-1 rounded-xl bg-primary py-2.5 text-xs font-medium text-primary-foreground hover:bg-primary-hover"
              >
                {t('planner.confirmCheckBtn')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* New / Edit Event Modal */}
      <Modal
        isOpen={eventModal}
        onClose={() => {
          setEventModal(false);
          setEditingEventId(null);
        }}
        title={editingEventId !== null ? t('planner.editEventTitle') : t('planner.newEventScheduleTitle')}
        size="lg"
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
            <label className="text-xs text-muted-foreground">
              {t('planner.startDateLabel')}
              <input
                type="date"
                value={newEvent.date}
                onChange={e => setNewEvent(c => ({ ...c, date: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-border bg-card p-2.5 text-xs text-foreground"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5 text-xs font-medium cursor-pointer text-foreground">
              <span>{t('planner.holidayBtn')}</span>
              <input
                type="checkbox"
                checked={newEvent.isHoliday}
                onChange={e =>
                  setNewEvent(c => ({
                    ...c,
                    isHoliday: e.target.checked,
                    recurrence: e.target.checked ? 'yearly' : 'none',
                  }))
                }
              />
            </label>
          </div>

          <input
            autoFocus
            value={newEvent.title}
            onChange={e => setNewEvent(c => ({ ...c, title: e.target.value }))}
            placeholder={newEvent.isHoliday ? t('planner.holidayPh') : t('planner.regularEventPh')}
            className="w-full rounded-xl border border-border bg-card p-3 text-sm text-foreground outline-none"
          />

          {!newEvent.isHoliday && (
            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-xs text-muted-foreground">
                {t('planner.startTime')}
                <input
                  type="time"
                  value={newEvent.time}
                  onChange={e => setNewEvent(c => ({ ...c, time: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-border bg-card p-2.5 text-xs font-mono text-foreground"
                />
              </label>
              <label className="text-xs text-muted-foreground">
                {t('planner.endTime')}
                <input
                  type="time"
                  value={newEvent.endTime}
                  onChange={e => setNewEvent(c => ({ ...c, endTime: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-border bg-card p-2.5 text-xs font-mono text-foreground"
                />
              </label>
            </div>
          )}

          <div className="space-y-2 rounded-xl border border-border p-3">
            <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
              <Repeat size={13} /> {t('planner.recurrenceLabel')}
            </label>
            <select
              value={newEvent.recurrence}
              onChange={e => setNewEvent(c => ({ ...c, recurrence: e.target.value as EventRecurrence }))}
              className="w-full rounded-lg border border-border bg-card p-2.5 text-xs outline-none"
            >
              <option value="none">{t('planner.recOptNone')}</option>
              <option value="daily">{t('planner.recurrenceDaily')}</option>
              <option value="every_n_days">{t('planner.recOptEveryN')}</option>
              <option value="weekly_days">{t('planner.recOptWeekly')}</option>
              <option value="monthly">{t('planner.recOptMonthly')}</option>
              <option value="yearly">{t('planner.recOptYearly')}</option>
            </select>

            {newEvent.recurrence === 'every_n_days' && (
              <div className="flex items-center gap-2 text-xs">
                <span>{t('planner.repeatEveryPrefix')}</span>
                <input
                  type="number"
                  min={2}
                  max={365}
                  value={newEvent.repeatIntervalDays}
                  onChange={e => setNewEvent(c => ({ ...c, repeatIntervalDays: Math.max(2, Number(e.target.value) || 2) }))}
                  className="w-20 rounded-lg border border-border bg-card p-1.5 text-center font-mono"
                />
                <span>{t('planner.daysWord')}</span>
              </div>
            )}

            {newEvent.recurrence === 'weekly_days' && (
              <div className="grid grid-cols-7 gap-1">
                {WEEKDAY_NUMS.map((dayNum, idx) => {
                  const active = newEvent.repeatDaysOfWeek.includes(dayNum);
                  return (
                    <button
                      key={dayNum}
                      type="button"
                      onClick={() =>
                        setNewEvent(c => ({
                          ...c,
                          repeatDaysOfWeek: active
                            ? c.repeatDaysOfWeek.filter(d => d !== dayNum)
                            : [...c.repeatDaysOfWeek, dayNum],
                        }))
                      }
                      className={`rounded-lg py-1.5 text-xs font-medium ${
                        active
                          ? 'bg-primary text-primary-foreground'
                          : 'border border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {weekdaysMonSun[idx]}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <textarea
            value={newEvent.description}
            onChange={e => setNewEvent(c => ({ ...c, description: e.target.value }))}
            rows={2}
            placeholder={t('planner.notesOrDescPh')}
            className="w-full rounded-xl border border-border bg-card p-2.5 text-sm outline-none resize-none"
          />

          <button
            type="button"
            onClick={handleSaveEvent}
            className="w-full rounded-xl bg-primary py-3 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
          >
            {editingEventId !== null ? t('common.saveChanges') : t('planner.saveEventBtn')}
          </button>
        </div>
      </Modal>

      {/* Event Detail + Linked Notes Modal */}
      <Modal
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.title || ''}
      >
        {selectedEvent && (() => {
          const linkedNotes = getNotesForEvent(notes, selectedEvent.id);
          const unlinkedNotes = notes.filter(n => !n.isArchived && !n.links.eventIds.includes(selectedEvent.id));
          return (
            <div className="space-y-4">
              <p className="text-xs font-mono text-muted-foreground">
                {selectedEvent.date}
                {!selectedEvent.isHoliday && selectedEvent.time ? ` · ${selectedEvent.time}${selectedEvent.endTime ? `–${selectedEvent.endTime}` : ''}` : ''}
              </p>
              {selectedEvent.description && (
                <p className="rounded-xl border border-border bg-muted/50 p-3 text-sm text-foreground">
                  {selectedEvent.description}
                </p>
              )}

              {notesEnabled && (
                <div className="space-y-2 border-t border-border pt-3">
                  <p className="text-xs font-semibold text-foreground">
                    {isUk ? 'Прив’язані нотатки до плану / події' : 'Linked notes for this plan / event'}
                  </p>
                  {linkedNotes.map(n => (
                    <div
                      key={n.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs hover:bg-muted/60"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEvent(null);
                          navigate(`/notes?note=${n.id}`);
                        }}
                        className="flex-1 truncate text-left font-medium hover:text-primary-ink"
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
                              eventIds: n.links.eventIds.filter(id => id !== selectedEvent.id),
                            },
                          })
                        }
                        className="text-muted-foreground hover:text-destructive shrink-0"
                        title={isUk ? 'Відв’язати нотатку' : 'Unlink note'}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                  {unlinkedNotes.length > 0 && (
                    <div className="flex gap-2">
                      <select
                        value={linkEventNoteSelectId}
                        onChange={e => setLinkEventNoteSelectId(e.target.value)}
                        className="flex-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                      >
                        <option value="">{isUk ? 'Прив’язати існуючу нотатку...' : 'Link existing note...'}</option>
                        {unlinkedNotes.map(n => (
                          <option key={n.id} value={n.id}>{n.title || (isUk ? 'Без назви' : 'Untitled')}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!linkEventNoteSelectId}
                        onClick={() => linkEventNoteSelectId && linkNoteToEvent(Number(linkEventNoteSelectId), selectedEvent.id)}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                      >
                        {t('common.add')}
                      </button>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      value={quickEventNoteTitle}
                      onChange={e => setQuickEventNoteTitle(e.target.value)}
                      placeholder={isUk ? 'Створити нову нотатку до плану/події...' : 'Create new note for plan / event...'}
                      className="flex-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={!quickEventNoteTitle.trim()}
                      onClick={() => {
                        if (!quickEventNoteTitle.trim()) return;
                        addNote({
                          title: quickEventNoteTitle.trim(),
                          content: '',
                          category: 'meeting',
                          links: { goalIds: [], stepIds: [], taskIds: [], eventIds: [selectedEvent.id] },
                        });
                        setQuickEventNoteTitle('');
                        toast.success(isUk ? 'Нотатку створено і прив’язано' : 'Note created & linked');
                      }}
                      className="rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleToggleAnyEvent(selectedEvent, activeDateStr);
                    setSelectedEvent(null);
                  }}
                  className="flex-1 rounded-xl bg-primary py-2.5 text-xs font-medium text-primary-foreground hover:bg-primary-hover"
                >
                  {isEventCompletedOnDate(selectedEvent, activeDateStr) ? t('planner.markUndoneEvent') : t('planner.markDoneEvent')}
                </button>
                <button
                  type="button"
                  onClick={() => openEditEventModal(selectedEvent)}
                  className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-2.5 text-xs font-medium text-foreground hover:bg-muted/60"
                >
                  <Pencil size={13} /> {t('common.edit')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    removeCalendarEvent(selectedEvent.id);
                    setSelectedEvent(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 transition-colors"
                >
                  <Trash2 size={13} />
                  <span>{t('common.delete')}</span>
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* AI Schedule Optimization Modal with Mandatory Checkbox Preview */}
      <Modal
        isOpen={aiPlanOpen}
        onClose={() => setAiPlanOpen(false)}
        title={t('planner.aiPlanDateTitle', { date: activeDateStr })}
        size="lg"
      >
        {aiPlanLoading ? (
          <div className="flex flex-col items-center justify-center py-8">
            <Loader2 size={24} className="animate-spin text-primary-ink" />
            <p className="mt-3 text-xs text-muted-foreground">{t('planner.aiAnalyzingSchedule')}</p>
          </div>
        ) : aiPlanError ? (
          <AiErrorCallout error={aiPlanError as Error} onRetry={runAiScheduleOptimization} />
        ) : aiPlanResult ? (
          <div className="space-y-4">
            <p className="rounded-xl border border-border bg-muted/50 p-3 text-xs leading-relaxed text-foreground">
              {aiPlanResult.summary}
            </p>

            {aiPlanResult.advice.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-foreground">{t('planner.aiAdviceTitle')}</p>
                {aiPlanResult.advice.map((tip, i) => (
                  <p key={i} className="text-xs text-muted-foreground">
                    • {tip}
                  </p>
                ))}
              </div>
            )}

            {aiPlanResult.suggestedTasks.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-foreground">{t('planner.aiSuggestedTasksTitle')}</p>
                {aiPlanResult.suggestedTasks.map((st, i) => (
                  <label
                    key={i}
                    className="flex items-start gap-2.5 rounded-xl border border-border p-3 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(selectedAiTasks[i])}
                      onChange={e => setSelectedAiTasks(p => ({ ...p, [i]: e.target.checked }))}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-foreground">{st.title}</p>
                      <p className="mt-0.5 text-muted-foreground font-mono tabular-nums">
                        {st.time} · {st.duration} {t('common.min')}
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            )}

            {aiPlanResult.suggestedEvents.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-foreground">{t('planner.aiSuggestedEventsTitle')}</p>
                {aiPlanResult.suggestedEvents.map((ev, i) => (
                  <label
                    key={i}
                    className="flex items-start gap-2.5 rounded-xl border border-border p-3 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(selectedAiEvents[i])}
                      onChange={e => setSelectedAiEvents(p => ({ ...p, [i]: e.target.checked }))}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-foreground">{ev.title}</p>
                      <p className="mt-0.5 text-muted-foreground font-mono tabular-nums">
                        {ev.time}–{ev.endTime}
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            )}

            {(aiPlanResult.suggestedTasks.length > 0 || aiPlanResult.suggestedEvents.length > 0) && (
              <button
                type="button"
                onClick={applySelectedAiPlan}
                className="w-full rounded-xl bg-primary py-2.5 text-xs font-medium text-primary-foreground hover:bg-primary-hover inline-flex items-center justify-center gap-1.5"
              >
                <Check size={14} />
                <span>{isUk ? 'Додати вибрані до розкладу' : 'Apply selected items'}</span>
              </button>
            )}
          </div>
        ) : null}
      </Modal>

      <CalendarConnectionsModal
        isOpen={connectionsOpen}
        onClose={() => setConnectionsOpen(false)}
      />

      <ExternalEventModal
        event={selectedExternalEvent}
        onClose={() => setSelectedExternalEvent(null)}
      />
    </div>
  );
}

// ── Collapsible Focus Timer ──────────────────────────────────────────────────

function CompactFocusTimer({
  pomodoroSettings,
  pomodoroLogs,
  recordPomodoroSession,
  t,
}: {
  pomodoroSettings: NonNullable<ReturnType<typeof useAppContext>['pomodoroSettings']>;
  pomodoroLogs: ReturnType<typeof useAppContext>['pomodoroLogs'];
  recordPomodoroSession: (mins: number, d?: string) => void;
  t: TranslateFn;
}) {
  const [seconds, setSeconds] = useState(pomodoroSettings.focusMinutes * 60);
  const [running, setRunning] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const todayStr = toDateStr();
  const todayLog = pomodoroLogs.find(l => l.date === todayStr);

  useEffect(() => {
    if (running) {
      timerRef.current = setInterval(() => {
        setSeconds(s => {
          if (s <= 1) {
            if (timerRef.current) clearInterval(timerRef.current);
            setRunning(false);
            recordPomodoroSession(pomodoroSettings.focusMinutes, todayStr);
            toast.success(t('dash.focusDoneShortToast'));
            return pomodoroSettings.focusMinutes * 60;
          }
          return s - 1;
        });
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [running, pomodoroSettings.focusMinutes, recordPomodoroSession, todayStr, t]);

  const fmt = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <section className="rounded-2xl border border-border bg-card px-5 py-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="font-mono text-xl font-semibold tabular-nums text-foreground">
          {fmt}
        </span>
        <span className="text-xs text-muted-foreground font-mono tabular-nums">
          {t('dash.sessionsToday', { count: todayLog?.completedSessions || 0, min: todayLog?.focusMinutes || 0 })}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setRunning(r => !r)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-white transition-colors ${
            running ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'
          }`}
        >
          {running ? <Pause size={13} /> : <Play size={13} />}
          <span>{running ? t('dash.pauseBtn') : t('dash.startBtn')}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setSeconds(pomodoroSettings.focusMinutes * 60);
          }}
          className="rounded-lg border border-border p-1.5 text-muted-foreground hover:text-foreground"
          aria-label={t('common.reset')}
        >
          <RotateCcw size={14} />
        </button>
      </div>
    </section>
  );
}

// ── Week View ────────────────────────────────────────────────────────────────

function WeekView({
  activeDate,
  tasks,
  events,
  externalEvents,
  dateLocale,
  t,
  onSelectDay,
}: {
  activeDate: Date;
  tasks: Task[];
  events: CalendarEvent[];
  externalEvents: ExternalCalendarEvent[];
  dateLocale: Locale;
  t: TranslateFn;
  onSelectDay: (d: Date) => void;
}) {
  const weekStart = startOfWeek(activeDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }).map((_, i) => addDays(weekStart, i));
  const todayStr = toDateStr();

  return (
    <div className="rounded-2xl border border-border bg-card divide-y divide-border/80 shadow-xs overflow-hidden">
      {weekDays.map(day => {
        const dStr = toDateStr(day);
        const dTasks = tasks.filter(tk => tk.date === dStr);
        const dEvents = events.filter(ev => eventMatchesDate(ev, dStr));
        const dExt = externalEvents.filter(ev => ev.date === dStr);
        const isToday = dStr === todayStr;
        return (
          <div key={dStr} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => onSelectDay(day)}
              className="w-full sm:w-28 shrink-0 text-left flex sm:block items-center justify-between gap-2"
            >
              <p className={`text-xs font-semibold capitalize ${isToday ? 'text-primary-ink' : 'text-foreground'}`}>
                {format(day, 'eee, d MMM', { locale: dateLocale })}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-muted-foreground">
                {dTasks.length + dEvents.length + dExt.length}
              </p>
            </button>
            <div className="flex-1 min-w-0 space-y-1">
              {dTasks.length === 0 && dEvents.length === 0 && dExt.length === 0 ? (
                <p className="text-xs text-muted-foreground">—</p>
              ) : (
                <>
                  {dEvents.map(ev => (
                    <p key={ev.id} className="text-xs text-muted-foreground truncate">
                      <span className={`inline-block h-1.5 w-1.5 rounded-full mr-1.5 ${EVENT_DOT_COLORS[ev.color]}`} />
                      {ev.time ? `${ev.time} ` : ''}{ev.title}
                    </p>
                  ))}
                  {dExt.map(ext => (
                    <p key={ext.id} className="text-xs text-muted-foreground truncate">
                      <span
                        className="inline-block h-1.5 w-1.5 rounded-full mr-1.5"
                        style={{ backgroundColor: ext.color || 'var(--primary)' }}
                      />
                      <span
                        className={`text-[10px] font-semibold mr-1 ${
                          ext.source === 'teams'
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : ext.source === 'google'
                              ? 'text-sky-600 dark:text-sky-400'
                              : 'text-teal-600 dark:text-teal-400'
                        }`}
                      >
                        [{ext.source === 'teams' ? 'Teams' : ext.source === 'google' ? 'Google' : 'iCal'}]
                      </span>
                      {ext.time ? `${ext.time} ` : ''}{ext.title}
                    </p>
                  ))}
                  {dTasks.map(tk => (
                    <p key={tk.id} className={`text-xs truncate ${tk.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                      <span className={tk.completed ? 'text-emerald-600 dark:text-emerald-400' : 'text-sky-600 dark:text-sky-400'}>
                        {tk.completed ? '✓ ' : '· '}
                      </span>
                      {tk.title}
                    </p>
                  ))}
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Month View ───────────────────────────────────────────────────────────────

function MonthView({
  month,
  tasks,
  events,
  externalEvents,
  weekdaysMonSun,
  t,
  onSelectDay,
}: {
  month: Date;
  tasks: Task[];
  events: CalendarEvent[];
  externalEvents: ExternalCalendarEvent[];
  weekdaysMonSun: string[];
  t: TranslateFn;
  onSelectDay: (d: Date) => void;
}) {
  const monthStart = startOfMonth(month);
  const monthEnd = endOfMonth(month);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const calDays = eachDayOfInterval({ start: calStart, end: calEnd });

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-xs max-w-2xl mx-auto">
      <div className="grid grid-cols-7 mb-2">
        {weekdaysMonSun.map((d, idx) => (
          <div key={idx} className="text-center text-[11px] font-medium text-muted-foreground uppercase py-1">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {calDays.map(day => {
          const isCurrentMonth = day.getMonth() === month.getMonth();
          const isToday = isSameDay(day, new Date());
          const dateStr = toDateStr(day);
          const dayTasks = tasks.filter(tk => tk.date === dateStr);
          const dayEvs = events.filter(event => eventMatchesDate(event, dateStr));
          const dayExt = externalEvents.filter(ext => ext.date === dateStr);
          const totalItems = dayTasks.length + dayEvs.length + dayExt.length;
          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDay(day)}
              className={`aspect-square flex flex-col items-center justify-center rounded-xl transition-colors ${
                !isCurrentMonth ? 'opacity-30' : ''
              } ${
                isToday
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-muted/60 text-foreground'
              }`}
            >
              <span className="text-xs font-semibold font-mono tabular-nums">{format(day, 'd')}</span>
              {totalItems > 0 && (
                <span className={`text-[10px] font-mono tabular-nums ${isToday ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
                  {totalItems}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

type Locale = ReturnType<typeof useLanguage>['dateLocale'];
