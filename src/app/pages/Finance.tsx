import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, ChevronDown, Landmark, Pencil, PiggyBank, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { Modal } from '../components/Modal';
import { EmojiPicker } from '../components/EmojiPicker';
import { Watermark } from '../components/Watermark';
import { useAppContext, type BudgetCategory, type SavingsGoal } from '../context/AppContext';
import { toDateStr } from '../utils/date';

const COLORS = ['bg-blue-500', 'bg-emerald-500', 'bg-violet-500', 'bg-amber-500', 'bg-rose-500'];

export function Finance() {
  const {
    transactions, addTransaction, savingsGoals, addSavingsGoal, updateSavingsGoal,
    strategicGoals, budgetCategories, addBudgetCategory, updateBudgetCategory, removeBudgetCategory,
    userProfile, updateUserProfile,
  } = useAppContext();
  const [txOpen, setTxOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [metricsOpen, setMetricsOpen] = useState(false);
  const [expanded, setExpanded] = useState<'reserve' | 'piggybank' | 'cushion' | null>(null);
  const [editingCategory, setEditingCategory] = useState<BudgetCategory | null>(null);
  const [fundGoal, setFundGoal] = useState<SavingsGoal | null>(null);
  const [fundAmount, setFundAmount] = useState('');
  const [newTx, setNewTx] = useState({ title: '', amount: '', type: 'expense' as 'income' | 'expense', category: '' });
  const [newCategory, setNewCategory] = useState({ name: '', emoji: '📦', limit: '', type: 'expense' as 'income' | 'expense' });
  const [metrics, setMetrics] = useState({
    income: String(userProfile.monthlyIncome || ''),
    expenseLimit: String(userProfile.monthlyExpenseLimit || ''),
    savingsTarget: String(userProfile.monthlySavingsTarget || ''),
  });
  const [newGoal, setNewGoal] = useState({
    title: '', target: '', current: '0', icon: '🐷', kind: 'piggybank' as SavingsGoal['kind'], strategicLink: '',
  });

  const income = transactions.filter(item => item.type === 'income').reduce((sum, item) => sum + item.amount, 0);
  const expenses = transactions.filter(item => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0);
  const balance = income - expenses;
  const savingsRate = income ? Math.round(balance / income * 100) : 0;

  const groups = useMemo(() => ({
    reserve: savingsGoals.filter(goal => goal.kind === 'reserve'),
    piggybank: savingsGoals.filter(goal => !goal.kind || goal.kind === 'piggybank'),
    cushion: savingsGoals.filter(goal => goal.kind === 'cushion'),
  }), [savingsGoals]);

  const spentFor = (name: string, type: 'income' | 'expense' = 'expense') => transactions
    .filter(item => item.type === type && item.category === name)
    .reduce((sum, item) => sum + item.amount, 0);

  const saveTransaction = () => {
    if (!newTx.title.trim() || !newTx.amount) return;
    addTransaction({
      title: newTx.title.trim(),
      amount: Number(newTx.amount),
      type: newTx.type,
      category: newTx.category || (newTx.type === 'income' ? 'Інший дохід' : 'Без категорії'),
      date: toDateStr(),
    });
    setNewTx({ title: '', amount: '', type: 'expense', category: '' });
    setTxOpen(false);
  };

  const saveGoal = () => {
    if (!newGoal.title.trim() || !newGoal.target) return;
    addSavingsGoal({
      title: newGoal.title.trim(),
      target: Number(newGoal.target),
      current: Number(newGoal.current) || 0,
      icon: newGoal.icon || '🐷',
      color: COLORS[savingsGoals.length % COLORS.length],
      kind: newGoal.kind,
      strategicGoalId: newGoal.strategicLink ? Number(newGoal.strategicLink.split(':')[0]) : undefined,
      strategicStepId: newGoal.strategicLink.includes(':') ? Number(newGoal.strategicLink.split(':')[1]) : undefined,
    });
    setNewGoal({ title: '', target: '', current: '0', icon: '🐷', kind: 'piggybank', strategicLink: '' });
    setGoalOpen(false);
  };

  const saveCategory = () => {
    if (!newCategory.name.trim()) return;
    const data = { name: newCategory.name.trim(), emoji: newCategory.emoji, limit: Number(newCategory.limit) || 0, type: newCategory.type };
    if (editingCategory) updateBudgetCategory({ ...data, id: editingCategory.id });
    else addBudgetCategory(data);
    setEditingCategory(null);
    setNewCategory({ name: '', emoji: '📦', limit: '', type: 'expense' });
    setCategoryOpen(false);
  };

  const openCategoryEdit = (category: BudgetCategory) => {
    setEditingCategory(category);
    setNewCategory({ name: category.name, emoji: category.emoji, limit: String(category.limit), type: category.type || 'expense' });
    setCategoryOpen(true);
  };

  const addFunds = () => {
    if (!fundGoal || !fundAmount) return;
    updateSavingsGoal({ ...fundGoal, current: Math.max(0, fundGoal.current + Number(fundAmount)) });
    setFundGoal(null);
    setFundAmount('');
  };

  const categoriesForType = (type: 'income' | 'expense') =>
    budgetCategories.filter(category => (category.type || 'expense') === type);

  const saveMetrics = () => {
    updateUserProfile({
      monthlyIncome: Number(metrics.income) || 0,
      monthlyExpenseLimit: Number(metrics.expenseLimit) || 0,
      monthlySavingsTarget: Number(metrics.savingsTarget) || 0,
    });
    setMetricsOpen(false);
  };

  return (
    <div className="min-h-full bg-[#f8fafc] pb-28 dark:bg-[#121212]">
      <div className="p-5 pb-0">
        <header className="mb-4 mt-2 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Фінанси</h1>
            <p className="text-sm text-gray-500">Бюджет, резерви та цілі</p>
          </div>
          <button onClick={() => setCategoryOpen(true)} className="flex h-10 items-center gap-2 rounded-xl bg-white px-3 text-xs font-bold text-blue-600 shadow-sm dark:bg-gray-800">
            <Plus size={15} /> Категорія
          </button>
        </header>

        <section className="relative mb-5 overflow-hidden rounded-[28px] bg-gray-900 p-5 text-white shadow-xl dark:bg-gray-800">
          <button onClick={() => setMetricsOpen(true)} className="absolute right-4 top-4 rounded-xl bg-white/10 p-2 text-white/80 hover:bg-white/20" aria-label="Редагувати фінансові показники"><Pencil size={15} /></button>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">Доступний баланс</p>
          <h2 className="mb-5 text-4xl font-bold">₴{balance.toLocaleString('uk')}</h2>
          <div className="grid grid-cols-3 gap-2 border-t border-gray-700/50 pt-4">
            <Metric label="Дохід" value={`₴${income.toLocaleString('uk')}`} icon={<ArrowDownRight size={13} />} color="text-emerald-400" />
            <Metric label="Витрати" value={`₴${expenses.toLocaleString('uk')}`} icon={<ArrowUpRight size={13} />} color="text-rose-400" />
            <Metric label="Заощаджено" value={`${savingsRate}%`} icon={<PiggyBank size={13} />} color="text-blue-400" />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-gray-700/50 pt-4 text-[10px]">
            <div><p className="text-gray-400">План доходу</p><p className="mt-1 font-bold">₴{(userProfile.monthlyIncome || 0).toLocaleString('uk')}</p></div>
            <div><p className="text-gray-400">Ліміт витрат</p><p className="mt-1 font-bold">₴{(userProfile.monthlyExpenseLimit || 0).toLocaleString('uk')}</p></div>
            <div><p className="text-gray-400">Заощадження</p><p className="mt-1 font-bold">₴{(userProfile.monthlySavingsTarget || 0).toLocaleString('uk')}</p></div>
          </div>
        </section>
      </div>

      <section className="mb-5 px-5">
        <h3 className="mb-3 text-sm font-bold text-gray-900 dark:text-white">Фінансові показники</h3>
        <div className="space-y-2.5">
          <FundGroup title="Резерви" icon={<Landmark size={19} />} goals={groups.reserve} open={expanded === 'reserve'} onToggle={() => setExpanded(expanded === 'reserve' ? null : 'reserve')} onFund={setFundGoal} />
          <FundGroup title="Скарбничка" icon={<PiggyBank size={19} />} goals={groups.piggybank} open={expanded === 'piggybank'} onToggle={() => setExpanded(expanded === 'piggybank' ? null : 'piggybank')} onFund={setFundGoal} />
          <FundGroup title="Фінансова подушка" icon={<ShieldCheck size={19} />} goals={groups.cushion} open={expanded === 'cushion'} onToggle={() => setExpanded(expanded === 'cushion' ? null : 'cushion')} onFund={setFundGoal} />
        </div>
        <button onClick={() => setGoalOpen(true)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-blue-300 py-3 text-xs font-bold text-blue-600 dark:border-blue-800">
          <Plus size={15} /> Додати фінансову ціль
        </button>
      </section>

      <section className="mb-5 px-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">Бюджетні категорії</h3>
          <span className="text-[10px] font-bold text-gray-400">{budgetCategories.length} категорій</span>
        </div>
        {categoriesForType('expense').length === 0 ? (
          <button onClick={() => setCategoryOpen(true)} className="w-full rounded-[22px] border border-dashed border-gray-300 bg-white p-6 text-center dark:border-gray-700 dark:bg-gray-800">
            <p className="text-2xl">🧾</p>
            <p className="mt-2 text-sm font-bold text-gray-900 dark:text-white">Додайте першу категорію</p>
            <p className="mt-1 text-xs text-gray-400">Оберіть емодзі та встановіть місячну суму.</p>
          </button>
        ) : (
          <div className="space-y-2.5">
            {categoriesForType('expense').map(category => {
              const spent = spentFor(category.name);
              const percent = category.limit ? Math.min(100, spent / category.limit * 100) : 0;
              return (
                <article key={category.id} className="rounded-[18px] border border-gray-100 bg-white p-3.5 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
                  <div className="mb-2 flex items-center gap-3">
                    <span className="text-xl">{category.emoji}</span>
                    <div className="flex-1">
                      <p className="text-sm font-bold text-gray-900 dark:text-white">{category.name}</p>
                      <p className="text-[10px] text-gray-400">₴{spent.toLocaleString('uk')} з ₴{category.limit.toLocaleString('uk')}</p>
                    </div>
                    <button onClick={() => openCategoryEdit(category)} className="rounded-lg p-2 text-gray-400"><Pencil size={15} /></button>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                    <div className={`h-full rounded-full ${spent > category.limit ? 'bg-rose-500' : 'bg-blue-500'}`} style={{ width: `${percent}%` }} />
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {categoriesForType('income').length > 0 && (
        <section className="mb-5 px-5">
          <h3 className="mb-3 text-sm font-bold text-gray-900 dark:text-white">Категорії доходів</h3>
          <div className="space-y-2.5">
            {categoriesForType('income').map(category => {
              const received = spentFor(category.name, 'income');
              const percent = category.limit ? Math.min(100, received / category.limit * 100) : 0;
              return (
                <article key={category.id} className="rounded-[18px] border border-gray-100 bg-white p-3.5 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
                  <div className="mb-2 flex items-center gap-3">
                    <span className="text-xl">{category.emoji}</span>
                    <div className="flex-1">
                      <p className="text-sm font-bold text-gray-900 dark:text-white">{category.name}</p>
                      <p className="text-[10px] text-gray-400">₴{received.toLocaleString('uk')}{category.limit ? ` з ₴${category.limit.toLocaleString('uk')}` : ''}</p>
                    </div>
                    <button onClick={() => openCategoryEdit(category)} aria-label="Змінити категорію" className="rounded-lg p-2 text-gray-400"><Pencil size={15} /></button>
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
        </section>
      )}

      <section className="px-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">Операції</h3>
          <button onClick={() => setTxOpen(true)} className="text-xs font-bold text-blue-600">+ Додати</button>
        </div>
        {transactions.length === 0 ? (
          <div className="rounded-[22px] bg-white p-6 text-center text-sm text-gray-400 dark:bg-gray-800">Операцій ще немає</div>
        ) : transactions.slice(0, 12).map(item => (
          <div key={item.id} className="mb-2 flex items-center gap-3 rounded-[18px] border border-gray-100 bg-white p-3.5 dark:border-gray-700/50 dark:bg-gray-800">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-50 text-xl dark:bg-gray-700">
              {budgetCategories.find(category => category.name === item.category)?.emoji || (item.type === 'income' ? '💰' : '📦')}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{item.title}</p>
              <p className="text-[10px] text-gray-400">{item.category} · {item.date}</p>
            </div>
            <span className={`text-sm font-bold ${item.type === 'income' ? 'text-emerald-600' : 'text-gray-900 dark:text-white'}`}>
              {item.type === 'income' ? '+' : '-'}₴{item.amount.toLocaleString('uk')}
            </span>
          </div>
        ))}
      </section>

      <Modal isOpen={txOpen} onClose={() => setTxOpen(false)} title="Нова операція">
        <div className="space-y-4">
          <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
            {([['expense', 'Витрата'], ['income', 'Дохід']] as const).map(([key, label]) => (
              <button key={key} onClick={() => setNewTx(current => ({ ...current, type: key }))} className={`flex-1 rounded-lg py-2 text-sm font-bold ${newTx.type === key ? 'bg-white shadow-sm dark:bg-gray-600' : 'text-gray-500'}`}>{label}</button>
            ))}
          </div>
          <input value={newTx.title} onChange={event => setNewTx(current => ({ ...current, title: event.target.value }))} placeholder="Назва" className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
          <input type="number" value={newTx.amount} onChange={event => setNewTx(current => ({ ...current, amount: event.target.value }))} placeholder="Сума, ₴" className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
          <select value={newTx.category} onChange={event => setNewTx(current => ({ ...current, category: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
            <option value="">{newTx.type === 'income' ? 'Інший дохід' : 'Без категорії'}</option>
            {categoriesForType(newTx.type).map(category => <option key={category.id} value={category.name}>{category.emoji} {category.name}</option>)}
          </select>
          <button onClick={saveTransaction} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">Зберегти операцію</button>
        </div>
      </Modal>

      <Modal isOpen={goalOpen} onClose={() => setGoalOpen(false)} title="Нова фінансова ціль">
        <div className="space-y-4">
          <input value={newGoal.title} onChange={event => setNewGoal(current => ({ ...current, title: event.target.value }))} placeholder="Назва" className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" value={newGoal.target} onChange={event => setNewGoal(current => ({ ...current, target: event.target.value }))} placeholder="Цільова сума" className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
            <input type="number" value={newGoal.current} onChange={event => setNewGoal(current => ({ ...current, current: event.target.value }))} placeholder="Уже є" className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
          </div>
          <select value={newGoal.kind} onChange={event => setNewGoal(current => ({ ...current, kind: event.target.value as SavingsGoal['kind'] }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
            <option value="piggybank">Скарбничка</option><option value="reserve">Резерв</option><option value="cushion">Фінансова подушка</option>
          </select>
          <select value={newGoal.strategicLink} onChange={event => setNewGoal(current => ({ ...current, strategicLink: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
            <option value="">Без стратегічної цілі</option>
            {strategicGoals.map(goal => [
              <option key={goal.id} value={goal.id}>Ціль: {goal.title}</option>,
              ...goal.steps.map(step => <option key={step.id} value={`${goal.id}:${step.id}`}>↳ Крок: {step.title}</option>),
            ])}
          </select>
          <EmojiPicker value={newGoal.icon} onChange={icon => setNewGoal(current => ({ ...current, icon }))} />
          <button onClick={saveGoal} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">Створити ціль</button>
        </div>
      </Modal>

      <Modal isOpen={categoryOpen} onClose={() => { setCategoryOpen(false); setEditingCategory(null); }} title={editingCategory ? 'Змінити бюджет' : 'Нова бюджетна категорія'}>
        <div className="space-y-4">
          <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
            {([['expense', 'Витрати'], ['income', 'Доходи']] as const).map(([type, label]) => (
              <button key={type} onClick={() => setNewCategory(current => ({ ...current, type }))} className={`flex-1 rounded-lg py-2 text-sm font-bold ${newCategory.type === type ? 'bg-white shadow-sm dark:bg-gray-600' : 'text-gray-500'}`}>{label}</button>
            ))}
          </div>
          <input value={newCategory.name} onChange={event => setNewCategory(current => ({ ...current, name: event.target.value }))} placeholder="Назва категорії" className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
          <EmojiPicker value={newCategory.emoji} onChange={emoji => setNewCategory(current => ({ ...current, emoji }))} />
          <input type="number" value={newCategory.limit} onChange={event => setNewCategory(current => ({ ...current, limit: event.target.value }))} placeholder={newCategory.type === 'expense' ? 'Місячний ліміт, ₴' : 'План доходу, ₴'} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
          <button onClick={saveCategory} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">{editingCategory ? 'Зберегти зміни' : 'Додати категорію'}</button>
          {editingCategory && (
            <button onClick={() => { removeBudgetCategory(editingCategory.id); setEditingCategory(null); setCategoryOpen(false); }} className="flex w-full items-center justify-center gap-2 py-1 text-xs font-bold text-rose-500">
              <Trash2 size={14} /> Видалити категорію
            </button>
          )}
        </div>
      </Modal>

      <Modal isOpen={metricsOpen} onClose={() => setMetricsOpen(false)} title="Фінансові показники">
        <div className="space-y-4">
          <p className="rounded-xl bg-blue-50 p-3 text-xs text-blue-700 dark:bg-blue-900/20 dark:text-blue-300">Задайте орієнтири, щоб порівнювати план із фактичними доходами та витратами.</p>
          {([
            ['income', 'План доходу на місяць'],
            ['expenseLimit', 'Ліміт витрат'],
            ['savingsTarget', 'Ціль заощаджень'],
          ] as const).map(([key, label]) => (
            <label key={key} className="block text-xs font-bold uppercase tracking-wider text-gray-500">{label}
              <input type="number" value={metrics[key]} onChange={event => setMetrics(current => ({ ...current, [key]: event.target.value }))} className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 text-base font-normal text-gray-900 dark:bg-gray-800 dark:text-white" />
            </label>
          ))}
          <button onClick={saveMetrics} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">Зберегти показники</button>
        </div>
      </Modal>

      <Modal isOpen={!!fundGoal} onClose={() => setFundGoal(null)} title="Змінити суму">
        <div className="space-y-4">
          <p className="text-sm text-gray-500">{fundGoal?.icon} {fundGoal?.title}. Вкажіть додатне поповнення або від’ємне коригування.</p>
          <input type="number" value={fundAmount} onChange={event => setFundAmount(event.target.value)} placeholder="Сума, ₴" className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
          <button onClick={addFunds} className="w-full rounded-xl bg-emerald-600 py-3.5 font-bold text-white">Оновити суму</button>
        </div>
      </Modal>
      <div className="px-5"><Watermark /></div>
    </div>
  );
}

function Metric({ label, value, icon, color }: { label: string; value: string; icon: React.ReactNode; color: string }) {
  return <div><p className="mb-1 text-[9px] uppercase tracking-wider text-gray-400">{label}</p><p className={`flex items-center gap-1 text-sm font-bold ${color}`}>{icon}{value}</p></div>;
}

function FundGroup({ title, icon, goals, open, onToggle, onFund }: { title: string; icon: React.ReactNode; goals: SavingsGoal[]; open: boolean; onToggle: () => void; onFund: (goal: SavingsGoal) => void }) {
  const total = goals.reduce((sum, goal) => sum + goal.current, 0);
  const target = goals.reduce((sum, goal) => sum + goal.target, 0);
  return (
    <article className="overflow-hidden rounded-[20px] border border-gray-100 bg-white shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
      <button onClick={onToggle} className="flex w-full items-center gap-3 p-4 text-left">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/20">{icon}</div>
        <div className="flex-1"><p className="text-sm font-bold text-gray-900 dark:text-white">{title}</p><p className="text-xs text-gray-400">₴{total.toLocaleString('uk')} з ₴{target.toLocaleString('uk')}</p></div>
        <ChevronDown size={17} className={`text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="space-y-2 border-t border-gray-100 p-3 dark:border-gray-700">
        {goals.length === 0 ? <p className="py-3 text-center text-xs text-gray-400">Показників ще немає</p> : goals.map(goal => (
          <button key={goal.id} onClick={() => onFund(goal)} className="flex w-full items-center gap-3 rounded-xl bg-gray-50 p-3 text-left dark:bg-gray-700/30">
            <span className="text-xl">{goal.icon}</span><div className="flex-1"><p className="text-sm font-bold">{goal.title}</p><p className="text-[10px] text-gray-400">₴{goal.current.toLocaleString('uk')} / ₴{goal.target.toLocaleString('uk')}</p></div><Pencil size={14} className="text-gray-400" />
          </button>
        ))}
      </div>}
    </article>
  );
}
