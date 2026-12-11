import { useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router';
import { ChevronLeft, Search, CheckCircle2, Plus, Minus, Heart, TrendingUp, Settings, LogIn, Zap, History as HistoryIcon } from 'lucide-react';
import { useAppContext, ActivityEntry, ActivityModule, ActivityType } from '../context/AppContext';
import { format } from 'date-fns';
import { Watermark } from '../components/Watermark';
import { HelpTip } from '../components/HelpTip';
import { useLanguage } from '../i18n/LanguageContext';

const TYPE_ICONS: Partial<Record<ActivityType, { icon: ReactElement; color: string }>> = {
  task_completed: { icon: <CheckCircle2 size={16} className="text-emerald-500" />, color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' },
  task_added: { icon: <Plus size={16} className="text-blue-500" />, color: 'text-blue-500 bg-blue-50 dark:bg-blue-900/20' },
  task_removed: { icon: <Minus size={16} className="text-rose-500" />, color: 'text-rose-500 bg-rose-50 dark:bg-rose-900/20' },
  habit_checked: { icon: <Heart size={16} className="text-rose-500" />, color: 'text-rose-500 bg-rose-50 dark:bg-rose-900/20' },
  habit_removed: { icon: <Minus size={16} className="text-amber-500" />, color: 'text-amber-500 bg-amber-50 dark:bg-amber-900/20' },
  transaction_added: { icon: <TrendingUp size={16} className="text-emerald-500" />, color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' },
  goal_updated: { icon: <Zap size={16} className="text-amber-500" />, color: 'text-amber-500 bg-amber-50 dark:bg-amber-900/20' },
  okr_updated: { icon: <Zap size={16} className="text-purple-500" />, color: 'text-purple-500 bg-purple-50 dark:bg-purple-900/20' },
  settings_changed: { icon: <Settings size={16} className="text-gray-500" />, color: 'text-gray-500 bg-gray-50 dark:bg-gray-700' },
  login: { icon: <LogIn size={16} className="text-blue-500" />, color: 'text-blue-500 bg-blue-50 dark:bg-blue-900/20' },
  onboarding_completed: { icon: <CheckCircle2 size={16} className="text-blue-500" />, color: 'text-blue-500 bg-blue-50 dark:bg-blue-900/20' },
};

export function History() {
  const navigate = useNavigate();
  const { t, dateLocale } = useLanguage();
  const { activityLog } = useAppContext();
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<ActivityModule | 'all'>('all');

  const filters: { key: ActivityModule | 'all'; label: string }[] = [
    { key: 'all', label: t('history.all') },
    { key: 'tasks', label: t('history.tasks') },
    { key: 'habits', label: t('history.habits') },
    { key: 'finance', label: t('history.finance') },
    { key: 'strategy', label: t('nav.strategy') },
    { key: 'system', label: t('history.system') },
  ];

  const filtered = activityLog.filter(e => {
    const matchesFilter = activeFilter === 'all' || e.module === activeFilter;
    const matchesSearch =
      !search || e.title.toLowerCase().includes(search.toLowerCase()) || e.description?.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  function groupByDate(entries: ActivityEntry[]) {
    const groups: { date: string; items: ActivityEntry[] }[] = [];
    entries.forEach(entry => {
      const date = format(new Date(entry.timestamp), 'd MMMM yyyy', { locale: dateLocale });
      const group = groups.find(g => g.date === date);
      if (group) group.items.push(entry);
      else groups.push({ date, items: [entry] });
    });
    return groups;
  }

  const grouped = groupByDate(filtered);

  return (
    <div className="flex min-h-full flex-col pb-6 md:pb-12">
      <div className="md:sticky md:top-0 z-20 border-b border-gray-200/50 bg-white/95 px-4 pb-3 pt-4 backdrop-blur-xl dark:border-gray-800 dark:bg-[#121212]/95">
        <div className="mx-auto max-w-4xl">
          <div className="mb-3 flex items-center gap-3">
            <button onClick={() => navigate(-1)} className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 dark:bg-gray-800">
              <ChevronLeft size={20} className="text-gray-700 dark:text-gray-300" />
            </button>
            <div className="flex flex-1 items-center gap-2">
              <div>
                <h1 className="text-xl font-bold text-gray-900 dark:text-white">{t('history.title')}</h1>
                <p className="text-xs text-gray-400">{t('history.eventsCount', { count: activityLog.length })}</p>
              </div>
              <HelpTip
                title={t('history.helpTitle')}
                description={t('history.helpDesc')}
              />
            </div>
          </div>

          <div className="relative mb-3">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={t('history.searchPlaceholder')}
              className="w-full rounded-xl border border-transparent bg-gray-100 py-2.5 pl-9 pr-4 text-sm text-gray-900 outline-none focus:border-blue-300 dark:bg-gray-800 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {filters.map(f => (
              <button
                key={f.key}
                onClick={() => setActiveFilter(f.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                  activeFilter === f.key ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-4">
        {grouped.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <HistoryIcon size={40} className="text-gray-300 dark:text-gray-700" />
            <p className="font-medium text-gray-400">{t('history.empty')}</p>
          </div>
        ) : (
          grouped.map(group => (
            <div key={group.date} className="mb-5">
              <p className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-gray-400">{group.date}</p>
              <div className="divide-y divide-gray-50 rounded-[20px] border border-gray-100 bg-white shadow-sm dark:divide-gray-700/30 dark:border-gray-700/50 dark:bg-gray-800">
                {group.items.map(entry => {
                  const cfg = TYPE_ICONS[entry.type] ?? { icon: <Zap size={14} />, color: 'text-gray-500 bg-gray-50 dark:bg-gray-700' };
                  return (
                    <div key={entry.id} className="flex items-start gap-3 px-4 py-3.5 first:rounded-t-[20px] last:rounded-b-[20px]">
                      <div className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl ${cfg.color}`}>{cfg.icon}</div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold leading-tight text-gray-900 dark:text-white">{entry.title}</p>
                        {entry.description && <p className="mt-0.5 truncate text-xs text-gray-400">{entry.description}</p>}
                      </div>
                      <span className="mt-0.5 flex-shrink-0 text-[10px] font-bold text-gray-400">
                        {format(new Date(entry.timestamp), 'HH:mm')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
        <Watermark />
      </div>
    </div>
  );
}