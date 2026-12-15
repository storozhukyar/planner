import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Bell,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Compass,
  Download,
  Globe,
  LayoutDashboard,
  Link2,
  LogOut,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Server,
  Shield,
  Trash2,
  User,
  Video,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { checkAiServerHealth, type AiServerHealth } from '../ai/nexosAi';
import { useAuth } from '../auth/AuthContext';
import { CalendarConnectionsModal } from '../components/CalendarConnectionsModal';
import { Modal } from '../components/Modal';
import { PageHero } from '../components/PageHero';
import {
  useAppContext,
  type NotificationPreferences,
} from '../context/AppContext';
import { useExternalCalendars } from '../context/ExternalCalendarContext';
import { isLocalMode } from '../firebase';
import { useLanguage } from '../i18n/LanguageContext';
import { LANGUAGES, type Language } from '../i18n/translations';
import {
  STAGE_DEFINITIONS,
  type AiPrivacySettings,
  type DashboardDisplayPrefs,
} from '../utils/evolution';
import {
  getWebNotificationPermission,
  requestWebNotificationPermission,
  showWebNotification,
} from '../utils/webNotifications';
import {
  COLOR_PALETTE_PRESETS,
  LEGACY_DESIGN_PRESETS,
  getThemePreset,
  resolveDesignTheme,
} from '../themes/colorPalettes';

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
    evolution,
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
  const { google, teams, icsFeeds, connectedSourceCount } = useExternalCalendars();
  const isUk = language === 'uk';

  const [firstName, setFirstName] = useState(userProfile.firstName);
  const [lastName, setLastName] = useState(userProfile.lastName);
  const [email, setEmail] = useState(userProfile.email);
  const [weeklyHours, setWeeklyHours] = useState(String(userProfile.weeklyWorkHours || 40));

  const [health, setHealth] = useState<AiServerHealth | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [webPerm, setWebPerm] = useState(getWebNotificationPermission);

  const [calendarsModalOpen, setCalendarsModalOpen] = useState(false);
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

  const stageDef = STAGE_DEFINITIONS[evolution.currentStage];
  const stageDoneCount = stageDef.milestonesToAdvance.filter(m =>
    evolution.completedMilestones.includes(m)
  ).length;
  const stageTotalCount = stageDef.milestonesToAdvance.length;
  const stagePct =
    stageTotalCount > 0 ? Math.round((stageDoneCount / stageTotalCount) * 100) : 100;

  const dashboardPrefItems: { key: keyof DashboardDisplayPrefs; uk: string; en: string }[] = [
    { key: 'showSchedule', uk: 'Найближчі події календаря', en: 'Today schedule events' },
    { key: 'showQuickNotes', uk: 'Швидка нотатка та недавні думки', en: 'Quick note capture & recent' },
    { key: 'showActiveGoals', uk: 'Цілі у фокусі тижня (якщо увімкнено)', en: 'Weekly focus goals' },
    { key: 'showHabits', uk: 'Звички на сьогодні (якщо увімкнено)', en: 'Today habits' },
    { key: 'showFinanceSummary', uk: 'Спокійне фінансове зведення (якщо увімкнено)', en: 'Calm finance overview' },
    { key: 'showSignals', uk: 'Сигнали уваги', en: 'Attention signals' },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-[1440px] mx-auto">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleAvatarChange}
      />

      <PageHero
        backButton={{ label: isUk ? 'Назад' : 'Back', onClick: () => navigate(-1) }}
        icon={<Palette className="h-4.5 w-4.5" />}
        iconClassName="bg-slate-500/12 text-slate-700 dark:text-slate-300"
        title={t('nav.settings')}
        subtitle={
          isUk
            ? 'Профіль, кольорова палітра, приватність ШІ та діагностика підключення'
            : 'Profile, color theme palette, AI privacy, and connection diagnostics'
        }
        actions={
          <button
            type="button"
            onClick={() => navigate('/evolution')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3.5 py-2 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors"
          >
            <Compass className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
            <span>{t('nav.evolution')}</span>
          </button>
        }
      />

      {/* 1. Profile & Capacity */}
      <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative h-12 w-12 shrink-0">
              <div className="h-full w-full rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-semibold text-lg overflow-hidden">
                {userProfile.avatar ? (
                  <img src={userProfile.avatar} alt="Avatar" className="h-full w-full object-cover" />
                  ) : (
                    <span>{(userProfile.firstName || 'U').charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-primary text-primary-foreground border border-card flex items-center justify-center shadow-xs"
                >
                  <Camera className="h-3 w-3" />
                </button>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                  <User className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  <span>{isUk ? 'Профіль та робоче навантаження' : 'Profile & weekly capacity'}</span>
                </h2>
                <p className="text-xs text-muted-foreground">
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
              className="text-xs font-medium text-rose-600/85 dark:text-rose-400 hover:text-rose-600 hover:underline shrink-0"
            >
              {isUk ? 'Видалити фото' : 'Remove photo'}
            </button>
          )}
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                {isUk ? 'Ім’я' : 'First name'}
              </label>
              <input
                type="text"
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-foreground"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                {isUk ? 'Прізвище' : 'Last name'}
              </label>
              <input
                type="text"
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-foreground"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-foreground"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                {isUk ? 'Робочих годин на тиждень (для ємності дня)' : 'Weekly focus hours (capacity meter)'}
              </label>
              <input
                type="number"
                min={5}
                max={84}
                value={weeklyHours}
                onChange={e => setWeeklyHours(e.target.value)}
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-foreground tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveProfile}
              className="rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2 text-xs font-medium"
            >
              {t('common.save')}
            </button>
          </div>
        </div>
      </section>

      {/* 2. Appearance & Language */}
      <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-border">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-400 shrink-0">
            <Palette className="h-4 w-4" />
          </div>
          <h2 className="text-sm font-semibold text-foreground">
            {isUk ? 'Оформлення та мова' : 'Appearance & language'}
          </h2>
        </div>

        <div className="p-5 space-y-4">
          {/* Dark Mode */}
          <div className="flex items-center justify-between gap-3 py-1">
            <div className="flex items-center gap-2.5">
              <Moon className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span className="text-sm text-foreground">
                {isUk ? 'Темна тема' : 'Dark mode'}
              </span>
            </div>
            <button
              type="button"
              onClick={toggleDarkMode}
              className={`relative h-6 w-11 rounded-full transition-colors ${
                isDarkMode ? 'bg-primary' : 'bg-muted border border-border'
              }`}
            >
              <span
                className={`absolute top-1 h-4 w-4 rounded-full transition-all ${
                  isDarkMode ? 'left-6 bg-primary-foreground' : 'left-1 bg-card shadow-xs'
                }`}
              />
            </button>
          </div>

          {/* Design Theme (base styles + 10 curated color palettes) */}
          <div className="space-y-4 pt-3 border-t border-border">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-muted-foreground">{t('settings.design_theme')}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {isUk
                    ? 'Кожна палітра підтримує світлий та темний режими з перевіреним контрастом.'
                    : 'Every palette adapts to both light and dark modes with verified contrast.'}
                </p>
              </div>
            </div>

            {/* Base system styles */}
            <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2 text-xs">
              {LEGACY_DESIGN_PRESETS.map(preset => {
                const active = resolveDesignTheme(uiPreferences.designTheme) === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      updateUIPreferences({
                        designTheme: preset.id,
                        customPrimaryHex: undefined,
                        customChartHex: undefined,
                      })
                    }
                    className={`rounded-xl border py-2 px-3 font-medium transition-colors flex items-center justify-center gap-2 ${
                      active
                        ? 'border-primary bg-accent text-accent-foreground'
                        : 'border-border text-foreground/80 hover:bg-muted/60'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0 border border-black/10"
                      style={{ backgroundColor: (isDarkMode ? preset.dark : preset.light).primary }}
                    />
                    <span className="truncate">
                      {preset.id === 'minimal'
                        ? t('settings.designMinimal')
                        : preset.id === 'editorial'
                        ? t('settings.designEditorial')
                        : t('settings.designClassic')}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Curated Color Palettes */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                {isUk ? 'Кольорові палітри та гами' : 'Curated Color Palettes'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {COLOR_PALETTE_PRESETS.map(preset => {
                  const active = resolveDesignTheme(uiPreferences.designTheme) === preset.id;
                  const previewTokens = isDarkMode ? preset.dark : preset.light;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        updateUIPreferences({
                          designTheme: preset.id,
                          customPrimaryHex: undefined,
                          customChartHex: undefined,
                        });
                        toast.success(
                          isUk
                            ? `Застосовано палітру «${preset.nameUk}»`
                            : `Applied palette "${preset.nameEn}"`
                        );
                      }}
                      className={`group text-left rounded-xl border p-3 transition-all space-y-2.5 ${
                        active
                          ? 'border-primary bg-accent/40 ring-2 ring-primary/25'
                          : 'border-border bg-card hover:bg-muted/40'
                      }`}
                    >
                      {/* Exact palette swatch bar */}
                      <div className="flex h-3 w-full overflow-hidden rounded-md border border-black/10 dark:border-white/10">
                        {preset.swatches.map((sw, idx) => (
                          <span
                            key={`${preset.id}-sw-${idx}`}
                            className="flex-1 h-full"
                            style={{ backgroundColor: sw.hex }}
                            title={sw.label}
                          />
                        ))}
                      </div>

                      {/* Mini UI Surface Preview in active light/dark mode */}
                      <div
                        className="rounded-lg border p-2 flex items-center gap-2 transition-colors"
                        style={{
                          backgroundColor: previewTokens.background,
                          borderColor: previewTokens.border,
                        }}
                      >
                        <div
                          className="w-6 h-10 rounded border flex flex-col justify-between p-1 shrink-0"
                          style={{
                            backgroundColor: previewTokens.sidebar,
                            borderColor: previewTokens.border,
                          }}
                        >
                          <span
                            className="h-1.5 w-full rounded-xs"
                            style={{ backgroundColor: previewTokens.primary }}
                          />
                          <span
                            className="h-1 w-3/4 rounded-xs opacity-60"
                            style={{ backgroundColor: previewTokens.mutedForeground }}
                          />
                        </div>
                        <div
                          className="flex-1 h-10 rounded border px-2 py-1.5 flex items-center justify-between gap-2"
                          style={{
                            backgroundColor: previewTokens.card,
                            borderColor: previewTokens.border,
                          }}
                        >
                          <div className="space-y-1 flex-1 min-w-0">
                            <div
                              className="h-1.5 w-3/4 rounded-xs"
                              style={{ backgroundColor: previewTokens.foreground }}
                            />
                            <div
                              className="h-1 w-1/2 rounded-xs opacity-65"
                              style={{ backgroundColor: previewTokens.mutedForeground }}
                            />
                          </div>
                          <span
                            className="h-4 px-1.5 rounded text-[9px] font-semibold flex items-center shrink-0"
                            style={{
                              backgroundColor: previewTokens.primary,
                              color: previewTokens.primaryForeground,
                            }}
                          >
                            Aa
                          </span>
                        </div>
                      </div>

                      {/* Palette title & description */}
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground truncate">
                            {isUk ? preset.nameUk : preset.nameEn}
                          </span>
                          {active && <Check className="h-3.5 w-3.5 text-primary-ink shrink-0" />}
                        </div>
                        <p className="text-[11px] text-muted-foreground line-clamp-2">
                          {isUk ? preset.subtitleUk : preset.subtitleEn}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Swatch Accent Customizer */}
            {(() => {
              const activePreset = getThemePreset(uiPreferences.designTheme);
              const hasOverrides = Boolean(
                uiPreferences.customPrimaryHex || uiPreferences.customChartHex
              );
              return (
                <div className="rounded-xl border border-border bg-muted/35 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        {isUk ? 'Налаштувати акценти з палітри' : 'Tune accents from palette'}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {isUk
                          ? `Активна палітра: «${activePreset.nameUk}». Контраст тексту вирівнюється автоматично.`
                          : `Active palette: "${activePreset.nameEn}". Text contrast adjusts automatically.`}
                      </p>
                    </div>
                    {hasOverrides && (
                      <button
                        type="button"
                        onClick={() =>
                          updateUIPreferences({
                            customPrimaryHex: undefined,
                            customChartHex: undefined,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-primary-ink hover:bg-muted"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>{isUk ? 'Скинути акценти' : 'Reset accents'}</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{isUk ? 'Основний колір кнопок і меню' : 'Primary UI & navigation'}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {activePreset.swatches.map((sw, idx) => {
                          const selected =
                            uiPreferences.customPrimaryHex?.toUpperCase() === sw.hex.toUpperCase();
                          return (
                            <button
                              key={`set-pri-${sw.hex}-${idx}`}
                              type="button"
                              onClick={() => updateUIPreferences({ customPrimaryHex: sw.hex })}
                              title={sw.label}
                              aria-label={sw.label || (isUk ? 'Колір акценту' : 'Accent color')}
                              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-transform hover:scale-105 ${
                                selected
                                  ? 'ring-2 ring-primary ring-offset-2 ring-offset-card border-foreground'
                                  : 'border-black/15 dark:border-white/15'
                              }`}
                              style={{ backgroundColor: sw.hex }}
                            >
                              {selected && (
                                <Check className="h-3.5 w-3.5 text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{isUk ? 'Акцент графіків та індикаторів' : 'Charts & indicator accent'}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {activePreset.swatches.map((sw, idx) => {
                          const selected =
                            uiPreferences.customChartHex?.toUpperCase() === sw.hex.toUpperCase();
                          return (
                            <button
                              key={`set-cht-${sw.hex}-${idx}`}
                              type="button"
                              onClick={() => updateUIPreferences({ customChartHex: sw.hex })}
                              title={sw.label}
                              aria-label={sw.label || (isUk ? 'Колір графіків' : 'Chart color')}
                              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-transform hover:scale-105 ${
                                selected
                                  ? 'ring-2 ring-primary ring-offset-2 ring-offset-card border-foreground'
                                  : 'border-black/15 dark:border-white/15'
                              }`}
                              style={{ backgroundColor: sw.hex }}
                            >
                              {selected && (
                                <Check className="h-3.5 w-3.5 text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Density */}
          <div className="space-y-2 pt-2 border-t border-border">
            <p className="text-xs font-medium text-muted-foreground">{t('settings.density')}</p>
            <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2 text-xs">
              {(['compact', 'comfortable', 'spacious'] as const).map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => updateUIPreferences({ density: d })}
                  className={`rounded-xl border py-2 px-3 font-medium ${
                    uiPreferences.density === d
                      ? 'border-primary bg-accent text-accent-foreground'
                      : 'border-border text-foreground/80 hover:bg-muted/50'
                  }`}
                >
                  {t(`settings.${d}`)}
                </button>
              ))}
            </div>
          </div>

          {/* Language */}
          <div className="space-y-2 pt-2 border-t border-border">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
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
                        ? 'border-primary bg-accent text-accent-foreground'
                        : 'border-border text-foreground/80 hover:bg-muted/50'
                    }`}
                  >
                    <span>{info.flag}</span>
                    <span className="truncate">{info.nativeName}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 2.5. External Calendars (Google & Microsoft Teams) */}
      <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400 shrink-0">
              <Link2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">
                {isUk ? 'Зовнішні календарі (Google та Microsoft Teams)' : 'External calendars (Google & Microsoft Teams)'}
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                {connectedSourceCount > 0
                  ? isUk
                    ? `Активних підключень: ${connectedSourceCount}`
                    : `Connected sources: ${connectedSourceCount}`
                  : isUk
                    ? 'Синхронізуйте зустрічі та події в Планер і на екран «Сьогодні»'
                    : 'Sync external meetings and events to Planner and Today'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCalendarsModalOpen(true)}
            className="rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-3.5 py-2 text-xs font-medium shrink-0"
          >
            {isUk ? 'Налаштувати підключення' : 'Manage connections'}
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="flex items-center gap-2.5 rounded-xl border border-sky-500/20 bg-sky-500/5 p-3">
            <Calendar className="h-4 w-4 text-[#4285F4] dark:text-sky-400 shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold text-foreground">Google Calendar</p>
              <p className="text-[11px] text-muted-foreground truncate">
                {!google.needsAuth
                  ? google.userEmail || (isUk ? 'Підключено' : 'Connected')
                  : isUk
                    ? 'Не підключено'
                    : 'Not connected'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3">
            <Video className="h-4 w-4 text-[#5B5FC7] dark:text-indigo-400 shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold text-foreground">Microsoft Teams</p>
              <p className="text-[11px] text-muted-foreground truncate">
                {teams.connected
                  ? teams.account?.email || teams.account?.displayName || (isUk ? 'Підключено' : 'Connected')
                  : isUk
                    ? 'Не підключено'
                    : 'Not connected'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl border border-teal-500/20 bg-teal-500/5 p-3">
            <Link2 className="h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold text-foreground">.ics / WebCal</p>
              <p className="text-[11px] text-muted-foreground truncate">
                {icsFeeds.length > 0
                  ? `${icsFeeds.filter(f => f.enabled).length} / ${icsFeeds.length} ${isUk ? 'активних' : 'active'}`
                  : isUk
                    ? 'Стрічок не додано'
                    : 'No feeds added'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. AI Privacy Controls */}
      <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-border">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 shrink-0">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              {isUk ? 'Приватність ШІ по категоріях' : 'AI Privacy controls'}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isUk
                ? 'Нотатки та фінанси вимкнені за замовчуванням — увімкніть лише ті розділи, які ШІ може бачити під час аналізу.'
                : 'Notes and finance stay off by default — enable only the sections the AI assistant is allowed to read.'}
            </p>
          </div>
        </div>

        <div className="divide-y divide-border/80">
          {aiPrivacyItems.map(item => {
            const checked = aiPrivacy[item.key];
            return (
              <label
                key={item.key}
                className="flex items-center justify-between gap-3 px-5 py-3 text-sm cursor-pointer hover:bg-muted/35 transition-colors"
              >
                <span className="text-foreground">
                  {isUk ? item.uk : item.en}
                </span>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={e => updateAiPrivacy({ [item.key]: e.target.checked })}
                  className="h-4 w-4 rounded accent-primary"
                />
              </label>
            );
          })}
        </div>
      </section>

      {/* 4. Dashboard Display Blocks */}
      <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-border">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 shrink-0">
            <LayoutDashboard className="h-4 w-4" />
          </div>
          <h2 className="text-sm font-semibold text-foreground">
            {isUk ? 'Блоки на екрані «Сьогодні»' : 'Today screen blocks'}
          </h2>
        </div>
        <div className="divide-y divide-border/80">
          {dashboardPrefItems.map(item => (
            <label
              key={item.key}
              className="flex items-center justify-between gap-3 px-5 py-3 text-sm cursor-pointer hover:bg-muted/35 transition-colors"
            >
              <span className="text-foreground">
                {isUk ? item.uk : item.en}
              </span>
              <input
                type="checkbox"
                checked={dashboardPrefs[item.key]}
                onChange={e => updateDashboardPrefs({ [item.key]: e.target.checked })}
                className="h-4 w-4 rounded accent-primary"
              />
            </label>
          ))}
        </div>
      </section>

      {/* 5. Evolution / Development Stage Map */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-400 shrink-0">
              <Compass className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">
                {t('nav.evolution')} · {t('evo.levelShort', { num: stageDef.levelNumber })}
              </p>
              <p className="text-xs text-muted-foreground">
                {t(`evo.stage.${evolution.currentStage}.title`)} —{' '}
                {stageTotalCount > 0
                  ? isUk
                    ? `виконано віх: ${stageDoneCount} з ${stageTotalCount} (${stagePct}%)`
                    : `milestones: ${stageDoneCount} of ${stageTotalCount} (${stagePct}%)`
                  : t(`evo.stage.${evolution.currentStage}.subtitle`)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/evolution')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-3.5 py-2 text-xs font-medium shrink-0"
          >
            <span>{isUk ? 'Відкрити' : 'Open'}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full bg-violet-500 transition-all duration-300"
            style={{ width: `${stagePct}%` }}
          />
        </div>
      </section>

      {/* 6. Live AI Server Diagnostics */}
      <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Server className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
            <span>{isUk ? 'Діагностика ШІ-сервера' : 'AI Server Diagnostics'}</span>
          </h2>
          <button
            type="button"
            disabled={healthLoading}
            onClick={() => void runServerCheck()}
            className="inline-flex items-center gap-1 text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
            <span>{isUk ? 'Перевірити' : 'Check'}</span>
          </button>
        </div>

        {health && (
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/35 p-3">
              {health.reachable ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
              )}
              <span className="text-foreground/90 font-mono">
                API: {health.reachable ? `OK (${health.runtimeTarget || 'server'})` : (isUk ? 'недоступний' : 'unreachable')}
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/35 p-3">
              {health.aiConfigured ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
              )}
              <span className="text-foreground/90 font-mono">
                GEMINI_API_KEY: {health.aiConfigured ? `OK (${health.primaryModel || 'configured'})` : (isUk ? 'не задано' : 'missing')}
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/35 p-3">
              {health.firebaseProjectResolved ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
              )}
              <span className="text-foreground/90 font-mono">
                Firebase Project ID: {health.firebaseProjectResolved ? `${health.projectIdSource || 'OK'}` : (isUk ? 'не задано' : 'unset')}
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/35 p-3">
              <CheckCircle2 className={`h-4 w-4 shrink-0 ${health.corsConfigured ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'}`} />
              <span className="text-foreground/90 font-mono">
                CORS / Origins: {health.corsConfigured ? 'OK' : (isUk ? 'same-origin / default' : 'same-origin')}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* 7. Notifications */}
      <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Bell className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            <span>{t('settings.notifications')}</span>
          </h2>
          {webPerm !== 'granted' ? (
            <button
              type="button"
              onClick={async () => {
                const res = await requestWebNotificationPermission();
                setWebPerm(res);
              }}
              className="text-xs font-medium text-primary-ink hover:underline"
            >
              {isUk ? 'Дозволити push-сповіщення' : 'Enable browser push'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void showWebNotification('NEXOS', isUk ? 'Тестове сповіщення' : 'Test notification')}
              className="text-xs font-medium text-primary-ink hover:underline"
            >
              {isUk ? 'Надіслати тест' : 'Send test'}
            </button>
          )}
        </div>

        <div className="p-5 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
          {(Object.keys(notificationPreferences.categories) as (keyof NotificationPreferences['categories'])[]).map(
            catKey => {
              const enabled = notificationPreferences.categories[catKey].enabled;
              return (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => toggleNotifCat(catKey)}
                  className={`rounded-xl border px-3 py-2 text-left font-medium transition-colors ${
                    enabled
                      ? 'border-primary bg-accent text-accent-foreground'
                      : 'border-border text-muted-foreground hover:bg-muted/40'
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
      <section className="rounded-2xl border border-border bg-card p-5 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('/export')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 font-medium text-foreground hover:bg-muted/60"
          >
            <Download className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            <span>{t('export.docxPageTitle')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              reopenOnboarding();
              navigate('/onboarding');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 font-medium text-foreground hover:bg-muted/60"
          >
            <RotateCcw className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            <span>{isUk ? 'Пройти онбординг знову' : 'Replay onboarding'}</span>
          </button>

          <button
            type="button"
            onClick={() => setClearModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{isUk ? 'Очистити дані' : 'Clear data'}</span>
          </button>
        </div>

        {!isLocalMode && (
          <button
            type="button"
            onClick={() => setLogoutModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 font-medium text-foreground hover:bg-muted/60"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t('settings.logout')}</span>
          </button>
        )}
      </section>

      {/* Logout Modal */}
      <Modal
        isOpen={logoutModal}
        onClose={() => setLogoutModal(false)}
        title={t('settings.logoutModalTitle')}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{t('settings.logout_confirm')}</p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setLogoutModal(false)}
              className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-sm font-medium transition-colors"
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
          <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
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
                className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 cursor-pointer"
              >
                <span className="text-foreground">{item.label}</span>
                <input
                  type="checkbox"
                  checked={clearItems[item.key]}
                  onChange={e =>
                    setClearItems(p => ({ ...p, [item.key]: e.target.checked }))
                  }
                  className="rounded accent-rose-600"
                />
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setClearModal(false)}
              className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white px-4 py-2 text-sm font-medium transition-colors"
            >
              <Trash2 className="h-4 w-4" />
              <span>{t('settings.clearAction')}</span>
            </button>
          </div>
        </div>
      </Modal>

      <CalendarConnectionsModal
        isOpen={calendarsModalOpen}
        onClose={() => setCalendarsModalOpen(false)}
      />
    </div>
  );
}
