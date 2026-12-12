import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Search,
  Sparkles,
  CalendarDays,
  Crosshair,
  Wallet,
  LineChart,
  Settings,
  Bell,
  History,
  Download,
  CheckCircle2,
  Circle,
  Target,
  FileText,
  ReceiptText,
  Loader2,
  ArrowRight,
  LayoutDashboard,
} from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from './Modal';
import { formatMoney, useAppContext } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { parseNaturalLanguageInput } from '../ai/nexosAi';
import { toDateStr } from '../utils/date';

interface CommandSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAi: () => void;
}

export function CommandSearchModal({ isOpen, onClose, onOpenAi }: CommandSearchModalProps) {
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const {
    tasks,
    strategicGoals,
    dayNotes,
    transactions,
    budgetCategories,
    toggleTask,
    addTask,
    addTransaction,
    addCalendarEvent,
    addDayNote,
  } = useAppContext();

  const [query, setQuery] = useState('');
  const [aiRunning, setAiRunning] = useState(false);

  const q = query.trim().toLowerCase();

  const navTargets = useMemo(
    () => [
      { to: '/', label: t('nav.dashboard'), icon: <LayoutDashboard size={15} /> },
      { to: '/planner', label: t('nav.planner'), icon: <CalendarDays size={15} /> },
      { to: '/strategy', label: t('nav.strategy'), icon: <Crosshair size={15} /> },
      { to: '/finance', label: t('nav.finance'), icon: <Wallet size={15} /> },
      { to: '/analytics', label: t('nav.analytics'), icon: <LineChart size={15} /> },
      { to: '/notifications', label: t('notif.title'), icon: <Bell size={15} /> },
      { to: '/history', label: t('history.title'), icon: <History size={15} /> },
      { to: '/export', label: t('export.docxPageTitle'), icon: <Download size={15} /> },
      { to: '/settings', label: t('nav.settings'), icon: <Settings size={15} /> },
    ],
    [t]
  );

  const matchedNav = useMemo(() => {
    if (!q) return navTargets.slice(0, 5);
    return navTargets.filter(item => item.label.toLowerCase().includes(q));
  }, [navTargets, q]);

  const matchedTasks = useMemo(() => {
    if (!q) return [];
    return tasks
      .filter(
        item =>
          item.title.toLowerCase().includes(q) ||
          (item.desc && item.desc.toLowerCase().includes(q)) ||
          (item.tag && item.tag.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [tasks, q]);

  const matchedGoals = useMemo(() => {
    if (!q) return [];
    return strategicGoals
      .filter(
        g =>
          g.title.toLowerCase().includes(q) ||
          g.steps.some(s => s.title.toLowerCase().includes(q))
      )
      .slice(0, 4);
  }, [strategicGoals, q]);

  const matchedNotes = useMemo(() => {
    if (!q) return [];
    return dayNotes
      .filter(n => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q))
      .slice(0, 4);
  }, [dayNotes, q]);

  const matchedTransactions = useMemo(() => {
    if (!q) return [];
    return transactions
      .filter(
        tx =>
          tx.title.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          (tx.note && tx.note.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [transactions, q]);

  const handleGo = (to: string) => {
    setQuery('');
    onClose();
    navigate(to);
  };

  const handleRunAiCommand = async () => {
    const raw = query.trim();
    if (!raw || aiRunning) return;
    setAiRunning(true);
    try {
      const todayStr = toDateStr();
      const parsed = await parseNaturalLanguageInput(raw, budgetCategories, todayStr, dayNotes);

      for (const taskItem of parsed.tasks || []) {
        addTask({
          title: taskItem.title,
          date: taskItem.date || todayStr,
          time: taskItem.time,
          priority: taskItem.priority || 'Medium',
          completed: false,
          progress: 0,
          desc: taskItem.desc || '',
        });
      }
      for (const ev of parsed.events || []) {
        addCalendarEvent({
          title: ev.title,
          date: ev.date || todayStr,
          time: ev.time || '09:00',
          endTime: ev.endTime,
          color: ev.color || 'blue',
          description: ev.description || '',
        });
      }
      for (const tx of parsed.transactions || []) {
        addTransaction({
          title: tx.title,
          amount: Number(tx.amount) || 0,
          type: tx.type || 'expense',
          category: tx.category || 'Інше',
          currency: tx.currency,
          date: tx.date || todayStr,
        });
      }
      for (const note of parsed.notes || []) {
        addDayNote({
          date: note.date || todayStr,
          title: note.title || raw.slice(0, 40),
          content: note.content,
          source: 'manual',
        });
      }

      toast.success(parsed.summary || t('cmdk.aiAdded'));
      setQuery('');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('aiErr.generic'));
    } finally {
      setAiRunning(false);
    }
  };

  const totalMatches =
    matchedNav.length + matchedTasks.length + matchedGoals.length + matchedNotes.length + matchedTransactions.length;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('cmdk.openBtn')} size="lg">
      <div className="space-y-4">
        <div className="flex items-center gap-2.5 rounded-2xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 dark:border-gray-700 dark:bg-gray-800/80">
          <Search size={17} className="shrink-0 text-gray-400" />
          <input
            autoFocus
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && query.trim() && matchedNav.length === 0 && totalMatches === 0) {
                void handleRunAiCommand();
              }
            }}
            placeholder={t('cmdk.placeholder')}
            className="min-w-0 flex-1 bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400 dark:text-white"
          />
          <kbd className="hidden rounded-lg border border-gray-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-gray-400 dark:border-gray-700 dark:bg-gray-900 sm:inline-block">
            ESC
          </kbd>
        </div>

        {/* Navigation results */}
        {matchedNav.length > 0 && (
          <div>
            <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">{t('cmdk.nav')}</p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {matchedNav.map(item => (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => handleGo(item.to)}
                  className="flex items-center gap-2 rounded-xl bg-gray-50 px-3 py-2 text-left text-xs font-semibold text-gray-700 transition-colors hover:bg-blue-50 hover:text-blue-600 dark:bg-gray-800/60 dark:text-gray-200 dark:hover:bg-blue-900/25 dark:hover:text-blue-300"
                >
                  <span className="text-gray-400">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Matching tasks */}
        {matchedTasks.length > 0 && (
          <div>
            <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">{t('cmdk.tasks')}</p>
            <div className="space-y-1">
              {matchedTasks.map(item => (
                <div
                  key={item.id}
                  className="flex items-center gap-2.5 rounded-xl bg-gray-50 px-3 py-2 dark:bg-gray-800/60"
                >
                  <button
                    type="button"
                    onClick={() => toggleTask(item.id)}
                    className="shrink-0 text-gray-400 hover:text-emerald-500"
                  >
                    {item.completed ? <CheckCircle2 size={16} className="text-emerald-500" /> : <Circle size={16} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGo('/planner')}
                    className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                  >
                    <span className={`truncate text-xs font-semibold ${item.completed ? 'line-through text-gray-400' : 'text-gray-800 dark:text-gray-200'}`}>
                      {item.title}
                    </span>
                    {item.date && <span className="shrink-0 text-[10px] text-gray-400">{item.date}</span>}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Matching strategic goals */}
        {matchedGoals.length > 0 && (
          <div>
            <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">{t('cmdk.goals')}</p>
            <div className="space-y-1">
              {matchedGoals.map(g => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleGo('/strategy')}
                  className="flex w-full items-center justify-between gap-2 rounded-xl bg-gray-50 px-3 py-2 text-left text-xs font-semibold text-gray-800 hover:bg-purple-50 dark:bg-gray-800/60 dark:text-gray-200 dark:hover:bg-purple-900/20"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Target size={14} className="shrink-0 text-purple-500" />
                    <span className="truncate">{g.title}</span>
                  </span>
                  <ArrowRight size={13} className="shrink-0 text-gray-400" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Matching transactions */}
        {matchedTransactions.length > 0 && (
          <div>
            <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">{t('cmdk.finance')}</p>
            <div className="space-y-1">
              {matchedTransactions.map(tx => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => handleGo('/finance')}
                  className="flex w-full items-center justify-between gap-2 rounded-xl bg-gray-50 px-3 py-2 text-left text-xs font-semibold text-gray-800 hover:bg-emerald-50 dark:bg-gray-800/60 dark:text-gray-200 dark:hover:bg-emerald-900/20"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <ReceiptText size={14} className="shrink-0 text-emerald-500" />
                    <span className="truncate">{tx.title}</span>
                  </span>
                  <span className={`shrink-0 font-bold ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {tx.type === 'income' ? '+' : '-'}{formatMoney(tx.amount, tx.currency || 'UAH', language)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Matching notes */}
        {matchedNotes.length > 0 && (
          <div>
            <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">{t('cmdk.notes')}</p>
            <div className="space-y-1">
              {matchedNotes.map(n => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleGo('/planner')}
                  className="flex w-full items-center justify-between gap-2 rounded-xl bg-gray-50 px-3 py-2 text-left text-xs text-gray-700 hover:bg-amber-50 dark:bg-gray-800/60 dark:text-gray-200 dark:hover:bg-amber-900/20"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <FileText size={14} className="shrink-0 text-amber-500" />
                    <span className="truncate">{n.title ? `${n.title}: ${n.content}` : n.content}</span>
                  </span>
                  <span className="shrink-0 text-[10px] text-gray-400">{n.date}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {q && totalMatches === 0 && (
          <p className="py-2 text-center text-xs text-gray-400">{t('cmdk.empty')}</p>
        )}

        {/* Run free-text as AI command or open full AI modal */}
        <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-3 dark:border-gray-800">
          {query.trim() && (
            <button
              type="button"
              disabled={aiRunning}
              onClick={handleRunAiCommand}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              {aiRunning ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              <span className="truncate">{t('cmdk.aiRun', { query: query.trim() })}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAi();
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-bold text-indigo-700 dark:border-indigo-900/40 dark:bg-indigo-900/25 dark:text-indigo-300"
          >
            <Sparkles size={14} />
            <span>{t('nav.ai')}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
