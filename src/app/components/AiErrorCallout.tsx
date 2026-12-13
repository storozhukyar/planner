import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, Server, XCircle } from 'lucide-react';
import { AIConfigError, checkAiServerHealth, type AiServerHealth } from '../ai/nexosAi';
import { useLanguage } from '../i18n/LanguageContext';

interface AiErrorCalloutProps {
  error: string | Error | null;
  onRetry?: () => void;
  className?: string;
}

export function AiErrorCallout({ error, onRetry, className = '' }: AiErrorCalloutProps) {
  const { language } = useLanguage();
  const [health, setHealth] = useState<AiServerHealth | null>(null);
  const [checking, setChecking] = useState(false);

  const errText = error instanceof Error ? error.message : (error || '');
  const code = error instanceof AIConfigError ? error.code : undefined;
  const isConfigErr =
    code === 'MISSING_GEMINI_API_KEY' ||
    code === 'INVALID_GEMINI_API_KEY' ||
    code === 'MISSING_FIREBASE_PROJECT_ID' ||
    code === 'STATIC_HOST_PROXY' ||
    code === 'NETWORK_UNREACHABLE' ||
    /FIREBASE_PROJECT_ID|GEMINI_API_KEY|HTTP 405|CORS/i.test(errText);
  const isUk = language === 'uk';

  const runHealthCheck = async () => {
    setChecking(true);
    try {
      const h = await checkAiServerHealth();
      setHealth(h);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (!error) {
      setHealth(null);
      return;
    }
    if (isConfigErr) {
      void runHealthCheck();
    }
  }, [errText, isConfigErr]);

  if (!error) return null;

  const isGitHubPages = typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');

  return (
    <div
      className={`rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/25 p-4 text-sm ${className}`}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0 space-y-2.5">
          <p className="text-red-800 dark:text-red-200 font-medium leading-relaxed break-words">
            {errText}
          </p>

          {isConfigErr && (
            <div className="pt-2 border-t border-red-200/80 dark:border-red-900/50 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <Server className="h-3.5 w-3.5 text-slate-500" />
                  {isUk ? 'Діагностика підключення сервера' : 'Server Connection Diagnostics'}
                  {health?.runtimeTarget ? ` · ${health.runtimeTarget}` : ''}
                </span>
                <button
                  type="button"
                  onClick={runHealthCheck}
                  disabled={checking}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${checking ? 'animate-spin' : ''}`} />
                  {isUk ? 'Перевірити' : 'Recheck'}
                </button>
              </div>

              {health && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                  <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                    {health.reachable ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-red-600 shrink-0" />
                    )}
                    <span>{isUk ? 'API-сервер' : 'API server'}: {health.reachable ? 'OK' : (isUk ? 'недоступний' : 'unreachable')}</span>
                  </div>

                  <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                    {health.aiConfigured ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-red-600 shrink-0" />
                    )}
                    <span>GEMINI_API_KEY: {health.aiConfigured ? 'OK' : (isUk ? 'не знайдено' : 'missing')}</span>
                  </div>

                  <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                    {health.firebaseProjectResolved ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-red-600 shrink-0" />
                    )}
                    <span>
                      Firebase Project ID: {health.firebaseProjectResolved ? `${health.projectIdSource || 'OK'}` : (isUk ? 'не задано' : 'unset')}
                    </span>
                  </div>

                  {isGitHubPages && (
                    <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      {health.corsConfigured ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                      )}
                      <span>ALLOWED_ORIGINS (GitHub Pages): {health.corsConfigured ? 'OK' : (isUk ? 'перевірте URL' : 'check origin')}</span>
                    </div>
                  )}
                </div>
              )}

              {(code === 'MISSING_FIREBASE_PROJECT_ID' || health?.firebaseProjectResolved === false) && (
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isUk
                    ? 'Порада: на Render у розділі Environment додайте FIREBASE_PROJECT_ID або VITE_FIREBASE_PROJECT_ID без лапок та збережіть з перезапуском сервісу.'
                    : 'Tip: On Render → Environment, set FIREBASE_PROJECT_ID or VITE_FIREBASE_PROJECT_ID (without quotes) and redeploy.'}
                </p>
              )}

              {(code === 'MISSING_GEMINI_API_KEY' || (health && health.reachable && !health.aiConfigured)) && (
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isUk
                    ? 'Порада: додайте актуальний GEMINI_API_KEY у змінні середовища хостингу (Render → Environment або AI Studio → Secrets).'
                    : 'Tip: Add a valid GEMINI_API_KEY in your hosting Environment variables or Secrets.'}
                </p>
              )}

              {health && !health.reachable && (
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isGitHubPages
                    ? (isUk
                      ? 'Ви відкриваєте застосунок на GitHub Pages: перевірте VITE_API_BASE_URL у GitHub Secrets та ALLOWED_ORIGINS на Render.'
                      : 'Running on GitHub Pages: check VITE_API_BASE_URL in GitHub Secrets and ALLOWED_ORIGINS on Render.')
                    : (isUk
                      ? 'Перевірте, чи запущений сервер (Render може пробуджуватись до 30 секунд після простою).'
                      : 'Check whether your backend server is awake (Render free tier may take up to 30s to wake).')}
                </p>
              )}
            </div>
          )}

          {onRetry && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-300 hover:underline"
              >
                <RefreshCw className="h-3 w-3" />
                {isUk ? 'Спробувати знову' : 'Try again'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
