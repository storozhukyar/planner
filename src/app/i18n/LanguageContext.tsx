import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { Language, getTranslation } from './translations';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLang] = useState<Language>(() => {
    return (localStorage.getItem('nexos_lang') as Language) || 'uk';
  });

  useEffect(() => {
    localStorage.setItem('nexos_lang', language);
  }, [language]);

  const setLanguage = useCallback((lang: Language) => setLang(lang), []);

  const t = useCallback((key: string): string => {
    return getTranslation(language, key);
  }, [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
