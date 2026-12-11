export type Language = 'uk' | 'pl' | 'en' | 'ja' | 'zh' | 'de' | 'fr' | 'es';

export type DictMap = Record<string, Record<Language, string>>;

export const LANGUAGES: Record<Language, { name: string; nativeName: string; flag: string }> = {
  uk: { name: 'Ukrainian', nativeName: 'Українська', flag: '🇺🇦' },
  pl: { name: 'Polish', nativeName: 'Polski', flag: '🇵🇱' },
  en: { name: 'English', nativeName: 'English', flag: '🇬🇧' },
  ja: { name: 'Japanese', nativeName: '日本語', flag: '🇯🇵' },
  zh: { name: 'Chinese', nativeName: '中文', flag: '🇨🇳' },
  de: { name: 'German', nativeName: 'Deutsch', flag: '🇩🇪' },
  fr: { name: 'French', nativeName: 'Français', flag: '🇫🇷' },
  es: { name: 'Spanish', nativeName: 'Español', flag: '🇪🇸' },
};
