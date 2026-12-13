import { Outlet, NavLink, useNavigate, Navigate, useLocation } from 'react-router';
import {
  LayoutDashboard,
  CalendarDays,
  FileText,
  Target,
  Wallet,
  LineChart,
  Bell,
  Plus,
  ArrowLeft,
  CheckSquare,
  Repeat2,
  ReceiptText,
  Compass,
  Settings as SettingsIcon,
  History as HistoryIcon,
  Trash2,
  Sparkles,
  SlidersHorizontal,
  MessageSquarePlus,
  CheckCircle2,
  Circle,
  ArrowDownRight,
  ArrowUpRight,
  Copy,
  Check,
  Bug,
  Lightbulb,
  MessageCircle,
  Search,
  MoreHorizontal,
  X,
  ChevronRight,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Modal } from './Modal';
import { AIAssistantModal, type AIAssistantTab } from './AIAssistantModal';
import type { CoPlanFocusArea } from '../ai/nexosAi';
import { NexosLogo } from './NexosLogo';
import { SyncStatusBadge } from './SyncStatusBadge';
import { CommandSearchModal } from './CommandSearchModal';
import { EmojiPicker } from './EmojiPicker';
import {
  CURRENCY_META,
  formatMoney,
  isInternalTransfer,
  newId,
  useAppContext,
  type CurrencyCode,
  type FeedbackEntry,
  type HabitScheduleType,
} from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { translateBuiltInCategory } from '../i18n/helpers';
import { toDateStr } from '../utils/date';
import {
  STAGE_DEFINITIONS,
  isModuleEnabled,
  isModuleVisibleInNav,
  type LifeAreaId,
} from '../utils/evolution';
import { NOTE_CATEGORIES, type NoteCategory } from '../utils/notes';
import {
  getAccountScope,
  getTransactionScope,
  matchesCategoryScope,
  toUahAmount,
  type WorkspaceMode,
} from '../utils/fop';

type CreateAction = 'task' | 'note' | 'habit' | 'transaction' | 'goal' | null;
type CommandTab = 'create' | 'control' | 'feedback';

interface DraftStep {
  title: string;
  deadline: string;
  comment: string;
}

interface DraftGoalTask {
  title: string;
  deadline: string;
}

export function Layout() {
  const {
    unreadCount,
    userProfile,
    uiPreferences,
    evolution,
    lifeAreas,
    workspaceMode,
    tasks,
    habits,
    notes,
    calendarEvents,
    transactions,
    toggleTask,
    toggleHabit,
    addTask,
    addNote,
    addHabit,
    addTransaction,
    addStrategicGoal,
    activateEvolutionModule,
    budgetCategories,
    financeAccounts,
    strategicGoals,
    feedbackEntries,
    addFeedback,
    toggleFeedbackResolved,
    removeFeedback,
    aiAssistantRequest,
    openAiAssistant,
    clearAiAssistantRequest,
  } = useAppContext();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const isUk = language === 'uk';

  const [createOpen, setCreateOpen] = useState(false);
  const [commandTab, setCommandTab] = useState<CommandTab>('create');
  const [createAction, setCreateAction] = useState<CreateAction>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiModalTab, setAiModalTab] = useState<AIAssistantTab>('assistant');
  const [aiModalFocus, setAiModalFocus] = useState<CoPlanFocusArea>('general');
  const [aiSeedPrompt, setAiSeedPrompt] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  useEffect(() => {
    if (!aiAssistantRequest) return;
    setAiModalTab(aiAssistantRequest.tab || 'co-plan');
    setAiModalFocus(aiAssistantRequest.focus || 'general');
    setAiSeedPrompt(aiAssistantRequest.seedPrompt || '');
    setAiOpen(true);
    clearAiAssistantRequest();
  }, [aiAssistantRequest, clearAiAssistantRequest]);

  const openDefaultAi = () => {
    setAiModalTab('assistant');
    setAiModalFocus('general');
    setAiSeedPrompt('');
    setAiOpen(true);
  };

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

  useEffect(() => {
    setMoreSheetOpen(false);
  }, [location.pathname]);

  const today = toDateStr();

  // Quick create form state
  const [task, setTask] = useState({
    title: '',
    priority: 'Medium' as 'High' | 'Medium' | 'Low',
    placement: 'inbox' as 'inbox' | 'today' | 'date',
    date: today,
    time: '',
    duration: 30,
    desc: '',
    goalId: '',
  });
  const [noteForm, setNoteForm] = useState({
    title: '',
    category: 'quick' as NoteCategory,
    tagsText: '',
    content: '',
    goalId: '',
    taskId: '',
    eventId: '',
  });
  const [habit, setHabit] = useState({
    name: '',
    icon: '✓',
    scheduleType: 'daily' as HabitScheduleType,
    weeklyTarget: 3,
    daysOfWeek: [1, 3, 5] as number[],
  });
  const [transaction, setTransaction] = useState({
    title: '',
    amount: '',
    type: 'expense' as 'income' | 'expense',
    category: '',
    currency: 'UAH' as CurrencyCode,
    accountId: '',
    goalId: '',
    scope: 'personal' as WorkspaceMode,
    isFopIncome: false,
  });
  const [goal, setGoal] = useState({
    title: '',
    lifeAreaId: 'personal_growth' as LifeAreaId,
    desiredResult: '',
    nextAction: '',
    deadline: '',
    isWeeklyActive: true,
    scope: 'personal' as WorkspaceMode,
  });
  const [goalSteps, setGoalSteps] = useState<DraftStep[]>([{ title: '', deadline: '', comment: '' }]);
  const [goalTasks, setGoalTasks] = useState<DraftGoalTask[]>([{ title: '', deadline: '' }]);

  // Fast inline tx state
  const [fastTxTitle, setFastTxTitle] = useState('');
  const [fastTxAmount, setFastTxAmount] = useState('');
  const [fastTxType, setFastTxType] = useState<'expense' | 'income'>('expense');
  const [fastTxAccountId, setFastTxAccountId] = useState('');
  const [fastTxCurrency, setFastTxCurrency] = useState<CurrencyCode>('UAH');

  // Feedback state
  const [fbKind, setFbKind] = useState<'comment' | 'suggestion' | 'bug'>('comment');
  const [fbArea, setFbArea] = useState('Сьогодні');
  const [fbTitle, setFbTitle] = useState('');
  const [fbMessage, setFbMessage] = useState('');
  const [fbFilter, setFbFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [fbJustSaved, setFbJustSaved] = useState(false);
  const [fbCopied, setFbCopied] = useState(false);

  const feedbackAreas = useMemo(
    () => [
      { id: 'Сьогодні', label: t('nav.today') },
      { id: 'Планер', label: t('nav.planner') },
      { id: 'Нотатки', label: t('nav.notes') },
      { id: 'Цілі', label: t('nav.goals') },
      { id: 'Фінанси', label: t('nav.finance') },
      { id: 'Аналітика', label: t('nav.analytics') },
      { id: 'Загальне', label: t('layout.areaGeneral') },
    ],
    [t]
  );

  const fopEnabled = Boolean(userProfile.fopConfig?.enabled);
  const notesEnabled = isModuleEnabled(evolution, 'notes');
  const goalsEnabled = isModuleEnabled(evolution, 'goals');
  const habitsEnabled = isModuleEnabled(evolution, 'habits');
  const financeEnabled = isModuleEnabled(evolution, 'finance');

  const todayTasks = useMemo(() => tasks.filter(item => item.date === today), [tasks, today]);
  const inboxCount = useMemo(() => tasks.filter(item => !item.date && !item.completed).length, [tasks]);
  const pendingTodayCount = useMemo(() => todayTasks.filter(item => !item.completed).length, [todayTasks]);

  const scopedQuickAccounts = useMemo(
    () => (fopEnabled ? financeAccounts : financeAccounts.filter(a => getAccountScope(a) === 'personal')),
    [financeAccounts, fopEnabled]
  );

  const operatingUahNet = useMemo(() => {
    const scopeFilter: WorkspaceMode = fopEnabled ? workspaceMode : 'personal';
    const uahTx = transactions.filter(
      tx => !isInternalTransfer(tx) && getTransactionScope(tx, financeAccounts) === scopeFilter
    );
    const inc = uahTx
      .filter(tx => tx.type === 'income')
      .reduce((s, tx) => s + toUahAmount(tx.amount, tx.currency, userProfile.fopConfig?.fxRates), 0);
    const exp = uahTx
      .filter(tx => tx.type === 'expense')
      .reduce((s, tx) => s + toUahAmount(tx.amount, tx.currency, userProfile.fopConfig?.fxRates), 0);
    return Math.round(inc - exp);
  }, [transactions, financeAccounts, fopEnabled, workspaceMode, userProfile.fopConfig?.fxRates]);

  const openFeedbackCount = useMemo(
    () => feedbackEntries.filter(entry => !entry.resolved).length,
    [feedbackEntries]
  );

  const filteredFeedback = useMemo(() => {
    if (fbFilter === 'open') return feedbackEntries.filter(e => !e.resolved);
    if (fbFilter === 'resolved') return feedbackEntries.filter(e => e.resolved);
    return feedbackEntries;
  }, [feedbackEntries, fbFilter]);

  const navItems = useMemo(() => {
    const items: { id: string; to: string; icon: ReactNode; label: string; meta?: string }[] = [
      {
        id: 'today',
        to: '/',
        icon: <LayoutDashboard size={18} strokeWidth={1.9} />,
        label: t('nav.today'),
        meta: pendingTodayCount > 0 ? String(pendingTodayCount) : undefined,
      },
      {
        id: 'planner',
        to: '/planner',
        icon: <CalendarDays size={18} strokeWidth={1.9} />,
        label: t('nav.planner'),
        meta: inboxCount > 0 ? String(inboxCount) : undefined,
      },
    ];

    if (isModuleVisibleInNav(evolution, 'notes')) {
      items.push({
        id: 'notes',
        to: '/notes',
        icon: <FileText size={18} strokeWidth={1.9} />,
        label: t('nav.notes'),
        meta: notes.filter(n => !n.isArchived).length > 0 ? String(notes.filter(n => !n.isArchived).length) : undefined,
      });
    }

    if (isModuleVisibleInNav(evolution, 'goals')) {
      items.push({
        id: 'goals',
        to: '/strategy',
        icon: <Target size={18} strokeWidth={1.9} />,
        label: t('nav.goals'),
      });
    }

    if (isModuleVisibleInNav(evolution, 'finance')) {
      items.push({
        id: 'finance',
        to: '/finance',
        icon: <Wallet size={18} strokeWidth={1.9} />,
        label: t('nav.finance'),
      });
    }

    if (
      isModuleVisibleInNav(evolution, 'basic_review') ||
      isModuleVisibleInNav(evolution, 'advanced_analytics') ||
      isModuleVisibleInNav(evolution, 'life_architecture')
    ) {
      items.push({
        id: 'analytics',
        to: '/analytics',
        icon: <LineChart size={18} strokeWidth={1.9} />,
        label: t('nav.analytics'),
      });
    }

    return items;
  }, [evolution, t, pendingTodayCount, inboxCount, notes]);

  // Mobile bottom bar stays strict max 4 primary tabs + 1 "More" button
  const mobilePrimaryTabs = navItems.slice(0, 4);
  const mobileOverflowNav = navItems.slice(4);

  const stageDef = STAGE_DEFINITIONS[evolution.currentStage];
  const stageMilestonesTotal = stageDef.milestonesToAdvance.length;
  const stageMilestonesDone = stageDef.milestonesToAdvance.filter(m =>
    evolution.completedMilestones.includes(m)
  ).length;
  const stagePct =
    stageMilestonesTotal > 0 ? Math.round((stageMilestonesDone / stageMilestonesTotal) * 100) : 100;

  const closeCreate = () => {
    setCreateOpen(false);
    setCreateAction(null);
  };

  const openQuickCreate = (action: CreateAction = null, tab: CommandTab = 'create') => {
    setTransaction(current => ({
      ...current,
      scope: 'personal',
      accountId: '',
      category: '',
      isFopIncome: false,
    }));
    setFastTxAccountId('');
    setCommandTab(tab);
    setCreateAction(action);
    setCreateOpen(true);
  };

  const saveQuickAction = () => {
    const todayDate = toDateStr();

    if (createAction === 'task' && task.title.trim()) {
      const targetDate =
        task.placement === 'today' ? todayDate : task.placement === 'date' ? task.date || todayDate : '';
      addTask({
        title: task.title.trim(),
        priority: task.priority,
        completed: false,
        progress: 0,
        desc: task.desc.trim(),
        time: task.time || undefined,
        duration: task.duration || 30,
        date: targetDate,
        deadline: targetDate || undefined,
        goalId: task.goalId ? Number(task.goalId) : undefined,
      });
      setTask({
        title: '',
        priority: 'Medium',
        placement: 'inbox',
        date: todayDate,
        time: '',
        duration: 30,
        desc: '',
        goalId: '',
      });
      toast.success(targetDate ? t('planner.taskAddedToast', { title: task.title.trim() }) : (isUk ? 'Додано у Вхідні (Inbox)' : 'Added to Inbox'));
    } else if (createAction === 'note' && (noteForm.title.trim() || noteForm.content.trim())) {
      const tags = noteForm.tagsText
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      addNote({
        title: noteForm.title.trim() || (isUk ? 'Швидка нотатка' : 'Quick note'),
        content: noteForm.content.trim(),
        category: noteForm.category,
        tags,
        links: {
          goalIds: noteForm.goalId ? [Number(noteForm.goalId)] : [],
          stepIds: [],
          taskIds: noteForm.taskId ? [Number(noteForm.taskId)] : [],
          eventIds: noteForm.eventId ? [Number(noteForm.eventId)] : [],
        },
      });
      setNoteForm({ title: '', category: 'quick', tagsText: '', content: '', goalId: '', taskId: '', eventId: '' });
      toast.success(isUk ? 'Нотатку збережено' : 'Note saved');
    } else if (createAction === 'habit' && habit.name.trim()) {
      addHabit(habit.name.trim(), habit.icon || '✓', {
        scheduleType: habit.scheduleType,
        weeklyTarget: habit.scheduleType === 'weekly_target' ? habit.weeklyTarget : undefined,
        daysOfWeek: habit.scheduleType === 'selected_days' ? habit.daysOfWeek : undefined,
      });
      setHabit({ name: '', icon: '✓', scheduleType: 'daily', weeklyTarget: 3, daysOfWeek: [1, 3, 5] });
    } else if (createAction === 'transaction' && transaction.title.trim() && Number(transaction.amount) > 0) {
      const acc = transaction.accountId
        ? financeAccounts.find(a => String(a.id) === transaction.accountId)
        : undefined;
      const effectiveScope: WorkspaceMode = fopEnabled ? transaction.scope : 'personal';
      addTransaction({
        title: transaction.title.trim(),
        amount: Number(transaction.amount),
        type: transaction.type,
        category:
          transaction.category ||
          (transaction.type === 'income'
            ? effectiveScope === 'fop'
              ? 'Дохід ФОП'
              : 'Інший дохід'
            : 'Без категорії'),
        date: todayDate,
        currency: transaction.currency || acc?.currency || 'UAH',
        accountId: acc?.id,
        goalId: transaction.goalId ? Number(transaction.goalId) : undefined,
        scope: effectiveScope,
        isFopIncome: transaction.type === 'income' && effectiveScope === 'fop' ? transaction.isFopIncome : false,
      });
      setTransaction({
        title: '',
        amount: '',
        type: 'expense',
        category: '',
        currency: 'UAH',
        accountId: '',
        goalId: '',
        scope: 'personal',
        isFopIncome: false,
      });
    } else if (createAction === 'goal' && goal.title.trim()) {
      const created = addStrategicGoal({
        title: goal.title.trim(),
        lifeAreaId: goal.lifeAreaId,
        desiredResult: goal.desiredResult.trim() || undefined,
        nextAction: goal.nextAction.trim() || undefined,
        isWeeklyActive: goal.isWeeklyActive,
        status: 'active',
        deadline: goal.deadline,
        scope: fopEnabled ? goal.scope : 'personal',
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
            // Never auto-force today's date onto goal tasks
            date: gt.deadline || '',
            deadline: gt.deadline || undefined,
          });
        });
      setGoal({
        title: '',
        lifeAreaId: 'personal_growth',
        desiredResult: '',
        nextAction: '',
        deadline: '',
        isWeeklyActive: true,
        scope: 'personal',
      });
      setGoalSteps([{ title: '', deadline: '', comment: '' }]);
      setGoalTasks([{ title: '', deadline: '' }]);
    } else {
      return;
    }

    closeCreate();
  };

  const handleFastTx = () => {
    const amount = Number(fastTxAmount);
    if (!fastTxTitle.trim() || !amount || amount <= 0) return;
    const acc = fastTxAccountId ? financeAccounts.find(a => String(a.id) === fastTxAccountId) : undefined;
    const txScope: WorkspaceMode = fopEnabled && acc ? getAccountScope(acc) : 'personal';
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

  const layoutFormat = uiPreferences.layoutFormat || 'standard';
  const maxContainerWidth =
    layoutFormat === 'compact'
      ? 'max-w-4xl'
      : layoutFormat === 'executive'
        ? 'max-w-7xl'
        : 'max-w-6xl';

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#F8F9FB] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-60 lg:w-64 md:flex-col md:border-r md:border-slate-200 dark:md:border-slate-800 md:bg-white dark:md:bg-[#111827] md:p-4 shrink-0">
        {/* Zone 1: Clean Brand Header */}
        <div className="mb-4 flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            <NexosLogo size={32} />
            <div className="min-w-0">
              <span className="block text-base font-bold tracking-wider text-slate-900 dark:text-slate-100 leading-none whitespace-nowrap">
                NEXOS
              </span>
              <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap truncate">
                {t(`evo.stage.${evolution.currentStage}.title`)}
              </span>
            </div>
          </button>
          <SyncStatusBadge compact />
        </div>

        {/* Primary Quick Add CTA */}
        <button
          type="button"
          onClick={() => openQuickCreate(null, 'create')}
          className="mb-2 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Plus size={16} />
          <span>{t('common.add')}</span>
        </button>

        {/* Secondary Assistant & Search Actions */}
        <div className="mb-4 flex gap-1.5">
          <button
            type="button"
            onClick={openDefaultAi}
            className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Sparkles size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="truncate">{t('nav.ai')}</span>
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            title={`${t('cmdk.openBtn')} (Ctrl+K)`}
            aria-label={t('cmdk.openBtn')}
            className="flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <Search size={14} />
            <span className="hidden lg:inline text-[11px] font-mono text-slate-400">⌘K</span>
          </button>
        </div>

        {/* Adaptive Main Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Main Navigation">
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                }`
              }
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {item.meta && (
                <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  {item.meta}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Evolution Progress Strip */}
        <div className="mt-3 mb-3">
          <button
            type="button"
            onClick={() => navigate('/evolution')}
            className={`w-full rounded-xl border p-3 text-left transition-colors ${
              location.pathname === '/evolution'
                ? 'border-blue-300 bg-blue-50/70 dark:border-blue-800 dark:bg-blue-950/40'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                <Compass size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="truncate">{t('nav.evolution')}</span>
              </span>
              <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                {t('evo.levelShort', { num: stageDef.levelNumber })}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-300"
                style={{ width: `${stagePct}%` }}
              />
            </div>
            <p className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span className="truncate">{t(`evo.stage.${evolution.currentStage}.title`)}</span>
              <span className="font-mono tabular-nums shrink-0">{stagePct}%</span>
            </p>
          </button>
        </div>

        {/* Footer System Links */}
        <div className="space-y-1 border-t border-slate-200 dark:border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => navigate('/notifications')}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <Bell size={17} />
              <span>{t('notif.title')}</span>
            </span>
            {unreadCount > 0 && (
              <span className="font-mono text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                {unreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('/history')}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-slate-800/60 transition-colors"
          >
            <HistoryIcon size={17} />
            <span>{t('history.title')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="mt-1 flex w-full items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-900 dark:bg-slate-700 text-xs font-semibold text-white">
              {userProfile.avatar ? (
                <img src={userProfile.avatar} alt={t('settings.avatar')} className="h-full w-full object-cover" />
              ) : (
                userProfile.firstName.charAt(0)
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                {userProfile.firstName} {userProfile.lastName}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{t('nav.settings')}</p>
            </div>
            <SettingsIcon size={14} className="text-slate-400 shrink-0" />
          </button>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <main className="flex-1 flex flex-col overflow-y-auto overflow-x-hidden pb-20 md:pb-6">
        {/* Mobile Top Bar (compact <= 52px) */}
        <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#111827]/95 px-3.5 backdrop-blur-md md:hidden shrink-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 min-w-0 whitespace-nowrap shrink-0"
          >
            <NexosLogo size={24} />
            <span className="text-sm font-bold tracking-wider text-slate-900 dark:text-slate-100">NEXOS</span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <SyncStatusBadge compact />
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t('cmdk.openBtn')}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              <Search size={15} />
            </button>
            <button
              type="button"
              onClick={openDefaultAi}
              aria-label={t('nav.ai')}
              className="flex h-9 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              <Sparkles size={13} className="text-blue-600 dark:text-blue-400" />
              <span>{t('layout.aiShort')}</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickCreate(null, 'create')}
              aria-label={t('common.add')}
              className="flex h-9 items-center gap-1 rounded-lg bg-blue-600 px-2.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Plus size={14} />
              <span>{t('common.add')}</span>
            </button>
          </div>
        </header>

        <div className={`mx-auto w-full flex-1 ${maxContainerWidth}`}>
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Tab Bar (max 4 primary + More sheet) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="mx-auto flex h-[56px] max-w-lg items-center justify-around px-1">
          {mobilePrimaryTabs.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap min-w-0 ${
                  isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
                }`
              }
            >
              {item.icon}
              <span className="max-w-[72px] truncate">{item.label}</span>
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => setMoreSheetOpen(true)}
            className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
              moreSheetOpen ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <MoreHorizontal size={18} strokeWidth={1.9} />
            <span>{t('nav.more')}</span>
            {unreadCount > 0 && (
              <span className="absolute top-1 right-4 h-2 w-2 rounded-full bg-blue-600" aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {/* Mobile Slide-Up More Sheet */}
      {moreSheetOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]"
            onClick={() => setMoreSheetOpen(false)}
          />
          <div className="absolute bottom-0 left-0 right-0 rounded-t-2xl border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 pb-safe shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t('nav.more')}
              </span>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label={t('common.close')}
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1.5 max-h-[65dvh] overflow-y-auto">
              {mobileOverflowNav.map(item => (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => {
                    setMoreSheetOpen(false);
                    navigate(item.to);
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  <ChevronRight size={15} className="text-slate-400" />
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  navigate('/evolution');
                }}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <span className="flex items-center gap-2.5">
                  <Compass size={18} className="text-blue-600 dark:text-blue-400" />
                  <span>{t('nav.evolution')}</span>
                </span>
                <span className="text-xs font-mono text-slate-500">
                  {t('evo.levelShort', { num: stageDef.levelNumber })}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  navigate('/notifications');
                }}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <span className="flex items-center gap-2.5">
                  <Bell size={18} />
                  <span>{t('notif.title')}</span>
                </span>
                {unreadCount > 0 && (
                  <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                    {unreadCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  navigate('/history');
                }}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <span className="flex items-center gap-2.5">
                  <HistoryIcon size={18} />
                  <span>{t('history.title')}</span>
                </span>
                <ChevronRight size={15} className="text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  navigate('/settings');
                }}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <span className="flex items-center gap-2.5">
                  <SettingsIcon size={18} />
                  <span>{t('nav.settings')}</span>
                </span>
                <ChevronRight size={15} className="text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unified Quick Add / Control / Feedback Modal */}
      <Modal
        isOpen={createOpen}
        onClose={closeCreate}
        title={createAction ? t('quick.create') : t('quick.menu')}
        size="lg"
      >
        {!createAction ? (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setCommandTab('create')}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  commandTab === 'create'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <Plus size={14} />
                <span className="truncate">{t('quick.create')}</span>
              </button>
              <button
                type="button"
                onClick={() => setCommandTab('control')}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  commandTab === 'control'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <SlidersHorizontal size={14} />
                <span className="truncate">{t('quick.control')}</span>
              </button>
              <button
                type="button"
                onClick={() => setCommandTab('feedback')}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  commandTab === 'feedback'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <MessageSquarePlus size={14} />
                <span className="truncate">{t('quick.feedback')}</span>
                {openFeedbackCount > 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-blue-600 dark:text-blue-400">
                    {openFeedbackCount}
                  </span>
                )}
              </button>
            </div>

            {commandTab === 'create' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      closeCreate();
                      openAiAssistant({ tab: 'co-plan', focus: 'general' });
                    }}
                    className="flex items-center gap-3 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-3.5 text-left transition-colors hover:bg-blue-100/70 dark:hover:bg-blue-950/50"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
                      <Sparkles size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {isUk ? 'Спланувати з ШІ' : 'AI Guided Co-Plan'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {isUk ? 'Навідні питання, бачення і спільні правки' : 'Clarifying questions, vision & edits'}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      closeCreate();
                      openDefaultAi();
                    }}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5 text-left transition-colors hover:bg-slate-100/80 dark:hover:bg-slate-800"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900">
                      <Sparkles size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('nav.ai')}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{t('layout.aiBannerDesc')}</p>
                    </div>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setCreateAction('task')}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <CheckSquare size={18} className="mb-2 text-blue-600 dark:text-blue-400" />
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('quickCreate.task')}</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {isUk ? 'У Вхідні (Inbox) або на конкретний день' : 'To Inbox or a specific date'}
                    </p>
                  </button>

                  {notesEnabled && (
                    <button
                      type="button"
                      onClick={() => setCreateAction('note')}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <FileText size={18} className="mb-2 text-blue-600 dark:text-blue-400" />
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {isUk ? 'Нотатка знань' : 'Knowledge Note'}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {isUk ? 'Думка, рішення, конспект чи прив’язка' : 'Thought, decision, reference, or link'}
                      </p>
                    </button>
                  )}

                  {goalsEnabled ? (
                    <button
                      type="button"
                      onClick={() => setCreateAction('goal')}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <Target size={18} className="mb-2 text-blue-600 dark:text-blue-400" />
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('quickCreate.goal')}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t('layout.createGoalDesc')}</p>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        activateEvolutionModule('goals');
                        setCreateAction('goal');
                      }}
                      className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <Target size={18} className="mb-2 text-slate-400" />
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {t('quickCreate.goal')} · {isUk ? 'Активувати' : 'Enable'}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {isUk ? 'Відкривається на Рівні 2 або зараз' : 'Unlocks at Level 2 or now'}
                      </p>
                    </button>
                  )}

                  {habitsEnabled && (
                    <button
                      type="button"
                      onClick={() => setCreateAction('habit')}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <Repeat2 size={18} className="mb-2 text-blue-600 dark:text-blue-400" />
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('quickCreate.habit')}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t('layout.createHabitDesc')}</p>
                    </button>
                  )}

                  {financeEnabled ? (
                    <button
                      type="button"
                      onClick={() => setCreateAction('transaction')}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <ReceiptText size={18} className="mb-2 text-blue-600 dark:text-blue-400" />
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('quickCreate.finance')}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t('layout.createTxDesc')}</p>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        activateEvolutionModule('finance');
                        setCreateAction('transaction');
                      }}
                      className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <ReceiptText size={18} className="mb-2 text-slate-400" />
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {t('quickCreate.finance')} · {isUk ? 'Активувати' : 'Enable'}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {isUk ? 'Відкривається на Рівні 3 або зараз' : 'Unlocks at Level 3 or now'}
                      </p>
                    </button>
                  )}
                </div>
              </div>
            )}

            {commandTab === 'control' && (
              <div className="space-y-4">
                {financeEnabled && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3.5">
                    <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {t('layout.fastOpTitle')}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {formatMoney(operatingUahNet, 'UAH', language)}
                      </span>
                    </div>
                    <div className="mb-2 flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFastTxType('expense')}
                        className={`flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg py-1 text-xs font-medium ${
                          fastTxType === 'expense'
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                            : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <ArrowUpRight size={13} /> {t('quickCreate.expense')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setFastTxType('income')}
                        className={`flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg py-1 text-xs font-medium ${
                          fastTxType === 'income'
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                            : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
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
                          className="min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none"
                        >
                          <option value="">{t('layout.noAccount')}</option>
                          {scopedQuickAccounts.map(a => (
                            <option key={a.id} value={String(a.id)}>
                              {a.name} ({a.currency})
                            </option>
                          ))}
                        </select>
                        <select
                          value={fastTxCurrency}
                          onChange={e => setFastTxCurrency(e.target.value as CurrencyCode)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 outline-none"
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
                        className="min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none"
                      />
                      <input
                        type="number"
                        min="0"
                        value={fastTxAmount}
                        onChange={e => setFastTxAmount(e.target.value)}
                        placeholder={CURRENCY_META[fastTxCurrency].symbol}
                        className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleFastTx}
                        className="min-h-[36px] rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                      >
                        OK
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t('layout.tasksTodayCount', {
                      done: todayTasks.filter(item => item.completed).length,
                      total: todayTasks.length,
                    })}
                  </p>
                  {todayTasks.length === 0 ? (
                    <p className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-center text-xs text-slate-500">
                      {t('layout.noTasksToday')}
                    </p>
                  ) : (
                    <div className="max-h-40 space-y-1.5 overflow-y-auto">
                      {todayTasks.slice(0, 6).map(item => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleTask(item.id)}
                          className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        >
                          {item.completed ? (
                            <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                          ) : (
                            <Circle size={16} className="shrink-0 text-slate-400" />
                          )}
                          <span
                            className={`flex-1 truncate text-xs font-medium ${
                              item.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {item.title}
                          </span>
                          {item.time && (
                            <span className="font-mono text-[11px] tabular-nums text-slate-400">{item.time}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {habitsEnabled && habits.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-300">{t('layout.habitsToday')}</p>
                    <div className="grid grid-cols-2 gap-2">
                      {habits.map(h => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => toggleHabit(h.id)}
                          className={`flex min-h-[42px] items-center gap-2 rounded-xl border p-2 text-left transition-colors ${
                            h.completedToday
                              ? 'border-blue-300 bg-blue-50/70 dark:border-blue-800 dark:bg-blue-950/40'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <span className="text-base">{h.icon}</span>
                          <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                            {h.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {commandTab === 'feedback' && (
              <div className="space-y-4">
                <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5">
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
                          className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? 'bg-blue-600 text-white'
                              : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <KindIcon size={13} />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={fbArea}
                      onChange={e => setFbArea(e.target.value)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none"
                    >
                      {feedbackAreas.map(area => (
                        <option key={area.id} value={area.id}>
                          {t('layout.feedbackAreaPrefix', { area: area.label })}
                        </option>
                      ))}
                    </select>
                    <input
                      value={fbTitle}
                      onChange={e => setFbTitle(e.target.value)}
                      placeholder={t('layout.feedbackSubjectPh')}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 outline-none"
                    />
                  </div>
                  <textarea
                    value={fbMessage}
                    onChange={e => setFbMessage(e.target.value)}
                    placeholder={t('layout.feedbackDetailPh')}
                    rows={3}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 outline-none resize-none"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleSubmitFeedback}
                      className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                    >
                      {t('layout.feedbackSaveBtn')}
                    </button>
                    {fbJustSaved && (
                      <span className="text-xs font-medium text-emerald-600">{t('layout.feedbackSavedInline')}</span>
                    )}
                  </div>
                </div>

                {feedbackEntries.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex gap-1">
                        {(['all', 'open', 'resolved'] as const).map(f => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setFbFilter(f)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                              fbFilter === f
                                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                                : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
                            }`}
                          >
                            {f === 'all' ? t('common.all') : f === 'open' ? t('feedback.statusOpen') : t('feedback.statusResolved')}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyFeedbackReport}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        {fbCopied ? <Check size={13} /> : <Copy size={13} />}
                        <span>{fbCopied ? t('common.copied') : t('layout.feedbackCopyBtn')}</span>
                      </button>
                    </div>
                    <div className="max-h-44 space-y-1.5 overflow-y-auto">
                      {filteredFeedback.map((entry: FeedbackEntry) => (
                        <div
                          key={entry.id}
                          className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className={`font-medium ${entry.resolved ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                              {entry.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {entry.area} · {entry.message}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleFeedbackResolved(entry.id)}
                              className="rounded px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              {entry.resolved ? t('common.reopen') : t('common.done')}
                            </button>
                            <button
                              type="button"
                              onClick={() => removeFeedback(entry.id)}
                              className="rounded p-1 text-slate-400 hover:text-red-600"
                              aria-label={t('common.delete')}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setCreateAction(null)}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                <ArrowLeft size={14} /> {t('common.back')}
              </button>
              {createAction && (
                <button
                  type="button"
                  onClick={() => {
                    const focusMap: Record<Exclude<CreateAction, null>, CoPlanFocusArea> = {
                      task: 'task',
                      goal: 'goal',
                      habit: 'habit',
                      transaction: 'finance',
                      note: 'general',
                    };
                    const draftSeed =
                      createAction === 'task'
                        ? task.title
                        : createAction === 'goal'
                          ? goal.title
                          : createAction === 'habit'
                            ? habit.name
                            : createAction === 'transaction'
                              ? transaction.title
                              : noteForm.title || noteForm.content;
                    const focus = focusMap[createAction];
                    closeCreate();
                    openAiAssistant({ tab: 'co-plan', focus, seedPrompt: draftSeed.trim() });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 px-2.5 py-1 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100/80 dark:hover:bg-blue-950/50 transition-colors"
                >
                  <Sparkles size={12} />
                  <span>{isUk ? 'Спланувати через діалог з ШІ' : 'Co-plan with AI questions'}</span>
                </button>
              )}
            </div>

            {createAction === 'task' && (
              <div className="space-y-3">
                <input
                  autoFocus
                  value={task.title}
                  onChange={e => setTask(c => ({ ...c, title: e.target.value }))}
                  placeholder={t('dashboard.task_title')}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                />

                <div>
                  <p className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                    {isUk ? 'Куди додати' : 'Where to place'}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                    {([
                      { id: 'inbox', label: isUk ? 'Вхідні (Inbox)' : 'Inbox' },
                      { id: 'today', label: t('nav.today') },
                      { id: 'date', label: isUk ? 'Вибрати дату' : 'Pick date' },
                    ] as const).map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTask(c => ({ ...c, placement: opt.id }))}
                        className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                          task.placement === opt.id
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {task.placement === 'date' && (
                  <input
                    type="date"
                    value={task.date}
                    onChange={e => setTask(c => ({ ...c, date: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none"
                  />
                )}

                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={task.priority}
                    onChange={e => setTask(c => ({ ...c, priority: e.target.value as 'High' | 'Medium' | 'Low' }))}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 outline-none"
                  >
                    <option value="High">{t('common.high')}</option>
                    <option value="Medium">{t('common.medium')}</option>
                    <option value="Low">{t('common.low')}</option>
                  </select>
                  <input
                    type="time"
                    value={task.time}
                    onChange={e => setTask(c => ({ ...c, time: e.target.value }))}
                    placeholder={t('planner.startTime')}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 outline-none"
                  />
                  <select
                    value={task.duration}
                    onChange={e => setTask(c => ({ ...c, duration: Number(e.target.value) }))}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 outline-none"
                  >
                    {[15, 30, 45, 60, 90, 120].map(m => (
                      <option key={m} value={m}>{m} {t('common.min')}</option>
                    ))}
                  </select>
                </div>

                {goalsEnabled && strategicGoals.length > 0 && (
                  <select
                    value={task.goalId}
                    onChange={e => setTask(c => ({ ...c, goalId: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 outline-none"
                  >
                    <option value="">{t('hub.noGoalOption')}</option>
                    {strategicGoals.map(g => (
                      <option key={g.id} value={g.id}>{g.title}</option>
                    ))}
                  </select>
                )}

                <textarea
                  value={task.desc}
                  onChange={e => setTask(c => ({ ...c, desc: e.target.value }))}
                  placeholder={t('planner.details')}
                  rows={2}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none resize-none"
                />
              </div>
            )}

            {createAction === 'note' && (
              <div className="space-y-3">
                <input
                  autoFocus
                  value={noteForm.title}
                  onChange={e => setNoteForm(c => ({ ...c, title: e.target.value }))}
                  placeholder={isUk ? 'Заголовок нотатки' : 'Note title'}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100 outline-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={noteForm.category}
                    onChange={e => setNoteForm(c => ({ ...c, category: e.target.value as NoteCategory }))}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 outline-none"
                  >
                    {NOTE_CATEGORIES.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                  <input
                    value={noteForm.tagsText}
                    onChange={e => setNoteForm(c => ({ ...c, tagsText: e.target.value }))}
                    placeholder={isUk ? 'Теги через кому' : 'Tags (comma separated)'}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
                <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-3">
                  <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    {isUk
                      ? 'Прив’язка (опційно — залиште пустим, щоб створити окрему нотатку)'
                      : 'Optional link (leave empty to keep as a standalone note)'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {goalsEnabled && (
                      <select
                        value={noteForm.goalId}
                        onChange={e => setNoteForm(c => ({ ...c, goalId: e.target.value }))}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs text-slate-900 dark:text-slate-100 outline-none"
                      >
                        <option value="">{isUk ? 'Ціль (опційно)' : 'Goal (optional)'}</option>
                        {strategicGoals.map(g => (
                          <option key={g.id} value={g.id}>{g.title}</option>
                        ))}
                      </select>
                    )}
                    <select
                      value={noteForm.taskId}
                      onChange={e => setNoteForm(c => ({ ...c, taskId: e.target.value }))}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs text-slate-900 dark:text-slate-100 outline-none"
                    >
                      <option value="">{isUk ? 'Задача (опційно)' : 'Task (optional)'}</option>
                      {tasks.filter(tk => !tk.completed).slice(0, 30).map(tk => (
                        <option key={tk.id} value={tk.id}>
                          {tk.title}{tk.date ? ` · ${tk.date}` : ' · Inbox'}
                        </option>
                      ))}
                    </select>
                    <select
                      value={noteForm.eventId}
                      onChange={e => setNoteForm(c => ({ ...c, eventId: e.target.value }))}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs text-slate-900 dark:text-slate-100 outline-none"
                    >
                      <option value="">{isUk ? 'План / подія (опційно)' : 'Plan / event (optional)'}</option>
                      {calendarEvents.slice(0, 30).map(ev => (
                        <option key={ev.id} value={ev.id}>
                          {ev.title} · {ev.date}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <textarea
                  value={noteForm.content}
                  onChange={e => setNoteForm(c => ({ ...c, content: e.target.value }))}
                  placeholder={isUk ? 'Запишіть думку, конспект або рішення...' : 'Write your thought, summary, or decision...'}
                  rows={4}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100 outline-none resize-none"
                />
              </div>
            )}

            {createAction === 'habit' && (
              <div className="space-y-3">
                <input
                  autoFocus
                  value={habit.name}
                  onChange={e => setHabit(c => ({ ...c, name: e.target.value }))}
                  placeholder={t('dashboard.habit_placeholder')}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100 outline-none"
                />
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                  {([
                    { id: 'daily', label: isUk ? 'Щодня' : 'Daily' },
                    { id: 'weekly_target', label: isUk ? 'N / тиждень' : 'N / week' },
                    { id: 'selected_days', label: isUk ? 'Дні тижня' : 'Specific days' },
                  ] as const).map(s => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setHabit(c => ({ ...c, scheduleType: s.id }))}
                      className={`rounded-lg py-1.5 text-xs font-medium ${
                        habit.scheduleType === s.id
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                {habit.scheduleType === 'weekly_target' && (
                  <label className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>{isUk ? 'Разів на тиждень' : 'Times per week'}</span>
                    <input
                      type="number"
                      min={1}
                      max={7}
                      value={habit.weeklyTarget}
                      onChange={e => setHabit(c => ({ ...c, weeklyTarget: Math.max(1, Math.min(7, Number(e.target.value) || 1)) }))}
                      className="w-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-center font-mono"
                    />
                  </label>
                )}
                {habit.scheduleType === 'selected_days' && (
                  <div className="grid grid-cols-7 gap-1">
                    {[
                      { d: 1, l: isUk ? 'Пн' : 'M' },
                      { d: 2, l: isUk ? 'Вт' : 'T' },
                      { d: 3, l: isUk ? 'Ср' : 'W' },
                      { d: 4, l: isUk ? 'Чт' : 'T' },
                      { d: 5, l: isUk ? 'Пт' : 'F' },
                      { d: 6, l: isUk ? 'Сб' : 'S' },
                      { d: 0, l: isUk ? 'Нд' : 'S' },
                    ].map(item => {
                      const active = habit.daysOfWeek.includes(item.d);
                      return (
                        <button
                          key={item.d}
                          type="button"
                          onClick={() =>
                            setHabit(c => ({
                              ...c,
                              daysOfWeek: active
                                ? c.daysOfWeek.filter(x => x !== item.d)
                                : [...c.daysOfWeek, item.d],
                            }))
                          }
                          className={`rounded-lg py-2 text-xs font-medium ${
                            active
                              ? 'bg-blue-600 text-white'
                              : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {item.l}
                        </button>
                      );
                    })}
                  </div>
                )}
                <EmojiPicker value={habit.icon} onChange={icon => setHabit(c => ({ ...c, icon }))} />
              </div>
            )}

            {createAction === 'transaction' && (
              <div className="space-y-3">
                {fopEnabled && (
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                    <button
                      type="button"
                      onClick={() => setTransaction(c => ({ ...c, scope: 'personal', isFopIncome: false, accountId: '', category: '' }))}
                      className={`rounded-lg py-1.5 text-xs font-medium ${
                        transaction.scope === 'personal'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {t('mode.personal')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTransaction(c => ({ ...c, scope: 'fop', isFopIncome: c.type === 'income', accountId: '', category: '' }))}
                      className={`rounded-lg py-1.5 text-xs font-medium ${
                        transaction.scope === 'fop'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {t('mode.fop')}
                    </button>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTransaction(c => ({ ...c, type: 'expense', category: '', isFopIncome: false }))}
                    className={`rounded-xl py-2.5 text-xs font-medium ${
                      transaction.type === 'expense'
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t('quickCreate.expense')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransaction(c => ({ ...c, type: 'income', category: '', isFopIncome: c.scope === 'fop' }))}
                    className={`rounded-xl py-2.5 text-xs font-medium ${
                      transaction.type === 'income'
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t('quickCreate.income')}
                  </button>
                </div>
                <input
                  autoFocus
                  value={transaction.title}
                  onChange={e => setTransaction(c => ({ ...c, title: e.target.value }))}
                  placeholder={t('finance.title_label')}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100 outline-none"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    min="0"
                    value={transaction.amount}
                    onChange={e => setTransaction(c => ({ ...c, amount: e.target.value }))}
                    placeholder={t('finance.amount')}
                    className="col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 outline-none"
                  />
                  <select
                    value={transaction.currency}
                    onChange={e => setTransaction(c => ({ ...c, currency: e.target.value as CurrencyCode }))}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs font-medium text-slate-900 dark:text-slate-100 outline-none"
                  >
                    {(['UAH', 'USD', 'EUR', 'PLN', 'GBP'] as CurrencyCode[]).map(cur => (
                      <option key={cur} value={cur}>{cur}</option>
                    ))}
                  </select>
                </div>
                <select
                  value={transaction.category}
                  onChange={e => setTransaction(c => ({ ...c, category: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100 outline-none"
                >
                  <option value="">{t('layout.chooseCat')}</option>
                  {budgetCategories
                    .filter(c => (c.type || 'expense') === transaction.type && matchesCategoryScope(c, transaction.scope))
                    .map(c => (
                      <option key={c.id} value={c.name}>
                        {c.emoji} {translateBuiltInCategory(c.name, t)}
                      </option>
                    ))}
                </select>
                {financeAccounts.filter(a => getAccountScope(a) === transaction.scope).length > 0 && (
                  <select
                    value={transaction.accountId}
                    onChange={e => {
                      const val = e.target.value;
                      const acc = financeAccounts.find(a => String(a.id) === val);
                      setTransaction(c => ({ ...c, accountId: val, currency: acc ? acc.currency : c.currency }));
                    }}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100 outline-none"
                  >
                    <option value="">{t('layout.noAccount')}</option>
                    {financeAccounts
                      .filter(a => getAccountScope(a) === transaction.scope)
                      .map(a => (
                        <option key={a.id} value={String(a.id)}>
                          {a.name} ({a.currency})
                        </option>
                      ))}
                  </select>
                )}
              </div>
            )}

            {createAction === 'goal' && (
              <div className="space-y-3">
                <input
                  autoFocus
                  value={goal.title}
                  onChange={e => setGoal(c => ({ ...c, title: e.target.value }))}
                  placeholder={t('strategy.obj_name')}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100 outline-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={goal.lifeAreaId}
                    onChange={e => setGoal(c => ({ ...c, lifeAreaId: e.target.value }))}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 outline-none"
                  >
                    {lifeAreas.map(a => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                  <input
                    type="month"
                    value={goal.deadline}
                    onChange={e => setGoal(c => ({ ...c, deadline: e.target.value }))}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
                <input
                  value={goal.desiredResult}
                  onChange={e => setGoal(c => ({ ...c, desiredResult: e.target.value }))}
                  placeholder={isUk ? 'Бажаний результат (як зрозумієте, що досягли)' : 'Desired outcome'}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 outline-none"
                />
                <input
                  value={goal.nextAction}
                  onChange={e => setGoal(c => ({ ...c, nextAction: e.target.value }))}
                  placeholder={isUk ? 'Наступна конкретна дія' : 'Immediate Next Action'}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 outline-none"
                />
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={goal.isWeeklyActive}
                    onChange={e => setGoal(c => ({ ...c, isWeeklyActive: e.target.checked }))}
                  />
                  <span>{isUk ? 'Зробити активною ціллю тижня' : 'Mark as weekly active goal'}</span>
                </label>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{t('layout.goalStepsOptional')}</span>
                    <button
                      type="button"
                      onClick={() => setGoalSteps(c => [...c, { title: '', deadline: '', comment: '' }])}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      + {t('common.add')}
                    </button>
                  </div>
                  {goalSteps.map((stepItem, i) => (
                    <input
                      key={i}
                      value={stepItem.title}
                      onChange={e =>
                        setGoalSteps(c => c.map((s, idx) => (idx === i ? { ...s, title: e.target.value } : s)))
                      }
                      placeholder={t('layout.goalStepTitlePh', { num: i + 1 })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs text-slate-900 dark:text-slate-100 outline-none"
                    />
                  ))}
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      {isUk ? 'Задачі цілі (потраплять у беклог без нав’язаної дати)' : 'Goal tasks (saved to Inbox unless dated)'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setGoalTasks(c => [...c, { title: '', deadline: '' }])}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      + {t('common.add')}
                    </button>
                  </div>
                  {goalTasks.map((gt, i) => (
                    <div key={i} className="flex gap-2">
                      <input
                        value={gt.title}
                        onChange={e =>
                          setGoalTasks(c => c.map((x, idx) => (idx === i ? { ...x, title: e.target.value } : x)))
                        }
                        placeholder={t('layout.taskPh', { num: i + 1 })}
                        className="min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs text-slate-900 dark:text-slate-100 outline-none"
                      />
                      <input
                        type="date"
                        value={gt.deadline}
                        onChange={e =>
                          setGoalTasks(c => c.map((x, idx) => (idx === i ? { ...x, deadline: e.target.value } : x)))
                        }
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs text-slate-900 dark:text-slate-100 outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={saveQuickAction}
              className="w-full rounded-xl bg-blue-600 py-3 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
            >
              {t('common.save')}
            </button>
          </div>
        )}
      </Modal>

      <AIAssistantModal
        isOpen={aiOpen}
        onClose={() => setAiOpen(false)}
        initialTab={aiModalTab}
        initialFocus={aiModalFocus}
        seedPrompt={aiSeedPrompt}
      />
      <CommandSearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onOpenAi={() => {
          setSearchOpen(false);
          openDefaultAi();
        }}
      />
    </div>
  );
}
