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
        className={`inline-flex h-8 w-8 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500 transition-colors hover:bg-blue-50 hover:text-blue-600 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-blue-900/30 dark:hover:text-blue-400 ${className}`}
      >
        <HelpCircle size={14} />
      </button>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={title}>
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-300">{description}</p>
          {tips && tips.length > 0 && (
            <div className="space-y-2 rounded-2xl bg-blue-50 p-4 dark:bg-blue-900/15">
              <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">{t('help.howToUse')}</p>
              <ul className="space-y-1.5">
                {tips.map((tip, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-blue-900 dark:text-blue-200">
                    <span className="mt-0.5 text-blue-500">•</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="w-full rounded-xl bg-gray-900 py-3 text-sm font-bold text-white dark:bg-white dark:text-gray-900"
          >
            {t('help.gotIt')}
          </button>
        </div>
      </Modal>
    </>
  );
}
