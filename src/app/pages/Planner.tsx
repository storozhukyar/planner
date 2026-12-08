import { useState, useMemo } from "react";
import { format, addDays, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, startOfWeek, endOfWeek, getQuarter } from "date-fns";
import { uk } from "date-fns/locale";
import { Clock, FileText, CheckCircle2, Flame, ChevronLeft, ChevronRight, Trash2, Sun, Sunset, Moon, Sunrise, CalendarPlus, Plus } from "lucide-react";
import { Modal } from "../components/Modal";
import { useAppContext } from "../context/AppContext";
import { Watermark } from "../components/Watermark";
import { toDateStr } from '../utils/date';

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

// Fine-grained time slots from 06:00 to 22:00 in 30-min increments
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

function timeToMinutes(t: string) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function Planner() {
  const {
    tasks, toggleTask, addTask, removeTask, habits,
    calendarEvents, addCalendarEvent, removeCalendarEvent,
  } = useAppContext();
  const [viewMode, setViewMode] = useState<ViewMode>('day');
  const [activeDate, setActiveDate] = useState(new Date());
  const [addModal, setAddModal] = useState(false);
  const [taskDetailModal, setTaskDetailModal] = useState<typeof tasks[0] | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [eventModal, setEventModal] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<typeof calendarEvents[0] | null>(null);
  const [newEvent, setNewEvent] = useState({ title: "", time: "10:00", endTime: "11:00", description: "", color: "blue" as 'blue' | 'emerald' | 'amber' | 'purple' | 'rose' });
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
  const currentPhase    = DAY_PHASES.find(p => p.id === currentPhaseId)!;
  const currentTimeMins = getCurrentTimeMinutes();

  const handleAddTask = () => {
    if (!newTask.title.trim()) return;
    addTask({ ...newTask, completed: false, progress: 0, date: todayStr, deadline: todayStr });
    setNewTask({ title: "", time: "09:00", duration: 30, priority: "Medium", desc: "" });
    setAddModal(false);
  };

  const handleAddEvent = () => {
    if (!newEvent.title.trim()) return;
    addCalendarEvent({ ...newEvent, title: newEvent.title.trim(), description: newEvent.description.trim(), date: todayStr });
    setNewEvent({ title: "", time: "10:00", endTime: "11:00", description: "", color: "blue" });
    setEventModal(false);
  };

  const handleDeleteTask = (id: number) => {
    removeTask(id);
    setTaskDetailModal(null);
  };

  const completedToday = dayTasks.filter(t => t.completed).length;
  const dayEvents = calendarEvents.filter(event => event.date === todayStr).sort((a, b) => a.time.localeCompare(b.time));
  const loadPct = Math.round((dayTasks.length / 8) * 100);

  // Build slot→task map: a task occupies slots within its [time, time+duration) window
  const slotTaskMap = useMemo(() => {
    const map: Record<string, typeof tasks[0]> = {};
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
    <div className="flex flex-col h-full bg-[#f8fafc] dark:bg-[#121212]">
      {/* Sticky Header */}
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-[#121212]/95 backdrop-blur-xl border-b border-gray-200/50 dark:border-gray-800 px-4 pt-4 pb-3">
        <div className="flex justify-between items-center mb-3">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Планер</h1>
          <div className="flex items-center gap-2">
            <button onClick={() => setEventModal(true)} className="flex h-8 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-[10px] font-bold text-white"><CalendarPlus size={14} /> Подія</button>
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
          <div className="flex gap-2 pb-1 overflow-x-auto no-scrollbar">
            {days.map((date, i) => {
              const isActive = isSameDay(date, activeDate);
              const isToday  = isSameDay(date, new Date());
              const dateStr  = toDateStr(date);
              const hasTasks = tasks.some(t => t.date === dateStr);
              return (
                <button key={i} onClick={() => setActiveDate(date)}
                  className={`flex flex-col items-center justify-center min-w-[50px] h-[62px] rounded-2xl border transition-all flex-shrink-0 ${
                    isActive ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 border-transparent shadow-lg' : 'bg-white dark:bg-gray-800 text-gray-500 border-gray-100 dark:border-gray-700'
                  }`}>
                  <span className="text-[9px] uppercase font-bold opacity-60">{format(date, 'eee', { locale: uk })}</span>
                  <span className="text-lg font-bold">{format(date, 'd')}</span>
                  {hasTasks && !isActive && <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-0.5" />}
                  {isToday && !isActive && !hasTasks && <div className="w-1 h-1 rounded-full bg-blue-300 mt-0.5" />}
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
              {format(currentMonth, "LLLL yyyy", { locale: uk })}
            </span>
            <button onClick={() => setCurrentMonth(m => addDays(endOfMonth(m), 1))} className="p-1">
              <ChevronRight size={20} className="text-gray-500" />
            </button>
          </div>
        )}
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 pb-28">

        {/* ── DAY VIEW */}
        {viewMode === 'day' && (
          <>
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
                  Завантаженість {format(activeDate, 'd MMM', { locale: uk })}
                </p>
                <p className="text-sm text-blue-700 dark:text-blue-400">
                  {dayTasks.length === 0 ? "День вільний — додай задачі!" : dayTasks.length > 5 ? "Висока інтенсивність. Плануйте перерви." : "Оптимальне навантаження."}
                </p>
              </div>
            </div>

            <section className="rounded-[22px] border border-purple-100 bg-purple-50/70 p-4 dark:border-purple-900/30 dark:bg-purple-900/10">
              <div className="mb-3 flex items-center justify-between">
                <div><h3 className="text-sm font-bold text-gray-900 dark:text-white">Події дня</h3><p className="text-[10px] text-gray-400">{dayEvents.length} заплановано</p></div>
                <button onClick={() => setEventModal(true)} className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-purple-600 shadow-sm dark:bg-gray-800"><Plus size={16} /></button>
              </div>
              {dayEvents.length === 0 ? (
                <button onClick={() => setEventModal(true)} className="w-full rounded-xl border border-dashed border-purple-200 py-4 text-xs font-bold text-purple-600 dark:border-purple-800">+ Додати зустріч або подію</button>
              ) : (
                <div className="space-y-2">
                  {dayEvents.map(event => (
                    <button key={event.id} onClick={() => setSelectedEvent(event)} className="flex w-full items-center gap-3 rounded-xl bg-white p-3 text-left dark:bg-gray-800">
                      <div className={`h-9 w-1 rounded-full ${EVENT_COLORS[event.color]}`} />
                      <div className="flex-1"><p className="text-sm font-bold text-gray-900 dark:text-white">{event.title}</p><p className="text-[10px] text-gray-400">{event.time}{event.endTime ? `–${event.endTime}` : ''}</p></div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Time Blocks */}
            <div className="space-y-0.5">
              {TIME_SLOTS.map((slot, idx) => {
                const slotMin  = timeToMinutes(slot);
                const isNow    = isViewingToday && currentTimeMins >= slotMin && currentTimeMins < slotMin + 30;
                const isPast   = isViewingToday && currentTimeMins > slotMin + 30;
                const task     = slotTaskMap[slot];
                // Show label only on the hour
                const showLabel = slot.endsWith(':00');
                // Is this the first slot of the task?
                const prevSlot  = idx > 0 ? TIME_SLOTS[idx - 1] : null;
                const isTaskStart = task && (!prevSlot || slotTaskMap[prevSlot]?.id !== task.id);

                return (
                  <div key={slot} className="flex gap-2 items-stretch min-h-[36px]">
                    {/* Time label column */}
                    <div className="w-12 flex-shrink-0 flex items-start pt-1">
                      {showLabel && (
                        <span className={`text-[10px] font-bold ${isPast ? 'text-gray-300 dark:text-gray-700' : isNow ? 'text-blue-500' : 'text-gray-400 dark:text-gray-600'}`}>
                          {slot}
                        </span>
                      )}
                    </div>

                    {/* Divider line */}
                    <div className="flex flex-col items-center flex-shrink-0">
                      <div className={`w-px flex-1 ${showLabel ? 'bg-gray-200 dark:bg-gray-700' : 'bg-gray-100 dark:bg-gray-800'}`} />
                      {isNow && <div className="w-2.5 h-2.5 rounded-full bg-blue-500 flex-shrink-0 ring-2 ring-blue-200 dark:ring-blue-800" />}
                    </div>

                    {/* Slot content */}
                    <div className="flex-1 py-0.5">
                      {task ? (
                        isTaskStart ? (
                          <button
                            onClick={() => setTaskDetailModal(task)}
                            className={`w-full text-left p-2.5 rounded-xl border transition-all active:scale-[0.98] relative overflow-hidden ${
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
                              {task.completed ? (
                                <CheckCircle2 size={14} className="text-emerald-500 flex-shrink-0" />
                              ) : (
                                <button
                                  onClick={e => { e.stopPropagation(); toggleTask(task.id); }}
                                  className="text-[9px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 px-1.5 py-0.5 rounded flex-shrink-0"
                                >
                                  ✓
                                </button>
                              )}
                            </div>
                          </button>
                        ) : (
                          // Continuation of same task — show thin colored stripe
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

            {/* Daily Notes */}
            <div className="space-y-3">
              <div className="bg-amber-50 dark:bg-amber-900/10 rounded-[24px] p-4 border border-amber-100 dark:border-amber-900/30">
                <div className="flex items-center gap-2 mb-3 text-amber-700 dark:text-amber-500">
                  <FileText size={16} />
                  <h3 className="font-bold text-sm uppercase tracking-wider">Нотатки дня</h3>
                </div>
                <textarea
                  className="w-full bg-white/50 dark:bg-black/20 rounded-xl p-3 text-sm text-gray-800 dark:text-gray-200 placeholder:text-amber-700/30 focus:outline-none focus:ring-2 focus:ring-amber-500/20 min-h-[90px] resize-none"
                  placeholder="Ваші думки, ідеї, інсайти..."
                />
              </div>
              <div className="bg-indigo-50 dark:bg-indigo-900/10 rounded-[24px] p-4 border border-indigo-100 dark:border-indigo-900/30">
                <div className="flex items-center gap-2 mb-3 text-indigo-700 dark:text-indigo-500">
                  <CheckCircle2 size={16} />
                  <h3 className="font-bold text-sm uppercase tracking-wider">Підсумок дня</h3>
                </div>
                <textarea
                  className="w-full bg-white/50 dark:bg-black/20 rounded-xl p-3 text-sm text-gray-800 dark:text-gray-200 placeholder:text-indigo-700/30 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 min-h-[70px] resize-none"
                  placeholder="Що вдалося? Що покращити?"
                />
              </div>
            </div>
          </>
        )}

        {/* ── WEEK VIEW */}
        {viewMode === 'week' && (
          <>
            <WeekView tasks={tasks} onSelectDay={(d) => { setActiveDate(d); setViewMode('day'); }} />
            <section>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3 uppercase tracking-wider">Звички цього тижня</h3>
              <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-4 space-y-3">
                {habits.map(h => (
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
          </>
        )}

        {/* ── MONTH VIEW */}
        {viewMode === 'month' && (
          <MonthView month={currentMonth} tasks={tasks} events={calendarEvents} onSelectDay={(d) => { setActiveDate(d); setViewMode('day'); }} />
        )}

        {/* ── YEAR VIEW */}
        {viewMode === 'year' && <YearView tasks={tasks} onSelectDay={(d) => { setActiveDate(d); setViewMode('day'); }} />}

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

          {/* Duration picker */}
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
                onClick={() => { toggleTask(taskDetailModal.id); setTaskDetailModal(null); }}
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

      <Modal isOpen={eventModal} onClose={() => setEventModal(false)} title="Нова подія">
        <div className="space-y-4">
          <p className="rounded-xl bg-blue-50 p-3 text-xs text-blue-700 dark:bg-blue-900/20 dark:text-blue-300">Подія буде додана на {format(activeDate, 'd MMMM yyyy', { locale: uk })}.</p>
          <input autoFocus value={newEvent.title} onChange={event => setNewEvent(current => ({ ...current, title: event.target.value }))} placeholder="Назва події" className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-bold text-gray-500">Початок<input type="time" value={newEvent.time} onChange={event => setNewEvent(current => ({ ...current, time: event.target.value }))} className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" /></label>
            <label className="text-xs font-bold text-gray-500">Завершення<input type="time" value={newEvent.endTime} onChange={event => setNewEvent(current => ({ ...current, endTime: event.target.value }))} className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" /></label>
          </div>
          <textarea value={newEvent.description} onChange={event => setNewEvent(current => ({ ...current, description: event.target.value }))} placeholder="Опис або нотатки" className="min-h-24 w-full resize-none rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
          <div className="flex gap-2">
            {(['blue', 'emerald', 'amber', 'purple', 'rose'] as const).map(color => <button key={color} onClick={() => setNewEvent(current => ({ ...current, color }))} className={`h-9 flex-1 rounded-xl ${EVENT_COLORS[color]} ${newEvent.color === color ? 'ring-2 ring-offset-2 ring-gray-400' : ''}`} aria-label={`Колір ${color}`} />)}
          </div>
          <button onClick={handleAddEvent} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">Додати подію</button>
        </div>
      </Modal>

      <Modal isOpen={!!selectedEvent} onClose={() => setSelectedEvent(null)} title={selectedEvent?.title || 'Подія'}>
        {selectedEvent && <div className="space-y-4">
          <p className="text-sm font-bold text-blue-600">{selectedEvent.date} · {selectedEvent.time}{selectedEvent.endTime ? `–${selectedEvent.endTime}` : ''}</p>
          <p className="rounded-xl bg-gray-50 p-4 text-sm dark:bg-gray-800">{selectedEvent.description || 'Опис не вказано'}</p>
          <button onClick={() => { removeCalendarEvent(selectedEvent.id); setSelectedEvent(null); }} className="w-full rounded-xl bg-rose-50 py-3 font-bold text-rose-600 dark:bg-rose-900/20">Видалити подію</button>
        </div>}
      </Modal>
    </div>
  );
}

// ── Day Phase Indicator ───────────────────────────────────────────────────────
function DayPhaseIndicator({ isViewingToday, currentPhaseId }: { isViewingToday: boolean; currentPhaseId: string }) {
  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar">
      {DAY_PHASES.map(phase => {
        const Icon = phase.icon;
        const isActive = isViewingToday && phase.id === currentPhaseId;
        return (
          <div
            key={phase.id}
            className={`flex items-center gap-2 px-3 py-2 rounded-2xl border flex-shrink-0 transition-all ${
              isActive
                ? `${phase.bg} ${phase.border} shadow-sm`
                : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700/50 opacity-50'
            }`}
          >
            <Icon size={14} className={isActive ? phase.color : 'text-gray-400'} />
            <div>
              <p className={`text-[10px] font-black uppercase tracking-wider leading-none ${isActive ? phase.color : 'text-gray-400'}`}>
                {phase.label}
                {isActive && <span className="ml-1 text-[8px] font-bold opacity-70">● зараз</span>}
              </p>
              <p className="text-[8px] text-gray-400 dark:text-gray-600 mt-0.5">{phase.range}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Week View ─────────────────────────────────────────────────────────────────
function WeekView({ tasks, onSelectDay }: { tasks: ReturnType<typeof useAppContext>['tasks']; onSelectDay: (d: Date) => void }) {
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }).map((_, i) => addDays(weekStart, i));

  const CATEGORIES = [
    { label: "Глибока робота", color: "bg-blue-500", tag: "Deep Work" },
    { label: "Зустрічі", color: "bg-amber-500", tag: "Meeting" },
    { label: "Адмін", color: "bg-gray-400", tag: "Admin" },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-4">
        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Огляд тижня</h3>
        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map((day, i) => {
            const dateStr = toDateStr(day);
            const dayTasks = tasks.filter(t => t.date === dateStr);
            const done = dayTasks.filter(t => t.completed).length;
            const isToday = isSameDay(day, new Date());
            return (
              <button key={i} onClick={() => onSelectDay(day)} className="flex flex-col items-center gap-1">
                <span className={`text-[9px] font-bold uppercase ${isToday ? 'text-blue-600' : 'text-gray-400'}`}>
                  {format(day, 'eee', { locale: uk })}
                </span>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${isToday ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300'}`}>
                  {format(day, 'd')}
                </div>
                <div className="flex flex-col gap-0.5 w-full">
                  {dayTasks.slice(0, 3).map((t, j) => (
                    <div key={j} className={`h-1 rounded-full ${t.completed ? 'bg-emerald-400' : t.priority === 'High' ? 'bg-rose-400' : 'bg-blue-400'}`} />
                  ))}
                  {dayTasks.length === 0 && <div className="h-1" />}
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
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-emerald-400" />
          <span className="text-[10px] font-bold text-gray-500">Виконано</span>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3">Задачі тижня</h3>
        <div className="space-y-2">
          {weekDays.map(day => {
            const dateStr = toDateStr(day);
            const dayTasks = tasks.filter(t => t.date === dateStr);
            if (dayTasks.length === 0) return null;
            return (
              <div key={dateStr}>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5 pl-1 capitalize">
                  {format(day, 'EEEE, d MMM', { locale: uk })}
                </p>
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
function MonthView({ month, tasks, events, onSelectDay }: { month: Date; tasks: ReturnType<typeof useAppContext>['tasks']; events: ReturnType<typeof useAppContext>['calendarEvents']; onSelectDay: (d: Date) => void }) {
  const monthStart = startOfMonth(month);
  const monthEnd = endOfMonth(month);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const calDays = eachDayOfInterval({ start: calStart, end: calEnd });
  const DAY_NAMES = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

  return (
    <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-4">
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
          const hasEvents = events.some(event => event.date === dateStr);
          const hasHigh = dayTasks.some(t => t.priority === 'High' && !t.completed);
          const allDone = dayTasks.length > 0 && dayTasks.every(t => t.completed);
          return (
            <button key={i} onClick={() => onSelectDay(day)}
              className={`aspect-square flex flex-col items-center justify-center rounded-xl relative transition-all ${!isCurrentMonth ? 'opacity-30' : ''} ${isToday ? 'bg-blue-600 text-white' : 'hover:bg-gray-50 dark:hover:bg-gray-700'}`}
            >
              <span className={`text-xs font-bold ${isToday ? 'text-white' : 'text-gray-700 dark:text-gray-300'}`}>{format(day, 'd')}</span>
              {dayTasks.length > 0 && (
                <div className={`w-1.5 h-1.5 rounded-full mt-0.5 ${allDone ? 'bg-emerald-400' : hasHigh ? 'bg-rose-400' : 'bg-blue-400'} ${isToday ? 'bg-white/80' : ''}`} />
              )}
              {hasEvents && <div className={`absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full bg-purple-500 ${isToday ? 'bg-white' : ''}`} />}
            </button>
          );
        })}
      </div>
      <div className="flex gap-3 mt-4 pt-3 border-t border-gray-100 dark:border-gray-700/50">
        <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-blue-400" /><span className="text-[10px] text-gray-500">Заплановано</span></div>
        <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-emerald-400" /><span className="text-[10px] text-gray-500">Виконано</span></div>
        <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-rose-400" /><span className="text-[10px] text-gray-500">Терміново</span></div>
      </div>
    </div>
  );
}

// ── Year View ─────────────────────────────────────────────────────────────────
function YearView({ tasks, onSelectDay }: { tasks: ReturnType<typeof useAppContext>['tasks']; onSelectDay: (d: Date) => void }) {
  const quarters = [
    { q: "1 кв.", months: ["Січ", "Лют", "Бер"], startM: 0, goals: [] },
    { q: "2 кв.", months: ["Квіт", "Трав", "Черв"], startM: 3, goals: [] },
    { q: "3 кв.", months: ["Лип", "Серп", "Вер"], startM: 6, goals: [] },
    { q: "4 кв.", months: ["Жовт", "Лист", "Груд"], startM: 9, goals: [] },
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

      {quarters.map(({ q, months, startM, goals }) => {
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
            <div className="grid grid-cols-3 gap-2 mb-3">
              {months.map((m, mi) => {
                const monthIdx = startM + mi;
                const monthTasks = tasks.filter(t => {
                  if (!t.date) return false;
                  const d = new Date(t.date);
                  return d.getMonth() === monthIdx && d.getFullYear() === currentYear;
                });
                return (
                  <button key={m} onClick={() => onSelectDay(new Date(currentYear, monthIdx, 1))}
                    className={`p-2 rounded-xl text-center transition-all ${monthIdx === new Date().getMonth() ? 'bg-blue-600 text-white' : 'bg-white/60 dark:bg-gray-700/50 text-gray-700 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-blue-900/20'}`}
                  >
                    <p className="text-xs font-bold">{m}</p>
                    <p className={`text-[9px] mt-0.5 ${monthIdx === new Date().getMonth() ? 'text-blue-100' : 'text-gray-400'}`}>{monthTasks.length} задач</p>
                  </button>
                );
              })}
            </div>
            <div className="space-y-1.5">
              {goals.map((goal, gi) => (
                <div key={gi} className="flex items-center gap-2">
                  <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${isActive ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'}`} />
                  <span className="text-xs text-gray-600 dark:text-gray-400">{goal}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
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
