import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  BellOff,
  CheckCheck,
  Info,
  Settings,
  Trash2,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { HelpTip } from '../components/HelpTip';
import { PageHero } from '../components/PageHero';
import { useAppContext, AppNotification, NotificationType } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import {
  getWebNotificationPermission,
  requestWebNotificationPermission,
  showWebNotification,
} from '../utils/webNotifications';

const TYPE_STYLE: Record<
  NotificationType,
  { icon: ReactNode; iconBg: string; dotColor: string }
> = {
  critical: {
    icon: <AlertCircle size={18} />,
    iconBg: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
    dotColor: 'bg-rose-500',
  },
  warning: {
    icon: <AlertTriangle size={18} />,
    iconBg: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
    dotColor: 'bg-amber-500',
  },
  info: {
    icon: <Info size={18} />,
    iconBg: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
    dotColor: 'bg-sky-500',
  },
};

export function Notifications() {
  const navigate = useNavigate();
  const { t, language, dateLocale, intlLocale } = useLanguage();
  const isUk = language === 'uk';
  const {
    notifications,
    markNotificationRead,
    markAllRead,
    dismissNotification,
    unreadCount,
  } = useAppContext();
  const [filter, setFilter] = useState<'all' | NotificationType>('all');
  const [webPerm, setWebPerm] = useState(getWebNotificationPermission);

  const filtered = notifications.filter(n => filter === 'all' || n.type === filter);
  const grouped = groupByDate(filtered);

  function groupByDate(notifs: AppNotification[]) {
    const groups: { label: string; items: AppNotification[] }[] = [];
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    const map = new Map<string, AppNotification[]>();

    notifs.forEach(n => {
      const d = new Date(n.timestamp).toDateString();
      const key =
        d === today
          ? t('common.today')
          : d === yesterday
          ? t('common.yesterday')
          : new Date(n.timestamp).toLocaleDateString(intlLocale, {
              day: 'numeric',
              month: 'long',
            });
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(n);
    });

    map.forEach((items, label) => groups.push({ label, items }));
    return groups;
  }

  return (
    <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-[1440px] mx-auto">
      <PageHero
        backButton={{ label: isUk ? 'Назад' : 'Back', onClick: () => navigate(-1) }}
        icon={<Bell className="h-4.5 w-4.5" />}
        iconClassName="bg-rose-500/12 text-rose-600 dark:text-rose-400"
        title={t('notif.title')}
        subtitle={
          unreadCount > 0
            ? t('notif.unreadCount', { count: unreadCount })
            : t('notif.allCleanDesc')
        }
        badge={
          <HelpTip
            title={t('notif.helpTitle')}
            description={t('notif.helpDesc')}
          />
        }
        actions={
          <>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-3.5 py-2 text-xs font-semibold shadow-xs transition-colors"
              >
                <CheckCheck size={14} />
                <span>{t('notif.mark_all')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3.5 py-2 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors"
            >
              <Settings size={14} />
              <span>{t('notif.settingsBtn')}</span>
            </button>
          </>
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl border border-border bg-muted/50 p-0.5 text-xs">
          {(['all', 'critical', 'warning', 'info'] as const).map(f => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                filter === f
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {f === 'all'
                ? `${t('notif.all')} (${notifications.length})`
                : f === 'critical'
                ? t('notif.critical')
                : f === 'warning'
                ? t('notif.warning')
                : t('notif.info')}
            </button>
          ))}
        </div>
      </div>

      {/* Browser Push Banner */}
      {webPerm !== 'unsupported' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-accent/60 px-5 py-3.5 shadow-xs">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-foreground">{t('notif.browserTitle')}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{t('notif.browserDesc')}</p>
          </div>
          {webPerm === 'default' ? (
            <button
              type="button"
              onClick={async () => {
                const res = await requestWebNotificationPermission();
                setWebPerm(res);
              }}
              className="rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover shrink-0"
            >
              {t('notif.browserBtn')}
            </button>
          ) : webPerm === 'granted' ? (
            <button
              type="button"
              onClick={() =>
                void showWebNotification('NEXOS', t('notif.browserTestBody'), 'nexos-test')
              }
              className="rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-medium text-foreground shadow-xs hover:bg-muted/60 shrink-0"
            >
              {t('notif.browserTestBtn')}
            </button>
          ) : (
            <span className="rounded-lg bg-rose-500/12 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              {t('notif.browserDenied')}
            </span>
          )}
        </div>
      )}

      {/* Notifications Groups */}
      {notifications.length === 0 ? (
        <EmptyState title={t('notif.allCleanTitle')} desc={t('notif.allCleanDesc')} />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 p-12 text-center">
          <BellOff size={36} className="mx-auto mb-3 text-muted-foreground/45" />
          <p className="text-sm font-medium text-muted-foreground">{t('notif.emptyType')}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(group => (
            <section
              key={group.label}
              className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden"
            >
              <div className="px-5 py-3 border-b border-border flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </p>
                <span className="text-xs text-muted-foreground font-mono tabular-nums">
                  {group.items.length}
                </span>
              </div>
              <div className="divide-y divide-border/80">
                {group.items.map(notif => (
                  <NotificationRow
                    key={notif.id}
                    notif={notif}
                    dateLocale={dateLocale}
                    deleteTitle={t('notif.deleteTooltip')}
                    onRead={markNotificationRead}
                    onDismiss={dismissNotification}
                    onAction={path => navigate(path)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function NotificationRow({
  notif,
  dateLocale,
  deleteTitle,
  onRead,
  onDismiss,
  onAction,
}: {
  notif: AppNotification;
  dateLocale: ReturnType<typeof useLanguage>['dateLocale'];
  deleteTitle: string;
  onRead: (id: number) => void;
  onDismiss: (id: number) => void;
  onAction: (path: string) => void;
}) {
  const cfg = TYPE_STYLE[notif.type];
  const timeAgo = formatDistanceToNow(new Date(notif.timestamp), {
    addSuffix: true,
    locale: dateLocale,
  });

  return (
    <div
      onClick={() => !notif.read && onRead(notif.id)}
      className={`relative px-5 py-4 transition-colors cursor-pointer hover:bg-muted/35 ${
        !notif.read ? 'bg-accent/25' : 'opacity-80'
      }`}
    >
      <div className="flex items-start gap-3.5">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${cfg.iconBg}`}
        >
          {cfg.icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {!notif.read && (
                <span className={`h-2 w-2 rounded-full shrink-0 ${cfg.dotColor}`} />
              )}
              <span className="text-sm font-semibold text-foreground truncate">
                {notif.title}
              </span>
            </div>
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground shrink-0">
              {notif.module}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {notif.message}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground font-mono tabular-nums">
              {timeAgo}
            </span>
            <div className="flex items-center gap-2">
              {notif.action && (
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    onAction(notif.action!.path);
                  }}
                  className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-primary-ink hover:bg-muted/60"
                >
                  {notif.action.label} →
                </button>
              )}
              <button
                type="button"
                title={deleteTitle}
                aria-label={deleteTitle}
                onClick={e => {
                  e.stopPropagation();
                  onDismiss(notif.id);
                }}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-rose-500/25 bg-card text-rose-600/80 dark:text-rose-400/85 transition-colors hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/12"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400">
        <Bell size={26} />
      </div>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1.5 text-sm text-muted-foreground max-w-md mx-auto">{desc}</p>
    </div>
  );
}