import { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { Modal } from './Modal';
import { useLanguage } from '../i18n/LanguageContext';

interface HelpTipProps {
  title: string;
  description: string;
  tips?: string[];
  className?: string;
}

export function HelpTip({ title, description, tips, className = '' }: HelpTipProps) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label={t('help.ariaPrefix', { title })}
        title={t('help.ariaPrefix', { title })}
        className={`inline-flex h-8 w-8 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-accent hover:text-primary-ink ${className}`}
      >
        <HelpCircle size={14} />
      </button>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={title}>
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
          {tips && tips.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-primary/20 bg-accent/65 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-accent-foreground">{t('help.howToUse')}</p>
              <ul className="space-y-1.5">
                {tips.map((tip, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-accent-foreground">
                    <span className="mt-0.5 text-primary-ink">•</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground hover:bg-primary-hover transition-colors"
          >
            {t('help.gotIt')}
          </button>
        </div>
      </Modal>
    </>
  );
}
