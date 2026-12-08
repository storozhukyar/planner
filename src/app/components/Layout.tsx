import { Outlet, NavLink, useNavigate, Navigate } from 'react-router';
import { LayoutDashboard, CalendarDays, Crosshair, Wallet, LineChart, Bell, Plus, ArrowLeft, CheckSquare, Repeat2, ReceiptText, Target, Info } from 'lucide-react';
import { useState } from 'react';
import { Modal } from './Modal';
import { useAppContext } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { EmojiPicker } from './EmojiPicker';
import { toDateStr } from '../utils/date';

type CreateAction = 'task' | 'habit' | 'transaction' | 'goal' | null;

export function Layout() {
  const {
    unreadCount, userProfile, addTask, addHabit, addTransaction,
    addStrategicGoal, budgetCategories,
  } = useAppContext();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [createOpen, setCreateOpen] = useState(false);
  const [createAction, setCreateAction] = useState<CreateAction>(null);
  const [task, setTask] = useState({ title: '', priority: 'Medium' as 'High' | 'Medium' | 'Low', deadline: toDateStr(), desc: '' });
  const [habit, setHabit] = useState({ name: '', icon: '⭐' });
  const [transaction, setTransaction] = useState({ title: '', amount: '', type: 'expense' as 'income' | 'expense', category: '' });
  const [goal, setGoal] = useState({ title: '', deadline: '' });

  const closeCreate = () => {
    setCreateOpen(false);
    setCreateAction(null);
  };

  const saveQuickAction = () => {
    const today = toDateStr();

    if (createAction === 'task' && task.title.trim()) {
      addTask({ title: task.title.trim(), priority: task.priority, completed: false, progress: 0, desc: task.desc.trim(), date: task.deadline || today, deadline: task.deadline || today });
      setTask({ title: '', priority: 'Medium', deadline: today, desc: '' });
    } else if (createAction === 'habit' && habit.name.trim()) {
      addHabit(habit.name.trim(), habit.icon || '⭐');
      setHabit({ name: '', icon: '⭐' });
    } else if (createAction === 'transaction' && transaction.title.trim() && Number(transaction.amount) > 0) {
      addTransaction({
        title: transaction.title.trim(),
        amount: Number(transaction.amount),
        type: transaction.type,
        category: transaction.category || (transaction.type === 'income' ? 'Інший дохід' : 'Без категорії'),
        date: today,
      });
      setTransaction({ title: '', amount: '', type: 'expense', category: '' });
    } else if (createAction === 'goal' && goal.title.trim()) {
      addStrategicGoal({ title: goal.title.trim(), deadline: goal.deadline, steps: [] });
      setGoal({ title: '', deadline: '' });
    } else {
      return;
    }

    closeCreate();
  };

  if (!userProfile.onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <div className="flex flex-col h-screen bg-[#f8fafc] dark:bg-[#121212] overflow-hidden text-gray-900 dark:text-gray-100">
      <main className="flex-1 overflow-y-auto pb-[80px]">
        <div className="max-w-md mx-auto min-h-full bg-[#f8fafc] dark:bg-[#121212]">
          <Outlet />
        </div>
      </main>

      {/* Tab Bar */}
      <nav className="fixed bottom-0 w-full z-50">
        <div className="absolute inset-x-0 bottom-0 h-[80px] bg-white/90 dark:bg-[#18181b]/90 backdrop-blur-xl border-t border-gray-200/50 dark:border-gray-800 shadow-[0_-8px_30px_rgba(0,0,0,0.04)]" />
        <div className="max-w-md mx-auto relative h-[80px] flex justify-around items-center px-2 pb-safe">
          <NavItem to="/" icon={<LayoutDashboard size={20} strokeWidth={2.5} />} label={t('nav.dashboard')} />
          <NavItem to="/planner" icon={<CalendarDays size={20} strokeWidth={2.5} />} label={t('nav.planner')} />
          <NavItem to="/strategy" icon={<Crosshair size={20} strokeWidth={2.5} />} label={t('nav.strategy')} />
          <NavItem to="/finance" icon={<Wallet size={20} strokeWidth={2.5} />} label={t('nav.finance')} />
          <NavItem to="/analytics" icon={<LineChart size={20} strokeWidth={2.5} />} label={t('nav.analytics')} />
          <NavItem to="/about" icon={<Info size={20} strokeWidth={2.5} />} label="Про NEXOS" />

          {unreadCount > 0 && (
            <button
              onClick={() => navigate('/notifications')}
              className="absolute -top-5 right-3 w-10 h-10 bg-rose-500 text-white rounded-full flex items-center justify-center shadow-lg shadow-rose-500/40 animate-bounce"
            >
              <Bell size={18} />
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-white text-rose-600 rounded-full text-[9px] font-black flex items-center justify-center border-2 border-rose-500">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            </button>
          )}
        </div>
      </nav>
      <button
        onClick={() => { setCreateAction(null); setCreateOpen(true); }}
        aria-label="Додати"
        className="fixed bottom-[92px] left-1/2 z-50 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full bg-blue-600 text-white shadow-xl shadow-blue-600/30"
      >
        <Plus size={26} />
      </button>
      <Modal isOpen={createOpen} onClose={closeCreate} title={createAction ? 'Швидке створення' : 'Що бажаєте додати?'}>
        {!createAction ? (
          <div className="grid grid-cols-2 gap-3">
            {[
              { key: 'task' as const, title: 'Задачу', description: 'Додати до плану', icon: <CheckSquare size={21} />, color: 'bg-blue-50 text-blue-600 dark:bg-blue-900/20' },
              { key: 'habit' as const, title: 'Звичку', description: 'Щоденне відстеження', icon: <Repeat2 size={21} />, color: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20' },
              { key: 'transaction' as const, title: 'Операцію', description: 'Дохід або витрату', icon: <ReceiptText size={21} />, color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20' },
              { key: 'goal' as const, title: 'Ціль', description: 'Новий напрям', icon: <Target size={21} />, color: 'bg-purple-50 text-purple-600 dark:bg-purple-900/20' },
            ].map(item => (
              <button key={item.key} onClick={() => setCreateAction(item.key)} className="rounded-2xl border border-gray-100 p-4 text-left transition-colors hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800">
                <span className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${item.color}`}>{item.icon}</span>
                <p className="text-sm font-bold text-gray-900 dark:text-white">{item.title}</p>
                <p className="mt-1 text-[11px] text-gray-400">{item.description}</p>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            <button onClick={() => setCreateAction(null)} className="flex items-center gap-1 text-xs font-bold text-blue-600">
              <ArrowLeft size={14} /> Назад до списку
            </button>

            {createAction === 'task' && <>
              <input autoFocus value={task.title} onChange={event => setTask(current => ({ ...current, title: event.target.value }))} placeholder="Що потрібно зробити?" className="w-full rounded-xl bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800" />
              <select value={task.priority} onChange={event => setTask(current => ({ ...current, priority: event.target.value as typeof current.priority }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
                <option value="High">🔴 Високий пріоритет</option>
                <option value="Medium">🟡 Середній пріоритет</option>
                <option value="Low">🟢 Низький пріоритет</option>
              </select>
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">Дедлайн</label>
                <input type="date" value={task.deadline} onChange={event => setTask(current => ({ ...current, deadline: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
              </div>
              <textarea value={task.desc} onChange={event => setTask(current => ({ ...current, desc: event.target.value }))} placeholder="Опис і деталі задачі" className="min-h-24 w-full resize-none rounded-xl bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800" />
            </>}

            {createAction === 'habit' && <>
              <input autoFocus value={habit.name} onChange={event => setHabit(current => ({ ...current, name: event.target.value }))} placeholder="Назва звички" className="w-full rounded-xl bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800" />
              <EmojiPicker value={habit.icon} onChange={icon => setHabit(current => ({ ...current, icon }))} />
            </>}

            {createAction === 'transaction' && <>
              <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
                {([['expense', 'Витрата'], ['income', 'Дохід']] as const).map(([key, label]) => (
                  <button key={key} onClick={() => setTransaction(current => ({ ...current, type: key }))} className={`flex-1 rounded-lg py-2 text-sm font-bold ${transaction.type === key ? 'bg-white shadow-sm dark:bg-gray-600' : 'text-gray-500'}`}>{label}</button>
                ))}
              </div>
              <input autoFocus value={transaction.title} onChange={event => setTransaction(current => ({ ...current, title: event.target.value }))} placeholder="Назва операції" className="w-full rounded-xl bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800" />
              <input type="number" min="0" value={transaction.amount} onChange={event => setTransaction(current => ({ ...current, amount: event.target.value }))} placeholder="Сума, ₴" className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
              <select value={transaction.category} onChange={event => setTransaction(current => ({ ...current, category: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
                <option value="">{transaction.type === 'income' ? 'Інший дохід' : 'Без категорії'}</option>
                {budgetCategories.filter(category => (category.type || 'expense') === transaction.type).map(category => <option key={category.id} value={category.name}>{category.emoji} {category.name}</option>)}
              </select>
            </>}

            {createAction === 'goal' && <>
              <input autoFocus value={goal.title} onChange={event => setGoal(current => ({ ...current, title: event.target.value }))} placeholder="Назва стратегічної цілі" className="w-full rounded-xl bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800" />
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">Термін</label>
                <input type="month" value={goal.deadline} onChange={event => setGoal(current => ({ ...current, deadline: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
              </div>
            </>}

            <button onClick={saveQuickAction} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white hover:bg-blue-700">
              Створити
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}

function NavItem({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex flex-col items-center justify-center w-16 h-full gap-1.5 transition-all duration-300 relative ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500 hover:text-gray-600'}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-1 bg-blue-600 dark:bg-blue-400 rounded-b-full shadow-[0_2px_8px_rgba(37,99,235,0.4)]" />
          )}
          <div className={`mt-1 transition-transform duration-300 ${isActive ? '-translate-y-0.5' : ''}`}>
            {icon}
          </div>
          <span className={`text-[10px] font-semibold tracking-wide truncate max-w-[56px] text-center ${isActive ? 'opacity-100' : 'opacity-80'}`}>
            {label}
          </span>
        </>
      )}
    </NavLink>
  );
}
