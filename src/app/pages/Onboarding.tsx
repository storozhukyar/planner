import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import {
  ArrowRight, ArrowLeft, Wallet, Brain, Heart, Zap, Check, Plus, X,
  LayoutDashboard, CalendarDays, Crosshair, LineChart, Sparkles
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { LANGUAGES, type Language } from '../i18n/translations';
import { NexosLogo } from '../components/NexosLogo';
import { Watermark } from '../components/Watermark';
import { toDateStr } from '../utils/date';

type Step = 1 | 2 | 3 | 4 | 5;

const SYSTEM_TOUR_ITEMS = [
  {
    id: 'dashboard',
    icon: LayoutDashboard,
    title: 'Дашборд та Фокус',
    summary: 'Головний екран дня: задачі з годинами початку й дедлайнами, звички, фокус-таймер і рівень ризику.',
    tip: 'Натискайте на значок «?» біля будь-якого блоку, щоб відкрити довідник прямо на місці.',
    color: 'text-blue-300 bg-blue-500/20',
  },
  {
    id: 'planner',
    icon: CalendarDays,
    title: 'Планер і Свята',
    summary: 'Розклад на день, тиждень, місяць і рік. Події дня з відміткою виконання та щорічні свята (напр. ДН).',
    tip: 'При підтвердженні виконання задачі у планері система уточнить фактичний час виконання.',
    color: 'text-purple-300 bg-purple-500/20',
  },
  {
    id: 'strategy',
    icon: Crosshair,
    title: 'Стратегія та Цілі',
    summary: 'Довгострокові цілі з кроками, окремими дедлайнами, коментарями та прив’язаними задачами.',
    tip: 'Ви можете створювати ціль одразу з кроками та завданнями через кнопку «+».',
    color: 'text-indigo-300 bg-indigo-500/20',
  },
  {
    id: 'finance',
    icon: Wallet,
    title: 'Фінанси і Резерви',
    summary: 'Категорії витрат/доходів, ліміти, резерви, скарбничка, подушка та перенаправлення коштів між ними.',
    tip: 'Усі фінансові показники й бажані суми можна гнучко коригувати в будь-який момент.',
    color: 'text-emerald-300 bg-emerald-500/20',
  },
  {
    id: 'analytics',
    icon: LineChart,
    title: 'Гнучка Аналітика',
    summary: 'Зміни звичок, графіки доходів/витрат/резервів, фільтр активності (день/місяць/рік) і сценарне моделювання.',
    tip: 'Вкладку «Аналітика» можна налаштувати під себе: вмикати, вимикати та змінювати порядок блоків.',
    color: 'text-rose-300 bg-rose-500/20',
  },
  {
    id: 'widget',
    icon: Plus,
    title: 'Єдине меню «+»',
    summary: 'Швидке створення, керування днем, ШІ-асистент, а також коментарі, пропозиції та зауваження в одному місці.',
    tip: 'Кнопка «+» завжди доступна на екрані та об’єднує створення, швидкі дії й зворотний зв’язок.',
    color: 'text-amber-300 bg-amber-500/20',
  },
];

export function Onboarding() {
  const navigate = useNavigate();
  const { completeOnboarding, addTask, addStrategicGoal, userProfile, updateUIPreferences } = useAppContext();
  const { language, setLanguage, t } = useLanguage();
  const [step, setStep] = useState<Step>(1);
  const [activeTourId, setActiveTourId] = useState<string>('dashboard');

  const [firstName, setFirstName] = useState(userProfile.firstName === 'Друже' ? '' : userProfile.firstName);
  const [lastName, setLastName] = useState(userProfile.lastName || '');

  const [selectedFocuses, setSelectedFocuses] = useState<string[]>(userProfile.primaryFocus ? [userProfile.primaryFocus] : []);
  const [showCustomFocus, setShowCustomFocus] = useState(false);
  const [customFocusName, setCustomFocusName] = useState('');
  const [customFocusDesc, setCustomFocusDesc] = useState('');
  const [customFocuses, setCustomFocuses] = useState<{ key: string; label: string; desc: string }[]>([]);

  const [selectedGoals, setSelectedGoals] = useState<string[]>(userProfile.goals || []);
  const [showCustomGoal, setShowCustomGoal] = useState(false);
  const [customGoalText, setCustomGoalText] = useState('');

  const [monthlyIncome, setMonthlyIncome] = useState(userProfile.monthlyIncome ? String(userProfile.monthlyIncome) : '');
  const [monthlyExpenseLimit, setMonthlyExpenseLimit] = useState(userProfile.monthlyExpenseLimit ? String(userProfile.monthlyExpenseLimit) : '');
  const [monthlySavingsTarget, setMonthlySavingsTarget] = useState(userProfile.monthlySavingsTarget ? String(userProfile.monthlySavingsTarget) : '');
  const [weeklyHours, setWeeklyHours] = useState(String(userProfile.weeklyWorkHours || 40));
  const [mainChallenge, setMainChallenge] = useState(userProfile.mainChallenge || '');
  const [dailyPriorities, setDailyPriorities] = useState(['', '', '']);
  const [firstStrategicGoal, setFirstStrategicGoal] = useState('');
  const [strategicDeadline, setStrategicDeadline] = useState('');

  const FOCUS_OPTIONS = [
    { key: 'productivity', icon: <Brain size={22} />, labelKey: 'Продуктивність', descKey: 'Задачі, глибока робота, час' },
    { key: 'finance', icon: <Wallet size={22} />, labelKey: 'Фінанси', descKey: 'Бюджет, заощадження, цілі' },
    { key: 'health', icon: <Heart size={22} />, labelKey: 'Здоров’я', descKey: 'Звички, спорт, сон' },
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
      firstName: firstName.trim() || 'Користувач',
      lastName: lastName.trim(),
      primaryFocus: (selectedFocuses[0] as UserProfileFocus) || 'balanced',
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
        title: title.trim(),
        completed: false,
        progress: 0,
        desc: 'Створено під час стартового налаштування',
        priority: index === 0 ? 'High' : 'Medium',
        time: `${String(9 + index * 2).padStart(2, '0')}:00`,
        date: today,
        deadline: today,
      });
    });
    const goalTitle = firstStrategicGoal.trim() || selectedGoals[0]?.replace(/^\S+\s/, '') || '';
    if (goalTitle) addStrategicGoal({ title: goalTitle, deadline: strategicDeadline, steps: [] });
    navigate('/');
  };

  const canNext = () => {
    if (step === 1) return firstName.trim().length > 0;
    if (step === 2) return selectedFocuses.length > 0;
    return true;
  };

  const stepProgress = ((step - 1) / 4) * 100;
  const learningTips = [
    '',
    'Крок 1 — знайомство. Вкажіть ім’я для персоналізації системи та ознайомтеся з її можливостями.',
    'Крок 2 — інтерактивний гайд по модулях NEXOS і вибір вашого основного фокусу.',
    'Крок 3 — визначте ключові життєві цілі, які будуть орієнтиром у Стратегії.',
    'Крок 4 — налаштуйте фінансові орієнтири та робочий ритм для точної аналітики й сценаріїв.',
    'Крок 5 — задайте перші справи на сьогодні та стартову стратегічну ціль.',
  ];

  if (userProfile.onboardingCompleted) return <Navigate to="/" replace />;

  const activeTour = SYSTEM_TOUR_ITEMS.find(t => t.id === activeTourId) || SYSTEM_TOUR_ITEMS[0];

  return (
    <div className="min-h-dvh bg-gradient-to-br from-[#0f172a] via-[#1e3a5f] to-[#0f172a] flex flex-col items-center">
      <div className="w-full max-w-3xl flex flex-col min-h-dvh">
        {/* Header */}
        <div className="flex items-center justify-between p-5 pt-safe">
          <div className="flex items-center gap-3">
            <NexosLogo size={36} />
            <div>
              <p className="text-sm font-black tracking-widest text-white">NEXOS</p>
              <p className="text-[11px] text-blue-300">Гайд та налаштування</p>
            </div>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-blue-200 font-bold">
            Крок {step} з 5
          </span>
        </div>

        {/* Progress Bar */}
        <div className="px-5 mb-2">
          <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-400 to-indigo-400 rounded-full transition-all duration-500"
              style={{ width: `${stepProgress}%` }} />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-blue-300/20 bg-blue-400/10 p-3.5 text-xs leading-relaxed text-blue-100">
            <Sparkles size={16} className="mt-0.5 shrink-0 text-amber-300" />
            <div><b className="text-white">Гід:</b> {learningTips[step]}</div>
          </div>

          {/* ── STEP 1: Name + Welcome Tour Overview */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-black text-white mb-1">Ласкаво просимо до NEXOS</h2>
                <p className="text-blue-300 text-sm">Єдина система для керування задачами, звичками, фінансами та стратегічними цілями.</p>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-blue-200">Ваше ім’я *</label>
                  <input
                    value={firstName}
                    onChange={e => setFirstName(e.target.value)}
                    placeholder="Наприклад: Ярослав"
                    className="w-full px-4 py-3.5 bg-white/10 text-white placeholder:text-white/40 border border-white/20 rounded-2xl outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white/15 font-medium"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-blue-200">Прізвище</label>
                  <input
                    value={lastName}
                    onChange={e => setLastName(e.target.value)}
                    placeholder="Необов’язково"
                    className="w-full px-4 py-3.5 bg-white/10 text-white placeholder:text-white/40 border border-white/20 rounded-2xl outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white/15 font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-blue-200">{t('onboarding.language')}</label>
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
                            ? 'border-blue-400 bg-blue-600/40 text-white'
                            : 'border-white/15 bg-white/8 text-white/80 hover:bg-white/15'
                        }`}
                      >
                        <span>{item.flag}</span>
                        <span className="truncate">{item.nativeName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-[24px] border border-white/15 bg-white/8 p-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-200">Що ви отримаєте після короткого налаштування</p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {[
                    '📌 Чіткий фокус на день із годинами початку й дедлайнами',
                    '🎉 Планер із подіями дня, виконанням і постійними святами',
                    '💰 Контроль доходів, витрат, резервів і переказів',
                    '📊 Повну персоналізовану аналітику й сценарне моделювання',
                  ].map((item, i) => (
                    <div key={i} className="rounded-xl bg-white/8 p-3 text-xs text-white/90 leading-relaxed">
                      {item}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 2: Interactive System Guide + Focus */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-black text-white mb-1">Путівник по системі</h2>
                <p className="text-blue-300 text-sm">Натисніть на будь-який модуль, щоб дізнатися як ним користуватися, та оберіть ваш головний фокус.</p>
              </div>

              {/* Interactive Tour Grid */}
              <div className="rounded-[24px] border border-white/15 bg-white/8 p-4 space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {SYSTEM_TOUR_ITEMS.map(item => {
                    const Icon = item.icon;
                    const active = activeTourId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTourId(item.id)}
                        className={`flex items-center gap-2 rounded-xl border p-2.5 text-left transition-all ${
                          active ? 'border-blue-400 bg-blue-600/35 text-white' : 'border-white/10 bg-white/5 text-white/75 hover:bg-white/10'
                        }`}
                      >
                        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${item.color}`}>
                          <Icon size={16} />
                        </div>
                        <span className="text-xs font-bold leading-tight">{item.title}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="rounded-2xl bg-black/25 p-4 text-white">
                  <p className="text-sm font-bold mb-1">{activeTour.title}</p>
                  <p className="text-xs text-blue-100/90 leading-relaxed mb-2">{activeTour.summary}</p>
                  <p className="text-[11px] text-amber-300 font-medium">💡 {activeTour.tip}</p>
                </div>
              </div>

              {/* Focus selection */}
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-blue-200 mb-2.5">Ваш пріоритетний фокус *</h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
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
                </div>

                {!showCustomFocus ? (
                  <button
                    onClick={() => setShowCustomFocus(true)}
                    className="mt-2.5 w-full flex items-center gap-3 p-3.5 rounded-[20px] border border-dashed border-white/25 text-white/70 hover:bg-white/8 transition-all"
                  >
                    <Plus size={18} />
                    <span className="text-sm font-bold">Додати власний фокус</span>
                  </button>
                ) : (
                  <div className="mt-2.5 bg-white/10 rounded-[20px] p-4 border border-white/20 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-bold text-white">Власний фокус</span>
                      <button onClick={() => setShowCustomFocus(false)} className="text-white/60 hover:text-white">
                        <X size={16} />
                      </button>
                    </div>
                    <input
                      value={customFocusName}
                      onChange={e => setCustomFocusName(e.target.value)}
                      placeholder="Назва напрямку"
                      className="w-full px-3 py-2.5 bg-white/10 text-white placeholder:text-white/40 border border-white/20 rounded-xl outline-none text-sm"
                    />
                    <textarea
                      value={customFocusDesc}
                      onChange={e => setCustomFocusDesc(e.target.value)}
                      placeholder="Короткий опис"
                      className="w-full px-3 py-2.5 bg-white/10 text-white placeholder:text-white/40 border border-white/20 rounded-xl outline-none text-sm resize-none min-h-[70px]"
                    />
                    <button
                      onClick={addCustomFocus}
                      disabled={!customFocusName.trim() || !customFocusDesc.trim()}
                      className="w-full py-2.5 bg-purple-600 disabled:opacity-40 text-white font-bold rounded-xl text-sm"
                    >
                      Додати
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
                <h2 className="text-2xl font-black text-white mb-1">Ваші ключові цілі</h2>
                <p className="text-blue-300 text-sm">Оберіть до 5 цілей або додайте власні ({selectedGoals.length}/5)</p>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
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

                {selectedGoals.filter(g => !GOALS_OPTIONS.includes(g)).map(goal => (
                  <div key={goal} className="flex items-center gap-3 p-3.5 rounded-[18px] border border-purple-500/50 bg-purple-600/20">
                    <span className="text-xl">{goal.split(' ')[0]}</span>
                    <span className="text-sm font-medium text-white flex-1">{goal.split(' ').slice(1).join(' ')}</span>
                    <button onClick={() => setSelectedGoals(p => p.filter(g => g !== goal))} className="text-white/50 hover:text-rose-400">
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>

              {!showCustomGoal ? (
                <button
                  onClick={() => setShowCustomGoal(true)}
                  disabled={selectedGoals.length >= 5}
                  className="w-full flex items-center gap-3 p-3.5 rounded-[18px] border border-dashed border-white/25 text-white/70 hover:bg-white/8 transition-all disabled:opacity-40"
                >
                  <Plus size={16} />
                  <span className="text-sm font-bold">Додати власну ціль</span>
                </button>
              ) : (
                <div className="bg-white/10 rounded-[18px] p-4 border border-white/20 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold text-white">Власна ціль</span>
                    <button onClick={() => setShowCustomGoal(false)} className="text-white/60 hover:text-white"><X size={14} /></button>
                  </div>
                  <input
                    value={customGoalText}
                    onChange={e => setCustomGoalText(e.target.value)}
                    placeholder="Наприклад: Вивчити англійську до C1"
                    className="w-full px-3 py-2.5 bg-white/10 text-white placeholder:text-white/40 border border-white/20 rounded-xl outline-none text-sm"
                    onKeyDown={e => e.key === 'Enter' && addCustomGoal()}
                  />
                  <button onClick={addCustomGoal} disabled={!customGoalText.trim()}
                    className="w-full py-2 bg-purple-600 disabled:opacity-40 text-white font-bold rounded-xl text-sm">
                    Додати
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ── STEP 4: Settings */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-black text-white mb-1">Фінансові та робочі орієнтири</h2>
                <p className="text-blue-300 text-sm">Вони допоможуть системі будувати прогнози та попереджати про перевитрати.</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-white/60 uppercase tracking-wider mb-2 block">Очікуваний місячний дохід (₴)</label>
                  <input
                    type="number"
                    value={monthlyIncome}
                    onChange={e => setMonthlyIncome(e.target.value)}
                    className="w-full px-4 py-3.5 bg-white/10 text-white border border-white/20 rounded-2xl outline-none focus:ring-2 focus:ring-blue-500/50 font-medium"
                    placeholder="45000"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="text-xs font-bold text-white/60 uppercase tracking-wider">Ліміт витрат (₴)
                    <input type="number" value={monthlyExpenseLimit} onChange={e => setMonthlyExpenseLimit(e.target.value)} placeholder="30000" className="mt-2 w-full rounded-2xl border border-white/20 bg-white/10 px-4 py-3.5 text-base font-medium text-white outline-none focus:ring-2 focus:ring-blue-500/50" />
                  </label>
                  <label className="text-xs font-bold text-white/60 uppercase tracking-wider">Ціль заощаджень (₴)
                    <input type="number" value={monthlySavingsTarget} onChange={e => setMonthlySavingsTarget(e.target.value)} placeholder="10000" className="mt-2 w-full rounded-2xl border border-white/20 bg-white/10 px-4 py-3.5 text-base font-medium text-white outline-none focus:ring-2 focus:ring-blue-500/50" />
                  </label>
                </div>

                <div>
                  <label className="text-xs font-bold text-white/60 uppercase tracking-wider mb-2 block">Робочих годин на тиждень</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="range" min="20" max="80" step="5"
                      value={weeklyHours}
                      onChange={e => setWeeklyHours(e.target.value)}
                      className="flex-1 accent-blue-500"
                    />
                    <span className="text-white font-bold text-sm w-12 text-right">{weeklyHours}г</span>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-white/60 uppercase tracking-wider mb-2 block">Головний виклик зараз</label>
                  <div className="grid gap-2 sm:grid-cols-2">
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

          {/* ── STEP 5: First Action Plan */}
          {step === 5 && (
            <div className="space-y-6">
              <div>
                <h2 className="mb-1 text-2xl font-black text-white">Перший план дій</h2>
                <p className="text-sm text-blue-300">Створимо стартові задачі на сьогодні та першу стратегічну ціль.</p>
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
              <div className="rounded-2xl bg-emerald-500/15 p-4 text-sm text-emerald-100 leading-relaxed">
                Готово! Після старту натискайте <b>«?»</b> біля будь-якого розділу, щоб побачити підказку, та використовуйте єдине меню <b>«+»</b> для швидкого створення, керування днем, ШІ-асистента й відгуків.
              </div>
            </div>
          )}
        </div>

        {/* Navigation */}
        <div className="px-5 pb-[max(2rem,env(safe-area-inset-bottom,0px))] pt-4 flex gap-3">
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
              Далі <ArrowRight size={18} />
            </button>
          ) : (
            <button
              onClick={handleFinish}
              className="flex-1 py-4 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/30 hover:opacity-90 active:scale-[0.98] transition-all"
            >
              Запустити NEXOS 🚀
            </button>
          )}

          {step < 5 && step > 1 && (
            <button
              onClick={() => setStep(s => (s + 1) as Step)}
              className="text-white/60 text-xs font-bold hover:text-white/90 transition-colors px-2"
            >
              Пропустити
            </button>
          )}
        </div>

        <Watermark />
      </div>
    </div>
  );
}

type UserProfileFocus = 'productivity' | 'finance' | 'health' | 'balanced';
