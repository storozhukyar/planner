import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Bell,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Download,
  Globe,
  LayoutGrid,
  LogOut,
  Moon,
  Palette,
  RotateCcw,
  Snowflake,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import {
  AI_STYLES,
  useAppContext,
  type AIStyle,
  type DesignTheme,
  type LayoutFormat,
  type NotificationPreferences,
} from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { LANGUAGES, type Language } from '../i18n/translations';
import { useAuth } from '../auth/AuthContext';
import { isLocalMode } from '../firebase';
import { Modal } from '../components/Modal';
import { Watermark } from '../components/Watermark';
import { NexosLogo } from '../components/NexosLogo';
import { HelpTip } from '../components/HelpTip';
import { SystemGuideModal } from '../components/SystemGuideModal';

type Section = 'main' | 'profile' | 'notifications';

type CategoryKey = keyof NotificationPreferences['categories'];

const NOTIFICATION_CATALOG: {
  key: CategoryKey;
  icon: string;
  label: string;
  desc: string;
  subs: { key: string; label: string }[];
}[] = [
  {
    key: 'finance',
    icon: '💰',
    label: 'Фінанси',
    desc: 'Бюджети, великі витрати та фінансові резерви',
    subs: [
      { key: 'budgetLimit', label: 'Перевищення ліміту категорії' },
      { key: 'largeExpense', label: 'Попередження про великі витрати' },
      { key: 'savingsGoal', label: 'Досягнення цілей і резервів' },
    ],
  },
  {
    key: 'tasks',
    icon: '✅',
    label: 'Задачі та планер',
    desc: 'Дедлайни, перевантаження дня та фокус',
    subs: [
      { key: 'deadlines', label: 'Нагадування про дедлайни' },
      { key: 'overload', label: 'Попередження про перевантаження' },
      { key: 'dailyFocus', label: 'Ранковий фокус на сьогодні' },
    ],
  },
  {
    key: 'habits',
    icon: '🔥',
    label: 'Звички',
    desc: 'Щоденні серії та регулярність звичок',
    subs: [
      { key: 'streakRisk', label: 'Ризик втрати серії' },
      { key: 'dailyReminder', label: 'Щоденне нагадування' },
      { key: 'milestones', label: 'Ювілейні серії (7, 30, 100 днів)' },
    ],
  },
  {
    key: 'strategy',
    icon: '🎯',
    label: 'Стратегія та цілі',
    desc: 'Кроки стратегічних цілей та їх терміни',
    subs: [
      { key: 'stepDeadlines', label: 'Терміни виконання кроків' },
      { key: 'goalProgress', label: 'Оновлення прогресу цілей' },
    ],
  },
  {
    key: 'analytics',
    icon: '📊',
    label: 'Аналітика та ризики',
    desc: 'Періодичні підсумки та індекси ризику',
    subs: [
      { key: 'weeklyReport', label: 'Тижневий звіт продуктивності' },
      { key: 'riskAlerts', label: 'Сигнали підвищеного ризику' },
    ],
  },
];

function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Read error'));
    reader.onload = ev => {
      const src = ev.target?.result as string;
      const img = new Image();
      img.onerror = () => resolve(src);
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function Settings() {
  const navigate = useNavigate();
  const {
    isDarkMode,
    toggleDarkMode,
    userProfile,
    updateUserProfile,
    uiPreferences,
    updateUIPreferences,
    reopenOnboarding,
    notificationPreferences,
    updateNotificationPreferences,
    logActivity,
    clearData,
  } = useAppContext();
  const { language, setLanguage, t } = useLanguage();
  const { user, signOut } = useAuth();

  const [section, setSection] = useState<Section>('main');
  const [firstName, setFirstName] = useState(userProfile.firstName);
  const [lastName, setLastName] = useState(userProfile.lastName);
  const [email, setEmail] = useState(userProfile.email);
  const [saved, setSaved] = useState(false);
  const [expandedNotifCat, setExpandedNotifCat] = useState<CategoryKey | null>('finance');
  const [logoutModal, setLogoutModal] = useState(false);
  const [clearModal, setClearModal] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [clearItems, setClearItems] = useState({ tasks: false, habits: false, transactions: false, goals: false, all: false });
  const [cleared, setCleared] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFirstName(userProfile.firstName);
    setLastName(userProfile.lastName);
    setEmail(userProfile.email);
  }, [userProfile.firstName, userProfile.lastName, userProfile.email]);

  const avatar = userProfile.avatar || '';

  const handleSaveProfile = () => {
    updateUserProfile({ firstName, lastName, email });
    logActivity({
      type: 'settings_changed',
      title: 'Профіль оновлено',
      description: `${firstName} ${lastName}`,
      module: 'system',
      status: 'success',
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await resizeImageToDataUrl(file);
      updateUserProfile({ avatar: compressed });
      logActivity({ type: 'settings_changed', title: 'Фото профілю оновлено', description: 'Зображення збережено', module: 'system', status: 'success' });
    } catch {
      // ignore invalid file
    }
    e.target.value = '';
  };

  const handleRemoveAvatar = () => {
    updateUserProfile({ avatar: '' });
    logActivity({ type: 'settings_changed', title: 'Фото профілю видалено', description: '', module: 'system', status: 'info' });
  };

  const handleLogout = async () => {
    await signOut();
    setLogoutModal(false);
  };

  const handleClearData = () => {
    clearData(clearItems);
    setCleared(true);
    setClearModal(false);
    setClearItems({ tasks: false, habits: false, transactions: false, goals: false, all: false });
    setTimeout(() => setCleared(false), 3000);
  };

  const toggleCategoryEnabled = (catKey: CategoryKey) => {
    const current = notificationPreferences.categories[catKey];
    updateNotificationPreferences({
      categories: {
        ...notificationPreferences.categories,
        [catKey]: { ...current, enabled: !current.enabled },
      },
    });
  };

  const toggleSubCategory = (catKey: CategoryKey, subKey: string) => {
    const current = notificationPreferences.categories[catKey];
    const currentSub = current.sub as Record<string, boolean>;
    updateNotificationPreferences({
      categories: {
        ...notificationPreferences.categories,
        [catKey]: {
          ...current,
          sub: { ...currentSub, [subKey]: !currentSub[subKey] },
        },
      },
    });
  };

  const activeCategoriesCount = Object.values(notificationPreferences.categories).filter(c => c.enabled).length;

  const Section_Main = (
    <div className="space-y-4">
      {/* Profile Card with quick photo actions */}
      <div className="flex items-center gap-3 rounded-[24px] border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
        <div className="relative h-14 w-14 flex-shrink-0">
          <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600">
            {avatar ? (
              <img src={avatar} className="h-full w-full object-cover" alt="avatar" />
            ) : (
              <span className="text-xl font-bold text-white">{userProfile.firstName.charAt(0)}</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            title="Змінити фото"
            className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-white shadow hover:bg-blue-700"
          >
            <Camera size={12} />
          </button>
        </div>

        <button onClick={() => setSection('profile')} className="min-w-0 flex-1 text-left">
          <p className="truncate font-bold text-gray-900 dark:text-white">
            {userProfile.firstName} {userProfile.lastName}
          </p>
          <p className="truncate text-xs text-gray-400">{user?.email || userProfile.email}</p>
          <p className="mt-0.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
            {isLocalMode ? 'Локальний режим (DEV)' : '✓ Прив’язано до Google пошти'} · Профіль →
          </p>
        </button>

        {avatar && (
          <button
            type="button"
            onClick={handleRemoveAvatar}
            title="Видалити фото"
            className="rounded-xl p-2 text-gray-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-900/20"
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>

      {/* Groups */}
      <div className="overflow-hidden rounded-[24px] border border-gray-100 bg-white shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
        <p className="px-4 pb-1 pt-4 text-[10px] font-bold uppercase tracking-widest text-gray-400">Система та вигляд</p>
        <button
          onClick={toggleDarkMode}
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/30"
        >
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-gray-50 text-gray-600 dark:bg-gray-700/50 dark:text-gray-300">
            <Moon size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{isDarkMode ? t('settings.dark') : t('settings.light')}</p>
            <p className="text-[11px] text-gray-400">
              {LANGUAGES[language]?.flag} {LANGUAGES[language]?.nativeName}
            </p>
          </div>
          <div className={`relative h-6 w-10 rounded-full transition-colors ${isDarkMode ? 'bg-blue-600' : 'bg-gray-300'}`}>
            <div className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${isDarkMode ? 'left-5' : 'left-1'}`} />
          </div>
        </button>

        {/* Language selector */}
        <div className="border-t border-gray-50 px-4 py-3.5 dark:border-gray-700/30">
          <div className="mb-2.5 flex items-center gap-2">
            <Globe size={16} className="text-blue-600 dark:text-blue-400" />
            <span className="text-sm font-semibold text-gray-800 dark:text-gray-200">{t('settings.language')}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(Object.keys(LANGUAGES) as Language[]).map(langCode => {
              const item = LANGUAGES[langCode];
              const active = language === langCode;
              return (
                <button
                  key={langCode}
                  type="button"
                  onClick={() => {
                    setLanguage(langCode);
                    updateUIPreferences({ language: langCode });
                  }}
                  className={`flex min-h-[40px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-all ${
                    active
                      ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-900/30 dark:text-blue-300'
                      : 'border-gray-100 bg-gray-50/70 text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300'
                  }`}
                >
                  <span>{item.flag}</span>
                  <span className="truncate">{item.nativeName}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Design themes, layout formats & festive mode */}
        <div className="space-y-3 border-t border-gray-50 px-4 py-3.5 dark:border-gray-700/30">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <Palette size={16} className="text-purple-600 dark:text-purple-400" />
              <span className="text-sm font-semibold text-gray-800 dark:text-gray-200">{t('settings.design_theme')}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {([
                { key: 'classic', label: 'Класичний', hint: 'Чіткий інтерфейс' },
                { key: 'minimal', label: 'Мінімалізм', hint: 'Стримані форми' },
                { key: 'editorial', label: 'Журнальний', hint: 'Теплі тони' },
                { key: 'festive', label: 'Новорічний ❄️', hint: 'Зимовий настрій' },
              ] as { key: DesignTheme; label: string; hint: string }[]).map(opt => {
                const active = (uiPreferences.designTheme || 'classic') === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      updateUIPreferences({
                        designTheme: opt.key,
                        festiveMode: opt.key === 'festive' ? true : uiPreferences.festiveMode,
                      })
                    }
                    className={`rounded-xl border p-2.5 text-left transition-all ${
                      active
                        ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-900/30 dark:text-blue-300'
                        : 'border-gray-100 bg-gray-50/70 text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300'
                    }`}
                  >
                    <p className="text-xs font-bold">{opt.label}</p>
                    <p className="text-[10px] opacity-70">{opt.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-gray-600 dark:text-gray-300">
                <LayoutGrid size={14} /> {t('settings.layout_format')}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { key: 'standard', label: 'Стандарт' },
                  { key: 'compact', label: 'Компакт' },
                  { key: 'executive', label: 'Фокус' },
                ] as { key: LayoutFormat; label: string }[]).map(fmt => (
                  <button
                    key={fmt.key}
                    type="button"
                    onClick={() => updateUIPreferences({ layoutFormat: fmt.key })}
                    className={`min-h-[38px] rounded-xl border px-2 py-1.5 text-xs font-bold ${
                      (uiPreferences.layoutFormat || 'standard') === fmt.key
                        ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                        : 'border-gray-100 bg-gray-50 text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-bold text-gray-600 dark:text-gray-300">{t('settings.density')}</div>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { key: 'compact', label: t('settings.compact') },
                  { key: 'comfortable', label: t('settings.comfortable') },
                  { key: 'spacious', label: t('settings.spacious') },
                ] as const).map(d => (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => updateUIPreferences({ density: d.key })}
                    className={`min-h-[38px] rounded-xl border px-2 py-1.5 text-xs font-bold ${
                      uiPreferences.density === d.key
                        ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                        : 'border-gray-100 bg-gray-50 text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => updateUIPreferences({ festiveMode: !uiPreferences.festiveMode })}
            className="flex w-full items-center justify-between rounded-2xl bg-sky-50/70 px-3.5 py-3 text-left dark:bg-sky-900/15"
          >
            <div className="flex items-center gap-2.5">
              <Snowflake size={18} className="text-sky-500" />
              <div>
                <p className="text-xs font-bold text-gray-800 dark:text-gray-100">{t('settings.festive_mode')}</p>
                <p className="text-[10px] text-gray-500 dark:text-gray-400">Легкий зимовий сніг та святковий акцент</p>
              </div>
            </div>
            <div className={`relative h-6 w-10 rounded-full transition-colors ${uiPreferences.festiveMode ? 'bg-sky-500' : 'bg-gray-300 dark:bg-gray-600'}`}>
              <div className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${uiPreferences.festiveMode ? 'left-5' : 'left-1'}`} />
            </div>
          </button>
        </div>

        {/* In-system Interactive Guide */}
        <button
          type="button"
          onClick={() => setGuideOpen(true)}
          className="flex w-full items-center gap-3 border-t border-gray-50 px-4 py-3.5 text-left transition-colors hover:bg-gray-50 dark:border-gray-700/30 dark:hover:bg-gray-700/30"
        >
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400">
            <Compass size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{t('settings.guide_open')}</p>
            <p className="text-[11px] text-gray-400">Інтерактивний огляд модулів усередині системи без скидання старту</p>
          </div>
          <ChevronRight size={16} className="text-gray-400" />
        </button>

        {/* Optional onboarding wizard relaunch */}
        <button
          type="button"
          onClick={() => {
            reopenOnboarding();
            navigate('/onboarding');
          }}
          className="flex w-full items-center gap-3 border-t border-gray-50 px-4 py-3 text-left transition-colors hover:bg-gray-50 dark:border-gray-700/30 dark:hover:bg-gray-700/30"
        >
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-gray-50 text-gray-500 dark:bg-gray-700/50 dark:text-gray-300">
            <RotateCcw size={16} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">{t('settings.guide_wizard')}</p>
            <p className="text-[10px] text-gray-400">Повернутися до стартового 5-крокового налаштування</p>
          </div>
          <ChevronRight size={15} className="text-gray-400" />
        </button>
      </div>

      {/* AI Communication Style group */}
      <div className="overflow-hidden rounded-[24px] border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-indigo-600 dark:text-indigo-400" />
            <div>
              <p className="text-sm font-bold text-gray-900 dark:text-white">Стиль спілкування ШІ</p>
              <p className="text-[11px] text-gray-400">Тон усіх порад, підсумків дня, аналітики та розборів</p>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(Object.keys(AI_STYLES) as AIStyle[]).map(styleKey => {
            const meta = AI_STYLES[styleKey];
            const active = (uiPreferences.aiStyle || 'friendly') === styleKey;
            return (
              <button
                key={styleKey}
                type="button"
                onClick={() => updateUIPreferences({ aiStyle: styleKey })}
                className={`flex min-h-[48px] items-center gap-3 rounded-2xl border p-3 text-left transition-all ${
                  active
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:border-indigo-500 dark:bg-indigo-900/30 dark:text-indigo-200'
                    : 'border-gray-100 bg-gray-50/70 text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300'
                }`}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-lg shadow-xs dark:bg-gray-900">
                  {meta.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold">{meta.label}</p>
                  <p className="truncate text-[10px] opacity-75">{meta.shortDesc}</p>
                </div>
                {active && <Check size={15} className="shrink-0 text-indigo-600 dark:text-indigo-400" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Notifications group */}
      <div className="overflow-hidden rounded-[24px] border border-gray-100 bg-white shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
        <p className="px-4 pb-1 pt-4 text-[10px] font-bold uppercase tracking-widest text-gray-400">Сповіщення</p>
        <button
          onClick={() => setSection('notifications')}
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/30"
        >
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-gray-50 text-gray-600 dark:bg-gray-700/50 dark:text-gray-300">
            <Bell size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">Налаштування сповіщень</p>
            <p className="truncate text-[11px] text-gray-400">
              Активно категорій: {activeCategoriesCount}/5 ·{' '}
              {notificationPreferences.quietHoursEnabled
                ? `Тиша ${notificationPreferences.quietStart}–${notificationPreferences.quietEnd}`
                : 'Без годин тиші'}
            </p>
          </div>
          <ChevronRight size={16} className="text-gray-400" />
        </button>
      </div>

      {/* Data & Account group */}
      <div className="overflow-hidden rounded-[24px] border border-gray-100 bg-white shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
        <p className="px-4 pb-1 pt-4 text-[10px] font-bold uppercase tracking-widest text-gray-400">Дані та акаунт</p>

        <button
          onClick={() => navigate('/export')}
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/30"
        >
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400">
            <Download size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">Експорт аналітики (.docx)</p>
            <p className="text-[11px] text-gray-400">Звіт у Word із критичними точками, статистикою та порадами ШІ</p>
          </div>
          <ChevronRight size={16} className="text-gray-400" />
        </button>

        <button
          onClick={() => setClearModal(true)}
          className="flex w-full items-center gap-3 border-t border-gray-50 px-4 py-3.5 text-left transition-colors hover:bg-gray-50 dark:border-gray-700/30 dark:hover:bg-gray-700/30"
        >
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-500 dark:bg-rose-900/20">
            <Trash2 size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-rose-500">Очистити дані</p>
            <p className="text-[11px] text-gray-400">Вибрати модулі для очищення</p>
          </div>
          <ChevronRight size={16} className="text-gray-400" />
        </button>

        <button
          onClick={() => setLogoutModal(true)}
          disabled={isLocalMode}
          className="flex w-full items-center gap-3 border-t border-gray-50 px-4 py-3.5 text-left transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700/30 dark:hover:bg-gray-700/30"
        >
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-500 dark:bg-rose-900/20">
            <LogOut size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-rose-500">Вийти з акаунта</p>
            <p className="text-[11px] text-gray-400">
              {isLocalMode ? 'У локальному режимі вхід вимкнено (потрібен Firebase)' : `Вийти з ${user?.email || 'NEXOS'}`}
            </p>
          </div>
          <ChevronRight size={16} className="text-gray-400" />
        </button>
      </div>
    </div>
  );

  const Section_Profile = (
    <div className="space-y-4">
      {/* Avatar management */}
      <div className="rounded-[24px] border border-gray-100 bg-white p-5 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Фото акаунта</p>
          <HelpTip
            title="Фото профілю"
            description="Ви можете завантажити нове фото, замінити його або повністю видалити. Зображення автоматично оптимізується та зберігається у вашому профілі."
          />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative h-20 w-20 flex-shrink-0">
            <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600">
              {avatar ? (
                <img src={avatar} className="h-full w-full object-cover" alt="avatar" />
              ) : (
                <span className="text-2xl font-bold text-white">{firstName.charAt(0) || 'U'}</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 shadow-lg transition-colors hover:bg-blue-700"
            >
              <Camera size={14} className="text-white" />
            </button>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-600 hover:bg-blue-100 dark:bg-blue-900/25 dark:text-blue-300"
            >
              {avatar ? 'Змінити фото' : 'Додати фото'}
            </button>
            {avatar && (
              <button
                type="button"
                onClick={handleRemoveAvatar}
                className="ml-2 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-100 dark:bg-rose-900/25 dark:text-rose-300"
              >
                Видалити фото
              </button>
            )}
            <p className="text-[11px] text-gray-400">JPG, PNG або WebP</p>
          </div>
        </div>
      </div>

      {/* Profile fields */}
      <div className="space-y-4 rounded-[24px] border border-gray-100 bg-white p-5 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
        <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Дані профілю</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">Ім’я</label>
            <input
              value={firstName}
              onChange={e => setFirstName(e.target.value)}
              placeholder="Ім’я"
              className="w-full rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-700 dark:bg-gray-700/50 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">Прізвище</label>
            <input
              value={lastName}
              onChange={e => setLastName(e.target.value)}
              placeholder="Прізвище"
              className="w-full rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-700 dark:bg-gray-700/50 dark:text-white"
            />
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">Ел. пошта</label>
          <input
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-700 dark:bg-gray-700/50 dark:text-white"
          />
        </div>
      </div>

      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900/30 dark:bg-emerald-900/20">
          <CheckCircle2 size={16} className="text-emerald-500" />
          <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">Зміни збережено!</span>
        </div>
      )}

      <button onClick={handleSaveProfile} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white transition-colors hover:bg-blue-700">
        Зберегти профіль
      </button>
    </div>
  );

  const Section_Notifications = (
    <div className="space-y-4">
      {/* Active & Quiet Hours */}
      <div className="space-y-4 rounded-[24px] border border-gray-100 bg-white p-5 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-blue-600" />
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Часові вікна сповіщень</h3>
          </div>
          <HelpTip
            title="Години активності та тиші"
            description="Години активності визначають рекомендований час для нагадувань. У години тиші система блокує появу нових внутрішніх сповіщень."
          />
        </div>

        {/* Active hours */}
        <div className="rounded-2xl bg-gray-50 p-3.5 dark:bg-gray-700/40">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-gray-900 dark:text-white">Години активності</p>
              <p className="text-[11px] text-gray-400">Коли надсилати регулярні підказки та нагадування</p>
            </div>
            <button
              type="button"
              onClick={() => updateNotificationPreferences({ activeHoursEnabled: !notificationPreferences.activeHoursEnabled })}
              className={`relative h-6 w-11 rounded-full transition-colors ${notificationPreferences.activeHoursEnabled ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-600'}`}
            >
              <div className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${notificationPreferences.activeHoursEnabled ? 'left-6' : 'left-1'}`} />
            </button>
          </div>
          {notificationPreferences.activeHoursEnabled && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="block text-[10px] font-bold uppercase text-gray-500">
                Початок
                <input
                  type="time"
                  value={notificationPreferences.activeStart}
                  onChange={e => updateNotificationPreferences({ activeStart: e.target.value })}
                  className="mt-1 w-full rounded-xl bg-white p-2.5 text-xs font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
                />
              </label>
              <label className="block text-[10px] font-bold uppercase text-gray-500">
                Кінець
                <input
                  type="time"
                  value={notificationPreferences.activeEnd}
                  onChange={e => updateNotificationPreferences({ activeEnd: e.target.value })}
                  className="mt-1 w-full rounded-xl bg-white p-2.5 text-xs font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
                />
              </label>
            </div>
          )}
        </div>

        {/* Quiet hours */}
        <div className="rounded-2xl bg-gray-50 p-3.5 dark:bg-gray-700/40">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-gray-900 dark:text-white">Години тиші</p>
              <p className="text-[11px] text-gray-400">Не турбувати новими сповіщеннями у вказаний інтервал</p>
            </div>
            <button
              type="button"
              onClick={() => updateNotificationPreferences({ quietHoursEnabled: !notificationPreferences.quietHoursEnabled })}
              className={`relative h-6 w-11 rounded-full transition-colors ${notificationPreferences.quietHoursEnabled ? 'bg-indigo-600' : 'bg-gray-300 dark:bg-gray-600'}`}
            >
              <div className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${notificationPreferences.quietHoursEnabled ? 'left-6' : 'left-1'}`} />
            </button>
          </div>
          {notificationPreferences.quietHoursEnabled && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="block text-[10px] font-bold uppercase text-gray-500">
                З
                <input
                  type="time"
                  value={notificationPreferences.quietStart}
                  onChange={e => updateNotificationPreferences({ quietStart: e.target.value })}
                  className="mt-1 w-full rounded-xl bg-white p-2.5 text-xs font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
                />
              </label>
              <label className="block text-[10px] font-bold uppercase text-gray-500">
                До
                <input
                  type="time"
                  value={notificationPreferences.quietEnd}
                  onChange={e => updateNotificationPreferences({ quietEnd: e.target.value })}
                  className="mt-1 w-full rounded-xl bg-white p-2.5 text-xs font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
                />
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Categories & Subcategories */}
      <div className="space-y-3">
        <p className="px-1 text-xs font-bold uppercase tracking-wider text-gray-400">Категорії та підкатегорії сповіщень</p>
        {NOTIFICATION_CATALOG.map(cat => {
          const catState = notificationPreferences.categories[cat.key];
          const isExpanded = expandedNotifCat === cat.key;
          const subRecord = catState.sub as Record<string, boolean>;
          const activeSubs = cat.subs.filter(s => subRecord[s.key]).length;

          return (
            <div key={cat.key} className="overflow-hidden rounded-[22px] border border-gray-100 bg-white shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
              <div className="flex items-center gap-3 p-4">
                <span className="text-2xl">{cat.icon}</span>
                <button
                  type="button"
                  onClick={() => setExpandedNotifCat(isExpanded ? null : cat.key)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="text-sm font-bold text-gray-900 dark:text-white">{cat.label}</p>
                  <p className="truncate text-[11px] text-gray-400">
                    {cat.desc} · {activeSubs}/{cat.subs.length} підкатегорій
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedNotifCat(isExpanded ? null : cat.key)}
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
                  aria-label="Підкатегорії"
                >
                  <ChevronDown size={16} className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => toggleCategoryEnabled(cat.key)}
                  className={`relative h-6 w-11 flex-shrink-0 rounded-full transition-colors ${catState.enabled ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-700'}`}
                >
                  <div className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-all ${catState.enabled ? 'left-6' : 'left-1'}`} />
                </button>
              </div>

              {isExpanded && (
                <div className="space-y-2 border-t border-gray-100 bg-gray-50/70 p-3 dark:border-gray-700 dark:bg-gray-900/20">
                  {cat.subs.map(sub => {
                    const checked = Boolean(subRecord[sub.key]);
                    return (
                      <button
                        key={sub.key}
                        type="button"
                        disabled={!catState.enabled}
                        onClick={() => toggleSubCategory(cat.key, sub.key)}
                        className="flex w-full items-center justify-between rounded-xl bg-white px-3.5 py-2.5 text-left disabled:opacity-45 dark:bg-gray-800"
                      >
                        <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">{sub.label}</span>
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                            checked ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300 dark:border-gray-600'
                          }`}
                        >
                          {checked && <Check size={12} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const sectionTitle: Record<Section, string> = {
    main: 'Налаштування',
    profile: 'Профіль та фото',
    notifications: 'Сповіщення',
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] pb-24 dark:bg-[#121212] lg:pb-12">
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />

      <div className="sticky top-0 z-20 border-b border-gray-200/50 bg-white/95 px-4 py-4 backdrop-blur-xl dark:border-gray-800 dark:bg-[#121212]/95">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          {section !== 'main' ? (
            <button
              onClick={() => setSection('main')}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 transition-colors hover:bg-gray-200 dark:bg-gray-800"
            >
              <ChevronLeft size={20} className="text-gray-700 dark:text-gray-300" />
            </button>
          ) : (
            <button
              onClick={() => navigate(-1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 transition-colors hover:bg-gray-200 dark:bg-gray-800"
            >
              <ChevronLeft size={20} className="text-gray-700 dark:text-gray-300" />
            </button>
          )}
          <div className="flex flex-1 items-center gap-2">
            {section === 'main' && <NexosLogo size={28} />}
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">{sectionTitle[section]}</h1>
            <HelpTip
              title="Налаштування NEXOS"
              description="Керуйте профілем, фото акаунта, розкладом і категоріями сповіщень, а також переглядайте навчальний гайд по системі."
            />
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-3xl flex-1 p-4 lg:p-6">
        {section === 'main' && Section_Main}
        {section === 'profile' && Section_Profile}
        {section === 'notifications' && Section_Notifications}

        {section === 'main' && (
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            {[
              { icon: <User size={18} />, label: 'Профіль і фото', key: 'profile' as Section },
              { icon: <Bell size={18} />, label: 'Сповіщення', key: 'notifications' as Section },
            ].map(nav => (
              <button
                key={nav.key}
                onClick={() => setSection(nav.key)}
                className="flex items-center justify-center gap-2 rounded-xl border border-gray-100 bg-white p-3 text-gray-600 shadow-sm transition-all hover:border-blue-300 hover:text-blue-600 dark:border-gray-700/50 dark:bg-gray-800 dark:text-gray-300"
              >
                {nav.icon}
                <span className="text-xs font-bold">{nav.label}</span>
              </button>
            ))}
          </div>
        )}

        <Watermark />
      </div>

      {cleared && (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white shadow-lg">
          ✓ Дані очищено
        </div>
      )}

      {/* Logout Modal */}
      <Modal isOpen={logoutModal} onClose={() => setLogoutModal(false)} title="Вихід">
        <div className="space-y-4">
          <p className="text-center text-sm text-gray-600 dark:text-gray-300">Ви впевнені, що хочете вийти з акаунта?</p>
          <div className="flex gap-3">
            <button onClick={() => setLogoutModal(false)} className="flex-1 rounded-xl bg-gray-100 py-3 font-bold text-gray-700 dark:bg-gray-700 dark:text-gray-200">
              Скасувати
            </button>
            <button onClick={handleLogout} className="flex-1 rounded-xl bg-rose-600 py-3 font-bold text-white">
              Так, вийти
            </button>
          </div>
        </div>
      </Modal>

      {/* Clear Data Modal */}
      <Modal isOpen={clearModal} onClose={() => setClearModal(false)} title="Очистити дані">
        <div className="space-y-4">
          <p className="text-sm font-medium text-rose-600 dark:text-rose-400">Оберіть модулі, дані яких потрібно видалити:</p>
          <div className="space-y-2">
            {[
              { key: 'all' as const, label: '⚠️ Усі дані (профіль лишається)', danger: true },
              { key: 'tasks' as const, label: '✅ Задачі', danger: false },
              { key: 'habits' as const, label: '🔥 Звички', danger: false },
              { key: 'transactions' as const, label: '💳 Транзакції', danger: false },
              { key: 'goals' as const, label: '🎯 Цілі', danger: false },
            ].map(item => (
              <button
                key={item.key}
                onClick={() => setClearItems(p => ({ ...p, [item.key]: !p[item.key] }))}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                  clearItems[item.key]
                    ? item.danger
                      ? 'border-rose-400 bg-rose-50 dark:bg-rose-900/20'
                      : 'border-blue-300 bg-blue-50 dark:bg-blue-900/20'
                    : 'border-gray-100 dark:border-gray-700'
                }`}
              >
                <div
                  className={`flex h-5 w-5 items-center justify-center rounded border-2 ${
                    clearItems[item.key]
                      ? item.danger
                        ? 'border-rose-500 bg-rose-500'
                        : 'border-blue-500 bg-blue-500'
                      : 'border-gray-300 dark:border-gray-600'
                  }`}
                >
                  {clearItems[item.key] && <Check size={12} className="text-white" />}
                </div>
                <span className={`text-sm font-medium ${item.danger ? 'text-rose-600 dark:text-rose-400' : 'text-gray-700 dark:text-gray-300'}`}>
                  {item.label}
                </span>
              </button>
            ))}
          </div>
          <div className="flex gap-3">
            <button onClick={() => setClearModal(false)} className="flex-1 rounded-xl bg-gray-100 py-3 font-bold text-gray-700 dark:bg-gray-700 dark:text-gray-200">
              Скасувати
            </button>
            <button
              onClick={handleClearData}
              disabled={!Object.values(clearItems).some(Boolean)}
              className="flex-1 rounded-xl bg-rose-600 py-3 font-bold text-white disabled:opacity-40"
            >
              Очистити
            </button>
          </div>
        </div>
      </Modal>

      <SystemGuideModal isOpen={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
