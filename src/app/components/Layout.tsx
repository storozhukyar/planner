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
  Receipt,
  ReceiptText,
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
  Mic,
  MicOff,
  Search,
  MoreHorizontal,
  X,
  ChevronRight,
  Sun,
  Moon,
} from 'lucide-react';
import { format } from 'date-fns';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Modal } from './Modal';
import { AIAssistantModal, type AIAssistantTab } from './AIAssistantModal';
import { DictateNoteModal } from './DictateNoteModal';
import type { CoPlanFocusArea } from '../ai/nexosAi';
import { NexosLogo } from './NexosLogo';
import { SyncStatusBadge } from './SyncStatusBadge';
import { CommandSearchModal } from './CommandSearchModal';
import { EmojiPicker } from './EmojiPicker';
import { ThemeCustomizerPopover } from './ThemeCustomizerPopover';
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
  isModuleEnabled,
  isModuleVisibleInNav,
  type LifeAreaId,
} from '../utils/evolution';
import { NOTE_CATEGORIES, type NoteCategory } from '../utils/notes';
import {
  getAccountScope,
  getTransactionScope,
  matchesCategoryScope,
  matchesGoalScope,
  toUahAmount,
} from '../utils/fop';
import { useVoiceDictation } from '../utils/speechDictation';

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
    isDarkMode,
    toggleDarkMode,
  } = useAppContext();
  const { t, language, dateLocale } = useLanguage();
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
    scope: 'personal' as const,
    isFopIncome: false,
  });
  const [goal, setGoal] = useState({
    title: '',
    lifeAreaId: 'personal_growth' as LifeAreaId,
    desiredResult: '',
    nextAction: '',
    deadline: '',
    isWeeklyActive: true,
    scope: 'personal' as const,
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

  const notesEnabled = isModuleEnabled(evolution, 'notes');
  const goalsEnabled = isModuleEnabled(evolution, 'goals');
  const habitsEnabled = isModuleEnabled(evolution, 'habits');
  const financeEnabled = isModuleEnabled(evolution, 'finance');

  const [quickDictateAiOpen, setQuickDictateAiOpen] = useState(false);

  const quickNoteDictation = useVoiceDictation({
    language,
    onFinalChunk: chunk => {
      setNoteForm(c => ({
        ...c,
        content: c.content.trim() ? `${c.content.trim()} ${chunk}` : chunk,
      }));
    },
    onError: code => {
      if (code === 'unsupported') {
        toast.error(isUk ? 'Диктування не підтримується у цьому браузері' : 'Speech recognition unsupported');
      } else if (code === 'not-allowed' || code === 'service-not-allowed') {
        toast.error(isUk ? 'Доступ до мікрофона заборонено' : 'Microphone permission denied');
      }
    },
  });

  const todayTasks = useMemo(() => tasks.filter(item => item.date === today), [tasks, today]);
  const inboxCount = useMemo(() => tasks.filter(item => !item.date && !item.completed).length, [tasks]);
  const pendingTodayCount = useMemo(() => todayTasks.filter(item => !item.completed).length, [todayTasks]);

  const scopedQuickAccounts = useMemo(
    () => financeAccounts.filter(a => getAccountScope(a) === 'personal'),
    [financeAccounts]
  );

  const operatingUahNet = useMemo(() => {
    const uahTx = transactions.filter(
      tx => !isInternalTransfer(tx) && getTransactionScope(tx, financeAccounts) === 'personal'
    );
    const inc = uahTx
      .filter(tx => tx.type === 'income')
      .reduce((s, tx) => s + toUahAmount(tx.amount, tx.currency, userProfile.fopConfig?.fxRates), 0);
    const exp = uahTx
      .filter(tx => tx.type === 'expense')
      .reduce((s, tx) => s + toUahAmount(tx.amount, tx.currency, userProfile.fopConfig?.fxRates), 0);
    return Math.round(inc - exp);
  }, [transactions, financeAccounts, userProfile.fopConfig?.fxRates]);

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
    const items: {
      id: string;
      to: string;
      icon: ReactNode;
      label: string;
      meta?: string;
      sidebarIconClass: string;
      mobileIconClass: string;
    }[] = [
      {
        id: 'today',
        to: '/',
        icon: <LayoutDashboard size={18} strokeWidth={1.9} />,
        label: t('nav.today'),
        meta: pendingTodayCount > 0 ? String(pendingTodayCount) : undefined,
        sidebarIconClass: 'text-sky-400',
        mobileIconClass: 'text-sky-600 dark:text-sky-400',
      },
      {
        id: 'planner',
        to: '/planner',
        icon: <CalendarDays size={18} strokeWidth={1.9} />,
        label: t('nav.planner'),
        meta: inboxCount > 0 ? String(inboxCount) : undefined,
        sidebarIconClass: 'text-indigo-400',
        mobileIconClass: 'text-indigo-600 dark:text-indigo-400',
      },
    ];

    if (isModuleVisibleInNav(evolution, 'notes')) {
      items.push({
        id: 'notes',
        to: '/notes',
        icon: <FileText size={18} strokeWidth={1.9} />,
        label: t('nav.notes'),
        meta: notes.filter(n => !n.isArchived).length > 0 ? String(notes.filter(n => !n.isArchived).length) : undefined,
        sidebarIconClass: 'text-amber-400',
        mobileIconClass: 'text-amber-600 dark:text-amber-400',
      });
    }

    if (isModuleVisibleInNav(evolution, 'goals')) {
      items.push({
        id: 'goals',
        to: '/strategy',
        icon: <Target size={18} strokeWidth={1.9} />,
        label: t('nav.goals'),
        sidebarIconClass: 'text-violet-400',
        mobileIconClass: 'text-violet-600 dark:text-violet-400',
      });
    }

    if (isModuleVisibleInNav(evolution, 'finance')) {
      items.push({
        id: 'finance',
        to: '/finance',
        icon: <Wallet size={18} strokeWidth={1.9} />,
        label: t('nav.finance'),
        sidebarIconClass: 'text-emerald-400',
        mobileIconClass: 'text-emerald-600 dark:text-emerald-400',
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
        sidebarIconClass: 'text-teal-400',
        mobileIconClass: 'text-teal-600 dark:text-teal-400',
      });
    }

    return items;
  }, [evolution, t, pendingTodayCount, inboxCount, notes]);

  // Mobile bottom bar stays strict max 4 primary tabs + 1 "More" button
  const mobilePrimaryTabs = navItems.slice(0, 4);
  const mobileOverflowNav = navItems.slice(4);

  const closeCreate = () => {
    quickNoteDictation.stop();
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
      addTransaction({
        title: transaction.title.trim(),
        amount: Number(transaction.amount),
        type: transaction.type,
        category:
          transaction.category ||
          (transaction.type === 'income' ? 'Інший дохід' : 'Без категорії'),
        date: todayDate,
        currency: transaction.currency || acc?.currency || 'UAH',
        accountId: acc?.id,
        goalId: transaction.goalId ? Number(transaction.goalId) : undefined,
        scope: 'personal',
        isFopIncome: false,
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
        scope: 'personal',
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
    const defaultCat =
      budgetCategories.find(c => (c.type || 'expense') === fastTxType && matchesCategoryScope(c, 'personal'))?.name ||
      (fastTxType === 'income' ? 'Інший дохід' : 'Без категорії');
    addTransaction({
      title: fastTxTitle.trim(),
      amount,
      type: fastTxType,
      category: defaultCat,
      date: today,
      currency: fastTxCurrency || acc?.currency || 'UAH',
      accountId: acc?.id,
      scope: 'personal',
      isFopIncome: false,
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

  const activeRouteLabel = useMemo(() => {
    const matched = navItems.find(item =>
      item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
    );
    if (matched) return matched.label;
    if (location.pathname.startsWith('/settings')) return t('nav.settings');
    if (location.pathname.startsWith('/notifications')) return t('notif.title');
    if (location.pathname.startsWith('/history')) return t('history.title');
    if (location.pathname.startsWith('/evolution')) return isUk ? 'Шлях розвитку' : 'Evolution';
    return 'NEXOS';
  }, [navItems, location.pathname, t, isUk]);

  const topBarDateLabel = useMemo(
    () => format(new Date(), 'EEEEEE, d MMMM', { locale: dateLocale }),
    [dateLocale]
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
      {/* Desktop / Tablet Left Sidebar */}
      <aside className="hidden md:flex md:w-56 lg:w-64 md:flex-col md:border-r md:border-sidebar-border md:bg-sidebar md:text-sidebar-foreground md:p-3.5 shrink-0 transition-colors">
        {/* Brand Wordmark + Tagline */}
        <div className="mb-4 flex items-center justify-between gap-2 px-1.5 pt-0.5">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 min-w-0 text-left whitespace-nowrap shrink-0"
          >
            <NexosLogo size={28} />
            <div className="min-w-0">
              <span className="block text-sm font-bold tracking-wider text-sidebar-foreground whitespace-nowrap leading-tight">
                NEXOS
              </span>
              <span className="hidden lg:block text-[10px] text-sidebar-muted-foreground leading-tight mt-0.5">
                {isUk ? 'Плануй. Розвивайся. Живи.' : 'Plan. Grow. Live.'}
              </span>
            </div>
          </button>
          <SyncStatusBadge compact />
        </div>

        {/* Quick Actions */}
        <div className="mb-4 space-y-1.5">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => openQuickCreate(null, 'create')}
              className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover whitespace-nowrap shrink-0"
            >
              <Plus size={14} />
              <span>{t('common.add')}</span>
            </button>
            <button
              type="button"
              onClick={openDefaultAi}
              title={t('nav.ai')}
              aria-label={t('nav.ai')}
              className="flex h-9 items-center justify-center gap-1 rounded-xl border border-sidebar-border bg-sidebar-foreground/5 px-2.5 text-xs font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-foreground/10 shrink-0"
            >
              <Sparkles size={14} className="text-violet-300" />
              <span className="hidden lg:inline">{t('layout.aiShort')}</span>
            </button>
          </div>
        </div>

        {/* Main Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Main Navigation">
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-[13px] transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold shadow-sm'
                    : 'font-medium text-sidebar-muted-foreground hover:bg-sidebar-foreground/8 hover:text-sidebar-foreground'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className={isActive ? 'text-sidebar-accent-foreground' : item.sidebarIconClass}>
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.meta && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono font-semibold tabular-nums ${
                        isActive
                          ? 'bg-sidebar-accent-foreground/20 text-sidebar-accent-foreground'
                          : 'bg-sidebar-foreground/10 text-sidebar-foreground/85'
                      }`}
                    >
                      {item.meta}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer System Links */}
        <div className="space-y-1 border-t border-sidebar-border pt-3">
          <button
            type="button"
            onClick={() => navigate('/history')}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-sidebar-muted-foreground hover:bg-sidebar-foreground/8 hover:text-sidebar-foreground transition-colors"
          >
            <HistoryIcon size={16} className="text-cyan-400" />
            <span className="truncate">{t('history.title')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-sidebar-foreground/8"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sidebar-foreground/15 text-xs font-semibold text-sidebar-foreground">
              {userProfile.avatar ? (
                <img src={userProfile.avatar} alt={t('settings.avatar')} className="h-full w-full object-cover" />
              ) : (
                userProfile.firstName.charAt(0)
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-sidebar-foreground">
                {userProfile.firstName} {userProfile.lastName}
              </p>
              <p className="truncate text-[11px] text-sidebar-muted-foreground">{t('nav.settings')}</p>
            </div>
            <ChevronRight size={14} className="text-sidebar-muted-foreground shrink-0" />
          </button>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <main className="min-w-0 flex-1 flex flex-col overflow-y-auto overflow-x-hidden pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:pb-8">
        {/* Desktop & Tablet Clean Top Bar */}
        <header className="sticky top-0 z-20 hidden h-14 items-center justify-between gap-4 border-b border-border bg-card/90 px-6 lg:px-8 backdrop-blur-md md:flex shrink-0">
          {/* Interactive Search Bar Trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-9 w-full max-w-sm items-center justify-between gap-2 rounded-xl border border-border bg-muted/45 px-3 text-xs text-muted-foreground hover:bg-muted/75 hover:text-foreground transition-colors"
          >
            <span className="flex items-center gap-2 truncate">
              <Search size={14} className="shrink-0" />
              <span className="truncate">{isUk ? 'Пошук...' : 'Search...'}</span>
            </span>
            <span className="hidden lg:inline rounded border border-border bg-card px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
              ⌘K
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeCustomizerPopover />
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={isDarkMode ? (isUk ? 'Світла тема' : 'Light mode') : (isUk ? 'Темна тема' : 'Dark mode')}
              title={isDarkMode ? (isUk ? 'Світла тема' : 'Light mode') : (isUk ? 'Темна тема' : 'Dark mode')}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors"
            >
              {isDarkMode ? <Sun size={15} className="text-amber-400" /> : <Moon size={15} className="text-indigo-500" />}
            </button>
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              aria-label={t('notif.title')}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors"
            >
              <Bell size={15} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate('/planner')}
              className="hidden lg:inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors capitalize whitespace-nowrap"
            >
              <CalendarDays size={14} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>{topBarDateLabel}</span>
            </button>
          </div>
        </header>

        {/* Mobile Top Bar (compact <= 54px, fits 360px+ without overflow) */}
        <header className="sticky top-0 z-30 flex h-[54px] items-center justify-between gap-1.5 border-b border-border bg-card/95 px-3 backdrop-blur-md md:hidden shrink-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-1.5 min-w-0 whitespace-nowrap shrink-0"
          >
            <NexosLogo size={24} />
            <span className="hidden min-[350px]:inline text-sm font-bold tracking-wider text-foreground">NEXOS</span>
          </button>

          <div className="flex items-center gap-1.5 min-w-0 shrink-0">
            <SyncStatusBadge compact />
            <ThemeCustomizerPopover compact />
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t('cmdk.openBtn')}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground"
            >
              <Search size={15} />
            </button>
            <button
              type="button"
              onClick={openDefaultAi}
              aria-label={t('nav.ai')}
              className="flex h-9 items-center justify-center gap-1 rounded-xl border border-border bg-card px-2 min-[410px]:px-2.5 text-xs font-medium text-foreground whitespace-nowrap"
            >
              <Sparkles size={14} className="text-violet-600 dark:text-violet-400 shrink-0" />
              <span className="hidden min-[410px]:inline">{t('layout.aiShort')}</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickCreate(null, 'create')}
              aria-label={t('common.add')}
              className="flex h-9 items-center justify-center gap-1 rounded-xl bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary-hover whitespace-nowrap"
            >
              <Plus size={14} className="shrink-0" />
              <span className="hidden min-[410px]:inline">{t('common.add')}</span>
            </button>
          </div>
        </header>

        <div className={`mx-auto w-full min-w-0 flex-1 ${maxContainerWidth}`}>
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Tab Bar (max 4 primary + More sheet) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="mx-auto flex h-[58px] max-w-lg items-center justify-around px-1">
          {mobilePrimaryTabs.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap min-w-0 ${
                  isActive ? 'text-primary-ink font-semibold' : 'text-muted-foreground'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={isActive ? 'text-primary-ink' : item.mobileIconClass}>
                    {item.icon}
                  </span>
                  <span className="max-w-[72px] truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => setMoreSheetOpen(true)}
            className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
              moreSheetOpen ? 'text-primary-ink font-semibold' : 'text-muted-foreground'
            }`}
          >
            <MoreHorizontal size={18} strokeWidth={1.9} />
            <span>{t('nav.more')}</span>
            {unreadCount > 0 && (
              <span className="absolute top-1 right-4 h-2 w-2 rounded-full bg-destructive" aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {/* Mobile Slide-Up More Sheet */}
      {moreSheetOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-background/70 backdrop-blur-xs"
            onClick={() => setMoreSheetOpen(false)}
          />
          <div className="absolute bottom-0 left-0 right-0 rounded-t-2xl border-t border-border bg-card p-4 pb-safe shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold text-foreground">
                {t('nav.more')}
              </span>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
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
                  className="flex w-full items-center justify-between rounded-xl border border-border px-3.5 py-2.5 text-sm font-medium text-foreground hover:bg-muted/60"
                >
                  <span className="flex items-center gap-2.5">
                    <span className={item.mobileIconClass}>{item.icon}</span>
                    <span>{item.label}</span>
                  </span>
                  <ChevronRight size={15} className="text-muted-foreground" />
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  navigate('/notifications');
                }}
                className="flex w-full items-center justify-between rounded-xl border border-border px-3.5 py-2.5 text-sm font-medium text-foreground hover:bg-muted/60"
              >
                <span className="flex items-center gap-2.5">
                  <Bell size={18} className="text-rose-600 dark:text-rose-400" />
                  <span>{t('notif.title')}</span>
                </span>
                {unreadCount > 0 && (
                  <span className="font-mono text-xs font-semibold text-rose-600 dark:text-rose-400">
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
                className="flex w-full items-center justify-between rounded-xl border border-border px-3.5 py-2.5 text-sm font-medium text-foreground hover:bg-muted/60"
              >
                <span className="flex items-center gap-2.5">
                  <HistoryIcon size={18} className="text-cyan-600 dark:text-cyan-400" />
                  <span>{t('history.title')}</span>
                </span>
                <ChevronRight size={15} className="text-muted-foreground" />
              </button>

              <button
                type="button"
                onClick={toggleDarkMode}
                className="flex w-full items-center justify-between rounded-xl border border-border px-3.5 py-2.5 text-sm font-medium text-foreground hover:bg-muted/60"
              >
                <span className="flex items-center gap-2.5">
                  {isDarkMode ? (
                    <Sun size={18} className="text-amber-400" />
                  ) : (
                    <Moon size={18} className="text-indigo-500" />
                  )}
                  <span>
                    {isDarkMode
                      ? isUk
                        ? 'Світла тема'
                        : 'Light mode'
                      : isUk
                        ? 'Темна тема'
                        : 'Dark mode'}
                  </span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {isDarkMode ? (isUk ? 'Увімк.' : 'Dark') : isUk ? 'Світла' : 'Light'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  navigate('/settings');
                }}
                className="flex w-full items-center justify-between rounded-xl border border-border px-3.5 py-2.5 text-sm font-medium text-foreground hover:bg-muted/60"
              >
                <span className="flex items-center gap-2.5">
                  <SettingsIcon size={18} className="text-slate-600 dark:text-slate-300" />
                  <span>{t('nav.settings')}</span>
                </span>
                <ChevronRight size={15} className="text-muted-foreground" />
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
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
              <button
                type="button"
                onClick={() => setCommandTab('create')}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  commandTab === 'create'
                    ? 'bg-card text-card-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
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
                    ? 'bg-card text-card-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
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
                    ? 'bg-card text-card-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <MessageSquarePlus size={14} />
                <span className="truncate">{t('quick.feedback')}</span>
                {openFeedbackCount > 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-primary-ink">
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
                    className="flex items-center gap-3 rounded-xl border border-violet-500/30 bg-violet-500/10 p-3.5 text-left transition-colors hover:bg-violet-500/15"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white">
                      <Sparkles size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground">
                        {isUk ? 'Спланувати з ШІ' : 'AI Guided Co-Plan'}
                      </p>
                      <p className="text-xs text-muted-foreground">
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
                    className="flex items-center gap-3 rounded-xl border border-border bg-muted/50 p-3.5 text-left transition-colors hover:bg-muted"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-violet-500/25 bg-violet-500/12 text-violet-600 dark:text-violet-400">
                      <Sparkles size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground">{t('nav.ai')}</p>
                      <p className="text-xs text-muted-foreground">{t('layout.aiBannerDesc')}</p>
                    </div>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setCreateAction('task')}
                    className="rounded-xl border border-border p-3.5 text-left transition-colors hover:bg-muted/60"
                  >
                    <CheckSquare size={18} className="mb-2 text-sky-600 dark:text-sky-400" />
                    <p className="text-sm font-semibold text-foreground">{t('quickCreate.task')}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {isUk ? 'У Вхідні (Inbox) або на конкретний день' : 'To Inbox or a specific date'}
                    </p>
                  </button>

                  {notesEnabled && (
                    <button
                      type="button"
                      onClick={() => setCreateAction('note')}
                      className="rounded-xl border border-border p-3.5 text-left transition-colors hover:bg-muted/60"
                    >
                      <FileText size={18} className="mb-2 text-amber-600 dark:text-amber-400" />
                      <p className="text-sm font-semibold text-foreground">
                        {isUk ? 'Нотатка знань' : 'Knowledge Note'}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {isUk ? 'Думка, рішення, конспект чи прив’язка' : 'Thought, decision, reference, or link'}
                      </p>
                    </button>
                  )}

                  {goalsEnabled ? (
                    <button
                      type="button"
                      onClick={() => setCreateAction('goal')}
                      className="rounded-xl border border-border p-3.5 text-left transition-colors hover:bg-muted/60"
                    >
                      <Target size={18} className="mb-2 text-violet-600 dark:text-violet-400" />
                      <p className="text-sm font-semibold text-foreground">{t('quickCreate.goal')}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{t('layout.createGoalDesc')}</p>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        activateEvolutionModule('goals');
                        setCreateAction('goal');
                      }}
                      className="rounded-xl border border-dashed border-border p-3.5 text-left transition-colors hover:bg-muted/60"
                    >
                      <Target size={18} className="mb-2 text-violet-500/75" />
                      <p className="text-sm font-semibold text-foreground">
                        {t('quickCreate.goal')} · {isUk ? 'Активувати' : 'Enable'}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {isUk ? 'Натисніть, щоб увімкнути розділ зараз' : 'Click to enable this module now'}
                      </p>
                    </button>
                  )}

                  {habitsEnabled && (
                    <button
                      type="button"
                      onClick={() => setCreateAction('habit')}
                      className="rounded-xl border border-border p-3.5 text-left transition-colors hover:bg-muted/60"
                    >
                      <Repeat2 size={18} className="mb-2 text-teal-600 dark:text-teal-400" />
                      <p className="text-sm font-semibold text-foreground">{t('quickCreate.habit')}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{t('layout.createHabitDesc')}</p>
                    </button>
                  )}

                  {financeEnabled ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setCreateAction('transaction')}
                        className="rounded-xl border border-border p-3.5 text-left transition-colors hover:bg-muted/60"
                      >
                        <ReceiptText size={18} className="mb-2 text-emerald-600 dark:text-emerald-400" />
                        <p className="text-sm font-semibold text-foreground">{t('quickCreate.finance')}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{t('layout.createTxDesc')}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCreateOpen(false);
                          openAiAssistant({ tab: 'receipt' });
                        }}
                        className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-3.5 text-left transition-colors hover:bg-amber-500/14"
                      >
                        <Receipt size={18} className="mb-2 text-amber-600 dark:text-amber-400" />
                        <p className="text-sm font-semibold text-foreground">
                          {isUk ? 'Завантажити чек' : 'Upload receipt'}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {isUk ? 'Розпізнати фото чеку у витрати' : 'Scan receipt photo into expenses'}
                        </p>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        activateEvolutionModule('finance');
                        setCreateAction('transaction');
                      }}
                      className="rounded-xl border border-dashed border-border p-3.5 text-left transition-colors hover:bg-muted/60"
                    >
                      <ReceiptText size={18} className="mb-2 text-emerald-500/75" />
                      <p className="text-sm font-semibold text-foreground">
                        {t('quickCreate.finance')} · {isUk ? 'Активувати' : 'Enable'}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {isUk ? 'Натисніть, щоб увімкнути розділ зараз' : 'Click to enable this module now'}
                      </p>
                    </button>
                  )}
                </div>
              </div>
            )}

            {commandTab === 'control' && (
              <div className="space-y-4">
                {financeEnabled && (
                  <div className="rounded-xl border border-border bg-muted/50 p-3.5">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-foreground">
                        {t('layout.fastOpTitle')}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCreateOpen(false);
                            openAiAssistant({ tab: 'receipt' });
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/12 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 hover:opacity-90"
                        >
                          <Receipt size={11} />
                          <span>{isUk ? 'Чек по фото' : 'Receipt'}</span>
                        </button>
                        <span className="font-mono tabular-nums text-muted-foreground">
                          {formatMoney(operatingUahNet, 'UAH', language)}
                        </span>
                      </div>
                    </div>
                    <div className="mb-2 flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFastTxType('expense')}
                        className={`flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg py-1 text-xs font-medium transition-colors ${
                          fastTxType === 'expense'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'border border-border bg-card text-rose-600/80 dark:text-rose-400/80 hover:bg-rose-500/10'
                        }`}
                      >
                        <ArrowUpRight size={13} /> {t('quickCreate.expense')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setFastTxType('income')}
                        className={`flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg py-1 text-xs font-medium transition-colors ${
                          fastTxType === 'income'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'border border-border bg-card text-emerald-600/80 dark:text-emerald-400/80 hover:bg-emerald-500/10'
                        }`}
                      >
                        <ArrowDownRight size={13} /> {t('quickCreate.income')}
                      </button>
                    </div>
                    {scopedQuickAccounts.length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-2">
                        <select
                          value={fastTxAccountId}
                          onChange={e => {
                            const val = e.target.value;
                            setFastTxAccountId(val);
                            const acc = scopedQuickAccounts.find(a => String(a.id) === val);
                            if (acc) setFastTxCurrency(acc.currency);
                          }}
                          className="min-w-[140px] flex-1 rounded-lg border border-border bg-card px-2.5 py-2 text-xs text-foreground outline-none"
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
                          className="rounded-lg border border-border bg-card px-2 py-2 text-xs font-medium text-foreground outline-none"
                        >
                          {(['UAH', 'USD', 'EUR', 'PLN', 'GBP'] as CurrencyCode[]).map(cur => (
                            <option key={cur} value={cur}>{cur}</option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div className="flex flex-wrap sm:flex-nowrap gap-2">
                      <input
                        value={fastTxTitle}
                        onChange={e => setFastTxTitle(e.target.value)}
                        placeholder={t('layout.descShort')}
                        className="min-w-[140px] flex-1 rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground outline-none"
                      />
                      <input
                        type="number"
                        min="0"
                        value={fastTxAmount}
                        onChange={e => setFastTxAmount(e.target.value)}
                        placeholder={CURRENCY_META[fastTxCurrency].symbol}
                        className="w-24 rounded-lg border border-border bg-card px-2.5 py-2 text-xs font-mono tabular-nums text-foreground outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleFastTx}
                        className="min-h-[36px] rounded-lg bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary-hover shrink-0"
                      >
                        OK
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <p className="mb-2 text-xs font-semibold text-muted-foreground">
                    {t('layout.tasksTodayCount', {
                      done: todayTasks.filter(item => item.completed).length,
                      total: todayTasks.length,
                    })}
                  </p>
                  {todayTasks.length === 0 ? (
                    <p className="rounded-xl border border-border p-3 text-center text-xs text-muted-foreground">
                      {t('layout.noTasksToday')}
                    </p>
                  ) : (
                    <div className="max-h-40 space-y-1.5 overflow-y-auto">
                      {todayTasks.slice(0, 6).map(item => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleTask(item.id)}
                          className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl border border-border px-3 py-2 text-left hover:bg-muted/60"
                        >
                          {item.completed ? (
                            <CheckCircle2 size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Circle size={16} className="shrink-0 text-muted-foreground" />
                          )}
                          <span
                            className={`flex-1 truncate text-xs font-medium ${
                              item.completed ? 'line-through text-muted-foreground' : 'text-foreground'
                            }`}
                          >
                            {item.title}
                          </span>
                          {item.time && (
                            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{item.time}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {habitsEnabled && habits.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-semibold text-muted-foreground">{t('layout.habitsToday')}</p>
                    <div className="grid grid-cols-2 gap-2">
                      {habits.map(h => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => toggleHabit(h.id)}
                          className={`flex min-h-[42px] items-center gap-2 rounded-xl border p-2 text-left transition-colors ${
                            h.completedToday
                              ? 'border-emerald-500/40 bg-emerald-500/12'
                              : 'border-border hover:bg-muted/60'
                          }`}
                        >
                          <span className="text-base">{h.icon}</span>
                          <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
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
                <div className="space-y-3 rounded-xl border border-border p-3.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      { key: 'comment', label: t('feedback.typeComment'), icon: MessageCircle, activeCls: 'bg-sky-600 text-white' },
                      { key: 'suggestion', label: t('feedback.typeSuggestion'), icon: Lightbulb, activeCls: 'bg-amber-600 text-white' },
                      { key: 'bug', label: t('feedback.typeBug'), icon: Bug, activeCls: 'bg-rose-600 text-white' },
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
                              ? item.activeCls
                              : 'border border-border text-muted-foreground hover:text-foreground'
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
                      className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground outline-none"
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
                      className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground outline-none"
                    />
                  </div>
                  <textarea
                    value={fbMessage}
                    onChange={e => setFbMessage(e.target.value)}
                    placeholder={t('layout.feedbackDetailPh')}
                    rows={3}
                    className="w-full rounded-lg border border-border bg-card p-2.5 text-xs text-foreground outline-none resize-none"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleSubmitFeedback}
                      className="rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-hover"
                    >
                      {t('layout.feedbackSaveBtn')}
                    </button>
                    {fbJustSaved && (
                      <span className="text-xs font-medium text-primary-ink">{t('layout.feedbackSavedInline')}</span>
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
                                ? 'bg-primary text-primary-foreground'
                                : 'text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            {f === 'all' ? t('common.all') : f === 'open' ? t('feedback.statusOpen') : t('feedback.statusResolved')}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyFeedbackReport}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary-ink hover:underline"
                      >
                        {fbCopied ? <Check size={13} /> : <Copy size={13} />}
                        <span>{fbCopied ? t('common.copied') : t('layout.feedbackCopyBtn')}</span>
                      </button>
                    </div>
                    <div className="max-h-44 space-y-1.5 overflow-y-auto">
                      {filteredFeedback.map((entry: FeedbackEntry) => (
                        <div
                          key={entry.id}
                          className="flex items-start justify-between gap-2 rounded-lg border border-border p-2.5 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className={`font-medium ${entry.resolved ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                              {entry.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {entry.area} · {entry.message}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleFeedbackResolved(entry.id)}
                              className="rounded px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              {entry.resolved ? t('common.reopen') : t('common.done')}
                            </button>
                            <button
                              type="button"
                              onClick={() => removeFeedback(entry.id)}
                              className="rounded p-1 text-rose-600/80 dark:text-rose-400/85 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/12 transition-colors"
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
                className="inline-flex items-center gap-1 text-xs font-medium text-primary-ink hover:underline"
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
                  className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 bg-accent/80 px-2.5 py-1 text-xs font-medium text-accent-foreground hover:bg-accent transition-colors"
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
                  className="w-full rounded-xl border border-border bg-card p-3 text-sm text-foreground outline-none focus:border-primary"
                />

                <div>
                  <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                    {isUk ? 'Куди додати' : 'Where to place'}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-muted p-1">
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
                            ? 'bg-card text-card-foreground shadow-xs'
                            : 'text-muted-foreground hover:text-foreground'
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
                    className="w-full rounded-xl border border-border bg-card p-2.5 text-sm text-foreground outline-none"
                  />
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={task.priority}
                    onChange={e => setTask(c => ({ ...c, priority: e.target.value as 'High' | 'Medium' | 'Low' }))}
                    className="rounded-xl border border-border bg-card p-2.5 text-xs text-foreground outline-none"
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
                    className="rounded-xl border border-border bg-card p-2.5 text-xs text-foreground outline-none"
                  />
                  <select
                    value={task.duration}
                    onChange={e => setTask(c => ({ ...c, duration: Number(e.target.value) }))}
                    className="rounded-xl border border-border bg-card p-2.5 text-xs text-foreground outline-none"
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
                    className="w-full rounded-xl border border-border bg-card p-2.5 text-xs text-foreground outline-none"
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
                  className="w-full rounded-xl border border-border bg-card p-2.5 text-sm text-foreground outline-none resize-none"
                />
              </div>
            )}

            {createAction === 'note' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-accent/70 px-3 py-2">
                  <button
                    type="button"
                    onClick={quickNoteDictation.toggle}
                    disabled={!quickNoteDictation.isSupported}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                      quickNoteDictation.isRecording
                        ? 'bg-destructive text-destructive-foreground'
                        : 'bg-primary text-primary-foreground hover:bg-primary-hover'
                    }`}
                  >
                    {quickNoteDictation.isRecording ? <MicOff size={13} /> : <Mic size={13} />}
                    <span>
                      {quickNoteDictation.isRecording
                        ? (isUk ? 'Зупинити запис' : 'Stop dictation')
                        : (isUk ? 'Надиктувати голосом' : 'Dictate note')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      quickNoteDictation.stop();
                      setQuickDictateAiOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-card px-2.5 py-1.5 text-xs font-medium text-primary-ink hover:bg-accent"
                  >
                    <Sparkles size={13} />
                    <span>{isUk ? 'Варіанти оформлення з ШІ' : 'AI format & setup'}</span>
                  </button>
                </div>
                {quickNoteDictation.interimText && (
                  <p className="text-xs text-primary-ink italic">
                    🎙 {quickNoteDictation.interimText}
                  </p>
                )}
                <input
                  autoFocus
                  value={noteForm.title}
                  onChange={e => setNoteForm(c => ({ ...c, title: e.target.value }))}
                  placeholder={isUk ? 'Заголовок нотатки' : 'Note title'}
                  className="w-full rounded-xl border border-border bg-card p-3 text-sm text-foreground outline-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={noteForm.category}
                    onChange={e => setNoteForm(c => ({ ...c, category: e.target.value as NoteCategory }))}
                    className="rounded-xl border border-border bg-card p-2.5 text-xs text-foreground outline-none"
                  >
                    {NOTE_CATEGORIES.map(cat => {
                      const labels: Record<NoteCategory, string> = isUk
                        ? {
                            quick: 'Швидка думка',
                            work: 'Робота',
                            idea: 'Ідея',
                            research: 'Дослідження',
                            meeting: 'Зустріч',
                            decision: 'Рішення',
                            reference: 'Довідник',
                          }
                        : {
                            quick: 'Quick note',
                            work: 'Work',
                            idea: 'Idea',
                            research: 'Research',
                            meeting: 'Meeting',
                            decision: 'Decision',
                            reference: 'Reference',
                          };
                      return (
                        <option key={cat} value={cat}>
                          {labels[cat]}
                        </option>
                      );
                    })}
                  </select>
                  <input
                    value={noteForm.tagsText}
                    onChange={e => setNoteForm(c => ({ ...c, tagsText: e.target.value }))}
                    placeholder={isUk ? 'Теги через кому' : 'Tags (comma separated)'}
                    className="rounded-xl border border-border bg-card p-2.5 text-xs text-foreground outline-none"
                  />
                </div>
                <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    {isUk
                      ? 'Прив’язка (опційно — залиште пустим, щоб створити окрему нотатку)'
                      : 'Optional link (leave empty to keep as a standalone note)'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {goalsEnabled && (
                      <select
                        value={noteForm.goalId}
                        onChange={e => setNoteForm(c => ({ ...c, goalId: e.target.value }))}
                        className="rounded-lg border border-border bg-card p-2 text-xs text-foreground outline-none"
                      >
                        <option value="">{isUk ? 'Ціль (опційно)' : 'Goal (optional)'}</option>
                        {strategicGoals
                          .filter(g => matchesGoalScope(g, 'personal'))
                          .map(g => (
                            <option key={g.id} value={g.id}>{g.title}</option>
                          ))}
                      </select>
                    )}
                    <select
                      value={noteForm.taskId}
                      onChange={e => setNoteForm(c => ({ ...c, taskId: e.target.value }))}
                      className="rounded-lg border border-border bg-card p-2 text-xs text-foreground outline-none"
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
                      className="rounded-lg border border-border bg-card p-2 text-xs text-foreground outline-none"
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
                  placeholder={isUk ? 'Запишіть або надиктуйте думку, конспект або рішення...' : 'Write or dictate your thought, summary, or decision...'}
                  rows={4}
                  className="w-full rounded-xl border border-border bg-card p-3 text-sm text-foreground outline-none resize-none"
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
                  className="w-full rounded-xl border border-border bg-card p-3 text-sm text-foreground outline-none"
                />
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-muted p-1">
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
                          ? 'bg-card text-card-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                {habit.scheduleType === 'weekly_target' && (
                  <label className="flex items-center justify-between text-xs text-foreground">
                    <span>{isUk ? 'Разів на тиждень' : 'Times per week'}</span>
                    <input
                      type="number"
                      min={1}
                      max={7}
                      value={habit.weeklyTarget}
                      onChange={e => setHabit(c => ({ ...c, weeklyTarget: Math.max(1, Math.min(7, Number(e.target.value) || 1)) }))}
                      className="w-20 rounded-lg border border-border bg-card px-2.5 py-1.5 text-center font-mono"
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
                              ? 'bg-primary text-primary-foreground'
                              : 'border border-border text-muted-foreground hover:text-foreground'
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
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTransaction(c => ({ ...c, type: 'expense', category: '', isFopIncome: false }))}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-medium transition-colors ${
                      transaction.type === 'expense'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'border border-border text-rose-600/80 dark:text-rose-400/80 hover:bg-rose-500/10'
                    }`}
                  >
                    <ArrowUpRight size={14} />
                    <span>{t('quickCreate.expense')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransaction(c => ({ ...c, type: 'income', category: '', isFopIncome: false }))}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-medium transition-colors ${
                      transaction.type === 'income'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'border border-border text-emerald-600/80 dark:text-emerald-400/80 hover:bg-emerald-500/10'
                    }`}
                  >
                    <ArrowDownRight size={14} />
                    <span>{t('quickCreate.income')}</span>
                  </button>
                </div>
                <input
                  autoFocus
                  value={transaction.title}
                  onChange={e => setTransaction(c => ({ ...c, title: e.target.value }))}
                  placeholder={t('finance.title_label')}
                  className="w-full rounded-xl border border-border bg-card p-3 text-sm text-foreground outline-none"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    min="0"
                    value={transaction.amount}
                    onChange={e => setTransaction(c => ({ ...c, amount: e.target.value }))}
                    placeholder={t('finance.amount')}
                    className="col-span-2 rounded-xl border border-border bg-card p-3 text-sm font-mono tabular-nums text-foreground outline-none"
                  />
                  <select
                    value={transaction.currency}
                    onChange={e => setTransaction(c => ({ ...c, currency: e.target.value as CurrencyCode }))}
                    className="rounded-xl border border-border bg-card p-3 text-xs font-medium text-foreground outline-none"
                  >
                    {(['UAH', 'USD', 'EUR', 'PLN', 'GBP'] as CurrencyCode[]).map(cur => (
                      <option key={cur} value={cur}>{cur}</option>
                    ))}
                  </select>
                </div>
                <select
                  value={transaction.category}
                  onChange={e => setTransaction(c => ({ ...c, category: e.target.value }))}
                  className="w-full rounded-xl border border-border bg-card p-3 text-sm text-foreground outline-none"
                >
                  <option value="">{t('layout.chooseCat')}</option>
                  {budgetCategories
                    .filter(c => (c.type || 'expense') === transaction.type && matchesCategoryScope(c, 'personal'))
                    .map(c => (
                      <option key={c.id} value={c.name}>
                        {c.emoji} {translateBuiltInCategory(c.name, t)}
                      </option>
                    ))}
                </select>
                {financeAccounts.filter(a => getAccountScope(a) === 'personal').length > 0 && (
                  <select
                    value={transaction.accountId}
                    onChange={e => {
                      const val = e.target.value;
                      const acc = financeAccounts.find(a => String(a.id) === val);
                      setTransaction(c => ({ ...c, accountId: val, currency: acc ? acc.currency : c.currency }));
                    }}
                    className="w-full rounded-xl border border-border bg-card p-3 text-sm text-foreground outline-none"
                  >
                    <option value="">{t('layout.noAccount')}</option>
                    {financeAccounts
                      .filter(a => getAccountScope(a) === 'personal')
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
                  className="w-full rounded-xl border border-border bg-card p-3 text-sm text-foreground outline-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={goal.lifeAreaId}
                    onChange={e => setGoal(c => ({ ...c, lifeAreaId: e.target.value }))}
                    className="rounded-xl border border-border bg-card p-2.5 text-xs text-foreground outline-none"
                  >
                    {lifeAreas.map(a => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                  <input
                    type="month"
                    value={goal.deadline}
                    onChange={e => setGoal(c => ({ ...c, deadline: e.target.value }))}
                    className="rounded-xl border border-border bg-card p-2.5 text-xs text-foreground outline-none"
                  />
                </div>
                <input
                  value={goal.desiredResult}
                  onChange={e => setGoal(c => ({ ...c, desiredResult: e.target.value }))}
                  placeholder={isUk ? 'Бажаний результат (як зрозумієте, що досягли)' : 'Desired outcome'}
                  className="w-full rounded-xl border border-border bg-card p-2.5 text-xs text-foreground outline-none"
                />
                <input
                  value={goal.nextAction}
                  onChange={e => setGoal(c => ({ ...c, nextAction: e.target.value }))}
                  placeholder={isUk ? 'Наступна конкретна дія' : 'Immediate Next Action'}
                  className="w-full rounded-xl border border-border bg-card p-2.5 text-xs text-foreground outline-none"
                />
                <label className="flex items-center gap-2 text-xs text-foreground">
                  <input
                    type="checkbox"
                    checked={goal.isWeeklyActive}
                    onChange={e => setGoal(c => ({ ...c, isWeeklyActive: e.target.checked }))}
                  />
                  <span>{isUk ? 'Зробити активною ціллю тижня' : 'Mark as weekly active goal'}</span>
                </label>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">{t('layout.goalStepsOptional')}</span>
                    <button
                      type="button"
                      onClick={() => setGoalSteps(c => [...c, { title: '', deadline: '', comment: '' }])}
                      className="text-xs font-medium text-primary-ink hover:underline"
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
                      className="w-full rounded-lg border border-border bg-card p-2 text-xs text-foreground outline-none"
                    />
                  ))}
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">
                      {isUk ? 'Задачі цілі (потраплять у беклог без нав’язаної дати)' : 'Goal tasks (saved to Inbox unless dated)'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setGoalTasks(c => [...c, { title: '', deadline: '' }])}
                      className="text-xs font-medium text-primary-ink hover:underline"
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
                        className="min-w-0 flex-1 rounded-lg border border-border bg-card p-2 text-xs text-foreground outline-none"
                      />
                      <input
                        type="date"
                        value={gt.deadline}
                        onChange={e =>
                          setGoalTasks(c => c.map((x, idx) => (idx === i ? { ...x, deadline: e.target.value } : x)))
                        }
                        className="rounded-lg border border-border bg-card p-2 text-xs text-foreground outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={saveQuickAction}
              className="w-full rounded-xl bg-primary py-3 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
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
      <DictateNoteModal
        isOpen={quickDictateAiOpen}
        onClose={() => setQuickDictateAiOpen(false)}
        mode="create"
        initialText={noteForm.content || noteForm.title}
        autoStartMic={false}
        onConfirm={payload => {
          const created = addNote({
            title: payload.title,
            category: payload.category,
            content: payload.content,
            tags: payload.tags,
            checklist: payload.checklist,
            links: payload.links,
            externalLinks: [],
            isFavorite: Boolean(payload.isFavorite),
          });
          if (payload.createChecklistTasks && payload.checklist.length > 0) {
            payload.checklist.forEach(item => {
              if (!item.text.trim()) return;
              addTask({
                title: item.text.trim(),
                completed: false,
                progress: 0,
                desc: isUk ? `Із нотатки: ${payload.title}` : `From note: ${payload.title}`,
                date: '',
                duration: 30,
                priority: 'Medium',
              });
            });
          }
          setNoteForm({
            title: '',
            category: 'quick',
            tagsText: '',
            content: '',
            goalId: '',
            taskId: '',
            eventId: '',
          });
          setQuickDictateAiOpen(false);
          closeCreate();
          toast.success(isUk ? 'Нотатку створено з ШІ' : 'AI note created');
          navigate(`/notes?note=${created.id}`);
        }}
      />
    </div>
  );
}
