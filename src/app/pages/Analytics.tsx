import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  RotateCcw,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  Sparkles,
  FileDown,
  Loader2,
  AlertTriangle,
  Check,
} from 'lucide-react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Modal } from '../components/Modal';
import { Watermark } from '../components/Watermark';
import { HelpTip } from '../components/HelpTip';
import {
  AI_STYLES,
  DEFAULT_ANALYTICS_CONFIG,
  isInternalTransfer,
  useAppContext,
  type AIStyle,
  type AnalyticsWidgetId,
} from '../context/AppContext';
import {
  activityStats,
  deepWorkMinutes,
  financialChartData,
  habitAnalytics,
  heatmap,
  monthlyStats,
  weeklyStats,
} from '../utils/stats';
import { toDateStr } from '../utils/date';
import { generateSystemAnalyticsAudit, type AIAnalyticsAudit } from '../ai/nexosAi';
import { generateAnalyticsDocxBlob, triggerBlobDownload } from '../utils/docxExport';

type MetricKey = 'Задачі' | 'Фокус' | 'Продуктивність';
type ChartPeriod = 'week' | 'month';
type ActivityPeriod = 'day' | 'month' | 'year';

const BADGE: Record<string, string> = {
  blue: 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400',
  emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400',
  amber: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400',
  purple: 'bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400',
};

const WIDGET_LABELS: Record<AnalyticsWidgetId, { title: string; icon: string }> = {
  productivity: { title: 'Продуктивність задач', icon: '✅' },
  habits: { title: 'Аналітика та зміни звичок', icon: '🔥' },
  charts: { title: 'Графік виконання і фокусу', icon: '📊' },
  activity: { title: 'Активність (Дні / Місяці / Роки)', icon: '📅' },
  financeChart: { title: 'Фінанси: доходи, витрати, резерви, результат', icon: '💰' },
  strategyProgress: { title: 'Прогрес стратегії та цілей', icon: '🎯' },
  scenarios: { title: 'Сценарне моделювання', icon: '🔮' },
  riskSummary: { title: 'Індекс ризиків системи', icon: '🛡️' },
};

export function Analytics() {
  const {
    isDarkMode,
    tasks,
    habits,
    transactions,
    savingsGoals,
    strategicGoals,
    budgetCategories,
    updateBudgetCategory,
    calendarEvents,
    userProfile,
    riskScore,
    uiPreferences,
    updateUIPreferences,
    analyticsConfig,
    updateAnalyticsConfig,
    dayNotes,
    pomodoroLogs,
    financeAccounts,
  } = useAppContext();
  const navigate = useNavigate();

  const [metricType, setMetricType] = useState<MetricKey>('Продуктивність');
  const [chartPeriod, setChartPeriod] = useState<ChartPeriod>('week');
  const [activityPeriod, setActivityPeriod] = useState<ActivityPeriod>(analyticsConfig.defaultActivityPeriod || 'day');
  const [activityYear, setActivityYear] = useState(new Date().getFullYear());
  const [selectedHeatmapDate, setSelectedHeatmapDate] = useState<string | null>(null);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const [aiAudit, setAiAudit] = useState<AIAnalyticsAudit | null>(null);
  const [aiAuditLoading, setAiAuditLoading] = useState(false);
  const [aiAuditError, setAiAuditError] = useState('');
  const [docxExporting, setDocxExporting] = useState(false);

  // Сценарне моделювання — працюючий фінансовий симулятор (лише операційні UAH без внутрішніх переказів)
  const operatingUah = useMemo(
    () => transactions.filter(t => (t.currency || 'UAH') === 'UAH' && !isInternalTransfer(t)),
    [transactions]
  );
  const incomeTotal = operatingUah.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenseTotal = operatingUah.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const totalReserves = savingsGoals.reduce((s, g) => s + g.current, 0);
  const defaultBaseIncome = userProfile.monthlyIncome > 0 ? userProfile.monthlyIncome : Math.max(incomeTotal, 25000);
  const defaultBaseExpense = userProfile.monthlyExpenseLimit > 0 ? userProfile.monthlyExpenseLimit : Math.max(expenseTotal, 15000);

  const [baseIncomeInput, setBaseIncomeInput] = useState<number>(defaultBaseIncome);
  const [baseExpenseInput, setBaseExpenseInput] = useState<number>(defaultBaseExpense);
  const [incomeMultiplier, setIncomeMultiplier] = useState(100);
  const [expenseMultiplier, setExpenseMultiplier] = useState(100);
  const [extraMonthlySave, setExtraMonthlySave] = useState(2000);
  const [horizonMonths, setHorizonMonths] = useState<3 | 6 | 12 | 24>(6);

  const netResultTotal = incomeTotal - expenseTotal;
  const savingsRate = incomeTotal > 0 ? Math.round((netResultTotal / incomeTotal) * 100) : 0;

  // Задачі та фокус
  const totalTasksAll = tasks.length;
  const completedTasks = tasks.filter(t => t.completed).length;
  const completionRate = totalTasksAll > 0 ? Math.round((completedTasks / totalTasksAll) * 100) : 0;
  const weeklyData = useMemo(() => weeklyStats(tasks), [tasks]);
  const monthlyData = useMemo(() => monthlyStats(tasks), [tasks]);
  const heatmapData = useMemo(() => heatmap(tasks), [tasks]);
  const chartData = chartPeriod === 'week' ? weeklyData : monthlyData;
  const avgPerDay = Math.round((weeklyData.reduce((sum, d) => sum + d.done, 0) / 7) * 10) / 10;
  const deepWorkHours = Math.round(tasks.reduce((sum, t) => sum + deepWorkMinutes(t), 0) / 6) / 10;

  // Звички та зміни звичок
  const habitSummary = useMemo(() => habitAnalytics(habits), [habits]);
  const maxStreak = habits.length > 0 ? Math.max(...habits.map(h => h.streak)) : 0;
  const avgStreak = habits.length > 0 ? Math.round(habits.reduce((s, h) => s + h.streak, 0) / habits.length) : 0;

  // Активність за Днями / Місяцями / Роками
  const activitySeries = useMemo(
    () => activityStats(tasks, habits, activityPeriod, activityYear),
    [tasks, habits, activityPeriod, activityYear]
  );

  // Фінансовий графік: доходи, витрати, резерви, фін. результат
  const financeSeries = useMemo(
    () => financialChartData(transactions, savingsGoals),
    [transactions, savingsGoals]
  );

  // Розрахунок сценарного моделювання
  const scenarioCalc = useMemo(() => {
    const modeledIncome = Math.round((baseIncomeInput * incomeMultiplier) / 100);
    const modeledExpense = Math.round((baseExpenseInput * expenseMultiplier) / 100);
    const baseNet = baseIncomeInput - baseExpenseInput;
    const modeledNet = modeledIncome - modeledExpense + extraMonthlySave;
    const modeledSavingsRate = modeledIncome > 0 ? Math.round(((modeledIncome - modeledExpense) / modeledIncome) * 100) : 0;
    const projectedReserves = Math.max(0, totalReserves + modeledNet * horizonMonths);
    const baseProjectedReserves = Math.max(0, totalReserves + baseNet * horizonMonths);
    const cushionMonths = modeledExpense > 0 ? Math.round((projectedReserves / modeledExpense) * 10) / 10 : 0;

    const timeline = Array.from({ length: horizonMonths + 1 }, (_, m) => ({
      month: m === 0 ? 'Зараз' : `+${m}м`,
      base: Math.max(0, Math.round(totalReserves + baseNet * m)),
      modeled: Math.max(0, Math.round(totalReserves + modeledNet * m)),
    }));

    return {
      modeledIncome,
      modeledExpense,
      baseNet,
      modeledNet,
      modeledSavingsRate,
      projectedReserves,
      baseProjectedReserves,
      cushionMonths,
      timeline,
    };
  }, [baseIncomeInput, baseExpenseInput, incomeMultiplier, expenseMultiplier, extraMonthlySave, horizonMonths, totalReserves]);

  // Стратегічний прогрес
  const strategySummary = useMemo(() => {
    const totalGoals = strategicGoals.length;
    const totalSteps = strategicGoals.reduce((sum, g) => sum + g.steps.length, 0);
    const doneSteps = strategicGoals.reduce((sum, g) => sum + g.steps.filter(s => s.done).length, 0);
    const avgProgress = totalGoals
      ? Math.round(
          strategicGoals.reduce((sum, g) => {
            const pct = g.steps.length
              ? g.steps.reduce((acc, s) => acc + (s.done ? 100 : s.progress), 0) / g.steps.length
              : 0;
            return sum + pct;
          }, 0) / totalGoals
        )
      : 0;
    return { totalGoals, totalSteps, doneSteps, avgProgress };
  }, [strategicGoals]);

  const orderedWidgets = useMemo(() => {
    const known = new Set(analyticsConfig.order);
    const missing = DEFAULT_ANALYTICS_CONFIG.order.filter(id => !known.has(id));
    return [...analyticsConfig.order, ...missing].filter(id => !analyticsConfig.hidden.includes(id));
  }, [analyticsConfig]);

  const toggleWidgetVisibility = (id: AnalyticsWidgetId) => {
    const isHidden = analyticsConfig.hidden.includes(id);
    updateAnalyticsConfig({
      hidden: isHidden ? analyticsConfig.hidden.filter(x => x !== id) : [...analyticsConfig.hidden, id],
    });
  };

  const moveWidget = (id: AnalyticsWidgetId, dir: -1 | 1) => {
    const list = [...analyticsConfig.order];
    const idx = list.indexOf(id);
    if (idx < 0) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= list.length) return;
    [list[idx], list[nextIdx]] = [list[nextIdx], list[idx]];
    updateAnalyticsConfig({ order: list });
  };

  const selectedDayInfo = useMemo(() => {
    if (!selectedHeatmapDate) return null;
    const dayTasks = tasks.filter(t => t.date === selectedHeatmapDate);
    const doneTasks = dayTasks.filter(t => t.completed).length;
    const doneHabits = habits.filter(h => h.completedDates?.includes(selectedHeatmapDate)).length;
    return { date: selectedHeatmapDate, totalTasks: dayTasks.length, doneTasks, doneHabits };
  }, [selectedHeatmapDate, tasks, habits]);

  const axisTickColor = isDarkMode ? '#9ca3af' : '#6b7280';
  const tooltipStyle = {
    background: isDarkMode ? '#1f2937' : '#ffffff',
    border: 'none',
    borderRadius: 12,
    boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
    fontSize: 12,
  };

  const renderWidget = (id: AnalyticsWidgetId) => {
    switch (id) {
      case 'productivity':
        return (
          <section key={id} className="lg:col-span-6">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Продуктивність задач</h2>
              <HelpTip
                title="Продуктивність"
                description="Відображає кількість виконаних задач, середній темп на день, відсоток завершення та години глибокої роботи."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Виконано задач', value: completedTasks, sub: `${totalTasksAll} усього`, icon: '✅', color: 'blue' },
                { label: 'Рівень виконання', value: `${completionRate}%`, sub: 'від усіх задач', icon: '📈', color: 'emerald' },
                { label: 'Середнє за день', value: avgPerDay, sub: 'задач/день (тиж.)', icon: '📅', color: 'amber' },
                { label: 'Глибока робота', value: `${deepWorkHours} год`, sub: 'фокус ≥ 60 хв', icon: '🧠', color: 'purple' },
              ].map(metric => (
                <div key={metric.label} className="rounded-[20px] border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
                  <div className="mb-2 flex items-start justify-between">
                    <span className="text-xl">{metric.icon}</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${BADGE[metric.color]}`}>{metric.sub}</span>
                  </div>
                  <p className="text-2xl font-black leading-none text-gray-900 dark:text-white">{metric.value}</p>
                  <p className="mt-1 text-[11px] text-gray-400">{metric.label}</p>
                </div>
              ))}
            </div>
          </section>
        );

      case 'habits':
        return (
          <section key={id} className="min-w-0 lg:col-span-6">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">Аналітика та зміни звичок</h2>
                <HelpTip
                  title="Аналітика звичок"
                  description="Показує стабільність звичок за останні 7 днів, порівняння з попереднім тижнем, динаміку за 14 днів та прогрес по кожній звичці."
                />
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold ${
                  habitSummary.deltaPercent > 0
                    ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/25 dark:text-emerald-300'
                    : habitSummary.deltaPercent < 0
                      ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/25 dark:text-rose-300'
                      : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
                }`}
              >
                {habitSummary.deltaPercent > 0 ? <TrendingUp size={13} /> : habitSummary.deltaPercent < 0 ? <TrendingDown size={13} /> : null}
                {habitSummary.deltaPercent > 0 ? `+${habitSummary.deltaPercent}%` : `${habitSummary.deltaPercent}%`} за тиждень
              </span>
            </div>

            <div className="space-y-4 rounded-[24px] border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
              <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                <div className="rounded-xl bg-amber-50 p-2.5 dark:bg-amber-900/15">
                  <p className="text-lg font-black text-amber-500">{maxStreak}</p>
                  <p className="text-[10px] text-gray-500">Макс серія</p>
                </div>
                <div className="rounded-xl bg-blue-50 p-2.5 dark:bg-blue-900/15">
                  <p className="text-lg font-black text-blue-500">{avgStreak}</p>
                  <p className="text-[10px] text-gray-500">Середня серія</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2.5 dark:bg-emerald-900/15">
                  <p className="text-lg font-black text-emerald-600">{habitSummary.overallRate7d}%</p>
                  <p className="text-[10px] text-gray-500">За 7 днів</p>
                </div>
                <div className="rounded-xl bg-purple-50 p-2.5 dark:bg-purple-900/15">
                  <p className="text-lg font-black text-purple-600">{habitSummary.totalCheckins7d}</p>
                  <p className="text-[10px] text-gray-500">Відміток / 7д</p>
                </div>
              </div>

              {habits.length === 0 ? (
                <p className="py-4 text-center text-xs text-gray-400">Додайте звички на головному екрані, щоб бачити їх динаміку та зміни.</p>
              ) : (
                <>
                  <div className="h-[135px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={habitSummary.dailyTrend}>
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: axisTickColor, fontSize: 10 }} />
                        <Tooltip contentStyle={tooltipStyle} formatter={(val: number) => [`${val} звичок`, 'Виконано']} />
                        <Area type="monotone" dataKey="completed" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.18} strokeWidth={2.5} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-2 border-t border-gray-100 pt-3 dark:border-gray-700">
                    {habitSummary.perHabit.map(h => (
                      <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-50 p-2.5 dark:bg-gray-700/30">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="text-lg">{h.icon}</span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-gray-900 dark:text-white">{h.name}</p>
                            <p className="flex items-center gap-1 text-[10px] text-gray-400">
                              <Flame size={10} className="text-amber-500" /> {h.streak} дн · {h.rate7d}% за тиждень
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex gap-1">
                            {h.last7Flags.map((ok, i) => (
                              <span
                                key={i}
                                className={`h-2.5 w-2.5 rounded-full ${ok ? 'bg-emerald-500' : 'bg-gray-200 dark:bg-gray-600'}`}
                              />
                            ))}
                          </div>
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                              h.delta > 0
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                                : h.delta < 0
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                                  : 'bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
                            }`}
                          >
                            {h.delta > 0 ? `+${h.delta}` : h.delta}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>
        );

      case 'charts':
        return (
          <section key={id} className="min-w-0 lg:col-span-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">Динаміка задач та фокусу</h2>
                <HelpTip
                  title="Графік виконання"
                  description="Перемикайте між кількістю задач, годинами глибокої роботи та відсотком продуктивності за тиждень або місяць."
                />
              </div>
              <div className="flex gap-1">
                {(['week', 'month'] as ChartPeriod[]).map(p => (
                  <button
                    key={p}
                    onClick={() => setChartPeriod(p)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold ${chartPeriod === p ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-gray-600'}`}
                  >
                    {p === 'week' ? 'Тиждень' : 'Місяць'}
                  </button>
                ))}
              </div>
            </div>
            <div className="mb-3 flex flex-wrap gap-2">
              {(['Задачі', 'Фокус', 'Продуктивність'] as MetricKey[]).map(m => (
                <button
                  key={m}
                  onClick={() => setMetricType(m)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                    metricType === m ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' : 'bg-gray-100 text-gray-500 dark:bg-gray-800'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="h-[200px] rounded-[24px] border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barSize={24} barCategoryGap="28%">
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: axisTickColor, fontSize: 10, fontWeight: 600 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey={metricType === 'Задачі' ? 'tasks' : metricType === 'Фокус' ? 'deepWork' : 'productivity'} radius={[8, 8, 0, 0]}>
                    {chartData.map((entry, index) => (
                      <Cell key={index} fill={entry.active ? '#2563eb' : isDarkMode ? '#374151' : '#e5e7eb'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        );

      case 'activity':
        return (
          <section key={id} className="min-w-0 lg:col-span-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">Активність</h2>
                <HelpTip
                  title="Фільтр активності"
                  description="Переглядайте сумарну активність задач та звичок за днями, по місяцях обраного року або порівняння по роках."
                />
              </div>
              <div className="flex items-center gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800">
                {([
                  ['day', 'День'],
                  ['month', 'Місяць'],
                  ['year', 'Рік'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setActivityPeriod(key)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                      activityPeriod === key ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white' : 'text-gray-500'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4 rounded-[24px] border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
              {activityPeriod === 'month' && (
                <div className="flex items-center justify-between rounded-xl bg-gray-50 px-3 py-2 dark:bg-gray-700/40">
                  <button
                    onClick={() => setActivityYear(y => y - 1)}
                    className="rounded-lg p-1 text-gray-500 hover:bg-white dark:hover:bg-gray-700"
                    aria-label="Попередній рік"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="text-xs font-bold text-gray-800 dark:text-gray-200">{activityYear} рік</span>
                  <button
                    onClick={() => setActivityYear(y => y + 1)}
                    className="rounded-lg p-1 text-gray-500 hover:bg-white dark:hover:bg-gray-700"
                    aria-label="Наступний рік"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}

              <div className="h-[175px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activitySeries}>
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: axisTickColor, fontSize: 10 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="tasksDone" name="Задачі" stackId="act" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="habitsDone" name="Звички" stackId="act" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {activityPeriod === 'day' && (
                <div className="border-t border-gray-100 pt-3 dark:border-gray-700">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Теплова карта за 5 тижнів (натисніть на день)
                  </p>
                  <div className="mb-1.5 grid grid-cols-7 gap-1.5">
                    {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map(d => (
                      <span key={d} className="text-center text-[9px] font-bold text-gray-400">
                        {d}
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {heatmapData.map(cell => (
                      <button
                        key={cell.day}
                        type="button"
                        onClick={() => setSelectedHeatmapDate(cell.date)}
                        title={`${cell.date}: ${cell.doneCount} задач`}
                        className={`h-6 w-full rounded-md transition-transform hover:scale-105 ${
                          ['bg-gray-100 dark:bg-gray-700', 'bg-blue-200 dark:bg-blue-900/40', 'bg-blue-400 dark:bg-blue-700', 'bg-blue-600', 'bg-blue-800'][
                            cell.value
                          ]
                        } ${selectedHeatmapDate === cell.date ? 'ring-2 ring-amber-400' : ''}`}
                      />
                    ))}
                  </div>
                  {selectedDayInfo && (
                    <div className="mt-2.5 flex items-center justify-between rounded-xl bg-blue-50 px-3 py-2 text-xs dark:bg-blue-900/20">
                      <span className="font-bold text-blue-900 dark:text-blue-200">{selectedDayInfo.date}</span>
                      <span className="text-blue-700 dark:text-blue-300">
                        Задач: {selectedDayInfo.doneTasks}/{selectedDayInfo.totalTasks} · Звичок: {selectedDayInfo.doneHabits}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        );

      case 'financeChart':
        return (
          <section key={id} className="min-w-0 lg:col-span-12">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Фінансовий стан: доходи, витрати, резерви та результат</h2>
              <HelpTip
                title="Фінансовий графік"
                description="Показує динаміку за 6 місяців: сукупні доходи, витрати, обсяг резервів та загальний фінансовий результат (Дохід мінус Витрати)."
              />
            </div>

            <div className="rounded-[24px] border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
              <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-2xl bg-emerald-50 p-3 dark:bg-emerald-900/15">
                  <p className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">Доходи</p>
                  <p className="mt-1 text-lg font-black text-emerald-600 dark:text-emerald-400">₴{incomeTotal.toLocaleString('uk')}</p>
                </div>
                <div className="rounded-2xl bg-rose-50 p-3 dark:bg-rose-900/15">
                  <p className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">Витрати</p>
                  <p className="mt-1 text-lg font-black text-rose-600 dark:text-rose-400">₴{expenseTotal.toLocaleString('uk')}</p>
                </div>
                <div className="rounded-2xl bg-blue-50 p-3 dark:bg-blue-900/15">
                  <p className="text-[10px] font-bold uppercase text-blue-700 dark:text-blue-300">Резерви</p>
                  <p className="mt-1 text-lg font-black text-blue-600 dark:text-blue-400">₴{totalReserves.toLocaleString('uk')}</p>
                </div>
                <div className="rounded-2xl bg-violet-50 p-3 dark:bg-violet-900/15">
                  <p className="text-[10px] font-bold uppercase text-violet-700 dark:text-violet-300">Загальний результат</p>
                  <p className={`mt-1 text-lg font-black ${netResultTotal >= 0 ? 'text-violet-600 dark:text-violet-300' : 'text-rose-600'}`}>
                    {netResultTotal >= 0 ? '+' : ''}₴{netResultTotal.toLocaleString('uk')}
                  </p>
                  <p className="text-[10px] text-gray-400">Ощадність: {savingsRate}%</p>
                </div>
              </div>

              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={financeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#374151' : '#f1f5f9'} vertical={false} />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: axisTickColor, fontSize: 11 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: axisTickColor, fontSize: 10 }} width={48} />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val: number, name: string) => [`₴${Number(val).toLocaleString('uk')}`, name]}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="income" name="Доходи" fill="#10b981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="expenses" name="Витрати" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="reserves" name="Резерви" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                    <Line type="monotone" dataKey="netResult" name="Фін. результат" stroke="#8b5cf6" strokeWidth={3} dot={{ r: 4 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>
        );

      case 'scenarios':
        return (
          <section key={id} className="min-w-0 lg:col-span-12">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">Сценарне моделювання</h2>
                <HelpTip
                  title="Сценарне моделювання"
                  description="Моделюйте зміну доходів, витрат і щомісячних відрахувань на горизонт 3–24 місяці, щоб побачити майбутній стан фінансової подушки."
                />
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => {
                    setBaseIncomeInput(Math.max(incomeTotal, 10000));
                    setBaseExpenseInput(Math.max(expenseTotal, 5000));
                  }}
                  className="rounded-lg bg-gray-100 px-2.5 py-1 text-[11px] font-bold text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
                >
                  З факту
                </button>
                <button
                  onClick={() => {
                    setBaseIncomeInput(userProfile.monthlyIncome || defaultBaseIncome);
                    setBaseExpenseInput(userProfile.monthlyExpenseLimit || defaultBaseExpense);
                  }}
                  className="rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-600 hover:bg-blue-100 dark:bg-blue-900/25 dark:text-blue-300"
                >
                  З плану
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 rounded-[24px] border border-gray-100 bg-white p-5 shadow-sm dark:border-gray-700/50 dark:bg-gray-800 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="block text-[10px] font-bold uppercase text-gray-500">
                    Базовий дохід/міс, ₴
                    <input
                      type="number"
                      min="0"
                      value={baseIncomeInput}
                      onChange={e => setBaseIncomeInput(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-sm font-bold text-gray-900 dark:bg-gray-700 dark:text-white"
                    />
                  </label>
                  <label className="block text-[10px] font-bold uppercase text-gray-500">
                    Базові витрати/міс, ₴
                    <input
                      type="number"
                      min="0"
                      value={baseExpenseInput}
                      onChange={e => setBaseExpenseInput(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-sm font-bold text-gray-900 dark:bg-gray-700 dark:text-white"
                    />
                  </label>
                </div>

                <div>
                  <div className="mb-1 flex justify-between">
                    <span className="text-xs font-bold text-gray-600 dark:text-gray-300">📈 Зміна доходу</span>
                    <span className="text-xs font-black text-emerald-600">
                      {incomeMultiplier}% (₴{scenarioCalc.modeledIncome.toLocaleString('uk')})
                    </span>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="200"
                    step="5"
                    value={incomeMultiplier}
                    onChange={e => setIncomeMultiplier(Number(e.target.value))}
                    className="h-2 w-full rounded-full bg-gray-200 accent-emerald-600 dark:bg-gray-700"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between">
                    <span className="text-xs font-bold text-gray-600 dark:text-gray-300">📉 Зміна витрат</span>
                    <span className="text-xs font-black text-rose-500">
                      {expenseMultiplier}% (₴{scenarioCalc.modeledExpense.toLocaleString('uk')})
                    </span>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="180"
                    step="5"
                    value={expenseMultiplier}
                    onChange={e => setExpenseMultiplier(Number(e.target.value))}
                    className="h-2 w-full rounded-full bg-gray-200 accent-rose-500 dark:bg-gray-700"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between">
                    <span className="text-xs font-bold text-gray-600 dark:text-gray-300">🏦 Додатково в резерв/міс</span>
                    <span className="text-xs font-black text-blue-600">+₴{extraMonthlySave.toLocaleString('uk')}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="30000"
                    step="500"
                    value={extraMonthlySave}
                    onChange={e => setExtraMonthlySave(Number(e.target.value))}
                    className="h-2 w-full rounded-full bg-gray-200 accent-blue-600 dark:bg-gray-700"
                  />
                </div>

                <div>
                  <p className="mb-1.5 text-[10px] font-bold uppercase text-gray-400">Горизонт моделювання</p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {([3, 6, 12, 24] as const).map(m => (
                      <button
                        key={m}
                        onClick={() => setHorizonMonths(m)}
                        className={`rounded-xl py-2 text-xs font-bold ${
                          horizonMonths === m ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
                        }`}
                      >
                        {m} міс
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 lg:col-span-7">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-xl bg-blue-50 p-3 dark:bg-blue-900/20">
                    <p className="text-[10px] font-bold text-blue-700 dark:text-blue-300">Потік / міс</p>
                    <p className={`mt-1 text-base font-black ${scenarioCalc.modeledNet >= 0 ? 'text-blue-600 dark:text-blue-300' : 'text-rose-600'}`}>
                      {scenarioCalc.modeledNet >= 0 ? '+' : ''}₴{scenarioCalc.modeledNet.toLocaleString('uk')}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-900/20">
                    <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">Ощадність</p>
                    <p className="mt-1 text-base font-black text-emerald-600 dark:text-emerald-300">{scenarioCalc.modeledSavingsRate}%</p>
                  </div>
                  <div className="rounded-xl bg-violet-50 p-3 dark:bg-violet-900/20">
                    <p className="text-[10px] font-bold text-violet-700 dark:text-violet-300">Через {horizonMonths} міс</p>
                    <p className="mt-1 text-base font-black text-violet-600 dark:text-violet-300">
                      ₴{scenarioCalc.projectedReserves.toLocaleString('uk')}
                    </p>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-900/20">
                    <p className="text-[10px] font-bold text-amber-700 dark:text-amber-300">Подушка</p>
                    <p className="mt-1 text-base font-black text-amber-600 dark:text-amber-300">{scenarioCalc.cushionMonths} міс</p>
                  </div>
                </div>

                <div className="h-[190px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={scenarioCalc.timeline}>
                      <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#374151' : '#f1f5f9'} vertical={false} />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: axisTickColor, fontSize: 10 }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fill: axisTickColor, fontSize: 10 }} width={48} />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(val: number, name: string) => [`₴${Number(val).toLocaleString('uk')}`, name]}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Area type="monotone" dataKey="base" name="Базовий план" stroke="#94a3b8" fill="#94a3b8" fillOpacity={0.12} strokeWidth={2} />
                      <Area type="monotone" dataKey="modeled" name="Сценарій" stroke="#2563eb" fill="#2563eb" fillOpacity={0.22} strokeWidth={2.5} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </section>
        );

      case 'strategyProgress':
        return (
          <section key={id} className="lg:col-span-6">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Прогрес стратегії</h2>
              <HelpTip
                title="Стратегічна аналітика"
                description="Показує виконання кроків по всіх стратегічних цілях."
              />
            </div>
            <div className="rounded-[24px] border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
              <div className="mb-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-blue-50 p-2.5 dark:bg-blue-900/15">
                  <p className="text-lg font-black text-blue-600">{strategySummary.totalGoals}</p>
                  <p className="text-[10px] text-gray-500">Цілей</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2.5 dark:bg-emerald-900/15">
                  <p className="text-lg font-black text-emerald-600">
                    {strategySummary.doneSteps}/{strategySummary.totalSteps}
                  </p>
                  <p className="text-[10px] text-gray-500">Кроків</p>
                </div>
                <div className="rounded-xl bg-purple-50 p-2.5 dark:bg-purple-900/15">
                  <p className="text-lg font-black text-purple-600">{strategySummary.avgProgress}%</p>
                  <p className="text-[10px] text-gray-500">Середній %</p>
                </div>
              </div>

              {strategicGoals.length === 0 ? (
                <button
                  onClick={() => navigate('/strategy')}
                  className="w-full rounded-xl border border-dashed border-gray-200 py-4 text-xs font-bold text-blue-600 dark:border-gray-700"
                >
                  Перейти до створення стратегічних цілей →
                </button>
              ) : (
                <div className="space-y-2.5">
                  {strategicGoals.slice(0, 4).map(g => {
                    const pct = g.steps.length
                      ? Math.round(g.steps.reduce((acc, s) => acc + (s.done ? 100 : s.progress), 0) / g.steps.length)
                      : 0;
                    return (
                      <div key={g.id} className="rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
                        <div className="mb-1 flex justify-between text-xs font-bold">
                          <span className="truncate text-gray-900 dark:text-white">{g.title}</span>
                          <span className="text-blue-600">{pct}%</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                          <div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        );

      case 'riskSummary':
        return (
          <section key={id} className="lg:col-span-6">
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Індекс ризиків системи</h2>
              <HelpTip
                title="Оцінка ризиків"
                description="Автоматично оцінює прострочені задачі, стабільність звичок і навантаження на бюджет."
              />
            </div>
            <div className="rounded-[24px] border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold text-gray-500">Загальний індекс</span>
                <span
                  className={`rounded-lg px-2.5 py-1 text-xs font-black ${
                    riskScore.level === 'low'
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/25 dark:text-emerald-300'
                      : riskScore.level === 'medium'
                        ? 'bg-amber-50 text-amber-600 dark:bg-amber-900/25 dark:text-amber-300'
                        : 'bg-rose-50 text-rose-600 dark:bg-rose-900/25 dark:text-rose-300'
                  }`}
                >
                  {riskScore.total}/100 ({riskScore.level === 'low' ? 'Низький' : riskScore.level === 'medium' ? 'Середній' : 'Високий'})
                </span>
              </div>
              <div className="space-y-2.5">
                {riskScore.indicators.map(ind => (
                  <div key={ind.label} className="rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
                    <div className="mb-1 flex justify-between text-xs font-bold">
                      <span className="text-gray-800 dark:text-gray-200">{ind.label}</span>
                      <span className="text-gray-500">{ind.value}%</span>
                    </div>
                    <p className="mb-1.5 text-[11px] text-gray-400">{ind.description}</p>
                    <div className="h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                      <div
                        className={`h-full rounded-full ${
                          ind.status === 'low' ? 'bg-emerald-500' : ind.status === 'medium' ? 'bg-amber-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.min(100, ind.value)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );
    }
  };

  return (
    <div className="min-h-full pb-6 md:pb-12">
      <div className="mx-auto max-w-6xl p-4 sm:p-5 lg:p-8">
        <header className="mb-5 mt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white lg:text-3xl">Аналітика</h1>
              <p className="text-sm text-gray-500">Продуктивність, звички, фінанси та моделювання</p>
            </div>
            <HelpTip
              title="Налаштування аналітики"
              description="Ця вкладка збирає ключові показники з усіх модулів. Ви можете змінювати порядок блоків або приховувати зайві під себе."
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Стиль ШІ"
              value={uiPreferences.aiStyle || 'friendly'}
              onChange={e => updateUIPreferences({ aiStyle: e.target.value as AIStyle })}
              className="min-h-[36px] rounded-xl border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-700 outline-none dark:border-indigo-900/40 dark:bg-gray-800 dark:text-gray-200"
            >
              {(Object.keys(AI_STYLES) as AIStyle[]).map(styleKey => (
                <option key={styleKey} value={styleKey}>
                  {AI_STYLES[styleKey].emoji} {AI_STYLES[styleKey].label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={aiAuditLoading}
              onClick={async () => {
                setAiAuditLoading(true);
                setAiAuditError('');
                try {
                  const res = await generateSystemAnalyticsAudit({
                    userProfile,
                    tasks,
                    habits,
                    transactions,
                    budgetCategories,
                    savingsGoals,
                    strategicGoals,
                    calendarEvents,
                    riskScore,
                    todayStr: toDateStr(),
                    dayNotes,
                    pomodoroLogs,
                    financeAccounts,
                  });
                  setAiAudit(res);
                  toast.success('ШІ-аудит системи сформовано');
                } catch (err) {
                  setAiAuditError(err instanceof Error ? err.message : 'Помилка ШІ-аналітики');
                } finally {
                  setAiAuditLoading(false);
                }
              }}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              {aiAuditLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              {aiAuditLoading ? 'Аналіз...' : 'ШІ-аудит'}
            </button>

            <button
              type="button"
              disabled={docxExporting}
              onClick={async () => {
                setDocxExporting(true);
                try {
                  const todayStr = toDateStr();
                  const blob = await generateAnalyticsDocxBlob(
                    {
                      userProfile,
                      tasks,
                      habits,
                      transactions,
                      budgetCategories,
                      savingsGoals,
                      strategicGoals,
                      calendarEvents,
                      riskScore,
                      dayNotes,
                      pomodoroLogs,
                      financeAccounts,
                      todayStr,
                    },
                    aiAudit
                  );
                  triggerBlobDownload(blob, `nexos-analytics-${todayStr}.docx`);
                  toast.success('Файл .docx сформовано');
                } finally {
                  setDocxExporting(false);
                }
              }}
              className="flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-700 shadow-sm hover:bg-blue-100 disabled:opacity-50 dark:border-blue-900/40 dark:bg-blue-900/20 dark:text-blue-300"
            >
              {docxExporting ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
              Звіт .docx
            </button>

            <button
              onClick={() => setCustomizeOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-bold text-gray-700 shadow-sm hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
            >
              <SlidersHorizontal size={15} /> Налаштувати
            </button>
          </div>
        </header>

        {aiAuditError && (
          <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs leading-relaxed text-rose-600 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-400">
            {aiAuditError}
          </div>
        )}

        {aiAudit && (
          <section className="mb-6 space-y-4 rounded-[28px] border border-indigo-200/80 bg-white p-5 shadow-sm dark:border-indigo-900/40 dark:bg-gray-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-indigo-600" />
                <h2 className="text-base font-bold text-gray-900 dark:text-white">ШІ-аудит, критичні точки та поради</h2>
              </div>
              <span className="rounded-xl bg-indigo-50 px-3 py-1 text-xs font-black text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                Стан системи: {aiAudit.healthScore}/100
              </span>
            </div>

            <p className="rounded-2xl bg-indigo-50/70 p-3.5 text-xs leading-relaxed text-indigo-950 dark:bg-indigo-900/20 dark:text-indigo-100">
              {aiAudit.executiveSummary}
            </p>

            {aiAudit.criticalPoints.length > 0 && (
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">Критичні точки та недоліки</p>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {aiAudit.criticalPoints.map((cp, i) => (
                    <div
                      key={i}
                      className={`rounded-2xl border p-3.5 ${
                        cp.severity === 'critical'
                          ? 'border-rose-200 bg-rose-50/70 dark:border-rose-900/40 dark:bg-rose-900/15'
                          : cp.severity === 'warning'
                            ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900/40 dark:bg-amber-900/15'
                            : 'border-blue-200 bg-blue-50/70 dark:border-blue-900/40 dark:bg-blue-900/15'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900 dark:text-white">
                        <AlertTriangle
                          size={14}
                          className={
                            cp.severity === 'critical' ? 'text-rose-500' : cp.severity === 'warning' ? 'text-amber-500' : 'text-blue-500'
                          }
                        />
                        {cp.title}
                      </div>
                      <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">{cp.details}</p>
                      <p className="mt-1.5 text-[11px] font-semibold text-gray-800 dark:text-gray-200">→ {cp.action}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {aiAudit.budgetOptimizations.length > 0 && (
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">Покращення планування витрат</p>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {aiAudit.budgetOptimizations.map((b, i) => {
                    const matched = budgetCategories.find(c => c.name.toLowerCase() === b.category.toLowerCase());
                    return (
                      <div key={i} className="rounded-2xl border border-gray-100 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-900/40">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-gray-900 dark:text-white">{b.category}</p>
                            <p className="text-[11px] text-gray-500">
                              Ліміт: ₴{b.currentLimit.toLocaleString('uk')} → <b className="text-emerald-600">₴{b.recommendedLimit.toLocaleString('uk')}</b>
                            </p>
                          </div>
                          {matched && (
                            <button
                              type="button"
                              onClick={() => {
                                updateBudgetCategory({ ...matched, limit: Math.max(0, Math.round(b.recommendedLimit)) });
                                toast.success(`Ліміт «${matched.name}» оновлено`);
                              }}
                              className="flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                            >
                              <Check size={12} /> Застосувати
                            </button>
                          )}
                        </div>
                        <p className="mt-1.5 text-[11px] text-gray-600 dark:text-gray-400">{b.reason}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {aiAudit.actionPlan7Days.length > 0 && (
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">План дій на 7 днів</p>
                <div className="space-y-1.5">
                  {aiAudit.actionPlan7Days.map((step, i) => (
                    <p key={i} className="rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 dark:bg-gray-900/40 dark:text-gray-300">
                      <b>{i + 1}.</b> {step}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {aiAudit.historicalAnalysis && aiAudit.historicalAnalysis.length > 0 && (
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">Аналітика минулих періодів</p>
                <div className="space-y-1.5">
                  {aiAudit.historicalAnalysis.map((line, i) => (
                    <p key={i} className="rounded-xl bg-blue-50/70 px-3 py-2 text-xs text-blue-950 dark:bg-blue-900/20 dark:text-blue-200">
                      • {line}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {aiAudit.systemProposals && aiAudit.systemProposals.length > 0 && (
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">Пропозиції покращення системи</p>
                <div className="space-y-1.5">
                  {aiAudit.systemProposals.map((line, i) => (
                    <p key={i} className="rounded-xl bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950 dark:bg-emerald-900/20 dark:text-emerald-200">
                      • {line}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {aiAudit.strategicDirections && aiAudit.strategicDirections.length > 0 && (
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">Поради та стратегічні напрямки</p>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {aiAudit.strategicDirections.map((dir, i) => (
                    <div key={i} className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-3 dark:border-indigo-900/30 dark:bg-indigo-900/10">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-gray-900 dark:text-white">{dir.title}</p>
                        <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-600 dark:bg-gray-800 dark:text-indigo-300">
                          {dir.horizon}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-gray-600 dark:text-gray-300">{dir.rationale}</p>
                      {dir.actions?.length > 0 && (
                        <ul className="mt-1.5 space-y-0.5 text-[11px] text-gray-700 dark:text-gray-200">
                          {dir.actions.map((a, idx) => (
                            <li key={idx}>→ {a}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {orderedWidgets.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-gray-300 bg-white p-10 text-center dark:border-gray-700 dark:bg-gray-800">
            <p className="text-sm font-bold text-gray-700 dark:text-gray-200">Усі блоки приховано</p>
            <button
              onClick={() => updateAnalyticsConfig(DEFAULT_ANALYTICS_CONFIG)}
              className="mt-3 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white"
            >
              Відновити стандартну аналітику
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">{orderedWidgets.map(id => renderWidget(id))}</div>
        )}

        <Watermark />
      </div>

      {/* Customize Analytics Per User Modal */}
      <Modal isOpen={customizeOpen} onClose={() => setCustomizeOpen(false)} title="Персоналізація аналітики">
        <div className="space-y-4">
          <p className="rounded-xl bg-blue-50 p-3 text-xs text-blue-800 dark:bg-blue-900/20 dark:text-blue-300">
            Оберіть, які аналітичні блоки відображати та в якому порядку їх показувати саме для вашого профілю.
          </p>

          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Період активності за замовчуванням
            </p>
            <div className="grid grid-cols-3 gap-2">
              {([
                ['day', 'День'],
                ['month', 'Місяць'],
                ['year', 'Рік'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => {
                    updateAnalyticsConfig({ defaultActivityPeriod: key });
                    setActivityPeriod(key);
                  }}
                  className={`rounded-xl py-2 text-xs font-bold ${
                    analyticsConfig.defaultActivityPeriod === key
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {analyticsConfig.order.map((id, idx) => {
              const hidden = analyticsConfig.hidden.includes(id);
              const meta = WIDGET_LABELS[id];
              return (
                <div
                  key={id}
                  className={`flex items-center gap-2 rounded-xl border p-2.5 ${
                    hidden
                      ? 'border-gray-100 bg-gray-50/70 opacity-60 dark:border-gray-800 dark:bg-gray-800/40'
                      : 'border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800'
                  }`}
                >
                  <span className="text-base">{meta.icon}</span>
                  <span className="min-w-0 flex-1 truncate text-xs font-bold text-gray-800 dark:text-gray-200">{meta.title}</span>
                  <button
                    onClick={() => moveWidget(id, -1)}
                    disabled={idx === 0}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 disabled:opacity-30 dark:hover:bg-gray-700"
                    title="Вище"
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    onClick={() => moveWidget(id, 1)}
                    disabled={idx === analyticsConfig.order.length - 1}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 disabled:opacity-30 dark:hover:bg-gray-700"
                    title="Нижче"
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    onClick={() => toggleWidgetVisibility(id)}
                    className={`rounded-lg p-1.5 ${
                      hidden ? 'bg-gray-200 text-gray-500 dark:bg-gray-700' : 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300'
                    }`}
                    title={hidden ? 'Показати' : 'Приховати'}
                  >
                    {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => {
                updateAnalyticsConfig(DEFAULT_ANALYTICS_CONFIG);
                setActivityPeriod(DEFAULT_ANALYTICS_CONFIG.defaultActivityPeriod);
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-gray-100 px-3 py-3 text-xs font-bold text-gray-700 dark:bg-gray-700 dark:text-gray-200"
            >
              <RotateCcw size={14} /> Скинути
            </button>
            <button onClick={() => setCustomizeOpen(false)} className="flex-1 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white">
              Готово
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
