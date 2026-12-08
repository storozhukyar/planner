import { useState } from "react";
import { AreaChart, Area, ResponsiveContainer, XAxis, Tooltip, PieChart, Pie, Cell } from 'recharts';
import { ArrowUpRight, ArrowDownRight, ShieldCheck, TrendingUp, Wallet, Plus, Search, Target } from "lucide-react";
import { Modal } from "../components/Modal";
import { FloatingActionButton } from "../components/FloatingActionButton";
import { useAppContext } from "../context/AppContext";
import { useLanguage } from "../i18n/LanguageContext";
import { Watermark } from "../components/Watermark";

type Period = 'week' | 'month' | 'year';
type TxType = 'expense' | 'income';

const CHART_DATA: Record<Period, { label: string; balance: number; income: number; expenses: number }[]> = {
  week: [
    { label: 'Пн', balance: 26000, income: 0, expenses: 850 },
    { label: 'Вт', balance: 25200, income: 0, expenses: 800 },
    { label: 'Ср', balance: 24700, income: 0, expenses: 500 },
    { label: 'Чт', balance: 36700, income: 12000, expenses: 0 },
    { label: 'Пт', balance: 36200, income: 0, expenses: 500 },
    { label: 'Сб', balance: 35800, income: 0, expenses: 400 },
    { label: 'Нд', balance: 35600, income: 0, expenses: 200 },
  ],
  month: [
    { label: '01', balance: 18000, income: 0, expenses: 0 },
    { label: '05', balance: 63000, income: 45000, expenses: 0 },
    { label: '10', balance: 57000, income: 0, expenses: 6000 },
    { label: '15', balance: 51000, income: 0, expenses: 6000 },
    { label: '20', balance: 57000, income: 6000, expenses: 0 },
    { label: '25', balance: 52000, income: 0, expenses: 5000 },
    { label: '30', balance: 48500, income: 0, expenses: 3500 },
  ],
  year: [
    { label: 'Лют', balance: 28500, income: 57000, expenses: 13800 },
    { label: 'Бер', balance: 35000, income: 58000, expenses: 14000 },
    { label: 'Квіт', balance: 40000, income: 60000, expenses: 14500 },
    { label: 'Трав', balance: 47000, income: 62000, expenses: 15000 },
    { label: 'Черв', balance: 55000, income: 65000, expenses: 14000 },
    { label: 'Лип', balance: 64000, income: 70000, expenses: 15000 },
  ],
};

const CATEGORY_ICONS: Record<string, string> = {
  "Їжа": "🍔", "Транспорт": "🚗", "Житло": "🏠", "Спорт": "🏋️",
  "Освіта": "📚", "Дохід": "💰", "Розваги": "🎬", "Здоров'я": "💊", "Інше": "📦"
};

export function Finance() {
  const { transactions, addTransaction, savingsGoals, addSavingsGoal, updateSavingsGoal, removeSavingsGoal } = useAppContext();
  const { t } = useLanguage();
  const [period, setPeriod] = useState<Period>('month');
  const [txModal, setTxModal] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<{ name: string; spent: number; limit: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [txType, setTxType] = useState<TxType>('expense');
  const [newTx, setNewTx] = useState({ title: "", amount: "", category: "Їжа" });
  const [goalModal, setGoalModal] = useState<{ open: boolean; goal: typeof savingsGoals[0] | null }>({ open: false, goal: null });
  const [addGoalModal, setAddGoalModal] = useState(false);
  const [newGoal, setNewGoal] = useState({ title: '', target: '', current: '', icon: '🎯', color: 'bg-blue-500' });
  const [addFundsModal, setAddFundsModal] = useState<{ open: boolean; goalId: number; amount: string }>({ open: false, goalId: 0, amount: '' });

  const chartData = CHART_DATA[period];

  // Calculated totals — guard against division by zero
  const totalIncome   = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance       = totalIncome - totalExpenses;
  const savingsRate   = totalIncome > 0 ? Math.round((totalIncome - totalExpenses) / totalIncome * 100) : 0;

  // Dynamic financial cushion
  const cushionGoal    = savingsGoals.find(g => g.title.toLowerCase().includes('подушка'));
  const cushionAmount  = cushionGoal?.current ?? 0;
  const cushionMonths  = totalExpenses > 0 ? parseFloat((cushionAmount / totalExpenses).toFixed(1)) : 0;
  const cushionTarget  = 6; // months
  const cushionPct     = Math.min((cushionMonths / cushionTarget) * 100, 100);

  // Category aggregation for budget
  const categoryBudgets = [
    { name: "Житло", spent: transactions.filter(t => t.category === "Житло" && t.type === 'expense').reduce((s, t) => s + t.amount, 0), limit: 9800 },
    { name: "Їжа", spent: transactions.filter(t => t.category === "Їжа" && t.type === 'expense').reduce((s, t) => s + t.amount, 0), limit: 8000 },
    { name: "Транспорт", spent: transactions.filter(t => t.category === "Транспорт" && t.type === 'expense').reduce((s, t) => s + t.amount, 0), limit: 3500 },
    { name: "Спорт", spent: transactions.filter(t => t.category === "Спорт" && t.type === 'expense').reduce((s, t) => s + t.amount, 0), limit: 3000 },
    { name: "Освіта", spent: transactions.filter(t => t.category === "Освіта" && t.type === 'expense').reduce((s, t) => s + t.amount, 0), limit: 2000 },
  ];

  // Pie chart data
  const pieData = categoryBudgets.filter(c => c.spent > 0).map(c => ({ name: c.name, value: c.spent }));
  const PIE_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444'];

  const filteredTx = transactions.filter(t =>
    t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAddTx = () => {
    if (!newTx.title.trim() || !newTx.amount) return;
    addTransaction({
      title: newTx.title, amount: parseFloat(newTx.amount),
      type: txType, category: txType === 'income' ? 'Дохід' : newTx.category,
      date: new Date().toISOString().split('T')[0],
    });
    setNewTx({ title: "", amount: "", category: "Їжа" });
    setTxModal(false);
  };

  const handleAddGoal = () => {
    if (!newGoal.title || !newGoal.target || !newGoal.current) return;
    addSavingsGoal({
      title: newGoal.title,
      target: parseFloat(newGoal.target),
      current: parseFloat(newGoal.current),
      icon: newGoal.icon,
      color: newGoal.color,
    });
    setNewGoal({ title: '', target: '', current: '', icon: '🎯', color: 'bg-blue-500' });
    setAddGoalModal(false);
  };

  const handleUpdateGoal = () => {
    if (!goalModal.goal || !newGoal.target || !newGoal.current) return;
    updateSavingsGoal({
      id: goalModal.goal.id,
      title: newGoal.title || goalModal.goal.title,
      target: parseFloat(newGoal.target) || goalModal.goal.target,
      current: parseFloat(newGoal.current) || goalModal.goal.current,
      icon: newGoal.icon || goalModal.goal.icon,
      color: newGoal.color || goalModal.goal.color,
    });
    setNewGoal({ title: '', target: '', current: '', icon: '🎯', color: 'bg-blue-500' });
    setGoalModal({ open: false, goal: null });
  };

  const handleRemoveGoal = () => {
    if (!goalModal.goal) return;
    removeSavingsGoal(goalModal.goal.id);
    setGoalModal({ open: false, goal: null });
  };

  const handleAddFunds = () => {
    if (!addFundsModal.amount) return;
    const goal = savingsGoals.find(g => g.id === addFundsModal.goalId);
    if (!goal) return;
    updateSavingsGoal({
      id: goal.id,
      title: goal.title,
      target: goal.target,
      current: goal.current + parseFloat(addFundsModal.amount),
      icon: goal.icon,
      color: goal.color,
    });
    setAddFundsModal({ open: false, goalId: 0, amount: '' });
  };

  return (
    <div className="flex flex-col min-h-full bg-[#f8fafc] dark:bg-[#121212] pb-28 relative">

      {/* Hero Balance Card */}
      <div className="p-5 pb-0">
        <header className="flex justify-between items-end mb-4 mt-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Фінанси</h1>
          <div className="flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-900/20 px-3 py-1.5 rounded-full">
            <ShieldCheck size={13} className="text-emerald-600 dark:text-emerald-400" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Безпека</span>
          </div>
        </header>

        <div className="bg-gray-900 dark:bg-gray-800 rounded-[28px] p-5 text-white shadow-xl relative overflow-hidden mb-5">
          <div className="absolute -right-10 -top-10 w-40 h-40 bg-blue-500/20 rounded-full blur-3xl" />
          <div className="absolute -left-10 bottom-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl" />
          <div className="relative z-10">
            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Загальний баланс</p>
            <h2 className="text-4xl font-bold mb-5">₴{balance.toLocaleString('uk')}</h2>
            <div className="grid grid-cols-3 gap-2 border-t border-gray-700/50 pt-4">
              <div>
                <p className="text-[9px] text-gray-400 uppercase tracking-wider mb-1">Дохід</p>
                <p className="text-sm font-bold text-emerald-400 flex items-center gap-1">
                  <ArrowDownRight size={13} /> ₴{(totalIncome / 1000).toFixed(0)}k
                </p>
              </div>
              <div>
                <p className="text-[9px] text-gray-400 uppercase tracking-wider mb-1">Витрати</p>
                <p className="text-sm font-bold text-rose-400 flex items-center gap-1">
                  <ArrowUpRight size={13} /> ₴{(totalExpenses / 1000).toFixed(1)}k
                </p>
              </div>
              <div>
                <p className="text-[9px] text-gray-400 uppercase tracking-wider mb-1">Savings</p>
                <p className="text-sm font-bold text-blue-400">{savingsRate}%</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Period Tabs + Chart */}
      <div className="px-5 mb-5">
        <div className="bg-white dark:bg-gray-800 rounded-[24px] p-4 shadow-sm border border-gray-100 dark:border-gray-700/50">
          {/* Period switcher */}
          <div className="flex bg-gray-100 dark:bg-gray-700 p-1 rounded-xl mb-4">
            {(['week', 'month', 'year'] as Period[]).map(p => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${period === p ? 'bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500'}`}
              >
                {p === 'week' ? 'Тиждень' : p === 'month' ? 'Місяць' : 'Рік'}
              </button>
            ))}
          </div>

          <div className="flex justify-between items-center mb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-600">
                <TrendingUp size={14} />
              </div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">Динаміка балансу</h3>
            </div>
          </div>

          <div className="h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#9ca3af', fontWeight: 600 }} dy={10} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#111827', border: 'none', borderRadius: '12px', padding: '8px 12px' }}
                  itemStyle={{ color: '#fff', fontSize: '12px', fontWeight: 'bold' }}
                  labelStyle={{ display: 'none' }}
                  formatter={(value) => [`₴${Number(value).toLocaleString('uk')}`, '']}
                />
                <Area type="monotone" dataKey="balance" stroke="#2563eb" strokeWidth={3} fillOpacity={1} fill="url(#colorBalance)" activeDot={{ r: 5, strokeWidth: 0, fill: '#2563eb' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Financial Cushion — dynamic */}
      <div className="px-5 mb-5">
        <div className="bg-indigo-900 text-white rounded-[24px] p-4 flex items-center gap-4 relative overflow-hidden shadow-lg shadow-indigo-900/20">
          <div className="absolute right-0 bottom-0 w-24 h-24 bg-white/5 rounded-full -mr-6 -mb-6" />
          <div className="w-11 h-11 rounded-[14px] bg-white/10 flex items-center justify-center shrink-0">
            <Wallet size={22} />
          </div>
          <div className="flex-1">
            <h4 className="font-bold text-sm uppercase tracking-wider opacity-80 mb-0.5">Фінансова подушка</h4>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold">{cushionMonths}</span>
              <span className="text-sm font-medium opacity-70">місяців</span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-indigo-200 mb-0.5">Ціль: {cushionTarget} міс</p>
            <div className="w-16 h-2 bg-white/20 rounded-full overflow-hidden">
              <div className="h-full bg-white/60 rounded-full transition-all duration-500" style={{ width: `${cushionPct}%` }} />
            </div>
            <p className="text-[9px] text-indigo-300 mt-1">{Math.round(cushionPct)}%</p>
          </div>
        </div>
      </div>

      {/* Savings Goals */}
      <div className="px-5 mb-5">
        <div className="flex justify-between items-center mb-3">
          <div className="flex items-center gap-2">
            <Target size={16} className="text-gray-500" />
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Цілі накопичення</h3>
          </div>
          <button
            className="text-sm font-bold text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
            onClick={() => setAddGoalModal(true)}
          >
            + Додати ціль
          </button>
        </div>
        <div className="space-y-2.5">
          {savingsGoals.map(goal => {
            const pct = Math.round((goal.current / goal.target) * 100);
            return (
              <div key={goal.id} className="bg-white dark:bg-gray-800 p-4 rounded-[20px] shadow-sm border border-gray-100 dark:border-gray-700/50">
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl">{goal.icon}</span>
                    <div>
                      <h4 className="text-sm font-bold text-gray-900 dark:text-white">{goal.title}</h4>
                      <p className="text-[10px] text-gray-400">₴{goal.current.toLocaleString('uk')} з ₴{goal.target.toLocaleString('uk')}</p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-gray-900 dark:text-white">{pct}%</span>
                </div>
                <div className="w-full h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${goal.color}`} style={{ width: `${pct}%` }} />
                </div>
                <div className="flex justify-between items-center mt-2">
                  <button
                    className="text-sm font-bold text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                    onClick={() => setGoalModal({ open: true, goal })}
                  >
                    Редагувати
                  </button>
                  <button
                    className="text-sm font-bold text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                    onClick={() => setAddFundsModal({ open: true, goalId: goal.id, amount: '' })}
                  >
                    Додати кошти
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Category Budgets + Pie */}
      <div className="px-5 mb-5">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3">Бюджети категорій</h3>

        {/* Mini Pie */}
        {pieData.length > 0 && (
          <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-4 mb-3">
            <div className="flex items-center gap-4">
              <div className="w-[90px] h-[90px] flex-shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={25} outerRadius={42} dataKey="value" strokeWidth={0}>
                      {pieData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-1.5">
                {pieData.map((entry, i) => (
                  <div key={entry.name} className="flex justify-between items-center">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                      <span className="text-xs text-gray-600 dark:text-gray-400">{entry.name}</span>
                    </div>
                    <span className="text-xs font-bold text-gray-900 dark:text-white">₴{entry.value.toLocaleString('uk')}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          {categoryBudgets.map(cat => (
            <BudgetBar
              key={cat.name}
              name={`${CATEGORY_ICONS[cat.name] || '📦'} ${cat.name}`}
              spent={cat.spent}
              limit={cat.limit}
              onClick={() => setSelectedCategory(cat)}
            />
          ))}
        </div>
      </div>

      {/* Transaction History */}
      <div className="px-5 mb-5">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">Транзакції</h3>
          <span className="text-[10px] text-gray-400 font-bold">{transactions.length} всього</span>
        </div>

        {/* Search */}
        <div className="relative mb-3">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="w-full h-10 pl-9 pr-4 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl text-sm outline-none text-gray-900 dark:text-white placeholder:text-gray-400 focus:ring-2 focus:ring-blue-500/20"
            placeholder="Пошук транзакцій..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          {filteredTx.slice(0, 10).map(tx => (
            <div key={tx.id} className="bg-white dark:bg-gray-800 p-3.5 rounded-[18px] shadow-sm border border-gray-100 dark:border-gray-700/50 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-xl flex-shrink-0 ${tx.type === 'income' ? 'bg-emerald-50 dark:bg-emerald-900/20' : 'bg-gray-50 dark:bg-gray-700'}`}>
                {CATEGORY_ICONS[tx.category] || '📦'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{tx.title}</p>
                <p className="text-[10px] text-gray-400">{tx.category} · {tx.date}</p>
              </div>
              <span className={`text-sm font-bold flex-shrink-0 ${tx.type === 'income' ? 'text-emerald-600' : 'text-gray-900 dark:text-white'}`}>
                {tx.type === 'income' ? '+' : '-'}₴{tx.amount.toLocaleString('uk')}
              </span>
            </div>
          ))}
        </div>
      </div>

      <FloatingActionButton onClick={() => setTxModal(true)} />

      {/* ─── MODALS ──────────────────────────────────────────────────────── */}

      {/* Add Transaction Modal */}
      <Modal isOpen={txModal} onClose={() => setTxModal(false)} title="Нова транзакція">
        <div className="flex flex-col gap-4">
          <div className="flex bg-gray-100 dark:bg-gray-700 p-1 rounded-xl">
            <button
              onClick={() => setTxType('expense')}
              className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${txType === 'expense' ? 'bg-white dark:bg-gray-600 shadow-sm text-gray-900 dark:text-white' : 'text-gray-500'}`}
            >
              💸 Витрата
            </button>
            <button
              onClick={() => setTxType('income')}
              className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${txType === 'income' ? 'bg-white dark:bg-gray-600 shadow-sm text-gray-900 dark:text-white' : 'text-gray-500'}`}
            >
              💰 Дохід
            </button>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Назва</label>
            <input
              className="w-full h-12 px-4 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-[14px] outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
              placeholder="Наприклад: Зарплата, АТБ..."
              value={newTx.title}
              onChange={e => setNewTx(p => ({ ...p, title: e.target.value }))}
            />
          </div>

          <div className="relative">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Сума</label>
            <span className="absolute left-4 bottom-3.5 text-gray-400 font-bold">₴</span>
            <input
              type="number"
              className="w-full h-12 pl-9 pr-4 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-[14px] text-lg font-bold outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
              placeholder="0"
              value={newTx.amount}
              onChange={e => setNewTx(p => ({ ...p, amount: e.target.value }))}
            />
          </div>

          {txType === 'expense' && (
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Категорія</label>
              <div className="grid grid-cols-3 gap-2">
                {["Їжа", "Транспорт", "Житло", "Спорт", "Освіта", "Інше"].map(cat => (
                  <button
                    key={cat}
                    onClick={() => setNewTx(p => ({ ...p, category: cat }))}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${newTx.category === cat ? 'bg-blue-600 text-white' : 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'}`}
                  >
                    {CATEGORY_ICONS[cat]} {cat}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button onClick={handleAddTx} className="w-full h-12 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-bold rounded-[14px]">
            Додати
          </button>
        </div>
      </Modal>

      {/* Category Details Modal */}
      <Modal isOpen={!!selectedCategory} onClose={() => setSelectedCategory(null)} title={selectedCategory ? `${CATEGORY_ICONS[selectedCategory.name] || ''} ${selectedCategory.name}` : ""}>
        {selectedCategory && (
          <div className="space-y-5">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-xs text-gray-500 font-bold uppercase tracking-wider mb-1">Витрачено</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">₴{selectedCategory.spent.toLocaleString('uk')}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500 font-bold uppercase tracking-wider mb-1">Ліміт</p>
                <p className="text-2xl font-bold text-gray-400">₴{selectedCategory.limit.toLocaleString('uk')}</p>
              </div>
            </div>

            {/* Budget bar */}
            <div>
              <div className="flex justify-between text-xs font-bold text-gray-500 mb-2">
                <span>{Math.round((selectedCategory.spent / selectedCategory.limit) * 100)}% використано</span>
                <span>Залишок: ₴{Math.max(0, selectedCategory.limit - selectedCategory.spent).toLocaleString('uk')}</span>
              </div>
              <div className="h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${selectedCategory.spent > selectedCategory.limit ? 'bg-rose-500' : 'bg-blue-500'}`}
                  style={{ width: `${Math.min((selectedCategory.spent / selectedCategory.limit) * 100, 100)}%` }}
                />
              </div>
              {selectedCategory.spent > selectedCategory.limit && (
                <p className="text-xs font-bold text-rose-500 mt-2">⚠️ Перевищено ліміт на ₴{(selectedCategory.spent - selectedCategory.limit).toLocaleString('uk')}</p>
              )}
            </div>

            <div>
              <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Останні транзакції</h4>
              <div className="space-y-2">
                {transactions.filter(t => t.category === selectedCategory.name).slice(0, 5).map(tx => (
                  <div key={tx.id} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
                    <div>
                      <span className="font-medium text-gray-700 dark:text-gray-300 text-sm">{tx.title}</span>
                      <p className="text-[10px] text-gray-400">{tx.date}</p>
                    </div>
                    <span className="font-bold text-gray-900 dark:text-white text-sm">-₴{tx.amount.toLocaleString('uk')}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Savings Goal Modal */}
      <Modal isOpen={addGoalModal} onClose={() => setAddGoalModal(false)} title="Додати ціль накопичення">
        <div className="flex flex-col gap-4">
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Назва цілі</label>
            <input
              className="w-full h-12 px-4 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-[14px] outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
              placeholder="Наприклад: Подушка, Путешествія..."
              value={newGoal.title}
              onChange={e => setNewGoal(p => ({ ...p, title: e.target.value }))}
            />
          </div>

          <div className="relative">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Цільова сума</label>
            <span className="absolute left-4 bottom-3.5 text-gray-400 font-bold">₴</span>
            <input
              type="number"
              className="w-full h-12 pl-9 pr-4 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-[14px] text-lg font-bold outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
              placeholder="0"
              value={newGoal.target}
              onChange={e => setNewGoal(p => ({ ...p, target: e.target.value }))}
            />
          </div>

          <div className="relative">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Поточна сума</label>
            <span className="absolute left-4 bottom-3.5 text-gray-400 font-bold">₴</span>
            <input
              type="number"
              className="w-full h-12 pl-9 pr-4 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-[14px] text-lg font-bold outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
              placeholder="0"
              value={newGoal.current}
              onChange={e => setNewGoal(p => ({ ...p, current: e.target.value }))}
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Іконка</label>
            <input
              className="w-full h-12 px-4 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-[14px] outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
              placeholder="Наприклад: 🎯, 🏖️..."
              value={newGoal.icon}
              onChange={e => setNewGoal(p => ({ ...p, icon: e.target.value }))}
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Колір</label>
            <input
              className="w-full h-12 px-4 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-[14px] outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
              placeholder="Наприклад: bg-blue-500, bg-green-500..."
              value={newGoal.color}
              onChange={e => setNewGoal(p => ({ ...p, color: e.target.value }))}
            />
          </div>

          <button onClick={handleAddGoal} className="w-full h-12 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-bold rounded-[14px]">
            Додати
          </button>
        </div>
      </Modal>

      {/* Edit Savings Goal Modal */}
      <Modal isOpen={goalModal.open} onClose={() => setGoalModal({ open: false, goal: null })} title="Редагувати ціль накопичення">
        {goalModal.goal && (
          <div className="flex flex-col gap-4">
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Назва цілі</label>
              <input
                className="w-full h-12 px-4 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-[14px] outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
                placeholder="Наприклад: Подушка, Путешествія..."
                value={newGoal.title}
                onChange={e => setNewGoal(p => ({ ...p, title: e.target.value }))}
              />
            </div>

            <div className="relative">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Цільова сума</label>
              <span className="absolute left-4 bottom-3.5 text-gray-400 font-bold">₴</span>
              <input
                type="number"
                className="w-full h-12 pl-9 pr-4 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-[14px] text-lg font-bold outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
                placeholder="0"
                value={newGoal.target}
                onChange={e => setNewGoal(p => ({ ...p, target: e.target.value }))}
              />
            </div>

            <div className="relative">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Поточна сума</label>
              <span className="absolute left-4 bottom-3.5 text-gray-400 font-bold">₴</span>
              <input
                type="number"
                className="w-full h-12 pl-9 pr-4 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-[14px] text-lg font-bold outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
                placeholder="0"
                value={newGoal.current}
                onChange={e => setNewGoal(p => ({ ...p, current: e.target.value }))}
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Іконка</label>
              <input
                className="w-full h-12 px-4 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-[14px] outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
                placeholder="Наприклад: 🎯, 🏖️..."
                value={newGoal.icon}
                onChange={e => setNewGoal(p => ({ ...p, icon: e.target.value }))}
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Колір</label>
              <input
                className="w-full h-12 px-4 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-[14px] outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
                placeholder="Наприклад: bg-blue-500, bg-green-500..."
                value={newGoal.color}
                onChange={e => setNewGoal(p => ({ ...p, color: e.target.value }))}
              />
            </div>

            <div className="flex justify-between">
              <button onClick={handleUpdateGoal} className="w-full h-12 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-bold rounded-[14px]">
                Оновити
              </button>
              <button onClick={handleRemoveGoal} className="w-full h-12 bg-rose-500 dark:bg-rose-500 text-white dark:text-white font-bold rounded-[14px]">
                Видалити
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Funds Modal */}
      <Modal isOpen={addFundsModal.open} onClose={() => setAddFundsModal({ open: false, goalId: 0, amount: '' })} title={t('finance.add_funds')}>
        <div className="flex flex-col gap-4">
          <div className="relative">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Сума поповнення</label>
            <span className="absolute left-4 bottom-3.5 text-gray-400 font-bold">₴</span>
            <input
              type="number"
              className="w-full h-12 pl-9 pr-4 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-[14px] text-lg font-bold outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
              placeholder="0"
              value={addFundsModal.amount}
              onChange={e => setAddFundsModal(p => ({ ...p, amount: e.target.value }))}
            />
          </div>
          <button onClick={handleAddFunds} className="w-full h-12 bg-emerald-600 text-white font-bold rounded-[14px]">
            + Поповнити ціль
          </button>
        </div>
      </Modal>

      <div className="px-5 pb-2">
        <Watermark />
      </div>
    </div>
  );
}

function BudgetBar({ name, spent, limit, onClick }: { name: string; spent: number; limit: number; onClick: () => void }) {
  const percent = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
  const isOver = spent > limit;

  return (
    <div onClick={onClick} className="bg-white dark:bg-gray-800 p-3.5 rounded-[18px] shadow-sm border border-gray-100 dark:border-gray-700/50 cursor-pointer active:scale-[0.98] transition-transform">
      <div className="flex justify-between items-end mb-2">
        <h4 className="text-sm font-bold text-gray-900 dark:text-white">{name}</h4>
        <div className="text-right">
          <span className={`text-xs font-bold ${isOver ? 'text-rose-500' : 'text-gray-500'}`}>
            ₴{spent.toLocaleString('uk')} / ₴{limit.toLocaleString('uk')}
          </span>
        </div>
      </div>
      <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
        <div className={`h-full rounded-full ${isOver ? 'bg-rose-500' : percent > 80 ? 'bg-amber-500' : 'bg-blue-500'}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}