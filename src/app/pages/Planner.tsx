import { useState, useMemo } from "react";
import { useNavigate } from "react-router";
import { format, addDays, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, startOfWeek, endOfWeek, getQuarter } from "date-fns";
import type { Locale } from "date-fns";
import {
  Clock, FileText, CheckCircle2, Circle, Flame, ChevronLeft, ChevronRight,
  Trash2, Sun, Sunset, Moon, Sunrise, CalendarPlus, Plus, PartyPopper, Repeat, Sparkles, Loader2, Check, Pencil, ShieldCheck
} from "lucide-react";
import { toast } from "sonner";
import { Modal } from "../components/Modal";
import { HelpTip } from "../components/HelpTip";
import { WorkspaceModeSwitch } from "../components/WorkspaceModeSwitch";
import {
  useAppContext, eventMatchesDate, isEventCompletedOnDate, type Task, type CalendarEvent, type EventRecurrence
} from "../context/AppContext";
import { useLanguage, type TranslateFn } from "../i18n/LanguageContext";
import { buildFopDeadlineLabels, getLocalizedDateUnits } from "../i18n/helpers";
import { Watermark } from "../components/Watermark";
import { toDateStr } from '../utils/date';
import { generateDaySummaryNote, generatePlannerOptimization, type PlannerOptimizationResult } from '../ai/nexosAi';
import { generateFopTaxDeadlines, matchesGoalScope, type FopTaxDeadline } from '../utils/fop';

type ViewMode = 'day' | 'week' | 'month' | 'year';

// ── Day phase config ──────────────────────────────────────────────────────────
const DAY_PHASES = [
  { id: 'morning',   labelKey: 'planner.phaseMorning',   range: '06:00–12:00', startH: 6,  endH: 12, icon: Sunrise,  color: 'text-amber-500',  bg: 'bg-amber-50 dark:bg-amber-900/10',   border: 'border-amber-200 dark:border-amber-800/30' },
  { id: 'afternoon', labelKey: 'planner.phaseAfternoon', range: '12:00–17:00', startH: 12, endH: 17, icon: Sun,      color: 'text-blue-500',   bg: 'bg-blue-50 dark:bg-blue-900/10',     border: 'border-blue-200 dark:border-blue-800/30' },
  { id: 'evening',   labelKey: 'planner.phaseEvening',   range: '17:00–21:00', startH: 17, endH: 21, icon: Sunset,   color: 'text-orange-500', bg: 'bg-orange-50 dark:bg-orange-900/10', border: 'border-orange-200 dark:border-orange-800/30' },
  { id: 'night',     labelKey: 'planner.phaseNight',     range: '21:00–06:00', startH: 21, endH: 30, icon: Moon,     color: 'text-indigo-500', bg: 'bg-indigo-50 dark:bg-indigo-900/10', border: 'border-indigo-200 dark:border-indigo-800/30' },
];

const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];
const EVENT_COLORS = {
  blue: 'bg-blue-500',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  purple: 'bg-purple-500',
  rose: 'bg-rose-500',
} as const;

const TIME_SLOTS = Array.from({ length: 33 }).map((_, i) => {
  const totalMinutes = 6 * 60 + i * 30;
  const h = Math.floor(totalMinutes / 60).toString().padStart(2, '0');
  const m = (totalMinutes % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
});

function getCurrentPhase() {
  const h = new Date().getHours();
  if (h >= 6  && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}

function getCurrentTimeMinutes() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function getNowTimeStr() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function timeToMinutes(t: string) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

const WEEKDAY_NUMS = [1, 2, 3, 4, 5, 6, 0];

function formatRecurrenceLabel(
  ev: Pick<CalendarEvent, 'recurrence' | 'repeatIntervalDays' | 'repeatDaysOfWeek' | 'isHoliday'>,
  weekdaysMonSun: string[],
  t: TranslateFn,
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

export function Planner() {
  const {
    tasks, toggleTask, completeTaskWithTime, addTask, removeTask, habits,
    calendarEvents, addCalendarEvent, updateCalendarEvent, toggleCalendarEvent, removeCalendarEvent,
    strategicGoals, transactions, pomodoroLogs,
    dayNotes, addDayNote, removeDayNote, upsertDailySummaryNote,
    userProfile, toggleFopDeadline, workspaceMode,
  } = useAppContext();
  const { t, dateLocale } = useLanguage();
  const navigate = useNavigate();
  const { weekdaysMonSun, monthsShort } = useMemo(() => getLocalizedDateUnits(dateLocale), [dateLocale]);

  const [viewMode, setViewMode] = useState<ViewMode>('day');
  const [activeDate, setActiveDate] = useState(new Date());
  const [addModal, setAddModal] = useState(false);
  const [aiPlanOpen, setAiPlanOpen] = useState(false);
  const [aiPlanLoading, setAiPlanLoading] = useState(false);
  const [aiPlanError, setAiPlanError] = useState('');
  const [aiPlanResult, setAiPlanResult] = useState<PlannerOptimizationResult | null>(null);
  const [noteInputTitle, setNoteInputTitle] = useState('');
  const [noteInputContent, setNoteInputContent] = useState('');
  const [daySummaryLoading, setDaySummaryLoading] = useState(false);
  const [taskDetailModal, setTaskDetailModal] = useState<Task | null>(null);
  const [confirmCompleteTask, setConfirmCompleteTask] = useState<Task | null>(null);
  const [confirmTime, setConfirmTime] = useState('09:00');
  const [confirmDuration, setConfirmDuration] = useState(30);

  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [eventModal, setEventModal] = useState(false);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [newEvent, setNewEvent] = useState({
    title: "",
    date: toDateStr(),
    time: "10:00",
    endTime: "11:00",
    description: "",
    color: "blue" as 'blue' | 'emerald' | 'amber' | 'purple' | 'rose',
    recurrence: 'none' as EventRecurrence,
    repeatIntervalDays: 2,
    repeatDaysOfWeek: [1, 3, 5] as number[],
    repeatUntil: "",
    isHoliday: false,
  });
  const [newTask, setNewTask] = useState({
    title: "",
    time: "09:00",
    duration: 30,
    priority: "Medium" as "High" | "Medium" | "Low",
    desc: "",
    goalId: undefined as number | undefined,
  });

  const days = Array.from({ length: 7 }).map((_, i) => addDays(new Date(), i - 1));

  const todayStr  = toDateStr(activeDate);
  const realToday = toDateStr();
  const isViewingToday = todayStr === realToday;

  const dayTasks = tasks.filter(t => {
    if (t.date) return t.date === todayStr;
    return isViewingToday;
  });

  const currentPhaseId  = getCurrentPhase();
  const currentTimeMins = getCurrentTimeMinutes();

  const openNewEventModal = () => {
    setEditingEventId(null);
    setNewEvent({
      title: "",
      date: todayStr,
      time: "10:00",
      endTime: "11:00",
      description: "",
      color: "blue",
      recurrence: 'none',
      repeatIntervalDays: 2,
      repeatDaysOfWeek: [activeDate.getDay()],
      repeatUntil: "",
      isHoliday: false,
    });
    setEventModal(true);
  };

  const openEditEventModal = (ev: CalendarEvent) => {
    setEditingEventId(ev.id);
    setNewEvent({
      title: ev.title,
      date: ev.date,
      time: ev.time || "10:00",
      endTime: ev.endTime || "11:00",
      description: ev.description || "",
      color: ev.color || "blue",
      recurrence: ev.recurrence || 'none',
      repeatIntervalDays: ev.repeatIntervalDays || 2,
      repeatDaysOfWeek: ev.repeatDaysOfWeek && ev.repeatDaysOfWeek.length > 0 ? ev.repeatDaysOfWeek : [1, 3, 5],
      repeatUntil: ev.repeatUntil || "",
      isHoliday: Boolean(ev.isHoliday),
    });
    setSelectedEvent(null);
    setEventModal(true);
  };

  const handleAddTask = () => {
    if (!newTask.title.trim()) return;
    addTask({ ...newTask, completed: false, progress: 0, date: todayStr, deadline: todayStr });
    setNewTask({ title: "", time: "09:00", duration: 30, priority: "Medium", desc: "", goalId: undefined });
    setAddModal(false);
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
      color: newEvent.isHoliday ? 'rose' as const : newEvent.color,
      recurrence: effectiveRecurrence,
      repeatIntervalDays: effectiveRecurrence === 'every_n_days' ? Math.max(2, newEvent.repeatIntervalDays || 2) : undefined,
      repeatDaysOfWeek: effectiveRecurrence === 'weekly_days'
        ? (newEvent.repeatDaysOfWeek.length > 0 ? newEvent.repeatDaysOfWeek : [activeDate.getDay()])
        : undefined,
      repeatUntil: effectiveRecurrence !== 'none' && newEvent.repeatUntil ? newEvent.repeatUntil : undefined,
      isHoliday: newEvent.isHoliday,
      date: newEvent.date || todayStr,
    };

    if (editingEventId !== null) {
      const existing = calendarEvents.find(ev => ev.id === editingEventId);
      if (existing) {
        updateCalendarEvent({
          ...existing,
          ...payload,
        });
        toast.success(t('planner.eventUpdatedToast'));
      }
    } else {
      addCalendarEvent({
        ...payload,
        completed: false,
      });
      toast.success(payload.recurrence !== 'none' ? t('planner.eventRecurringToast') : t('planner.eventAddedToast'));
    }

    setEditingEventId(null);
    setEventModal(false);
  };

  const handleDeleteTask = (id: number) => {
    removeTask(id);
    setTaskDetailModal(null);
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

  const fopDeadlines = useMemo(() => {
    const cfg = userProfile.fopConfig;
    if (workspaceMode !== 'fop' || !cfg?.enabled || cfg.showTaxDeadlines === false) return [] as FopTaxDeadline[];
    const labels = buildFopDeadlineLabels(t, dateLocale);
    const years = Array.from(new Set([new Date().getFullYear(), activeDate.getFullYear(), currentMonth.getFullYear()]));
    const completedKeys = userProfile.completedFopDeadlines || [];
    return years.flatMap(y => generateFopTaxDeadlines(cfg, y, labels, completedKeys));
  }, [workspaceMode, userProfile.fopConfig, userProfile.completedFopDeadlines, activeDate, currentMonth, t, dateLocale]);

  const allEvents = useMemo(
    () => [...calendarEvents, ...fopDeadlines],
    [calendarEvents, fopDeadlines]
  );

  const handleToggleAnyEvent = (ev: CalendarEvent, dateStr: string) => {
    if ('isFopTaxDeadline' in ev && (ev as FopTaxDeadline).isFopTaxDeadline) {
      toggleFopDeadline((ev as FopTaxDeadline).deadlineKey);
    } else {
      toggleCalendarEvent(ev.id, dateStr);
    }
  };

  const completedToday = dayTasks.filter(t => t.completed).length;
  const dayEvents = allEvents
    .filter(event => eventMatchesDate(event, todayStr))
    .sort((a, b) => (a.isHoliday ? -1 : 0) - (b.isHoliday ? -1 : 0) || a.time.localeCompare(b.time));
  const loadPct = Math.round((dayTasks.length / 8) * 100);

  const slotTaskMap = useMemo(() => {
    const map: Record<string, Task> = {};
    for (const slot of TIME_SLOTS) {
      const slotMin = timeToMinutes(slot);
      const match = dayTasks.find(t => {
        if (!t.time) return false;
        const start = timeToMinutes(t.time);
        const end   = start + (t.duration || 30);
        return slotMin >= start && slotMin < end;
      });
      if (match) map[slot] = match;
    }
    return map;
  }, [dayTasks]);

  return (
    <div className="flex flex-col min-h-full">
      {/* Sub-header (sticky on tablet/desktop where mobile top bar is hidden) */}
      <div className="md:sticky md:top-0 z-20 bg-white/95 dark:bg-[#121212]/95 backdrop-blur-xl border-b border-gray-200/50 dark:border-gray-800 px-4 sm:px-6 pt-4 pb-3">
        <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">{t('planner.title')}</h1>
            <HelpTip
              title={t('planner.helpTitle')}
              description={t('planner.helpDesc')}
              tips={[
                t('planner.helpTip1'),
                t('planner.helpTip2'),
                t('planner.helpTip3'),
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <WorkspaceModeSwitch compact />
            <button
              onClick={async () => {
                setAiPlanOpen(true);
                setAiPlanLoading(true);
                setAiPlanError('');
                setAiPlanResult(null);
                try {
                  const backlog = tasks.filter(tk => !tk.completed && tk.date !== todayStr);
                  const res = await generatePlannerOptimization({
                    dateStr: todayStr,
                    dayTasks,
                    dayEvents,
                    backlogTasks: backlog,
                    strategicGoals,
                    dayNotes,
                  });
                  setAiPlanResult(res);
                } catch (err) {
                  setAiPlanError(err instanceof Error ? err.message : t('planner.aiPlanErrToast'));
                } finally {
                  setAiPlanLoading(false);
                }
              }}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/40 dark:bg-indigo-900/20 dark:text-indigo-300"
            >
              <Sparkles size={13} /> {t('planner.aiPlanBtn')}
            </button>
            <button onClick={openNewEventModal} className="flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-[11px] font-bold text-white hover:bg-blue-700">
              <CalendarPlus size={14} /> {t('planner.eventHolidayBtn')}
            </button>
            <div className="flex items-center gap-1.5 bg-blue-50 dark:bg-blue-900/20 px-3 py-1 rounded-full">
              <CheckCircle2 size={12} className="text-blue-600 dark:text-blue-400" />
              <span className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wider">{completedToday}/{dayTasks.length}</span>
            </div>
          </div>
        </div>

        {/* View Switcher */}
        <div className="flex bg-gray-100 dark:bg-gray-800 p-1 rounded-xl mb-3">
          {(['day', 'week', 'month', 'year'] as ViewMode[]).map(v => (
            <ViewTab key={v} active={viewMode === v} onClick={() => setViewMode(v)}
              label={v === 'day' ? t('planner.day') : v === 'week' ? t('planner.week') : v === 'month' ? t('planner.month') : t('planner.year')} />
          ))}
        </div>

        {/* Day Picker */}
        {viewMode === 'day' && (
          <div className="grid grid-cols-7 gap-1 sm:gap-2 pb-1">
            {days.map((date, i) => {
              const isActive = isSameDay(date, activeDate);
              const isToday  = isSameDay(date, new Date());
              const dateStr  = toDateStr(date);
              const hasTasks = tasks.some(t => t.date === dateStr);
              const hasHoliday = allEvents.some(ev => ev.isHoliday && eventMatchesDate(ev, dateStr));
              const hasFopDeadline = fopDeadlines.some(ev => eventMatchesDate(ev, dateStr));
              const hasRecurring = allEvents.some(ev => !ev.isHoliday && ev.recurrence && ev.recurrence !== 'none' && eventMatchesDate(ev, dateStr));
              return (
                <button key={i} onClick={() => setActiveDate(date)}
                  className={`flex flex-col items-center justify-center h-[58px] rounded-2xl border transition-all ${
                    isActive ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 border-transparent shadow-lg' : 'bg-white dark:bg-gray-800 text-gray-500 border-gray-100 dark:border-gray-700'
                  }`}>
                  <span className="text-[9px] uppercase font-bold opacity-60">{format(date, 'eee', { locale: dateLocale })}</span>
                  <span className="text-base sm:text-lg font-bold">{format(date, 'd')}</span>
                  <div className="flex items-center gap-0.5 mt-0.5">
                    {hasTasks && <div className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-blue-400' : 'bg-blue-500'}`} />}
                    {hasFopDeadline && <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />}
                    {hasRecurring && <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />}
                    {hasHoliday && <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />}
                    {isToday && !hasTasks && !hasHoliday && !hasRecurring && !hasFopDeadline && <div className="w-1 h-1 rounded-full bg-blue-300" />}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Month nav */}
        {viewMode === 'month' && (
          <div className="flex items-center justify-between">
            <button onClick={() => setCurrentMonth(m => addDays(startOfMonth(m), -1))} className="p-1">
              <ChevronLeft size={20} className="text-gray-500" />
            </button>
            <span className="text-sm font-bold text-gray-900 dark:text-white capitalize">
              {format(currentMonth, "LLLL yyyy", { locale: dateLocale })}
            </span>
            <button onClick={() => setCurrentMonth(m => addDays(endOfMonth(m), 1))} className="p-1">
              <ChevronRight size={20} className="text-gray-500" />
            </button>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 px-4 sm:px-6 py-4 space-y-4 pb-6 md:pb-8">

        {/* ── DAY VIEW */}
        {viewMode === 'day' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left / Timeline Column */}
            <div className="lg:col-span-7 space-y-4">
              {/* Day Phase Indicator */}
              <DayPhaseIndicator isViewingToday={isViewingToday} currentPhaseId={currentPhaseId} t={t} />

              {/* Load Indicator */}
              <div className="flex items-center gap-3 bg-blue-50 dark:bg-blue-900/10 p-3 rounded-2xl border border-blue-100 dark:border-blue-900/30">
                <div className="relative w-10 h-10 flex-shrink-0">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 40 40">
                    <circle cx="20" cy="20" r="16" fill="none" stroke="#bfdbfe" strokeWidth="4" />
                    <circle cx="20" cy="20" r="16" fill="none" stroke="#2563eb" strokeWidth="4"
                      strokeDasharray={`${(Math.min(loadPct, 100) / 100) * 100.5} 100.5`} strokeLinecap="round" />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold text-blue-800 dark:text-blue-300">{Math.min(loadPct, 100)}%</span>
                </div>
                <div>
                  <p className="text-xs font-bold text-blue-900 dark:text-blue-200 uppercase tracking-wider">
                    {t('planner.loadDate', { date: format(activeDate, 'd MMM', { locale: dateLocale }) })}
                  </p>
                  <p className="text-sm text-blue-700 dark:text-blue-400">
                    {dayTasks.length === 0 ? t('planner.free_day') : dayTasks.length > 5 ? t('planner.high_load') : t('planner.optimal_load')}
                  </p>
                </div>
              </div>

              {/* Time Blocks */}
              <div className="space-y-0.5 bg-white dark:bg-gray-800/40 rounded-[24px] p-3 border border-gray-100 dark:border-gray-800">
                {TIME_SLOTS.map((slot, idx) => {
                  const slotMin  = timeToMinutes(slot);
                  const isNow    = isViewingToday && currentTimeMins >= slotMin && currentTimeMins < slotMin + 30;
                  const isPast   = isViewingToday && currentTimeMins > slotMin + 30;
                  const task     = slotTaskMap[slot];
                  const showLabel = slot.endsWith(':00');
                  const prevSlot  = idx > 0 ? TIME_SLOTS[idx - 1] : null;
                  const isTaskStart = task && (!prevSlot || slotTaskMap[prevSlot]?.id !== task.id);

                  return (
                    <div key={slot} className="flex gap-2 items-stretch min-h-[36px]">
                      <div className="w-12 flex-shrink-0 flex items-start pt-1">
                        {showLabel && (
                          <span className={`text-[10px] font-bold ${isPast ? 'text-gray-300 dark:text-gray-700' : isNow ? 'text-blue-500' : 'text-gray-400 dark:text-gray-600'}`}>
                            {slot}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col items-center flex-shrink-0">
                        <div className={`w-px flex-1 ${showLabel ? 'bg-gray-200 dark:bg-gray-700' : 'bg-gray-100 dark:bg-gray-800'}`} />
                        {isNow && <div className="w-2.5 h-2.5 rounded-full bg-blue-500 flex-shrink-0 ring-2 ring-blue-200 dark:ring-blue-800" />}
                      </div>

                      <div className="flex-1 py-0.5">
                        {task ? (
                          isTaskStart ? (
                            <div
                              onClick={() => setTaskDetailModal(task)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={e => e.key === 'Enter' && setTaskDetailModal(task)}
                              className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer relative overflow-hidden ${
                                task.completed
                                  ? 'bg-gray-50 dark:bg-gray-800/50 border-gray-100 dark:border-gray-700/30'
                                  : task.priority === 'High'
                                    ? 'bg-rose-50 dark:bg-rose-900/10 border-rose-100 dark:border-rose-900/30'
                                    : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700/50 shadow-sm'
                              }`}
                            >
                              <div className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${task.completed ? 'bg-gray-300' : task.priority === 'High' ? 'bg-rose-500' : task.priority === 'Medium' ? 'bg-amber-400' : 'bg-blue-400'}`} />
                              <div className="pl-2 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <span className={`text-xs font-bold block truncate ${task.completed ? 'line-through text-gray-400' : 'text-gray-900 dark:text-white'}`}>
                                    {task.title}
                                  </span>
                                  <span className="text-[9px] text-gray-400 dark:text-gray-500 flex items-center gap-1 mt-0.5">
                                    <Clock size={8} />
                                    {task.time} · {task.duration || 30} {t('common.min')}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={e => { e.stopPropagation(); requestTaskToggle(task); }}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-bold flex-shrink-0 transition-colors ${
                                    task.completed
                                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20'
                                      : 'bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400'
                                  }`}
                                >
                                  {task.completed ? `✓ ${t('common.completed')}` : '✓'}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className={`h-full min-h-[28px] rounded-r-xl ml-1 opacity-20 ${task.priority === 'High' ? 'bg-rose-400' : task.priority === 'Medium' ? 'bg-amber-300' : 'bg-blue-300'}`} />
                          )
                        ) : (
                          <button
                            onClick={() => { setNewTask(p => ({ ...p, time: slot })); setAddModal(true); }}
                            className={`w-full h-[28px] rounded-xl border border-dashed transition-colors ${
                              isNow
                                ? 'border-blue-300 dark:border-blue-700 bg-blue-50/50 dark:bg-blue-900/10'
                                : 'border-gray-150 dark:border-gray-800/50 hover:bg-gray-50 dark:hover:bg-gray-800/30 hover:border-gray-200 dark:hover:border-gray-700'
                            }`}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Events of the Day + Notes */}
            <div className="lg:col-span-5 space-y-4">
              {/* Day Events & Holidays */}
              <section className="rounded-[22px] border border-purple-100 bg-purple-50/70 p-4 dark:border-purple-900/30 dark:bg-purple-900/10">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-gray-900 dark:text-white">{t('planner.eventsTodayTitle')}</h3>
                      <p className="text-[10px] text-gray-500">
                        {t('planner.eventsDoneRatio', { done: dayEvents.filter(ev => isEventCompletedOnDate(ev, todayStr)).length, total: dayEvents.length })}
                      </p>
                    </div>
                    <HelpTip
                      title={t('planner.eventsHelpTitle')}
                      description={t('planner.eventsHelpDesc')}
                      tips={[
                        t('planner.eventsHelpTip1'),
                        t('planner.eventsHelpTip2'),
                      ]}
                    />
                  </div>
                  <button onClick={openNewEventModal} className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-purple-600 shadow-sm dark:bg-gray-800" aria-label={t('planner.addEvent')}>
                    <Plus size={16} />
                  </button>
                </div>
                {dayEvents.length === 0 ? (
                  <button onClick={openNewEventModal} className="w-full rounded-xl border border-dashed border-purple-200 py-4 text-xs font-bold text-purple-600 dark:border-purple-800">
                    {t('planner.emptyEventsBtn')}
                  </button>
                ) : (
                  <div className="space-y-2">
                    {dayEvents.map(event => {
                      const done = isEventCompletedOnDate(event, todayStr);
                      const isRecurring = event.recurrence && event.recurrence !== 'none';
                      const isFopDl = 'isFopTaxDeadline' in event && Boolean((event as FopTaxDeadline).isFopTaxDeadline);
                      return (
                        <div key={event.id} className="flex w-full items-center gap-2.5 rounded-xl bg-white p-3 dark:bg-gray-800 shadow-xs">
                          <button
                            type="button"
                            onClick={() => handleToggleAnyEvent(event, todayStr)}
                            aria-label={done ? t('planner.markUndoneEvent') : t('planner.markDoneEvent')}
                            className={`shrink-0 transition-colors ${done ? 'text-emerald-500' : 'text-gray-300 hover:text-purple-500'}`}
                          >
                            {done ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                          </button>
                          <div className={`h-9 w-1 rounded-full shrink-0 ${EVENT_COLORS[event.color]}`} />
                          <button
                            type="button"
                            onClick={() => setSelectedEvent(event)}
                            className="flex-1 min-w-0 text-left"
                          >
                            <div className="flex items-center gap-1.5">
                              {event.isHoliday && <PartyPopper size={13} className="shrink-0 text-rose-500" />}
                              {isFopDl && <ShieldCheck size={13} className="shrink-0 text-amber-500" />}
                              <p className={`text-sm font-bold truncate ${done ? 'line-through text-gray-400' : 'text-gray-900 dark:text-white'}`}>
                                {event.title}
                              </p>
                            </div>
                            <p className="text-[10px] text-gray-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                              {!event.isHoliday && (
                                <span>{event.time}{event.endTime ? `–${event.endTime}` : ''}</span>
                              )}
                              {isFopDl && (
                                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                                  {t('fop.txTaxBadge')}
                                </span>
                              )}
                              {isRecurring && (
                                <span className={`inline-flex items-center gap-1 font-semibold ${event.isHoliday ? 'text-rose-500' : 'text-purple-600 dark:text-purple-400'}`}>
                                  <Repeat size={10} /> {formatRecurrenceLabel(event, weekdaysMonSun, t)}
                                </span>
                              )}
                            </p>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Daily Notes & AI Summary */}
              <div className="space-y-3">
                <div className="bg-amber-50 dark:bg-amber-900/10 rounded-[24px] p-4 border border-amber-100 dark:border-amber-900/30">
                  <div className="flex items-center justify-between mb-3 text-amber-700 dark:text-amber-500">
                    <div className="flex items-center gap-2">
                      <FileText size={16} />
                      <h3 className="font-bold text-sm uppercase tracking-wider">{t('planner.daily_notes')}</h3>
                    </div>
                    <span className="text-[10px] font-bold opacity-75">
                      {t('planner.notesCountSuffix', { count: dayNotes.filter(n => n.date === todayStr && n.source !== 'ai-summary').length })}
                    </span>
                  </div>
                  <div className="space-y-2 mb-3">
                    {dayNotes
                      .filter(n => n.date === todayStr && n.source !== 'ai-summary')
                      .map(n => (
                        <div key={n.id} className="rounded-xl bg-white/80 dark:bg-black/25 p-2.5 text-xs">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-bold text-gray-900 dark:text-white">
                              {n.source === 'photo-note' ? '📷 ' : '📝 '}{n.title}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeDayNote(n.id)}
                              className="text-gray-400 hover:text-rose-500"
                              aria-label={t('common.delete')}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <p className="whitespace-pre-wrap text-[11px] text-gray-700 dark:text-gray-300">{n.content}</p>
                        </div>
                      ))}
                  </div>
                  <input
                    value={noteInputTitle}
                    onChange={e => setNoteInputTitle(e.target.value)}
                    placeholder={t('planner.noteOptTitlePh')}
                    className="mb-2 w-full bg-white/70 dark:bg-black/20 rounded-xl px-3 py-2 text-xs text-gray-800 dark:text-gray-200 focus:outline-none"
                  />
                  <textarea
                    value={noteInputContent}
                    onChange={e => setNoteInputContent(e.target.value)}
                    className="w-full bg-white/70 dark:bg-black/20 rounded-xl p-3 text-sm text-gray-800 dark:text-gray-200 placeholder:text-amber-700/40 focus:outline-none focus:ring-2 focus:ring-amber-500/20 min-h-[80px] resize-none"
                    placeholder={t('planner.noteAreaPh')}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!noteInputContent.trim()) return;
                      addDayNote({
                        title: noteInputTitle.trim() || t('planner.noteFallbackTitle', { date: todayStr }),
                        content: noteInputContent.trim(),
                        date: todayStr,
                        source: 'manual',
                      });
                      setNoteInputTitle('');
                      setNoteInputContent('');
                      toast.success(t('planner.noteSavedToast'));
                    }}
                    className="mt-2 w-full rounded-xl bg-amber-600 py-2 text-xs font-bold text-white hover:bg-amber-700"
                  >
                    {t('dash.saveNoteBtn')}
                  </button>
                </div>

                <div className="bg-indigo-50 dark:bg-indigo-900/10 rounded-[24px] p-4 border border-indigo-100 dark:border-indigo-900/30">
                  <div className="flex items-center justify-between gap-2 mb-3 text-indigo-700 dark:text-indigo-400">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={16} />
                      <h3 className="font-bold text-sm uppercase tracking-wider">{t('planner.aiSummaryHeading')}</h3>
                    </div>
                    <button
                      type="button"
                      disabled={daySummaryLoading}
                      onClick={async () => {
                        setDaySummaryLoading(true);
                        try {
                          const res = await generateDaySummaryNote({
                            dateStr: todayStr,
                            tasks,
                            habits,
                            transactions,
                            calendarEvents,
                            pomodoroLog: pomodoroLogs.find(l => l.date === todayStr),
                            strategicGoals,
                            existingNotesForDay: dayNotes.filter(n => n.date === todayStr),
                          });
                          upsertDailySummaryNote(todayStr, {
                            title: res.title,
                            content: res.content,
                            mood: res.mood,
                            highlights: res.highlights,
                            nextDayFocus: res.nextDayFocus,
                            source: 'ai-summary',
                          });
                          toast.success(t('dash.daySummaryDoneToast'));
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : t('dash.summaryErrToast'));
                        } finally {
                          setDaySummaryLoading(false);
                        }
                      }}
                      className="flex items-center gap-1 rounded-xl bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {daySummaryLoading ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                      {t('planner.summarizeBtn')}
                    </button>
                  </div>
                  {(() => {
                    const summaryNote = dayNotes.find(n => n.date === todayStr && n.source === 'ai-summary');
                    if (!summaryNote) {
                      return (
                        <p className="rounded-xl bg-white/60 dark:bg-black/20 p-3 text-xs text-indigo-900/70 dark:text-indigo-200/70">
                          {t('planner.summaryEmptyHint', { date: todayStr })}
                        </p>
                      );
                    }
                    return (
                      <div className="space-y-2 rounded-xl bg-white/80 dark:bg-black/25 p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-indigo-900 dark:text-indigo-200">
                            {summaryNote.mood ? `${summaryNote.mood} ` : ''}{summaryNote.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeDayNote(summaryNote.id)}
                            className="text-gray-400 hover:text-rose-500"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                        <p className="leading-relaxed text-gray-700 dark:text-gray-300">{summaryNote.content}</p>
                        {summaryNote.highlights && summaryNote.highlights.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {summaryNote.highlights.map((h, i) => (
                              <span key={i} className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                                ✓ {h}
                              </span>
                            ))}
                          </div>
                        )}
                        {summaryNote.nextDayFocus && summaryNote.nextDayFocus.length > 0 && (
                          <p className="text-[11px] text-indigo-700 dark:text-indigo-300">
                            <b>{t('planner.nextDayFocusLabel')}:</b> {summaryNote.nextDayFocus.join(' · ')}
                          </p>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── WEEK VIEW */}
        {viewMode === 'week' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7">
              <WeekView tasks={tasks} events={allEvents} dateLocale={dateLocale} weekdaysMonSun={weekdaysMonSun} t={t} onSelectDay={(d) => { setActiveDate(d); setViewMode('day'); }} />
            </div>
            <section className="lg:col-span-5">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3 uppercase tracking-wider">{t('planner.habits_week')}</h3>
              <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-4 space-y-3">
                {habits.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-4">{t('dashboard.no_habits')}</p>
                ) : habits.map(h => (
                  <div key={h.id} className="flex items-center gap-3">
                    <span className="text-xl w-8 text-center">{h.icon}</span>
                    <div className="flex-1">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-sm font-bold text-gray-800 dark:text-gray-200">{h.name}</span>
                        <span className="flex items-center gap-1 text-[11px] font-bold text-amber-500"><Flame size={10} />{h.streak}{t('common.daysShort')}</span>
                      </div>
                      <div className="flex gap-1">
                        {h.history.map((done, i) => (
                          <div key={i} className={`flex-1 h-2 rounded-full ${done ? 'bg-blue-500' : 'bg-gray-100 dark:bg-gray-700'}`} />
                        ))}
                        <div className={`flex-1 h-2 rounded-full ${h.completedToday ? 'bg-blue-600' : 'bg-gray-100 dark:bg-gray-700'} ring-1 ring-blue-400`} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ── MONTH VIEW */}
        {viewMode === 'month' && (
          <MonthView month={currentMonth} tasks={tasks} events={allEvents} weekdaysMonSun={weekdaysMonSun} t={t} onSelectDay={(d) => { setActiveDate(d); setViewMode('day'); }} />
        )}

        {/* ── YEAR VIEW */}
        {viewMode === 'year' && <YearView tasks={tasks} events={allEvents} monthsShort={monthsShort} t={t} onSelectDay={(d) => { setActiveDate(d); setViewMode('day'); }} />}

        <Watermark />
      </div>

      {/* Add Task Modal */}
      <Modal isOpen={addModal} onClose={() => setAddModal(false)} title={t('planner.add_task')}>
        <div className="space-y-4">
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">{t('planner.task_name')}</label>
            <input
              className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
              placeholder={t('dashboard.task_title')}
              value={newTask.title}
              onChange={e => setNewTask(p => ({ ...p, title: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && handleAddTask()}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">{t('planner.startTime')}</label>
              <input
                type="time"
                className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none text-gray-900 dark:text-white"
                value={newTask.time}
                onChange={e => setNewTask(p => ({ ...p, time: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">{t('dashboard.task_priority')}</label>
              <select
                className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none text-gray-900 dark:text-white"
                value={newTask.priority}
                onChange={e => setNewTask(p => ({ ...p, priority: e.target.value as "High" | "Medium" | "Low" }))}>
                <option value="High">{t('common.high')} 🔴</option>
                <option value="Medium">{t('common.medium')} 🟡</option>
                <option value="Low">{t('common.low')} 🟢</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block flex items-center gap-1.5">
              <Clock size={12} /> {t('planner.durationLabel')}
            </label>
            <div className="flex gap-2 flex-wrap mb-2">
              {DURATION_OPTIONS.map(d => (
                <button
                  key={d}
                  onClick={() => setNewTask(p => ({ ...p, duration: d }))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    newTask.duration === d
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`}
                >
                  {d < 60 ? `${d} ${t('common.min')}` : `${d / 60} ${t('dash.hoursShort')}`}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-500 flex-shrink-0">{t('planner.customDuration')}</label>
              <div className="flex items-center gap-1 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 flex-1">
                <input
                  type="number"
                  min={5}
                  max={480}
                  step={5}
                  className="w-16 bg-transparent outline-none text-sm font-bold text-gray-900 dark:text-white"
                  value={newTask.duration}
                  onChange={e => setNewTask(p => ({ ...p, duration: Math.max(5, Math.min(480, Number(e.target.value))) }))}
                />
                <span className="text-xs text-gray-400">{t('common.min')}</span>
              </div>
            </div>
          </div>

          {strategicGoals.length > 0 && (
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">{t('hub.goalLinkLabel')}</label>
              <select
                value={newTask.goalId ?? ''}
                onChange={e => setNewTask(p => ({ ...p, goalId: e.target.value ? Number(e.target.value) : undefined }))}
                className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none text-sm text-gray-900 dark:text-white"
              >
                <option value="">{t('hub.noGoalOption')}</option>
                {strategicGoals.filter(g => matchesGoalScope(g, workspaceMode)).map(g => (
                  <option key={g.id} value={g.id}>🎯 {g.title}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">{t('planner.description')}</label>
            <textarea
              className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none min-h-[70px] resize-none text-gray-900 dark:text-white"
              placeholder={t('planner.details')}
              value={newTask.desc}
              onChange={e => setNewTask(p => ({ ...p, desc: e.target.value }))}
            />
          </div>
          <button onClick={handleAddTask} className="w-full py-3.5 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-colors">
            {t('planner.add_task')}
          </button>
        </div>
      </Modal>

      {/* Task Detail Modal */}
      <Modal isOpen={!!taskDetailModal} onClose={() => setTaskDetailModal(null)} title={taskDetailModal?.title || ""}>
        {taskDetailModal && (
          <div className="space-y-4">
            <div className="flex gap-2 flex-wrap">
              <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${taskDetailModal.completed ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'}`}>
                {taskDetailModal.completed ? `✓ ${t('common.completed')}` : t('common.in_progress')}
              </span>
              {taskDetailModal.priority && (
                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${taskDetailModal.priority === 'High' ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'}`}>
                  {taskDetailModal.priority === 'High' ? t('common.high') : taskDetailModal.priority === 'Medium' ? t('common.medium') : t('common.low')}
                </span>
              )}
              {taskDetailModal.time && (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 flex items-center gap-1">
                  <Clock size={10} /> {taskDetailModal.time} · {taskDetailModal.duration || 30} {t('common.min')}
                </span>
              )}
              {taskDetailModal.deadline && <span className="px-3 py-1 rounded-full text-xs font-bold bg-purple-50 text-purple-700">{t('dash.deadlineBadge', { val: taskDetailModal.deadline })}</span>}
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 p-4 rounded-2xl leading-relaxed">{taskDetailModal.desc || t('planner.noDesc')}</p>
            <div>
              <div className="flex justify-between text-xs font-bold text-gray-500 mb-2 uppercase">
                <span>{t('strategy.progress')}</span><span>{taskDetailModal.progress}%</span>
              </div>
              <div className="h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                <div className="h-full bg-blue-600 rounded-full" style={{ width: `${taskDetailModal.progress}%` }} />
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  const target = taskDetailModal;
                  setTaskDetailModal(null);
                  requestTaskToggle(target);
                }}
                className={`flex-1 py-3.5 font-bold rounded-xl ${taskDetailModal.completed ? 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
              >
                {taskDetailModal.completed ? t('dashboard.cancel_done') : t('dashboard.mark_done')}
              </button>
              <button
                onClick={() => handleDeleteTask(taskDetailModal.id)}
                className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-500 flex items-center justify-center hover:bg-rose-100 transition-colors flex-shrink-0"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Confirm Task Execution Time Modal (#25) */}
      <Modal isOpen={!!confirmCompleteTask} onClose={() => setConfirmCompleteTask(null)} title={t('planner.completionModalTitle')}>
        {confirmCompleteTask && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-blue-50 p-3.5 dark:bg-blue-900/20">
              <p className="text-xs font-bold text-blue-800 dark:text-blue-200 mb-0.5">{confirmCompleteTask.title}</p>
              <p className="text-[11px] text-blue-600 dark:text-blue-300">{t('planner.confirmCompleteHint')}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                {t('planner.execTimeLabel')}
                <input
                  type="time"
                  value={confirmTime}
                  onChange={e => setConfirmTime(e.target.value)}
                  className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 text-sm font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
                />
              </label>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                {t('planner.block_duration')}
                <input
                  type="number"
                  min={5}
                  max={480}
                  step={5}
                  value={confirmDuration}
                  onChange={e => setConfirmDuration(Math.max(5, Number(e.target.value) || 5))}
                  className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 text-sm font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
                />
              </label>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmCompleteTask(null)}
                className="flex-1 rounded-xl bg-gray-100 py-3 text-sm font-bold text-gray-700 dark:bg-gray-700 dark:text-gray-200"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={submitConfirmedCompletion}
                className="flex-1 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700"
              >
                {t('planner.confirmCheckBtn')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* New / Edit Event & Recurring Schedule Modal */}
      <Modal
        isOpen={eventModal}
        onClose={() => { setEventModal(false); setEditingEventId(null); }}
        title={editingEventId !== null ? t('planner.editEventTitle') : t('planner.newEventScheduleTitle')}
        size="lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
            <label className="text-xs font-bold text-gray-500">
              {t('planner.startDateLabel')}
              <input
                type="date"
                value={newEvent.date}
                onChange={e => setNewEvent(c => ({ ...c, date: e.target.value }))}
                className="mt-1 w-full min-w-0 rounded-xl bg-gray-50 p-2.5 text-xs font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
              />
            </label>
            <button
              type="button"
              onClick={() => setNewEvent(c => ({ ...c, isHoliday: !c.isHoliday, recurrence: !c.isHoliday ? 'yearly' : 'none' }))}
              className={`mt-4 flex min-h-[42px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-all ${
                newEvent.isHoliday
                  ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-900/20 dark:text-rose-300'
                  : 'border-gray-200 bg-gray-50 text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300'
              }`}
            >
              <span className="flex items-center gap-1.5 text-xs font-bold">
                <PartyPopper size={15} /> {t('planner.holidayBtn')}
              </span>
              <span className="text-[10px] font-black uppercase">{newEvent.isHoliday ? t('common.yes') : t('common.no')}</span>
            </button>
          </div>

          <input
            autoFocus
            value={newEvent.title}
            onChange={event => setNewEvent(current => ({ ...current, title: event.target.value }))}
            placeholder={newEvent.isHoliday ? t('planner.holidayPh') : t('planner.regularEventPh')}
            className="w-full rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800 dark:text-white"
          />

          {!newEvent.isHoliday && (
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-bold text-gray-500">{t('planner.startTime')}<input type="time" value={newEvent.time} onChange={event => setNewEvent(current => ({ ...current, time: event.target.value }))} className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800 dark:text-white" /></label>
              <label className="text-xs font-bold text-gray-500">{t('planner.endTime')}<input type="time" value={newEvent.endTime} onChange={event => setNewEvent(current => ({ ...current, endTime: event.target.value }))} className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800 dark:text-white" /></label>
            </div>
          )}

          {/* Periodic Recurrence Selector */}
          <div className="space-y-2.5 rounded-2xl border border-purple-100 bg-purple-50/50 p-3 dark:border-purple-900/30 dark:bg-purple-900/10">
            <label className="flex items-center gap-1.5 text-xs font-bold text-purple-900 dark:text-purple-200">
              <Repeat size={14} /> {t('planner.recurrenceLabel')}
            </label>
            <select
              value={newEvent.recurrence}
              onChange={e => setNewEvent(c => ({ ...c, recurrence: e.target.value as EventRecurrence }))}
              className="w-full rounded-xl bg-white p-3 text-sm font-medium outline-none dark:bg-gray-800 dark:text-white"
            >
              <option value="none">{t('planner.recOptNone')}</option>
              <option value="daily">{t('planner.recurrenceDaily')}</option>
              <option value="every_n_days">{t('planner.recOptEveryN')}</option>
              <option value="weekly_days">{t('planner.recOptWeekly')}</option>
              <option value="monthly">{t('planner.recOptMonthly')}</option>
              <option value="yearly">{t('planner.recOptYearly')}</option>
            </select>

            {newEvent.recurrence === 'every_n_days' && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-600 dark:text-gray-300">{t('planner.repeatEveryPrefix')}</span>
                  <input
                    type="number"
                    min={2}
                    max={365}
                    value={newEvent.repeatIntervalDays}
                    onChange={e => setNewEvent(c => ({ ...c, repeatIntervalDays: Math.max(2, Number(e.target.value) || 2) }))}
                    className="w-20 rounded-xl bg-white px-3 py-2 text-center text-sm font-bold dark:bg-gray-800 dark:text-white"
                  />
                  <span className="text-xs text-gray-600 dark:text-gray-300">{t('planner.daysWord')}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { n: 2, label: t('planner.presetEvery1Day') },
                    { n: 3, label: t('planner.presetEvery2Days') },
                    { n: 4, label: t('planner.presetEvery4Days') },
                  ].map(preset => (
                    <button
                      key={preset.n}
                      type="button"
                      onClick={() => setNewEvent(c => ({ ...c, repeatIntervalDays: preset.n }))}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        newEvent.repeatIntervalDays === preset.n
                          ? 'bg-purple-600 text-white'
                          : 'bg-white text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {newEvent.recurrence === 'weekly_days' && (
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-7 gap-1">
                  {WEEKDAY_NUMS.map((dayNum, idx) => {
                    const active = newEvent.repeatDaysOfWeek.includes(dayNum);
                    return (
                      <button
                        key={dayNum}
                        type="button"
                        onClick={() =>
                          setNewEvent(c => {
                            const exists = c.repeatDaysOfWeek.includes(dayNum);
                            const next = exists
                              ? c.repeatDaysOfWeek.filter(d => d !== dayNum)
                              : [...c.repeatDaysOfWeek, dayNum];
                            return { ...c, repeatDaysOfWeek: next };
                          })
                        }
                        className={`min-h-[38px] rounded-xl text-xs font-bold transition-all ${
                          active
                            ? 'bg-purple-600 text-white shadow-xs'
                            : 'bg-white text-gray-600 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-300'
                        }`}
                      >
                        {weekdaysMonSun[idx]}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: t('planner.presetMonWedFri'), days: [1, 3, 5] },
                    { label: t('planner.presetTueThuSat'), days: [2, 4, 6] },
                    { label: t('planner.presetWeekdays'), days: [1, 2, 3, 4, 5] },
                  ].map(preset => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setNewEvent(c => ({ ...c, repeatDaysOfWeek: preset.days }))}
                      className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-purple-700 hover:bg-purple-100 dark:bg-gray-800 dark:text-purple-300"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {newEvent.recurrence !== 'none' && (
              <div className="pt-1">
                <label className="text-[11px] font-bold text-gray-500">
                  {t('planner.repeatUntilLabel')}
                  <input
                    type="date"
                    value={newEvent.repeatUntil}
                    onChange={e => setNewEvent(c => ({ ...c, repeatUntil: e.target.value }))}
                    className="mt-1 w-full rounded-xl bg-white p-2.5 text-xs font-semibold dark:bg-gray-800 dark:text-white"
                  />
                </label>
                <p className="mt-1.5 text-[11px] font-semibold text-purple-700 dark:text-purple-300">
                  {t('planner.summaryPrefix')} {formatRecurrenceLabel(newEvent, weekdaysMonSun, t)}
                  {newEvent.repeatUntil ? ` · ${t('planner.untilPrefix', { date: newEvent.repeatUntil })}` : ''}
                </p>
              </div>
            )}
          </div>

          <textarea value={newEvent.description} onChange={event => setNewEvent(current => ({ ...current, description: event.target.value }))} placeholder={t('planner.notesOrDescPh')} className="min-h-20 w-full resize-none rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800 dark:text-white" />
          <div className="flex gap-2">
            {(['blue', 'emerald', 'amber', 'purple', 'rose'] as const).map(color => (
              <button key={color} onClick={() => setNewEvent(current => ({ ...current, color }))} className={`h-9 flex-1 rounded-xl ${EVENT_COLORS[color]} ${newEvent.color === color ? 'ring-2 ring-offset-2 ring-gray-400' : ''}`} aria-label={t('planner.colorAria', { color })} />
            ))}
          </div>
          <button onClick={handleSaveEvent} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white hover:bg-blue-700">
            {editingEventId !== null
              ? t('common.saveChanges')
              : newEvent.isHoliday
                ? t('planner.addHolidayBtn')
                : t('planner.saveEventBtn')}
          </button>
        </div>
      </Modal>

      <Modal isOpen={!!selectedEvent} onClose={() => setSelectedEvent(null)} title={selectedEvent?.title || t('planner.addEvent')}>
        {selectedEvent && (() => {
          const isFopDl = 'isFopTaxDeadline' in selectedEvent && Boolean((selectedEvent as FopTaxDeadline).isFopTaxDeadline);
          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-bold text-blue-600">
                  {selectedEvent.date}{!selectedEvent.isHoliday ? ` · ${selectedEvent.time}${selectedEvent.endTime ? `–${selectedEvent.endTime}` : ''}` : ''}
                </p>
                {isFopDl && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                    <ShieldCheck size={11} /> {t('fop.txTaxBadge')}
                  </span>
                )}
                {selectedEvent.recurrence && selectedEvent.recurrence !== 'none' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-0.5 text-[11px] font-bold text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">
                    <Repeat size={11} /> {formatRecurrenceLabel(selectedEvent, weekdaysMonSun, t)}
                    {selectedEvent.repeatUntil ? ` · ${t('planner.untilPrefix', { date: selectedEvent.repeatUntil })}` : ''}
                  </span>
                )}
                {selectedEvent.isHoliday && (
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-600">
                    {t('planner.holidayTag')}
                  </span>
                )}
              </div>
              <p className="rounded-xl bg-gray-50 p-4 text-sm dark:bg-gray-800">{selectedEvent.description || t('planner.noDesc')}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => { handleToggleAnyEvent(selectedEvent, todayStr); setSelectedEvent(null); }}
                  className="flex-1 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white"
                >
                  {isEventCompletedOnDate(selectedEvent, todayStr) ? t('planner.markUndoneEvent') : t('planner.markDoneEvent')}
                </button>
                {isFopDl ? (
                  <button
                    onClick={() => { setSelectedEvent(null); navigate('/finance'); }}
                    className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-white hover:bg-amber-600"
                  >
                    <ShieldCheck size={14} /> {t('fop.payTaxBtn')}
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => openEditEventModal(selectedEvent)}
                      className="flex items-center gap-1 rounded-xl bg-gray-100 px-4 py-3 text-sm font-bold text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
                    >
                      <Pencil size={14} /> {t('common.edit')}
                    </button>
                    <button
                      onClick={() => { removeCalendarEvent(selectedEvent.id); setSelectedEvent(null); }}
                      className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-600 dark:bg-rose-900/20"
                    >
                      {t('common.delete')}
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* AI Daily Planning Modal */}
      <Modal isOpen={aiPlanOpen} onClose={() => setAiPlanOpen(false)} title={t('planner.aiPlanDateTitle', { date: todayStr })} size="lg">
        {aiPlanLoading ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Loader2 size={28} className="animate-spin text-indigo-600" />
            <p className="mt-3 text-sm font-semibold text-gray-600 dark:text-gray-300">{t('planner.aiAnalyzingSchedule')}</p>
          </div>
        ) : aiPlanError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs leading-relaxed text-rose-600 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-400">
            {aiPlanError}
          </div>
        ) : aiPlanResult ? (
          <div className="space-y-4">
            <p className="rounded-2xl bg-indigo-50 p-3 text-xs leading-relaxed text-indigo-900 dark:bg-indigo-900/20 dark:text-indigo-200">
              {aiPlanResult.summary}
            </p>

            {aiPlanResult.advice.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">{t('planner.aiAdviceTitle')}</p>
                {aiPlanResult.advice.map((tip, i) => (
                  <p key={i} className="rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                    • {tip}
                  </p>
                ))}
              </div>
            )}

            {aiPlanResult.suggestedTasks.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">{t('planner.aiSuggestedTasksTitle')}</p>
                {aiPlanResult.suggestedTasks.map((st, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 rounded-xl border border-gray-100 bg-white p-2.5 dark:border-gray-700 dark:bg-gray-800">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-gray-900 dark:text-white">{st.title}</p>
                      <p className="text-[11px] text-gray-400">{st.time} · {st.duration} {t('common.min')} · {st.priority === 'High' ? t('common.high') : st.priority === 'Medium' ? t('common.medium') : t('common.low')}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        addTask({
                          title: st.title,
                          time: st.time,
                          duration: st.duration || 30,
                          priority: st.priority,
                          desc: st.desc,
                          date: todayStr,
                          deadline: todayStr,
                          completed: false,
                          progress: 0,
                        });
                        toast.success(t('planner.taskAddedToast', { title: st.title }));
                      }}
                      className="flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700"
                    >
                      <Check size={12} /> {t('common.add')}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {aiPlanResult.suggestedEvents.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">{t('planner.aiSuggestedEventsTitle')}</p>
                {aiPlanResult.suggestedEvents.map((ev, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 rounded-xl border border-gray-100 bg-white p-2.5 dark:border-gray-700 dark:bg-gray-800">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-gray-900 dark:text-white">{ev.title}</p>
                      <p className="text-[11px] text-gray-400">{ev.time}–{ev.endTime}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        addCalendarEvent({
                          title: ev.title,
                          date: todayStr,
                          time: ev.time,
                          endTime: ev.endTime,
                          description: ev.description,
                          color: ev.color,
                          completed: false,
                        });
                        toast.success(t('planner.eventAddedNamedToast', { title: ev.title }));
                      }}
                      className="flex shrink-0 items-center gap-1 rounded-lg bg-purple-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-purple-700"
                    >
                      <Check size={12} /> {t('common.add')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

// ── Day Phase Indicator (Grid instead of horizontal scroll roller) ──────────────
function DayPhaseIndicator({ isViewingToday, currentPhaseId, t }: { isViewingToday: boolean; currentPhaseId: string; t: TranslateFn }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {DAY_PHASES.map(phase => {
        const Icon = phase.icon;
        const isActive = isViewingToday && phase.id === currentPhaseId;
        return (
          <div
            key={phase.id}
            className={`flex items-center gap-2 px-3 py-2 rounded-2xl border transition-all ${
              isActive
                ? `${phase.bg} ${phase.border} shadow-sm`
                : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700/50 opacity-60'
            }`}
          >
            <Icon size={14} className={isActive ? phase.color : 'text-gray-400'} />
            <div className="min-w-0">
              <p className={`text-[10px] font-black uppercase tracking-wider leading-none truncate ${isActive ? phase.color : 'text-gray-400'}`}>
                {t(phase.labelKey)}
                {isActive && <span className="ml-1 text-[8px] font-bold opacity-70">{t('planner.phaseNow')}</span>}
              </p>
              <p className="text-[9px] text-gray-400 dark:text-gray-500 mt-0.5">{phase.range}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Week View ─────────────────────────────────────────────────────────────────
function WeekView({
  tasks,
  events,
  dateLocale,
  weekdaysMonSun,
  t,
  onSelectDay,
}: {
  tasks: Task[];
  events: CalendarEvent[];
  dateLocale: Locale;
  weekdaysMonSun: string[];
  t: TranslateFn;
  onSelectDay: (d: Date) => void;
}) {
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }).map((_, i) => addDays(weekStart, i));

  const CATEGORIES = [
    { label: t('planner.catScheduled'), color: "bg-blue-500" },
    { label: t('planner.catUrgent'), color: "bg-rose-500" },
    { label: t('planner.catHolidayEvent'), color: "bg-purple-500" },
    { label: t('planner.catDone'), color: "bg-emerald-400" },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-4">
        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">{t('planner.weekOverview')}</h3>
        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map((day, i) => {
            const dateStr = toDateStr(day);
            const dayTasks = tasks.filter(tk => tk.date === dateStr);
            const dayEvs = events.filter(ev => eventMatchesDate(ev, dateStr));
            const done = dayTasks.filter(tk => tk.completed).length;
            const isToday = isSameDay(day, new Date());
            return (
              <button key={i} onClick={() => onSelectDay(day)} className="flex flex-col items-center gap-1">
                <span className={`text-[9px] font-bold uppercase ${isToday ? 'text-blue-600' : 'text-gray-400'}`}>
                  {format(day, 'eee', { locale: dateLocale })}
                </span>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${isToday ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300'}`}>
                  {format(day, 'd')}
                </div>
                <div className="flex flex-col gap-0.5 w-full">
                  {dayTasks.slice(0, 3).map((tk, j) => (
                    <div key={j} className={`h-1 rounded-full ${tk.completed ? 'bg-emerald-400' : tk.priority === 'High' ? 'bg-rose-400' : 'bg-blue-400'}`} />
                  ))}
                  {dayEvs.length > 0 && <div className="h-1 rounded-full bg-purple-400" />}
                  {dayTasks.length === 0 && dayEvs.length === 0 && <div className="h-1" />}
                </div>
                {dayTasks.length > 0 && (
                  <span className="text-[9px] text-gray-400">{done}/{dayTasks.length}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex gap-3 flex-wrap">
        {CATEGORIES.map(cat => (
          <div key={cat.label} className="flex items-center gap-1.5">
            <div className={`w-2 h-2 rounded-full ${cat.color}`} />
            <span className="text-[10px] font-bold text-gray-500">{cat.label}</span>
          </div>
        ))}
      </div>

      <div>
        <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3">{t('planner.tasksAndEventsWeek')}</h3>
        <div className="space-y-2">
          {weekDays.map(day => {
            const dateStr = toDateStr(day);
            const dayTasks = tasks.filter(tk => tk.date === dateStr);
            const dayEvs = events.filter(ev => eventMatchesDate(ev, dateStr));
            if (dayTasks.length === 0 && dayEvs.length === 0) return null;
            return (
              <div key={dateStr}>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5 pl-1 capitalize">
                  {format(day, 'EEEE, d MMM', { locale: dateLocale })}
                </p>
                {dayEvs.map(ev => (
                  <div key={ev.id} className="flex items-center gap-3 p-3 bg-purple-50 dark:bg-purple-900/15 rounded-xl mb-1 border border-purple-100 dark:border-purple-900/30">
                    {ev.isHoliday ? <PartyPopper size={14} className="text-rose-500 flex-shrink-0" /> : <Repeat size={14} className="text-purple-500 flex-shrink-0" />}
                    <span className="text-sm font-semibold text-purple-900 dark:text-purple-200">{ev.title}</span>
                    <span className="ml-auto text-[10px] text-purple-500">
                      {ev.isHoliday ? t('planner.holidayShort') : `${ev.time}${ev.recurrence && ev.recurrence !== 'none' ? ` · ${formatRecurrenceLabel(ev, weekdaysMonSun, t)}` : ''}`}
                    </span>
                  </div>
                ))}
                {dayTasks.map(task => (
                  <div key={task.id} className="flex items-center gap-3 p-3 bg-white dark:bg-gray-800 rounded-xl mb-1 border border-gray-100 dark:border-gray-700/50">
                    <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${task.completed ? 'bg-emerald-400' : task.priority === 'High' ? 'bg-rose-500' : 'bg-blue-400'}`} />
                    <span className={`text-sm font-medium ${task.completed ? 'line-through text-gray-400' : 'text-gray-800 dark:text-gray-200'}`}>{task.title}</span>
                    {task.time && <span className="ml-auto text-[10px] text-gray-400 flex-shrink-0">{task.time} · {task.duration || 30}{t('common.min')}</span>}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ── Month View ────────────────────────────────────────────────────────────────
function MonthView({
  month,
  tasks,
  events,
  weekdaysMonSun,
  t,
  onSelectDay,
}: {
  month: Date;
  tasks: Task[];
  events: CalendarEvent[];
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
    <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-4 max-w-2xl mx-auto">
      <div className="grid grid-cols-7 mb-2">
        {weekdaysMonSun.map((d, idx) => (
          <div key={idx} className="text-center text-[10px] font-bold text-gray-400 uppercase py-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {calDays.map((day, i) => {
          const isCurrentMonth = day.getMonth() === month.getMonth();
          const isToday = isSameDay(day, new Date());
          const dateStr = toDateStr(day);
          const dayTasks = tasks.filter(tk => tk.date === dateStr);
          const dayEvs = events.filter(event => eventMatchesDate(event, dateStr));
          const hasHolidays = dayEvs.some(ev => ev.isHoliday);
          const hasEvents = dayEvs.length > 0;
          const hasHigh = dayTasks.some(tk => tk.priority === 'High' && !tk.completed);
          const allDone = dayTasks.length > 0 && dayTasks.every(tk => tk.completed);
          return (
            <button key={i} onClick={() => onSelectDay(day)}
              className={`aspect-square flex flex-col items-center justify-center rounded-xl relative transition-all ${!isCurrentMonth ? 'opacity-30' : ''} ${isToday ? 'bg-blue-600 text-white' : hasHolidays ? 'bg-rose-50 dark:bg-rose-900/20' : 'hover:bg-gray-50 dark:hover:bg-gray-700'}`}
            >
              <span className={`text-xs font-bold ${isToday ? 'text-white' : hasHolidays ? 'text-rose-600 dark:text-rose-400' : 'text-gray-700 dark:text-gray-300'}`}>{format(day, 'd')}</span>
              {dayTasks.length > 0 && (
                <div className={`w-1.5 h-1.5 rounded-full mt-0.5 ${allDone ? 'bg-emerald-400' : hasHigh ? 'bg-rose-400' : 'bg-blue-400'} ${isToday ? 'bg-white/80' : ''}`} />
              )}
              {hasEvents && <div className={`absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full ${hasHolidays ? 'bg-rose-500' : 'bg-purple-500'} ${isToday ? 'bg-white' : ''}`} />}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-3 mt-4 pt-3 border-t border-gray-100 dark:border-gray-700/50">
        <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-blue-400" /><span className="text-[10px] text-gray-500">{t('planner.catScheduled')}</span></div>
        <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-emerald-400" /><span className="text-[10px] text-gray-500">{t('planner.catDone')}</span></div>
        <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-purple-500" /><span className="text-[10px] text-gray-500">{t('planner.addEvent')}</span></div>
        <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-rose-500" /><span className="text-[10px] text-gray-500">{t('planner.holidayShort')}</span></div>
      </div>
    </div>
  );
}

// ── Year View ─────────────────────────────────────────────────────────────────
function YearView({
  tasks,
  events,
  monthsShort,
  t,
  onSelectDay,
}: {
  tasks: Task[];
  events: CalendarEvent[];
  monthsShort: string[];
  t: TranslateFn;
  onSelectDay: (d: Date) => void;
}) {
  const quarters = [
    { qNum: 1 as const, months: monthsShort.slice(0, 3), startM: 0 },
    { qNum: 2 as const, months: monthsShort.slice(3, 6), startM: 3 },
    { qNum: 3 as const, months: monthsShort.slice(6, 9), startM: 6 },
    { qNum: 4 as const, months: monthsShort.slice(9, 12), startM: 9 },
  ];
  const currentQ = getQuarter(new Date());
  const currentYear = new Date().getFullYear();
  const yearProgress = Math.round(((new Date().getMonth() * 30 + new Date().getDate()) / 365) * 100);

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-4">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">{t('planner.yearProgress', { year: currentYear })}</h3>
          <span className="text-sm font-bold text-blue-600">{yearProgress}%</span>
        </div>
        <div className="h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full" style={{ width: `${yearProgress}%` }} />
        </div>
        <div className="flex justify-between mt-2">
          {([1, 2, 3, 4] as const).map(qNum => (
            <span key={qNum} className={`text-[10px] font-bold ${qNum === currentQ ? 'text-blue-600' : 'text-gray-400'}`}>
              {t('planner.quarterFull', { q: qNum })}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {quarters.map(({ qNum, months, startM }) => {
          const isActive = qNum === currentQ;
          const qLabel = t('planner.quarterFull', { q: qNum });
          return (
            <div key={qNum} className={`rounded-[24px] p-4 border ${isActive ? 'bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-900/30' : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700/50 shadow-sm'}`}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-bold px-2.5 py-0.5 rounded-lg ${isActive ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300'}`}>{qLabel}</span>
                  <span className="text-sm text-gray-500 dark:text-gray-400">{months.join(' · ')}</span>
                </div>
                {isActive && <span className="text-[10px] font-bold text-blue-600 bg-blue-100 dark:bg-blue-900/30 px-2 py-0.5 rounded uppercase">{t('planner.nowBadge')}</span>}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {months.map((m, mi) => {
                  const monthIdx = startM + mi;
                  const monthTasks = tasks.filter(tk => {
                    if (!tk.date) return false;
                    return Number(tk.date.slice(0, 4)) === currentYear && Number(tk.date.slice(5, 7)) - 1 === monthIdx;
                  });
                  const monthHolidays = events.filter(ev => {
                    if (!ev.isHoliday) return false;
                    const mNum = Number(ev.date.slice(5, 7)) - 1;
                    return mNum === monthIdx;
                  });
                  return (
                    <button key={monthIdx} onClick={() => onSelectDay(new Date(currentYear, monthIdx, 1))}
                      className={`p-2 rounded-xl text-center transition-all ${monthIdx === new Date().getMonth() ? 'bg-blue-600 text-white' : 'bg-white/60 dark:bg-gray-700/50 text-gray-700 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-blue-900/20'}`}
                    >
                      <p className="text-xs font-bold">{m}</p>
                      <p className={`text-[9px] mt-0.5 ${monthIdx === new Date().getMonth() ? 'text-blue-100' : 'text-gray-400'}`}>
                        {t('planner.tasksShortCount', { count: monthTasks.length })}{monthHolidays.length > 0 ? ` · 🎉${monthHolidays.length}` : ''}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ViewTab({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button onClick={onClick} className={`flex-1 py-2 text-xs font-bold rounded-[10px] transition-all ${active ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
      {label}
    </button>
  );
}
