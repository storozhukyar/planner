import { useNavigate } from 'react-router';
import { ArrowRight, Lightbulb, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';

interface EvolutionHintProps {
  hintId: string;
  title: string;
  description: string;
  actionLabel?: string;
  actionPath?: string;
  onAction?: () => void;
  className?: string;
}

export function EvolutionHint({
  hintId,
  title,
  description,
  actionLabel,
  actionPath,
  onAction,
  className = '',
}: EvolutionHintProps) {
  const { evolution, dismissHint } = useAppContext();
  const { t } = useLanguage();
  const navigate = useNavigate();

  if (evolution.dismissedHints.includes(hintId)) {
    return null;
  }

  return (
    <div
      className={`rounded-xl border border-blue-200/70 dark:border-blue-900/50 bg-blue-50/55 dark:bg-blue-950/20 px-4 py-3 ${className}`}
    >
      <div className="flex items-start gap-3">
        <Lightbulb className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</p>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {description}
          </p>
          {(actionLabel && (actionPath || onAction)) && (
            <button
              type="button"
              onClick={() => {
                if (onAction) onAction();
                else if (actionPath) navigate(actionPath);
              }}
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              <span>{actionLabel}</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => dismissHint(hintId)}
          aria-label={t('evo.hint.dismiss')}
          title={t('evo.hint.dismiss')}
          className="rounded-lg p-1 text-slate-400 hover:text-slate-700 hover:bg-white/70 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
