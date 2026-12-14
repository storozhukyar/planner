import { ReactNode, useState } from 'react';
import { ArrowRight, Compass, Lightbulb, RefreshCw, Sparkles } from 'lucide-react';
import { useAuth } from './AuthContext';
import { NexosLogo } from '../components/NexosLogo';
import { useLanguage } from '../i18n/LanguageContext';
import { LANGUAGES, type Language } from '../i18n/translations';

const TOTAL_SPLASH_MESSAGES = 15;
let activeSplashIdx: number | null = null;

function getInitialSplashIdx(): number {
  if (activeSplashIdx === null) {
    activeSplashIdx = Math.floor(Math.random() * TOTAL_SPLASH_MESSAGES);
  }
  return activeSplashIdx;
}

function Shell({ children }: { children: ReactNode }) {
  const { t, language, setLanguage } = useLanguage();
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center p-5"
      style={{
        backgroundImage:
          'linear-gradient(135deg, var(--shell-from, #0f172a), var(--shell-via, #1e3a5f), var(--shell-to, #0f172a))',
      }}
    >
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center">
          <NexosLogo size={64} />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">{t('app.name')}</h1>
          <p className="mt-1 text-center text-sm text-white/75">{t('app.tagline')}</p>
        </div>

        <div className="mb-4 flex flex-wrap justify-center gap-1.5">
          {(Object.entries(LANGUAGES) as [Language, (typeof LANGUAGES)[Language]][]).map(([code, meta]) => (
            <button
              key={code}
              type="button"
              onClick={() => setLanguage(code)}
              className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-all ${
                language === code
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'bg-white/10 text-white/85 hover:bg-white/20'
              }`}
            >
              {meta.flag} {code.toUpperCase()}
            </button>
          ))}
        </div>

        {children}
      </div>
    </div>
  );
}

function Card({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-white/15 bg-card p-6 shadow-xl">
      {children}
    </div>
  );
}

export function Splash({
  readyToEnter = false,
  onSkip,
  onInteract,
}: {
  readyToEnter?: boolean;
  onSkip?: () => void;
  onInteract?: () => void;
}) {
  const { t } = useLanguage();
  const [msgIdx, setMsgIdx] = useState<number>(getInitialSplashIdx);

  const pickAnother = () => {
    const offset = 1 + Math.floor(Math.random() * (TOTAL_SPLASH_MESSAGES - 1));
    const next = (msgIdx + offset) % TOTAL_SPLASH_MESSAGES;
    activeSplashIdx = next;
    setMsgIdx(next);
    onInteract?.();
  };

  const meta =
    msgIdx < 5
      ? {
          catKey: 'splash.cat.tip',
          Icon: Lightbulb,
          badgeClass: 'border-amber-300/30 bg-amber-400/20 text-amber-200',
        }
      : msgIdx < 10
        ? {
            catKey: 'splash.cat.wish',
            Icon: Sparkles,
            badgeClass: 'border-sky-300/30 bg-sky-400/20 text-sky-200',
          }
        : {
            catKey: 'splash.cat.prediction',
            Icon: Compass,
            badgeClass: 'border-violet-300/30 bg-violet-400/20 text-violet-200',
          };

  const { Icon } = meta;

  return (
    <Shell>
      <div className="space-y-4">
        <div className="rounded-xl border border-white/15 bg-white/10 p-5 shadow-lg backdrop-blur-md">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold tracking-wide ${meta.badgeClass}`}>
              <Icon size={13} />
              {t(meta.catKey)}
            </span>
            <button
              type="button"
              onClick={pickAnother}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/85 transition-colors hover:bg-white/20 active:scale-[0.98]"
            >
              <RefreshCw size={12} />
              {t('splash.another')}
            </button>
          </div>
          <p className="text-sm leading-relaxed font-medium text-white/95 sm:text-[15px]">
            “{t(`splash.msg.${msgIdx}`)}”
          </p>
        </div>

        <div className="flex flex-col items-center gap-2.5 pt-1">
          {!readyToEnter ? (
            <>
              <div className="h-7 w-7 animate-spin rounded-full border-[3px] border-white/20 border-t-white" />
              <p className="text-xs font-medium text-white/80">{t('common.loading')}</p>
            </>
          ) : (
            onSkip && (
              <button
                type="button"
                onClick={onSkip}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-white/20 bg-white/15 px-4 py-2 text-xs font-bold text-white shadow-sm backdrop-blur-sm transition-all hover:bg-white/25 active:scale-[0.98]"
              >
                {t('common.next')}
                <ArrowRight size={14} />
              </button>
            )
          )}
        </div>
      </div>
    </Shell>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
      <path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const { status, user, error, signIn, signOut } = useAuth();
  const { t } = useLanguage();

  if (status === 'ready') return <>{children}</>;
  if (status === 'loading' || status === 'checking') return <Splash />;

  if (status === 'unconfigured') {
    return (
      <Shell>
        <Card>
          <h2 className="mb-2 text-lg font-bold text-gray-900 dark:text-white">{t('auth.unconfiguredTitle')}</h2>
          <p className="mb-3 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
            {t('auth.unconfiguredDesc')}
          </p>
        </Card>
      </Shell>
    );
  }

  if (status === 'denied') {
    return (
      <Shell>
        <Card>
          <h2 className="mb-2 text-lg font-bold text-gray-900 dark:text-white">{t('auth.deniedTitle')}</h2>
          <p className="mb-5 text-sm text-gray-600 dark:text-gray-400">
            {t('auth.deniedDesc', { email: user?.email || '' })}
          </p>
          <button
            onClick={signOut}
            className="w-full rounded-xl bg-gray-100 py-3 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
          >
            {t('auth.switchAccount')}
          </button>
        </Card>
      </Shell>
    );
  }

  return (
    <Shell>
      <Card>
        <h2 className="mb-1 text-xl font-bold text-gray-900 dark:text-white">{t('auth.signInTitle')}</h2>
        <p className="mb-5 text-sm text-gray-500 dark:text-gray-400">
          {t('auth.syncDesc')}
        </p>
        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:border-rose-900/30 dark:bg-rose-900/20 dark:text-rose-400">
            {error.startsWith('auth.') ? t(error) : error}
          </div>
        )}
        <button
          onClick={signIn}
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-gray-200 bg-white py-3.5 font-bold text-gray-800 shadow-sm transition-all hover:bg-gray-50 active:scale-[0.98] dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700"
        >
          <GoogleMark />
          {t('auth.googleSignIn')}
        </button>
      </Card>
    </Shell>
  );
}
