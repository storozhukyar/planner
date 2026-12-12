import { Outlet, NavLink, useNavigate, Navigate } from 'react-router';
import {
  LayoutDashboard, CalendarDays, Crosshair, Wallet, LineChart, Bell, Plus,
  ArrowLeft, CheckSquare, Repeat2, ReceiptText, Target, Settings as SettingsIcon,
  History as HistoryIcon, Trash2, Sparkles, SlidersHorizontal, MessageSquarePlus,
  Compass, CheckCircle2, Circle, Flame, ArrowDownRight, ArrowUpRight, Copy, Check,
  Download, Snowflake, Bug, Lightbulb, MessageCircle, Search
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Modal } from './Modal';
import { AIAssistantModal } from './AIAssistantModal';
import { NexosLogo } from './NexosLogo';
import { FestiveOverlay } from './FestiveOverlay';
import { SystemGuideModal } from './SystemGuideModal';
import { SyncStatusBadge } from './SyncStatusBadge';
import { CommandSearchModal } from './CommandSearchModal';
import { HelpTip } from './HelpTip';
import {
  CURRENCY_META,
  formatMoney,
  isInternalTransfer,
  newId,
  useAppContext,
  type CurrencyCode,
  type FeedbackEntry,
} from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { translateBuiltInCategory } from '../i18n/helpers';
import { EmojiPicker } from './EmojiPicker';
import { WorkspaceModeSwitch } from './WorkspaceModeSwitch';
import { toDateStr } from '../utils/date';
import {
  getAccountScope,
  getTransactionScope,
  matchesCategoryScope,
  matchesGoalScope,
  toUahAmount,
  type WorkspaceMode,
} from '../utils/fop';

type CreateAction = 'task' | 'habit' | 'transaction' | 'goal' | null;
type CommandTab = 'create' | 'control' | 'feedback';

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
    unreadCount,
    userProfile,
    uiPreferences,
    workspaceMode,
    tasks,
    habits,
    transactions,
    toggleTask,
    toggleHabit,
    addTask,
    addHabit,
    addTransaction,
    addStrategicGoal,
    budgetCategories,
    financeAccounts,
    strategicGoals,
    feedbackEntries,
    addFeedback,
    toggleFeedbackResolved,
    removeFeedback,
  } = useAppContext();
  const { t, language } = useLanguage();
  const navigate = useNavigate();

  const feedbackAreas = useMemo(
    () => [
      { id: 'Головна', label: t('nav.dashboard') },
      { id: 'Планер', label: t('nav.planner') },
      { id: 'Стратегія', label: t('nav.strategy') },
      { id: 'Фінанси', label: t('nav.finance') },
      { id: 'Аналітика', label: t('nav.analytics') },
      { id: 'Дизайн і мова', label: t('layout.areaDesignLang') },
      { id: 'Загальне', label: t('layout.areaGeneral') },
    ],
    [t]
  );

  const [createOpen, setCreateOpen] = useState(false);
  const [commandTab, setCommandTab] = useState<CommandTab>('create');
  const [createAction, setCreateAction] = useState<CreateAction>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Quick create form state
  const [task, setTask] = useState({ title: '', priority: 'Medium' as 'High' | 'Medium' | 'Low', time: '09:00', deadline: toDateStr(), deadlineTime: '', desc: '', goalId: '' });
  const [habit, setHabit] = useState({ name: '', icon: '⭐' });
  const [transaction, setTransaction] = useState({
    title: '',
    amount: '',
    type: 'expense' as 'income' | 'expense',
    category: '',
    currency: 'UAH' as CurrencyCode,
    accountId: '',
    goalId: '',
    scope: workspaceMode as WorkspaceMode,
    isFopIncome: workspaceMode === 'fop',
  });
  const [goal, setGoal] = useState({ title: '', deadline: '', scope: workspaceMode as WorkspaceMode });
  const [goalSteps, setGoalSteps] = useState<DraftStep[]>([{ title: '', deadline: '', comment: '' }]);
  const [goalTasks, setGoalTasks] = useState<DraftGoalTask[]>([{ title: '', deadline: toDateStr(), time: '09:00' }]);

  // Quick control inline tx state
  const [fastTxTitle, setFastTxTitle] = useState('');
  const [fastTxAmount, setFastTxAmount] = useState('');
  const [fastTxType, setFastTxType] = useState<'expense' | 'income'>('expense');
  const [fastTxAccountId, setFastTxAccountId] = useState('');
  const [fastTxCurrency, setFastTxCurrency] = useState<CurrencyCode>('UAH');

  // Feedback form & filter state
  const [fbKind, setFbKind] = useState<'comment' | 'suggestion' | 'bug'>('comment');
  const [fbArea, setFbArea] = useState('Головна');
  const [fbTitle, setFbTitle] = useState('');
  const [fbMessage, setFbMessage] = useState('');
  const [fbFilter, setFbFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [fbJustSaved, setFbJustSaved] = useState(false);
  const [fbCopied, setFbCopied] = useState(false);

  const today = toDateStr();
  const todayTasks = useMemo(() => tasks.filter(item => !item.date || item.date === today), [tasks, today]);
  const pendingTasksCount = useMemo(() => todayTasks.filter(item => !item.completed).length, [todayTasks]);

  const scopedQuickAccounts = useMemo(
    () => financeAccounts.filter(a => getAccountScope(a) === workspaceMode),
    [financeAccounts, workspaceMode]
  );

  const operatingUahNet = useMemo(() => {
    const uahTx = transactions.filter(
      tx => !isInternalTransfer(tx) && getTransactionScope(tx, financeAccounts) === workspaceMode
    );
    const inc = uahTx.filter(tx => tx.type === 'income').reduce((s, tx) => s + toUahAmount(tx.amount, tx.currency, userProfile.fopConfig?.fxRates), 0);
    const exp = uahTx.filter(tx => tx.type === 'expense').reduce((s, tx) => s + toUahAmount(tx.amount, tx.currency, userProfile.fopConfig?.fxRates), 0);
    return Math.round(inc - exp);
  }, [transactions, financeAccounts, workspaceMode, userProfile.fopConfig?.fxRates]);

  const openFeedbackCount = useMemo(
    () => feedbackEntries.filter(entry => !entry.resolved).length,
    [feedbackEntries]
  );

  const filteredFeedback = useMemo(() => {
    if (fbFilter === 'open') return feedbackEntries.filter(e => !e.resolved);
    if (fbFilter === 'resolved') return feedbackEntries.filter(e => e.resolved);
    return feedbackEntries;
  }, [feedbackEntries, fbFilter]);

  const closeCreate = () => {
    setCreateOpen(false);
    setCreateAction(null);
  };

  const openQuickCreate = (action: CreateAction = null, tab: CommandTab = 'create') => {
    setTransaction(current => ({
      ...current,
      scope: workspaceMode,
      accountId: '',
      category: '',
      isFopIncome: workspaceMode === 'fop',
    }));
    setGoal(current => ({ ...current, scope: workspaceMode }));
    setFastTxAccountId('');
    setCommandTab(tab);
    setCreateAction(action);
    setCreateOpen(true);
  };

  const saveQuickAction = () => {
    const todayDate = toDateStr();

    if (createAction === 'task' && task.title.trim()) {
      addTask({
        title: task.title.trim(),
        priority: task.priority,
        completed: false,
        progress: 0,
        desc: task.desc.trim(),
        time: task.time || undefined,
        date: task.deadline || todayDate,
        deadline: task.deadline || todayDate,
        deadlineTime: task.deadlineTime || undefined,
        goalId: task.goalId ? Number(task.goalId) : undefined,
      });
      setTask({ title: '', priority: 'Medium', time: '09:00', deadline: todayDate, deadlineTime: '', desc: '', goalId: '' });
    } else if (createAction === 'habit' && habit.name.trim()) {
      addHabit(habit.name.trim(), habit.icon || '⭐');
      setHabit({ name: '', icon: '⭐' });
    } else if (createAction === 'transaction' && transaction.title.trim() && Number(transaction.amount) > 0) {
      const acc = transaction.accountId ? financeAccounts.find(a => String(a.id) === transaction.accountId) : undefined;
      addTransaction({
        title: transaction.title.trim(),
        amount: Number(transaction.amount),
        type: transaction.type,
        category: transaction.category || (transaction.type === 'income' ? (transaction.scope === 'fop' ? 'Дохід ФОП' : 'Інший дохід') : 'Без категорії'),
        date: todayDate,
        currency: transaction.currency || acc?.currency || 'UAH',
        accountId: acc?.id,
        goalId: transaction.goalId ? Number(transaction.goalId) : undefined,
        scope: transaction.scope,
        isFopIncome: transaction.type === 'income' && transaction.scope === 'fop' ? transaction.isFopIncome : false,
      });
      setTransaction({ title: '', amount: '', type: 'expense', category: '', currency: 'UAH', accountId: '', goalId: '', scope: workspaceMode, isFopIncome: workspaceMode === 'fop' });
    } else if (createAction === 'goal' && goal.title.trim()) {
      const created = addStrategicGoal({
        title: goal.title.trim(),
        deadline: goal.deadline,
        scope: goal.scope,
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
            desc: t('layout.taskForGoalDesc', { title: created.title }),
            priority: 'Medium',
            goalId: created.id,
            time: gt.time || undefined,
            date: gt.deadline || todayDate,
            deadline: gt.deadline || todayDate,
          });
        });
      setGoal({ title: '', deadline: '', scope: workspaceMode });
      setGoalSteps([{ title: '', deadline: '', comment: '' }]);
      setGoalTasks([{ title: '', deadline: todayDate, time: '09:00' }]);
    } else {
      return;
    }

    closeCreate();
  };

  const handleFastTx = () => {
    const amount = Number(fastTxAmount);
    if (!fastTxTitle.trim() || !amount || amount <= 0) return;
    const acc = fastTxAccountId ? financeAccounts.find(a => String(a.id) === fastTxAccountId) : undefined;
    const txScope: WorkspaceMode = acc ? getAccountScope(acc) : workspaceMode;
    const defaultCat =
      budgetCategories.find(c => (c.type || 'expense') === fastTxType && matchesCategoryScope(c, txScope))?.name ||
      (fastTxType === 'income' ? (txScope === 'fop' ? 'Дохід ФОП' : 'Інший дохід') : 'Без категорії');
    addTransaction({
      title: fastTxTitle.trim(),
      amount,
      type: fastTxType,
      category: defaultCat,
      date: today,
      currency: fastTxCurrency || acc?.currency || 'UAH',
      accountId: acc?.id,
      scope: txScope,
      isFopIncome: fastTxType === 'income' ? txScope === 'fop' : false,
    });
    setFastTxTitle('');
    setFastTxAmount('');
  };

  const handleSubmitFeedback = () => {
    if (!fbTitle.trim() && !fbMessage.trim()) return;
    addFeedback({
      kind: fbKind,
      area: fbArea,
      title: fbTitle.trim() || fbMessage.trim().slice(0, 60),
      message: fbMessage.trim() || fbTitle.trim(),
    });
    setFbTitle('');
    setFbMessage('');
    setFbJustSaved(true);
    setTimeout(() => setFbJustSaved(false), 2200);
  };

  const handleCopyFeedbackReport = async () => {
    const lines = feedbackEntries.map(e => {
      const kindLabel =
        e.kind === 'bug'
          ? t('feedback.typeBug')
          : e.kind === 'suggestion'
            ? t('feedback.typeSuggestion')
            : t('feedback.typeComment');
      const statusLabel = e.resolved ? t('feedback.statusResolved') : t('feedback.statusOpen');
      const areaLabel = feedbackAreas.find(a => a.id === e.area)?.label || e.area;
      return `[${kindLabel} | ${areaLabel} | ${statusLabel}] ${e.title}: ${e.message}`;
    });
    const text = lines.length > 0 ? lines.join('\n') : t('layout.feedbackEmptyReport');
    try {
      await navigator.clipboard.writeText(text);
      setFbCopied(true);
      setTimeout(() => setFbCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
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

  const isFestiveActive = Boolean(uiPreferences.festiveMode || uiPreferences.designTheme === 'festive');
  const designTheme = uiPreferences.designTheme || 'classic';
  const layoutFormat = uiPreferences.layoutFormat || 'standard';

  const shellBgClass =
    designTheme === 'classic'
      ? 'bg-[#f8fafc] text-gray-900 dark:bg-[#121212] dark:text-gray-100'
      : 'bg-background text-foreground';

  const sidebarBgClass =
    designTheme === 'classic'
      ? 'md:bg-white dark:md:bg-[#18181b]'
      : 'md:bg-card';

  const maxContainerWidth =
    layoutFormat === 'compact'
      ? 'max-w-4xl'
      : layoutFormat === 'executive'
        ? 'max-w-7xl'
        : 'max-w-6xl';

  return (
    <div className={`flex h-dvh w-full overflow-hidden ${shellBgClass}`}>
      <FestiveOverlay />

      {/* Desktop / Tablet Sidebar */}
      <aside className={`hidden md:flex md:w-56 lg:w-64 xl:w-72 md:flex-col md:border-r md:border-gray-200/70 dark:md:border-gray-800 md:p-4 lg:p-5 shrink-0 ${sidebarBgClass}`}>
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <NexosLogo size={36} />
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-lg font-black tracking-widest text-gray-900 dark:text-white leading-none">NEXOS</h2>
                {isFestiveActive && (
                  <span title={t('settings.festive_mode')} className="text-sky-500">
                    <Snowflake size={14} />
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5">
                <p className="text-[11px] text-gray-400">
                  {isFestiveActive ? t('layout.festiveMode') : t('layout.personalOs')}
                </p>
                <SyncStatusBadge compact />
              </div>
            </div>
          </div>
          <HelpTip
            title={t('layout.navHelpTitle')}
            description={t('layout.navHelpDesc')}
            tips={[t('layout.navHelpTip')]}
          />
        </div>

        {/* Workspace Mode Switch (Personal vs FOP) */}
        <WorkspaceModeSwitch fullWidth className="mb-3" />

        {/* Unified + Menu trigger */}
        <button
          type="button"
          onClick={() => openQuickCreate(null, 'create')}
          className="mb-2.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition-all hover:bg-blue-700 active:scale-[0.98]"
        >
          <Plus size={18} />
          <span>{t('quick.menu')}</span>
          {pendingTasksCount > 0 && (
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-black">
              {pendingTasksCount}
            </span>
          )}
        </button>

        {/* Unified AI Assistant & Quick Search entries */}
        <div className="mb-5 flex gap-1.5">
          <button
            type="button"
            onClick={() => setAiOpen(true)}
            className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-blue-50 to-purple-50 py-2 text-xs font-bold text-indigo-700 transition-colors hover:from-indigo-100 hover:to-purple-100 dark:border-indigo-900/50 dark:from-indigo-900/25 dark:via-blue-900/20 dark:to-purple-900/25 dark:text-indigo-300"
          >
            <Sparkles size={15} />
            <span>{t('nav.ai')}</span>
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            title={`${t('cmdk.openBtn')} (Ctrl+K)`}
            aria-label={t('cmdk.openBtn')}
            className="flex min-h-[42px] items-center justify-center gap-1 rounded-2xl border border-gray-200 bg-gray-50 px-3 text-xs font-bold text-gray-600 transition-colors hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
          >
            <Search size={15} />
            <span className="hidden xl:inline text-[10px] text-gray-400">⌘K</span>
          </button>
        </div>

        <nav className="flex-1 space-y-1.5 overflow-y-auto">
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

        <div className="mt-auto space-y-1.5 border-t border-gray-100 pt-3.5 dark:border-gray-800">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-blue-600 hover:bg-blue-50/70 dark:text-blue-400 dark:hover:bg-blue-900/20"
          >
            <Compass size={18} />
            <span>{t('nav.guide')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/notifications')}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800/60"
          >
            <span className="flex items-center gap-2.5"><Bell size={18} /> {t('notif.title')}</span>
            {unreadCount > 0 && (
              <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white">{unreadCount}</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('/history')}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800/60"
          >
            <HistoryIcon size={18} /> {t('history.title')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="flex w-full items-center gap-3 rounded-2xl bg-gray-50 p-2.5 text-left transition-colors hover:bg-gray-100 dark:bg-gray-800/60 dark:hover:bg-gray-800"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-bold text-white">
              {userProfile.avatar ? (
                <img src={userProfile.avatar} alt={t('settings.avatar')} className="h-full w-full object-cover" />
              ) : (
                userProfile.firstName.charAt(0)
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-gray-900 dark:text-white">{userProfile.firstName} {userProfile.lastName}</p>
              <p className="truncate text-[10px] text-gray-400">{t('nav.settings')}</p>
            </div>
            <SettingsIcon size={15} className="text-gray-400" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-y-auto overflow-x-hidden pb-32 md:pb-8">
        {/* Mobile Top Utility Bar (1-tap access to AI, Guide, Notifications, History, Settings) */}
        <div className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-gray-200/60 bg-white/90 px-3.5 py-2 pt-safe backdrop-blur-xl dark:border-gray-800 dark:bg-[#18181b]/90 md:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2 min-w-0"
            >
              <NexosLogo size={26} />
              <span className="text-sm font-black tracking-widest text-gray-900 dark:text-white">NEXOS</span>
              {isFestiveActive && <Snowflake size={12} className="text-sky-500 shrink-0" />}
            </button>
            <SyncStatusBadge compact />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t('cmdk.openBtn')}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
            >
              <Search size={16} />
            </button>
            <button
              type="button"
              onClick={() => setAiOpen(true)}
              aria-label={t('nav.ai')}
              className="flex h-9 items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 text-[11px] font-bold text-indigo-700 dark:border-indigo-900/50 dark:bg-indigo-900/30 dark:text-indigo-300"
            >
              <Sparkles size={13} />
              <span>{t('layout.aiShort')}</span>
            </button>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              aria-label={t('nav.guide')}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 text-blue-600 dark:bg-gray-800 dark:text-blue-400"
            >
              <Compass size={16} />
            </button>
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              aria-label={t('notif.title')}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
            >
              <Bell size={16} />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate('/settings')}
              aria-label={t('nav.settings')}
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-blue-200 dark:border-blue-800"
            >
              {userProfile.avatar ? (
                <img src={userProfile.avatar} alt={t('settings.avatar')} className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-blue-500 to-indigo-600 text-xs font-bold text-white">
                  {userProfile.firstName.charAt(0)}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className={`mx-auto min-h-full w-full flex-1 ${maxContainerWidth}`}>
          <Outlet />
        </div>
      </main>

      {/* Mobile Tab Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-gray-200/60 bg-white/95 shadow-[0_-8px_30px_rgba(0,0,0,0.05)] backdrop-blur-xl pb-safe dark:border-gray-800 dark:bg-[#18181b]/95 md:hidden">
        <div className="mx-auto flex h-[64px] max-w-lg items-center justify-around px-1">
          {navItems.map(item => (
            <NavItem key={item.to} to={item.to} icon={item.icon} label={item.label} />
          ))}
        </div>
      </nav>

      {/* Mobile Unified + Command Button (docked bottom-right above tab bar) */}
      <button
        type="button"
        onClick={() => openQuickCreate(null, 'create')}
        aria-label={t('quick.menu')}
        className="fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] right-4 z-50 flex h-13 w-13 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-xl shadow-blue-600/35 transition-transform active:scale-95 md:hidden"
      >
        <Plus size={24} />
        {pendingTasksCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-amber-500 px-1 text-[10px] font-black text-white dark:border-gray-900">
            {pendingTasksCount > 9 ? '9+' : pendingTasksCount}
          </span>
        )}
      </button>

      {/* Unified Command Menu Modal (+ / Керування / Відгуки) */}
      <Modal
        isOpen={createOpen}
        onClose={closeCreate}
        title={createAction ? t('quick.create') : t('quick.menu')}
        size="lg"
      >
        {!createAction ? (
          <div className="space-y-4">
            {/* 3-Tab Switcher */}
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-gray-100 p-1 dark:bg-gray-800">
              <button
                type="button"
                onClick={() => setCommandTab('create')}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition-all ${
                  commandTab === 'create'
                    ? 'bg-white text-blue-600 shadow-xs dark:bg-gray-700 dark:text-blue-400'
                    : 'text-gray-500 hover:text-gray-800 dark:text-gray-400'
                }`}
              >
                <Plus size={14} />
                <span className="truncate">{t('quick.create')}</span>
              </button>
              <button
                type="button"
                onClick={() => setCommandTab('control')}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition-all ${
                  commandTab === 'control'
                    ? 'bg-white text-blue-600 shadow-xs dark:bg-gray-700 dark:text-blue-400'
                    : 'text-gray-500 hover:text-gray-800 dark:text-gray-400'
                }`}
              >
                <SlidersHorizontal size={14} />
                <span className="truncate">{t('quick.control')}</span>
                {pendingTasksCount > 0 && (
                  <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                    {pendingTasksCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setCommandTab('feedback')}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition-all ${
                  commandTab === 'feedback'
                    ? 'bg-white text-blue-600 shadow-xs dark:bg-gray-700 dark:text-blue-400'
                    : 'text-gray-500 hover:text-gray-800 dark:text-gray-400'
                }`}
              >
                <MessageSquarePlus size={14} />
                <span className="truncate">{t('quick.feedback')}</span>
                {openFeedbackCount > 0 && (
                  <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[9px] font-black text-white">
                    {openFeedbackCount}
                  </span>
                )}
              </button>
            </div>

            {/* TAB 1: Unified Create & AI */}
            {commandTab === 'create' && (
              <div className="space-y-3">
                {/* Single unified AI Assistant entry */}
                <button
                  type="button"
                  onClick={() => {
                    closeCreate();
                    setAiOpen(true);
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-blue-50 to-purple-50 p-3.5 text-left transition-all hover:from-indigo-100 hover:to-purple-100 dark:border-indigo-900/50 dark:from-indigo-900/25 dark:via-blue-900/20 dark:to-purple-900/25"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                    <Sparkles size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-indigo-900 dark:text-indigo-200">{t('nav.ai')}</p>
                    <p className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80">
                      {t('layout.aiBannerDesc')}
                    </p>
                  </div>
                </button>

                <div className="grid grid-cols-2 gap-3">
                  {[
                    { key: 'task' as const, title: t('quickCreate.task'), description: t('layout.createTaskDesc'), icon: <CheckSquare size={21} />, color: 'bg-blue-50 text-blue-600 dark:bg-blue-900/20' },
                    { key: 'habit' as const, title: t('quickCreate.habit'), description: t('layout.createHabitDesc'), icon: <Repeat2 size={21} />, color: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20' },
                    { key: 'transaction' as const, title: t('quickCreate.finance'), description: t('layout.createTxDesc'), icon: <ReceiptText size={21} />, color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20' },
                    { key: 'goal' as const, title: t('quickCreate.goal'), description: t('layout.createGoalDesc'), icon: <Target size={21} />, color: 'bg-purple-50 text-purple-600 dark:bg-purple-900/20' },
                  ].map(item => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setCreateAction(item.key)}
                      className="rounded-2xl border border-gray-100 p-4 text-left transition-colors hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
                    >
                      <span className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${item.color}`}>{item.icon}</span>
                      <p className="text-sm font-bold text-gray-900 dark:text-white">{item.title}</p>
                      <p className="mt-1 text-[11px] text-gray-400">{item.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 2: Quick Control (migrated from QuickControlWidget) */}
            {commandTab === 'control' && (
              <div className="space-y-4">
                {/* Quick Navigation & System Guide */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => { closeCreate(); navigate('/planner'); }}
                    className="flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-2xl bg-purple-50 p-2.5 text-purple-700 dark:bg-purple-900/20 dark:text-purple-300"
                  >
                    <CalendarDays size={16} />
                    <span className="text-[11px] font-bold">{t('nav.planner')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { closeCreate(); navigate('/finance'); }}
                    className="flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-2xl bg-emerald-50 p-2.5 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300"
                  >
                    <Wallet size={16} />
                    <span className="text-[11px] font-bold">{t('nav.finance')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { closeCreate(); navigate('/analytics'); }}
                    className="flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-2xl bg-rose-50 p-2.5 text-rose-700 dark:bg-rose-900/20 dark:text-rose-300"
                  >
                    <LineChart size={16} />
                    <span className="text-[11px] font-bold">{t('nav.analytics')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { closeCreate(); setGuideOpen(true); }}
                    className="flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-2xl bg-blue-50 p-2.5 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300"
                  >
                    <Compass size={16} />
                    <span className="text-[11px] font-bold">{t('nav.guide')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { closeCreate(); navigate('/export'); }}
                    className="flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-2xl bg-indigo-50 p-2.5 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-300"
                  >
                    <Download size={16} />
                    <span className="text-[11px] font-bold">.docx</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { closeCreate(); navigate('/settings'); }}
                    className="flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-2xl bg-gray-100 p-2.5 text-gray-700 dark:bg-gray-800 dark:text-gray-200"
                  >
                    <SettingsIcon size={16} />
                    <span className="text-[11px] font-bold">{t('nav.settings')}</span>
                  </button>
                </div>

                {/* Fast Inline Transaction */}
                <div className="rounded-2xl border border-gray-100 bg-gray-50 p-3 dark:border-gray-800 dark:bg-gray-800/50">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      {t('layout.fastOpTitle')} · {workspaceMode === 'fop' ? t('mode.fop') : t('mode.personal')}
                    </span>
                    <span className="text-[11px] font-bold tabular-nums text-gray-700 dark:text-gray-300">
                      {t('layout.operUah')}: {formatMoney(operatingUahNet, 'UAH', language)}
                    </span>
                  </div>
                  <div className="mb-2 flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFastTxType('expense')}
                      className={`flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-bold ${fastTxType === 'expense' ? 'bg-rose-500 text-white' : 'bg-white text-gray-500 dark:bg-gray-800'}`}
                    >
                      <ArrowUpRight size={13} /> {t('quickCreate.expense')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFastTxType('income')}
                      className={`flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-bold ${fastTxType === 'income' ? 'bg-emerald-500 text-white' : 'bg-white text-gray-500 dark:bg-gray-800'}`}
                    >
                      <ArrowDownRight size={13} /> {t('quickCreate.income')}
                    </button>
                  </div>
                  {scopedQuickAccounts.length > 0 && (
                    <div className="mb-2 flex gap-2">
                      <select
                        value={fastTxAccountId}
                        onChange={e => {
                          const val = e.target.value;
                          setFastTxAccountId(val);
                          const acc = scopedQuickAccounts.find(a => String(a.id) === val);
                          if (acc) setFastTxCurrency(acc.currency);
                        }}
                        className="min-w-0 flex-1 rounded-xl bg-white px-2.5 py-2 text-xs outline-none dark:bg-gray-900 dark:text-white"
                      >
                        <option value="">{t('layout.noAccount')}</option>
                        {scopedQuickAccounts.map(a => (
                          <option key={a.id} value={String(a.id)}>{a.icon || '💳'} {a.name} ({a.currency})</option>
                        ))}
                      </select>
                      <select
                        value={fastTxCurrency}
                        onChange={e => setFastTxCurrency(e.target.value as CurrencyCode)}
                        className="rounded-xl bg-white px-2 py-2 text-xs font-bold outline-none dark:bg-gray-900 dark:text-white"
                      >
                        {(['UAH', 'USD', 'EUR', 'PLN', 'GBP'] as CurrencyCode[]).map(cur => (
                          <option key={cur} value={cur}>{cur}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      value={fastTxTitle}
                      onChange={e => setFastTxTitle(e.target.value)}
                      placeholder={t('layout.descShort')}
                      className="min-w-0 flex-1 rounded-xl bg-white px-3 py-2 text-xs outline-none dark:bg-gray-900 dark:text-white"
                    />
                    <input
                      type="number"
                      min="0"
                      value={fastTxAmount}
                      onChange={e => setFastTxAmount(e.target.value)}
                      placeholder={CURRENCY_META[fastTxCurrency].symbol}
                      className="w-20 rounded-xl bg-white px-2.5 py-2 text-xs outline-none dark:bg-gray-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={handleFastTx}
                      className="min-h-[40px] rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      OK
                    </button>
                  </div>
                </div>

                {/* Today's Tasks Quick Toggle */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      {t('layout.tasksTodayCount', {
                        done: todayTasks.filter(item => item.completed).length,
                        total: todayTasks.length,
                      })}
                    </span>
                  </div>
                  {todayTasks.length === 0 ? (
                    <p className="rounded-xl bg-gray-50 p-3 text-center text-xs text-gray-400 dark:bg-gray-800/50">
                      {t('layout.noTasksToday')}
                    </p>
                  ) : (
                    <div className="max-h-36 space-y-1.5 overflow-y-auto">
                      {todayTasks.slice(0, 6).map(item => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleTask(item.id)}
                          className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl bg-gray-50 px-3 py-2 text-left dark:bg-gray-800/50"
                        >
                          {item.completed ? (
                            <CheckCircle2 size={17} className="shrink-0 text-emerald-500" />
                          ) : (
                            <Circle size={17} className="shrink-0 text-gray-300" />
                          )}
                          <span className={`flex-1 truncate text-xs font-medium ${item.completed ? 'line-through text-gray-400' : 'text-gray-800 dark:text-gray-200'}`}>
                            {item.title}
                          </span>
                          {item.time && <span className="text-[10px] text-gray-400">{item.time}</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Today's Habits Quick Toggle */}
                <div>
                  <span className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-gray-500">{t('layout.habitsToday')}</span>
                  {habits.length === 0 ? (
                    <p className="rounded-xl bg-gray-50 p-3 text-center text-xs text-gray-400 dark:bg-gray-800/50">{t('layout.noHabitsYet')}</p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {habits.map(h => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => toggleHabit(h.id)}
                          className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border p-2 text-left transition-all ${
                            h.completedToday
                              ? 'border-blue-400 bg-blue-50 dark:border-blue-700 dark:bg-blue-900/30'
                              : 'border-gray-100 bg-gray-50 dark:border-gray-800 dark:bg-gray-800/40'
                          }`}
                        >
                          <span className="text-base">{h.icon}</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[11px] font-bold text-gray-800 dark:text-gray-200">{h.name}</p>
                            <p className="flex items-center gap-0.5 text-[9px] font-bold text-amber-500">
                              <Flame size={9} />{h.streak}{t('common.daysShort')}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: Feedback (Comments, Suggestions, Issues/Bugs) */}
            {commandTab === 'feedback' && (
              <div className="space-y-4">
                <div className="space-y-3 rounded-2xl border border-gray-100 bg-gray-50/80 p-3.5 dark:border-gray-800 dark:bg-gray-800/50">
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      { key: 'comment', label: t('feedback.typeComment'), icon: MessageCircle },
                      { key: 'suggestion', label: t('feedback.typeSuggestion'), icon: Lightbulb },
                      { key: 'bug', label: t('feedback.typeBug'), icon: Bug },
                    ] as const).map(item => {
                      const KindIcon = item.icon;
                      const active = fbKind === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => setFbKind(item.key)}
                          className={`flex min-h-[40px] items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition-all ${
                            active
                              ? item.key === 'bug'
                                ? 'bg-rose-600 text-white'
                                : item.key === 'suggestion'
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-blue-600 text-white'
                              : 'bg-white text-gray-600 dark:bg-gray-900 dark:text-gray-300'
                          }`}
                        >
                          <KindIcon size={13} />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <select
                      value={fbArea}
                      onChange={e => setFbArea(e.target.value)}
                      className="rounded-xl bg-white px-3 py-2.5 text-xs font-semibold outline-none dark:bg-gray-900 dark:text-white"
                    >
                      {feedbackAreas.map(area => (
                        <option key={area.id} value={area.id}>{t('layout.feedbackAreaPrefix', { area: area.label })}</option>
                      ))}
                    </select>
                    <input
                      value={fbTitle}
                      onChange={e => setFbTitle(e.target.value)}
                      placeholder={t('layout.feedbackSubjectPh')}
                      className="rounded-xl bg-white px-3 py-2.5 text-xs outline-none dark:bg-gray-900 dark:text-white"
                    />
                  </div>

                  <textarea
                    value={fbMessage}
                    onChange={e => setFbMessage(e.target.value)}
                    placeholder={t('feedback.placeholder')}
                    className="min-h-20 w-full resize-none rounded-xl bg-white p-3 text-xs outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-900 dark:text-white"
                  />

                  <div className="flex items-center justify-between gap-2">
                    {fbJustSaved ? (
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{t('layout.feedbackSavedJournal')}</span>
                    ) : (
                      <span className="text-[11px] text-gray-400">{t('layout.feedbackStoredInProfile')}</span>
                    )}
                    <button
                      type="button"
                      onClick={handleSubmitFeedback}
                      disabled={!fbTitle.trim() && !fbMessage.trim()}
                      className="min-h-[40px] rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
                    >
                      {t('feedback.submit')}
                    </button>
                  </div>
                </div>

                {/* Feedback history & export */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-1">
                      {([
                        ['all', t('common.all')],
                        ['open', t('feedback.statusOpen')],
                        ['resolved', t('feedback.statusResolved')],
                      ] as const).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setFbFilter(key)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                            fbFilter === key
                              ? 'bg-blue-600 text-white'
                              : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {feedbackEntries.length > 0 && (
                      <button
                        type="button"
                        onClick={handleCopyFeedbackReport}
                        className="flex items-center gap-1 rounded-lg bg-gray-100 px-2.5 py-1 text-[11px] font-bold text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
                      >
                        {fbCopied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                        <span>{fbCopied ? t('layout.feedbackCopiedBtn') : t('layout.feedbackCopyBtn')}</span>
                      </button>
                    )}
                  </div>

                  {filteredFeedback.length === 0 ? (
                    <p className="rounded-xl bg-gray-50 p-4 text-center text-xs text-gray-400 dark:bg-gray-800/40">
                      {t('feedback.empty')}
                    </p>
                  ) : (
                    <div className="max-h-52 space-y-2 overflow-y-auto">
                      {filteredFeedback.map(entry => (
                        <div
                          key={entry.id}
                          className={`rounded-xl border p-3 transition-opacity ${
                            entry.resolved
                              ? 'border-gray-100 bg-gray-50/50 opacity-65 dark:border-gray-800 dark:bg-gray-800/30'
                              : 'border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800/70'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="mb-1 flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                    entry.kind === 'bug'
                                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                                      : entry.kind === 'suggestion'
                                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                                        : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                                  }`}
                                >
                                  {entry.kind === 'bug' ? t('feedback.typeBug') : entry.kind === 'suggestion' ? t('feedback.typeSuggestion') : t('feedback.typeComment')}
                                </span>
                                <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                                  {feedbackAreas.find(a => a.id === entry.area)?.label || entry.area}
                                </span>
                              </div>
                              <p className={`text-xs font-bold text-gray-900 dark:text-white ${entry.resolved ? 'line-through' : ''}`}>
                                {entry.title}
                              </p>
                              {entry.message && entry.message !== entry.title && (
                                <p className="mt-0.5 text-[11px] leading-relaxed text-gray-500 dark:text-gray-400">
                                  {entry.message}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => toggleFeedbackResolved(entry.id)}
                                title={entry.resolved ? t('layout.feedbackReturnWork') : t('layout.feedbackMarkResolved')}
                                className="rounded-lg p-1.5 text-gray-400 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-900/20"
                              >
                                <CheckCircle2 size={15} className={entry.resolved ? 'text-emerald-500' : ''} />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeFeedback(entry.id)}
                                title={t('common.delete')}
                                className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-900/20"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <button onClick={() => setCreateAction(null)} className="flex items-center gap-1 text-xs font-bold text-blue-600">
              <ArrowLeft size={14} /> {t('layout.backToMenu')}
            </button>

            {createAction === 'task' && <>
              <input autoFocus value={task.title} onChange={event => setTask(current => ({ ...current, title: event.target.value }))} placeholder={t('dashboard.task_title')} className="w-full rounded-xl bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800" />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">{t('layout.startTime')}</label>
                  <input type="time" value={task.time} onChange={event => setTask(current => ({ ...current, time: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">{t('dashboard.task_priority')}</label>
                  <select value={task.priority} onChange={event => setTask(current => ({ ...current, priority: event.target.value as typeof current.priority }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
                    <option value="High">🔴 {t('common.high')}</option>
                    <option value="Medium">🟡 {t('common.medium')}</option>
                    <option value="Low">🟢 {t('common.low')}</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">{t('layout.deadlineDate')}</label>
                  <input type="date" value={task.deadline} onChange={event => setTask(current => ({ ...current, deadline: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">{t('layout.deadlineTime')}</label>
                  <input type="time" value={task.deadlineTime} onChange={event => setTask(current => ({ ...current, deadlineTime: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
                </div>
              </div>
              <textarea value={task.desc} onChange={event => setTask(current => ({ ...current, desc: event.target.value }))} placeholder={t('layout.taskDetailsPh')} className="min-h-20 w-full resize-none rounded-xl bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800" />
              {strategicGoals.length > 0 && (
                <select value={task.goalId} onChange={event => setTask(current => ({ ...current, goalId: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800">
                  <option value="">{t('hub.noGoalOption')}</option>
                  {strategicGoals.map(g => (
                    <option key={g.id} value={String(g.id)}>🎯 {g.title}</option>
                  ))}
                </select>
              )}
            </>}

            {createAction === 'habit' && <>
              <input autoFocus value={habit.name} onChange={event => setHabit(current => ({ ...current, name: event.target.value }))} placeholder={t('dashboard.habit_name')} className="w-full rounded-xl bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800" />
              <EmojiPicker value={habit.icon} onChange={(icon: string) => setHabit(current => ({ ...current, icon }))} />
            </>}

            {createAction === 'transaction' && <>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
                  {([['expense', t('quickCreate.expense')], ['income', t('quickCreate.income')]] as const).map(([key, label]) => (
                    <button key={key} type="button" onClick={() => setTransaction(current => ({ ...current, type: key }))} className={`flex-1 rounded-lg py-2 text-xs font-bold ${transaction.type === key ? 'bg-white shadow-sm dark:bg-gray-600' : 'text-gray-500'}`}>{label}</button>
                  ))}
                </div>
                <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
                  {([['personal', t('mode.personal')], ['fop', t('mode.fop')]] as const).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTransaction(current => ({ ...current, scope: key, accountId: '', category: '', isFopIncome: key === 'fop' }))}
                      className={`flex-1 rounded-lg py-2 text-xs font-bold ${
                        transaction.scope === key
                          ? key === 'fop'
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-white text-gray-900 shadow-sm dark:bg-gray-600 dark:text-white'
                          : 'text-gray-500'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <input autoFocus value={transaction.title} onChange={event => setTransaction(current => ({ ...current, title: event.target.value }))} placeholder={t('finance.title_label')} className="w-full rounded-xl bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800" />
              <div className="grid grid-cols-3 gap-2">
                <input type="number" min="0" value={transaction.amount} onChange={event => setTransaction(current => ({ ...current, amount: event.target.value }))} placeholder={t('finance.amount')} className="col-span-2 rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
                <select value={transaction.currency} onChange={event => setTransaction(current => ({ ...current, currency: event.target.value as CurrencyCode }))} className="rounded-xl bg-gray-50 p-3 text-xs font-bold dark:bg-gray-800">
                  {(['UAH', 'USD', 'EUR', 'PLN', 'GBP'] as CurrencyCode[]).map(cur => (
                    <option key={cur} value={cur}>{CURRENCY_META[cur].symbol} {cur}</option>
                  ))}
                </select>
              </div>
              {financeAccounts.some(a => getAccountScope(a) === transaction.scope) && (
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
                  <option value="">{t('layout.accountBindingNone')}</option>
                  {financeAccounts
                    .filter(a => getAccountScope(a) === transaction.scope)
                    .map(a => (
                      <option key={a.id} value={String(a.id)}>{a.icon || '💳'} {a.name} ({a.currency})</option>
                    ))}
                </select>
              )}
              <select value={transaction.category} onChange={event => setTransaction(current => ({ ...current, category: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
                <option value="">{transaction.type === 'income' ? t('layout.otherIncome') : t('layout.noCategory')}</option>
                {budgetCategories
                  .filter(category => (category.type || 'expense') === transaction.type && matchesCategoryScope(category, transaction.scope))
                  .map(category => <option key={category.id} value={category.name}>{category.emoji} {translateBuiltInCategory(category.name, t)}</option>)}
              </select>
              {strategicGoals.some(g => matchesGoalScope(g, transaction.scope)) && (
                <select value={transaction.goalId} onChange={event => setTransaction(current => ({ ...current, goalId: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800">
                  <option value="">{t('hub.noGoalOption')}</option>
                  {strategicGoals
                    .filter(g => matchesGoalScope(g, transaction.scope))
                    .map(g => (
                      <option key={g.id} value={String(g.id)}>🎯 {g.title}</option>
                    ))}
                </select>
              )}
              {transaction.scope === 'fop' && transaction.type === 'income' && (
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-900/15 dark:text-emerald-200">
                  <input
                    type="checkbox"
                    checked={transaction.isFopIncome}
                    onChange={e => setTransaction(c => ({ ...c, isFopIncome: e.target.checked }))}
                    className="h-4 w-4 rounded accent-emerald-600"
                  />
                  <span>{t('fop.includeInFopIncome')}</span>
                </label>
              )}
            </>}

            {createAction === 'goal' && <>
              <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
                {([['personal', t('mode.personal')], ['fop', t('mode.fop')]] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setGoal(current => ({ ...current, scope: key }))}
                    className={`flex-1 rounded-lg py-2 text-xs font-bold ${
                      goal.scope === key
                        ? key === 'fop'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-white text-gray-900 shadow-sm dark:bg-gray-600 dark:text-white'
                        : 'text-gray-500'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input autoFocus value={goal.title} onChange={event => setGoal(current => ({ ...current, title: event.target.value }))} placeholder={t('quickCreate.goalPlaceholder')} className="w-full rounded-xl bg-gray-50 p-3 outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800" />
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">{t('layout.totalTerm')}</label>
                <input type="month" value={goal.deadline} onChange={event => setGoal(current => ({ ...current, deadline: event.target.value }))} className="w-full rounded-xl bg-gray-50 p-3 dark:bg-gray-800" />
              </div>

              <div className="space-y-2 rounded-2xl border border-gray-100 bg-gray-50/70 p-3 dark:border-gray-800 dark:bg-gray-800/40">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-500">{t('layout.goalStepsHeading')}</span>
                  <button
                    type="button"
                    onClick={() => setGoalSteps(prev => [...prev, { title: '', deadline: '', comment: '' }])}
                    className="flex items-center gap-1 text-xs font-bold text-blue-600"
                  >
                    <Plus size={13} /> {t('layout.addElement')}
                  </button>
                </div>
                <div className="max-h-48 space-y-2 overflow-y-auto">
                  {goalSteps.map((st, idx) => (
                    <div key={idx} className="space-y-1.5 rounded-xl bg-white p-2.5 dark:bg-gray-800">
                      <div className="flex items-center gap-2">
                        <input
                          value={st.title}
                          onChange={e => setGoalSteps(prev => prev.map((it, i) => i === idx ? { ...it, title: e.target.value } : it))}
                          placeholder={t('layout.elementNum', { num: idx + 1 })}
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
                          placeholder={t('layout.commentPh')}
                          className="rounded-lg bg-gray-50 px-2 py-1.5 text-[11px] outline-none dark:bg-gray-900"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-blue-100 bg-blue-50/50 p-3 dark:border-blue-900/30 dark:bg-blue-900/10">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">{t('layout.goalTasksHeading')}</span>
                  <button
                    type="button"
                    onClick={() => setGoalTasks(prev => [...prev, { title: '', deadline: toDateStr(), time: '09:00' }])}
                    className="flex items-center gap-1 text-xs font-bold text-blue-600"
                  >
                    <Plus size={13} /> {t('layout.addGoalTask')}
                  </button>
                </div>
                <div className="max-h-48 space-y-2 overflow-y-auto">
                  {goalTasks.map((gt, idx) => (
                    <div key={idx} className="space-y-1.5 rounded-xl bg-white p-2.5 dark:bg-gray-800">
                      <div className="flex items-center gap-2">
                        <input
                          value={gt.title}
                          onChange={e => setGoalTasks(prev => prev.map((it, i) => i === idx ? { ...it, title: e.target.value } : it))}
                          placeholder={t('layout.goalTaskNum', { num: idx + 1 })}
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
              {t('common.create')}
            </button>
          </div>
        )}
      </Modal>

      <AIAssistantModal isOpen={aiOpen} onClose={() => setAiOpen(false)} initialTab="agent" />
      <SystemGuideModal isOpen={guideOpen} onClose={() => setGuideOpen(false)} />
      <CommandSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} onOpenAi={() => setAiOpen(true)} />
    </div>
  );
}

function NavItem({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 transition-all duration-300 ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 hover:text-gray-600 dark:text-gray-500'}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <div className="absolute left-1/2 top-0 h-1 w-8 -translate-x-1/2 rounded-b-full bg-blue-600 shadow-[0_2px_8px_rgba(37,99,235,0.4)] dark:bg-blue-400" />
          )}
          <div className={`mt-0.5 transition-transform duration-300 ${isActive ? '-translate-y-0.5' : ''}`}>
            {icon}
          </div>
          <span className={`w-full truncate text-center text-[10px] font-semibold tracking-wide ${isActive ? 'opacity-100' : 'opacity-80'}`}>
            {label}
          </span>
        </>
      )}
    </NavLink>
  );
}
