import { useLanguage } from '../i18n/LanguageContext';

export function Watermark() {
  const { t } = useLanguage();
  return (
    <div className="text-center py-4 select-none pointer-events-none">
      <p className="text-[9px] text-gray-300 dark:text-gray-700 font-medium tracking-wide">
        {t('app.watermark')}
      </p>
    </div>
  );
}
