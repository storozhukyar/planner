import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Bell,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  Compass,
  Download,
  Globe,
  LayoutDashboard,
  LogOut,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Server,
  Shield,
  Trash2,
  User,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { checkAiServerHealth, type AiServerHealth } from '../ai/nexosAi';
import { useAuth } from '../auth/AuthContext';
import { Modal } from '../components/Modal';
import {
  useAppContext,
  type DesignTheme,
  type NotificationPreferences,
} from '../context/AppContext';
import { isLocalMode } from '../firebase';
import { useLanguage } from '../i18n/LanguageContext';
import { LANGUAGES, type Language } from '../i18n/translations';
import type { AiPrivacySettings, DashboardDisplayPrefs } from '../utils/evolution';
import {
  getWebNotificationPermission,
  requestWebNotificationPermission,
  showWebNotification,
} from '../utils/webNotifications';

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
    setEntrepreneurshipEnabled,
    aiPrivacy,
    updateAiPrivacy,
    dashboardPrefs,
    updateDashboardPrefs,
    uiPreferences,
    updateUIPreferences,
    reopenOnboarding,
    notificationPreferences,
    updateNotificationPreferences,
    clearData,
  } = useAppContext();
  const { language, setLanguage, t } = useLanguage();
  const { user, signOut } = useAuth();
  const isUk = language === 'uk';

  const [firstName, setFirstName] = useState(userProfile.firstName);
  const [lastName, setLastName] = useState(userProfile.lastName);
  const [email, setEmail] = useState(userProfile.email);
  const [weeklyHours, setWeeklyHours] = useState(String(userProfile.weeklyWorkHours || 40));

  const [health, setHealth] = useState<AiServerHealth | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [webPerm, setWebPerm] = useState(getWebNotificationPermission);

  const [logoutModal, setLogoutModal] = useState(false);
  const [clearModal, setClearModal] = useState(false);
  const [clearItems, setClearItems] = useState({
    tasks: false,
    habits: false,
    transactions: false,
    goals: false,
    notes: false,
    all: false,
  });

  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFirstName(userProfile.firstName);
    setLastName(userProfile.lastName);
    setEmail(userProfile.email);
    setWeeklyHours(String(userProfile.weeklyWorkHours || 40));
  }, [userProfile.firstName, userProfile.lastName, userProfile.email, userProfile.weeklyWorkHours]);

  const runServerCheck = async () => {
    setHealthLoading(true);
    try {
      const h = await checkAiServerHealth();
      setHealth(h);
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    void runServerCheck();
  }, []);

  const handleSaveProfile = () => {
    const hrs = Math.max(5, Math.min(84, Number(weeklyHours) || 40));
    updateUserProfile({
      firstName: firstName.trim() || userProfile.firstName,
      lastName: lastName.trim(),
      email: email.trim(),
      weeklyWorkHours: hrs,
    });
    toast.success(isUk ? 'Профіль збережено' : 'Profile saved');
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await resizeImageToDataUrl(file);
      updateUserProfile({ avatar: compressed });
      toast.success(isUk ? 'Фото оновлено' : 'Photo updated');
    } catch {
      // ignore invalid file
    }
    e.target.value = '';
  };

  const toggleNotifCat = (key: keyof NotificationPreferences['categories']) => {
    const current = notificationPreferences.categories[key];
    updateNotificationPreferences({
      categories: {
        ...notificationPreferences.categories,
        [key]: { ...current, enabled: !current.enabled },
      },
    });
  };

  const aiPrivacyItems: { key: keyof AiPrivacySettings; uk: string; en: string }[] = [
    { key: 'allowTasks', uk: 'Задачі та ритм дня', en: 'Tasks & daily schedule' },
    { key: 'allowNotes', uk: 'Нотатки та База знань', en: 'Knowledge notes' },
    { key: 'allowGoals', uk: 'Цілі та сфери життя', en: 'Goals & life areas' },
    { key: 'allowHabits', uk: 'Гнучкі звички', en: 'Flexible habits' },
    { key: 'allowCalendar', uk: 'Події календаря', en: 'Calendar events' },
    { key: 'allowFinance', uk: 'Фінансові операції й бюджети', en: 'Finance transactions & budgets' },
  ];

  const dashboardPrefItems: { key: keyof DashboardDisplayPrefs; uk: string; en: string }[] = [
    { key: 'showEvolutionStrip', uk: 'Рядок прогресу еволюції', en: 'Evolution progress strip' },
    { key: 'showSchedule', uk: 'Найближчі події календаря', en: 'Today schedule events' },
    { key: 'showQuickNotes', uk: 'Швидка нотатка та недавні думки', en: 'Quick note capture & recent' },
    { key: 'showActiveGoals', uk: 'Цілі у фокусі тижня (якщо увімкнено)', en: 'Weekly focus goals' },
    { key: 'showHabits', uk: 'Звички на сьогодні (якщо увімкнено)', en: 'Today habits' },
    { key: 'showFinanceSummary', uk: 'Спокійне фінансове зведення (якщо увімкнено)', en: 'Calm finance overview' },
    { key: 'showSignals', uk: 'Сигнали уваги', en: 'Attention signals' },
  ];

  return (
    <div className="min-h-screen bg-[#F8F9FB] dark:bg-[#0B1120] pb-14">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleAvatarChange}
      />

      {/* Sticky Top Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronLeft size={18} className="text-slate-700 dark:text-slate-200" />
            </button>
            <div>
              <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {t('nav.settings')}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isUk
                  ? 'Профіль, вигляд, приватність ШІ та діагностика підключення'
                  : 'Profile, appearance, AI privacy, and connection diagnostics'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/evolution')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Compass className="h-3.5 w-3.5 text-blue-600" />
            <span>{t('nav.evolution')}</span>
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
        {/* 1. Profile & Capacity */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative h-12 w-12 shrink-0">
                <div className="h-full w-full rounded-xl bg-blue-600 text-white flex items-center justify-center font-semibold text-lg overflow-hidden">
                  {userProfile.avatar ? (
                    <img src={userProfile.avatar} alt="Avatar" className="h-full w-full object-cover" />
                  ) : (
                    <span>{(userProfile.firstName || 'U').charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 flex items-center justify-center"
                >
                  <Camera className="h-3 w-3" />
                </button>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <User className="h-4 w-4 text-blue-600" />
                  <span>{isUk ? 'Профіль та робоче навантаження' : 'Profile & weekly capacity'}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isLocalMode
                    ? isUk ? 'Локальне зберігання браузера' : 'Local browser storage'
                    : `${isUk ? 'Хмарна синхронізація' : 'Cloud sync'}: ${user?.email || userProfile.email}`}
                </p>
              </div>
            </div>

            {userProfile.avatar && (
              <button
                type="button"
                onClick={() => updateUserProfile({ avatar: '' })}
                className="text-xs text-slate-400 hover:text-red-500"
              >
                {isUk ? 'Видалити фото' : 'Remove photo'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                {isUk ? 'Ім’я' : 'First name'}
              </label>
              <input
                type="text"
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                {isUk ? 'Прізвище' : 'Last name'}
              </label>
              <input
                type="text"
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                {isUk ? 'Робочих годин на тиждень (для ємності дня)' : 'Weekly focus hours (capacity meter)'}
              </label>
              <input
                type="number"
                min={5}
                max={84}
                value={weeklyHours}
                onChange={e => setWeeklyHours(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100 tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveProfile}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-xs font-medium"
            >
              {t('common.save')}
            </button>
          </div>
        </section>

        {/* 2. Appearance & Language */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Palette className="h-4 w-4 text-blue-600" />
            <span>{isUk ? 'Оформлення та мова' : 'Appearance & language'}</span>
          </h2>

          {/* Dark Mode */}
          <div className="flex items-center justify-between gap-3 py-1">
            <div className="flex items-center gap-2.5">
              <Moon className="h-4 w-4 text-slate-500" />
              <span className="text-sm text-slate-800 dark:text-slate-200">
                {isUk ? 'Темна тема' : 'Dark mode'}
              </span>
            </div>
            <button
              type="button"
              onClick={toggleDarkMode}
              className={`relative h-6 w-11 rounded-full transition-colors ${
                isDarkMode ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                  isDarkMode ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>

          {/* Design Theme (minimal / editorial / classic) */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-500">{t('settings.design_theme')}</p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {(['minimal', 'editorial', 'classic'] as DesignTheme[]).map(themeKey => (
                <button
                  key={themeKey}
                  type="button"
                  onClick={() => updateUIPreferences({ designTheme: themeKey })}
                  className={`rounded-xl border py-2 px-3 font-medium transition-colors ${
                    (uiPreferences.designTheme || 'minimal') === themeKey
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {themeKey === 'minimal'
                    ? t('settings.designMinimal')
                    : themeKey === 'editorial'
                    ? t('settings.designEditorial')
                    : t('settings.designClassic')}
                </button>
              ))}
            </div>
          </div>

          {/* Density */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-500">{t('settings.density')}</p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {(['compact', 'comfortable', 'spacious'] as const).map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => updateUIPreferences({ density: d })}
                  className={`rounded-xl border py-2 px-3 font-medium ${
                    uiPreferences.density === d
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {t(`settings.${d}`)}
                </button>
              ))}
            </div>
          </div>

          {/* Language */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Globe className="h-3.5 w-3.5" />
              <span>{t('settings.language')}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {(Object.keys(LANGUAGES) as Language[]).map(code => {
                const info = LANGUAGES[code];
                const active = language === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      setLanguage(code);
                      updateUIPreferences({ language: code });
                    }}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 font-medium ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span>{info.flag}</span>
                    <span className="truncate">{info.nativeName}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. AI Privacy Controls */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Shield className="h-4 w-4 text-blue-600" />
              <span>{isUk ? 'Приватність ШІ по категоріях' : 'AI Privacy controls'}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isUk
                ? 'Оберіть, які розділи системи ШІ-помічник має право бачити при відповідях та аудитах.'
                : 'Choose which sections the AI assistant is permitted to read during chats and reviews.'}
            </p>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {aiPrivacyItems.map(item => {
              const checked = aiPrivacy[item.key];
              return (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm cursor-pointer"
                >
                  <span className="text-slate-800 dark:text-slate-200">
                    {isUk ? item.uk : item.en}
                  </span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={e => updateAiPrivacy({ [item.key]: e.target.checked })}
                    className="h-4 w-4 rounded text-blue-600"
                  />
                </label>
              );
            })}
          </div>
        </section>

        {/* 4. Dashboard Display Blocks */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <LayoutDashboard className="h-4 w-4 text-blue-600" />
            <span>{isUk ? 'Блоки на екрані «Сьогодні»' : 'Today screen blocks'}</span>
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {dashboardPrefItems.map(item => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-3 py-2.5 text-sm cursor-pointer"
              >
                <span className="text-slate-800 dark:text-slate-200">
                  {isUk ? item.uk : item.en}
                </span>
                <input
                  type="checkbox"
                  checked={dashboardPrefs[item.key]}
                  onChange={e => updateDashboardPrefs({ [item.key]: e.target.checked })}
                  className="h-4 w-4 rounded text-blue-600"
                />
              </label>
            ))}
          </div>
        </section>

        {/* 5. Opt-in FOP Mode */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Building2 className="h-4 w-4 text-slate-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isUk ? 'Режим підприємництва (ФОП)' : 'Business mode (FOP)'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isUk
                  ? 'Окремий облік доходів, податкових лімітів і дедлайнів у Фінансах та Планері.'
                  : 'Separate business income, limits, and tax deadlines in Finance & Planner.'}
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={Boolean(userProfile.fopConfig?.enabled)}
            onChange={e => setEntrepreneurshipEnabled(e.target.checked)}
            className="h-4 w-4 rounded text-blue-600 shrink-0"
          />
        </section>

        {/* 6. Live AI Server Diagnostics */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Server className="h-4 w-4 text-blue-600" />
              <span>{isUk ? 'Діагностика ШІ-сервера' : 'AI Server Diagnostics'}</span>
            </h2>
            <button
              type="button"
              disabled={healthLoading}
              onClick={() => void runServerCheck()}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
              <span>{isUk ? 'Перевірити' : 'Check'}</span>
            </button>
          </div>

          {health && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-2 rounded-lg border border-slate-100 dark:border-slate-800 p-2.5">
                {health.reachable ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-600 shrink-0" />
                )}
                <span className="text-slate-700 dark:text-slate-300">
                  API: {health.reachable ? `OK (${health.runtimeTarget || 'server'})` : (isUk ? 'недоступний' : 'unreachable')}
                </span>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-slate-100 dark:border-slate-800 p-2.5">
                {health.aiConfigured ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-600 shrink-0" />
                )}
                <span className="text-slate-700 dark:text-slate-300">
                  GEMINI_API_KEY: {health.aiConfigured ? `OK (${health.primaryModel || 'configured'})` : (isUk ? 'не задано' : 'missing')}
                </span>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-slate-100 dark:border-slate-800 p-2.5">
                {health.firebaseProjectResolved ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-600 shrink-0" />
                )}
                <span className="text-slate-700 dark:text-slate-300">
                  Firebase Project ID: {health.firebaseProjectResolved ? `${health.projectIdSource || 'OK'}` : (isUk ? 'не задано' : 'unset')}
                </span>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-slate-100 dark:border-slate-800 p-2.5">
                <CheckCircle2 className={`h-4 w-4 shrink-0 ${health.corsConfigured ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span className="text-slate-700 dark:text-slate-300">
                  CORS / Origins: {health.corsConfigured ? 'OK' : (isUk ? 'same-origin / default' : 'same-origin')}
                </span>
              </div>
            </div>
          )}
        </section>

        {/* 7. Notifications */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Bell className="h-4 w-4 text-blue-600" />
              <span>{t('settings.notifications')}</span>
            </h2>
            {webPerm !== 'granted' ? (
              <button
                type="button"
                onClick={async () => {
                  const res = await requestWebNotificationPermission();
                  setWebPerm(res);
                }}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                {isUk ? 'Дозволити push-сповіщення' : 'Enable browser push'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void showWebNotification('NEXOS', isUk ? 'Тестове сповіщення' : 'Test notification')}
                className="text-xs font-medium text-emerald-600 hover:underline"
              >
                {isUk ? 'Надіслати тест' : 'Send test'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            {(Object.keys(notificationPreferences.categories) as (keyof NotificationPreferences['categories'])[]).map(
              catKey => {
                const enabled = notificationPreferences.categories[catKey].enabled;
                return (
                  <button
                    key={catKey}
                    type="button"
                    onClick={() => toggleNotifCat(catKey)}
                    className={`rounded-xl border px-3 py-2 text-left font-medium ${
                      enabled
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {t(`settings.notifCat.${catKey}`)}
                  </button>
                );
              }
            )}
          </div>
        </section>

        {/* 8. Data, Backup, Onboarding & Account */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('/export')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t('export.docxPageTitle')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                reopenOnboarding();
                navigate('/onboarding');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isUk ? 'Пройти онбординг знову' : 'Replay onboarding'}</span>
            </button>

            <button
              type="button"
              onClick={() => setClearModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900/50 px-3 py-2 font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{isUk ? 'Очистити дані' : 'Clear data'}</span>
            </button>
          </div>

          {!isLocalMode && (
            <button
              type="button"
              onClick={() => setLogoutModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t('settings.logout')}</span>
            </button>
          )}
        </section>
      </div>

      {/* Logout Modal */}
      <Modal
        isOpen={logoutModal}
        onClose={() => setLogoutModal(false)}
        title={t('settings.logoutModalTitle')}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">{t('settings.logout_confirm')}</p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setLogoutModal(false)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-xl bg-red-600 text-white px-4 py-2 text-sm font-medium"
            >
              {t('settings.logoutYes')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Clear Data Modal */}
      <Modal
        isOpen={clearModal}
        onClose={() => setClearModal(false)}
        title={t('settings.clearModalTitle')}
      >
        <div className="space-y-4">
          <p className="text-xs font-medium text-red-600 dark:text-red-400">
            {t('settings.clearPrompt')}
          </p>
          <div className="space-y-1.5 text-sm">
            {[
              { key: 'all' as const, label: t('settings.clearAllOption') },
              { key: 'tasks' as const, label: t('settings.clearTasksOpt') },
              { key: 'notes' as const, label: isUk ? 'Очистити Базу знань (нотатки)' : 'Clear Knowledge Notes' },
              { key: 'habits' as const, label: t('settings.clearHabitsOpt') },
              { key: 'transactions' as const, label: t('settings.clearTxOpt') },
              { key: 'goals' as const, label: t('settings.clearGoalsOpt') },
            ].map(item => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 cursor-pointer"
              >
                <span className="text-slate-800 dark:text-slate-200">{item.label}</span>
                <input
                  type="checkbox"
                  checked={clearItems[item.key]}
                  onChange={e =>
                    setClearItems(p => ({ ...p, [item.key]: e.target.checked }))
                  }
                  className="rounded text-red-600"
                />
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setClearModal(false)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              disabled={!Object.values(clearItems).some(Boolean)}
              onClick={() => {
                clearData(clearItems);
                setClearModal(false);
                setClearItems({
                  tasks: false,
                  habits: false,
                  transactions: false,
                  goals: false,
                  notes: false,
                  all: false,
                });
                toast.success(t('settings.clearedToast'));
              }}
              className="rounded-xl bg-red-600 disabled:opacity-40 text-white px-4 py-2 text-sm font-medium"
            >
              {t('settings.clearAction')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
