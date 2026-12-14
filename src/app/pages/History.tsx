import { useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router';
import {
  CheckCircle2,
  Heart,
  History as HistoryIcon,
  LogIn,
  Minus,
  Plus,
  Search,
  Settings,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { format } from 'date-fns';
import { HelpTip } from '../components/HelpTip';
import { PageHero } from '../components/PageHero';
import {
  useAppContext,
  ActivityEntry,
  ActivityModule,
  ActivityType,
} from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';

const TYPE_ICONS: Partial<
  Record<ActivityType, { icon: ReactElement; color: string }>
> = {
  task_completed: {
    icon: <CheckCircle2 size={16} className="text-primary-ink" />,
    color: 'text-primary-ink bg-accent',
  },
  task_added: {
    icon: <Plus size={16} className="text-primary-ink" />,
    color: 'text-primary-ink bg-accent',
  },
  task_removed: {
    icon: <Minus size={16} className="text-destructive" />,
    color: 'text-destructive bg-destructive/10',
  },
  habit_checked: {
    icon: <Heart size={16} className="text-primary-ink" />,
    color: 'text-primary-ink bg-accent',
  },
  habit_removed: {
    icon: <Minus size={16} className="text-destructive" />,
    color: 'text-destructive bg-destructive/10',
  },
  transaction_added: {
    icon: <TrendingUp size={16} className="text-primary-ink" />,
    color: 'text-primary-ink bg-accent',
  },
  goal_updated: {
    icon: <Zap size={16} className="text-primary-ink" />,
    color: 'text-primary-ink bg-accent',
  },
  okr_updated: {
    icon: <Zap size={16} className="text-primary-ink" />,
    color: 'text-primary-ink bg-accent',
  },
  settings_changed: {
    icon: <Settings size={16} className="text-muted-foreground" />,
    color: 'text-muted-foreground bg-muted',
  },
  login: {
    icon: <LogIn size={16} className="text-primary-ink" />,
    color: 'text-primary-ink bg-accent',
  },
  onboarding_completed: {
    icon: <CheckCircle2 size={16} className="text-primary-ink" />,
    color: 'text-primary-ink bg-accent',
  },
};

export function History() {
  const navigate = useNavigate();
  const { t, language, dateLocale } = useLanguage();
  const isUk = language === 'uk';
  const { activityLog } = useAppContext();
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<ActivityModule | 'all'>('all');

  const filters: { key: ActivityModule | 'all'; label: string }[] = [
    { key: 'all', label: t('history.all') },
    { key: 'tasks', label: t('history.tasks') },
    { key: 'habits', label: t('history.habits') },
    { key: 'finance', label: t('history.finance') },
    { key: 'strategy', label: t('nav.goals') },
    { key: 'system', label: t('history.system') },
  ];

  const filtered = activityLog.filter(e => {
    const matchesFilter = activeFilter === 'all' || e.module === activeFilter;
    const matchesSearch =
      !search ||
      e.title.toLowerCase().includes(search.toLowerCase()) ||
      e.description?.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  function groupByDate(entries: ActivityEntry[]) {
    const groups: { date: string; items: ActivityEntry[] }[] = [];
    entries.forEach(entry => {
      const date = format(new Date(entry.timestamp), 'd MMMM yyyy', {
        locale: dateLocale,
      });
      const group = groups.find(g => g.date === date);
      if (group) group.items.push(entry);
      else groups.push({ date, items: [entry] });
    });
    return groups;
  }

  const grouped = groupByDate(filtered);

  return (
    <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-[1440px] mx-auto">
      <PageHero
        backButton={{ label: isUk ? 'Назад' : 'Back', onClick: () => navigate(-1) }}
        icon={<HistoryIcon className="h-4.5 w-4.5" />}
        title={t('history.title')}
        subtitle={t('history.eventsCount', { count: activityLog.length })}
        badge={
          <HelpTip
            title={t('history.helpTitle')}
            description={t('history.helpDesc')}
          />
        }
      />

      {/* Search & Module Filter */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3">
        <div className="relative">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={t('history.searchPlaceholder')}
            className="w-full rounded-xl border border-border bg-muted/50 py-2.5 pl-9 pr-4 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/60"
          />
        </div>

        <div className="inline-flex flex-wrap rounded-xl border border-border bg-muted/50 p-0.5 text-xs">
          {filters.map(f => (
            <button
              key={f.key}
              type="button"
              onClick={() => setActiveFilter(f.key)}
              className={`rounded-lg px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                activeFilter === f.key
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </section>

      {/* Date-grouped Event Log */}
      {grouped.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
          <HistoryIcon size={36} className="mx-auto mb-3 text-muted-foreground/45" />
          <p className="text-sm font-medium text-muted-foreground">{t('history.empty')}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(group => (
            <section
              key={group.date}
              className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden"
            >
              <div className="px-5 py-3 border-b border-border flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.date}
                </p>
                <span className="text-xs text-muted-foreground font-mono tabular-nums">
                  {group.items.length}
                </span>
              </div>
              <div className="divide-y divide-border/80">
                {group.items.map(entry => {
                  const cfg = TYPE_ICONS[entry.type] ?? {
                    icon: <Zap size={15} />,
                    color: 'text-muted-foreground bg-muted',
                  };
                  return (
                    <div
                      key={entry.id}
                      className="flex items-start gap-3.5 px-5 py-3.5 hover:bg-muted/35 transition-colors"
                    >
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${cfg.color}`}
                      >
                        {cfg.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold leading-snug text-foreground">
                          {entry.title}
                        </p>
                        {entry.description && (
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {entry.description}
                          </p>
                        )}
                      </div>
                      <span className="mt-0.5 shrink-0 text-xs font-medium text-muted-foreground font-mono tabular-nums">
                        {format(new Date(entry.timestamp), 'HH:mm')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}