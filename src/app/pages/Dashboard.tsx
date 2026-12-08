import { useState, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Bell, CheckCircle2, Circle, Target, ArrowUpRight, ArrowDownRight, Wallet, ChevronRight, Plus, Info, Flame, Play, Pause, RotateCcw, Brain, TrendingUp, AlertTriangle, Zap, History, Lightbulb, ShieldAlert, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { uk } from 'date-fns/locale';
import { Modal } from '../components/Modal';
import { FloatingActionButton } from '../components/FloatingActionButton';
import { useAppContext, Recommendation, RiskLevel } from '../context/AppContext';
import { useNavigate } from 'react-router';
import { Watermark } from '../components/Watermark';

// ── Pomodoro Timer ────────────────────────────────────────────────────────────
const POMODORO = 25 * 60;
const BREAK_T = 5 * 60;

function FocusTimer() {
  const [seconds, setSeconds] = useState(POMODORO);
  const [running, setRunning] = useState(false);
  const [isBreak, setIsBreak] = useState(false);
  const [sessions, setSessions] = useState(0);
  const ref = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (running) {
      ref.current = setInterval(() => {
        setSeconds(s => {
          if (s <= 1) {
            clearInterval(ref.current!);
            setRunning(false);
            if (!isBreak) { setSessions(n => n + 1); setIsBreak(true); setSeconds(BREAK_T); }
            else { setIsBreak(false); setSeconds(POMODORO); }
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    } else if (ref.current) clearInterval(ref.current);
    return () => { if (ref.current) clearInterval(ref.current); };
  }, [running, isBreak]);

  const total = isBreak ? BREAK_T : POMODORO;
  const pct = ((total - seconds) / total) * 100;
  const R = 36; const C = 2 * Math.PI * R;
  const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-[24px] p-4 shadow-sm border border-gray-100 dark:border-gray-700/50">
      <div className="flex items-center gap-3">
        <div className="relative w-[88px] h-[88px] flex-shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 88 88">
            <circle cx="44" cy="44" r={R} fill="none" stroke="#f1f5f9" strokeWidth="6" className="dark:stroke-gray-700" />
            <circle cx="44" cy="44" r={R} fill="none" stroke={isBreak ? '#10b981' : '#2563eb'} strokeWidth="6"
              strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C - (pct / 100) * C} className="transition-all duration-1000" />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[13px] font-bold text-gray-900 dark:text-white leading-none">{fmt(seconds)}</span>
            <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wide mt-0.5">{isBreak ? 'break' : 'focus'}</span>
          </div>
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <Brain size={14} className="text-blue-600" />
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Фокус-таймер</h3>
          </div>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 mb-3">
            {isBreak ? 'Перерва — відпочинь 🌿' : `Сесій сьогодні: ${sessions}`}
          </p>
          <div className="flex gap-2 items-center">
            <button onClick={() => setRunning(r => !r)} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-colors">
              {running ? <Pause size={12} /> : <Play size={12} />} {running ? 'Пауза' : 'Старт'}
            </button>
            <button onClick={() => { setRunning(false); setIsBreak(false); setSeconds(POMODORO); }} className="w-7 h-7 rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-500 flex items-center justify-center hover:bg-gray-200 transition-colors">
              <RotateCcw size={13} />
            </button>
            {sessions > 0 && (
              <div className="flex items-center gap-1 ml-auto">
                {Array.from({ length: Math.min(sessions, 4) }).map((_, i) => <div key={i} className="w-2 h-2 rounded-full bg-blue-600" />)}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Risk Widget ───────────────────────────────────────────────────────────────
const RISK_CONFIG: Record<RiskLevel, { color: string; bg: string; label: string; icon: ReactNode }> = {
  low:      { color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-900/30', label: 'Низький ризик', icon: <ShieldAlert size={16} /> },
  medium:   { color: 'text-amber-600',   bg: 'bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-900/30',       label: 'Середній ризик', icon: <AlertTriangle size={16} /> },
  high:     { color: 'text-orange-600',  bg: 'bg-orange-50 dark:bg-orange-900/10 border-orange-200 dark:border-orange-900/30',   label: 'Високий ризик', icon: <AlertTriangle size={16} /> },
  critical: { color: 'text-rose-600',    bg: 'bg-rose-50 dark:bg-rose-900/10 border-rose-200 dark:border-rose-900/30',           label: 'Критичний ризик', icon: <AlertTriangle size={16} /> },
};

const BAR_COLORS: Record<RiskLevel, string> = {
  low: 'bg-emerald-500', medium: 'bg-amber-500', high: 'bg-orange-500', critical: 'bg-rose-500',
};

// ── Dashboard ─────────────────────────────────────────────────────────────────
export function Dashboard() {
  const {
    tasks, toggleTask, addTask, removeTask,
    habits, toggleHabit, addHabit,
    userProfile, unreadCount,
    recommendations, riskScore,
    transactions, savingsGoals,
  } = useAppContext();

  const navigate = useNavigate();
  const today = format(new Date(), 'EEEE, d MMMM', { locale: uk });

  const [kpiModal, setKpiModal] = useState<{ open: boolean; title: string; content: string }>({ open: false, title: '', content: '' });
  const [taskModal, setTaskModal] = useState<{ open: boolean; task: typeof tasks[0] | null }>({ open: false, task: null });
  const [addTaskModal, setAddTaskModal] = useState(false);
  const [addHabitModal, setAddHabitModal] = useState(false);
  const [riskModal, setRiskModal] = useState(false);
  const [newTask, setNewTask] = useState({ title: '', priority: 'Medium' as 'High' | 'Medium' | 'Low', time: '', desc: '' });
  const [newHabit, setNewHabit] = useState({ name: '', icon: '⭐' });

  const todayStr = new Date().toISOString().split('T')[0];
  const todayTasks = tasks.filter(t => !t.date || t.date === todayStr);
  const completedCount = todayTasks.filter(t => t.completed).length;
  const efficiency = todayTasks.length ? Math.round((completedCount / todayTasks.length) * 100) : 0;
  const habitsCompleted = habits.filter(h => h.completedToday).length;
  const maxStreak = Math.max(0, ...habits.map(h => h.streak));

  // Real finance computations
  const totalIncome   = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const cushionGoal   = savingsGoals.find(g => g.title.toLowerCase().includes('подушка'));
  const cushionMonths = totalExpenses > 0 && cushionGoal
    ? (cushionGoal.current / totalExpenses).toFixed(1)
    : '0';
  const formatK = (n: number) => n >= 1000 ? `₴${(n / 1000).toFixed(0)}к` : `₴${n}`;

  const kpiItems = [
    { label: 'Ефективність', value: `${efficiency}%`, color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400', info: 'Ефективність виконання', desc: 'Відсоток виконаних задач із запланованих на сьогодні. Ціль: >80%.' },
    { label: 'Deep Work',     value: '4.5 год',        color: 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400',           info: 'Deep Work',                 desc: 'Час у стані повної концентрації над складними задачами без відволікань.' },
    { label: 'Streak',        value: `${maxStreak}д`,  color: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400',       info: 'Streak — Безперервна серія', desc: `Максимальна кількість днів безперервного виконання звичок. Рекорд: ${maxStreak} днів.` },
    { label: 'Звички',        value: `${habitsCompleted}/${habits.length}`, color: 'bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400', info: 'Звички сьогодні', desc: 'Кількість виконаних звичок сьогодні. Виконай усі для збереження streak.' },
  ];

  const QUICK_ACTIONS = [
    { icon: '➕', label: 'Задача',    action: () => setAddTaskModal(true),   color: 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300' },
    { icon: '💸', label: 'Витрата',  action: () => navigate('/finance'),    color: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300' },
    { icon: '🎯', label: 'OKR',      action: () => navigate('/strategy'),   color: 'bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300' },
    { icon: '📊', label: 'Аналітика',action: () => navigate('/analytics'),  color: 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300' },
  ];

  const HABIT_EMOJIS = ['🧘','🏃','📚','💧','🚫','🍎','🧹','💊','🎸','✍️','🌅','🏋️'];

  const riskCfg = RISK_CONFIG[riskScore.level];

  const handleAddTask = () => {
    if (!newTask.title.trim()) return;
    addTask({ ...newTask, completed: false, progress: 0, date: todayStr });
    setNewTask({ title: '', priority: 'Medium', time: '', desc: '' });
    setAddTaskModal(false);
  };

  const handleAddHabit = () => {
    if (!newHabit.name.trim()) return;
    addHabit(newHabit.name, newHabit.icon);
    setNewHabit({ name: '', icon: '⭐' });
    setAddHabitModal(false);
  };

  const handleDeleteTask = (id: number) => {
    removeTask(id);
    setTaskModal({ open: false, task: null });
  };

  return (
    <div className="flex flex-col gap-5 p-5 pb-28 min-h-full bg-[#f8fafc] dark:bg-[#121212]">

      {/* Header */}
      <header className="flex justify-between items-center mt-2">
        <div>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400 capitalize mb-0.5">{today}</p>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            Привіт, {userProfile.firstName} 👋
          </h1>
        </div>
        <div className="flex gap-2.5 items-center">
          <button
            onClick={() => navigate('/notifications')}
            className="w-10 h-10 rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-600 dark:text-gray-300 relative shadow-sm hover:scale-105 transition-transform"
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
          >
            <div className="w-full h-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-sm">
              {userProfile.firstName.charAt(0)}
            </div>
          </button>
        </div>
      </header>

      {/* Risk Indicator */}
      <button
        onClick={() => setRiskModal(true)}
        className={`flex items-center gap-3 p-3.5 rounded-[20px] border transition-all active:scale-[0.98] w-full text-left ${riskCfg.bg}`}
      >
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${riskCfg.color} bg-white/60 dark:bg-black/20`}>
          {riskCfg.icon}
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between mb-1">
            <span className={`text-xs font-bold uppercase tracking-wider ${riskCfg.color}`}>{riskCfg.label}</span>
            <span className={`text-sm font-black ${riskCfg.color}`}>{riskScore.total}/100</span>
          </div>
          <div className="h-1.5 bg-white/50 dark:bg-black/20 rounded-full overflow-hidden">
            <div className={`h-full rounded-full ${BAR_COLORS[riskScore.level]} transition-all duration-500`} style={{ width: `${riskScore.total}%` }} />
          </div>
        </div>
        <ChevronRight size={16} className={`${riskCfg.color} flex-shrink-0`} />
      </button>

      {/* KPI 2×2 */}
      <div className="grid grid-cols-2 gap-3">
        {kpiItems.map(kpi => (
          <KPIItem key={kpi.label} label={kpi.label} value={kpi.value} color={kpi.color}
            onClick={() => setKpiModal({ open: true, title: kpi.info, content: kpi.desc })} />
        ))}
      </div>

      {/* Quick Actions */}
      <section>
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-3">Швидкі дії</h2>
        <div className="grid grid-cols-4 gap-2">
          {QUICK_ACTIONS.map(a => (
            <button key={a.label} onClick={a.action}
              className={`flex flex-col items-center gap-1.5 p-3 rounded-[18px] transition-all active:scale-95 ${a.color}`}>
              <span className="text-xl">{a.icon}</span>
              <span className="text-[10px] font-bold">{a.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Recommendations */}
      {recommendations.length > 0 && (
        <section>
          <div className="flex justify-between items-center mb-3">
            <div className="flex items-center gap-2">
              <Lightbulb size={16} className="text-amber-500" />
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Рекомендації</h2>
            </div>
            <span className="text-[10px] text-gray-400 font-bold bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded">Аналітичне ядро</span>
          </div>
          <div className="space-y-2.5">
            {recommendations.slice(0, 3).map(rec => (
              <RecommendationCard key={rec.id} rec={rec} onAction={(path) => navigate(path)} />
            ))}
          </div>
        </section>
      )}

      {/* Focus Timer */}
      <FocusTimer />

      {/* Today Tasks */}
      <section>
        <div className="flex justify-between items-center mb-3">
          <div>
            <h2 className="text-base font-bold text-gray-900 dark:text-white">Фокус на сьогодні</h2>
            <p className="text-[11px] text-gray-400 mt-0.5">{completedCount} з {todayTasks.length} виконано</p>
          </div>
          <button onClick={() => setAddTaskModal(true)} className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-600 flex items-center justify-center hover:bg-blue-100 transition-colors">
            <Plus size={18} />
          </button>
        </div>
        <div className="h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full mb-3 overflow-hidden">
          <div className="h-full bg-blue-600 rounded-full transition-all duration-500" style={{ width: `${efficiency}%` }} />
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-2 space-y-1">
          {todayTasks.length === 0 ? (
            <div className="py-8 text-center text-gray-400 text-sm">
              <p className="mb-2">День вільний! 🎉</p>
              <button onClick={() => setAddTaskModal(true)} className="text-blue-600 font-bold text-xs">+ Додати задачу</button>
            </div>
          ) : todayTasks.map(task => (
            <div key={task.id} onClick={() => setTaskModal({ open: true, task })}
              className="group p-3 rounded-[16px] hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors cursor-pointer">
              <div className="flex items-start gap-3">
                <button onClick={e => { e.stopPropagation(); toggleTask(task.id); }}
                  className={`mt-0.5 flex-shrink-0 transition-colors ${task.completed ? 'text-emerald-500' : 'text-gray-300 hover:text-blue-500'}`}>
                  {task.completed ? <CheckCircle2 size={22} /> : <Circle size={22} />}
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start mb-1">
                    <span className={`text-[14px] font-medium leading-tight truncate pr-2 ${task.completed ? 'text-gray-400 line-through' : 'text-gray-900 dark:text-white'}`}>
                      {task.title}
                    </span>
                    {task.priority === 'High' && !task.completed && (
                      <span className="text-[9px] font-bold bg-rose-50 text-rose-500 px-2 py-0.5 rounded uppercase tracking-wider flex-shrink-0">High</span>
                    )}
                    {task.tag && !task.completed && (
                      <span className="text-[9px] font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded uppercase tracking-wider flex-shrink-0">{task.tag}</span>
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
          <h2 className="text-base font-bold text-gray-900 dark:text-white">Звички</h2>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-gray-400">{habitsCompleted}/{habits.length} сьогодні</span>
            <button onClick={() => setAddHabitModal(true)} className="w-7 h-7 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-600 flex items-center justify-center hover:bg-blue-100 transition-colors">
              <Plus size={14} />
            </button>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-3 grid grid-cols-5 gap-2">
          {habits.map(h => (
            <button key={h.id} onClick={() => toggleHabit(h.id)}
              className="flex flex-col items-center gap-1.5 p-2 rounded-2xl transition-all active:scale-95">
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-xl transition-all ${h.completedToday ? 'bg-blue-50 dark:bg-blue-900/30 ring-2 ring-blue-500' : 'bg-gray-100 dark:bg-gray-700 opacity-50'}`}>
                {h.icon}
              </div>
              <span className="text-[9px] font-bold text-gray-500 dark:text-gray-400 text-center leading-tight">{h.name}</span>
              {h.streak > 0 && (
                <span className="text-[9px] font-bold text-amber-500 flex items-center gap-0.5"><Flame size={8} />{h.streak}</span>
              )}
            </button>
          ))}
          {habits.length === 0 && (
            <div className="col-span-5 py-6 text-center text-gray-400 text-xs">
              <p className="mb-2">Немає звичок</p>
              <button onClick={() => setAddHabitModal(true)} className="text-blue-600 font-bold">+ Додати першу</button>
            </div>
          )}
        </div>
      </section>

      {/* Finance Snapshot — real data */}
      <section>
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-base font-bold text-gray-900 dark:text-white">Фінанси</h2>
          <div className="flex gap-2">
            <button onClick={() => navigate('/history')} className="text-[11px] font-bold text-gray-500 dark:text-gray-400 flex items-center gap-1 hover:text-gray-700">
              <History size={13} /> Журнал
            </button>
            <button onClick={() => navigate('/finance')} className="text-[11px] font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1">
              Деталі <ChevronRight size={13} />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: 'Дохід',   value: formatK(totalIncome),   icon: <ArrowDownRight size={14} />, color: 'emerald' },
            { label: 'Витрати', value: formatK(totalExpenses), icon: <ArrowUpRight size={14} />,   color: 'rose' },
            { label: 'Резерв',  value: `${cushionMonths}м`,    icon: <Wallet size={14} />,         color: 'blue' },
          ].map(chip => (
            <div key={chip.label} className="bg-white dark:bg-gray-800 rounded-[20px] p-3 shadow-sm border border-gray-100 dark:border-gray-700/50 flex flex-col items-center gap-1">
              <div className={`opacity-70 text-${chip.color}-500`}>{chip.icon}</div>
              <span className="text-[13px] font-bold text-gray-900 dark:text-white">{chip.value}</span>
              <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">{chip.label}</span>
            </div>
          ))}
        </div>
      </section>

      <FloatingActionButton onClick={() => setAddTaskModal(true)} />

      {/* Risk Details Modal */}
      <Modal isOpen={riskModal} onClose={() => setRiskModal(false)} title="Аналіз ризиків">
        <div className="space-y-4">
          <div className={`flex items-center justify-between p-4 rounded-2xl border ${riskCfg.bg}`}>
            <div>
              <p className={`text-xs font-bold uppercase tracking-wider ${riskCfg.color}`}>Загальний ризик</p>
              <p className={`text-3xl font-black ${riskCfg.color}`}>{riskScore.total}/100</p>
              <p className={`text-sm font-bold ${riskCfg.color}`}>{riskCfg.label}</p>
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
              const cfg = RISK_CONFIG[ind.status];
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
            Зрозуміло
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
            Зрозуміло
          </button>
        </div>
      </Modal>

      {/* Task Detail Modal */}
      <Modal isOpen={taskModal.open} onClose={() => setTaskModal({ open: false, task: null })} title={taskModal.task?.title || 'Задача'}>
        {taskModal.task && (
          <div className="space-y-5">
            <div className="flex gap-2 flex-wrap">
              <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${taskModal.task.completed ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'}`}>
                {taskModal.task.completed ? '✓ Виконано' : 'В процесі'}
              </span>
              {taskModal.task.priority && (
                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${taskModal.task.priority === 'High' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}`}>
                  {taskModal.task.priority}
                </span>
              )}
              {taskModal.task.time && (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700">🕐 {taskModal.task.time}</span>
              )}
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 p-4 rounded-2xl leading-relaxed">
              {taskModal.task.desc || 'Опис не вказано'}
            </p>
            <div>
              <div className="flex justify-between text-xs font-bold text-gray-500 mb-2 uppercase">
                <span>Прогрес</span><span>{taskModal.task.progress}%</span>
              </div>
              <div className="h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                <div className="h-full bg-blue-600 rounded-full" style={{ width: `${taskModal.task.progress}%` }} />
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => { toggleTask(taskModal.task!.id); setTaskModal({ open: false, task: null }); }}
                className={`flex-1 py-3.5 font-bold rounded-xl ${taskModal.task.completed ? 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
              >
                {taskModal.task.completed ? 'Відмінити виконання' : 'Позначити виконаним ✓'}
              </button>
              <button
                onClick={() => handleDeleteTask(taskModal.task!.id)}
                className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-500 flex items-center justify-center hover:bg-rose-100 transition-colors flex-shrink-0"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Task Modal */}
      <Modal isOpen={addTaskModal} onClose={() => setAddTaskModal(false)} title="Нова задача">
        <div className="space-y-4">
          <input className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
            placeholder="Що потрібно зробити?" value={newTask.title} onChange={e => setNewTask(p => ({ ...p, title: e.target.value }))}
            onKeyDown={e => e.key === 'Enter' && handleAddTask()} />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Час</label>
              <input type="time" className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none text-gray-900 dark:text-white"
                value={newTask.time} onChange={e => setNewTask(p => ({ ...p, time: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Пріоритет</label>
              <select className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none text-gray-900 dark:text-white"
                value={newTask.priority} onChange={e => setNewTask(p => ({ ...p, priority: e.target.value as 'High' | 'Medium' | 'Low' }))}>
                <option value="High">🔴 Високий</option>
                <option value="Medium">🟡 Середній</option>
                <option value="Low">🟢 Низький</option>
              </select>
            </div>
          </div>
          <textarea className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none min-h-[70px] resize-none text-gray-900 dark:text-white"
            placeholder="Опис..." value={newTask.desc} onChange={e => setNewTask(p => ({ ...p, desc: e.target.value }))} />
          <button onClick={handleAddTask} className="w-full py-3.5 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-colors">
            Додати задачу
          </button>
        </div>
      </Modal>

      {/* Add Habit Modal */}
      <Modal isOpen={addHabitModal} onClose={() => setAddHabitModal(false)} title="Нова звичка">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Назва звички</label>
            <input
              className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
              placeholder="Наприклад: Медитація, Спорт, Читання..."
              value={newHabit.name}
              onChange={e => setNewHabit(p => ({ ...p, name: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && handleAddHabit()}
            />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block">Оберіть іконку</label>
            <div className="grid grid-cols-6 gap-2">
              {HABIT_EMOJIS.map(emoji => (
                <button
                  key={emoji}
                  onClick={() => setNewHabit(p => ({ ...p, icon: emoji }))}
                  className={`w-full aspect-square rounded-xl text-xl flex items-center justify-center transition-all ${newHabit.icon === emoji ? 'bg-blue-100 dark:bg-blue-900/30 ring-2 ring-blue-500' : 'bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700'}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
          <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 flex items-center gap-3">
            <span className="text-2xl">{newHabit.icon}</span>
            <p className="text-sm font-bold text-gray-900 dark:text-white">{newHabit.name || 'Назва звички'}</p>
          </div>
          <button onClick={handleAddHabit} className="w-full py-3.5 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-colors">
            Додати звичку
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
