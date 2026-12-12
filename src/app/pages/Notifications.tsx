import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ChevronLeft, Bell, BellOff, CheckCheck, Trash2, AlertTriangle, Info, AlertCircle, Settings } from 'lucide-react';
import { useAppContext, AppNotification, NotificationType } from '../context/AppContext';
import { Watermark } from '../components/Watermark';
import { HelpTip } from '../components/HelpTip';
import { formatDistanceToNow } from 'date-fns';
import { useLanguage } from '../i18n/LanguageContext';
import {
  getWebNotificationPermission,
  requestWebNotificationPermission,
  showWebNotification,
} from '../utils/webNotifications';

const TYPE_STYLE: Record<NotificationType, { bg: string; border: string; icon: ReactNode; iconBg: string }> = {
  critical: {
    bg: 'bg-rose-50 dark:bg-rose-900/10',
    border: 'border-rose-200 dark:border-rose-800/50',
    icon: <AlertCircle size={18} />,
    iconBg: 'bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400',
  },
  warning: {
    bg: 'bg-amber-50 dark:bg-amber-900/10',
    border: 'border-amber-200 dark:border-amber-800/50',
    icon: <AlertTriangle size={18} />,
    iconBg: 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400',
  },
  info: {
    bg: 'bg-blue-50 dark:bg-blue-900/10',
    border: 'border-blue-200 dark:border-blue-800/50',
    icon: <Info size={18} />,
    iconBg: 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400',
  },
};

const MODULE_EMOJI: Record<string, string> = {
  finance: '💰',
  tasks: '✅',
  habits: '🔥',
  strategy: '🎯',
  analytics: '📊',
  system: '⚙️',
};

export function Notifications() {
  const navigate = useNavigate();
  const { t, dateLocale, intlLocale } = useLanguage();
  const { notifications, markNotificationRead, markAllRead, dismissNotification, unreadCount } = useAppContext();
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
            : new Date(n.timestamp).toLocaleDateString(intlLocale, { day: 'numeric', month: 'long' });
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(n);
    });

    map.forEach((items, label) => groups.push({ label, items }));
    return groups;
  }

  return (
    <div className="flex min-h-full flex-col pb-6 md:pb-12">
      <div className="md:sticky md:top-0 z-20 border-b border-gray-200/50 bg-white/95 px-4 pb-4 pt-4 md:pt-6 backdrop-blur-xl dark:border-gray-800 dark:bg-[#121212]/95">
        <div className="mx-auto max-w-4xl">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate(-1)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
              >
                <ChevronLeft size={20} />
              </button>
              <div className="flex items-center gap-2">
                <div>
                  <h1 className="text-xl font-bold text-gray-900 dark:text-white">{t('notif.title')}</h1>
                  {unreadCount > 0 && <p className="text-[11px] text-gray-500">{t('notif.unreadCount', { count: unreadCount })}</p>}
                </div>
                <HelpTip
                  title={t('notif.helpTitle')}
                  description={t('notif.helpDesc')}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-600 dark:bg-blue-900/20 dark:text-blue-400"
                >
                  <CheckCheck size={14} /> {t('notif.mark_all')}
                </button>
              )}
              <button
                onClick={() => navigate('/settings')}
                className="flex items-center gap-1.5 rounded-xl bg-gray-100 px-3 py-1.5 text-xs font-bold text-gray-700 dark:bg-gray-800 dark:text-gray-200"
              >
                <Settings size={14} /> {t('notif.settingsBtn')}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(['all', 'critical', 'warning', 'info'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition-all ${
                  filter === f ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                }`}
              >
                {f === 'all'
                  ? `${t('notif.all')} (${notifications.length})`
                  : f === 'critical'
                    ? `🔴 ${t('notif.critical')}`
                    : f === 'warning'
                      ? `🟡 ${t('notif.warning')}`
                      : `🔵 ${t('notif.info')}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 py-4">
        {webPerm !== 'unsupported' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50/70 px-4 py-3 dark:border-blue-900/40 dark:bg-blue-900/15">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-gray-900 dark:text-white">{t('notif.browserTitle')}</p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">{t('notif.browserDesc')}</p>
            </div>
            {webPerm === 'default' ? (
              <button
                type="button"
                onClick={async () => {
                  const res = await requestWebNotificationPermission();
                  setWebPerm(res);
                }}
                className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
              >
                {t('notif.browserBtn')}
              </button>
            ) : webPerm === 'granted' ? (
              <button
                type="button"
                onClick={() => void showWebNotification('NEXOS', t('notif.browserTestBody'), 'nexos-test')}
                className="rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-blue-700 shadow-xs dark:bg-gray-800 dark:text-blue-300"
              >
                {t('notif.browserTestBtn')}
              </button>
            ) : (
              <span className="rounded-lg bg-rose-100 px-2.5 py-1 text-[10px] font-bold text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
                {t('notif.browserDenied')}
              </span>
            )}
          </div>
        )}
        {notifications.length === 0 ? (
          <EmptyState title={t('notif.allCleanTitle')} desc={t('notif.allCleanDesc')} />
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <BellOff size={48} className="mb-4 text-gray-200 dark:text-gray-700" />
            <p className="font-medium text-gray-500">{t('notif.emptyType')}</p>
          </div>
        ) : (
          grouped.map(group => (
            <div key={group.label}>
              <p className="mb-2 pl-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">{group.label}</p>
              <div className="space-y-2">
                {group.items.map(notif => (
                  <NotificationCard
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
            </div>
          ))
        )}
        <Watermark />
      </div>
    </div>
  );
}

function NotificationCard({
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
  const timeAgo = formatDistanceToNow(new Date(notif.timestamp), { addSuffix: true, locale: dateLocale });

  return (
    <div
      onClick={() => !notif.read && onRead(notif.id)}
      className={`relative rounded-[20px] border p-4 transition-all ${cfg.bg} ${cfg.border} ${!notif.read ? 'shadow-sm' : 'opacity-75'}`}
    >
      {!notif.read && <div className="absolute right-4 top-4 h-2 w-2 rounded-full bg-blue-600" />}
      <div className="flex items-start gap-3 pr-4">
        <div className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl ${cfg.iconBg}`}>{cfg.icon}</div>
        <div className="min-w-0 flex-1">
          <div className="mb-0.5 flex items-center gap-2">
            <span className="text-sm font-bold text-gray-900 dark:text-white">{notif.title}</span>
            <span className="text-[9px] font-bold uppercase text-gray-400">
              {MODULE_EMOJI[notif.module]} {notif.module}
            </span>
          </div>
          <p className="mb-2 text-xs leading-relaxed text-gray-600 dark:text-gray-300">{notif.message}</p>
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-gray-400">{timeAgo}</span>
            <div className="flex items-center gap-2">
              {notif.action && (
                <button
                  onClick={e => {
                    e.stopPropagation();
                    onAction(notif.action!.path);
                  }}
                  className="rounded-lg bg-white/60 px-2 py-1 text-[10px] font-bold text-blue-600 dark:bg-gray-800/60 dark:text-blue-400"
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
                className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/60 text-gray-400 transition-colors hover:text-rose-500 dark:bg-gray-800/60"
              >
                <Trash2 size={12} />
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
    <div className="flex flex-col items-center justify-center px-8 py-24 text-center">
      <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-gray-100 dark:bg-gray-800">
        <Bell size={36} className="text-gray-300 dark:text-gray-600" />
      </div>
      <h3 className="mb-2 text-lg font-bold text-gray-900 dark:text-white">{title}</h3>
      <p className="text-sm leading-relaxed text-gray-500">{desc}</p>
    </div>
  );
}