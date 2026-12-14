import { Component, type ErrorInfo, type ReactNode } from 'react';
import { isRouteErrorResponse, useNavigate, useRouteError } from 'react-router';
import { AlertTriangle, Home, RotateCw } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export function isDynamicImportError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : '';
  const lower = msg.toLowerCase();
  return (
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('importing a module script failed') ||
    lower.includes('error loading dynamically imported module') ||
    lower.includes('loading chunk') ||
    lower.includes('chunkloaderror') ||
    lower.includes('unable to preload css')
  );
}

function getErrorDescription(error: unknown, isUk: boolean): { title: string; subtitle: string } {
  if (isDynamicImportError(error)) {
    return {
      title: isUk ? 'Оновлення модуля сторінки' : 'Module refresh needed',
      subtitle: isUk
        ? 'Версія застосунку на сервері змінилась або з’єднання перервалося. Оновіть сторінку, щоб завантажити актуальний розділ.'
        : 'The app version changed on the server or the module connection was interrupted. Reload the page to fetch the latest view.',
    };
  }
  if (isRouteErrorResponse(error)) {
    return {
      title: `${error.status} — ${error.statusText || (isUk ? 'Сторінку не знайдено' : 'Page error')}`,
      subtitle: isUk
        ? 'Не вдалося відкрити запитаний маршрут. Поверніться на головну або оновіть сторінку.'
        : 'Could not open the requested route. Return to Dashboard or reload the page.',
    };
  }
  return {
    title: isUk ? 'Тимчасова помилка відображення' : 'Temporary view error',
    subtitle: isUk
      ? 'Сторінка зіткнулась із несподіваним збоєм. Ваші дані збережені — спробуйте оновити сторінку.'
      : 'This view hit an unexpected error. Your data is safe — try reloading the page.',
  };
}

function ErrorFallbackCard({
  error,
  onReset,
}: {
  error: unknown;
  onReset?: () => void;
}) {
  const { language } = useLanguage();
  const isUk = language === 'uk';
  const { title, subtitle } = getErrorDescription(error, isUk);

  let navigate: ReturnType<typeof useNavigate> | null = null;
  try {
    navigate = useNavigate();
  } catch {
    navigate = null;
  }

  const handleReload = () => {
    window.location.reload();
  };

  const handleGoHome = () => {
    onReset?.();
    if (navigate) {
      navigate('/');
    } else {
      window.location.hash = '#/';
      window.location.reload();
    }
  };

  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-background p-6">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-foreground">
            <AlertTriangle size={18} />
          </div>
          <div className="min-w-0 space-y-1">
            <h1 className="text-base font-semibold text-foreground">{title}</h1>
            <p className="text-xs leading-relaxed text-muted-foreground">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleReload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
          >
            <RotateCw size={14} />
            <span>{isUk ? 'Оновити сторінку' : 'Reload page'}</span>
          </button>

          <button
            type="button"
            onClick={handleGoHome}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 py-2 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors"
          >
            <Home size={14} />
            <span>{isUk ? 'На головну' : 'Go to Dashboard'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function RouteErrorFallback() {
  const error = useRouteError();
  return <ErrorFallbackCard error={error} />;
}

interface AppErrorBoundaryState {
  error: Error | null;
}

export class AppErrorBoundary extends Component<{ children: ReactNode }, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('NEXOS boundary caught error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <ErrorFallbackCard
          error={this.state.error}
          onReset={() => this.setState({ error: null })}
        />
      );
    }
    return this.props.children;
  }
}
