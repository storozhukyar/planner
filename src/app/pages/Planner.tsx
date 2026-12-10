import { useState, useMemo } from "react";
import { format, addDays, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, startOfWeek, endOfWeek, getQuarter } from "date-fns";
import type { Locale } from "date-fns";
import {
  Clock, FileText, CheckCircle2, Circle, Flame, ChevronLeft, ChevronRight,
  Trash2, Sun, Sunset, Moon, Sunrise, CalendarPlus, Plus, PartyPopper, Repeat, Sparkles, Loader2, Check, Pencil
} from "lucide-react";
import { toast } from "sonner";
import { Modal } from "../components/Modal";
import { HelpTip } from "../components/HelpTip";
import {
  useAppContext, eventMatchesDate, isEventCompletedOnDate, type Task, type CalendarEvent, type EventRecurrence
} from "../context/AppContext";
import { useLanguage } from "../i18n/LanguageContext";
import { Watermark } from "../components/Watermark";
import { toDateStr } from '../utils/date';
import { generateDaySummaryNote, generatePlannerOptimization, type PlannerOptimizationResult } from '../ai/nexosAi';

type ViewMode = 'day' | 'week' | 'month' | 'year';

// ── Day phase config ──────────────────────────────────────────────────────────
const DAY_PHASES = [
  { id: 'morning',   label: 'Ранок',     range: '06:00–12:00', startH: 6,  endH: 12, icon: Sunrise,  color: 'text-amber-500',  bg: 'bg-amber-50 dark:bg-amber-900/10',   border: 'border-amber-200 dark:border-amber-800/30' },
  { id: 'afternoon', label: 'День',      range: '12:00–17:00', startH: 12, endH: 17, icon: Sun,      color: 'text-blue-500',   bg: 'bg-blue-50 dark:bg-blue-900/10',     border: 'border-blue-200 dark:border-blue-800/30' },
  { id: 'evening',   label: 'Вечір',     range: '17:00–21:00', startH: 17, endH: 21, icon: Sunset,   color: 'text-orange-500', bg: 'bg-orange-50 dark:bg-orange-900/10', border: 'border-orange-200 dark:border-orange-800/30' },
  { id: 'night',     label: 'Ніч',       range: '21:00–06:00', startH: 21, endH: 30, icon: Moon,     color: 'text-indigo-500', bg: 'bg-indigo-50 dark:bg-indigo-900/10', border: 'border-indigo-200 dark:border-indigo-800/30' },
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

const WEEKDAY_OPTIONS: { day: number; label: string }[] = [
  { day: 1, label: 'Пн' },
  { day: 2, label: 'Вт' },
  { day: 3, label: 'Ср' },
  { day: 4, label: 'Чт' },
  { day: 5, label: 'Пт' },
  { day: 6, label: 'Сб' },
  { day: 0, label: 'Нд' },
];

function formatRecurrenceLabel(ev: Pick<CalendarEvent, 'recurrence' | 'repeatIntervalDays' | 'repeatDaysOfWeek' | 'isHoliday'>): string {
  const rec = ev.recurrence || 'none';
  if (rec === 'daily') return 'Щодня';
  if (rec === 'every_n_days') {
    const n = Math.max(2, Math.round(ev.repeatIntervalDays || 2));
    return n === 2 ? 'Через 1 день (кожні 2 дні)' : `Кожні ${n} дн.`;
  }
  if (rec === 'weekly_days') {
    const days = ev.repeatDaysOfWeek || [];
    if (days.length === 0) return 'Щотижня';
    const labels = WEEKDAY_OPTIONS.filter(w => days.includes(w.day)).map(w => w.label);
    return `Щотижня (${labels.join(', ')})`;
  }
  if (rec === 'monthly') return 'Щомісяця';
  if (rec === 'yearly') return ev.isHoliday ? 'Постійне свято (щороку)' : 'Щороку';
  return 'Одноразова';
}

export function Planner() {
  const {
    tasks, toggleTask, completeTaskWithTime, addTask, removeTask, habits,
    calendarEvents, addCalendarEvent, updateCalendarEvent, toggleCalendarEvent, removeCalendarEvent,
    strategicGoals, transactions, pomodoroLogs,
    dayNotes, addDayNote, removeDayNote, upsertDailySummaryNote,
  } = useAppContext();
  const { dateLocale } = useLanguage();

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
    setNewTask({ title: "", time: "09:00", duration: 30, priority: "Medium", desc: "" });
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
        toast.success('Подію оновлено');
      }
    } else {
      addCalendarEvent({
        ...payload,
        completed: false,
      });
      toast.success(payload.recurrence !== 'none' ? 'Періодичну подію додано' : 'Подію додано');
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

  const completedToday = dayTasks.filter(t => t.completed).length;
  const dayEvents = calendarEvents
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
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Планер</h1>
            <HelpTip
              title="Планер дня, тижня та року"
              description="Плануйте задачі по часових слотах, додавайте події дня, регулярні повторювані події (наприклад, тренування 3 рази на тиждень або через 1 день) та свята."
              tips={[
                'Натисніть на порожній часовий слот, щоб запланувати задачу на конкретну годину.',
                'При створенні події оберіть періодичність: вибрані дні тижня, інтервал через N днів або щомісяця.',
                'У «Подіях дня» можна відмічати виконання та редагувати серію повторень.',
              ]}
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={async () => {
                setAiPlanOpen(true);
                setAiPlanLoading(true);
                setAiPlanError('');
                setAiPlanResult(null);
                try {
                  const backlog = tasks.filter(t => !t.completed && t.date !== todayStr);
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
                  setAiPlanError(err instanceof Error ? err.message : 'Помилка ШІ-планування');
                } finally {
                  setAiPlanLoading(false);
                }
              }}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/40 dark:bg-indigo-900/20 dark:text-indigo-300"
            >
              <Sparkles size={13} /> ШІ-план
            </button>
            <button onClick={openNewEventModal} className="flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-[11px] font-bold text-white hover:bg-blue-700">
              <CalendarPlus size={14} /> Подія / Свято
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
              label={v === 'day' ? 'День' : v === 'week' ? 'Тиждень' : v === 'month' ? 'Місяць' : 'Рік'} />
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
              const hasHoliday = calendarEvents.some(ev => ev.isHoliday && eventMatchesDate(ev, dateStr));
              const hasRecurring = calendarEvents.some(ev => !ev.isHoliday && ev.recurrence && ev.recurrence !== 'none' && eventMatchesDate(ev, dateStr));
              return (
                <button key={i} onClick={() => setActiveDate(date)}
                  className={`flex flex-col items-center justify-center h-[58px] rounded-2xl border transition-all ${
                    isActive ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 border-transparent shadow-lg' : 'bg-white dark:bg-gray-800 text-gray-500 border-gray-100 dark:border-gray-700'
                  }`}>
                  <span className="text-[9px] uppercase font-bold opacity-60">{format(date, 'eee', { locale: dateLocale })}</span>
                  <span className="text-base sm:text-lg font-bold">{format(date, 'd')}</span>
                  <div className="flex items-center gap-0.5 mt-0.5">
                    {hasTasks && <div className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-blue-400' : 'bg-blue-500'}`} />}
                    {hasRecurring && <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />}
                    {hasHoliday && <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />}
                    {isToday && !hasTasks && !hasHoliday && !hasRecurring && <div className="w-1 h-1 rounded-full bg-blue-300" />}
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
              <DayPhaseIndicator isViewingToday={isViewingToday} currentPhaseId={currentPhaseId} />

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
                    Завантаженість {format(activeDate, 'd MMM', { locale: dateLocale })}
                  </p>
                  <p className="text-sm text-blue-700 dark:text-blue-400">
                    {dayTasks.length === 0 ? "День вільний — додайте задачі!" : dayTasks.length > 5 ? "Висока інтенсивність. Плануйте перерви." : "Оптимальне навантаження."}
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
                                    {task.time} · {task.duration || 30} хв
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
                                  {task.completed ? '✓ Виконано' : '✓'}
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
              {/* Події дня та свята з чекбоксами виконання */}
              <section className="rounded-[22px] border border-purple-100 bg-purple-50/70 p-4 dark:border-purple-900/30 dark:bg-purple-900/10">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-gray-900 dark:text-white">Події дня та свята</h3>
                      <p className="text-[10px] text-gray-500">
                        {dayEvents.filter(ev => isEventCompletedOnDate(ev, todayStr)).length}/{dayEvents.length} виконано
                      </p>
                    </div>
                    <HelpTip
                      title="Події дня та постійні свята"
                      description="Тут відображаються зустрічі, події та повторювані свята (наприклад, дні народження)."
                      tips={[
                        'Натисніть на кружечок зліва, щоб відмітити подію як виконану або невиконану.',
                        'У формі створення увімкніть «Постійне свято», щоб воно автоматично повторювалося щороку.',
                      ]}
                    />
                  </div>
                  <button onClick={openNewEventModal} className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-purple-600 shadow-sm dark:bg-gray-800" aria-label="Додати подію">
                    <Plus size={16} />
                  </button>
                </div>
                {dayEvents.length === 0 ? (
                  <button onClick={openNewEventModal} className="w-full rounded-xl border border-dashed border-purple-200 py-4 text-xs font-bold text-purple-600 dark:border-purple-800">
                    + Додати зустріч, регулярну подію або свято
                  </button>
                ) : (
                  <div className="space-y-2">
                    {dayEvents.map(event => {
                      const done = isEventCompletedOnDate(event, todayStr);
                      const isRecurring = event.recurrence && event.recurrence !== 'none';
                      return (
                        <div key={event.id} className="flex w-full items-center gap-2.5 rounded-xl bg-white p-3 dark:bg-gray-800 shadow-xs">
                          <button
                            type="button"
                            onClick={() => toggleCalendarEvent(event.id, todayStr)}
                            aria-label={done ? 'Позначити невиконаним' : 'Позначити виконаним'}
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
                              <p className={`text-sm font-bold truncate ${done ? 'line-through text-gray-400' : 'text-gray-900 dark:text-white'}`}>
                                {event.title}
                              </p>
                            </div>
                            <p className="text-[10px] text-gray-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                              {!event.isHoliday && (
                                <span>{event.time}{event.endTime ? `–${event.endTime}` : ''}</span>
                              )}
                              {isRecurring && (
                                <span className={`inline-flex items-center gap-1 font-semibold ${event.isHoliday ? 'text-rose-500' : 'text-purple-600 dark:text-purple-400'}`}>
                                  <Repeat size={10} /> {formatRecurrenceLabel(event)}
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
                      <h3 className="font-bold text-sm uppercase tracking-wider">Нотатки дня</h3>
                    </div>
                    <span className="text-[10px] font-bold opacity-75">
                      {dayNotes.filter(n => n.date === todayStr && n.source !== 'ai-summary').length} зап.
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
                              aria-label="Видалити нотатку"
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
                    placeholder="Заголовок (опційно)"
                    className="mb-2 w-full bg-white/70 dark:bg-black/20 rounded-xl px-3 py-2 text-xs text-gray-800 dark:text-gray-200 focus:outline-none"
                  />
                  <textarea
                    value={noteInputContent}
                    onChange={e => setNoteInputContent(e.target.value)}
                    className="w-full bg-white/70 dark:bg-black/20 rounded-xl p-3 text-sm text-gray-800 dark:text-gray-200 placeholder:text-amber-700/40 focus:outline-none focus:ring-2 focus:ring-amber-500/20 min-h-[80px] resize-none"
                    placeholder="Ваші думки, ідеї, інсайти (ШІ автоматично враховує нотатки)..."
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!noteInputContent.trim()) return;
                      addDayNote({
                        title: noteInputTitle.trim() || `Нотатка за ${todayStr}`,
                        content: noteInputContent.trim(),
                        date: todayStr,
                        source: 'manual',
                      });
                      setNoteInputTitle('');
                      setNoteInputContent('');
                      toast.success('Нотатку дня збережено');
                    }}
                    className="mt-2 w-full rounded-xl bg-amber-600 py-2 text-xs font-bold text-white hover:bg-amber-700"
                  >
                    Зберегти нотатку
                  </button>
                </div>

                <div className="bg-indigo-50 dark:bg-indigo-900/10 rounded-[24px] p-4 border border-indigo-100 dark:border-indigo-900/30">
                  <div className="flex items-center justify-between gap-2 mb-3 text-indigo-700 dark:text-indigo-400">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={16} />
                      <h3 className="font-bold text-sm uppercase tracking-wider">Підсумок дня (ШІ)</h3>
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
                          toast.success('Підсумок дня створено через ШІ');
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : 'Помилка генерації підсумку');
                        } finally {
                          setDaySummaryLoading(false);
                        }
                      }}
                      className="flex items-center gap-1 rounded-xl bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {daySummaryLoading ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                      Підсумувати
                    </button>
                  </div>
                  {(() => {
                    const summaryNote = dayNotes.find(n => n.date === todayStr && n.source === 'ai-summary');
                    if (!summaryNote) {
                      return (
                        <p className="rounded-xl bg-white/60 dark:bg-black/20 p-3 text-xs text-indigo-900/70 dark:text-indigo-200/70">
                          Натисніть «Підсумувати», щоб ШІ автоматично сформував підсумки дня за {todayStr} та передав їх у контекст наступного планування.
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
                            <b>На завтра:</b> {summaryNote.nextDayFocus.join(' · ')}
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
              <WeekView tasks={tasks} events={calendarEvents} dateLocale={dateLocale} onSelectDay={(d) => { setActiveDate(d); setViewMode('day'); }} />
            </div>
            <section className="lg:col-span-5">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3 uppercase tracking-wider">Звички цього тижня</h3>
              <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-4 space-y-3">
                {habits.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-4">Звичок поки немає</p>
                ) : habits.map(h => (
                  <div key={h.id} className="flex items-center gap-3">
                    <span className="text-xl w-8 text-center">{h.icon}</span>
                    <div className="flex-1">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-sm font-bold text-gray-800 dark:text-gray-200">{h.name}</span>
                        <span className="flex items-center gap-1 text-[11px] font-bold text-amber-500"><Flame size={10} />{h.streak}д</span>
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
          <MonthView month={currentMonth} tasks={tasks} events={calendarEvents} onSelectDay={(d) => { setActiveDate(d); setViewMode('day'); }} />
        )}

        {/* ── YEAR VIEW */}
        {viewMode === 'year' && <YearView tasks={tasks} events={calendarEvents} onSelectDay={(d) => { setActiveDate(d); setViewMode('day'); }} />}

        <Watermark />
      </div>

      {/* Add Task Modal */}
      <Modal isOpen={addModal} onClose={() => setAddModal(false)} title="Нова задача">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Назва задачі</label>
            <input
              className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
              placeholder="Що потрібно зробити?"
              value={newTask.title}
              onChange={e => setNewTask(p => ({ ...p, title: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && handleAddTask()}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Час початку</label>
              <input
                type="time"
                className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none text-gray-900 dark:text-white"
                value={newTask.time}
                onChange={e => setNewTask(p => ({ ...p, time: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Пріоритет</label>
              <select
                className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none text-gray-900 dark:text-white"
                value={newTask.priority}
                onChange={e => setNewTask(p => ({ ...p, priority: e.target.value as "High" | "Medium" | "Low" }))}>
                <option value="High">Високий 🔴</option>
                <option value="Medium">Середній 🟡</option>
                <option value="Low">Низький 🟢</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block flex items-center gap-1.5">
              <Clock size={12} /> Тривалість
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
                  {d < 60 ? `${d} хв` : `${d / 60} год`}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-500 flex-shrink-0">Своя:</label>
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
                <span className="text-xs text-gray-400">хв</span>
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Опис</label>
            <textarea
              className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none min-h-[70px] resize-none text-gray-900 dark:text-white"
              placeholder="Деталі..."
              value={newTask.desc}
              onChange={e => setNewTask(p => ({ ...p, desc: e.target.value }))}
            />
          </div>
          <button onClick={handleAddTask} className="w-full py-3.5 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-colors">
            Додати задачу
          </button>
        </div>
      </Modal>

      {/* Task Detail Modal */}
      <Modal isOpen={!!taskDetailModal} onClose={() => setTaskDetailModal(null)} title={taskDetailModal?.title || ""}>
        {taskDetailModal && (
          <div className="space-y-4">
            <div className="flex gap-2 flex-wrap">
              <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${taskDetailModal.completed ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'}`}>
                {taskDetailModal.completed ? "✓ Виконано" : "В процесі"}
              </span>
              {taskDetailModal.priority && (
                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${taskDetailModal.priority === 'High' ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'}`}>
                  {taskDetailModal.priority}
                </span>
              )}
              {taskDetailModal.time && (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 flex items-center gap-1">
                  <Clock size={10} /> {taskDetailModal.time} · {taskDetailModal.duration || 30} хв
                </span>
              )}
              {taskDetailModal.deadline && <span className="px-3 py-1 rounded-full text-xs font-bold bg-purple-50 text-purple-700">Дедлайн: {taskDetailModal.deadline}</span>}
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 p-4 rounded-2xl leading-relaxed">{taskDetailModal.desc || "Опис не вказано"}</p>
            <div>
              <div className="flex justify-between text-xs font-bold text-gray-500 mb-2 uppercase">
                <span>Прогрес</span><span>{taskDetailModal.progress}%</span>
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
                {taskDetailModal.completed ? "Відмінити виконання" : "Позначити виконаним ✓"}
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
      <Modal isOpen={!!confirmCompleteTask} onClose={() => setConfirmCompleteTask(null)} title="Підтвердження виконання">
        {confirmCompleteTask && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-blue-50 p-3.5 dark:bg-blue-900/20">
              <p className="text-xs font-bold text-blue-800 dark:text-blue-200 mb-0.5">{confirmCompleteTask.title}</p>
              <p className="text-[11px] text-blue-600 dark:text-blue-300">Підтвердьте фактичний час початку та тривалість операції для точної аналітики.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                Час виконання
                <input
                  type="time"
                  value={confirmTime}
                  onChange={e => setConfirmTime(e.target.value)}
                  className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 text-sm font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
                />
              </label>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                Тривалість (хв)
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
                Скасувати
              </button>
              <button
                type="button"
                onClick={submitConfirmedCompletion}
                className="flex-1 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700"
              >
                Підтвердити ✓
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* New / Edit Event & Recurring Schedule Modal */}
      <Modal
        isOpen={eventModal}
        onClose={() => { setEventModal(false); setEditingEventId(null); }}
        title={editingEventId !== null ? 'Редагувати подію' : 'Нова подія або регулярний розклад'}
        size="lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
            <label className="text-xs font-bold text-gray-500">
              Дата старту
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
                <PartyPopper size={15} /> Свято / ДН
              </span>
              <span className="text-[10px] font-black">{newEvent.isHoliday ? 'ТАК' : 'НІ'}</span>
            </button>
          </div>

          <input
            autoFocus
            value={newEvent.title}
            onChange={event => setNewEvent(current => ({ ...current, title: event.target.value }))}
            placeholder={newEvent.isHoliday ? "Наприклад: ДН Олени 🎂" : "Наприклад: Спортивна секція / Англійська"}
            className="w-full rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800 dark:text-white"
          />

          {!newEvent.isHoliday && (
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-bold text-gray-500">Початок<input type="time" value={newEvent.time} onChange={event => setNewEvent(current => ({ ...current, time: event.target.value }))} className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800 dark:text-white" /></label>
              <label className="text-xs font-bold text-gray-500">Завершення<input type="time" value={newEvent.endTime} onChange={event => setNewEvent(current => ({ ...current, endTime: event.target.value }))} className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800 dark:text-white" /></label>
            </div>
          )}

          {/* Periodic Recurrence Selector */}
          <div className="space-y-2.5 rounded-2xl border border-purple-100 bg-purple-50/50 p-3 dark:border-purple-900/30 dark:bg-purple-900/10">
            <label className="flex items-center gap-1.5 text-xs font-bold text-purple-900 dark:text-purple-200">
              <Repeat size={14} /> Періодичність повторення
            </label>
            <select
              value={newEvent.recurrence}
              onChange={e => setNewEvent(c => ({ ...c, recurrence: e.target.value as EventRecurrence }))}
              className="w-full rounded-xl bg-white p-3 text-sm font-medium outline-none dark:bg-gray-800 dark:text-white"
            >
              <option value="none">Одноразова подія (без повторення)</option>
              <option value="daily">Щодня</option>
              <option value="every_n_days">Через N днів (напр., через 1 день = кожні 2 дні)</option>
              <option value="weekly_days">Вибрані дні тижня (напр., 3 рази на тиждень)</option>
              <option value="monthly">Щомісяця</option>
              <option value="yearly">Щороку (свято / дата)</option>
            </select>

            {newEvent.recurrence === 'every_n_days' && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-600 dark:text-gray-300">Повторювати кожні</span>
                  <input
                    type="number"
                    min={2}
                    max={365}
                    value={newEvent.repeatIntervalDays}
                    onChange={e => setNewEvent(c => ({ ...c, repeatIntervalDays: Math.max(2, Number(e.target.value) || 2) }))}
                    className="w-20 rounded-xl bg-white px-3 py-2 text-center text-sm font-bold dark:bg-gray-800 dark:text-white"
                  />
                  <span className="text-xs text-gray-600 dark:text-gray-300">днів</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { n: 2, label: 'Через 1 день (2)' },
                    { n: 3, label: 'Через 2 дні (3)' },
                    { n: 4, label: 'Кожні 4 дні' },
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
                  {WEEKDAY_OPTIONS.map(wd => {
                    const active = newEvent.repeatDaysOfWeek.includes(wd.day);
                    return (
                      <button
                        key={wd.day}
                        type="button"
                        onClick={() =>
                          setNewEvent(c => {
                            const exists = c.repeatDaysOfWeek.includes(wd.day);
                            const next = exists
                              ? c.repeatDaysOfWeek.filter(d => d !== wd.day)
                              : [...c.repeatDaysOfWeek, wd.day];
                            return { ...c, repeatDaysOfWeek: next };
                          })
                        }
                        className={`min-h-[38px] rounded-xl text-xs font-bold transition-all ${
                          active
                            ? 'bg-purple-600 text-white shadow-xs'
                            : 'bg-white text-gray-600 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-300'
                        }`}
                      >
                        {wd.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Пн/Ср/Пт (3×)', days: [1, 3, 5] },
                    { label: 'Вт/Чт/Сб (3×)', days: [2, 4, 6] },
                    { label: 'Будні (Пн–Пт)', days: [1, 2, 3, 4, 5] },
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
                  Діє до (опційно — залиште порожнім для безстроково)
                  <input
                    type="date"
                    value={newEvent.repeatUntil}
                    onChange={e => setNewEvent(c => ({ ...c, repeatUntil: e.target.value }))}
                    className="mt-1 w-full rounded-xl bg-white p-2.5 text-xs font-semibold dark:bg-gray-800 dark:text-white"
                  />
                </label>
                <p className="mt-1.5 text-[11px] font-semibold text-purple-700 dark:text-purple-300">
                  Підсумок: {formatRecurrenceLabel(newEvent)}
                  {newEvent.repeatUntil ? ` · до ${newEvent.repeatUntil}` : ''}
                </p>
              </div>
            )}
          </div>

          <textarea value={newEvent.description} onChange={event => setNewEvent(current => ({ ...current, description: event.target.value }))} placeholder="Опис або нотатки" className="min-h-20 w-full resize-none rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800 dark:text-white" />
          <div className="flex gap-2">
            {(['blue', 'emerald', 'amber', 'purple', 'rose'] as const).map(color => (
              <button key={color} onClick={() => setNewEvent(current => ({ ...current, color }))} className={`h-9 flex-1 rounded-xl ${EVENT_COLORS[color]} ${newEvent.color === color ? 'ring-2 ring-offset-2 ring-gray-400' : ''}`} aria-label={`Колір ${color}`} />
            ))}
          </div>
          <button onClick={handleSaveEvent} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white hover:bg-blue-700">
            {editingEventId !== null
              ? 'Зберегти зміни'
              : newEvent.isHoliday
                ? 'Додати постійне свято'
                : 'Зберегти подію'}
          </button>
        </div>
      </Modal>

      <Modal isOpen={!!selectedEvent} onClose={() => setSelectedEvent(null)} title={selectedEvent?.title || 'Подія'}>
        {selectedEvent && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-blue-600">
                {selectedEvent.date}{!selectedEvent.isHoliday ? ` · ${selectedEvent.time}${selectedEvent.endTime ? `–${selectedEvent.endTime}` : ''}` : ''}
              </p>
              {selectedEvent.recurrence && selectedEvent.recurrence !== 'none' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-0.5 text-[11px] font-bold text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">
                  <Repeat size={11} /> {formatRecurrenceLabel(selectedEvent)}
                  {selectedEvent.repeatUntil ? ` · до ${selectedEvent.repeatUntil}` : ''}
                </span>
              )}
              {selectedEvent.isHoliday && (
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-600">
                  🎉 Свято
                </span>
              )}
            </div>
            <p className="rounded-xl bg-gray-50 p-4 text-sm dark:bg-gray-800">{selectedEvent.description || 'Опис не вказано'}</p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => { toggleCalendarEvent(selectedEvent.id, todayStr); setSelectedEvent(null); }}
                className="flex-1 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white"
              >
                {isEventCompletedOnDate(selectedEvent, todayStr) ? 'Позначити невиконаним' : 'Позначити виконаним ✓'}
              </button>
              <button
                onClick={() => openEditEventModal(selectedEvent)}
                className="flex items-center gap-1 rounded-xl bg-gray-100 px-4 py-3 text-sm font-bold text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
              >
                <Pencil size={14} /> Редагувати
              </button>
              <button
                onClick={() => { removeCalendarEvent(selectedEvent.id); setSelectedEvent(null); }}
                className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-600 dark:bg-rose-900/20"
              >
                Видалити
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* AI Daily Planning Modal */}
      <Modal isOpen={aiPlanOpen} onClose={() => setAiPlanOpen(false)} title={`ШІ-планування на ${todayStr}`} size="lg">
        {aiPlanLoading ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Loader2 size={28} className="animate-spin text-indigo-600" />
            <p className="mt-3 text-sm font-semibold text-gray-600 dark:text-gray-300">ШІ аналізує розклад і задачі...</p>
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
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Поради по розкладу</p>
                {aiPlanResult.advice.map((tip, i) => (
                  <p key={i} className="rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                    • {tip}
                  </p>
                ))}
              </div>
            )}

            {aiPlanResult.suggestedTasks.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Запропоновані задачі</p>
                {aiPlanResult.suggestedTasks.map((t, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 rounded-xl border border-gray-100 bg-white p-2.5 dark:border-gray-700 dark:bg-gray-800">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-gray-900 dark:text-white">{t.title}</p>
                      <p className="text-[11px] text-gray-400">{t.time} · {t.duration} хв · {t.priority}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        addTask({
                          title: t.title,
                          time: t.time,
                          duration: t.duration || 30,
                          priority: t.priority,
                          desc: t.desc,
                          date: todayStr,
                          deadline: todayStr,
                          completed: false,
                          progress: 0,
                        });
                        toast.success(`Задачу «${t.title}» додано`);
                      }}
                      className="flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700"
                    >
                      <Check size={12} /> Додати
                    </button>
                  </div>
                ))}
              </div>
            )}

            {aiPlanResult.suggestedEvents.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Запропоновані події / фокус-блоки</p>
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
                        toast.success(`Подію «${ev.title}» додано`);
                      }}
                      className="flex shrink-0 items-center gap-1 rounded-lg bg-purple-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-purple-700"
                    >
                      <Check size={12} /> Додати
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
function DayPhaseIndicator({ isViewingToday, currentPhaseId }: { isViewingToday: boolean; currentPhaseId: string }) {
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
                {phase.label}
                {isActive && <span className="ml-1 text-[8px] font-bold opacity-70">● зараз</span>}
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
function WeekView({ tasks, events, dateLocale, onSelectDay }: { tasks: Task[]; events: CalendarEvent[]; dateLocale: Locale; onSelectDay: (d: Date) => void }) {
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }).map((_, i) => addDays(weekStart, i));

  const CATEGORIES = [
    { label: "Заплановано", color: "bg-blue-500" },
    { label: "Терміново", color: "bg-rose-500" },
    { label: "Свято / Подія", color: "bg-purple-500" },
    { label: "Виконано", color: "bg-emerald-400" },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-4">
        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Огляд тижня</h3>
        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map((day, i) => {
            const dateStr = toDateStr(day);
            const dayTasks = tasks.filter(t => t.date === dateStr);
            const dayEvs = events.filter(ev => eventMatchesDate(ev, dateStr));
            const done = dayTasks.filter(t => t.completed).length;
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
                  {dayTasks.slice(0, 3).map((t, j) => (
                    <div key={j} className={`h-1 rounded-full ${t.completed ? 'bg-emerald-400' : t.priority === 'High' ? 'bg-rose-400' : 'bg-blue-400'}`} />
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
        <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3">Задачі та події тижня</h3>
        <div className="space-y-2">
          {weekDays.map(day => {
            const dateStr = toDateStr(day);
            const dayTasks = tasks.filter(t => t.date === dateStr);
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
                      {ev.isHoliday ? 'Свято' : `${ev.time}${ev.recurrence && ev.recurrence !== 'none' ? ` · ${formatRecurrenceLabel(ev)}` : ''}`}
                    </span>
                  </div>
                ))}
                {dayTasks.map(task => (
                  <div key={task.id} className="flex items-center gap-3 p-3 bg-white dark:bg-gray-800 rounded-xl mb-1 border border-gray-100 dark:border-gray-700/50">
                    <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${task.completed ? 'bg-emerald-400' : task.priority === 'High' ? 'bg-rose-500' : 'bg-blue-400'}`} />
                    <span className={`text-sm font-medium ${task.completed ? 'line-through text-gray-400' : 'text-gray-800 dark:text-gray-200'}`}>{task.title}</span>
                    {task.time && <span className="ml-auto text-[10px] text-gray-400 flex-shrink-0">{task.time} · {task.duration || 30}хв</span>}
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
function MonthView({ month, tasks, events, onSelectDay }: { month: Date; tasks: Task[]; events: CalendarEvent[]; onSelectDay: (d: Date) => void }) {
  const monthStart = startOfMonth(month);
  const monthEnd = endOfMonth(month);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const calDays = eachDayOfInterval({ start: calStart, end: calEnd });
  const DAY_NAMES = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

  return (
    <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-4 max-w-2xl mx-auto">
      <div className="grid grid-cols-7 mb-2">
        {DAY_NAMES.map(d => (
          <div key={d} className="text-center text-[10px] font-bold text-gray-400 uppercase py-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {calDays.map((day, i) => {
          const isCurrentMonth = day.getMonth() === month.getMonth();
          const isToday = isSameDay(day, new Date());
          const dateStr = toDateStr(day);
          const dayTasks = tasks.filter(t => t.date === dateStr);
          const dayEvs = events.filter(event => eventMatchesDate(event, dateStr));
          const hasHolidays = dayEvs.some(ev => ev.isHoliday);
          const hasEvents = dayEvs.length > 0;
          const hasHigh = dayTasks.some(t => t.priority === 'High' && !t.completed);
          const allDone = dayTasks.length > 0 && dayTasks.every(t => t.completed);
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
        <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-blue-400" /><span className="text-[10px] text-gray-500">Заплановано</span></div>
        <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-emerald-400" /><span className="text-[10px] text-gray-500">Виконано</span></div>
        <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-purple-500" /><span className="text-[10px] text-gray-500">Подія</span></div>
        <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-rose-500" /><span className="text-[10px] text-gray-500">Свято</span></div>
      </div>
    </div>
  );
}

// ── Year View ─────────────────────────────────────────────────────────────────
function YearView({ tasks, events, onSelectDay }: { tasks: Task[]; events: CalendarEvent[]; onSelectDay: (d: Date) => void }) {
  const quarters = [
    { q: "1 кв.", months: ["Січ", "Лют", "Бер"], startM: 0 },
    { q: "2 кв.", months: ["Квіт", "Трав", "Черв"], startM: 3 },
    { q: "3 кв.", months: ["Лип", "Серп", "Вер"], startM: 6 },
    { q: "4 кв.", months: ["Жовт", "Лист", "Груд"], startM: 9 },
  ];
  const currentQ = getQuarter(new Date());
  const currentYear = new Date().getFullYear();
  const yearProgress = Math.round(((new Date().getMonth() * 30 + new Date().getDate()) / 365) * 100);

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-4">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">Прогрес {currentYear}</h3>
          <span className="text-sm font-bold text-blue-600">{yearProgress}%</span>
        </div>
        <div className="h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full" style={{ width: `${yearProgress}%` }} />
        </div>
        <div className="flex justify-between mt-2">
          {["1 кв.", "2 кв.", "3 кв.", "4 кв."].map((q, i) => (
            <span key={q} className={`text-[10px] font-bold ${i + 1 === currentQ ? 'text-blue-600' : 'text-gray-400'}`}>{q}</span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {quarters.map(({ q, months, startM }) => {
          const isActive = parseInt(q[0]) === currentQ;
          return (
            <div key={q} className={`rounded-[24px] p-4 border ${isActive ? 'bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-900/30' : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700/50 shadow-sm'}`}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-bold px-2.5 py-0.5 rounded-lg ${isActive ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300'}`}>{q}</span>
                  <span className="text-sm text-gray-500 dark:text-gray-400">{months.join(' · ')}</span>
                </div>
                {isActive && <span className="text-[10px] font-bold text-blue-600 bg-blue-100 dark:bg-blue-900/30 px-2 py-0.5 rounded uppercase">Зараз</span>}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {months.map((m, mi) => {
                  const monthIdx = startM + mi;
                  const monthTasks = tasks.filter(t => {
                    if (!t.date) return false;
                    return Number(t.date.slice(0, 4)) === currentYear && Number(t.date.slice(5, 7)) - 1 === monthIdx;
                  });
                  const monthHolidays = events.filter(ev => {
                    if (!ev.isHoliday) return false;
                    const mNum = Number(ev.date.slice(5, 7)) - 1;
                    return mNum === monthIdx;
                  });
                  return (
                    <button key={m} onClick={() => onSelectDay(new Date(currentYear, monthIdx, 1))}
                      className={`p-2 rounded-xl text-center transition-all ${monthIdx === new Date().getMonth() ? 'bg-blue-600 text-white' : 'bg-white/60 dark:bg-gray-700/50 text-gray-700 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-blue-900/20'}`}
                    >
                      <p className="text-xs font-bold">{m}</p>
                      <p className={`text-[9px] mt-0.5 ${monthIdx === new Date().getMonth() ? 'text-blue-100' : 'text-gray-400'}`}>
                        {monthTasks.length} задач{monthHolidays.length > 0 ? ` · 🎉${monthHolidays.length}` : ''}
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
