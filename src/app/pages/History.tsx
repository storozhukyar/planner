import { useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router';
import { ChevronLeft, Search, CheckCircle2, Plus, Minus, Heart, TrendingUp, Settings, LogIn, Zap, History as HistoryIcon } from 'lucide-react';
import { useAppContext, ActivityEntry, ActivityModule, ActivityType } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { format } from 'date-fns';
import { uk } from 'date-fns/locale';
import { Watermark } from '../components/Watermark';

const MODULE_CONFIG: Record<ActivityModule, { emoji: string; label: string; color: string }> = {
  tasks:    { emoji: '✅', label: 'Задачі',    color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
  habits:   { emoji: '🔥', label: 'Звички',   color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
  finance:  { emoji: '💰', label: 'Фінанси',  color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
  strategy: { emoji: '🎯', label: 'Стратегія', color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' },
  analytics:{ emoji: '📊', label: 'Аналітика', color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300' },
  system:   { emoji: '⚙️', label: 'Система',  color: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300' },
};

const TYPE_ICONS: Partial<Record<ActivityType, { icon: ReactElement; color: string }>> = {
  task_completed: { icon: <CheckCircle2 size={16} className="text-emerald-500" />, color: 'text-emerald-500 bg-emerald-50' },
  task_added:     { icon: <Plus size={16} className="text-blue-500" />, color: 'text-blue-500 bg-blue-50' },
  task_removed:   { icon: <Minus size={16} className="text-rose-500" />, color: 'text-rose-500 bg-rose-50' },
  habit_checked:  { icon: <Heart size={16} className="text-rose-500" />, color: 'text-rose-500 bg-rose-50' },
  transaction_added: { icon: <TrendingUp size={16} className="text-emerald-500" />, color: 'text-emerald-500 bg-emerald-50' },
  goal_updated:   { icon: <Zap size={16} className="text-amber-500" />, color: 'text-amber-500 bg-amber-50' },
  okr_updated:    { icon: <Zap size={16} className="text-purple-500" />, color: 'text-purple-500 bg-purple-50' },
  settings_changed: { icon: <Settings size={16} className="text-gray-500" />, color: 'text-gray-500 bg-gray-50' },
  login:          { icon: <LogIn size={16} className="text-blue-500" />, color: 'text-blue-500 bg-blue-50' },
  onboarding_completed: { icon: <CheckCircle2 size={16} className="text-blue-500" />, color: 'text-blue-500 bg-blue-50' },
};

export function History() {
  const navigate = useNavigate();
  const { activityLog } = useAppContext();
  const { t } = useLanguage();
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<ActivityModule | 'all'>('all');

  const filters: { key: ActivityModule | 'all'; label: string }[] = [
    { key: 'all', label: t('history.all') },
    { key: 'tasks', label: t('history.tasks') },
    { key: 'habits', label: t('history.habits') },
    { key: 'finance', label: t('history.finance') },
    { key: 'system', label: t('history.system') },
  ];

  const filtered = activityLog.filter(e => {
    const matchesFilter = activeFilter === 'all' || e.module === activeFilter;
    const matchesSearch = !search || e.title.toLowerCase().includes(search.toLowerCase()) || e.description?.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  function groupByDate(entries: ActivityEntry[]) {
    const groups: { date: string; items: ActivityEntry[] }[] = [];
    entries.forEach(entry => {
      const date = format(new Date(entry.timestamp), 'd MMMM yyyy', { locale: uk });
      const group = groups.find(g => g.date === date);
      if (group) group.items.push(entry);
      else groups.push({ date, items: [entry] });
    });
    return groups;
  }

  const grouped = groupByDate(filtered);

  return (
    <div className="flex flex-col min-h-screen bg-[#f8fafc] dark:bg-[#121212]">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-[#121212]/95 backdrop-blur-xl border-b border-gray-200/50 dark:border-gray-800 px-4 pt-4 pb-3">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={() => navigate(-1)} className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
            <ChevronLeft size={20} className="text-gray-700 dark:text-gray-300" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">{t('history.title')}</h1>
            <p className="text-xs text-gray-400">{activityLog.length} подій</p>
          </div>
        </div>
        {/* Search */}
        <div className="relative mb-3">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('common.search')}
            className="w-full pl-9 pr-4 py-2.5 bg-gray-100 dark:bg-gray-800 rounded-xl text-sm text-gray-900 dark:text-white outline-none border border-transparent focus:border-blue-300" />
        </div>
        {/* Filters */}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {filters.map(f => (
            <button key={f.key} onClick={() => setActiveFilter(f.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all flex-shrink-0 ${activeFilter === f.key ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900' : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'}`}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 px-4 py-4 max-w-md mx-auto w-full">
        {grouped.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
            <HistoryIcon size={40} className="text-gray-300 dark:text-gray-700" />
            <p className="text-gray-400 font-medium">{t('history.empty')}</p>
          </div>
        ) : grouped.map(group => (
          <div key={group.date} className="mb-5">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 px-1">{group.date}</p>
            <div className="bg-white dark:bg-gray-800 rounded-[20px] shadow-sm border border-gray-100 dark:border-gray-700/50 divide-y divide-gray-50 dark:divide-gray-700/30">
              {group.items.map(entry => {
                const cfg = TYPE_ICONS[entry.type] ?? { icon: <Zap size={14} />, color: 'text-gray-500 bg-gray-50 dark:bg-gray-700' };
                return (
                  <div key={entry.id} className="flex items-start gap-3 px-4 py-3.5 first:rounded-t-[20px] last:rounded-b-[20px]">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${cfg.color}`}>
                      {cfg.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900 dark:text-white leading-tight">{entry.title}</p>
                      {entry.description && <p className="text-xs text-gray-400 mt-0.5 truncate">{entry.description}</p>}
                    </div>
                    <span className="text-[10px] font-bold text-gray-300 dark:text-gray-600 flex-shrink-0 mt-0.5">
                      {format(new Date(entry.timestamp), 'HH:mm')}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        <Watermark />
      </div>
    </div>
  );
}