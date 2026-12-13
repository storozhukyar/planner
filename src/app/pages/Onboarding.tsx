import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Compass,
  FileText,
  Inbox,
  LayoutDashboard,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { LANGUAGES, type Language } from '../i18n/translations';
import { NexosLogo } from '../components/NexosLogo';
import { toDateStr } from '../utils/date';
import { EVOLUTION_STAGE_ORDER, STAGE_DEFINITIONS } from '../utils/evolution';

type Step = 1 | 2 | 3 | 4 | 5;

export function Onboarding() {
  const navigate = useNavigate();
  const {
    completeOnboarding,
    addTask,
    addNote,
    userProfile,
    updateUIPreferences,
  } = useAppContext();
  const { language, setLanguage, t } = useLanguage();
  const isUk = language === 'uk';

  const [step, setStep] = useState<Step>(1);
  const [firstName, setFirstName] = useState(
    userProfile.firstName === 'Друже' || userProfile.firstName === 'Friend' ? '' : userProfile.firstName
  );
  const [lastName, setLastName] = useState(userProfile.lastName || '');

  // Step 2: First task
  const [firstTaskTitle, setFirstTaskTitle] = useState('');
  const [firstTaskPlacement, setFirstTaskPlacement] = useState<'today' | 'inbox'>('today');
  const [secondTaskTitle, setSecondTaskTitle] = useState('');

  // Step 3: First knowledge note
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  // Step 5: Weekly focus capacity (non-financial)
  const [weeklyHours, setWeeklyHours] = useState(String(userProfile.weeklyWorkHours || 40));

  if (userProfile.onboardingCompleted) return <Navigate to="/" replace />;

  const canNext = () => {
    if (step === 1) return firstName.trim().length > 0;
    return true;
  };

  const handleFinish = () => {
    const today = toDateStr();
    completeOnboarding({
      firstName: firstName.trim() || (isUk ? 'Користувач' : 'User'),
      lastName: lastName.trim(),
      primaryFocus: 'balanced',
      weeklyWorkHours: Math.max(10, Math.min(80, parseInt(weeklyHours, 10) || 40)),
    });

    if (firstTaskTitle.trim()) {
      addTask({
        title: firstTaskTitle.trim(),
        completed: false,
        progress: 0,
        desc: '',
        priority: 'High',
        date: firstTaskPlacement === 'today' ? today : '',
        deadline: firstTaskPlacement === 'today' ? today : undefined,
      });
    }

    if (secondTaskTitle.trim()) {
      addTask({
        title: secondTaskTitle.trim(),
        completed: false,
        progress: 0,
        desc: '',
        priority: 'Medium',
        date: '',
      });
    }

    if (noteTitle.trim() || noteContent.trim()) {
      addNote({
        title: noteTitle.trim() || (isUk ? 'Перша нотатка' : 'First note'),
        content: noteContent.trim(),
        category: 'quick',
        tags: [],
      });
    }

    navigate('/');
  };

  const stepPct = Math.round(((step - 1) / 4) * 100);

  return (
    <div className="min-h-dvh bg-[#F8F9FB] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col items-center justify-between px-4 py-6 sm:px-6">
      <div className="w-full max-w-2xl flex-1 flex flex-col">
        {/* Clean Header */}
        <header className="flex items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <NexosLogo size={34} />
            <div>
              <p className="text-sm font-bold tracking-wider text-slate-900 dark:text-slate-100 leading-none">
                NEXOS
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {isUk ? 'Персональна система організації життя' : 'Personal life organization system'}
              </p>
            </div>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {t('guide.stepOf', { current: step, total: 5 })}
          </span>
        </header>

        {/* Hairline progress */}
        <div className="mt-4 h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-blue-600 transition-all duration-300"
            style={{ width: `${Math.max(12, stepPct)}%` }}
          />
        </div>

        {/* Step Content */}
        <div className="flex-1 py-7 space-y-6">
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {isUk
                    ? 'Почни з організації свого дня'
                    : 'Start by organizing your day'}
                </h1>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                  {isUk
                    ? 'Поступово побудуй систему управління власним життям. Без перевантаження на старті — спочатку фокус, вхідні та нотатки.'
                    : 'Gradually build a system to run your life. Simple at start — begin with daily focus, Inbox capture, and notes.'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    {t('onboarding.first_name')} *
                    <input
                      autoFocus
                      value={firstName}
                      onChange={e => setFirstName(e.target.value)}
                      placeholder={t('onb.namePlaceholder')}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    {t('onboarding.last_name')}
                    <input
                      value={lastName}
                      onChange={e => setLastName(e.target.value)}
                      placeholder={t('onb.lastNameOptional')}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                    />
                  </label>
                </div>

                <div>
                  <p className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-400">
                    {t('onboarding.language')}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                          className={`flex min-h-[38px] items-center gap-2 rounded-xl border px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                            active
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span>{item.flag}</span>
                          <span className="truncate">{item.nativeName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {isUk ? 'Перша задача або думка у Вхідні' : 'First task or Inbox capture'}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  {isUk
                    ? 'Розділяйте те, що точно робите сьогодні, та ідеї без дати у Вхідних (Inbox).'
                    : 'Separate tasks committed for today from undated thoughts saved in your Inbox.'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {isUk ? 'Головна справа на старт' : 'Primary task to begin'}
                  <input
                    autoFocus
                    value={firstTaskTitle}
                    onChange={e => setFirstTaskTitle(e.target.value)}
                    placeholder={isUk ? 'Наприклад: Навести лад у пріоритетах тижня' : 'e.g. Outline weekly priorities'}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFirstTaskPlacement('today')}
                    className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs font-medium transition-colors ${
                      firstTaskPlacement === 'today'
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <CalendarDays size={15} />
                    <span>{isUk ? 'Запланувати на сьогодні' : 'Schedule for Today'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFirstTaskPlacement('inbox')}
                    className={`flex items-center gap-2 rounded-xl border p-3 text-left text-xs font-medium transition-colors ${
                      firstTaskPlacement === 'inbox'
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Inbox size={15} />
                    <span>{isUk ? 'Зберегти у Вхідні' : 'Keep in Inbox'}</span>
                  </button>
                </div>

                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {isUk ? 'Додатково у Вхідні (опційно)' : 'Extra Inbox note (optional)'}
                  <input
                    value={secondTaskTitle}
                    onChange={e => setSecondTaskTitle(e.target.value)}
                    placeholder={isUk ? 'Наприклад: Перевірити документи або ідею' : 'e.g. Check upcoming trip checklist'}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                  />
                </label>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {isUk ? 'Перша нотатка в базі знань' : 'First knowledge note'}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  {isUk
                    ? 'Нотатки в NEXOS — це контекст: думки, рішення, конспекти, які згодом можна прив’язувати до цілей та подій.'
                    : 'Notes store context — thoughts, decisions, and references you can link to tasks, events, and goals.'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <FileText size={14} className="text-blue-600 dark:text-blue-400" />
                  <span>{isUk ? 'Категорія: Швидка нотатка' : 'Category: Quick note'}</span>
                </div>
                <input
                  autoFocus
                  value={noteTitle}
                  onChange={e => setNoteTitle(e.target.value)}
                  placeholder={isUk ? 'Назва нотатки (наприклад: Ідеї на місяць)' : 'Note title (e.g. Monthly focus ideas)'}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                />
                <textarea
                  value={noteContent}
                  onChange={e => setNoteContent(e.target.value)}
                  rows={4}
                  placeholder={isUk ? 'Короткий запис або головні думки...' : 'Write down your key thoughts...'}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500 resize-none"
                />
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {isUk ? 'Система росте разом із вами' : 'A system that grows with you'}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  {isUk
                    ? 'Ви починаєте з чистого базового контуру. Нові розділи відкриваються природно по мірі практики — або ви можете ввімкнути будь-який модуль достроково.'
                    : 'You start with a calm core workspace. Deeper modules unlock organically through real usage — or manually whenever you choose.'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-200 dark:divide-slate-800">
                {EVOLUTION_STAGE_ORDER.map((stageKey, idx) => {
                  const def = STAGE_DEFINITIONS[stageKey];
                  const isStart = idx === 0;
                  return (
                    <div key={stageKey} className="flex items-start gap-3.5 p-4">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-semibold ${
                          isStart
                            ? 'bg-blue-600 text-white'
                            : 'border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        0{def.levelNumber}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {t(`evo.stage.${stageKey}.title`)}
                          </p>
                          {isStart && (
                            <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                              · {isUk ? 'Стартовий рівень' : 'Starting level'}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {t(`evo.stage.${stageKey}.subtitle`)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {isUk ? 'Рівень 01 «Організатор» готовий' : 'Level 01 “Organizer” is ready'}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  {isUk
                    ? 'Сьогодні, Планер з Вхідними, Нотатки знань та Базовий огляд вже активовані.'
                    : 'Today, Planner with Inbox, Knowledge Notes, and Basic Review are ready to use.'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                    <span>{t('onboarding.hours')}</span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {t('onb.hoursShort', { hours: weeklyHours })}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="15"
                    max="70"
                    step="5"
                    value={weeklyHours}
                    onChange={e => setWeeklyHours(e.target.value)}
                    className="w-full accent-blue-600"
                  />
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {isUk
                      ? 'Використовується лише для реалістичної оцінки завантаженості дня у планері.'
                      : 'Used solely to estimate realistic daily capacity in your planner.'}
                  </p>
                </div>

                <div className="border-t border-slate-200 dark:border-slate-800 pt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                    <LayoutDashboard size={15} className="mb-1.5 text-blue-600 dark:text-blue-400" />
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{t('nav.today')}</p>
                    <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                      {isUk ? 'Фокус дня та швидкі нотатки' : 'Daily focus & quick notes'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                    <Inbox size={15} className="mb-1.5 text-blue-600 dark:text-blue-400" />
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{t('inbox.title')}</p>
                    <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                      {isUk ? 'Вхідні ідеї та розклад' : 'Inbox backlog & schedule'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                    <Compass size={15} className="mb-1.5 text-blue-600 dark:text-blue-400" />
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{t('nav.evolution')}</p>
                    <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                      {isUk ? 'Цілі, звички і фінанси — коли будете готові' : 'Goals, habits & finance when ready'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Navigation */}
        <footer className="flex items-center gap-3 pt-4 border-t border-slate-200 dark:border-slate-800 pb-safe">
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep(s => (s - 1) as Step)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label={t('common.back')}
            >
              <ArrowLeft size={18} />
            </button>
          )}

          {step < 5 ? (
            <button
              type="button"
              onClick={() => canNext() && setStep(s => (s + 1) as Step)}
              disabled={!canNext()}
              className="flex-1 min-h-[44px] rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-40 inline-flex items-center justify-center gap-2"
            >
              <span>{t('common.next')}</span>
              <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="flex-1 min-h-[44px] rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 inline-flex items-center justify-center gap-2"
            >
              <Check size={16} />
              <span>{isUk ? 'Перейти у «Сьогодні»' : 'Open Today workspace'}</span>
            </button>
          )}

          {step > 1 && step < 5 && (
            <button
              type="button"
              onClick={() => setStep(s => (s + 1) as Step)}
              className="px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 whitespace-nowrap"
            >
              {t('common.skip')}
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
