import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  Circle,
  Crosshair,
  Download,
  FileText,
  History,
  Inbox,
  LayoutDashboard,
  LineChart,
  Loader2,
  ReceiptText,
  Search,
  Settings,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { AiErrorCallout } from './AiErrorCallout';
import { Modal } from './Modal';
import { formatMoney, useAppContext } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { parseNaturalLanguageInput } from '../ai/nexosAi';
import { toDateStr } from '../utils/date';
import { isModuleVisibleInNav } from '../utils/evolution';
import { getTransactionScope, matchesCategoryScope, matchesGoalScope } from '../utils/fop';
import { emptyNoteLinks } from '../utils/notes';

interface CommandSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAi: () => void;
}

export function CommandSearchModal({ isOpen, onClose, onOpenAi }: CommandSearchModalProps) {
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const isUk = language === 'uk';
  const {
    evolution,
    aiPrivacy,
    tasks,
    notes,
    strategicGoals,
    dayNotes,
    transactions,
    financeAccounts,
    calendarEvents,
    budgetCategories,
    toggleTask,
    addTask,
    addTransaction,
    addCalendarEvent,
    addNote,
  } = useAppContext();

  const [query, setQuery] = useState('');
  const [aiRunning, setAiRunning] = useState(false);
  const [aiErr, setAiErr] = useState<unknown>(null);

  const q = query.trim().toLowerCase();

  const navTargets = useMemo(() => {
    const items = [
      { to: '/', label: t('nav.today'), icon: <LayoutDashboard size={15} />, visible: true },
      { to: '/planner', label: t('nav.planner'), icon: <CalendarDays size={15} />, visible: true },
      {
        to: '/notes',
        label: t('nav.notes'),
        icon: <FileText size={15} />,
        visible: isModuleVisibleInNav(evolution, 'notes'),
      },
      {
        to: '/strategy',
        label: t('nav.goals'),
        icon: <Crosshair size={15} />,
        visible: isModuleVisibleInNav(evolution, 'goals'),
      },
      {
        to: '/finance',
        label: t('nav.finance'),
        icon: <Wallet size={15} />,
        visible: isModuleVisibleInNav(evolution, 'finance'),
      },
      { to: '/analytics', label: t('nav.analytics'), icon: <LineChart size={15} />, visible: true },
      { to: '/notifications', label: t('notif.title'), icon: <Bell size={15} />, visible: true },
      { to: '/history', label: t('history.title'), icon: <History size={15} />, visible: true },
      { to: '/export', label: t('export.docxPageTitle'), icon: <Download size={15} />, visible: true },
      { to: '/settings', label: t('nav.settings'), icon: <Settings size={15} />, visible: true },
    ];
    return items.filter(i => i.visible);
  }, [evolution, t]);

  const matchedNav = useMemo(() => {
    if (!q) return navTargets.slice(0, 6);
    return navTargets.filter(item => item.label.toLowerCase().includes(q));
  }, [navTargets, q]);

  const matchedNotes = useMemo(() => {
    if (!q) return [];
    return notes
      .filter(
        n =>
          !n.isArchived &&
          (n.title.toLowerCase().includes(q) ||
            n.content.toLowerCase().includes(q) ||
            n.tags.some(tg => tg.toLowerCase().includes(q)))
      )
      .slice(0, 6);
  }, [notes, q]);

  const matchedTasks = useMemo(() => {
    if (!q) return [];
    return tasks
      .filter(tk => tk.title.toLowerCase().includes(q) || (tk.desc || '').toLowerCase().includes(q))
      .slice(0, 6);
  }, [tasks, q]);

  const matchedGoals = useMemo(() => {
    if (!q) return [];
    return strategicGoals
      .filter(
        g =>
          matchesGoalScope(g, 'personal') &&
          (g.title.toLowerCase().includes(q) || (g.desiredResult || '').toLowerCase().includes(q))
      )
      .slice(0, 4);
  }, [strategicGoals, q]);

  const matchedEvents = useMemo(() => {
    if (!q) return [];
    return calendarEvents
      .filter(ev => ev.title.toLowerCase().includes(q) || (ev.description || '').toLowerCase().includes(q))
      .slice(0, 4);
  }, [calendarEvents, q]);

  const matchedTransactions = useMemo(() => {
    if (!q) return [];
    return transactions
      .filter(
        tx =>
          getTransactionScope(tx, financeAccounts) === 'personal' &&
          (tx.title.toLowerCase().includes(q) || tx.category.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [transactions, financeAccounts, q]);

  const handleQuickAiParse = async () => {
    if (!query.trim()) return;
    setAiRunning(true);
    setAiErr(null);
    try {
      const todayStr = toDateStr();
      const personalCats = budgetCategories.filter(c => matchesCategoryScope(c, 'personal'));
      const res = await parseNaturalLanguageInput(query.trim(), personalCats, todayStr, {
        dayNotes,
        knowledgeNotes: notes,
        evolutionStage: evolution.currentStage,
        aiPrivacy,
      });
      res.tasks.forEach(tk =>
        addTask({
          title: tk.title,
          completed: false,
          progress: 0,
          desc: tk.desc || '',
          date: tk.date || '',
          time: tk.time || undefined,
          duration: tk.duration || 30,
          priority: tk.priority || 'Medium',
        })
      );
      res.events.forEach(ev =>
        addCalendarEvent({
          title: ev.title,
          date: ev.date || todayStr,
          time: ev.time || '10:00',
          endTime: ev.endTime,
          description: ev.description || '',
          color: ev.color || 'blue',
        })
      );
      res.transactions.forEach(tx =>
        addTransaction({
          title: tx.title,
          amount: tx.amount,
          type: tx.type,
          category: tx.category,
          currency: tx.currency || 'UAH',
          date: tx.date || todayStr,
          scope: 'personal',
        })
      );
      (res.notes || []).forEach(nt =>
        addNote({
          title: nt.title,
          content: nt.content || '',
          category: 'quick',
          tags: [],
          links: emptyNoteLinks(),
          checklist: [],
          externalLinks: [],
        })
      );
      toast.success(res.summary || (isUk ? 'Додано в систему' : 'Added to NEXOS'));
      setQuery('');
      onClose();
    } catch (err) {
      setAiErr(err);
    } finally {
      setAiRunning(false);
    }
  };

  const goTo = (path: string) => {
    setQuery('');
    onClose();
    navigate(path);
  };

  const hasResults =
    matchedNav.length +
      matchedNotes.length +
      matchedTasks.length +
      matchedGoals.length +
      matchedEvents.length +
      matchedTransactions.length >
    0;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isUk ? 'Пошук і швидкий перехід' : 'Quick Search & Jump'}>
      <div className="space-y-4">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={
              isUk
                ? 'Пошук по задачах, нотатках, цілях або введіть команду...'
                : 'Search tasks, notes, goals, or enter a quick command...'
            }
            className="w-full rounded-xl border border-border bg-card pl-9 pr-3 py-2.5 text-sm text-foreground placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-ring/30"
          />
        </div>

        <AiErrorCallout error={aiErr as string | Error | null} onRetry={() => void handleQuickAiParse()} />

        {q && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-blue-200/70 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20 px-3 py-2 text-xs">
            <span className="text-slate-700 dark:text-slate-300 truncate">
              {isUk ? `Розібрати «${query.trim()}» через ШІ` : `Parse "${query.trim()}" with AI`}
            </span>
            <button
              type="button"
              disabled={aiRunning}
              onClick={() => void handleQuickAiParse()}
              className="inline-flex items-center gap-1 rounded-lg bg-primary text-primary-foreground px-2.5 py-1 font-medium shrink-0 disabled:opacity-50"
            >
              {aiRunning ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
              <span>{isUk ? 'Створити' : 'Create'}</span>
            </button>
          </div>
        )}

        <div className="max-h-80 overflow-y-auto space-y-4">
          {matchedNotes.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t('nav.notes')}
              </p>
              {matchedNotes.map(n => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => goTo(`/notes?note=${n.id}`)}
                  className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <span className="inline-flex items-center gap-2 text-slate-800 dark:text-slate-200 truncate">
                    <FileText className="h-3.5 w-3.5 text-primary-ink shrink-0" />
                    <span className="truncate">{n.title || (isUk ? 'Без назви' : 'Untitled')}</span>
                  </span>
                  <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {matchedTasks.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {isUk ? 'Задачі' : 'Tasks'}
              </p>
              {matchedTasks.map(tk => (
                <div
                  key={tk.id}
                  className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => toggleTask(tk.id)}
                    className="flex items-center gap-2 flex-1 text-left min-w-0"
                  >
                    {tk.completed ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    )}
                    <span className={`truncate ${tk.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}>
                      {tk.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => goTo(tk.date ? '/planner' : '/planner?tab=inbox')}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-primary-ink shrink-0"
                  >
                    {!tk.date && <Inbox className="h-3 w-3" />}
                    <span>{tk.date || 'Inbox'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {matchedGoals.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t('nav.goals')}
              </p>
              {matchedGoals.map(g => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => goTo('/strategy')}
                  className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <span className="inline-flex items-center gap-2 text-slate-800 dark:text-slate-200 truncate">
                    <Target className="h-3.5 w-3.5 text-primary-ink shrink-0" />
                    <span className="truncate">{g.title}</span>
                  </span>
                  <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {matchedEvents.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {isUk ? 'Події календаря' : 'Calendar events'}
              </p>
              {matchedEvents.map(ev => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => goTo('/planner')}
                  className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <span className="inline-flex items-center gap-2 text-slate-800 dark:text-slate-200 truncate">
                    <CalendarDays className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">{ev.title}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums shrink-0">{ev.date}</span>
                </button>
              ))}
            </div>
          )}

          {matchedTransactions.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {t('nav.finance')}
              </p>
              {matchedTransactions.map(tx => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => goTo('/finance')}
                  className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <span className="inline-flex items-center gap-2 text-slate-800 dark:text-slate-200 truncate">
                    <ReceiptText className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">{tx.title}</span>
                  </span>
                  <span className="text-[11px] font-medium tabular-nums shrink-0 text-slate-600 dark:text-slate-300">
                    {formatMoney(tx.amount, tx.currency || 'UAH', language)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {matchedNav.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {isUk ? 'Розділи' : 'Sections'}
              </p>
              {matchedNav.map(item => (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => goTo(item.to)}
                  className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <span className="inline-flex items-center gap-2">
                    <span className="text-slate-400">{item.icon}</span>
                    <span>{item.label}</span>
                  </span>
                  <ArrowRight className="h-3 w-3 text-slate-400" />
                </button>
              ))}
            </div>
          )}

          {!hasResults && (
            <p className="py-6 text-center text-xs text-slate-400">
              {isUk ? 'Збігів не знайдено' : 'No matching items found'}
            </p>
          )}
        </div>

        <div className="pt-2 border-t border-border flex justify-end">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAi();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-ink hover:underline"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{isUk ? 'Відкрити повного ШІ-помічника' : 'Open full AI Assistant'}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
