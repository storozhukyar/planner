import { Outlet, NavLink, useNavigate, Navigate } from 'react-router';
import {
  LayoutDashboard, CalendarDays, Crosshair, Wallet, LineChart, Bell, Plus,
  ArrowLeft, CheckSquare, Repeat2, ReceiptText, Target, Settings as SettingsIcon, History as HistoryIcon, Trash2, Sparkles, Receipt, NotebookPen
} from 'lucide-react';
import { useState } from 'react';
import { Modal } from './Modal';
import { AIAssistantModal, type AIAssistantTab } from './AIAssistantModal';
import { NexosLogo } from './NexosLogo';
import { QuickControlWidget } from './QuickControlWidget';
import { HelpTip } from './HelpTip';
import { CURRENCY_META, newId, useAppContext, type CurrencyCode } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { EmojiPicker } from './EmojiPicker';
import { toDateStr } from '../utils/date';

type CreateAction = 'task' | 'habit' | 'transaction' | 'goal' | null;

interface DraftStep {
  title: string;
  deadline: string;
  comment: string;
}

interface DraftGoalTask {
  title: string;
  deadline: string;
  time: string;
}

export function Layout() {
  const {
    unreadCount, userProfile, addTask, addHabit, addTransaction,
    addStrategicGoal, budgetCategories, financeAccounts,
  } = useAppContext();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [createOpen, setCreateOpen] = useState(false);
  const [createAction, setCreateAction] = useState<CreateAction>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiTab, setAiTab] = useState<AIAssistantTab>('agent');
  const [task, setTask] = useState({ title: '', priority: 'Medium' as 'High' | 'Medium' | 'Low', time: '09:00', deadline: toDateStr(), deadlineTime: '', desc: '' });
  const [habit, setHabit] = useState({ name: '', icon: '⭐' });
  const [transaction, setTransaction] = useState({ title: '', amount: '', type: 'expense' as 'income' | 'expense', category: '', currency: 'UAH' as CurrencyCode, accountId: '' });
  const [goal, setGoal] = useState({ title: '', deadline: '' });
  const [goalSteps, setGoalSteps] = useState<DraftStep[]>([{ title: '', deadline: '', comment: '' }]);
  const [goalTasks, setGoalTasks] = useState<DraftGoalTask[]>([{ title: '', deadline: toDateStr(), time: '09:00' }]);

  const closeCreate = () => {
    setCreateOpen(false);
    setCreateAction(null);
  };

  const openQuickCreate = (action: CreateAction = null) => {
    setCreateAction(action);
    setCreateOpen(true);
  };

  const saveQuickAction = () => {
    const today = toDateStr();

    if (createAction === 'task' && task.title.trim()) {
      addTask({
        title: task.title.trim(),
        priority: task.priority,
        completed: false,
        progress: 0,
        desc: task.desc.trim(),
        time: task.time || undefined,
        date: task.deadline || today,
        deadline: task.deadline || today,
        deadlineTime: task.deadlineTime || undefined,
      });
      setTask({ title: '', priority: 'Medium', time: '09:00', deadline: today, deadlineTime: '', desc: '' });
    } else if (createAction === 'habit' && habit.name.trim()) {
      addHabit(habit.name.trim(), habit.icon || '⭐');
      setHabit({ name: '', icon: '⭐' });
    } else if (createAction === 'transaction' && transaction.title.trim() && Number(transaction.amount) > 0) {
      const acc = transaction.accountId ? financeAccounts.find(a => String(a.id) === transaction.accountId) : undefined;
      addTransaction({
        title: transaction.title.trim(),
        amount: Number(transaction.amount),
        type: transaction.type,
        category: transaction.category || (transaction.type === 'income' ? 'Інший дохід' : 'Без категорії'),
        date: today,
        currency: transaction.currency || acc?.currency || 'UAH',
        accountId: acc?.id,
      });
      setTransaction({ title: '', amount: '', type: 'expense', category: '', currency: 'UAH', accountId: '' });
    } else if (createAction === 'goal' && goal.title.trim()) {
      const created = addStrategicGoal({
        title: goal.title.trim(),
        deadline: goal.deadline,
        steps: goalSteps
          .filter(s => s.title.trim())
          .map(s => ({
            id: newId(),
            title: s.title.trim(),
            progress: 0,
            done: false,
            deadline: s.deadline || undefined,
            comment: s.comment.trim() || undefined,
          })),
      });
      goalTasks
        .filter(gt => gt.title.trim())
        .forEach(gt => {
          addTask({
            title: gt.title.trim(),
            completed: false,
            progress: 0,
            desc: `Завдання до цілі «${created.title}»`,
            priority: 'Medium',
            goalId: created.id,
            time: gt.time || undefined,
            date: gt.deadline || today,
            deadline: gt.deadline || today,
          });
        });
      setGoal({ title: '', deadline: '' });
      setGoalSteps([{ title: '', deadline: '', comment: '' }]);
      setGoalTasks([{ title: '', deadline: today, time: '09:00' }]);
    } else {
      return;
    }

    closeCreate();
  };

  if (!userProfile.onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }

  const navItems = [
    { to: '/', icon: <LayoutDashboard size={20} strokeWidth={2.2} />, label: t('nav.dashboard') },
    { to: '/planner', icon: <CalendarDays size={20} strokeWidth={2.2} />, label: t('nav.planner') },
    { to: '/strategy', icon: <Crosshair size={20} strokeWidth={2.2} />, label: t('nav.strategy') },
    { to: '/finance', icon: <Wallet size={20} strokeWidth={2.2} />, label: t('nav.finance') },
    { to: '/analytics', icon: <LineChart size={20} strokeWidth={2.2} />, label: t('nav.analytics') },
  ];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#f8fafc] text-gray-900 dark:bg-[#121212] dark:text-gray-100">
      {/* Desktop Sidebar (ПК версія) */}
      <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col md:border-r md:border-gray-200/70 dark:md:border-gray-800 md:bg-white dark:md:bg-[#18181b] md:p-5 shrink-0">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <NexosLogo size={36} />
            <div>
              <h2 className="text-lg font-black tracking-widest text-gray-900 dark:text-white leading-none">NEXOS</h2>
              <p className="text-[11px] text-gray-400 mt-0.5">Персональна система</p>
            </div>
          </div>
          <HelpTip
            title="Навігація NEXOS"
            description="Бічна панель дозволяє швидко перемикатися між модулями системи на комп’ютері."
            tips={['Використовуйте «Швидке створення» для додавання задач, звичок, фінансів та цілей з кроками.']}
          />
        </div>

        <button
          onClick={() => openQuickCreate(null)}
          className="mb-2.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition-all hover:bg-blue-700 active:scale-[0.98]"
        >
          <Plus size={18} />
          Швидке створення
        </button>

        <div className="mb-5 grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => { setAiTab('agent'); setAiOpen(true); }}
            className="flex items-center justify-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 py-2 text-[11px] font-bold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-900/40 dark:bg-indigo-900/20 dark:text-indigo-300"
          >
            <Sparkles size={13} /> ШІ
          </button>
          <button
            type="button"
            onClick={() => { setAiTab('receipt'); setAiOpen(true); }}
            className="flex items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 py-2 text-[11px] font-bold text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-900/40 dark:bg-emerald-900/20 dark:text-emerald-300"
          >
            <Receipt size={13} /> Чек
          </button>
          <button
            type="button"
            onClick={() => { setAiTab('note-photo'); setAiOpen(true); }}
            className="flex items-center justify-center gap-1 rounded-xl border border-purple-200 bg-purple-50 py-2 text-[11px] font-bold text-purple-700 transition-colors hover:bg-purple-100 dark:border-purple-900/40 dark:bg-purple-900/20 dark:text-purple-300"
          >
            <NotebookPen size={13} /> Нотатка
          </button>
        </div>

        <nav className="flex-1 space-y-1.5">
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold transition-all ${
                  isActive
                    ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/25 dark:text-blue-400'
                    : 'text-gray-600 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-gray-800/60'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto space-y-2 border-t border-gray-100 pt-4 dark:border-gray-800">
          <button
            onClick={() => navigate('/notifications')}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800/60"
          >
            <span className="flex items-center gap-2.5"><Bell size={18} /> Сповіщення</span>
            {unreadCount > 0 && (
              <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white">{unreadCount}</span>
            )}
          </button>
          <button
            onClick={() => navigate('/history')}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800/60"
          >
            <HistoryIcon size={18} /> Журнал дій
          </button>
          <button
            onClick={() => navigate('/settings')}
            className="flex w-full items-center gap-3 rounded-2xl bg-gray-50 p-2.5 text-left transition-colors hover:bg-gray-100 dark:bg-gray-800/60 dark:hover:bg-gray-800"
          >
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-sm">
              {userProfile.avatar ? (
                <img src={userProfile.avatar} alt="Аватар" className="h-full w-full object-cover" />
              ) : (
                userProfile.firstName.charAt(0)
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-gray-900 dark:text-white">{userProfile.firstName} {userProfile.lastName}</p>
              <p className="truncate text-[10px] text-gray-400">Налаштування</p>
            </div>
            <SettingsIcon size={15} className="text-gray-400" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden pb-[96px] md:pb-8">
        <div className="mx-auto min-h-full w-full max-w-6xl bg-[#f8fafc] dark:bg-[#121212]">
          <Outlet />
        </div>
      </main>

      {/* Mobile Tab Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden">
        <div className="absolute inset-x-0 bottom-0 h-[78px] border-t border-gray-200/50 bg-white/95 shadow-[0_-8px_30px_rgba(0,0,0,0.04)] backdrop-blur-xl dark:border-gray-800 dark:bg-[#18181b]/95" />
        <div className="relative mx-auto flex h-[78px] max-w-md items-center justify-around px-2 pb-safe">
          {navItems.map(item => (
            <NavItem key={item.to} to={item.to} icon={item.icon} label={item.label} />
          ))}

          {unreadCount > 0 && (
            <button
              onClick={() => navigate('/notifications')}
              className="absolute -top-5 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-rose-500 text-white shadow-lg shadow-rose-500/40"
              aria-label="Сповіщення"
            >
              <Bell size={18} />
              <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-rose-500 bg-white text-[9px] font-black text-rose-600">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            </button>
          )}
        </div>
      </nav>

      {/* Mobile Floating + Button */}
      <button
        onClick={() => openQuickCreate(null)}
        aria-label="Додати"
        className="fixed bottom-[90px] left-1/2 z-50 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full bg-blue-600 text-white shadow-xl shadow-blue-600/30 transition-transform active:scale-95 md:hidden"
      >
        <Plus size={26} />
      </button>

      {/* Mobile & Quick Control Widget */}
      <QuickControlWidget
        onQuickCreate={(action?: 'task' | 'habit' | 'transaction' | 'goal') => openQuickCreate(action ?? null)}
        onOpenAI={tab => { setAiTab(tab); setAiOpen(true); }}
      />

      {/* Quick Create Modal */}
      <Modal isOpen={createOpen} onClose={closeCreate} title={createAction ? 'Швидке створення' : 'Що бажаєте додати?'}>
        {!createAction ? (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => { closeCreate(); setAiTab('agent'); setAiOpen(true); }}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-indigo-200 bg-indigo-50 p-2.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/40 dark:bg-indigo-900/20 dark:text-indigo-300"
              >
                <Sparkles size={15} /> ШІ-текст
              </button>
              <button
                type="button"
                onClick={() => { closeCreate(); setAiTab('receipt'); setAiOpen(true); }}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/40 dark:bg-emerald-900/20 dark:text-emerald-300"
              >
                <Receipt size={15} /> Фото чеку
              </button>
              <button
                type="button"
                onClick={() => { closeCreate(); setAiTab('note-photo'); setAiOpen(true); }}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-purple-200 bg-purple-50 p-2.5 text-[11px] font-bold text-purple-700 hover:bg-purple-100 dark:border-purple-900/40 dark:bg-purple-900/20 dark:text-purple-300"
              >
                <NotebookPen size={15} /> Фото нотатки
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: 'task' as const, title: 'Задачу', description: 'Додати до плану', icon: <CheckSquare size={21} />, color: 'bg-blue-50 text-blue-600 dark:bg-blue-900/20' },
                { key: 'habit' as const, title: 'Звичку', description: 'Щоденне відстеження', icon: <Repeat2 size={21} />, color: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20' },
                { key: 'transaction' as const, title: 'Операцію', description: 'Дохід або витрату', icon: <ReceiptText size={21} />, color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20' },
                { key: 'goal' as const, title: 'Ціль', description: 'Елементи і завдання', icon: <Target size={21} />, color: 'bg-purple-50 text-purple-600 dark:bg-purple-900/20' },
              ].map(item => (
                <button key={item.key} onClick={() => setCreateAction(item.key)} className="rounded-2xl border border-gray-100 p-4 text-left transition-colors hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800">
                  <span className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${item.color}`}>{item.icon}</span>
                  <p className="text-sm font-bold text-gray-900 dark:text-white">{item.title}</p>
                  <p className="mt-1 text-[11px] text-gray-400">{item.description}</p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <button onClick={() => setCreateAction(null)} className="flex items-center gap-1 text-xs font-bold text-blue-600">
              <ArrowLeft size={14} /> Назад до списку
            </button>

            {createAction === 'task' && <>
              <input autoFocus value={task.title} onChange={event => setTask(current => ({ ...current, title: event.target.value }))} placeholder="Що потрібно зробити?" className="w-full rounded-xl bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800" />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">Година початку</label>
                  <input type="time" value={task.time} onChange={event => setTask(current => ({ ...current, time: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">Пріоритет</label>
                  <select value={task.priority} onChange={event => setTask(current => ({ ...current, priority: event.target.value as typeof current.priority }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
                    <option value="High">🔴 Високий</option>
                    <option value="Medium">🟡 Середній</option>
                    <option value="Low">🟢 Низький</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">Дедлайн (дата)</label>
                  <input type="date" value={task.deadline} onChange={event => setTask(current => ({ ...current, deadline: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">Дедлайн (час)</label>
                  <input type="time" value={task.deadlineTime} onChange={event => setTask(current => ({ ...current, deadlineTime: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
                </div>
              </div>
              <textarea value={task.desc} onChange={event => setTask(current => ({ ...current, desc: event.target.value }))} placeholder="Опис і деталі задачі" className="min-h-20 w-full resize-none rounded-xl bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800" />
            </>}

            {createAction === 'habit' && <>
              <input autoFocus value={habit.name} onChange={event => setHabit(current => ({ ...current, name: event.target.value }))} placeholder="Назва звички" className="w-full rounded-xl bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800" />
              <EmojiPicker value={habit.icon} onChange={(icon: string) => setHabit(current => ({ ...current, icon }))} />
            </>}

            {createAction === 'transaction' && <>
              <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
                {([['expense', 'Витрата'], ['income', 'Дохід']] as const).map(([key, label]) => (
                  <button key={key} onClick={() => setTransaction(current => ({ ...current, type: key }))} className={`flex-1 rounded-lg py-2 text-sm font-bold ${transaction.type === key ? 'bg-white shadow-sm dark:bg-gray-600' : 'text-gray-500'}`}>{label}</button>
                ))}
              </div>
              <input autoFocus value={transaction.title} onChange={event => setTransaction(current => ({ ...current, title: event.target.value }))} placeholder="Назва операції" className="w-full rounded-xl bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800" />
              <div className="grid grid-cols-3 gap-2">
                <input type="number" min="0" value={transaction.amount} onChange={event => setTransaction(current => ({ ...current, amount: event.target.value }))} placeholder="Сума" className="col-span-2 rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
                <select value={transaction.currency} onChange={event => setTransaction(current => ({ ...current, currency: event.target.value as CurrencyCode }))} className="rounded-xl bg-gray-50 p-3 text-xs font-bold dark:bg-gray-800">
                  {(['UAH', 'USD', 'EUR', 'PLN', 'GBP'] as CurrencyCode[]).map(cur => (
                    <option key={cur} value={cur}>{CURRENCY_META[cur].symbol} {cur}</option>
                  ))}
                </select>
              </div>
              {financeAccounts.length > 0 && (
                <select
                  value={transaction.accountId}
                  onChange={event => {
                    const val = event.target.value;
                    const acc = financeAccounts.find(a => String(a.id) === val);
                    setTransaction(current => ({
                      ...current,
                      accountId: val,
                      currency: acc ? acc.currency : current.currency,
                    }));
                  }}
                  className="w-full rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800"
                >
                  <option value="">Рахунок: без прив’язки</option>
                  {financeAccounts.map(a => (
                    <option key={a.id} value={String(a.id)}>{a.icon || '💳'} {a.name} ({a.currency})</option>
                  ))}
                </select>
              )}
              <select value={transaction.category} onChange={event => setTransaction(current => ({ ...current, category: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
                <option value="">{transaction.type === 'income' ? 'Інший дохід' : 'Без категорії'}</option>
                {budgetCategories.filter(category => (category.type || 'expense') === transaction.type).map(category => <option key={category.id} value={category.name}>{category.emoji} {category.name}</option>)}
              </select>
            </>}

            {createAction === 'goal' && <>
              <input autoFocus value={goal.title} onChange={event => setGoal(current => ({ ...current, title: event.target.value }))} placeholder="Назва стратегічної цілі" className="w-full rounded-xl bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800" />
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">Загальний термін</label>
                <input type="month" value={goal.deadline} onChange={event => setGoal(current => ({ ...current, deadline: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
              </div>

              {/* Елементи / кроки досягнення цілі */}
              <div className="space-y-2 rounded-2xl border border-gray-100 bg-gray-50/70 p-3 dark:border-gray-800 dark:bg-gray-800/40">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Елементи / кроки цілі</span>
                  <button
                    type="button"
                    onClick={() => setGoalSteps(prev => [...prev, { title: '', deadline: '', comment: '' }])}
                    className="flex items-center gap-1 text-xs font-bold text-blue-600"
                  >
                    <Plus size={13} /> Додати елемент
                  </button>
                </div>
                <div className="max-h-48 space-y-2 overflow-y-auto">
                  {goalSteps.map((st, idx) => (
                    <div key={idx} className="space-y-1.5 rounded-xl bg-white p-2.5 dark:bg-gray-800">
                      <div className="flex items-center gap-2">
                        <input
                          value={st.title}
                          onChange={e => setGoalSteps(prev => prev.map((it, i) => i === idx ? { ...it, title: e.target.value } : it))}
                          placeholder={`Елемент ${idx + 1}`}
                          className="min-w-0 flex-1 rounded-lg bg-gray-50 px-2.5 py-2 text-xs outline-none dark:bg-gray-900"
                        />
                        {goalSteps.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setGoalSteps(prev => prev.filter((_, i) => i !== idx))}
                            className="p-1 text-gray-400 hover:text-rose-500"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="date"
                          value={st.deadline}
                          onChange={e => setGoalSteps(prev => prev.map((it, i) => i === idx ? { ...it, deadline: e.target.value } : it))}
                          className="rounded-lg bg-gray-50 px-2 py-1.5 text-[11px] outline-none dark:bg-gray-900"
                        />
                        <input
                          value={st.comment}
                          onChange={e => setGoalSteps(prev => prev.map((it, i) => i === idx ? { ...it, comment: e.target.value } : it))}
                          placeholder="Коментар..."
                          className="rounded-lg bg-gray-50 px-2 py-1.5 text-[11px] outline-none dark:bg-gray-900"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Завдання, які потрібно виконати для досягнення цілі */}
              <div className="space-y-2 rounded-2xl border border-blue-100 bg-blue-50/50 p-3 dark:border-blue-900/30 dark:bg-blue-900/10">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">Завдання для досягнення</span>
                  <button
                    type="button"
                    onClick={() => setGoalTasks(prev => [...prev, { title: '', deadline: toDateStr(), time: '09:00' }])}
                    className="flex items-center gap-1 text-xs font-bold text-blue-600"
                  >
                    <Plus size={13} /> Додати завдання
                  </button>
                </div>
                <div className="max-h-48 space-y-2 overflow-y-auto">
                  {goalTasks.map((gt, idx) => (
                    <div key={idx} className="space-y-1.5 rounded-xl bg-white p-2.5 dark:bg-gray-800">
                      <div className="flex items-center gap-2">
                        <input
                          value={gt.title}
                          onChange={e => setGoalTasks(prev => prev.map((it, i) => i === idx ? { ...it, title: e.target.value } : it))}
                          placeholder={`Завдання ${idx + 1} (додасться в Планер)`}
                          className="min-w-0 flex-1 rounded-lg bg-gray-50 px-2.5 py-2 text-xs outline-none dark:bg-gray-900"
                        />
                        {goalTasks.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setGoalTasks(prev => prev.filter((_, i) => i !== idx))}
                            className="p-1 text-gray-400 hover:text-rose-500"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="date"
                          value={gt.deadline}
                          onChange={e => setGoalTasks(prev => prev.map((it, i) => i === idx ? { ...it, deadline: e.target.value } : it))}
                          className="rounded-lg bg-gray-50 px-2 py-1.5 text-[11px] outline-none dark:bg-gray-900"
                        />
                        <input
                          type="time"
                          value={gt.time}
                          onChange={e => setGoalTasks(prev => prev.map((it, i) => i === idx ? { ...it, time: e.target.value } : it))}
                          className="rounded-lg bg-gray-50 px-2 py-1.5 text-[11px] outline-none dark:bg-gray-900"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>}

            <button onClick={saveQuickAction} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white hover:bg-blue-700">
              Створити
            </button>
          </div>
        )}
      </Modal>

      <AIAssistantModal isOpen={aiOpen} onClose={() => setAiOpen(false)} initialTab={aiTab} />
    </div>
  );
}

function NavItem({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `relative flex h-full w-16 flex-col items-center justify-center gap-1 transition-all duration-300 ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 hover:text-gray-600 dark:text-gray-500'}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <div className="absolute left-1/2 top-0 h-1 w-8 -translate-x-1/2 rounded-b-full bg-blue-600 shadow-[0_2px_8px_rgba(37,99,235,0.4)] dark:bg-blue-400" />
          )}
          <div className={`mt-1 transition-transform duration-300 ${isActive ? '-translate-y-0.5' : ''}`}>
            {icon}
          </div>
          <span className={`max-w-[56px] truncate text-center text-[10px] font-semibold tracking-wide ${isActive ? 'opacity-100' : 'opacity-80'}`}>
            {label}
          </span>
        </>
      )}
    </NavLink>
  );
}
