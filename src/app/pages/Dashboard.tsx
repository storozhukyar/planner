import { useState, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import {
  Bell, CheckCircle2, Circle, ArrowUpRight, ArrowDownRight, Wallet, ChevronRight,
  Plus, Info, Flame, Play, Pause, RotateCcw, Brain, AlertTriangle, History,
  Lightbulb, ShieldAlert, Trash2, Clock, Flag, Pencil, X, SlidersHorizontal,
  SkipForward, Sparkles, NotebookPen, Loader2, Target, ShieldCheck, CalendarClock, Coins
} from 'lucide-react';
import { addDays, format } from 'date-fns';
import { toast } from 'sonner';
import { Modal } from '../components/Modal';
import { EmojiPicker } from '../components/EmojiPicker';
import { HelpTip } from '../components/HelpTip';
import { WorkspaceModeSwitch } from '../components/WorkspaceModeSwitch';
import {
  DEFAULT_POMODORO,
  formatMoney,
  isInternalTransfer,
  useAppContext,
  type CurrencyCode,
  type PomodoroSettings,
  type Recommendation,
  type RiskLevel,
  type Task,
} from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { buildFopDeadlineLabels, translateBuiltInCategory, translateRiskLevel } from '../i18n/helpers';
import { useNavigate } from 'react-router';
import { Watermark } from '../components/Watermark';
import { toDateStr } from '../utils/date';
import { deepWorkMinutes } from '../utils/stats';
import { generateDaySummaryNote } from '../ai/nexosAi';
import {
  buildGoalFlowMetrics,
  calculateFopSummary,
  computeTotalCashUah,
  generateFopTaxDeadlines,
  getAccountScope,
  getDefaultFopConfig,
  getSavingsGoalScope,
  getTransactionScope,
  matchesCategoryScope,
  matchesGoalScope,
} from '../utils/fop';

// ── Pomodoro Timer ────────────────────────────────────────────────────────────
type PomodoroPhase = 'focus' | 'shortBreak' | 'longBreak';

const POMODORO_PRESETS: { labelKey: string; focus: number; short: number; long: number }[] = [
  { labelKey: 'dash.presetClassicShort', focus: 25, short: 5, long: 15 },
  { labelKey: 'dash.presetDeepShort', focus: 50, short: 10, long: 20 },
  { labelKey: 'dash.presetSprintShort', focus: 15, short: 3, long: 10 },
];

function playPomodoroChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.46);
  } catch {
    // ignore audio restrictions
  }
}

function FocusTimer() {
  const { pomodoroSettings, updatePomodoroSettings, pomodoroLogs, recordPomodoroSession } = useAppContext();
  const { t } = useLanguage();
  const settings = pomodoroSettings || DEFAULT_POMODORO;

  const [phase, setPhase] = useState<PomodoroPhase>('focus');
  const [seconds, setSeconds] = useState(settings.focusMinutes * 60);
  const [running, setRunning] = useState(false);
  const [cycleCount, setCycleCount] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draft, setDraft] = useState<PomodoroSettings>(settings);
  const ref = useRef<ReturnType<typeof setInterval> | null>(null);

  const todayStr = toDateStr();
  const todayLog = pomodoroLogs.find(l => l.date === todayStr);

  const phaseDurationSeconds = (p: PomodoroPhase, s: PomodoroSettings) => {
    if (p === 'focus') return Math.max(1, s.focusMinutes) * 60;
    if (p === 'shortBreak') return Math.max(1, s.shortBreakMinutes) * 60;
    return Math.max(1, s.longBreakMinutes) * 60;
  };

  useEffect(() => {
    if (!running) {
      setSeconds(phaseDurationSeconds(phase, settings));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.focusMinutes, settings.shortBreakMinutes, settings.longBreakMinutes]);

  const advancePhase = (completedFocus: boolean) => {
    if (phase === 'focus') {
      if (completedFocus) {
        recordPomodoroSession(settings.focusMinutes, toDateStr());
        playPomodoroChime();
      }
      const nextCycle = cycleCount + 1;
      setCycleCount(nextCycle);
      const isLong = nextCycle % Math.max(1, settings.cyclesBeforeLongBreak) === 0;
      const nextPhase: PomodoroPhase = isLong ? 'longBreak' : 'shortBreak';
      setPhase(nextPhase);
      setSeconds(phaseDurationSeconds(nextPhase, settings));
      setRunning(Boolean(settings.autoStartBreak));
      if (completedFocus) {
        toast.success(isLong ? t('dash.focusDoneLongToast') : t('dash.focusDoneShortToast'));
      }
    } else {
      if (completedFocus) playPomodoroChime();
      setPhase('focus');
      setSeconds(phaseDurationSeconds('focus', settings));
      setRunning(Boolean(settings.autoStartBreak));
      if (completedFocus) {
        toast.info(t('dash.breakOverToast'));
      }
    }
  };

  useEffect(() => {
    if (running) {
      ref.current = setInterval(() => {
        setSeconds(s => {
          if (s <= 1) {
            if (ref.current) clearInterval(ref.current);
            setRunning(false);
            advancePhase(true);
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    } else if (ref.current) {
      clearInterval(ref.current);
    }
    return () => { if (ref.current) clearInterval(ref.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, phase, cycleCount, settings]);

  const applyPreset = (focus: number, short: number, long: number) => {
    setRunning(false);
    updatePomodoroSettings({ focusMinutes: focus, shortBreakMinutes: short, longBreakMinutes: long });
    setPhase('focus');
    setSeconds(focus * 60);
  };

  const total = phaseDurationSeconds(phase, settings);
  const pct = total > 0 ? ((total - seconds) / total) * 100 : 0;
  const R = 36; const C = 2 * Math.PI * R;
  const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const phaseLabel = phase === 'focus' ? t('dash.phaseFocusShort') : phase === 'shortBreak' ? t('dash.phaseBreakShort') : t('dash.phaseLongShort');
  const strokeColor = phase === 'focus' ? '#2563eb' : phase === 'shortBreak' ? '#10b981' : '#8b5cf6';

  return (
    <div className="bg-white dark:bg-gray-800 rounded-[24px] p-4 shadow-sm border border-gray-100 dark:border-gray-700/50">
      {/* Top Bar — always readable and >=44px touch target on mobile */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Brain size={16} className="text-blue-600" />
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">{t('dash.pomodoroCardTitle')}</h3>
          <HelpTip
            title={t('dash.pomodoroCardTitle')}
            description={t('dash.pomodoroHelpDesc')}
            tips={[
              t('dash.pomodoroTip1'),
              t('dash.pomodoroTip2'),
            ]}
          />
        </div>
        <button
          type="button"
          onClick={() => { setDraft(settings); setSettingsOpen(true); }}
          className="flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition-colors hover:bg-blue-100 dark:border-blue-900/50 dark:bg-blue-900/30 dark:text-blue-300"
          title={t('dash.pomodoroSettingsTitle')}
          aria-label={t('dash.pomodoroSettingsTitle')}
        >
          <SlidersHorizontal size={14} />
          <span>{t('pomodoro.settings')}</span>
        </button>
      </div>

      <div className="flex items-center gap-3.5">
        <div className="relative w-[88px] h-[88px] flex-shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 88 88">
            <circle cx="44" cy="44" r={R} fill="none" stroke="#f1f5f9" strokeWidth="6" className="dark:stroke-gray-700" />
            <circle cx="44" cy="44" r={R} fill="none" stroke={strokeColor} strokeWidth="6"
              strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C - (pct / 100) * C} className="transition-all duration-1000" />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[13px] font-bold tabular-nums text-gray-900 dark:text-white leading-none">{fmt(seconds)}</span>
            <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wide mt-0.5">{phaseLabel}</span>
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] text-gray-500 dark:text-gray-400 mb-2">
            {phase === 'focus'
              ? t('dash.sessionsToday', { count: todayLog?.completedSessions || 0, min: todayLog?.focusMinutes || 0 })
              : phase === 'shortBreak'
                ? t('dash.shortBreakInfo', { min: settings.shortBreakMinutes })
                : t('dash.longBreakInfo', { min: settings.longBreakMinutes })}
          </p>

          <div className="flex gap-1.5 mb-2.5 flex-wrap">
            {POMODORO_PRESETS.map(p => {
              const active = settings.focusMinutes === p.focus && settings.shortBreakMinutes === p.short;
              return (
                <button
                  key={p.labelKey}
                  type="button"
                  onClick={() => applyPreset(p.focus, p.short, p.long)}
                  className={`min-h-[36px] sm:min-h-[28px] rounded-xl px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    active
                      ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-300 dark:bg-blue-900/30 dark:text-blue-300'
                      : 'bg-gray-100 text-gray-500 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300'
                  }`}
                >
                  {p.focus}/{p.short}
                </button>
              );
            })}
          </div>

          <div className="flex gap-2 items-center flex-wrap">
            <button
              onClick={() => setRunning(r => !r)}
              className="flex min-h-[40px] sm:min-h-[34px] items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-colors"
            >
              {running ? <Pause size={13} /> : <Play size={13} />} {running ? t('dash.pauseBtn') : t('dash.startBtn')}
            </button>
            <button
              onClick={() => { setRunning(false); setPhase('focus'); setSeconds(settings.focusMinutes * 60); }}
              className="w-10 h-10 sm:w-8 sm:h-8 rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-500 flex items-center justify-center hover:bg-gray-200 transition-colors"
              aria-label={t('dash.resetTimerAria')}
              title={t('common.reset')}
            >
              <RotateCcw size={14} />
            </button>
            <button
              onClick={() => { setRunning(false); advancePhase(false); }}
              className="w-10 h-10 sm:w-8 sm:h-8 rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-500 flex items-center justify-center hover:bg-gray-200 transition-colors"
              aria-label={t('dash.nextPhaseAria')}
              title={t('dash.nextPhaseAria')}
            >
              <SkipForward size={14} />
            </button>
            <div className="flex items-center gap-1 ml-auto" title={t('dash.cycleLabel', { current: cycleCount % settings.cyclesBeforeLongBreak, total: settings.cyclesBeforeLongBreak })}>
              {Array.from({ length: Math.max(1, settings.cyclesBeforeLongBreak) }).map((_, i) => (
                <div
                  key={i}
                  className={`w-2 h-2 rounded-full ${
                    i < (cycleCount % settings.cyclesBeforeLongBreak)
                      ? 'bg-blue-600'
                      : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <Modal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} title={t('dash.pomodoroSettingsTitle')}>
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {POMODORO_PRESETS.map(p => (
              <button
                key={p.labelKey}
                type="button"
                onClick={() => setDraft(d => ({ ...d, focusMinutes: p.focus, shortBreakMinutes: p.short, longBreakMinutes: p.long }))}
                className="min-h-[44px] rounded-xl border border-gray-200 bg-gray-50 p-2 text-center text-[11px] font-bold hover:border-blue-400 dark:border-gray-700 dark:bg-gray-800"
              >
                {t(p.labelKey)}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-bold text-gray-500">
              {t('dash.workMin')}
              <input
                type="number"
                min={5}
                max={120}
                value={draft.focusMinutes}
                onChange={e => setDraft(d => ({ ...d, focusMinutes: Math.max(1, Number(e.target.value) || 25) }))}
                className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-sm font-bold dark:bg-gray-800 dark:text-white"
              />
            </label>
            <label className="text-xs font-bold text-gray-500">
              {t('dash.shortBreakMin')}
              <input
                type="number"
                min={1}
                max={45}
                value={draft.shortBreakMinutes}
                onChange={e => setDraft(d => ({ ...d, shortBreakMinutes: Math.max(1, Number(e.target.value) || 5) }))}
                className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-sm font-bold dark:bg-gray-800 dark:text-white"
              />
            </label>
            <label className="text-xs font-bold text-gray-500">
              {t('dash.longBreakMin')}
              <input
                type="number"
                min={5}
                max={60}
                value={draft.longBreakMinutes}
                onChange={e => setDraft(d => ({ ...d, longBreakMinutes: Math.max(1, Number(e.target.value) || 15) }))}
                className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-sm font-bold dark:bg-gray-800 dark:text-white"
              />
            </label>
            <label className="text-xs font-bold text-gray-500">
              {t('dash.cyclesBeforeLong')}
              <input
                type="number"
                min={2}
                max={8}
                value={draft.cyclesBeforeLongBreak}
                onChange={e => setDraft(d => ({ ...d, cyclesBeforeLongBreak: Math.max(1, Number(e.target.value) || 4) }))}
                className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-sm font-bold dark:bg-gray-800 dark:text-white"
              />
            </label>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-gray-100 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800">
            <div>
              <p className="text-xs font-bold text-gray-900 dark:text-white">{t('dash.autoStartNextLabel')}</p>
              <p className="text-[11px] text-gray-500">{t('dash.autoStartNextDesc')}</p>
            </div>
            <input
              type="checkbox"
              checked={draft.autoStartBreak}
              onChange={e => setDraft(d => ({ ...d, autoStartBreak: e.target.checked }))}
            />
          </label>

          <button
            type="button"
            onClick={() => {
              updatePomodoroSettings(draft);
              setRunning(false);
              setPhase('focus');
              setSeconds(draft.focusMinutes * 60);
              setSettingsOpen(false);
              toast.success(t('dash.pomodoroSavedToast'));
            }}
            className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white hover:bg-blue-700"
          >
            {t('dash.saveSettingsBtn')}
          </button>
        </div>
      </Modal>
    </div>
  );
}

// ── Risk Widget ───────────────────────────────────────────────────────────────
const RISK_STYLES: Record<RiskLevel, { color: string; bg: string; icon: ReactNode }> = {
  low:      { color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-900/30', icon: <ShieldAlert size={16} /> },
  medium:   { color: 'text-amber-600',   bg: 'bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-900/30',       icon: <AlertTriangle size={16} /> },
  high:     { color: 'text-orange-600',  bg: 'bg-orange-50 dark:bg-orange-900/10 border-orange-200 dark:border-orange-900/30',   icon: <AlertTriangle size={16} /> },
  critical: { color: 'text-rose-600',    bg: 'bg-rose-50 dark:bg-rose-900/10 border-rose-200 dark:border-rose-900/30',           icon: <AlertTriangle size={16} /> },
};

const BAR_COLORS: Record<RiskLevel, string> = {
  low: 'bg-emerald-500', medium: 'bg-amber-500', high: 'bg-orange-500', critical: 'bg-rose-500',
};

// ── Dashboard ─────────────────────────────────────────────────────────────────
export function Dashboard() {
  const {
    tasks, toggleTask, addTask, updateTask, removeTask,
    habits, toggleHabit, addHabit, removeHabit,
    userProfile, updateUserProfile, unreadCount,
    recommendations, riskScore,
    transactions, addTransaction, financeAccounts, budgetCategories, savingsGoals, calendarEvents, strategicGoals,
    pomodoroLogs, dayNotes, addDayNote, removeDayNote, upsertDailySummaryNote, workspaceMode,
  } = useAppContext();

  const { t, dateLocale, language } = useLanguage();
  const navigate = useNavigate();
  const today = format(new Date(), 'EEEE, d MMMM', { locale: dateLocale });

  const [kpiModal, setKpiModal] = useState<{ open: boolean; title: string; content: string }>({ open: false, title: '', content: '' });
  const [taskModal, setTaskModal] = useState<{ open: boolean; task: Task | null }>({ open: false, task: null });
  const [editTaskDraft, setEditTaskDraft] = useState<{ time: string; deadline: string; deadlineTime: string; title: string; desc: string; goalId?: number } | null>(null);
  const [addTaskModal, setAddTaskModal] = useState(false);
  const [goalTxModal, setGoalTxModal] = useState<{ open: boolean; goalId?: number; goalTitle: string }>({ open: false, goalTitle: '' });
  const [goalTxDraft, setGoalTxDraft] = useState<{
    title: string;
    amount: string;
    type: 'income' | 'expense';
    category: string;
    accountId: string;
    currency: CurrencyCode;
    isFopIncome: boolean;
  }>({
    title: '',
    amount: '',
    type: 'income',
    category: 'Фриланс',
    accountId: '',
    currency: 'UAH',
    isFopIncome: true,
  });
  const [addHabitModal, setAddHabitModal] = useState(false);
  const [habitEditMode, setHabitEditMode] = useState(false);
  const [habitToDelete, setHabitToDelete] = useState<{ id: number; name: string; icon: string } | null>(null);
  const [riskModal, setRiskModal] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState({ title: '', content: '' });
  const autoTriggeredDatesRef = useRef<Set<string>>(new Set());

  const todayStr = toDateStr();
  const [newTask, setNewTask] = useState({
    title: '',
    priority: 'Medium' as 'High' | 'Medium' | 'Low',
    time: '09:00',
    deadline: todayStr,
    deadlineTime: '18:00',
    desc: '',
    goalId: undefined as number | undefined,
  });
  const [newHabit, setNewHabit] = useState({ name: '', icon: '⭐' });

  const todayTasks = tasks.filter(t => !t.date || t.date === todayStr);
  const completedCount = todayTasks.filter(t => t.completed).length;
  const efficiency = todayTasks.length ? Math.round((completedCount / todayTasks.length) * 100) : 0;
  const habitsCompleted = habits.filter(h => h.completedToday).length;
  const maxStreak = Math.max(0, ...habits.map(h => h.streak));
  const deepWorkToday = Math.round(todayTasks.reduce((sum, t) => sum + deepWorkMinutes(t), 0) / 6) / 10;

  const isFopMode = workspaceMode === 'fop';
  const fopConfig = userProfile.fopConfig;
  const fopEnabled = Boolean(fopConfig?.enabled);
  const fopSummary = isFopMode && fopEnabled
    ? calculateFopSummary(transactions, financeAccounts, fopConfig)
    : null;
  const nextFopDeadline = (() => {
    if (!isFopMode || !fopEnabled) return null;
    const labels = buildFopDeadlineLabels(t, dateLocale);
    const deadlines = generateFopTaxDeadlines(
      fopConfig,
      new Date().getFullYear(),
      labels,
      userProfile.completedFopDeadlines || []
    );
    return deadlines.find(d => !d.completed && d.date >= todayStr) || null;
  })();

  const scopedStrategicGoals = strategicGoals.filter(g => matchesGoalScope(g, workspaceMode));
  const scopedAccounts = financeAccounts.filter(a => getAccountScope(a) === workspaceMode);
  const scopedTransactions = transactions.filter(tx => getTransactionScope(tx, financeAccounts) === workspaceMode);
  const scopedSavingsGoals = savingsGoals.filter(g => getSavingsGoalScope(g) === workspaceMode);
  const scopedBudgetCategories = budgetCategories.filter(c => matchesCategoryScope(c, workspaceMode));

  const goalFlowList = buildGoalFlowMetrics(
    scopedStrategicGoals,
    tasks,
    scopedTransactions,
    scopedSavingsGoals,
    fopConfig
  );
  const goalTitleMap = new Map(strategicGoals.map(g => [g.id, g.title]));

  const uahTransactions = scopedTransactions.filter(t => (t.currency || 'UAH') === 'UAH' && !isInternalTransfer(t));
  const totalIncome   = uahTransactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = uahTransactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const operatingCashUah = computeTotalCashUah(transactions, financeAccounts, fopConfig?.fxRates, workspaceMode);
  const cushionGoal   = scopedSavingsGoals.find(g => g.kind === 'cushion' || g.title.toLowerCase().includes('подушка'));
  const cushionMonths = totalExpenses > 0 && cushionGoal
    ? (cushionGoal.current / totalExpenses).toFixed(1)
    : '0';
  const formatK = (n: number) => n >= 1000 ? `₴${(n / 1000).toFixed(1).replace(/\.0$/, '')}${t('dash.thousandSuffix')}` : `₴${Math.round(n)}`;

  const todayAiSummary = dayNotes.find(n => n.date === todayStr && n.source === 'ai-summary');
  const recentNotes = dayNotes.filter(n => !(n.date === todayStr && n.source === 'ai-summary')).slice(0, 4);

  const handleGenerateTodaySummary = async (silent = false, targetDate = todayStr) => {
    if (!silent) setSummaryLoading(true);
    try {
      const res = await generateDaySummaryNote({
        dateStr: targetDate,
        tasks,
        habits,
        transactions,
        calendarEvents,
        pomodoroLog: pomodoroLogs.find(l => l.date === targetDate),
        strategicGoals,
        existingNotesForDay: dayNotes.filter(n => n.date === targetDate),
      });
      upsertDailySummaryNote(targetDate, {
        title: res.title,
        content: res.content,
        mood: res.mood,
        highlights: res.highlights,
        nextDayFocus: res.nextDayFocus,
        source: 'ai-summary',
        autoGenerated: silent,
      });
      if (!silent) toast.success(t('dash.summarySavedAiToast'));
    } catch (err) {
      if (!silent) {
        toast.error(err instanceof Error ? err.message : t('dash.summaryErrToast'));
      }
    } finally {
      if (!silent) setSummaryLoading(false);
    }
  };

  useEffect(() => {
    if (userProfile.autoDaySummary === false) return;
    const yesterdayStr = toDateStr(addDays(new Date(), -1));
    const hourNow = new Date().getHours();

    const hasActivityOnDate = (dStr: string) =>
      tasks.some(t => t.date === dStr && t.completed) ||
      habits.some(h => (h.completedDates || []).includes(dStr)) ||
      transactions.some(t => t.date === dStr) ||
      pomodoroLogs.some(l => l.date === dStr && l.completedSessions > 0);

    const candidateDates: string[] = [];
    if (
      !dayNotes.some(n => n.date === yesterdayStr && n.source === 'ai-summary') &&
      hasActivityOnDate(yesterdayStr)
    ) {
      candidateDates.push(yesterdayStr);
    }
    if (
      hourNow >= 20 &&
      !dayNotes.some(n => n.date === todayStr && n.source === 'ai-summary') &&
      hasActivityOnDate(todayStr)
    ) {
      candidateDates.push(todayStr);
    }

    const nextTarget = candidateDates.find(d => !autoTriggeredDatesRef.current.has(d));
    if (!nextTarget) return;
    autoTriggeredDatesRef.current.add(nextTarget);
    void handleGenerateTodaySummary(true, nextTarget);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile.autoDaySummary, todayStr, dayNotes.length]);

  const kpiItems = [
    { label: t('dashboard.efficiency'), value: `${efficiency}%`, color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400', info: t('dashboard.efficiency'), desc: t('dash.kpiEffDesc') },
    { label: t('dashboard.deep_work'), value: `${deepWorkToday} ${t('dash.hoursShort')}`, color: 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400', info: t('dashboard.deep_work'), desc: t('dash.kpiDeepWorkDesc') },
    { label: t('dashboard.streak'), value: `${maxStreak}${t('common.daysShort')}`, color: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400', info: t('dashboard.streak'), desc: t('dash.kpiStreakDesc', { days: maxStreak }) },
    { label: t('dashboard.habits'), value: `${habitsCompleted}/${habits.length}`, color: 'bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400', info: t('dashboard.habits'), desc: t('dash.kpiHabitsDesc') },
  ];

  const QUICK_ACTIONS = [
    { icon: '➕', label: t('quickCreate.task'),     action: () => setAddTaskModal(true),   color: 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300' },
    { icon: '💸', label: t('dash.quickExpense'),   action: () => navigate('/finance'),    color: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300' },
    { icon: '🎯', label: t('quickCreate.goal'),     action: () => navigate('/strategy'),   color: 'bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300' },
    { icon: '📊', label: t('nav.analytics'),       action: () => navigate('/analytics'),  color: 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300' },
  ];

  const riskCfg = RISK_STYLES[riskScore.level];
  const riskLabel = translateRiskLevel(riskScore.level, t);

  const handleAddTask = () => {
    if (!newTask.title.trim()) return;
    addTask({
      title: newTask.title.trim(),
      priority: newTask.priority,
      time: newTask.time || undefined,
      deadline: newTask.deadline || todayStr,
      deadlineTime: newTask.deadlineTime || undefined,
      desc: newTask.desc.trim(),
      completed: false,
      progress: 0,
      date: newTask.deadline || todayStr,
      goalId: newTask.goalId,
    });
    setNewTask({ title: '', priority: 'Medium', time: '09:00', deadline: todayStr, deadlineTime: '18:00', desc: '', goalId: undefined });
    setAddTaskModal(false);
  };

  const openGoalTxModal = (goalId: number, goalTitle: string) => {
    const defaultCat = scopedBudgetCategories.find(c => c.type === 'income')?.name || (isFopMode ? 'Дохід ФОП' : 'Фриланс');
    setGoalTxDraft({
      title: '',
      amount: '',
      type: 'income',
      category: defaultCat,
      accountId: scopedAccounts[0] ? String(scopedAccounts[0].id) : '',
      currency: scopedAccounts[0]?.currency || 'UAH',
      isFopIncome: isFopMode,
    });
    setGoalTxModal({ open: true, goalId, goalTitle });
  };

  const handleSaveGoalTx = () => {
    const num = Number(goalTxDraft.amount);
    if (!goalTxModal.goalId || !goalTxDraft.title.trim() || !num || num <= 0) return;
    const acc = goalTxDraft.accountId ? financeAccounts.find(a => a.id === Number(goalTxDraft.accountId)) : undefined;
    addTransaction({
      title: goalTxDraft.title.trim(),
      amount: num,
      type: goalTxDraft.type,
      category: goalTxDraft.category,
      date: todayStr,
      accountId: acc?.id,
      currency: acc?.currency || goalTxDraft.currency || 'UAH',
      goalId: goalTxModal.goalId,
      scope: acc ? getAccountScope(acc) : workspaceMode,
      isFopIncome: goalTxDraft.type === 'income' ? (isFopMode && goalTxDraft.isFopIncome) : undefined,
    });
    setGoalTxModal({ open: false, goalTitle: '' });
    toast.success(t('hub.txLinkedToast'));
  };

  const openTaskModal = (task: Task) => {
    setTaskModal({ open: true, task });
    setEditTaskDraft({
      title: task.title,
      desc: task.desc || '',
      time: task.time || '09:00',
      deadline: task.deadline || task.date || todayStr,
      deadlineTime: task.deadlineTime || '',
      goalId: task.goalId,
    });
  };

  const saveTaskEdits = () => {
    if (!taskModal.task || !editTaskDraft || !editTaskDraft.title.trim()) return;
    updateTask({
      ...taskModal.task,
      title: editTaskDraft.title.trim(),
      desc: editTaskDraft.desc.trim(),
      time: editTaskDraft.time || undefined,
      deadline: editTaskDraft.deadline || todayStr,
      deadlineTime: editTaskDraft.deadlineTime || undefined,
      date: editTaskDraft.deadline || taskModal.task.date || todayStr,
      goalId: editTaskDraft.goalId,
    });
    setTaskModal({ open: false, task: null });
    setEditTaskDraft(null);
  };

  const handleAddHabit = () => {
    if (!newHabit.name.trim()) return;
    addHabit(newHabit.name.trim(), newHabit.icon);
    setNewHabit({ name: '', icon: '⭐' });
    setAddHabitModal(false);
  };

  const handleDeleteTask = (id: number) => {
    removeTask(id);
    setTaskModal({ open: false, task: null });
  };

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6 pb-6 md:pb-8 min-h-full">

      {/* Header */}
      <header className="flex flex-wrap justify-between items-center gap-3 mt-1">
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400 capitalize mb-0.5">{today}</p>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white tracking-tight truncate">
              {t('dashboard.greeting')}, {userProfile.firstName} 👋
            </h1>
            <HelpTip
              title={t('dash.mainHelpTitle')}
              description={t('dash.mainHelpDesc')}
              tips={[
                t('dash.mainHelpTip1'),
                t('dash.mainHelpTip2'),
              ]}
            />
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <WorkspaceModeSwitch compact />
          <div className="hidden md:flex gap-2.5 items-center">
            <button
              onClick={() => navigate('/notifications')}
              className="w-10 h-10 rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-600 dark:text-gray-300 relative shadow-sm hover:scale-105 transition-transform"
              aria-label={t('notif.title')}
            >
              <Bell size={19} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 rounded-full border-2 border-white dark:border-gray-800 text-[9px] text-white font-bold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            <button
              onClick={() => navigate('/settings')}
              className="w-10 h-10 rounded-full overflow-hidden border-2 border-blue-200 dark:border-blue-900 shadow-sm hover:ring-2 hover:ring-blue-500 transition-all"
              aria-label={`${t('settings.profile')} & ${t('settings.title')}`}
            >
              {userProfile.avatar ? (
                <img src={userProfile.avatar} alt={t('settings.avatar')} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-sm">
                  {userProfile.firstName.charAt(0)}
                </div>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* FOP Tax Shield Strip — only visible inside FOP contour */}
      {isFopMode && (fopEnabled && fopSummary ? (
        <section className="rounded-[24px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <ShieldCheck size={17} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm font-bold text-gray-900 dark:text-white">{t('fop.shieldTitle')}</h2>
                  <span className="rounded-lg bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 text-[11px] font-bold text-blue-700 dark:text-blue-300">
                    {t('fop.groupBadge', { group: fopSummary.group })}
                  </span>
                </div>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                  {nextFopDeadline
                    ? t('fop.nextDeadlineShort', { date: nextFopDeadline.date, title: nextFopDeadline.title })
                    : t('fop.noUpcomingDeadlines')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/planner')}
                className="min-h-[36px] rounded-xl border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors flex items-center gap-1.5"
              >
                <CalendarClock size={14} /> {t('fop.deadlinesBtn')}
              </button>
              <button
                type="button"
                onClick={() => navigate('/finance')}
                className="min-h-[36px] rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 transition-colors flex items-center gap-1"
              >
                {t('fop.manageBtn')} <ChevronRight size={14} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-gray-100 dark:border-gray-700/70 bg-gray-50/70 dark:bg-gray-900/40 p-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-1">
                <span>{t('fop.ytdLimitLabel')}</span>
                <span className={`font-bold tabular-nums ${
                  fopSummary.limitStatus === 'danger' ? 'text-rose-600' : fopSummary.limitStatus === 'warning' ? 'text-amber-600' : 'text-emerald-600'
                }`}>
                  {fopSummary.limitUsedPct}%
                </span>
              </div>
              <p className="text-sm font-bold tabular-nums text-gray-900 dark:text-white mb-1.5">
                {formatMoney(fopSummary.ytdFopIncomeUah, 'UAH', language)}
                <span className="text-[11px] font-normal text-gray-400"> / {formatMoney(fopSummary.annualLimitUah, 'UAH', language)}</span>
              </p>
              <div className="h-1.5 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    fopSummary.limitStatus === 'danger' ? 'bg-rose-500' : fopSummary.limitStatus === 'warning' ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, fopSummary.limitUsedPct)}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-gray-100 dark:border-gray-700/70 bg-gray-50/70 dark:bg-gray-900/40 p-3">
              <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-1">{t('fop.taxReserveDue')}</p>
              <p className="text-base font-bold tabular-nums text-amber-600 dark:text-amber-400">
                {formatMoney(fopSummary.taxReserveRemainingUah, 'UAH', language)}
              </p>
              <p className="text-[11px] text-gray-400 tabular-nums mt-0.5">
                {t('fop.paidYtdShort', { amount: formatMoney(fopSummary.ytdTaxPaidUah, 'UAH', language) })}
              </p>
            </div>

            <div className="rounded-2xl border border-gray-100 dark:border-gray-700/70 bg-gray-50/70 dark:bg-gray-900/40 p-3">
              <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-1">{t('fop.netAfterTax')}</p>
              <p className={`text-base font-bold tabular-nums ${fopSummary.netSpendableAfterTaxUah >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
                {formatMoney(fopSummary.netSpendableAfterTaxUah, 'UAH', language)}
              </p>
              <p className="text-[11px] text-gray-400 tabular-nums mt-0.5">
                {t('fop.totalCashShort', { amount: formatMoney(fopSummary.totalCashUah, 'UAH', language) })}
              </p>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-[20px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <ShieldCheck size={17} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-gray-900 dark:text-white">{t('fop.enablePromptTitle')}</p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">{t('fop.enablePromptDesc')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                updateUserProfile({ fopConfig: getDefaultFopConfig(3) });
                toast.success(t('fop.enabledToast'));
              }}
              className="min-h-[38px] rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 transition-colors"
            >
              {t('fop.enableQuickBtn')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/finance')}
              className="min-h-[38px] rounded-xl border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50"
            >
              {t('fop.setupBtn')}
            </button>
          </div>
        </section>
      ))}

      {/* Goal -> Tasks -> Money Central Hub */}
      <section className="rounded-[24px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Target size={17} />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">{t('hub.title')}</h2>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">{t('hub.subtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/strategy')}
            className="min-h-[36px] rounded-xl border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50 flex items-center gap-1"
          >
            {t('hub.allProjects')} <ChevronRight size={14} />
          </button>
        </div>

        {goalFlowList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-200 dark:border-gray-700 p-5 text-center">
            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1">{t('hub.emptyTitle')}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">{t('hub.emptyDesc')}</p>
            <button
              type="button"
              onClick={() => navigate('/strategy')}
              className="min-h-[40px] rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 transition-colors"
            >
              {t('hub.createFirstGoalBtn')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {goalFlowList.slice(0, 4).map(item => (
              <div
                key={item.goal.id}
                className="rounded-2xl border border-gray-200 dark:border-gray-700/80 bg-gray-50/60 dark:bg-gray-900/35 p-3.5 flex flex-col gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => navigate('/strategy')}
                      className="text-left text-sm font-bold text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 truncate block w-full"
                    >
                      🎯 {item.goal.title}
                    </button>
                    <p className="text-[11px] text-gray-400 tabular-nums mt-0.5">
                      {item.goal.deadline ? t('hub.deadlineMeta', { date: item.goal.deadline }) : ''}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 text-xs font-bold tabular-nums text-blue-700 dark:text-blue-300">
                    {item.progressPct}%
                  </span>
                </div>

                <div className="h-1.5 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                  <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${item.progressPct}%` }} />
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700/60 p-2">
                    <p className="text-[10px] font-semibold text-gray-400 uppercase">{t('hub.colTasks')}</p>
                    <p className="font-bold tabular-nums text-gray-900 dark:text-white mt-0.5">
                      {item.tasksDone}/{item.tasksTotal}
                    </p>
                    <p className="text-[10px] tabular-nums text-gray-400">{item.focusHours} {t('dash.hoursShort')}</p>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700/60 p-2">
                    <p className="text-[10px] font-semibold text-gray-400 uppercase">{t('hub.colMoney')}</p>
                    <p className={`font-bold tabular-nums mt-0.5 ${item.netMoneyUah >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
                      {item.netMoneyUah >= 0 ? '+' : ''}{formatMoney(item.netMoneyUah, 'UAH', language)}
                    </p>
                    <p className="text-[10px] tabular-nums text-gray-400">
                      {item.reservedUah > 0 ? t('hub.reserveMeta', { amt: formatMoney(item.reservedUah, 'UAH', language) }) : t('hub.txCountMeta', { count: item.transactionCount })}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700/60 p-2">
                    <p className="text-[10px] font-semibold text-gray-400 uppercase">{t('hub.colRate')}</p>
                    <p className="font-bold tabular-nums text-gray-900 dark:text-white mt-0.5">
                      {item.effectiveHourlyRateUah !== null
                        ? `${formatMoney(item.effectiveHourlyRateUah, 'UAH', language)}/${t('dash.hoursShort')}`
                        : '—'}
                    </p>
                    <p className="text-[10px] text-gray-400">{t('hub.unitEconHint')}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setNewTask(p => ({ ...p, goalId: item.goal.id }));
                      setAddTaskModal(true);
                    }}
                    className="flex-1 min-h-[36px] rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2.5 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:border-blue-400 transition-colors flex items-center justify-center gap-1"
                  >
                    <Plus size={13} /> {t('hub.quickTaskBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => openGoalTxModal(item.goal.id, item.goal.title)}
                    className="flex-1 min-h-[36px] rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-900/20 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/35 transition-colors flex items-center justify-center gap-1"
                  >
                    <Coins size={13} /> {t('hub.quickMoneyBtn')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Responsive Desktop/Mobile Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left / Main Column */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Risk Indicator */}
          <div className="flex items-stretch gap-2">
            <button
              onClick={() => setRiskModal(true)}
              className={`flex items-center gap-3 p-3.5 rounded-[20px] border transition-all active:scale-[0.98] flex-1 text-left ${riskCfg.bg}`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${riskCfg.color} bg-white/60 dark:bg-black/20`}>
                {riskCfg.icon}
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-xs font-bold uppercase tracking-wider ${riskCfg.color}`}>{riskLabel}</span>
                  <span className={`text-sm font-black ${riskCfg.color}`}>{riskScore.total}/100</span>
                </div>
                <div className="h-1.5 bg-white/50 dark:bg-black/20 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${BAR_COLORS[riskScore.level]} transition-all duration-500`} style={{ width: `${riskScore.total}%` }} />
                </div>
              </div>
              <ChevronRight size={16} className={`${riskCfg.color} flex-shrink-0`} />
            </button>
          </div>

          {/* KPI 2x2 (or 4 cols on sm+) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {kpiItems.map(kpi => (
              <KPIItem key={kpi.label} label={kpi.label} value={kpi.value} color={kpi.color}
                onClick={() => setKpiModal({ open: true, title: kpi.info, content: kpi.desc })} />
            ))}
          </div>

          {/* Today Tasks */}
          <section>
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center gap-2">
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">{t('dashboard.focus_today')}</h2>
                  <p className="text-[11px] text-gray-400 mt-0.5">{t('dash.todayDoneOf', { done: completedCount, total: todayTasks.length })}</p>
                </div>
                <HelpTip
                  title={t('dashboard.focus_today')}
                  description={t('dash.focusHelpDesc')}
                  tips={[
                    t('dash.focusTip1'),
                    t('dash.focusTip2'),
                  ]}
                />
              </div>
              <button onClick={() => setAddTaskModal(true)} className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-600 flex items-center justify-center hover:bg-blue-100 transition-colors" aria-label={t('quickCreate.addTask')}>
                <Plus size={18} />
              </button>
            </div>
            <div className="h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full mb-3 overflow-hidden">
              <div className="h-full bg-blue-600 rounded-full transition-all duration-500" style={{ width: `${efficiency}%` }} />
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-2 space-y-1">
              {todayTasks.length === 0 ? (
                <div className="py-8 text-center text-gray-400 text-sm">
                  <p className="mb-2">{t('dashboard.days_free')}</p>
                  <button onClick={() => setAddTaskModal(true)} className="text-blue-600 font-bold text-xs">{t('dash.addTaskWithDeadline')}</button>
                </div>
              ) : todayTasks.map(task => (
                <div key={task.id} onClick={() => openTaskModal(task)}
                  className="group p-3 rounded-[16px] hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors cursor-pointer">
                  <div className="flex items-start gap-3">
                    <button onClick={e => { e.stopPropagation(); toggleTask(task.id); }}
                      className={`mt-0.5 flex-shrink-0 transition-colors ${task.completed ? 'text-emerald-500' : 'text-gray-300 hover:text-blue-500'}`}>
                      {task.completed ? <CheckCircle2 size={22} /> : <Circle size={22} />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start gap-2 mb-1">
                        <span className={`text-[14px] font-medium leading-tight truncate ${task.completed ? 'text-gray-400 line-through' : 'text-gray-900 dark:text-white'}`}>
                          {task.title}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {task.priority === 'High' && !task.completed && (
                            <span className="text-[9px] font-bold bg-rose-50 text-rose-500 px-2 py-0.5 rounded uppercase tracking-wider">{t('common.high')}</span>
                          )}
                          {task.tag && !task.completed && (
                            <span className="text-[9px] font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded uppercase tracking-wider">{task.tag}</span>
                          )}
                        </div>
                      </div>
                      {/* Start time & Deadline badges */}
                      <div className="flex flex-wrap items-center gap-2 mb-1.5 text-[10px] text-gray-500 dark:text-gray-400">
                        {task.time && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-1.5 py-0.5 font-semibold text-blue-700 dark:bg-blue-900/20 dark:text-blue-300">
                            <Clock size={10} /> {t('dash.startBadge', { time: task.time })}
                          </span>
                        )}
                        {(task.deadline || task.deadlineTime) && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-purple-50 px-1.5 py-0.5 font-semibold text-purple-700 dark:bg-purple-900/20 dark:text-purple-300">
                            <Flag size={10} /> {t('dash.deadlineBadge', { val: `${task.deadline || todayStr}${task.deadlineTime ? ` ${task.deadlineTime}` : ''}` })}
                          </span>
                        )}
                        {task.goalId && goalTitleMap.get(task.goalId) && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-700 dark:bg-indigo-900/25 dark:text-indigo-300">
                            🎯 {goalTitleMap.get(task.goalId)}
                          </span>
                        )}
                      </div>
                      {!task.completed && (
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                            <div className="h-full bg-blue-500 rounded-full" style={{ width: `${task.progress}%` }} />
                          </div>
                          <span className="text-[10px] font-bold text-gray-400">{task.progress}%</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Habits */}
          <section>
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">{t('dashboard.habits')}</h2>
                <HelpTip
                  title={t('dash.habitsHelpTitle')}
                  description={t('dash.habitsHelpDesc')}
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-gray-400">{t('dash.todayRatio', { done: habitsCompleted, total: habits.length })}</span>
                {habits.length > 0 && (
                  <button
                    onClick={() => setHabitEditMode(v => !v)}
                    className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${habitEditMode ? 'bg-rose-100 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400' : 'bg-gray-100 dark:bg-gray-800 text-gray-500'}`}
                    aria-label={t('common.edit')}
                    title={t('common.delete')}
                  >
                    <Pencil size={13} />
                  </button>
                )}
                <button onClick={() => setAddHabitModal(true)} className="w-7 h-7 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-600 flex items-center justify-center hover:bg-blue-100 transition-colors" aria-label={t('quickCreate.addHabit')}>
                  <Plus size={14} />
                </button>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-3 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
              {habits.map(h => (
                <div key={h.id} className="relative">
                  <button
                    onClick={() => habitEditMode ? setHabitToDelete({ id: h.id, name: h.name, icon: h.icon }) : toggleHabit(h.id)}
                    className="w-full flex flex-col items-center gap-1.5 p-2 rounded-2xl transition-all active:scale-95"
                  >
                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-xl transition-all ${
                      habitEditMode
                        ? 'bg-rose-50 dark:bg-rose-900/20 ring-2 ring-rose-400'
                        : h.completedToday
                          ? 'bg-blue-50 dark:bg-blue-900/30 ring-2 ring-blue-500'
                          : 'bg-gray-100 dark:bg-gray-700 opacity-60'
                    }`}>
                      {h.icon}
                    </div>
                    <span className="text-[10px] font-bold text-gray-600 dark:text-gray-300 text-center leading-tight line-clamp-2">{h.name}</span>
                    {h.streak > 0 && (
                      <span className="text-[9px] font-bold text-amber-500 flex items-center gap-0.5"><Flame size={8} />{h.streak}</span>
                    )}
                  </button>
                  {habitEditMode && (
                    <button
                      onClick={() => setHabitToDelete({ id: h.id, name: h.name, icon: h.icon })}
                      aria-label={`${t('common.delete')} ${h.name}`}
                      className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white shadow"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              ))}
              {habits.length === 0 && (
                <div className="col-span-3 sm:col-span-4 md:col-span-5 py-6 text-center text-gray-400 text-xs">
                  <p className="mb-2">{t('dashboard.no_habits')}</p>
                  <button onClick={() => setAddHabitModal(true)} className="text-blue-600 font-bold">{t('dashboard.add_first_habit')}</button>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Column on Desktop */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Quick Actions */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">{t('dashboard.quick_actions')}</h2>
              <HelpTip
                title={t('dashboard.quick_actions')}
                description={t('dash.quickHelpDesc')}
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {QUICK_ACTIONS.map(a => (
                <button key={a.label} onClick={a.action}
                  className={`flex min-h-[68px] flex-col items-center justify-center gap-1.5 p-2.5 sm:p-3 rounded-[18px] transition-all active:scale-95 ${a.color}`}>
                  <span className="text-xl">{a.icon}</span>
                  <span className="w-full truncate text-center text-[11px] font-bold sm:text-[10px]">{a.label}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Focus Timer */}
          <FocusTimer />

          {/* AI Daily Summary & Notes */}
          <section className="rounded-[24px] border border-indigo-100 bg-white p-4 shadow-sm dark:border-indigo-900/30 dark:bg-gray-800">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <NotebookPen size={16} className="text-indigo-600" />
                <h2 className="text-sm font-bold text-gray-900 dark:text-white">{t('dash.daySummaryWidgetTitle')}</h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateUserProfile({ autoDaySummary: userProfile.autoDaySummary === false })}
                  className={`rounded-lg px-2 py-1 text-[10px] font-bold transition-colors ${
                    userProfile.autoDaySummary !== false
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                      : 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400'
                  }`}
                  title={t('dash.autoToggleTitle')}
                >
                  {userProfile.autoDaySummary !== false ? t('dash.autoOn') : t('dash.autoOff')}
                </button>
                <button
                  type="button"
                  onClick={() => { setNoteDraft({ title: '', content: '' }); setNoteModalOpen(true); }}
                  className="flex h-7 items-center gap-1 rounded-lg bg-gray-100 px-2 text-[11px] font-bold text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200"
                >
                  <Plus size={12} /> {t('dash.noteBtn')}
                </button>
                <button
                  type="button"
                  disabled={summaryLoading}
                  onClick={() => handleGenerateTodaySummary(false, todayStr)}
                  className="flex h-7 items-center gap-1 rounded-lg bg-indigo-600 px-2.5 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {summaryLoading ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                  {t('dash.summaryBtn')}
                </button>
              </div>
            </div>

            {todayAiSummary ? (
              <div className="mb-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-3 dark:border-indigo-900/40 dark:bg-indigo-900/15">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                    {todayAiSummary.mood ? `${todayAiSummary.mood} ` : '✨ '}{todayAiSummary.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeDayNote(todayAiSummary.id)}
                    className="text-gray-400 hover:text-rose-500"
                    aria-label={t('common.delete')}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-gray-700 dark:text-gray-300">{todayAiSummary.content}</p>
                {todayAiSummary.highlights && todayAiSummary.highlights.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {todayAiSummary.highlights.map((h, i) => (
                      <span key={i} className="rounded-md bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-gray-800 dark:text-indigo-300">
                        ✓ {h}
                      </span>
                    ))}
                  </div>
                )}
                {todayAiSummary.nextDayFocus && todayAiSummary.nextDayFocus.length > 0 && (
                  <p className="mt-2 text-[11px] text-indigo-700 dark:text-indigo-300">
                    <b>{t('dash.summaryNextDayPrefix')}</b> {todayAiSummary.nextDayFocus.join(' · ')}
                  </p>
                )}
              </div>
            ) : (
              <p className="mb-3 rounded-xl bg-gray-50 p-2.5 text-[11px] text-gray-500 dark:bg-gray-900/50 dark:text-gray-400">
                {t('dash.dayNotesEmptyHint')}
              </p>
            )}

            {recentNotes.length > 0 && (
              <div className="space-y-1.5">
                {recentNotes.map(n => (
                  <div key={n.id} className="flex items-start justify-between gap-2 rounded-xl bg-gray-50 px-3 py-2 text-xs dark:bg-gray-900/40">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-gray-800 dark:text-gray-200">
                        {n.source === 'photo-note' ? '📷 ' : n.source === 'ai-summary' ? '✨ ' : '📝 '}
                        {n.title}
                        <span className="ml-1.5 text-[10px] font-normal text-gray-400">{n.date}</span>
                      </p>
                      <p className="line-clamp-2 text-[11px] text-gray-500 dark:text-gray-400">{n.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeDayNote(n.id)}
                      className="shrink-0 p-1 text-gray-400 hover:text-rose-500"
                      aria-label={t('common.delete')}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Finance Snapshot */}
          <section>
            <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">
                  {isFopMode ? t('dash.financeFopTitle') : t('dash.financePersonalTitle')}
                </h2>
                <span className={`rounded-lg px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                  isFopMode
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                    : 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                }`}>
                  {formatMoney(operatingCashUah, 'UAH', language)}
                </span>
                <HelpTip
                  title={t('dash.finHelpTitle')}
                  description={t('dash.finHelpDesc')}
                />
              </div>
              <div className="flex gap-2">
                <button onClick={() => navigate('/history')} className="text-[11px] font-bold text-gray-500 dark:text-gray-400 flex items-center gap-1 hover:text-gray-700">
                  <History size={13} /> {t('dashboard.journal')}
                </button>
                <button onClick={() => navigate('/finance')} className="text-[11px] font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1">
                  {t('dashboard.details')} <ChevronRight size={13} />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-white dark:bg-gray-800 rounded-[20px] p-3 shadow-sm border border-gray-100 dark:border-gray-700/50 flex flex-col items-center gap-1">
                <div className="text-emerald-500"><ArrowDownRight size={14} /></div>
                <span className="text-[13px] font-bold text-gray-900 dark:text-white">{formatK(totalIncome)}</span>
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">{t('dashboard.income')}</span>
              </div>
              <div className="bg-white dark:bg-gray-800 rounded-[20px] p-3 shadow-sm border border-gray-100 dark:border-gray-700/50 flex flex-col items-center gap-1">
                <div className="text-rose-500"><ArrowUpRight size={14} /></div>
                <span className="text-[13px] font-bold text-gray-900 dark:text-white">{formatK(totalExpenses)}</span>
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">{t('dashboard.expenses')}</span>
              </div>
              <div className="bg-white dark:bg-gray-800 rounded-[20px] p-3 shadow-sm border border-gray-100 dark:border-gray-700/50 flex flex-col items-center gap-1">
                <div className="text-blue-500"><Wallet size={14} /></div>
                <span className="text-[13px] font-bold text-gray-900 dark:text-white">{cushionMonths}{t('dash.monthsShort')}</span>
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">{t('dash.cushionShort')}</span>
              </div>
            </div>
          </section>

          {/* Recommendations */}
          {recommendations.length > 0 && (
            <section>
              <div className="flex justify-between items-center mb-3">
                <div className="flex items-center gap-2">
                  <Lightbulb size={16} className="text-amber-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">{t('dashboard.recommendations')}</h2>
                </div>
                <span className="text-[10px] text-gray-400 font-bold bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded">{t('nav.analytics')}</span>
              </div>
              <div className="space-y-2.5">
                {recommendations.slice(0, 3).map(rec => (
                  <RecommendationCard key={rec.id} rec={rec} onAction={(path) => navigate(path)} />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Risk Details Modal */}
      <Modal isOpen={riskModal} onClose={() => setRiskModal(false)} title={t('dashboard.risk_analysis')}>
        <div className="space-y-4">
          <div className={`flex items-center justify-between p-4 rounded-2xl border ${riskCfg.bg}`}>
            <div>
              <p className={`text-xs font-bold uppercase tracking-wider ${riskCfg.color}`}>{t('dashboard.risk_total')}</p>
              <p className={`text-3xl font-black ${riskCfg.color}`}>{riskScore.total}/100</p>
              <p className={`text-sm font-bold ${riskCfg.color}`}>{riskLabel}</p>
            </div>
            <div className="relative w-16 h-16">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 64 64">
                <circle cx="32" cy="32" r="26" fill="none" stroke="currentColor" strokeWidth="5" className="opacity-20" />
                <circle cx="32" cy="32" r="26" fill="none" stroke="currentColor" strokeWidth="5"
                  strokeDasharray={`${(riskScore.total / 100) * 163.4} 163.4`} strokeLinecap="round" />
              </svg>
            </div>
          </div>
          <div className="space-y-3">
            {riskScore.indicators.map((ind, i) => {
              const cfg = RISK_STYLES[ind.status];
              return (
                <div key={i} className="bg-gray-50 dark:bg-gray-800 rounded-2xl p-3.5">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-bold text-gray-800 dark:text-gray-200">{ind.label}</span>
                    <span className={`text-xs font-black ${cfg.color}`}>{ind.value}%</span>
                  </div>
                  <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden mb-1.5">
                    <div className={`h-full rounded-full ${BAR_COLORS[ind.status]}`} style={{ width: `${ind.value}%` }} />
                  </div>
                  <p className="text-[11px] text-gray-500">{ind.description}</p>
                </div>
              );
            })}
          </div>
          <button onClick={() => setRiskModal(false)} className="w-full py-3.5 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-bold rounded-xl">
            {t('help.gotIt')}
          </button>
        </div>
      </Modal>

      {/* KPI Modal */}
      <Modal isOpen={kpiModal.open} onClose={() => setKpiModal({ ...kpiModal, open: false })} title={kpiModal.title}>
        <div className="flex flex-col gap-4">
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-2xl flex gap-3 items-start">
            <Info className="text-blue-600 shrink-0 mt-1" size={20} />
            <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{kpiModal.content}</p>
          </div>
          <button onClick={() => setKpiModal({ ...kpiModal, open: false })} className="w-full py-3.5 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-bold rounded-xl">
            {t('help.gotIt')}
          </button>
        </div>
      </Modal>

      {/* Task Detail & Edit Modal */}
      <Modal isOpen={taskModal.open} onClose={() => { setTaskModal({ open: false, task: null }); setEditTaskDraft(null); }} title={taskModal.task?.title || t('quickCreate.task')}>
        {taskModal.task && editTaskDraft && (
          <div className="space-y-4">
            <div className="flex gap-2 flex-wrap">
              <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${taskModal.task.completed ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'}`}>
                {taskModal.task.completed ? `✓ ${t('common.completed')}` : t('common.in_progress')}
              </span>
              {taskModal.task.priority && (
                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${taskModal.task.priority === 'High' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}`}>
                  {t(`common.${taskModal.task.priority.toLowerCase()}`)}
                </span>
              )}
            </div>

            <div>
              <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1 block">{t('finance.title_label')}</label>
              <input
                value={editTaskDraft.title}
                onChange={e => setEditTaskDraft(d => d ? { ...d, title: e.target.value } : d)}
                className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 text-sm outline-none text-gray-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1 block">{t('planner.startTime')}</label>
                <input
                  type="time"
                  value={editTaskDraft.time}
                  onChange={e => setEditTaskDraft(d => d ? { ...d, time: e.target.value } : d)}
                  className="w-full min-w-0 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-2.5 text-xs outline-none text-gray-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1 block">{t('dash.deadlineDateLabel')}</label>
                <input
                  type="date"
                  value={editTaskDraft.deadline}
                  onChange={e => setEditTaskDraft(d => d ? { ...d, deadline: e.target.value } : d)}
                  className="w-full min-w-0 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-2.5 text-xs outline-none text-gray-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1 block">{t('dash.deadlineTimeLabel')}</label>
                <input
                  type="time"
                  value={editTaskDraft.deadlineTime}
                  onChange={e => setEditTaskDraft(d => d ? { ...d, deadlineTime: e.target.value } : d)}
                  className="w-full min-w-0 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-2.5 text-xs outline-none text-gray-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1 block">{t('hub.goalLinkLabel')}</label>
              <select
                value={editTaskDraft.goalId ?? ''}
                onChange={e => setEditTaskDraft(d => d ? { ...d, goalId: e.target.value ? Number(e.target.value) : undefined } : d)}
                className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-2.5 text-sm outline-none text-gray-900 dark:text-white"
              >
                <option value="">{t('hub.noGoalOption')}</option>
                {scopedStrategicGoals.map(g => (
                  <option key={g.id} value={g.id}>🎯 {g.title}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1 block">{t('planner.description')}</label>
              <textarea
                value={editTaskDraft.desc}
                onChange={e => setEditTaskDraft(d => d ? { ...d, desc: e.target.value } : d)}
                className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 text-sm outline-none min-h-[70px] resize-none text-gray-900 dark:text-white"
                placeholder={t('dashboard.task_desc')}
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={saveTaskEdits}
                className="flex-1 py-3 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-bold rounded-xl text-sm"
              >
                {t('common.saveChanges')}
              </button>
              <button
                onClick={() => { toggleTask(taskModal.task!.id); setTaskModal({ open: false, task: null }); }}
                className={`flex-1 py-3 font-bold rounded-xl text-sm ${taskModal.task.completed ? 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
              >
                {taskModal.task.completed ? t('dash.markUndone') : t('dash.markDoneCheck')}
              </button>
              <button
                onClick={() => handleDeleteTask(taskModal.task!.id)}
                className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-500 flex items-center justify-center hover:bg-rose-100 transition-colors flex-shrink-0"
                aria-label={t('common.delete')}
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Task Modal */}
      <Modal isOpen={addTaskModal} onClose={() => setAddTaskModal(false)} title={t('dashboard.add_task')}>
        <div className="space-y-4">
          <input className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
            placeholder={t('dashboard.task_title')} value={newTask.title} onChange={e => setNewTask(p => ({ ...p, title: e.target.value }))}
            onKeyDown={e => e.key === 'Enter' && handleAddTask()} />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">{t('layout.startTime')}</label>
              <input type="time" className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none text-gray-900 dark:text-white"
                value={newTask.time} onChange={e => setNewTask(p => ({ ...p, time: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">{t('dashboard.task_priority')}</label>
              <select className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none text-gray-900 dark:text-white"
                value={newTask.priority} onChange={e => setNewTask(p => ({ ...p, priority: e.target.value as 'High' | 'Medium' | 'Low' }))}>
                <option value="High">🔴 {t('common.high')}</option>
                <option value="Medium">🟡 {t('common.medium')}</option>
                <option value="Low">🟢 {t('common.low')}</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">{t('dash.deadlineDateLabel')}</label>
              <input type="date" value={newTask.deadline} onChange={e => setNewTask(p => ({ ...p, deadline: e.target.value }))} className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none text-gray-900 dark:text-white" />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">{t('dash.deadlineTimeLabel')}</label>
              <input type="time" value={newTask.deadlineTime} onChange={e => setNewTask(p => ({ ...p, deadlineTime: e.target.value }))} className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none text-gray-900 dark:text-white" />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">{t('hub.goalLinkLabel')}</label>
            <select
              value={newTask.goalId ?? ''}
              onChange={e => setNewTask(p => ({ ...p, goalId: e.target.value ? Number(e.target.value) : undefined }))}
              className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none text-gray-900 dark:text-white"
            >
              <option value="">{t('hub.noGoalOption')}</option>
              {scopedStrategicGoals.map(g => (
                <option key={g.id} value={g.id}>🎯 {g.title}</option>
              ))}
            </select>
          </div>
          <textarea className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none min-h-[70px] resize-none text-gray-900 dark:text-white"
            placeholder={t('dashboard.task_desc')} value={newTask.desc} onChange={e => setNewTask(p => ({ ...p, desc: e.target.value }))} />
          <button onClick={handleAddTask} className="w-full py-3.5 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-colors">
            {t('quickCreate.addTask')}
          </button>
        </div>
      </Modal>

      {/* Quick Goal Transaction Modal */}
      <Modal
        isOpen={goalTxModal.open}
        onClose={() => setGoalTxModal({ open: false, goalTitle: '' })}
        title={t('hub.goalTxModalTitle', { goal: goalTxModal.goalTitle })}
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                const cat = scopedBudgetCategories.find(c => c.type === 'income')?.name || (isFopMode ? 'Дохід ФОП' : 'Фриланс');
                setGoalTxDraft(d => ({ ...d, type: 'income', category: cat }));
              }}
              className={`min-h-[40px] rounded-xl text-xs font-bold border transition-colors ${
                goalTxDraft.type === 'income'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                  : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
              }`}
            >
              {t('finance.income')}
            </button>
            <button
              type="button"
              onClick={() => {
                const cat = scopedBudgetCategories.find(c => c.type === 'expense')?.name || 'Освіта';
                setGoalTxDraft(d => ({ ...d, type: 'expense', category: cat }));
              }}
              className={`min-h-[40px] rounded-xl text-xs font-bold border transition-colors ${
                goalTxDraft.type === 'expense'
                  ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                  : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
              }`}
            >
              {t('finance.expenses')}
            </button>
          </div>
          <input
            value={goalTxDraft.title}
            onChange={e => setGoalTxDraft(d => ({ ...d, title: e.target.value }))}
            placeholder={t('finance.opNamePh')}
            className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 p-3 text-sm outline-none text-gray-900 dark:text-white"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="number"
              min={0}
              step="0.01"
              value={goalTxDraft.amount}
              onChange={e => setGoalTxDraft(d => ({ ...d, amount: e.target.value }))}
              placeholder={t('finance.amount')}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 p-3 text-sm tabular-nums outline-none text-gray-900 dark:text-white"
            />
            <select
              value={goalTxDraft.category}
              onChange={e => setGoalTxDraft(d => ({ ...d, category: e.target.value }))}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 p-3 text-sm outline-none text-gray-900 dark:text-white"
            >
              {scopedBudgetCategories
                .filter(c => c.type === goalTxDraft.type)
                .map(c => (
                  <option key={c.id} value={c.name}>
                    {c.emoji} {translateBuiltInCategory(c.name, t)}
                  </option>
                ))}
            </select>
          </div>
          {scopedAccounts.length > 0 && (
            <select
              value={goalTxDraft.accountId}
              onChange={e => {
                const acc = scopedAccounts.find(a => a.id === Number(e.target.value));
                setGoalTxDraft(d => ({
                  ...d,
                  accountId: e.target.value,
                  currency: acc?.currency || 'UAH',
                }));
              }}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 p-3 text-sm outline-none text-gray-900 dark:text-white"
            >
              {scopedAccounts.map(a => (
                <option key={a.id} value={a.id}>
                  {a.icon || '💳'} {a.name} ({a.currency})
                </option>
              ))}
            </select>
          )}
          {isFopMode && goalTxDraft.type === 'income' && (
            <label className="flex items-center justify-between rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-3 py-2.5 text-xs font-semibold text-gray-700 dark:text-gray-200 cursor-pointer">
              <span>{t('fop.includeInFopIncome')}</span>
              <input
                type="checkbox"
                checked={goalTxDraft.isFopIncome}
                onChange={e => setGoalTxDraft(d => ({ ...d, isFopIncome: e.target.checked }))}
              />
            </label>
          )}
          <button
            type="button"
            onClick={handleSaveGoalTx}
            className="w-full min-h-[44px] rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors"
          >
            {t('finance.saveOpBtn')}
          </button>
        </div>
      </Modal>

      {/* Add Habit Modal */}
      <Modal isOpen={addHabitModal} onClose={() => setAddHabitModal(false)} title={t('dashboard.add_habit')}>
        <div className="space-y-4">
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">{t('dashboard.habit_name')}</label>
            <input
              className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
              placeholder={t('dashboard.habit_placeholder')}
              value={newHabit.name}
              onChange={e => setNewHabit(p => ({ ...p, name: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && handleAddHabit()}
            />
          </div>
          <EmojiPicker value={newHabit.icon} onChange={icon => setNewHabit(current => ({ ...current, icon }))} label={t('dashboard.habit_icon')} />
          <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 flex items-center gap-3">
            <span className="text-2xl">{newHabit.icon}</span>
            <p className="text-sm font-bold text-gray-900 dark:text-white">{newHabit.name || t('dashboard.habit_name')}</p>
          </div>
          <button onClick={handleAddHabit} className="w-full py-3.5 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-colors">
            {t('quickCreate.addHabit')}
          </button>
        </div>
      </Modal>

      {/* Delete Habit Confirmation Modal */}
      <Modal isOpen={!!habitToDelete} onClose={() => setHabitToDelete(null)} title={t('dash.deleteHabitQuestion')}>
        {habitToDelete && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {t('dash.deleteHabitBody', { icon: habitToDelete.icon, name: habitToDelete.name })}
            </p>
            <div className="flex gap-3">
              <button onClick={() => setHabitToDelete(null)} className="flex-1 py-3 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 font-bold rounded-xl">
                {t('common.cancel')}
              </button>
              <button
                onClick={() => {
                  removeHabit(habitToDelete.id);
                  setHabitToDelete(null);
                  if (habits.length <= 1) setHabitEditMode(false);
                }}
                className="flex-1 py-3 bg-rose-600 text-white font-bold rounded-xl"
              >
                {t('common.delete')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Manual Note Modal */}
      <Modal isOpen={noteModalOpen} onClose={() => setNoteModalOpen(false)} title={t('dash.newManualNoteTitle')}>
        <div className="space-y-3">
          <input
            autoFocus
            value={noteDraft.title}
            onChange={e => setNoteDraft(n => ({ ...n, title: e.target.value }))}
            placeholder={t('dash.noteTitlePh')}
            className="w-full rounded-xl bg-gray-50 p-3 text-sm outline-none dark:bg-gray-800 dark:text-white"
          />
          <textarea
            value={noteDraft.content}
            onChange={e => setNoteDraft(n => ({ ...n, content: e.target.value }))}
            placeholder={t('dash.noteContentPh')}
            className="min-h-28 w-full resize-none rounded-xl bg-gray-50 p-3 text-sm outline-none dark:bg-gray-800 dark:text-white"
          />
          <button
            type="button"
            onClick={() => {
              if (!noteDraft.content.trim()) return;
              addDayNote({
                title: noteDraft.title.trim() || t('dash.manualNoteFallback'),
                content: noteDraft.content.trim(),
                date: todayStr,
                source: 'manual',
              });
              setNoteModalOpen(false);
              toast.success(t('dash.savedToast'));
            }}
            className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white hover:bg-indigo-700"
          >
            {t('dash.saveNoteBtn')}
          </button>
        </div>
      </Modal>

      <Watermark />
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────
function KPIItem({ label, value, color, onClick }: { label: string; value: string; color: string; onClick: () => void }) {
  return (
    <div onClick={onClick} className={`p-4 rounded-[20px] cursor-pointer transition-all active:scale-95 ${color}`}>
      <p className="text-[11px] font-bold uppercase tracking-wider opacity-70 mb-1">{label}</p>
      <p className="text-[22px] font-bold leading-none">{value}</p>
    </div>
  );
}

const TYPE_COLORS: Record<string, string> = {
  productivity: 'border-l-blue-500',
  finance: 'border-l-emerald-500',
  health: 'border-l-rose-500',
  strategy: 'border-l-purple-500',
};

const CONFIDENCE_COLORS = (v: number) =>
  v >= 85 ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20' :
  v >= 70 ? 'text-amber-600 bg-amber-50 dark:bg-amber-900/20' :
  'text-gray-600 bg-gray-100 dark:bg-gray-700';

function RecommendationCard({ rec, onAction }: { rec: Recommendation; onAction: (path: string) => void }) {
  return (
    <div className={`bg-white dark:bg-gray-800 rounded-[20px] p-4 shadow-sm border border-gray-100 dark:border-gray-700/50 border-l-4 ${TYPE_COLORS[rec.type]}`}>
      <div className="flex items-start gap-3">
        <span className="text-xl flex-shrink-0">{rec.icon}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <p className="text-sm font-bold text-gray-900 dark:text-white">{rec.title}</p>
            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full flex-shrink-0 ${CONFIDENCE_COLORS(rec.confidence)}`}>
              {rec.confidence}%
            </span>
          </div>
          <p className="text-[12px] text-gray-500 dark:text-gray-400 leading-relaxed mb-2">{rec.description}</p>
          {rec.action && (
            <button
              onClick={() => onAction(rec.action!.path)}
              className="text-[11px] font-bold text-blue-600 dark:text-blue-400"
            >
              {rec.action.label} →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
