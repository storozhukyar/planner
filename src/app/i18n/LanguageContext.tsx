import { createContext, useContext, useCallback, useEffect, useState, ReactNode } from 'react';
import type { Locale } from 'date-fns';
import { uk, enUS, pl, de, fr, es, ja, zhCN } from 'date-fns/locale';
import { Language, LANGUAGES, getTranslation } from './translations';

const LANG_STORAGE_KEY = 'nexos_lang';

const DATE_LOCALES: Record<Language, Locale> = {
  uk,
  en: enUS,
  pl,
  de,
  fr,
  es,
  ja,
  zh: zhCN,
};

const INTL_LOCALES: Record<Language, string> = {
  uk: 'uk-UA',
  en: 'en-US',
  pl: 'pl-PL',
  de: 'de-DE',
  fr: 'fr-FR',
  es: 'es-ES',
  ja: 'ja-JP',
  zh: 'zh-CN',
};

export function getDateLocale(lang: Language): Locale {
  return DATE_LOCALES[lang] || uk;
}

export function getIntlLocale(lang: Language): string {
  return INTL_LOCALES[lang] || 'uk-UA';
}

function readInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY) as Language | null;
    if (saved && saved in LANGUAGES) return saved;
  } catch {
    // ignore storage errors
  }
  return 'uk';
}

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  dateLocale: Locale;
  intlLocale: string;
}

const LanguageContext = createContext<LanguageContextType | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(readInitialLanguage);

  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // ignore storage errors
    }
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((lang: Language) => {
    if (lang in LANGUAGES) {
      setLanguageState(lang);
    }
  }, []);

  const t = useCallback(
    (key: string): string => {
      return getTranslation(language, key);
    },
    [language]
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t,
        dateLocale: DATE_LOCALES[language] || uk,
        intlLocale: INTL_LOCALES[language] || 'uk-UA',
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
