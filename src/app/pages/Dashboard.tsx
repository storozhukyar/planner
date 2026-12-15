import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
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
  ArrowRight,
  BarChart3,
  CalendarDays,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Coffee,
  GripVertical,
  Inbox,
  Link2,
  Mic,
  MicOff,
  Plus,
  Receipt,
  Sparkles,
  StickyNote,
  Target,
  Trash2,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '../components/Modal';
import { CalendarConnectionsModal } from '../components/CalendarConnectionsModal';
import { DictateNoteModal, type StructuredNoteApplyPayload } from '../components/DictateNoteModal';
import { ExternalEventModal } from '../components/ExternalEventModal';
import { PageHero } from '../components/PageHero';
import {
  eventMatchesDate,
  formatMoney,
  isEventCompletedOnDate,
  isInternalTransfer,
  useAppContext,
  type Task,
} from '../context/AppContext';
import { useExternalCalendars } from '../context/ExternalCalendarContext';
import { useLanguage } from '../i18n/LanguageContext';
import { translateBuiltInCategory } from '../i18n/helpers';
import { toDateStr } from '../utils/date';
import { sanitizeExternalHttpUrl, type ExternalCalendarEvent } from '../utils/icsParser';
import {
  formatHabitRhythmLabel,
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

function MiniSparkline({
  points,
  stroke,
  fillId,
}: {
  points: number[];
  stroke: string;
  fillId: string;
}) {
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const span = Math.max(1, max - min);
  const width = 92;
  const height = 34;
  const stepX = points.length > 1 ? width / (points.length - 1) : width;

  const coords = points.map((val, idx) => {
    const x = Math.round(idx * stepX * 10) / 10;
    const y = Math.round((height - 5 - ((val - min) / span) * (height - 10)) * 10) / 10;
    return { x, y };
  });

  const linePath = coords.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-20 sm:w-24 h-8 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity={0.28} />
          <stop offset="100%" stopColor={stroke} stopOpacity={0.02} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${fillId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CircularProgressRing({
  pct,
  strokeColor,
  trackColor,
  label,
}: {
  pct: number;
  strokeColor: string;
  trackColor: string;
  label: string;
}) {
  const clamped = Math.max(0, Math.min(100, pct));
  const size = 128;
  const strokeWidth = 11;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center shrink-0">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={trackColor}
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold font-mono tabular-nums text-foreground leading-none">
            {clamped}%
          </span>
        </div>
      </div>
      <span className="mt-2.5 text-xs font-medium text-muted-foreground text-center">
        {label}
      </span>
    </div>
  );
}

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
  const todayDate = useMemo(() => parseISO(todayStr), [todayStr]);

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

  // Greeting by time of day
  const greetingText = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return isUk ? 'Доброго ранку' : 'Good morning';
    if (hour < 18) return isUk ? 'Доброго дня' : 'Good afternoon';
    return isUk ? 'Доброго вечора' : 'Good evening';
  }, [isUk]);

  // Quick inline & calendar states
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickTaskTarget, setQuickTaskTarget] = useState<'today' | 'inbox'>('today');
  const [quickNoteTitle, setQuickNoteTitle] = useState('');
  const [quickNoteBody, setQuickNoteBody] = useState('');
  const [quickNoteLinkTarget, setQuickNoteLinkTarget] = useState('');
  const [quickDictateAiOpen, setQuickDictateAiOpen] = useState(false);
  const [insightsTab, setInsightsTab] = useState<'weekly' | 'structure' | 'expenses'>('weekly');
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => startOfMonth(new Date()));
  const [selectedCalDate, setSelectedCalDate] = useState<string>(todayStr);
  const [connectionsOpen, setConnectionsOpen] = useState(false);
  const [selectedExternalEvent, setSelectedExternalEvent] = useState<ExternalCalendarEvent | null>(null);
  const { externalEvents, connectedSourceCount } = useExternalCalendars();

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

  const selectedCalEvents = useMemo(
    () =>
      calendarEvents
        .filter(ev => eventMatchesDate(ev, selectedCalDate))
        .sort(
          (a, b) =>
            (a.isHoliday ? -1 : 0) - (b.isHoliday ? -1 : 0) ||
            (a.time || '').localeCompare(b.time || '')
        ),
    [calendarEvents, selectedCalDate]
  );

  const selectedCalExternalEvents = useMemo(
    () => externalEvents.filter(ev => ev.date === selectedCalDate),
    [externalEvents, selectedCalDate]
  );

  const selectedCalTasks = useMemo(
    () => getPlannedTasksForDate(tasks, selectedCalDate),
    [tasks, selectedCalDate]
  );

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(calendarMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(calendarMonth), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [calendarMonth]);

  const activeDateSet = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach(tk => {
      if (tk.date) set.add(tk.date);
    });
    externalEvents.forEach(ext => {
      if (ext.date) set.add(ext.date);
    });
    calendarDays.forEach(d => {
      const ds = format(d, 'yyyy-MM-dd');
      if (calendarEvents.some(ev => eventMatchesDate(ev, ds))) {
        set.add(ds);
      }
    });
    return set;
  }, [tasks, calendarDays, calendarEvents, externalEvents]);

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

  const activeGoalsCount = useMemo(
    () => strategicGoals.filter(g => g.status !== 'completed').length,
    [strategicGoals]
  );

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

  const weeklySparkPoints = useMemo(() => {
    const pts = weekData.map(d => d.productivity);
    return pts.length >= 2 ? pts : [25, 42, 38, 60, 55, 78];
  }, [weekData]);

  const goalSparkPoints = useMemo(() => {
    if (!goalsEnabled || strategicGoals.length === 0) return [20, 35, 40, 52, 65, 70];
    const pts = strategicGoals.slice(0, 6).map(g => Math.max(10, computeGoalProgressPct(g, tasks)));
    return pts.length >= 2 ? pts : [25, Math.max(30, pts[0] || 40), Math.max(45, (pts[0] || 40) + 15)];
  }, [goalsEnabled, strategicGoals, tasks]);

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
    const pct = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : weeklyTotals.pct;
    return { totalItems, doneItems, pct };
  }, [
    todayEvents,
    todayStr,
    todayTasks.length,
    habitsEnabled,
    todayHabits.length,
    completedTodayCount,
    completedHabitsToday,
    weeklyTotals.pct,
  ]);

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

  const weekdayHeaders = isUk
    ? ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд']
    : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

  const renderPriorityBadge = (priority: Task['priority']) => {
    if (priority === 'High') {
      return (
        <span className="shrink-0 rounded-md border border-rose-500/30 bg-rose-500/12 px-2 py-0.5 text-[11px] font-medium text-rose-600 dark:text-rose-400 whitespace-nowrap">
          {isUk ? 'Високий' : 'High'}
        </span>
      );
    }
    if (priority === 'Medium') {
      return (
        <span className="shrink-0 rounded-md border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 whitespace-nowrap">
          {isUk ? 'Середній' : 'Medium'}
        </span>
      );
    }
    return (
      <span className="shrink-0 rounded-md border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300 whitespace-nowrap">
        {isUk ? 'Низький' : 'Low'}
      </span>
    );
  };

  const hasSecondaryRightWidgets =
    (habitsEnabled && dashboardPrefs.showHabits) ||
    (goalsEnabled && dashboardPrefs.showActiveGoals) ||
    (financeEnabled && dashboardPrefs.showFinanceSummary);

  return (
    <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-[1440px] mx-auto">
      {/* Hero Alpine Horizon Welcome Banner */}
      <PageHero
        showIllustration
        title={`${greetingText}, ${userProfile.firstName}!`}
        subtitle={
          isUk
            ? 'Кожен день — це нова можливість стати кращим.'
            : 'Every day is a new opportunity to grow and move forward.'
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/planner')}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover transition-colors whitespace-nowrap"
            >
              <span>{isUk ? 'Переглянути план на день' : 'View daily plan'}</span>
              <ArrowRight size={15} />
            </button>

            <button
              type="button"
              onClick={() => openAiAssistant({ tab: 'co-plan', focus: 'general' })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors whitespace-nowrap"
            >
              <Sparkles size={14} className="text-violet-600 dark:text-violet-400" />
              <span>{isUk ? 'Спланувати з ШІ' : 'Co-plan with AI'}</span>
            </button>

            {goalsEnabled && (
              <button
                type="button"
                onClick={() => navigate('/planner?tab=inbox')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3 py-2.5 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors whitespace-nowrap"
              >
                <Inbox size={14} className="text-sky-600 dark:text-sky-400" />
                <span>{t('inbox.title')}</span>
                <span className="font-mono tabular-nums text-muted-foreground">
                  · {inboxTasks.length}
                </span>
              </button>
            )}

            {overdueTasks.length > 0 && !dashboardPrefs.showSignals && (
              <button
                type="button"
                onClick={() => navigate('/planner')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/12 px-3 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/18 transition-colors whitespace-nowrap"
              >
                <AlertCircle size={14} />
                <span>
                  {isUk ? 'Прострочено' : 'Overdue'} ·{' '}
                  <span className="font-mono tabular-nums">{overdueTasks.length}</span>
                </span>
              </button>
            )}
          </>
        }
      />

      {/* Attention Signals */}
      {dashboardPrefs.showSignals && attentionSignals.length > 0 && (
        <section className="rounded-2xl border border-border bg-card divide-y divide-border shadow-xs">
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
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-amber-600 dark:text-amber-400'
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

      {/* 4 KPI Cards Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {/* KPI 1: Active Goals or Inbox */}
        <button
          type="button"
          onClick={() => navigate(goalsEnabled ? '/strategy' : '/planner?tab=inbox')}
          className="rounded-2xl border border-border bg-card p-4 text-left shadow-xs hover:border-violet-500/40 transition-colors flex flex-col justify-between gap-3 min-w-0"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-400">
                {goalsEnabled ? <Target size={18} /> : <Inbox size={18} />}
              </div>
              <span className="text-xs font-medium text-muted-foreground truncate">
                {goalsEnabled
                  ? isUk
                    ? 'Активні цілі'
                    : 'Active goals'
                  : isUk
                    ? 'У Вхідних'
                    : 'Inbox'}
              </span>
            </div>
          </div>
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-foreground leading-none">
                  {goalsEnabled ? activeGoalsCount : inboxTasks.length}
                </span>
                {goalsEnabled && weeklyFocusGoals.length > 0 && (
                  <span className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 whitespace-nowrap">
                    +{weeklyFocusGoals.length} {isUk ? 'у фокусі' : 'focus'}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground truncate">
                {goalsEnabled
                  ? isUk
                    ? 'у стратегії'
                    : 'in progress'
                  : isUk
                    ? 'без дати'
                    : 'undated'}
              </p>
            </div>
            <MiniSparkline
              points={goalSparkPoints}
              stroke={isDarkMode ? '#A78BFA' : '#7C3AED'}
              fillId="kpiGoalSpark"
            />
          </div>
        </button>

        {/* KPI 2: Tasks Today */}
        <button
          type="button"
          onClick={() => navigate('/planner')}
          className="rounded-2xl border border-border bg-card p-4 text-left shadow-xs hover:border-sky-500/40 transition-colors flex flex-col justify-between gap-3 min-w-0"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
              <CheckSquare size={18} />
            </div>
            <span className="text-xs font-medium text-muted-foreground truncate">
              {isUk ? 'Завдання сьогодні' : 'Tasks today'}
            </span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-foreground leading-none">
                  {completedTodayCount} / {todayTasks.length}
                </span>
                <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                  {taskCompletionPct}%
                </span>
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground truncate">
                {Math.max(0, todayTasks.length - completedTodayCount)}{' '}
                {isUk ? 'залишилось' : 'remaining'}
              </p>
            </div>
            <MiniSparkline
              points={weeklySparkPoints}
              stroke={isDarkMode ? '#38BDF8' : '#0284C7'}
              fillId="kpiTaskSpark"
            />
          </div>
        </button>

        {/* KPI 3: Weekly Progress */}
        <button
          type="button"
          onClick={() => navigate('/analytics')}
          className="rounded-2xl border border-border bg-card p-4 text-left shadow-xs hover:border-emerald-500/40 transition-colors flex flex-col justify-between gap-3 min-w-0"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <BarChart3 size={18} />
            </div>
            <span className="text-xs font-medium text-muted-foreground truncate">
              {isUk ? 'Прогрес тижня' : 'Weekly progress'}
            </span>
          </div>
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-foreground leading-none">
                {weeklyTotals.pct}%
              </span>
              <span className="text-[11px] font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                {weeklyTotals.done}/{weeklyTotals.total}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(weeklyTotals.pct > 0 ? 6 : 0, weeklyTotals.pct)}%`,
                  backgroundColor: isDarkMode ? '#34D399' : '#10B981',
                }}
              />
            </div>
          </div>
        </button>

        {/* KPI 4: Personal Balance (or Day Workload if finance disabled) */}
        {financeEnabled ? (
          <button
            type="button"
            onClick={() => navigate('/finance')}
            className="rounded-2xl border border-border bg-card p-4 text-left shadow-xs hover:border-emerald-500/40 transition-colors flex flex-col justify-between gap-3 min-w-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <Wallet size={18} />
              </div>
              <span className="text-xs font-medium text-muted-foreground truncate">
                {isUk ? 'Особистий баланс' : 'Personal balance'}
              </span>
            </div>
            <div className="space-y-1">
              <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 truncate leading-tight">
                {formatMoney(financeSummary.personalCash, 'UAH', language)}
              </p>
              <p className="text-[11px] tabular-nums text-muted-foreground truncate">
                {isUk ? 'Витрати міс.' : 'Month exp.'}:{' '}
                <span className="font-medium text-rose-600 dark:text-rose-400">
                  −{formatMoney(financeSummary.monthExpense, 'UAH', language)}
                </span>
              </p>
            </div>
          </button>
        ) : (
          <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between gap-3 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
                <Clock size={18} />
              </div>
              <span className="text-xs font-medium text-muted-foreground truncate">
                {isUk ? 'Ресурс дня' : 'Day capacity'}
              </span>
            </div>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-foreground leading-none">
                  {plannedHours}
                  <span className="text-xs font-normal text-muted-foreground ml-1">
                    {t('dash.hoursShort')}
                  </span>
                </span>
                <span
                  className={`text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                    workload.status === 'overloaded'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {workload.loadPct}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, workload.loadPct)}%`,
                    backgroundColor:
                      workload.status === 'overloaded'
                        ? isDarkMode ? '#FB7185' : '#E11D48'
                        : isDarkMode ? '#FBBF24' : '#F59E0B',
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Primary 3-Column Bento Workspace Grid: Plan + Calendar + Quick Notes */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
        {/* Card 1: My Plan for Today */}
        <section className="md:col-span-7 lg:col-span-5 rounded-2xl border border-border bg-card shadow-xs flex flex-col overflow-hidden min-w-0">
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border">
            <div className="flex items-center gap-2.5 min-w-0">
              <CalendarDays size={17} className="text-sky-600 dark:text-sky-400 shrink-0" />
              <h2 className="text-sm sm:text-base font-semibold text-foreground truncate">
                {isUk ? 'Мій план на сьогодні' : 'My plan for today'}
              </h2>
              <span className="font-mono text-xs tabular-nums text-muted-foreground shrink-0">
                {completedTodayCount} {isUk ? 'з' : 'of'} {todayTasks.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/planner')}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary-ink hover:underline whitespace-nowrap shrink-0"
            >
              <span>{isUk ? 'Детальніше' : 'Details'}</span>
              <ArrowRight size={13} />
            </button>
          </div>

          {/* Quick Capture Task Input */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 px-4 py-2.5 border-b border-border bg-muted/30">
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
                className="rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
                title={isUk ? 'Перемкнути Сьогодні / Вхідні' : 'Switch Today / Inbox'}
              >
                {quickTaskTarget === 'today' ? t('nav.today') : 'Inbox'}
              </button>
              <button
                type="button"
                onClick={handleQuickAddTask}
                className="rounded-lg bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors whitespace-nowrap"
              >
                {t('common.add')}
              </button>
            </div>
          </div>

          {/* Task Rows */}
          <div className="flex-1 divide-y divide-border/80">
            {todayTasks.length === 0 ? (
              <div className="px-5 py-10 text-center">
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
              todayTasks.map(task => {
                const goal = task.goalId ? strategicGoals.find(g => g.id === task.goalId) : null;
                const linkedNotes = getNotesForTask(notes, task.id);
                const metaParts: string[] = [];
                if (task.time) metaParts.push(task.time);
                if (task.duration) metaParts.push(`${task.duration} ${t('common.min')}`);
                if (goal) metaParts.push(goal.title);
                if (linkedNotes.length > 0) {
                  metaParts.push(`${linkedNotes.length} ${isUk ? 'нот.' : 'notes'}`);
                }

                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-2.5 px-4 sm:px-5 py-3 hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleTask(task.id)}
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          task.completed
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-border bg-background hover:border-emerald-500 text-transparent'
                        }`}
                        aria-label={
                          task.completed ? t('dashboard.cancel_done') : t('dashboard.mark_done')
                        }
                      >
                        <Check size={13} strokeWidth={2.75} />
                      </button>

                      <button
                        type="button"
                        onClick={() => openTaskDetail(task)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p
                          className={`text-sm font-medium leading-snug truncate ${
                            task.completed
                              ? 'line-through text-muted-foreground'
                              : 'text-foreground'
                          }`}
                        >
                          {task.title}
                        </p>
                        {metaParts.length > 0 && (
                          <p className="mt-0.5 text-[11px] text-muted-foreground truncate tabular-nums">
                            {metaParts.join(' · ')}
                          </p>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {renderPriorityBadge(task.priority)}
                      <button
                        type="button"
                        onClick={() => openTaskDetail(task)}
                        className="p-1 text-muted-foreground/60 hover:text-foreground transition-colors rounded"
                        aria-label={t('dashboard.details')}
                      >
                        <GripVertical size={14} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Card 2: Interactive Mini Month Calendar + Day Agenda */}
        <section className="md:col-span-5 lg:col-span-4 rounded-2xl border border-border bg-card shadow-xs flex flex-col min-w-0">
          <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border">
            <div className="flex items-center gap-2 min-w-0">
              <CalendarDays size={17} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
              <h2 className="text-sm sm:text-base font-semibold text-foreground truncate">
                {t('nav.calendar')}
              </h2>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setCalendarMonth(m => subMonths(m, 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                aria-label={isUk ? 'Попередній місяць' : 'Previous month'}
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCalendarMonth(startOfMonth(todayDate));
                  setSelectedCalDate(todayStr);
                }}
                className="px-1.5 text-xs font-semibold text-foreground capitalize hover:text-primary-ink transition-colors whitespace-nowrap"
              >
                {format(calendarMonth, 'LLLL yyyy', { locale: dateLocale })}
              </button>
              <button
                type="button"
                onClick={() => setCalendarMonth(m => addMonths(m, 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                aria-label={isUk ? 'Наступний місяць' : 'Next month'}
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div className="p-4 space-y-2.5">
            <div className="grid grid-cols-7 gap-1 text-center">
              {weekdayHeaders.map(dayLabel => (
                <span
                  key={dayLabel}
                  className="text-[11px] font-medium text-muted-foreground py-1"
                >
                  {dayLabel}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map(day => {
                const ds = format(day, 'yyyy-MM-dd');
                const inMonth = isSameMonth(day, calendarMonth);
                const isSelected = ds === selectedCalDate;
                const isTodayCell = isSameDay(day, todayDate);
                const hasItems = activeDateSet.has(ds);

                return (
                  <button
                    key={ds}
                    type="button"
                    onClick={() => setSelectedCalDate(ds)}
                    className={`relative flex flex-col items-center justify-center h-8 rounded-lg text-xs font-mono tabular-nums transition-colors ${
                      isSelected
                        ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                        : isTodayCell
                          ? 'bg-accent text-primary-ink font-semibold ring-1 ring-primary/40'
                          : inMonth
                            ? 'text-foreground hover:bg-muted/70'
                            : 'text-muted-foreground/45 hover:bg-muted/40'
                    }`}
                  >
                    <span>{format(day, 'd')}</span>
                    {hasItems && (
                      <span
                        className={`absolute bottom-1 h-1 w-1 rounded-full ${
                          isSelected ? 'bg-primary-foreground' : 'bg-primary'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Schedule & Capacity */}
          {dashboardPrefs.showSchedule && (
            <div className="border-t border-border px-4 py-3.5 space-y-2.5 mt-auto bg-muted/15 rounded-b-2xl">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-foreground capitalize truncate">
                  {selectedCalDate === todayStr
                    ? isUk
                      ? 'Розклад на сьогодні'
                      : 'Today’s schedule'
                    : format(parseISO(selectedCalDate), 'd MMMM', { locale: dateLocale })}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConnectionsOpen(true)}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-1.5 py-0.5 text-[10px] font-medium text-primary-ink hover:bg-muted transition-colors"
                    title={isUk ? 'Google та Microsoft Teams календарі' : 'Google & Teams calendars'}
                  >
                    <Link2 size={11} />
                    <span>{connectedSourceCount > 0 ? `${connectedSourceCount}` : 'Sync'}</span>
                  </button>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {plannedHours} / {capacityHours} {t('dash.hoursShort')} · {workloadLabel}
                  </span>
                </div>
              </div>

              {selectedCalEvents.length === 0 &&
              selectedCalExternalEvents.length === 0 &&
              selectedCalTasks.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {isUk ? 'На обраний день подій немає.' : 'No scheduled events for this day.'}
                </p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                  {selectedCalEvents.map(ev => {
                    const done = isEventCompletedOnDate(ev, selectedCalDate);
                    return (
                      <div key={ev.id} className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => toggleCalendarEvent(ev.id, selectedCalDate)}
                          className={
                            done
                              ? 'text-emerald-600 dark:text-emerald-400 shrink-0'
                              : 'text-muted-foreground/60 hover:text-emerald-600 dark:hover:text-emerald-400 shrink-0'
                          }
                          aria-label={ev.title}
                        >
                          {done ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                        </button>
                        <span
                          className={`flex-1 font-medium truncate ${
                            done ? 'line-through text-muted-foreground' : 'text-foreground'
                          }`}
                        >
                          {ev.title}
                        </span>
                        {!ev.isHoliday && ev.time && (
                          <span className="text-[11px] font-mono tabular-nums text-muted-foreground shrink-0">
                            {ev.time}
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {selectedCalExternalEvents.map(ext => {
                    const safeMeeting = sanitizeExternalHttpUrl(ext.meetingUrl);
                    const extSourceBadge =
                      ext.source === 'teams'
                        ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                        : ext.source === 'google'
                          ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                          : 'bg-teal-500/15 text-teal-700 dark:text-teal-300';
                    return (
                      <div key={ext.id} className="flex items-center gap-2 text-xs">
                        <span
                          className="h-2 w-2 rounded-full shrink-0 ml-1 mr-0.5"
                          style={{ backgroundColor: ext.color || 'var(--primary)' }}
                        />
                        <button
                          type="button"
                          onClick={() => setSelectedExternalEvent(ext)}
                          className="flex-1 min-w-0 text-left font-medium text-foreground hover:text-primary-ink truncate"
                        >
                          {ext.title}
                        </button>
                        <span className={`rounded px-1 py-0.5 text-[9px] font-semibold uppercase shrink-0 ${extSourceBadge}`}>
                          {ext.source === 'teams' ? 'Teams' : ext.source === 'google' ? 'Google' : 'iCal'}
                        </span>
                        {safeMeeting && (
                          <a
                            href={safeMeeting}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`hover:opacity-80 shrink-0 ${
                              ext.source === 'teams'
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : 'text-sky-600 dark:text-sky-400'
                            }`}
                            title={isUk ? 'Приєднатися до зустрічі' : 'Join meeting'}
                          >
                            <Video size={13} />
                          </a>
                        )}
                        {!ext.isAllDay && ext.time && (
                          <span className="text-[11px] font-mono tabular-nums text-muted-foreground shrink-0">
                            {ext.time}
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {selectedCalDate !== todayStr &&
                    selectedCalTasks.slice(0, 3).map(tk => (
                      <div key={`cal-tk-${tk.id}`} className="flex items-center gap-2 text-xs">
                        <span className="h-1.5 w-1.5 rounded-full bg-sky-500 shrink-0 ml-1.5 mr-1" />
                        <span
                          className={`flex-1 truncate ${
                            tk.completed ? 'line-through text-muted-foreground' : 'text-foreground'
                          }`}
                        >
                          {tk.title}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Card 3: Quick Notes Pad */}
        {notesEnabled && dashboardPrefs.showQuickNotes && (
          <section className="md:col-span-12 lg:col-span-3 rounded-2xl border border-border bg-card shadow-xs p-5 flex flex-col gap-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <StickyNote size={16} className="text-amber-600 dark:text-amber-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-semibold text-foreground truncate">
                  {isUk ? 'Швидкі нотатки' : 'Quick notes'}
                </h2>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={quickNoteDictation.toggle}
                  disabled={!quickNoteDictation.isSupported}
                  title={isUk ? 'Диктувати голосом' : 'Voice dictation'}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors disabled:opacity-40 whitespace-nowrap ${
                    quickNoteDictation.isRecording
                      ? 'bg-destructive text-destructive-foreground'
                      : 'border border-border bg-muted/50 text-foreground hover:bg-muted'
                  }`}
                >
                  {quickNoteDictation.isRecording ? <MicOff size={12} /> : <Mic size={12} />}
                  <span className="sm:hidden lg:inline">
                    {quickNoteDictation.isRecording ? (isUk ? 'Стоп' : 'Stop') : ''}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    quickNoteDictation.stop();
                    setQuickDictateAiOpen(true);
                  }}
                  title={isUk ? 'Диктувати й оформити через ШІ' : 'Dictate & AI format options'}
                  className="inline-flex items-center gap-1 rounded-lg border border-violet-500/30 bg-violet-500/12 text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap"
                >
                  <Sparkles size={12} />
                  <span>{isUk ? 'ШІ' : 'AI'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/notes')}
                  className="text-xs font-medium text-primary-ink hover:underline whitespace-nowrap"
                >
                  {t('nav.notes')} →
                </button>
              </div>
            </div>

            <input
              value={quickNoteTitle}
              onChange={e => setQuickNoteTitle(e.target.value)}
              placeholder={isUk ? 'Заголовок (опційно)' : 'Title (optional)'}
              className="w-full rounded-xl border border-border bg-muted/35 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
            />

            {quickNoteDictation.interimText && (
              <p className="text-[11px] text-primary-ink italic">
                {quickNoteDictation.interimText}
              </p>
            )}

            {/* Shaded note pad with floating circular primary + action button */}
            <div className="relative rounded-xl border border-border/80 bg-muted/45 focus-within:border-primary transition-colors">
              <textarea
                value={quickNoteBody}
                onChange={e => setQuickNoteBody(e.target.value)}
                rows={4}
                placeholder={isUk ? 'Додайте нотатку...' : 'Add a quick note...'}
                className="w-full bg-transparent p-3.5 pr-12 pb-12 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground outline-none resize-none"
              />
              <button
                type="button"
                onClick={handleQuickAddNote}
                aria-label={t('dash.saveNoteBtn')}
                title={t('dash.saveNoteBtn')}
                className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors"
              >
                <Plus size={18} />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <Link2 size={13} className="text-muted-foreground shrink-0" />
              <select
                value={quickNoteLinkTarget}
                onChange={e => setQuickNoteLinkTarget(e.target.value)}
                className="w-full min-w-0 rounded-lg border border-border bg-muted/35 px-2.5 py-1.5 text-xs text-foreground outline-none"
              >
                <option value="">{isUk ? 'Без прив’язки' : 'Standalone note'}</option>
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
            </div>

            {recentNotes.length > 0 && (
              <div className="pt-2 border-t border-border divide-y divide-border/70 mt-auto">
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
          </section>
        )}
      </div>

      {/* Secondary Row: Insights + Circular Progress Ring & Habits / Goals / Finance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left (7 cols): Unified Weekly Rhythm & Circular Progress Ring */}
        <section
          className={`${
            hasSecondaryRightWidgets ? 'lg:col-span-7' : 'lg:col-span-12'
          } rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4 min-w-0`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-foreground">
                {effectiveInsightsTab === 'weekly'
                  ? isUk
                    ? 'Ритм тижня та прогрес'
                    : 'Weekly rhythm & progress'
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

            <div className="inline-flex rounded-xl border border-border bg-muted/50 p-0.5 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setInsightsTab('weekly')}
                className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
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
                className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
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
                  className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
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
              <div className="flex flex-col sm:flex-row items-center gap-5">
                <div className="h-[180px] w-full flex-1 min-w-0">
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
                          borderRadius: '0.75rem',
                          color: themeTokens.cardForeground,
                          fontSize: '12px',
                        }}
                      />
                      <Bar
                        dataKey="productivity"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                        background={{ fill: themeTokens.muted, radius: 6 }}
                      >
                        {weekData.map((entry, idx) => (
                          <Cell
                            key={`wk-bar-${entry.name}-${idx}`}
                            fill={
                              entry.active
                                ? isDarkMode ? '#38BDF8' : '#0284C7'
                                : isDarkMode ? '#34D399' : '#10B981'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Circular Progress Donut Ring (Tablet/Desktop focal ring) */}
                <div className="sm:border-l sm:border-border sm:pl-6 py-1 flex justify-center">
                  <CircularProgressRing
                    pct={momentumStats.pct}
                    strokeColor={isDarkMode ? '#34D399' : '#10B981'}
                    trackColor={themeTokens.muted}
                    label={isUk ? 'Загальний прогрес' : 'Overall progress'}
                  />
                </div>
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

        {/* Right (5 cols): Habits + Weekly Focus Goals + Calm Finance Summary */}
        {hasSecondaryRightWidgets && (
          <section className="lg:col-span-5 rounded-2xl border border-border bg-card divide-y divide-border shadow-xs min-w-0">
            {/* Habits */}
            {habitsEnabled && dashboardPrefs.showHabits && (
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-foreground">{t('dashboard.habits')}</h2>
                  <button
                    type="button"
                    onClick={() => navigate('/strategy')}
                    className="text-xs font-medium text-primary-ink hover:underline whitespace-nowrap"
                  >
                    {isUk ? 'Керувати' : 'Manage'} →
                  </button>
                </div>
                {todayHabits.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {isUk ? 'Сьогодні запланованих звичок немає.' : 'No habits scheduled for today.'}
                  </p>
                ) : (
                  <div className="divide-y divide-border/80">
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
                            <span
                              className={`text-[11px] font-mono tabular-nums ${
                                isRest
                                  ? 'text-muted-foreground'
                                  : h.streak > 0
                                    ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                    : 'text-muted-foreground'
                              }`}
                            >
                              {isRest
                                ? isUk
                                  ? 'Відпочинок'
                                  : 'Rest'
                                : formatHabitRhythmLabel(h, todayStr, t('common.daysShort'), isUk)}
                            </span>
                            {!h.completedToday && (
                              <button
                                type="button"
                                onClick={() => toggleHabitRestDay(h.id, todayStr)}
                                title={isUk ? 'Позначити як день відпочинку' : 'Mark rest day'}
                                className={`rounded p-1 transition-colors ${
                                  isRest
                                    ? 'bg-amber-600 text-white'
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
                    className="text-xs font-medium text-primary-ink hover:underline whitespace-nowrap"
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
                            <span className="font-mono font-semibold tabular-nums text-violet-600 dark:text-violet-400 shrink-0">
                              {pct}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                            <div
                              className="h-full bg-violet-600 dark:bg-violet-400 rounded-full transition-all"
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

            {/* Calm Finance Summary */}
            {financeEnabled && dashboardPrefs.showFinanceSummary && (
              <div className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-foreground">{t('nav.finance')}</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openAiAssistant({ tab: 'receipt' })}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300 transition-colors whitespace-nowrap"
                    >
                      <Receipt size={12} />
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
                    <p className="mt-1 font-mono font-semibold tabular-nums text-sky-600 dark:text-sky-400 truncate">
                      {formatMoney(financeSummary.personalCash, 'UAH', language)}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-muted-foreground truncate">{t('finance.income')}</p>
                    <p className="mt-1 font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400 truncate">
                      +{formatMoney(financeSummary.monthIncome, 'UAH', language)}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-muted-foreground truncate">{t('finance.expenses')}</p>
                    <p className="mt-1 font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400 truncate">
                      −{formatMoney(financeSummary.monthExpense, 'UAH', language)}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}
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
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 transition-colors"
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

      <CalendarConnectionsModal
        isOpen={connectionsOpen}
        onClose={() => setConnectionsOpen(false)}
      />

      <ExternalEventModal
        event={selectedExternalEvent}
        onClose={() => setSelectedExternalEvent(null)}
      />

      <DictateNoteModal
        isOpen={quickDictateAiOpen}
        onClose={() => setQuickDictateAiOpen(false)}
        mode="create"
        initialText={[quickNoteTitle.trim(), quickNoteBody.trim()].filter(Boolean).join('\n\n')}
        autoStartMic={!quickNoteTitle.trim() && !quickNoteBody.trim()}
        onConfirm={(payload: StructuredNoteApplyPayload) => {
          const [kind, rawId] = quickNoteLinkTarget.split(':');
          const numericId = Number(rawId);
          const mergedLinks = {
            goalIds: Array.from(
              new Set([
                ...payload.links.goalIds,
                ...(kind === 'goal' && numericId ? [numericId] : []),
              ])
            ),
            stepIds: payload.links.stepIds,
            taskIds: Array.from(
              new Set([
                ...payload.links.taskIds,
                ...(kind === 'task' && numericId ? [numericId] : []),
              ])
            ),
            eventIds: Array.from(
              new Set([
                ...payload.links.eventIds,
                ...(kind === 'event' && numericId ? [numericId] : []),
              ])
            ),
          };
          addNote({
            title: payload.title,
            content: payload.content,
            category: payload.category,
            tags: payload.tags,
            checklist: payload.checklist,
            links: mergedLinks,
            externalLinks: [],
            isFavorite: Boolean(payload.isFavorite),
          });
          if (payload.createChecklistTasks && payload.checklist.length > 0) {
            payload.checklist.forEach(item => {
              if (!item.text.trim()) return;
              addTask({
                title: item.text.trim(),
                completed: false,
                progress: 0,
                desc: isUk ? `Із нотатки: ${payload.title}` : `From note: ${payload.title}`,
                date: '',
                duration: 30,
                priority: 'Medium',
              });
            });
          }
          setQuickNoteTitle('');
          setQuickNoteBody('');
          setQuickNoteLinkTarget('');
          toast.success(isUk ? 'Нотатку створено та структуровано' : 'Note created & structured');
        }}
      />
    </div>
  );
}
