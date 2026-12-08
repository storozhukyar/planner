import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { BarChart, Bar, XAxis, ResponsiveContainer, Cell, Tooltip, AreaChart, Area } from 'recharts';
import { Settings, Moon, Download, RefreshCw, Zap, Target, TrendingUp, ChevronRight, Sun, Bell, Flame, Trophy, Star, Info } from 'lucide-react';
import { Modal } from "../components/Modal";
import { useAppContext } from "../context/AppContext";
import { useLanguage } from "../i18n/LanguageContext";
import { useNavigate } from "react-router";
import { Watermark } from "../components/Watermark";
import { heatmap, monthlyStats, weeklyStats, deepWorkMinutes } from "../utils/stats";

type MetricKey = 'Задачі' | 'Фокус' | 'Продуктивність';
type ChartPeriod = 'week' | 'month';

// Tailwind не бачить класи, зібрані з частин (bg-${колір}-50), тому всі варіанти записані повністю
const BADGE: Record<string, string> = {
  blue: 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400',
  emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400',
  amber: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400',
  purple: 'bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400',
};
const TILE: Record<string, { box: string; text: string }> = {
  emerald: { box: 'bg-emerald-50 dark:bg-emerald-900/10', text: 'text-emerald-600 dark:text-emerald-400' },
  rose: { box: 'bg-rose-50 dark:bg-rose-900/10', text: 'text-rose-600 dark:text-rose-400' },
  blue: { box: 'bg-blue-50 dark:bg-blue-900/10', text: 'text-blue-600 dark:text-blue-400' },
};

export function Analytics() {
  const { isDarkMode, toggleDarkMode, tasks, habits, transactions } = useAppContext();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [metricType, setMetricType] = useState<MetricKey>('Продуктивність');
  const [chartPeriod, setChartPeriod] = useState<ChartPeriod>('week');
  const [infoModal, setInfoModal] = useState<{ isOpen: boolean; title: string; content: string }>({ isOpen: false, title: "", content: "" });
  const [proModal, setProModal] = useState(false);
  const [settingsModal, setSettingsModal] = useState(false);
  const [syncModal, setSyncModal] = useState(false);
  const [notifModal, setNotifModal] = useState(false);
  // Сценарне моделювання
  const [incomeMultiplier, setIncomeMultiplier] = useState(100);
  const [expenseMultiplier, setExpenseMultiplier] = useState(100);
  const [notifSettings, setNotifSettings] = useState({ budget: true, habits: true, goals: true, weekly: false, risk: true });

  const incomeTotal  = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenseTotal = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const savingsRate  = incomeTotal > 0 ? Math.round((incomeTotal - expenseTotal) / incomeTotal * 100) : 0;

  // Quantitative productivity metrics
  const totalTasksAll   = tasks.length;
  const completedTasks  = tasks.filter(t => t.completed).length;
  const completionRate  = totalTasksAll > 0 ? Math.round(completedTasks / totalTasksAll * 100) : 0;
  const avgPerDay       = Math.round((weeklyStats(tasks).reduce((sum, d) => sum + d.done, 0) / 7) * 10) / 10;
  const maxStreak       = habits.length > 0 ? Math.max(...habits.map(h => h.streak)) : 0;
  const avgStreak       = habits.length > 0 ? Math.round(habits.reduce((s, h) => s + h.streak, 0) / habits.length) : 0;
  const activeHabits    = habits.filter(h => h.completedToday).length;

  const weeklyData  = useMemo(() => weeklyStats(tasks), [tasks]);
  const monthlyData = useMemo(() => monthlyStats(tasks), [tasks]);
  const heatmapData = useMemo(() => heatmap(tasks), [tasks]);
  const chartData   = chartPeriod === 'week' ? weeklyData : monthlyData;
  const deepWorkHours = Math.round(tasks.reduce((sum, t) => sum + deepWorkMinutes(t), 0) / 6) / 10;

  const NOTIF_TYPES = [
    { key: 'budget' as const, label: t('analytics.notif_budget'), desc: t('analytics.notif_desc_budget'), icon: '💰' },
    { key: 'habits' as const, label: t('analytics.notif_habits'), desc: t('analytics.notif_desc_habits'), icon: '🔥' },
    { key: 'goals' as const, label: t('analytics.notif_goals'), desc: t('analytics.notif_desc_goals'), icon: '🎯' },
    { key: 'weekly' as const, label: t('analytics.notif_weekly'), desc: t('analytics.notif_desc_weekly'), icon: '📊' },
    { key: 'risk' as const, label: t('analytics.notif_risk'), desc: t('analytics.notif_desc_risk'), icon: '⚠️' },
  ];

  return (
    <div className="flex flex-col gap-5 p-5 pb-28 bg-[#f8fafc] dark:bg-[#121212] min-h-full">

      {/* Header */}
      <header className="flex justify-between items-center mt-2">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('analytics.title')}</h1>
        <div className="flex gap-2">
          <button onClick={toggleDarkMode} className="w-9 h-9 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-600 dark:text-gray-300 shadow-sm">
            {isDarkMode ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button onClick={() => setSettingsModal(true)} className="w-9 h-9 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-600 dark:text-gray-300 shadow-sm">
            <Settings size={16} />
          </button>
        </div>
      </header>

      {/* Productivity Summary — Quantitative */}
      <section>
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-3">{t('analytics.productivity')}</h2>
        <div className="grid grid-cols-2 gap-3 mb-3">
          {[
            { label: t('analytics.tasks_done'), value: completedTasks, total: totalTasksAll, icon: '✅', color: 'blue' },
            { label: t('analytics.completion_rate'), value: `${completionRate}%`, icon: '📈', color: 'emerald' },
            { label: t('analytics.avg_per_day'), value: avgPerDay, icon: '📅', color: 'amber' },
            { label: t('analytics.deep_work_total'), value: `${deepWorkHours}${t('analytics.hours')}`, icon: '🧠', color: 'purple' },
          ].map(metric => (
            <div key={metric.label} className="bg-white dark:bg-gray-800 rounded-[20px] p-4 shadow-sm border border-gray-100 dark:border-gray-700/50">
              <div className="flex items-start justify-between mb-2">
                <span className="text-xl">{metric.icon}</span>
                <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${BADGE[metric.color]}`}>
                  {metric.color === 'blue' ? `${metric.total} усього` : ''}
                </span>
              </div>
              <p className="text-2xl font-black text-gray-900 dark:text-white leading-none">{metric.value}</p>
              <p className="text-[11px] text-gray-400 mt-1">{metric.label}</p>
              {metric.color === 'blue' && (
                <div className="mt-2 h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500 rounded-full" style={{ width: `${completionRate}%` }} />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Habits quantitative */}
        <div className="bg-white dark:bg-gray-800 rounded-[20px] p-4 shadow-sm border border-gray-100 dark:border-gray-700/50">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">{t('analytics.habit_score')}</p>
          <div className="grid grid-cols-3 gap-3">
            <div className="text-center">
              <p className="text-xl font-black text-amber-500">{maxStreak}</p>
              <p className="text-[10px] text-gray-400">{t('analytics.max_streak')}</p>
            </div>
            <div className="text-center">
              <p className="text-xl font-black text-blue-500">{avgStreak}</p>
              <p className="text-[10px] text-gray-400">{t('analytics.avg_streak')}</p>
            </div>
            <div className="text-center">
              <p className="text-xl font-black text-emerald-500">{activeHabits}/{habits.length}</p>
              <p className="text-[10px] text-gray-400">{t('analytics.active_habits')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Chart */}
      <section>
        <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
          <div className="flex gap-2">
            {(['Задачі', 'Фокус', 'Продуктивність'] as MetricKey[]).map(m => (
              <button key={m} onClick={() => setMetricType(m)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${metricType === m ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900' : 'bg-gray-100 dark:bg-gray-800 text-gray-500'}`}>
                {m}
              </button>
            ))}
          </div>
          <div className="flex gap-1">
            {(['week', 'month'] as ChartPeriod[]).map(p => (
              <button key={p} onClick={() => setChartPeriod(p)}
                className={`px-2 py-1 rounded-lg text-xs font-bold ${chartPeriod === p ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-gray-600'}`}>
                {p === 'week' ? t('common.week') : t('common.month')}
              </button>
            ))}
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-[24px] p-4 shadow-sm border border-gray-100 dark:border-gray-700/50 h-[160px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} barSize={24} barCategoryGap="30%">
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: isDarkMode ? '#6b7280' : '#9ca3af', fontSize: 10, fontWeight: 600 }} />
              <Tooltip contentStyle={{ background: isDarkMode ? '#1f2937' : 'white', border: 'none', borderRadius: 12, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }} />
              <Bar dataKey={metricType === 'Задачі' ? 'tasks' : metricType === 'Фокус' ? 'deepWork' : 'productivity'} radius={[8, 8, 0, 0]}>
                {chartData.map((entry, index) => (
                  <Cell key={index} fill={entry.active ? '#2563eb' : isDarkMode ? '#374151' : '#e5e7eb'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Heatmap */}
      <section>
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">Активність (5 тижнів)</h2>
          <button onClick={() => setInfoModal({ isOpen: true, title: 'Теплова карта', content: 'Кількість виконаних задач за останні 5 тижнів (Пн–Нд). Темніший колір = більше виконаних задач за день.' })}>
            <Info size={16} className="text-gray-400" />
          </button>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-[24px] p-4 shadow-sm border border-gray-100 dark:border-gray-700/50">
          <div className="grid grid-cols-7 gap-1.5 mb-2">
            {['Пн','Вт','Ср','Чт','Пт','Сб','Нд'].map(d => <span key={d} className="text-[9px] text-center font-bold text-gray-400">{d}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {heatmapData.map(cell => (
              <div key={cell.day} title={cell.date} className={`h-6 w-full rounded-md ${['bg-gray-100 dark:bg-gray-700','bg-blue-200 dark:bg-blue-900/40','bg-blue-400 dark:bg-blue-700','bg-blue-600','bg-blue-800'][cell.value]}`} />
            ))}
          </div>
        </div>
      </section>

      {/* Financial Health */}
      <section>
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-3">{t('analytics.finance_health')}</h2>
        <div className="bg-white dark:bg-gray-800 rounded-[24px] p-4 shadow-sm border border-gray-100 dark:border-gray-700/50">
          <div className="grid grid-cols-3 gap-3 mb-4">
            {[
              { label: 'Дохід', value: `₴${(incomeTotal/1000).toFixed(0)}к`, color: 'emerald' },
              { label: 'Витрати', value: `₴${(expenseTotal/1000).toFixed(0)}к`, color: 'rose' },
              { label: 'Ощадність', value: `${savingsRate}%`, color: 'blue' },
            ].map(m => (
              <div key={m.label} className={`text-center p-2 rounded-xl ${TILE[m.color].box}`}>
                <p className={`text-lg font-black ${TILE[m.color].text}`}>{m.value}</p>
                <p className="text-[10px] text-gray-500 mt-0.5">{m.label}</p>
              </div>
            ))}
          </div>
          <div className="h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden mb-1.5">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.max(0, savingsRate)}%` }} />
          </div>
          <p className="text-[11px] text-gray-400">Норма заощаджень: {savingsRate}% від доходу</p>
        </div>
      </section>

      {/* Scenario Modeling */}
      <section>
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-3">{t('analytics.scenarios')}</h2>
        <div className="bg-white dark:bg-gray-800 rounded-[24px] p-4 shadow-sm border border-gray-100 dark:border-gray-700/50 space-y-4">
          {[
            { label: '📈 Дохід', value: incomeMultiplier, setter: setIncomeMultiplier },
            { label: '📉 Витрати', value: expenseMultiplier, setter: setExpenseMultiplier },
          ].map(s => (
            <div key={s.label}>
              <div className="flex justify-between mb-1">
                <span className="text-xs font-bold text-gray-600 dark:text-gray-300">{s.label}</span>
                <span className="text-xs font-black text-blue-600">{s.value}%</span>
              </div>
              <input type="range" min="50" max="200" step="5" value={s.value}
                onChange={e => s.setter(Number(e.target.value))}
                className="w-full h-2 rounded-full accent-blue-600 bg-gray-200 dark:bg-gray-700" />
            </div>
          ))}
          <div className="bg-blue-50 dark:bg-blue-900/10 rounded-xl p-3 mt-2">
            <p className="text-xs font-bold text-blue-700 dark:text-blue-300 mb-1">Прогноз подушки безпеки:</p>
            <p className="text-2xl font-black text-blue-600">
              {expenseTotal > 0 ? (((incomeTotal * incomeMultiplier / 100) - (expenseTotal * expenseMultiplier / 100)) * 6 / (expenseTotal * expenseMultiplier / 100)).toFixed(1) : '∞'} міс
            </p>
            <p className="text-[10px] text-blue-400 mt-0.5">за 6-місячною ціллю накопичення</p>
          </div>
        </div>
      </section>

      {/* System — Notifications */}
      <section>
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-3">{t('analytics.system')}</h2>
        <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 overflow-hidden">
          <button onClick={() => setNotifModal(true)} className="w-full flex items-center gap-3 p-4 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors text-left">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
              <Bell size={18} className="text-blue-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-gray-900 dark:text-white">{t('analytics.notifications_setup')}</p>
              <p className="text-xs text-gray-400">{Object.values(notifSettings).filter(Boolean).length} активних сповіщень</p>
            </div>
            <ChevronRight size={16} className="text-gray-400" />
          </button>
        </div>
      </section>

      {/* Info Modal */}
      <Modal isOpen={infoModal.isOpen} onClose={() => setInfoModal({ ...infoModal, isOpen: false })} title={infoModal.title}>
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">{infoModal.content}</p>
          <button onClick={() => setInfoModal({ ...infoModal, isOpen: false })} className="w-full py-3.5 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-bold rounded-xl">
            {t('common.done')}
          </button>
        </div>
      </Modal>

      {/* Notifications Modal */}
      <Modal isOpen={notifModal} onClose={() => setNotifModal(false)} title={t('analytics.notifications_setup')}>
        <div className="space-y-3">
          <p className="text-xs text-gray-500 pb-1">{t('analytics.notifications_setup')}</p>
          {NOTIF_TYPES.map(notif => (
            <div key={notif.key} className="bg-gray-50 dark:bg-gray-800 rounded-2xl p-4">
              <div className="flex items-start gap-3">
                <span className="text-xl flex-shrink-0">{notif.icon}</span>
                <div className="flex-1">
                  <div className="flex justify-between items-center mb-1">
                    <p className="text-sm font-bold text-gray-900 dark:text-white">{notif.label}</p>
                    <button
                      onClick={() => setNotifSettings(p => ({ ...p, [notif.key]: !p[notif.key] }))}
                      className={`w-11 h-6 rounded-full relative transition-colors ${notifSettings[notif.key] ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-700'}`}
                    >
                      <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all shadow-sm ${notifSettings[notif.key] ? 'left-6' : 'left-1'}`} />
                    </button>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{notif.desc}</p>
                </div>
              </div>
            </div>
          ))}
          <button onClick={() => setNotifModal(false)} className="w-full py-3.5 bg-blue-600 text-white font-bold rounded-xl">
            {t('common.save')}
          </button>
        </div>
      </Modal>

      <Watermark />
    </div>
  );
}

function KPICard({ title, value, color, icon, onClick }: { title: string; value: string; color: string; icon: ReactNode; onClick: () => void }) {
  const colors: Record<string, string> = {
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400",
    amber: "bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400",
    emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400",
    purple: "bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400",
  };
  return (
    <div onClick={onClick} className="bg-white dark:bg-gray-800 p-4 rounded-[20px] shadow-sm border border-gray-100 dark:border-gray-700/50 flex flex-col justify-between h-[100px] cursor-pointer active:scale-95 transition-transform">
      <div className={`w-8 h-8 rounded-[10px] flex items-center justify-center ${colors[color]}`}>
        {icon}
      </div>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-0.5">{title}</p>
        <p className="text-[18px] font-bold text-gray-900 dark:text-white leading-tight">{value}</p>
      </div>
    </div>
  );
}
