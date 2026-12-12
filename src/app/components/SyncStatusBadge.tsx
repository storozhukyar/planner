import { Cloud, CloudOff, AlertTriangle, Loader2 } from 'lucide-react';
import { useSyncStatus } from '../data/sync';
import { useLanguage } from '../i18n/LanguageContext';

export function SyncStatusBadge({ compact = false }: { compact?: boolean }) {
  const { online, pendingCount, inflightCount, lastError } = useSyncStatus();
  const { t } = useLanguage();

  let badgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800/40';
  let icon = <Cloud size={12} />;
  let label = t('sync.synced');

  if (lastError) {
    badgeClass = 'bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-900/20 dark:text-rose-300 dark:border-rose-800/40';
    icon = <AlertTriangle size={12} />;
    label = t('sync.error');
  } else if (!online) {
    badgeClass = 'bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-800/40';
    icon = <CloudOff size={12} />;
    label = t('sync.offline');
  } else if (inflightCount > 0 || pendingCount > 0) {
    badgeClass = 'bg-blue-50 text-blue-700 border-blue-200/70 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-800/40';
    icon = <Loader2 size={12} className="animate-spin" />;
    label = t('sync.saving');
  }

  return (
    <span
      title={lastError || label}
      aria-label={label}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold transition-colors ${badgeClass}`}
    >
      {icon}
      {!compact && <span className="truncate">{label}</span>}
    </span>
  );
}
