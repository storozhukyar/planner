import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronDown,
  Landmark,
  Minus,
  Pencil,
  PiggyBank,
  Plus,
  ShieldCheck,
  Trash2,
  Wallet,
  Receipt,
  Sparkles,
  Loader2,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '../components/Modal';
import { AIAssistantModal } from '../components/AIAssistantModal';
import { EmojiPicker } from '../components/EmojiPicker';
import { Watermark } from '../components/Watermark';
import { HelpTip } from '../components/HelpTip';
import { useAppContext, type BudgetCategory, type SavingsGoal } from '../context/AppContext';
import { toDateStr } from '../utils/date';
import { generateFinanceOptimization, type FinanceOptimizationResult } from '../ai/nexosAi';

const COLORS = ['bg-blue-500', 'bg-emerald-500', 'bg-violet-500', 'bg-amber-500', 'bg-rose-500'];

export function Finance() {
  const {
    transactions,
    addTransaction,
    savingsGoals,
    addSavingsGoal,
    updateSavingsGoal,
    removeSavingsGoal,
    transferSavingsFunds,
    strategicGoals,
    budgetCategories,
    addBudgetCategory,
    updateBudgetCategory,
    removeBudgetCategory,
    userProfile,
    updateUserProfile,
  } = useAppContext();

  const [txOpen, setTxOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [editingSavingsGoal, setEditingSavingsGoal] = useState<SavingsGoal | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [metricsOpen, setMetricsOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [expanded, setExpanded] = useState<'reserve' | 'piggybank' | 'cushion' | null>('reserve');
  const [editingCategory, setEditingCategory] = useState<BudgetCategory | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [aiFinOpen, setAiFinOpen] = useState(false);
  const [aiFinLoading, setAiFinLoading] = useState(false);
  const [aiFinError, setAiFinError] = useState('');
  const [aiFinResult, setAiFinResult] = useState<FinanceOptimizationResult | null>(null);

  const [fundGoal, setFundGoal] = useState<SavingsGoal | null>(null);
  const [fundAmount, setFundAmount] = useState('');

  const [transferForm, setTransferForm] = useState<{
    fromId: string;
    toId: string;
    amount: string;
    note: string;
  }>({
    fromId: 'balance',
    toId: '',
    amount: '',
    note: '',
  });

  const [newTx, setNewTx] = useState({
    title: '',
    amount: '',
    type: 'expense' as 'income' | 'expense',
    category: '',
  });

  const [newCategory, setNewCategory] = useState({
    name: '',
    emoji: '📦',
    limit: '',
    type: 'expense' as 'income' | 'expense',
  });

  const [metrics, setMetrics] = useState({
    income: String(userProfile.monthlyIncome || ''),
    expenseLimit: String(userProfile.monthlyExpenseLimit || ''),
    savingsTarget: String(userProfile.monthlySavingsTarget || ''),
  });

  const [newGoal, setNewGoal] = useState({
    title: '',
    target: '',
    current: '0',
    icon: '🐷',
    kind: 'piggybank' as SavingsGoal['kind'],
    strategicLink: '',
  });

  const income = transactions.filter(item => item.type === 'income').reduce((sum, item) => sum + item.amount, 0);
  const expenses = transactions.filter(item => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0);
  const balance = income - expenses;
  const totalReserves = savingsGoals.reduce((sum, g) => sum + g.current, 0);
  const totalTargetReserves = savingsGoals.reduce((sum, g) => sum + g.target, 0);
  const savingsRate = income > 0 ? Math.round((balance / income) * 100) : 0;

  const groups = useMemo(
    () => ({
      reserve: savingsGoals.filter(goal => goal.kind === 'reserve'),
      piggybank: savingsGoals.filter(goal => !goal.kind || goal.kind === 'piggybank'),
      cushion: savingsGoals.filter(goal => goal.kind === 'cushion'),
    }),
    [savingsGoals]
  );

  const spentFor = (name: string, type: 'income' | 'expense' = 'expense') =>
    transactions.filter(item => item.type === type && item.category === name).reduce((sum, item) => sum + item.amount, 0);

  const categoriesForType = (type: 'income' | 'expense') =>
    budgetCategories.filter(category => (category.type || 'expense') === type);

  const saveTransaction = () => {
    const amount = Number(newTx.amount);
    if (!newTx.title.trim() || !amount || amount <= 0) return;
    addTransaction({
      title: newTx.title.trim(),
      amount,
      type: newTx.type,
      category: newTx.category || (newTx.type === 'income' ? 'Інший дохід' : 'Без категорії'),
      date: toDateStr(),
    });
    setNewTx({ title: '', amount: '', type: 'expense', category: '' });
    setTxOpen(false);
  };

  const openCreateSavingsGoal = () => {
    setEditingSavingsGoal(null);
    setNewGoal({ title: '', target: '', current: '0', icon: '🐷', kind: 'piggybank', strategicLink: '' });
    setGoalOpen(true);
  };

  const openEditSavingsGoal = (goal: SavingsGoal) => {
    setEditingSavingsGoal(goal);
    const link = goal.strategicGoalId
      ? goal.strategicStepId
        ? `${goal.strategicGoalId}:${goal.strategicStepId}`
        : String(goal.strategicGoalId)
      : '';
    setNewGoal({
      title: goal.title,
      target: String(goal.target),
      current: String(goal.current),
      icon: goal.icon,
      kind: goal.kind || 'piggybank',
      strategicLink: link,
    });
    setGoalOpen(true);
  };

  const saveGoal = () => {
    if (!newGoal.title.trim() || !newGoal.target) return;
    const strategicGoalId = newGoal.strategicLink ? Number(newGoal.strategicLink.split(':')[0]) : undefined;
    const strategicStepId = newGoal.strategicLink.includes(':') ? Number(newGoal.strategicLink.split(':')[1]) : undefined;
    if (editingSavingsGoal) {
      updateSavingsGoal({
        ...editingSavingsGoal,
        title: newGoal.title.trim(),
        target: Math.max(0, Number(newGoal.target)),
        current: Math.max(0, Number(newGoal.current) || 0),
        icon: newGoal.icon || '🐷',
        kind: newGoal.kind,
        strategicGoalId,
        strategicStepId,
      });
    } else {
      addSavingsGoal({
        title: newGoal.title.trim(),
        target: Math.max(0, Number(newGoal.target)),
        current: Math.max(0, Number(newGoal.current) || 0),
        icon: newGoal.icon || '🐷',
        color: COLORS[savingsGoals.length % COLORS.length],
        kind: newGoal.kind,
        strategicGoalId,
        strategicStepId,
      });
    }
    setEditingSavingsGoal(null);
    setNewGoal({ title: '', target: '', current: '0', icon: '🐷', kind: 'piggybank', strategicLink: '' });
    setGoalOpen(false);
  };

  const openCategoryCreate = (type: 'income' | 'expense') => {
    setEditingCategory(null);
    setNewCategory({ name: '', emoji: type === 'income' ? '💰' : '📦', limit: '', type });
    setCategoryOpen(true);
  };

  const openCategoryEdit = (category: BudgetCategory) => {
    setEditingCategory(category);
    setNewCategory({
      name: category.name,
      emoji: category.emoji,
      limit: String(category.limit || ''),
      type: category.type || 'expense',
    });
    setCategoryOpen(true);
  };

  const saveCategory = () => {
    if (!newCategory.name.trim()) return;
    const data = {
      name: newCategory.name.trim(),
      emoji: newCategory.emoji,
      limit: Math.max(0, Number(newCategory.limit) || 0),
      type: newCategory.type,
    };
    if (editingCategory) updateBudgetCategory({ ...data, id: editingCategory.id });
    else addBudgetCategory(data);
    setEditingCategory(null);
    setNewCategory({ name: '', emoji: '📦', limit: '', type: 'expense' });
    setCategoryOpen(false);
  };

  const addFunds = (sign: 1 | -1 = 1) => {
    if (!fundGoal || !fundAmount) return;
    const delta = Number(fundAmount) * sign;
    updateSavingsGoal({ ...fundGoal, current: Math.max(0, fundGoal.current + delta) });
    setFundGoal(null);
    setFundAmount('');
  };

  const openTransferModal = (presetFrom?: string, presetTo?: string) => {
    const firstGoalId = savingsGoals[0]?.id ? String(savingsGoals[0].id) : 'balance';
    setTransferForm({
      fromId: presetFrom ?? 'balance',
      toId: presetTo ?? (presetFrom === firstGoalId ? 'balance' : firstGoalId),
      amount: '',
      note: '',
    });
    setTransferOpen(true);
  };

  const executeTransfer = () => {
    const amount = Number(transferForm.amount);
    if (!amount || amount <= 0 || !transferForm.toId || transferForm.fromId === transferForm.toId) return;
    const fromVal = transferForm.fromId === 'balance' ? 'balance' : Number(transferForm.fromId);
    const toVal = transferForm.toId === 'balance' ? 'balance' : Number(transferForm.toId);
    transferSavingsFunds(fromVal, toVal, amount, transferForm.note);
    setTransferOpen(false);
  };

  const openMetricsModal = () => {
    setMetrics({
      income: String(userProfile.monthlyIncome || ''),
      expenseLimit: String(userProfile.monthlyExpenseLimit || ''),
      savingsTarget: String(userProfile.monthlySavingsTarget || ''),
    });
    setMetricsOpen(true);
  };

  const saveMetrics = () => {
    updateUserProfile({
      monthlyIncome: Math.max(0, Number(metrics.income) || 0),
      monthlyExpenseLimit: Math.max(0, Number(metrics.expenseLimit) || 0),
      monthlySavingsTarget: Math.max(0, Number(metrics.savingsTarget) || 0),
    });
    setMetricsOpen(false);
  };

  return (
    <div className="min-h-full bg-[#f8fafc] pb-28 dark:bg-[#121212] lg:pb-12">
      <div className="mx-auto max-w-6xl p-5 lg:p-8">
        <header className="mb-5 mt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white lg:text-3xl">Фінанси</h1>
              <p className="text-sm text-gray-500">Бюджет, резерви, перекази та цільові суми</p>
            </div>
            <HelpTip
              title="Модуль фінансів"
              description="Керуйте вільним балансом, резервами, категоріями витрат та доходів і перенаправляйте кошти між рахунками."
              tips={[
                'Натисніть «Переказати», щоб перемістити кошти з вільного балансу в резерв або навпаки.',
                'У картках показників можна коригувати поточні суми, бажані цілі та прив’язки до стратегії.',
                'Додавайте, змінюйте або видаляйте будь-які категорії витрат і доходів.',
              ]}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setReceiptOpen(true)}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-700 shadow-sm hover:bg-emerald-100 dark:border-emerald-900/40 dark:bg-emerald-900/25 dark:text-emerald-300"
            >
              <Receipt size={14} /> Скан чеку
            </button>
            <button
              onClick={() => openTransferModal()}
              className="flex h-10 items-center gap-1.5 rounded-xl bg-emerald-50 px-3 text-xs font-bold text-emerald-700 shadow-sm hover:bg-emerald-100 dark:bg-emerald-900/25 dark:text-emerald-300"
            >
              <ArrowLeftRight size={14} /> Переказати
            </button>
            <button
              onClick={() => openCategoryCreate('expense')}
              className="flex h-10 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-blue-600 shadow-sm hover:bg-blue-50 dark:bg-gray-800 dark:text-blue-400"
            >
              <Plus size={15} /> Категорія
            </button>
            <button
              onClick={() => setTxOpen(true)}
              className="flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
            >
              <Plus size={15} /> Операція
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left column: Balance + Financial Indicators */}
          <div className="space-y-6 lg:col-span-6">
            <section className="relative overflow-hidden rounded-[28px] bg-gray-900 p-5 text-white shadow-xl dark:bg-gray-800">
              <button
                onClick={openMetricsModal}
                className="absolute right-4 top-4 flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white/90 hover:bg-white/20"
                aria-label="Редагувати фінансові показники"
              >
                <Pencil size={13} /> Плани
              </button>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">Доступний баланс</p>
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-3xl font-bold sm:text-4xl">₴{balance.toLocaleString('uk')}</h2>
                <span className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-blue-300">
                  У резервах: ₴{totalReserves.toLocaleString('uk')}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 border-t border-gray-700/50 pt-4">
                <Metric label="Дохід" value={`₴${income.toLocaleString('uk')}`} icon={<ArrowDownRight size={13} />} color="text-emerald-400" />
                <Metric label="Витрати" value={`₴${expenses.toLocaleString('uk')}`} icon={<ArrowUpRight size={13} />} color="text-rose-400" />
                <Metric label="Заощаджено" value={`${savingsRate}%`} icon={<PiggyBank size={13} />} color="text-blue-400" />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-gray-700/50 pt-4 text-[10px]">
                <div>
                  <p className="text-gray-400">План доходу</p>
                  <p className="mt-1 font-bold">₴{(userProfile.monthlyIncome || 0).toLocaleString('uk')}</p>
                </div>
                <div>
                  <p className="text-gray-400">Ліміт витрат</p>
                  <p className="mt-1 font-bold">₴{(userProfile.monthlyExpenseLimit || 0).toLocaleString('uk')}</p>
                </div>
                <div>
                  <p className="text-gray-400">Бажані заощадження</p>
                  <p className="mt-1 font-bold">₴{(userProfile.monthlySavingsTarget || 0).toLocaleString('uk')}</p>
                </div>
              </div>
            </section>

            <section>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">Фінансові показники</h3>
                  <HelpTip
                    title="Резерви та цільові суми"
                    description="Розподіляйте кошти між резервами, скарбничкою та фінансовою подушкою. Натисніть на показник, щоб поповнити його, переказати кошти або змінити бажану суму."
                  />
                </div>
                <span className="text-[11px] font-bold text-gray-400">
                  ₴{totalReserves.toLocaleString('uk')} / ₴{totalTargetReserves.toLocaleString('uk')}
                </span>
              </div>

              <div className="space-y-2.5">
                <FundGroup
                  title="Резерви"
                  icon={<Landmark size={19} />}
                  goals={groups.reserve}
                  open={expanded === 'reserve'}
                  onToggle={() => setExpanded(expanded === 'reserve' ? null : 'reserve')}
                  onFund={setFundGoal}
                  onEdit={openEditSavingsGoal}
                  onTransfer={(goal) => openTransferModal('balance', String(goal.id))}
                />
                <FundGroup
                  title="Скарбничка"
                  icon={<PiggyBank size={19} />}
                  goals={groups.piggybank}
                  open={expanded === 'piggybank'}
                  onToggle={() => setExpanded(expanded === 'piggybank' ? null : 'piggybank')}
                  onFund={setFundGoal}
                  onEdit={openEditSavingsGoal}
                  onTransfer={(goal) => openTransferModal('balance', String(goal.id))}
                />
                <FundGroup
                  title="Фінансова подушка"
                  icon={<ShieldCheck size={19} />}
                  goals={groups.cushion}
                  open={expanded === 'cushion'}
                  onToggle={() => setExpanded(expanded === 'cushion' ? null : 'cushion')}
                  onFund={setFundGoal}
                  onEdit={openEditSavingsGoal}
                  onTransfer={(goal) => openTransferModal('balance', String(goal.id))}
                />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  onClick={openCreateSavingsGoal}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-blue-300 py-3 text-xs font-bold text-blue-600 hover:bg-blue-50/50 dark:border-blue-800 dark:text-blue-400"
                >
                  <Plus size={15} /> Новий показник
                </button>
                <button
                  onClick={() => openTransferModal()}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-emerald-300 py-3 text-xs font-bold text-emerald-600 hover:bg-emerald-50/50 dark:border-emerald-800 dark:text-emerald-400"
                >
                  <ArrowLeftRight size={15} /> Перенаправити кошти
                </button>
              </div>
            </section>
          </div>

          {/* Right column: Expense Categories, Income Categories, Operations */}
          <div className="space-y-6 lg:col-span-6">
            {/* Expense Categories */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">Категорії витрат</h3>
                  <HelpTip
                    title="Категорії витрат"
                    description="Додавайте власні категорії, задавайте місячний ліміт та редагуйте або видаляйте їх у будь-який момент."
                  />
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={async () => {
                      setAiFinOpen(true);
                      setAiFinLoading(true);
                      setAiFinError('');
                      setAiFinResult(null);
                      try {
                        const cats = budgetCategories.map(c => ({
                          id: c.id,
                          name: c.name,
                          type: (c.type || 'expense') as 'income' | 'expense',
                          limit: c.limit,
                          spent: spentFor(c.name, c.type || 'expense'),
                        }));
                        const res = await generateFinanceOptimization({
                          income,
                          expenses,
                          monthlyIncomeTarget: userProfile.monthlyIncome,
                          monthlyExpenseLimit: userProfile.monthlyExpenseLimit,
                          categories: cats,
                          savingsGoals,
                        });
                        setAiFinResult(res);
                      } catch (err) {
                        setAiFinError(err instanceof Error ? err.message : 'Помилка ШІ-аналізу фінансів');
                      } finally {
                        setAiFinLoading(false);
                      }
                    }}
                    className="flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/40 dark:bg-indigo-900/20 dark:text-indigo-300"
                  >
                    <Sparkles size={12} /> ШІ-поради
                  </button>
                  <button onClick={() => openCategoryCreate('expense')} className="text-xs font-bold text-blue-600 hover:underline">
                    + Додати
                  </button>
                </div>
              </div>
              {categoriesForType('expense').length === 0 ? (
                <button
                  onClick={() => openCategoryCreate('expense')}
                  className="w-full rounded-[22px] border border-dashed border-gray-300 bg-white p-6 text-center dark:border-gray-700 dark:bg-gray-800"
                >
                  <p className="text-2xl">🧾</p>
                  <p className="mt-2 text-sm font-bold text-gray-900 dark:text-white">Додайте категорію витрат</p>
                  <p className="mt-1 text-xs text-gray-400">Оберіть емодзі та встановіть місячний ліміт.</p>
                </button>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {categoriesForType('expense').map(category => {
                    const spent = spentFor(category.name, 'expense');
                    const percent = category.limit ? Math.min(100, (spent / category.limit) * 100) : 0;
                    return (
                      <article key={category.id} className="rounded-[18px] border border-gray-100 bg-white p-3.5 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
                        <div className="mb-2 flex items-center gap-2.5">
                          <span className="text-xl">{category.emoji}</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{category.name}</p>
                            <p className="text-[10px] text-gray-400">
                              ₴{spent.toLocaleString('uk')} {category.limit > 0 ? `з ₴${category.limit.toLocaleString('uk')}` : ''}
                            </p>
                          </div>
                          <button
                            onClick={() => openCategoryEdit(category)}
                            aria-label={`Редагувати ${category.name}`}
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-blue-600 dark:hover:bg-gray-700"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => removeBudgetCategory(category.id)}
                            aria-label={`Видалити ${category.name}`}
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-900/20"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        {category.limit > 0 && (
                          <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                            <div className={`h-full rounded-full ${spent > category.limit ? 'bg-rose-500' : 'bg-blue-500'}`} style={{ width: `${percent}%` }} />
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Income Categories */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">Категорії доходів</h3>
                  <HelpTip
                    title="Категорії доходів"
                    description="Налаштуйте джерела доходів (зарплата, фриланс, дивіденди тощо) та задайте очікуваний місячний план."
                  />
                </div>
                <button onClick={() => openCategoryCreate('income')} className="text-xs font-bold text-emerald-600 hover:underline">
                  + Додати
                </button>
              </div>
              {categoriesForType('income').length === 0 ? (
                <button
                  onClick={() => openCategoryCreate('income')}
                  className="w-full rounded-[22px] border border-dashed border-gray-300 bg-white p-5 text-center dark:border-gray-700 dark:bg-gray-800"
                >
                  <p className="text-sm font-bold text-gray-700 dark:text-gray-200">Немає категорій доходів</p>
                  <p className="mt-1 text-xs text-gray-400">Натисніть, щоб додати джерело доходу</p>
                </button>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {categoriesForType('income').map(category => {
                    const received = spentFor(category.name, 'income');
                    const percent = category.limit ? Math.min(100, (received / category.limit) * 100) : 0;
                    return (
                      <article key={category.id} className="rounded-[18px] border border-gray-100 bg-white p-3.5 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
                        <div className="mb-2 flex items-center gap-2.5">
                          <span className="text-xl">{category.emoji}</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{category.name}</p>
                            <p className="text-[10px] text-gray-400">
                              ₴{received.toLocaleString('uk')}
                              {category.limit > 0 ? ` з ₴${category.limit.toLocaleString('uk')}` : ''}
                            </p>
                          </div>
                          <button
                            onClick={() => openCategoryEdit(category)}
                            aria-label={`Змінити ${category.name}`}
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-blue-600 dark:hover:bg-gray-700"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => removeBudgetCategory(category.id)}
                            aria-label={`Видалити ${category.name}`}
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-900/20"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        {category.limit > 0 && (
                          <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${percent}%` }} />
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Operations */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">Останні операції</h3>
                <button onClick={() => setTxOpen(true)} className="text-xs font-bold text-blue-600">
                  + Додати
                </button>
              </div>
              {transactions.length === 0 ? (
                <div className="rounded-[22px] bg-white p-6 text-center text-sm text-gray-400 dark:bg-gray-800">Операцій ще немає</div>
              ) : (
                <div className="space-y-2">
                  {transactions.slice(0, 12).map(item => (
                    <div key={item.id} className="flex items-center gap-3 rounded-[18px] border border-gray-100 bg-white p-3.5 dark:border-gray-700/50 dark:bg-gray-800">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-50 text-xl dark:bg-gray-700">
                        {budgetCategories.find(category => category.name === item.category)?.emoji || (item.type === 'income' ? '💰' : '📦')}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{item.title}</p>
                        <p className="text-[10px] text-gray-400">
                          {item.category} · {item.date}
                        </p>
                      </div>
                      <span className={`text-sm font-bold ${item.type === 'income' ? 'text-emerald-600' : 'text-gray-900 dark:text-white'}`}>
                        {item.type === 'income' ? '+' : '-'}₴{item.amount.toLocaleString('uk')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>

        <Watermark />
      </div>

      {/* New Transaction Modal */}
      <Modal isOpen={txOpen} onClose={() => setTxOpen(false)} title="Нова операція">
        <div className="space-y-4">
          <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
            {([['expense', 'Витрата'], ['income', 'Дохід']] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setNewTx(current => ({ ...current, type: key, category: '' }))}
                className={`flex-1 rounded-lg py-2 text-sm font-bold ${newTx.type === key ? 'bg-white shadow-sm dark:bg-gray-600' : 'text-gray-500'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            value={newTx.title}
            onChange={event => setNewTx(current => ({ ...current, title: event.target.value }))}
            placeholder="Назва операції"
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          />
          <input
            type="number"
            min="1"
            value={newTx.amount}
            onChange={event => setNewTx(current => ({ ...current, amount: event.target.value }))}
            placeholder="Сума, ₴"
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          />
          <select
            value={newTx.category}
            onChange={event => setNewTx(current => ({ ...current, category: event.target.value }))}
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          >
            <option value="">{newTx.type === 'income' ? 'Інший дохід' : 'Без категорії'}</option>
            {categoriesForType(newTx.type).map(category => (
              <option key={category.id} value={category.name}>
                {category.emoji} {category.name}
              </option>
            ))}
          </select>
          <button onClick={saveTransaction} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">
            Зберегти операцію
          </button>
        </div>
      </Modal>

      {/* Create / Edit SavingsGoal Modal */}
      <Modal
        isOpen={goalOpen}
        onClose={() => {
          setGoalOpen(false);
          setEditingSavingsGoal(null);
        }}
        title={editingSavingsGoal ? 'Редагувати фін. показник' : 'Новий фінансовий показник'}
      >
        <div className="space-y-4">
          <input
            value={newGoal.title}
            onChange={event => setNewGoal(current => ({ ...current, title: event.target.value }))}
            placeholder="Назва (напр. Резервний фонд)"
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-[11px] font-bold uppercase text-gray-500">
              Бажана сума, ₴
              <input
                type="number"
                value={newGoal.target}
                onChange={event => setNewGoal(current => ({ ...current, target: event.target.value }))}
                placeholder="100000"
                className="mt-1 w-full rounded-xl bg-gray-50 p-3 text-sm font-normal text-gray-900 dark:bg-gray-800 dark:text-white"
              />
            </label>
            <label className="block text-[11px] font-bold uppercase text-gray-500">
              Поточна сума, ₴
              <input
                type="number"
                value={newGoal.current}
                onChange={event => setNewGoal(current => ({ ...current, current: event.target.value }))}
                placeholder="0"
                className="mt-1 w-full rounded-xl bg-gray-50 p-3 text-sm font-normal text-gray-900 dark:bg-gray-800 dark:text-white"
              />
            </label>
          </div>
          <select
            value={newGoal.kind}
            onChange={event => setNewGoal(current => ({ ...current, kind: event.target.value as SavingsGoal['kind'] }))}
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          >
            <option value="piggybank">Скарбничка</option>
            <option value="reserve">Резерв</option>
            <option value="cushion">Фінансова подушка</option>
          </select>
          <select
            value={newGoal.strategicLink}
            onChange={event => setNewGoal(current => ({ ...current, strategicLink: event.target.value }))}
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          >
            <option value="">Без стратегічної цілі</option>
            {strategicGoals.map(goal => [
              <option key={goal.id} value={goal.id}>
                Ціль: {goal.title}
              </option>,
              ...goal.steps.map(step => (
                <option key={step.id} value={`${goal.id}:${step.id}`}>
                  ↳ Крок: {step.title}
                </option>
              )),
            ])}
          </select>
          <EmojiPicker value={newGoal.icon} onChange={icon => setNewGoal(current => ({ ...current, icon }))} />
          <button onClick={saveGoal} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">
            {editingSavingsGoal ? 'Зберегти зміни' : 'Створити показник'}
          </button>
          {editingSavingsGoal && (
            <button
              onClick={() => {
                removeSavingsGoal(editingSavingsGoal.id);
                setEditingSavingsGoal(null);
                setGoalOpen(false);
              }}
              className="flex w-full items-center justify-center gap-1.5 py-1 text-xs font-bold text-rose-500"
            >
              <Trash2 size={14} /> Видалити показник
            </button>
          )}
        </div>
      </Modal>

      {/* Create / Edit Category Modal */}
      <Modal
        isOpen={categoryOpen}
        onClose={() => {
          setCategoryOpen(false);
          setEditingCategory(null);
        }}
        title={editingCategory ? 'Змінити категорію' : 'Нова бюджетна категорія'}
      >
        <div className="space-y-4">
          <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
            {([['expense', 'Витрати'], ['income', 'Доходи']] as const).map(([type, label]) => (
              <button
                key={type}
                onClick={() => setNewCategory(current => ({ ...current, type }))}
                className={`flex-1 rounded-lg py-2 text-sm font-bold ${newCategory.type === type ? 'bg-white shadow-sm dark:bg-gray-600' : 'text-gray-500'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            value={newCategory.name}
            onChange={event => setNewCategory(current => ({ ...current, name: event.target.value }))}
            placeholder="Назва категорії"
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          />
          <EmojiPicker value={newCategory.emoji} onChange={emoji => setNewCategory(current => ({ ...current, emoji }))} />
          <input
            type="number"
            value={newCategory.limit}
            onChange={event => setNewCategory(current => ({ ...current, limit: event.target.value }))}
            placeholder={newCategory.type === 'expense' ? 'Місячний ліміт, ₴' : 'План доходу, ₴ (необов’язково)'}
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          />
          <button onClick={saveCategory} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">
            {editingCategory ? 'Зберегти зміни' : 'Додати категорію'}
          </button>
          {editingCategory && (
            <button
              onClick={() => {
                removeBudgetCategory(editingCategory.id);
                setEditingCategory(null);
                setCategoryOpen(false);
              }}
              className="flex w-full items-center justify-center gap-2 py-1 text-xs font-bold text-rose-500"
            >
              <Trash2 size={14} /> Видалити категорію
            </button>
          )}
        </div>
      </Modal>

      {/* Edit Monthly Targets Modal */}
      <Modal isOpen={metricsOpen} onClose={() => setMetricsOpen(false)} title="Бажані місячні показники">
        <div className="space-y-4">
          <p className="rounded-xl bg-blue-50 p-3 text-xs text-blue-700 dark:bg-blue-900/20 dark:text-blue-300">
            Встановіть бажані фінансові орієнтири, щоб система відстежувала план доходу, ліміт витрат та суму заощаджень.
          </p>
          {([
            ['income', 'Бажаний дохід на місяць, ₴'],
            ['expenseLimit', 'Ліміт витрат на місяць, ₴'],
            ['savingsTarget', 'Бажана сума заощаджень, ₴'],
          ] as const).map(([key, label]) => (
            <label key={key} className="block text-xs font-bold uppercase tracking-wider text-gray-500">
              {label}
              <input
                type="number"
                value={metrics[key]}
                onChange={event => setMetrics(current => ({ ...current, [key]: event.target.value }))}
                className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 text-base font-normal text-gray-900 dark:bg-gray-800 dark:text-white"
              />
            </label>
          ))}
          <button onClick={saveMetrics} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">
            Зберегти показники
          </button>
        </div>
      </Modal>

      {/* Quick Add / Subtract Funds Modal */}
      <Modal isOpen={!!fundGoal} onClose={() => setFundGoal(null)} title="Зміна суми показника">
        <div className="space-y-4">
          <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
            <p className="text-sm font-bold text-gray-900 dark:text-white">
              {fundGoal?.icon} {fundGoal?.title}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Зараз: ₴{(fundGoal?.current || 0).toLocaleString('uk')} · Бажана сума: ₴{(fundGoal?.target || 0).toLocaleString('uk')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[500, 1000, 2500, 5000].map(preset => (
              <button
                key={preset}
                type="button"
                onClick={() => setFundAmount(String(preset))}
                className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-600 dark:bg-blue-900/25 dark:text-blue-300"
              >
                +₴{preset.toLocaleString('uk')}
              </button>
            ))}
          </div>
          <input
            type="number"
            min="1"
            value={fundAmount}
            onChange={event => setFundAmount(event.target.value)}
            placeholder="Введіть суму, ₴"
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => addFunds(-1)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-50 py-3 text-sm font-bold text-rose-600 hover:bg-rose-100 dark:bg-rose-900/25 dark:text-rose-300"
            >
              <Minus size={15} /> Зняти
            </button>
            <button
              onClick={() => addFunds(1)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700"
            >
              <Plus size={15} /> Поповнити
            </button>
          </div>
        </div>
      </Modal>

      {/* Transfer / Redirect Funds Modal */}
      <Modal isOpen={transferOpen} onClose={() => setTransferOpen(false)} title="Перенаправити кошти">
        <div className="space-y-4">
          <p className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300">
            Переміщуйте кошти між вільним балансом, резервами, скарбничкою та фінансовою подушкою.
          </p>
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-500">
            Звідки
            <select
              value={transferForm.fromId}
              onChange={e => setTransferForm(f => ({ ...f, fromId: e.target.value }))}
              className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 text-sm font-normal text-gray-900 dark:bg-gray-800 dark:text-white"
            >
              <option value="balance">💳 Вільний баланс (₴{balance.toLocaleString('uk')})</option>
              {savingsGoals.map(g => (
                <option key={g.id} value={g.id}>
                  {g.icon} {g.title} (₴{g.current.toLocaleString('uk')})
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-bold uppercase tracking-wider text-gray-500">
            Куди
            <select
              value={transferForm.toId}
              onChange={e => setTransferForm(f => ({ ...f, toId: e.target.value }))}
              className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 text-sm font-normal text-gray-900 dark:bg-gray-800 dark:text-white"
            >
              <option value="balance">💳 Вільний баланс (₴{balance.toLocaleString('uk')})</option>
              {savingsGoals.map(g => (
                <option key={g.id} value={g.id}>
                  {g.icon} {g.title} (₴{g.current.toLocaleString('uk')} / ₴{g.target.toLocaleString('uk')})
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-bold uppercase tracking-wider text-gray-500">
            Сума переказу, ₴
            <input
              type="number"
              min="1"
              value={transferForm.amount}
              onChange={e => setTransferForm(f => ({ ...f, amount: e.target.value }))}
              placeholder="Напр. 2500"
              className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 text-sm font-normal text-gray-900 dark:bg-gray-800 dark:text-white"
            />
          </label>

          <input
            value={transferForm.note}
            onChange={e => setTransferForm(f => ({ ...f, note: e.target.value }))}
            placeholder="Коментар (необов’язково)"
            className="w-full rounded-xl bg-gray-50 p-3 text-sm text-gray-900 dark:bg-gray-800 dark:text-white"
          />

          <button
            onClick={executeTransfer}
            disabled={!transferForm.amount || Number(transferForm.amount) <= 0 || transferForm.fromId === transferForm.toId}
            className="w-full rounded-xl bg-emerald-600 py-3.5 font-bold text-white disabled:opacity-40"
          >
            Перенаправити кошти
          </button>
        </div>
      </Modal>

      <AIAssistantModal isOpen={receiptOpen} onClose={() => setReceiptOpen(false)} initialTab="receipt" />

      <Modal isOpen={aiFinOpen} onClose={() => setAiFinOpen(false)} title="ШІ-оптимізація бюджету">
        {aiFinLoading ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Loader2 size={28} className="animate-spin text-indigo-600" />
            <p className="mt-3 text-sm font-semibold text-gray-600 dark:text-gray-300">ШІ аналізує категорії та витрати...</p>
          </div>
        ) : aiFinError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs leading-relaxed text-rose-600 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-400">
            {aiFinError}
          </div>
        ) : aiFinResult ? (
          <div className="space-y-4">
            <p className="rounded-2xl bg-indigo-50 p-3 text-xs leading-relaxed text-indigo-900 dark:bg-indigo-900/20 dark:text-indigo-200">
              {aiFinResult.summary}
            </p>

            {aiFinResult.tips.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Рекомендації</p>
                {aiFinResult.tips.map((tip, i) => (
                  <p key={i} className="rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                    • {tip}
                  </p>
                ))}
              </div>
            )}

            {aiFinResult.limitSuggestions.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Запропоновані ліміти категорій</p>
                {aiFinResult.limitSuggestions.map((s, i) => {
                  const cat = budgetCategories.find(c => c.id === s.categoryId);
                  return (
                    <div key={i} className="rounded-xl border border-gray-100 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-gray-900 dark:text-white">{s.categoryName}</p>
                          <p className="text-[11px] text-gray-400">
                            Було: ₴{s.currentLimit.toLocaleString('uk')} → Стане: <b className="text-emerald-600">₴{s.recommendedLimit.toLocaleString('uk')}</b>
                          </p>
                        </div>
                        {cat && (
                          <button
                            type="button"
                            onClick={() => {
                              updateBudgetCategory({ ...cat, limit: Math.max(0, Math.round(s.recommendedLimit)) });
                              toast.success(`Ліміт «${cat.name}» оновлено`);
                            }}
                            className="flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <Check size={12} /> Застосувати
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 text-[11px] text-gray-500 dark:text-gray-400">{s.reason}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function Metric({ label, value, icon, color }: { label: string; value: string; icon: React.ReactNode; color: string }) {
  return (
    <div>
      <p className="mb-1 text-[9px] uppercase tracking-wider text-gray-400">{label}</p>
      <p className={`flex items-center gap-1 text-sm font-bold ${color}`}>
        {icon}
        {value}
      </p>
    </div>
  );
}

function FundGroup({
  title,
  icon,
  goals,
  open,
  onToggle,
  onFund,
  onEdit,
  onTransfer,
}: {
  title: string;
  icon: React.ReactNode;
  goals: SavingsGoal[];
  open: boolean;
  onToggle: () => void;
  onFund: (goal: SavingsGoal) => void;
  onEdit: (goal: SavingsGoal) => void;
  onTransfer: (goal: SavingsGoal) => void;
}) {
  const total = goals.reduce((sum, goal) => sum + goal.current, 0);
  const target = goals.reduce((sum, goal) => sum + goal.target, 0);

  return (
    <article className="overflow-hidden rounded-[20px] border border-gray-100 bg-white shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
      <button onClick={onToggle} className="flex w-full items-center gap-3 p-4 text-left">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/20">{icon}</div>
        <div className="flex-1">
          <p className="text-sm font-bold text-gray-900 dark:text-white">{title}</p>
          <p className="text-xs text-gray-400">
            ₴{total.toLocaleString('uk')} з ₴{target.toLocaleString('uk')}
          </p>
        </div>
        <ChevronDown size={17} className={`text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="space-y-2 border-t border-gray-100 p-3 dark:border-gray-700">
          {goals.length === 0 ? (
            <p className="py-3 text-center text-xs text-gray-400">Показників ще немає</p>
          ) : (
            goals.map(goal => {
              const pct = goal.target > 0 ? Math.min(100, Math.round((goal.current / goal.target) * 100)) : 0;
              return (
                <div key={goal.id} className="rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl">{goal.icon}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{goal.title}</p>
                      <p className="text-[10px] text-gray-500">
                        ₴{goal.current.toLocaleString('uk')} / ₴{goal.target.toLocaleString('uk')} ({pct}%)
                      </p>
                    </div>
                    <button
                      onClick={() => onFund(goal)}
                      title="Змінити суму"
                      className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-900/25 dark:text-emerald-300"
                    >
                      <Wallet size={14} />
                    </button>
                    <button
                      onClick={() => onTransfer(goal)}
                      title="Перенаправити кошти"
                      className="rounded-lg bg-blue-50 p-1.5 text-blue-600 hover:bg-blue-100 dark:bg-blue-900/25 dark:text-blue-300"
                    >
                      <ArrowLeftRight size={14} />
                    </button>
                    <button
                      onClick={() => onEdit(goal)}
                      title="Редагувати ціль"
                      className="rounded-lg bg-white p-1.5 text-gray-500 hover:text-gray-800 dark:bg-gray-700 dark:text-gray-300"
                    >
                      <Pencil size={14} />
                    </button>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                    <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </article>
  );
}
