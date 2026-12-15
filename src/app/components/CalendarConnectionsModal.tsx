import { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  Copy,
  Link2,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
  Video,
} from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from './Modal';
import { useExternalCalendars } from '../context/ExternalCalendarContext';
import { useLanguage } from '../i18n/LanguageContext';
import type { ExternalCalendarSource } from '../utils/icsParser';

const DEV_CALLBACK_URL =
  'https://ais-dev-rvf6adqyrymykeux2jmre3-1036332079633.europe-west2.run.app/auth/callback';
const SHARED_CALLBACK_URL =
  'https://ais-pre-rvf6adqyrymykeux2jmre3-1036332079633.europe-west2.run.app/auth/callback';

export function CalendarConnectionsModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { language } = useLanguage();
  const isUk = language === 'uk';
  const {
    google,
    teams,
    icsFeeds,
    syncing,
    lastSyncedAt,
    connectGoogle,
    disconnectGoogle,
    toggleGoogleCalendar,
    connectTeams,
    disconnectTeams,
    toggleTeamsCalendar,
    addIcsFeed,
    toggleIcsFeed,
    removeIcsFeed,
    refreshAll,
  } = useExternalCalendars();

  const [showTeamsSetup, setShowTeamsSetup] = useState(false);
  const [icsName, setIcsName] = useState('');
  const [icsUrl, setIcsUrl] = useState('');
  const [icsSource, setIcsSource] = useState<ExternalCalendarSource>('teams');
  const [addingIcs, setAddingIcs] = useState(false);
  const [icsFormError, setIcsFormError] = useState<string | null>(null);

  const handleCopyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(isUk ? 'Скопійовано' : 'Copied');
    } catch {
      toast.error(isUk ? 'Не вдалося скопіювати' : 'Copy failed');
    }
  };

  const handleAddIcs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!icsUrl.trim()) return;
    setAddingIcs(true);
    setIcsFormError(null);
    try {
      const defaultName =
        icsSource === 'teams'
          ? 'Microsoft Teams (.ics)'
          : icsSource === 'google'
            ? 'Google Calendar (.ics)'
            : 'Calendar Feed';
      await addIcsFeed({
        name: icsName.trim() || defaultName,
        url: icsUrl.trim(),
        source: icsSource,
      });
      setIcsName('');
      setIcsUrl('');
      toast.success(isUk ? 'Календар додано та синхронізовано' : 'Calendar feed added and synced');
    } catch (err) {
      setIcsFormError(
        err instanceof Error
          ? err.message
          : isUk
            ? 'Не вдалося завантажити .ics календар'
            : 'Failed to load .ics feed'
      );
    } finally {
      setAddingIcs(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isUk ? 'Підключення календарів' : 'Calendar connections'}
      size="lg"
    >
      <div className="space-y-4">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/35 px-4 py-2.5 text-xs">
          <div className="min-w-0 text-muted-foreground">
            {lastSyncedAt
              ? `${isUk ? 'Остання синхронізація' : 'Last synced'}: ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
              : isUk
                ? 'Синхронізація відбувається лише для обраних вами акаунтів і посилань.'
                : 'Only explicitly connected accounts and feeds are synced.'}
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={() => void refreshAll()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-sky-600 dark:text-sky-400 ${syncing ? 'animate-spin' : ''}`} />
            <span>{isUk ? 'Оновити зараз' : 'Sync now'}</span>
          </button>
        </div>

        {/* 1. Google Calendar Card */}
        <section className="rounded-2xl border border-border bg-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 border-b border-border">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/12 text-[#4285F4] dark:text-sky-400">
                <Calendar className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-foreground">Google Calendar</h4>
                <p className="text-[11px] text-muted-foreground truncate">
                  {!google.needsAuth && google.userEmail
                    ? google.userEmail
                    : isUk
                      ? 'Синхронізація подій і посилань Google Meet (лише перегляд)'
                      : 'Read-only sync of your calendars and Google Meet events'}
                </p>
              </div>
            </div>

            {!google.needsAuth && (
              <button
                type="button"
                onClick={() => void disconnectGoogle()}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-destructive hover:border-destructive/30 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{isUk ? 'Відключити' : 'Disconnect'}</span>
              </button>
            )}
          </div>

          <div className="p-4 space-y-3">
            {google.error && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="flex-1">{google.error}</span>
              </div>
            )}

            {google.isCheckingAuth ? (
              <div className="space-y-2 py-1">
                <div className="h-9 w-48 rounded-lg bg-muted animate-pulse" />
                <div className="h-4 w-64 rounded bg-muted animate-pulse" />
              </div>
            ) : google.needsAuth ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {isUk
                    ? 'Увійдіть через Google, щоб обрати календарі та автоматично бачити події в Планері й на екрані «Сьогодні».'
                    : 'Sign in with Google to choose calendars and display upcoming events in Planner and Today.'}
                </p>
                {/* Official-style Sign in with Google button */}
                <button
                  type="button"
                  disabled={google.isSigningIn}
                  onClick={() => void connectGoogle()}
                  className="inline-flex shrink-0 items-center gap-2.5 rounded-xl border border-[#747775]/40 bg-white px-4 py-2 text-xs font-medium text-[#1f1f1f] shadow-xs hover:bg-[#f8f9fa] active:bg-[#e8eaed] transition-colors disabled:opacity-60"
                >
                  {google.isSigningIn ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#4285F4]" />
                  ) : (
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                    </svg>
                  )}
                  <span>Sign in with Google</span>
                </button>
              </div>
            ) : google.loading && google.calendars.length === 0 ? (
              <div className="space-y-2 py-1">
                <div className="h-7 w-full rounded-lg bg-muted animate-pulse" />
                <div className="h-7 w-4/5 rounded-lg bg-muted animate-pulse" />
              </div>
            ) : google.calendars.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {isUk ? 'Календарів у цьому акаунті не знайдено.' : 'No calendars found in this account.'}
              </p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                <p className="text-[11px] font-medium text-muted-foreground mb-1">
                  {isUk ? 'Оберіть календарі для відображення:' : 'Select calendars to display:'}
                </p>
                {google.calendars.map(cal => {
                  const checked = google.selectedCalendarIds.includes(cal.id);
                  return (
                    <label
                      key={cal.id}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-border/70 bg-muted/25 px-3 py-2 text-xs cursor-pointer hover:bg-muted/45 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0 border border-black/10"
                          style={{ backgroundColor: cal.color || 'var(--primary)' }}
                        />
                        <span className="truncate font-medium text-foreground">{cal.name}</span>
                        {cal.primary && (
                          <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-medium text-sky-700 dark:text-sky-300 shrink-0">
                            {isUk ? 'Основний' : 'Primary'}
                          </span>
                        )}
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleGoogleCalendar(cal.id)}
                        className="h-4 w-4 rounded accent-primary shrink-0"
                      />
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 2. Microsoft Teams / Microsoft 365 Card */}
        <section className="rounded-2xl border border-border bg-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 border-b border-border">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-[#5B5FC7] dark:text-indigo-400">
                <Video className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-foreground">Microsoft Teams Calendar</h4>
                <p className="text-[11px] text-muted-foreground truncate">
                  {teams.connected && teams.account
                    ? `${teams.account.displayName}${teams.account.email ? ` (${teams.account.email})` : ''}`
                    : isUk
                      ? 'Календар Microsoft 365, онлайн-зустрічі Teams та посилання на дзвінки'
                      : 'Microsoft 365 calendar, Teams meetings, and join links'}
                </p>
              </div>
            </div>

            {teams.connected && (
              <button
                type="button"
                onClick={() => void disconnectTeams()}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-destructive hover:border-destructive/30 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{isUk ? 'Відключити' : 'Disconnect'}</span>
              </button>
            )}
          </div>

          <div className="p-4 space-y-3">
            {teams.error && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="flex-1">{teams.error}</span>
              </div>
            )}

            {teams.isCheckingStatus ? (
              <div className="h-9 w-56 rounded-lg bg-muted animate-pulse" />
            ) : !teams.connected ? (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {teams.configured
                      ? isUk
                        ? 'Підключіть робочий або особистий акаунт Microsoft, щоб бачити зустрічі Teams і переходити до дзвінків в один клік.'
                        : 'Connect your Microsoft account to sync Teams meetings and open join links directly.'
                      : isUk
                        ? 'Для прямого входу Microsoft Teams задайте MICROSOFT_CLIENT_ID та MICROSOFT_CLIENT_SECRET у Settings > Secrets, або додайте .ics посилання нижче.'
                        : 'Set MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET in Settings > Secrets for direct Teams sign-in, or use an .ics feed link below.'}
                  </p>
                  <button
                    type="button"
                    disabled={teams.isConnecting}
                    onClick={() => void connectTeams()}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#5B5FC7] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#4F52B2] transition-colors disabled:opacity-60"
                  >
                    {teams.isConnecting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Video className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isUk ? 'Підключити Microsoft Teams' : 'Connect Microsoft Teams'}
                    </span>
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowTeamsSetup(v => !v)}
                    className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    {showTeamsSetup
                      ? isUk
                        ? 'Сховати параметри Redirect URI'
                        : 'Hide Redirect URI details'
                      : isUk
                        ? 'Показати Redirect URI для налаштування Microsoft Entra'
                        : 'Show Redirect URI for Microsoft Entra setup'}
                  </button>
                </div>

                {showTeamsSetup && (
                  <div className="rounded-xl border border-border bg-muted/35 p-3 space-y-2 text-[11px] text-muted-foreground">
                    <p className="font-semibold text-foreground">
                      {isUk ? 'Redirect URIs (Web) для Azure / Entra ID:' : 'Redirect URIs (Web) for Azure / Entra ID:'}
                    </p>
                    {[
                      { label: isUk ? 'Development URL' : 'Development URL', url: DEV_CALLBACK_URL },
                      { label: isUk ? 'Shared URL' : 'Shared URL', url: SHARED_CALLBACK_URL },
                    ].map(row => (
                      <div
                        key={row.url}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5"
                      >
                        <div className="min-w-0">
                          <span className="block text-[10px] text-muted-foreground">{row.label}</span>
                          <code className="block truncate text-[11px] font-mono text-foreground">
                            {row.url}
                          </code>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyText(row.url)}
                          className="rounded-md p-1 text-muted-foreground hover:text-foreground shrink-0"
                          aria-label="Copy"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    <p>
                      {isUk ? 'Потрібні секрети:' : 'Required Secrets:'}{' '}
                      <code className="font-mono text-foreground">MICROSOFT_CLIENT_ID</code>,{' '}
                      <code className="font-mono text-foreground">MICROSOFT_CLIENT_SECRET</code>
                    </p>
                  </div>
                )}
              </div>
            ) : teams.loading && teams.calendars.length === 0 ? (
              <div className="space-y-2 py-1">
                <div className="h-7 w-full rounded-lg bg-muted animate-pulse" />
                <div className="h-7 w-3/4 rounded-lg bg-muted animate-pulse" />
              </div>
            ) : teams.calendars.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {isUk ? 'Календарів у цьому Microsoft акаунті не знайдено.' : 'No calendars found in this Microsoft account.'}
              </p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                <p className="text-[11px] font-medium text-muted-foreground mb-1">
                  {isUk ? 'Оберіть календарі Teams / Outlook:' : 'Select Teams / Outlook calendars:'}
                </p>
                {teams.calendars.map(cal => {
                  const checked = teams.selectedCalendarIds.includes(cal.id);
                  return (
                    <label
                      key={cal.id}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-border/70 bg-muted/25 px-3 py-2 text-xs cursor-pointer hover:bg-muted/45 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0 border border-black/10"
                          style={{ backgroundColor: cal.color || 'var(--primary)' }}
                        />
                        <span className="truncate font-medium text-foreground">{cal.name}</span>
                        {cal.primary && (
                          <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700 dark:text-indigo-300 shrink-0">
                            {isUk ? 'Основний' : 'Primary'}
                          </span>
                        )}
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTeamsCalendar(cal.id)}
                        className="h-4 w-4 rounded accent-indigo-600 shrink-0"
                      />
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 3. Direct ICS / WebCal Feed URLs (Outlook / Teams / Public iCal) */}
        <section className="rounded-2xl border border-border bg-card overflow-hidden">
          <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-border">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-500/12 text-teal-600 dark:text-teal-400">
              <Link2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-foreground">
                {isUk ? 'Посилання на календар (.ics / WebCal)' : 'Calendar URL feed (.ics / WebCal)'}
              </h4>
              <p className="text-[11px] text-muted-foreground">
                {isUk
                  ? 'Працює одразу без прав адміністратора Azure: вставте опубліковане посилання з Outlook/Teams або Google.'
                  : 'Works immediately without tenant admin setup: paste an Outlook, Teams, or Google .ics link.'}
              </p>
            </div>
          </div>

          <div className="p-4 space-y-3">
            <form onSubmit={handleAddIcs} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  value={icsName}
                  onChange={e => setIcsName(e.target.value)}
                  placeholder={isUk ? 'Назва (напр. Робота Teams)' : 'Label (e.g. Work Teams)'}
                  className="sm:col-span-5 rounded-xl border border-border bg-muted/35 px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
                />
                <select
                  value={icsSource}
                  onChange={e => setIcsSource(e.target.value as ExternalCalendarSource)}
                  className="sm:col-span-3 rounded-xl border border-border bg-muted/35 px-2.5 py-2 text-xs text-foreground outline-none focus:border-primary"
                >
                  <option value="teams">Microsoft Teams</option>
                  <option value="google">Google Calendar</option>
                  <option value="ics">{isUk ? 'Інший iCal' : 'Other iCal'}</option>
                </select>
                <div className="sm:col-span-4 flex gap-2">
                  <button
                    type="submit"
                    disabled={addingIcs || !icsUrl.trim()}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors disabled:opacity-50"
                  >
                    {addingIcs ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    <span>{isUk ? 'Додати стрічку' : 'Add feed'}</span>
                  </button>
                </div>
              </div>
              <input
                type="url"
                value={icsUrl}
                onChange={e => setIcsUrl(e.target.value)}
                placeholder="https://outlook.office365.com/owa/calendar/.../calendar.ics"
                className="w-full rounded-xl border border-border bg-muted/35 px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
              />
              {icsFormError && (
                <p className="text-xs text-destructive flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{icsFormError}</span>
                </p>
              )}
            </form>

            {icsFeeds.length > 0 && (
              <div className="divide-y divide-border/70 rounded-xl border border-border/80 overflow-hidden">
                {icsFeeds.map(feed => (
                  <div
                    key={feed.id}
                    className="flex items-center justify-between gap-2.5 px-3 py-2.5 bg-muted/15 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => toggleIcsFeed(feed.id)}
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        feed.enabled
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-card text-transparent'
                      }`}
                      aria-label={feed.name}
                    >
                      <Check className="h-3 w-3" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-foreground truncate">{feed.name}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase shrink-0 ${
                            feed.source === 'teams'
                              ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                              : feed.source === 'google'
                                ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                : 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                          }`}
                        >
                          {feed.source}
                        </span>
                      </div>
                      {feed.lastError ? (
                        <p className="text-[11px] text-destructive truncate">{feed.lastError}</p>
                      ) : (
                        <p className="text-[11px] text-muted-foreground truncate">{feed.url}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeIcsFeed(feed.id)}
                      className="rounded-lg p-1.5 text-rose-600/80 dark:text-rose-400/85 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/12 transition-colors shrink-0"
                      aria-label={isUk ? 'Видалити' : 'Remove'}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </Modal>
  );
}
