import { Cloud, CloudOff, AlertTriangle, Loader2 } from 'lucide-react';
import { useSyncStatus } from '../data/sync';
import { useLanguage } from '../i18n/LanguageContext';

export function SyncStatusBadge({ compact = false }: { compact?: boolean }) {
  const { online, pendingCount, inflightCount, lastError } = useSyncStatus();
  const { t } = useLanguage();

  let badgeClass = 'bg-card/85 text-muted-foreground border-border';
  let icon = <Cloud size={12} />;
  let label = t('sync.synced');

  if (lastError) {
    badgeClass = 'bg-destructive/12 text-destructive border-destructive/30';
    icon = <AlertTriangle size={12} />;
    label = t('sync.error');
  } else if (!online) {
    badgeClass = 'bg-muted text-muted-foreground border-border';
    icon = <CloudOff size={12} />;
    label = t('sync.offline');
  } else if (inflightCount > 0 || pendingCount > 0) {
    badgeClass = 'bg-accent text-accent-foreground border-primary/25';
    icon = <Loader2 size={12} className="animate-spin" />;
    label = t('sync.saving');
  }

  return (
    <span
      title={lastError || label}
      aria-label={label}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors ${badgeClass}`}
    >
      {icon}
      {!compact && <span className="truncate">{label}</span>}
    </span>
  );
}
