import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { ArrowRight, ArrowLeft, CheckCircle2, Target, Wallet, Brain, Heart, Zap, Check, Globe, Plus, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { LANGUAGES, Language } from '../i18n/translations';
import { useLanguage } from '../i18n/LanguageContext';
import { NexosLogo } from '../components/NexosLogo';
import { Watermark } from '../components/Watermark';
import { toDateStr } from '../utils/date';

type Step = 1 | 2 | 3 | 4 | 5;

export function Onboarding() {
  const navigate = useNavigate();
  const { completeOnboarding, addTask, addStrategicGoal, userProfile } = useAppContext();
  const { t, language, setLanguage } = useLanguage();
  const [step, setStep] = useState<Step>(1);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');

  // Multi-focus with custom option
  const [selectedFocuses, setSelectedFocuses] = useState<string[]>([]);
  const [showCustomFocus, setShowCustomFocus] = useState(false);
  const [customFocusName, setCustomFocusName] = useState('');
  const [customFocusDesc, setCustomFocusDesc] = useState('');
  const [customFocuses, setCustomFocuses] = useState<{ key: string; label: string; desc: string }[]>([]);

  // Goals
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [showCustomGoal, setShowCustomGoal] = useState(false);
  const [customGoalText, setCustomGoalText] = useState('');

  // Settings
  const [monthlyIncome, setMonthlyIncome] = useState('');
  const [monthlyExpenseLimit, setMonthlyExpenseLimit] = useState('');
  const [monthlySavingsTarget, setMonthlySavingsTarget] = useState('');
  const [weeklyHours, setWeeklyHours] = useState('40');
  const [mainChallenge, setMainChallenge] = useState('');
  const [dailyPriorities, setDailyPriorities] = useState(['', '', '']);
  const [firstStrategicGoal, setFirstStrategicGoal] = useState('');
  const [strategicDeadline, setStrategicDeadline] = useState('');

  const FOCUS_OPTIONS = [
    { key: 'productivity', icon: <Brain size={22} />, labelKey: 'Продуктивність', descKey: 'Задачі, глибока робота, час' },
    { key: 'finance', icon: <Wallet size={22} />, labelKey: 'Фінанси', descKey: 'Бюджет, заощадження, цілі' },
    { key: 'health', icon: <Heart size={22} />, labelKey: 'Здоров\'я', descKey: 'Звички, спорт, сон' },
    { key: 'balanced', icon: <Zap size={22} />, labelKey: 'Збалансовано', descKey: 'Все рівномірно' },
  ];

  const GOALS_OPTIONS = [
    '🚀 Запустити власний бізнес', '💰 Досягти фінансової незалежності',
    '🏋️ Покращити фізичну форму', '📚 Навчитись новим навичкам',
    '✈️ Подорожувати більше', '🏠 Купити нерухомість',
    '👨‍👩‍👧 Більше часу для родини', '🎯 Розвинути особистий бренд',
    '📈 Збільшити дохід у 2x', '🧘 Знизити стрес і тривожність',
  ];

  const CHALLENGES = [
    { key: 'productivity', label: 'Брак фокусу та дисципліни' },
    { key: 'finance', label: 'Хаос у фінансах' },
    { key: 'habits', label: 'Не можу сформувати звички' },
    { key: 'goals', label: 'Немає чіткого плану цілей' },
    { key: 'time', label: 'Не вистачає часу на все' },
  ];

  const toggleFocus = (key: string) => {
    setSelectedFocuses(prev =>
      prev.includes(key) ? prev.filter(f => f !== key) : [...prev, key]
    );
  };

  const addCustomFocus = () => {
    if (!customFocusName.trim() || !customFocusDesc.trim()) return;
    const newFocus = { key: `custom_${Date.now()}`, label: customFocusName, desc: customFocusDesc };
    setCustomFocuses(prev => [...prev, newFocus]);
    setSelectedFocuses(prev => [...prev, newFocus.key]);
    setCustomFocusName('');
    setCustomFocusDesc('');
    setShowCustomFocus(false);
  };

  const toggleGoal = (goal: string) => {
    setSelectedGoals(p => p.includes(goal) ? p.filter(g => g !== goal) : p.length < 5 ? [...p, goal] : p);
  };

  const addCustomGoal = () => {
    if (!customGoalText.trim()) return;
    const goal = customGoalText.startsWith('🎯') ? customGoalText : `🎯 ${customGoalText}`;
    if (!selectedGoals.includes(goal) && selectedGoals.length < 5) {
      setSelectedGoals(prev => [...prev, goal]);
    }
    setCustomGoalText('');
    setShowCustomGoal(false);
  };

  const handleFinish = () => {
    completeOnboarding({
      firstName: firstName || 'Користувач',
      lastName,
      primaryFocus: (selectedFocuses[0] as any) || 'balanced',
      goals: selectedGoals,
      monthlyIncome: parseFloat(monthlyIncome) || 0,
      monthlyExpenseLimit: parseFloat(monthlyExpenseLimit) || 0,
      monthlySavingsTarget: parseFloat(monthlySavingsTarget) || 0,
      weeklyWorkHours: parseInt(weeklyHours) || 40,
      mainChallenge,
    });
    const today = toDateStr();
    dailyPriorities.filter(item => item.trim()).forEach((title, index) => {
      addTask({
        title: title.trim(), completed: false, progress: 0, desc: 'Створено під час стартового налаштування',
        priority: index === 0 ? 'High' : 'Medium', date: today, deadline: today,
      });
    });
    const goalTitle = firstStrategicGoal.trim() || selectedGoals[0]?.replace(/^\S+\s/, '') || '';
    if (goalTitle) addStrategicGoal({ title: goalTitle, deadline: strategicDeadline, steps: [] });
    navigate('/');
  };

  const canNext = () => {
    if (step === 1) return firstName.trim().length > 0;
    if (step === 2) return selectedFocuses.length > 0;
    if (step === 3) return true;
    return true;
  };

  const stepProgress = ((step - 1) / 4) * 100;
  const learningTips = [
    '',
    'Почнемо з профілю — ім’я використовується лише для персоналізації вашого простору.',
    'Фокус визначає, які підказки та показники будуть для вас найважливішими.',
    'Стратегічні цілі задають напрям, а задачі перетворюють його на щоденні дії.',
    'Фінансові орієнтири допоможуть бачити відхилення плану від фактичних результатів.',
    'Оберіть до трьох пріоритетів на сьогодні. Пізніше їх можна змінити у Планері.',
  ];

  // Налаштування вже пройдено (наприклад, відкрито стару адресу #/onboarding) — одразу на головну
  if (userProfile.onboardingCompleted) return <Navigate to="/" replace />;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f172a] via-[#1e3a5f] to-[#0f172a] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-5 pt-safe">
        <NexosLogo size={36} />
        <div className="flex items-center gap-3">
          {/* Language Selector */}
          <select
            value={language}
            onChange={e => setLanguage(e.target.value as Language)}
            className="text-xs font-bold bg-white/10 text-white border border-white/20 rounded-xl px-2 py-1.5 outline-none backdrop-blur-sm"
          >
            {(Object.keys(LANGUAGES) as Language[]).map(lang => (
              <option key={lang} value={lang} className="text-gray-900 bg-white">
                {LANGUAGES[lang].flag} {LANGUAGES[lang].nativeName}
              </option>
            ))}
          </select>
          <span className="text-xs text-blue-300 font-bold">
            {t('onboarding.step')} {step} {t('onboarding.of')} 5
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="px-5 mb-2">
        <div className="h-1 bg-white/10 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-blue-400 to-indigo-400 rounded-full transition-all duration-500"
            style={{ width: `${stepProgress}%` }} />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        <div className="mb-5 rounded-2xl border border-blue-300/20 bg-blue-400/10 p-3 text-xs leading-relaxed text-blue-100">
          <b className="text-white">Підказка:</b> {learningTips[step]}
        </div>

        {/* ── STEP 1: Name + Language */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-black text-white mb-1">{t('onboarding.welcome')}</h2>
              <p className="text-blue-300 text-sm">{t('onboarding.welcome_sub')}</p>
            </div>

            {/* Name */}
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-white">{t('onboarding.name_title')}</h3>
              <input
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                placeholder={t('onboarding.first_name')}
                className="w-full px-4 py-3.5 bg-white/10 text-white placeholder:text-white/40 border border-white/20 rounded-2xl outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white/15 font-medium"
              />
              <input
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                placeholder={t('onboarding.last_name')}
                className="w-full px-4 py-3.5 bg-white/10 text-white placeholder:text-white/40 border border-white/20 rounded-2xl outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white/15 font-medium"
              />
            </div>

            {/* Language Selection */}
            <div className="bg-white/10 backdrop-blur-sm rounded-[24px] p-4 border border-white/20">
              <div className="flex items-center gap-2 mb-3">
                <Globe size={16} className="text-blue-300" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">{t('onboarding.language')}</h3>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(Object.keys(LANGUAGES) as Language[]).map(lang => (
                  <button
                    key={lang}
                    onClick={() => setLanguage(lang)}
                    className={`flex flex-col items-center gap-1 p-2 rounded-xl transition-all ${language === lang ? 'bg-blue-600/80 ring-2 ring-blue-400' : 'bg-white/10 hover:bg-white/20'}`}
                  >
                    <span className="text-lg">{LANGUAGES[lang].flag}</span>
                    <span className="text-[9px] font-bold text-white/80 text-center leading-tight">{LANGUAGES[lang].nativeName.split(' ')[0]}</span>
                  </button>
                ))}
              </div>
            </div>

          </div>
        )}

        {/* ── STEP 2: Focus (multi-select + custom) */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-black text-white mb-1">{t('onboarding.focus_title')}</h2>
              <p className="text-blue-300 text-sm">{t('onboarding.focus_sub')}</p>
            </div>

            <div className="space-y-2.5">
              {FOCUS_OPTIONS.map(opt => {
                const active = selectedFocuses.includes(opt.key);
                return (
                  <button key={opt.key} onClick={() => toggleFocus(opt.key)}
                    className={`w-full flex items-center gap-4 p-4 rounded-[20px] border text-left transition-all active:scale-[0.98] ${active ? 'bg-blue-600/30 border-blue-500/60 ring-1 ring-blue-500/40' : 'bg-white/8 border-white/15 hover:bg-white/12'}`}>
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 ${active ? 'bg-blue-500 text-white' : 'bg-white/15 text-white/70'}`}>
                      {opt.icon}
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-white text-sm">{opt.labelKey}</p>
                      <p className="text-white/60 text-xs">{opt.descKey}</p>
                    </div>
                    {active && <Check size={18} className="text-blue-400 flex-shrink-0" />}
                  </button>
                );
              })}

              {/* Custom focuses */}
              {customFocuses.map(cf => {
                const active = selectedFocuses.includes(cf.key);
                return (
                  <button key={cf.key} onClick={() => toggleFocus(cf.key)}
                    className={`w-full flex items-center gap-4 p-4 rounded-[20px] border text-left transition-all ${active ? 'bg-purple-600/30 border-purple-500/60' : 'bg-white/8 border-white/15'}`}>
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 text-xl ${active ? 'bg-purple-500' : 'bg-white/15'}`}>
                      🎯
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-white text-sm">{cf.label}</p>
                      <p className="text-white/60 text-xs">{cf.desc}</p>
                    </div>
                    {active && <Check size={18} className="text-purple-400" />}
                  </button>
                );
              })}

              {/* Add Custom Focus */}
              {!showCustomFocus ? (
                <button
                  onClick={() => setShowCustomFocus(true)}
                  className="w-full flex items-center gap-3 p-4 rounded-[20px] border border-dashed border-white/25 text-white/60 hover:bg-white/8 transition-all"
                >
                  <Plus size={18} />
                  <span className="text-sm font-bold">{t('onboarding.focus_custom')}</span>
                </button>
              ) : (
                <div className="bg-white/10 rounded-[20px] p-4 border border-white/20 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold text-white">{t('onboarding.focus_custom')}</span>
                    <button onClick={() => setShowCustomFocus(false)} className="text-white/60 hover:text-white">
                      <X size={16} />
                    </button>
                  </div>
                  <input
                    value={customFocusName}
                    onChange={e => setCustomFocusName(e.target.value)}
                    placeholder={t('onboarding.focus_custom_label')}
                    className="w-full px-3 py-2.5 bg-white/10 text-white placeholder:text-white/40 border border-white/20 rounded-xl outline-none text-sm"
                  />
                  <textarea
                    value={customFocusDesc}
                    onChange={e => setCustomFocusDesc(e.target.value)}
                    placeholder={t('onboarding.focus_custom_desc')}
                    className="w-full px-3 py-2.5 bg-white/10 text-white placeholder:text-white/40 border border-white/20 rounded-xl outline-none text-sm resize-none min-h-[70px]"
                  />
                  <div className="flex items-center gap-1 mb-1">
                    {!customFocusDesc.trim() && (
                      <span className="text-[10px] text-rose-400">* {t('onboarding.focus_custom_desc')}</span>
                    )}
                  </div>
                  <button
                    onClick={addCustomFocus}
                    disabled={!customFocusName.trim() || !customFocusDesc.trim()}
                    className="w-full py-2.5 bg-purple-600 disabled:opacity-40 text-white font-bold rounded-xl text-sm"
                  >
                    {t('common.add')}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── STEP 3: Goals */}
        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-black text-white mb-1">{t('onboarding.goals_title')}</h2>
              <p className="text-blue-300 text-sm">{t('onboarding.goals_sub')} ({selectedGoals.length}/5)</p>
            </div>

            <div className="space-y-2">
              {GOALS_OPTIONS.map(goal => {
                const active = selectedGoals.includes(goal);
                return (
                  <button key={goal} onClick={() => toggleGoal(goal)}
                    className={`w-full flex items-center gap-3 p-3.5 rounded-[18px] border text-left transition-all ${active ? 'bg-emerald-600/25 border-emerald-500/50' : 'bg-white/8 border-white/15 hover:bg-white/12'} ${!active && selectedGoals.length >= 5 ? 'opacity-40 pointer-events-none' : ''}`}>
                    <span className="text-xl">{goal.split(' ')[0]}</span>
                    <span className={`text-sm font-medium flex-1 ${active ? 'text-white' : 'text-white/80'}`}>
                      {goal.split(' ').slice(1).join(' ')}
                    </span>
                    {active && <Check size={16} className="text-emerald-400 flex-shrink-0" />}
                  </button>
                );
              })}

              {/* Custom goal entries */}
              {selectedGoals.filter(g => !GOALS_OPTIONS.includes(g)).map(goal => (
                <div key={goal} className="flex items-center gap-3 p-3.5 rounded-[18px] border border-purple-500/50 bg-purple-600/20">
                  <span className="text-xl">{goal.split(' ')[0]}</span>
                  <span className="text-sm font-medium text-white flex-1">{goal.split(' ').slice(1).join(' ')}</span>
                  <button onClick={() => setSelectedGoals(p => p.filter(g => g !== goal))} className="text-white/50 hover:text-rose-400">
                    <X size={14} />
                  </button>
                </div>
              ))}

              {/* Add Custom Goal */}
              {!showCustomGoal ? (
                <button
                  onClick={() => setShowCustomGoal(true)}
                  disabled={selectedGoals.length >= 5}
                  className="w-full flex items-center gap-3 p-3.5 rounded-[18px] border border-dashed border-white/25 text-white/60 hover:bg-white/8 transition-all disabled:opacity-40"
                >
                  <Plus size={16} />
                  <span className="text-sm font-bold">{t('onboarding.goals_add_custom')}</span>
                </button>
              ) : (
                <div className="bg-white/10 rounded-[18px] p-4 border border-white/20 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold text-white">{t('onboarding.goals_add_custom')}</span>
                    <button onClick={() => setShowCustomGoal(false)} className="text-white/60 hover:text-white"><X size={14} /></button>
                  </div>
                  <input
                    value={customGoalText}
                    onChange={e => setCustomGoalText(e.target.value)}
                    placeholder={t('onboarding.goals_custom_label')}
                    className="w-full px-3 py-2.5 bg-white/10 text-white placeholder:text-white/40 border border-white/20 rounded-xl outline-none text-sm"
                    onKeyDown={e => e.key === 'Enter' && addCustomGoal()}
                  />
                  <button onClick={addCustomGoal} disabled={!customGoalText.trim()}
                    className="w-full py-2 bg-purple-600 disabled:opacity-40 text-white font-bold rounded-xl text-sm">
                    {t('common.add')}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── STEP 4: Settings */}
        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-black text-white mb-1">{t('onboarding.settings_title')}</h2>
              <p className="text-blue-300 text-sm">Налаштуйте стартові фінансові та робочі параметри</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-white/60 uppercase tracking-wider mb-2 block">{t('onboarding.income')}</label>
                <input
                  type="number"
                  value={monthlyIncome}
                  onChange={e => setMonthlyIncome(e.target.value)}
                  className="w-full px-4 py-3.5 bg-white/10 text-white border border-white/20 rounded-2xl outline-none focus:ring-2 focus:ring-blue-500/50 font-medium"
                  placeholder="45000"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-bold text-white/60 uppercase tracking-wider">Ліміт витрат
                  <input type="number" value={monthlyExpenseLimit} onChange={e => setMonthlyExpenseLimit(e.target.value)} placeholder="30000" className="mt-2 w-full rounded-2xl border border-white/20 bg-white/10 px-4 py-3.5 text-base font-medium text-white outline-none focus:ring-2 focus:ring-blue-500/50" />
                </label>
                <label className="text-xs font-bold text-white/60 uppercase tracking-wider">Заощадження
                  <input type="number" value={monthlySavingsTarget} onChange={e => setMonthlySavingsTarget(e.target.value)} placeholder="10000" className="mt-2 w-full rounded-2xl border border-white/20 bg-white/10 px-4 py-3.5 text-base font-medium text-white outline-none focus:ring-2 focus:ring-blue-500/50" />
                </label>
              </div>

              <div>
                <label className="text-xs font-bold text-white/60 uppercase tracking-wider mb-2 block">{t('onboarding.hours')}</label>
                <div className="flex items-center gap-3">
                  <input
                    type="range" min="20" max="80" step="5"
                    value={weeklyHours}
                    onChange={e => setWeeklyHours(e.target.value)}
                    className="flex-1 accent-blue-500"
                  />
                  <span className="text-white font-bold text-sm w-12 text-right">{weeklyHours}h</span>
                </div>
              </div>

              {/* Challenge — editable */}
              <div>
                <label className="text-xs font-bold text-white/60 uppercase tracking-wider mb-2 block">{t('onboarding.challenge')}</label>
                <div className="space-y-2">
                  {CHALLENGES.map(ch => (
                    <button
                      key={ch.key}
                      onClick={() => setMainChallenge(ch.key)}
                      className={`w-full flex items-center gap-3 p-3.5 rounded-[18px] border text-left transition-all ${mainChallenge === ch.key ? 'bg-rose-600/30 border-rose-500/50 text-white' : 'bg-white/8 border-white/15 text-white/70 hover:bg-white/12'}`}
                    >
                      <div className={`w-4 h-4 rounded-full border-2 flex-shrink-0 ${mainChallenge === ch.key ? 'bg-rose-400 border-rose-400' : 'border-white/40'}`} />
                      <span className="text-sm font-medium">{ch.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-6">
            <div>
              <h2 className="mb-1 text-2xl font-black text-white">Перший план дій</h2>
              <p className="text-sm text-blue-300">Створимо стартові задачі та стратегічну ціль одразу.</p>
            </div>
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-white/60">До трьох справ на сьогодні</label>
              <div className="space-y-2">
                {dailyPriorities.map((priority, index) => (
                  <input key={index} value={priority} onChange={event => setDailyPriorities(current => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder={`${index + 1}. ${index === 0 ? 'Найважливіша справа' : 'Наступний пріоритет'}`} className="w-full rounded-2xl border border-white/20 bg-white/10 px-4 py-3.5 text-white outline-none placeholder:text-white/40 focus:ring-2 focus:ring-blue-500/50" />
                ))}
              </div>
            </div>
            <div className="rounded-[22px] border border-white/15 bg-white/8 p-4">
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-white/60">Перша стратегічна ціль</label>
              <input value={firstStrategicGoal} onChange={event => setFirstStrategicGoal(event.target.value)} placeholder={selectedGoals[0]?.replace(/^\S+\s/, '') || 'Наприклад: Створити фінансову подушку'} className="mb-3 w-full rounded-xl border border-white/20 bg-white/10 px-3 py-3 text-white outline-none placeholder:text-white/40" />
              <label className="block text-xs font-bold uppercase tracking-wider text-white/60">Орієнтовний термін
                <input type="month" value={strategicDeadline} onChange={event => setStrategicDeadline(event.target.value)} className="mt-2 w-full rounded-xl border border-white/20 bg-white/10 px-3 py-3 text-white outline-none" />
              </label>
            </div>
            <div className="rounded-2xl bg-emerald-500/15 p-4 text-sm text-emerald-100">
              Після завершення відкрийте <b>Планер</b>, щоб керувати днем, <b>Стратегію</b> для великих цілей і кнопку <b>+</b> для швидкого створення.
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="px-5 pb-8 pt-4 flex gap-3">
        {step > 1 && (
          <button
            onClick={() => setStep(s => (s - 1) as Step)}
            className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-colors flex-shrink-0"
          >
            <ArrowLeft size={20} />
          </button>
        )}

        {step < 5 ? (
          <button
            onClick={() => canNext() && setStep(s => (s + 1) as Step)}
            disabled={!canNext()}
            className={`flex-1 py-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${canNext() ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700 active:scale-[0.98]' : 'bg-white/10 text-white/40 cursor-not-allowed'}`}
          >
            {t('common.next')} <ArrowRight size={18} />
          </button>
        ) : (
          <button
            onClick={handleFinish}
            className="flex-1 py-4 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/30 hover:opacity-90 active:scale-[0.98] transition-all"
          >
            {t('onboarding.finish')} 🚀
          </button>
        )}

        {step < 5 && step > 1 && (
          <button
            onClick={() => setStep(s => (s + 1) as Step)}
            className="text-white/50 text-xs font-bold hover:text-white/80 transition-colors px-2"
          >
            {t('common.skip')}
          </button>
        )}
      </div>

      <Watermark />
    </div>
  );
}
