import { useState } from 'react';
import {
  LayoutDashboard, CalendarDays, Crosshair, Wallet, LineChart,
  Target, Zap, Shield, Globe, ChevronDown, ChevronUp,
  Sparkles, Brain, BarChart3, Lock, Layers, Award,
  CheckCircle2, Clock, TrendingUp, Star
} from 'lucide-react';
import { NexosLogo } from '../components/NexosLogo';
import { Watermark } from '../components/Watermark';

const APP_VERSION = '2.0.0';
const BUILD_DATE  = 'Вересень 2026';

// ── Data ──────────────────────────────────────────────────────────────────────
const MODULES = [
  {
    icon: LayoutDashboard,
    color: 'bg-blue-500',
    light: 'bg-blue-50 dark:bg-blue-900/20',
    accent: 'text-blue-600 dark:text-blue-400',
    border: 'border-blue-100 dark:border-blue-800/30',
    name: 'Дашборд',
    tagline: 'Пульт керування вашим днем',
    desc: 'Єдиний екран з усіма ключовими показниками: KPI здоров\'я, фінансів, продуктивності та стратегії. Pomodoro-таймер, AI-рекомендації, трекер звичок і Risk Level системи — все на одному екрані.',
    features: ['KPI-плитки в реальному часі', 'Pomodoro-таймер 25/5', 'AI-рекомендації (6 типів)', 'Трекер звичок із серіями', 'Рівень ризику системи', 'Смарт-сповіщення'],
  },
  {
    icon: CalendarDays,
    color: 'bg-indigo-500',
    light: 'bg-indigo-50 dark:bg-indigo-900/20',
    accent: 'text-indigo-600 dark:text-indigo-400',
    border: 'border-indigo-100 dark:border-indigo-800/30',
    name: 'Планер',
    tagline: 'Хронологія вашого часу',
    desc: 'Повноцінний тайм-менеджер із підтримкою 4 видів: день, тиждень, місяць, рік. Часові блоки з тривалістю до хвилини, індикатор поточного етапу дня та квартальні OKR-цілі.',
    features: ['Денний вид із 30-хв слотами', 'Тривалість блоків до хвилини', 'Індикатор фази дня (ранок/день/вечір/ніч)', 'Тижневий та місячний огляд', 'Річний вид із квартальними цілями', 'Нотатки та підсумок дня'],
  },
  {
    icon: Crosshair,
    color: 'bg-purple-500',
    light: 'bg-purple-50 dark:bg-purple-900/20',
    accent: 'text-purple-600 dark:text-purple-400',
    border: 'border-purple-100 dark:border-purple-800/30',
    name: 'Стратегія',
    tagline: 'OKR-система для ваших амбіцій',
    desc: 'Управління цілями за методологією OKR (Objectives & Key Results). Візуальний прогрес-трекер, пріоритизація за матрицею Ейзенхауера та квартальне планування з дорожньою картою.',
    features: ['OKR з ключовими результатами', 'Прогрес-бар для кожного KR', 'Статуси: On Track / At Risk / Done', 'Пріоритизація цілей', 'Дорожня карта (Roadmap)', 'Квартальне планування'],
  },
  {
    icon: Wallet,
    color: 'bg-emerald-500',
    light: 'bg-emerald-50 dark:bg-emerald-900/20',
    accent: 'text-emerald-600 dark:text-emerald-400',
    border: 'border-emerald-100 dark:border-emerald-800/30',
    name: 'Фінанси',
    tagline: 'Повний контроль над грошима',
    desc: 'Комплексний фінансовий трекер: доходи та витрати, розподіл за категоріями, аналіз по місяцях. Цілі накопичення з прогрес-барами, ощадна подушка, моніторинг норми заощаджень.',
    features: ['Транзакції доходів і витрат', 'Категоризація (10+ категорій)', 'Графіки по місяцях (Recharts)', 'Цілі накопичення з поповненням', 'Ощадна подушка безпеки', 'Норма заощаджень та тренди'],
  },
  {
    icon: LineChart,
    color: 'bg-rose-500',
    light: 'bg-rose-50 dark:bg-rose-900/20',
    accent: 'text-rose-600 dark:text-rose-400',
    border: 'border-rose-100 dark:border-rose-800/30',
    name: 'Аналітика',
    tagline: 'Дані, що розповідають правду',
    desc: 'Персональна аналітика з відстеженням трендів продуктивності, виконання задач і фінансових патернів. Візуалізація за тижнями та місяцями, щотижневий звіт і розподіл категорій витрат.',
    features: ['Продуктивність за тижнями', 'Тренд виконання задач', 'Фінансова аналітика по місяцях', 'Розподіл витрат (pie chart)', 'Щотижневий звіт здоров\'я', 'Порівняння з попереднім тижнем'],
  },
  {
    icon: Brain,
    color: 'bg-amber-500',
    light: 'bg-amber-50 dark:bg-amber-900/20',
    accent: 'text-amber-600 dark:text-amber-400',
    border: 'border-amber-100 dark:border-amber-800/30',
    name: 'Налаштування',
    tagline: 'Система під вас, не ви під систему',
    desc: 'Глибока персоналізація: 8 мов інтерфейсу, тема (light/dark/system), щільність і складність UI, часовий пояс. Управління профілем, безпека (2FA, історія входів), підписка та експорт даних.',
    features: ['8 мов (UA, EN, PL, JP, ZH, DE, FR, ES)', 'Теми: світла, темна, системна', 'Щільність: compact / comfortable / spacious', 'Складність: beginner / intermediate / advanced', '2FA та менеджер сесій', 'Експорт даних (JSON / CSV)'],
  },
];

const TECH_STACK = [
  { name: 'React 18', desc: 'UI-фреймворк із hooks', color: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-900/20' },
  { name: 'React Router', desc: 'SPA-навігація', color: 'text-red-600 bg-red-50 dark:bg-red-900/20' },
  { name: 'Tailwind CSS', desc: 'Utility-first стилізація', color: 'text-sky-600 bg-sky-50 dark:bg-sky-900/20' },
  { name: 'Recharts', desc: 'Графіки та аналітика', color: 'text-green-600 bg-green-50 dark:bg-green-900/20' },
  { name: 'Lucide React', desc: 'Іконки', color: 'text-violet-600 bg-violet-50 dark:bg-violet-900/20' },
  { name: 'date-fns', desc: 'Робота з датами', color: 'text-orange-600 bg-orange-50 dark:bg-orange-900/20' },
  { name: 'TypeScript', desc: 'Типізована розробка', color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20' },
  { name: 'Vite', desc: 'Збірка проєкту', color: 'text-yellow-600 bg-yellow-50 dark:bg-yellow-900/20' },
];

const PRINCIPLES = [
  { icon: Zap,       title: 'Швидкість перш за все',  desc: 'Жоден модуль не повинен уповільнювати ухвалення рішень. Всі ключові дані — в один дотик.' },
  { icon: Layers,    title: 'Цілісність системи',     desc: 'Фінанси, цілі, час і звички — єдиний організм. Зміна в одному модулі відображається скрізь.' },
  { icon: Shield,    title: 'Ваші дані — ваші',       desc: 'Жодних хмарних залежностей. Дані зберігаються локально, є повний експорт у відкритих форматах.' },
  { icon: Sparkles,  title: 'Краса як функція',       desc: 'Преміальний UI — це не прикраса. Людина охочіше використовує те, що їй приємно тримати в руках.' },
];

// ── Component ─────────────────────────────────────────────────────────────────
export function About() {
  const [openModule, setOpenModule] = useState<number | null>(null);
  const [showTech, setShowTech] = useState(false);

  return (
    <div className="flex flex-col min-h-full bg-[#f8fafc] dark:bg-[#121212]">

      {/* Hero */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#0f172a] via-[#1e3a5f] to-[#1e40af] px-6 pt-14 pb-10">
        {/* Ambient orbs */}
        <div className="absolute -top-16 -right-16 w-56 h-56 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-indigo-400/20 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="mb-4">
            <NexosLogo size={52} />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight mb-1">NEXOS</h1>
          <p className="text-blue-200 text-sm font-semibold tracking-[0.18em] uppercase mb-4">
            Personal Strategic Operating System
          </p>

          <div className="flex items-center gap-3 mb-6">
            <span className="text-[10px] font-bold text-blue-300/80 bg-white/10 px-2.5 py-1 rounded-full tracking-wider uppercase">
              v{APP_VERSION}
            </span>
            <span className="text-[10px] font-bold text-blue-300/80 bg-white/10 px-2.5 py-1 rounded-full tracking-wider uppercase">
              {BUILD_DATE}
            </span>
          </div>

          <p className="text-blue-100/90 text-sm leading-relaxed max-w-xs">
            Єдина система для цілісного управління вашим життям — від задачі на сьогодні до стратегії на рік.
          </p>

          {/* Quick stats */}
          <div className="grid grid-cols-3 gap-3 w-full mt-7">
            {[
              { value: '6', label: 'Модулів' },
              { value: '8', label: 'Мов' },
              { value: '∞', label: 'Цілей' },
            ].map(s => (
              <div key={s.label} className="bg-white/10 backdrop-blur-sm rounded-2xl py-3 px-2">
                <p className="text-2xl font-black text-white">{s.value}</p>
                <p className="text-[10px] font-semibold text-blue-200 uppercase tracking-wider mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 px-4 py-6 space-y-6 pb-28">

        {/* Tagline block */}
        <div className="bg-white dark:bg-gray-800 rounded-[24px] p-5 shadow-sm border border-gray-100 dark:border-gray-700/50">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center flex-shrink-0 mt-0.5">
              <Target size={18} className="text-white" />
            </div>
            <div>
              <h2 className="text-sm font-black text-gray-900 dark:text-white mb-1.5 uppercase tracking-wider">Що таке NEXOS?</h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                NEXOS — це персональна операційна система, яка об'єднує <strong className="text-gray-800 dark:text-gray-200">тайм-менеджмент</strong>, <strong className="text-gray-800 dark:text-gray-200">OKR-планування</strong>, <strong className="text-gray-800 dark:text-gray-200">фінансовий трекінг</strong> та <strong className="text-gray-800 dark:text-gray-200">аналітику продуктивності</strong> в одному мобільному інтерфейсі.
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed mt-2">
                Система побудована за принципом «один екран — одне рішення»: кожен модуль дає вам тільки ту інформацію, яка потрібна тут і зараз, без зайвого шуму.
              </p>
            </div>
          </div>
        </div>

        {/* Modules */}
        <section>
          <div className="flex items-center gap-2 mb-3 px-1">
            <Layers size={14} className="text-gray-400" />
            <h2 className="text-xs font-black text-gray-500 uppercase tracking-[0.12em]">Модулі системи</h2>
          </div>
          <div className="space-y-2">
            {MODULES.map((mod, i) => {
              const Icon = mod.icon;
              const isOpen = openModule === i;
              return (
                <div key={i} className={`bg-white dark:bg-gray-800 rounded-[20px] border overflow-hidden transition-all shadow-sm ${mod.border}`}>
                  <button
                    onClick={() => setOpenModule(isOpen ? null : i)}
                    className="w-full flex items-center gap-3 p-4 text-left"
                  >
                    <div className={`w-10 h-10 rounded-2xl ${mod.color} flex items-center justify-center flex-shrink-0`}>
                      <Icon size={18} className="text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-gray-900 dark:text-white">{mod.name}</p>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">{mod.tagline}</p>
                    </div>
                    <div className={`text-gray-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>
                      <ChevronDown size={16} />
                    </div>
                  </button>

                  {isOpen && (
                    <div className={`px-4 pb-4 pt-0 ${mod.light} border-t ${mod.border}`}>
                      <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed mb-3 pt-3">{mod.desc}</p>
                      <div className="space-y-1.5">
                        {mod.features.map((f, fi) => (
                          <div key={fi} className="flex items-center gap-2">
                            <CheckCircle2 size={12} className={mod.accent} />
                            <span className="text-xs text-gray-700 dark:text-gray-300">{f}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Principles */}
        <section>
          <div className="flex items-center gap-2 mb-3 px-1">
            <Star size={14} className="text-gray-400" />
            <h2 className="text-xs font-black text-gray-500 uppercase tracking-[0.12em]">Принципи дизайну</h2>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {PRINCIPLES.map((p, i) => {
              const Icon = p.icon;
              return (
                <div key={i} className="bg-white dark:bg-gray-800 rounded-[20px] p-4 shadow-sm border border-gray-100 dark:border-gray-700/50">
                  <div className="w-8 h-8 rounded-xl bg-gray-100 dark:bg-gray-700 flex items-center justify-center mb-2.5">
                    <Icon size={15} className="text-gray-600 dark:text-gray-300" />
                  </div>
                  <p className="text-xs font-bold text-gray-900 dark:text-white mb-1 leading-snug">{p.title}</p>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-relaxed">{p.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Roadmap teaser */}
        <section>
          <div className="flex items-center gap-2 mb-3 px-1">
            <TrendingUp size={14} className="text-gray-400" />
            <h2 className="text-xs font-black text-gray-500 uppercase tracking-[0.12em]">Дорожня карта</h2>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-[24px] p-5 shadow-sm border border-gray-100 dark:border-gray-700/50 space-y-3">
            {[
              { label: 'Реалізовано', items: ['6 повних модулів', '8 мов інтерфейсу', 'Темна тема', 'Часові блоки з тривалістю', 'AI-рекомендації', '2FA та безпека', 'Цілі накопичення', 'Планер: 4 режими перегляду'], color: 'text-emerald-600', dot: 'bg-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-900/10' },
              { label: 'Планується', items: ['Синхронізація з хмарою', 'Виджети для iOS / Android', 'AI-аналіз тижня голосом', 'Інтеграція з Google Calendar', 'PDF-звіти по підписці', 'Collaborative OKR (команди)'], color: 'text-blue-600', dot: 'bg-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/10' },
            ].map(section => (
              <div key={section.label} className={`rounded-2xl p-3.5 ${section.bg}`}>
                <p className={`text-[10px] font-black uppercase tracking-wider ${section.color} mb-2`}>{section.label}</p>
                <div className="space-y-1">
                  {section.items.map((item, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${section.dot}`} />
                      <span className="text-xs text-gray-700 dark:text-gray-300">{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Tech stack toggle */}
        <section>
          <button
            onClick={() => setShowTech(v => !v)}
            className="w-full flex items-center justify-between bg-white dark:bg-gray-800 rounded-[20px] px-5 py-4 shadow-sm border border-gray-100 dark:border-gray-700/50"
          >
            <div className="flex items-center gap-2.5">
              <BarChart3 size={16} className="text-gray-500" />
              <span className="text-sm font-bold text-gray-900 dark:text-white">Технологічний стек</span>
            </div>
            {showTech ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
          </button>

          {showTech && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              {TECH_STACK.map(tech => (
                <div key={tech.name} className="bg-white dark:bg-gray-800 rounded-[16px] px-3.5 py-3 border border-gray-100 dark:border-gray-700/50 shadow-sm">
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-lg ${tech.color} inline-block mb-1`}>{tech.name}</span>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">{tech.desc}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Security note */}
        <div className="flex items-start gap-3 bg-gray-50 dark:bg-gray-800/60 rounded-[20px] p-4 border border-gray-100 dark:border-gray-700/50">
          <Lock size={16} className="text-gray-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-gray-700 dark:text-gray-300 mb-0.5">Приватність і безпека</p>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
              Усі дані зберігаються виключно на вашому пристрої. Ніякого стеження, ніяких телеметричних даних. Підтримка 2FA та повний журнал входів у розділі «Безпека».
            </p>
          </div>
        </div>

        {/* Compliance / awards */}
        <div className="flex items-start gap-3 bg-amber-50 dark:bg-amber-900/10 rounded-[20px] p-4 border border-amber-100 dark:border-amber-800/30">
          <Award size={16} className="text-amber-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-amber-800 dark:text-amber-300 mb-0.5">Ліцензія та використання</p>
            <p className="text-[11px] text-amber-700/80 dark:text-amber-400/80 leading-relaxed">
              NEXOS — закрита розробка, усі права захищені. Програмний код, дизайн-система та архітектурні рішення є інтелектуальною власністю автора.
            </p>
          </div>
        </div>

        {/* Globe / languages */}
        <div className="bg-white dark:bg-gray-800 rounded-[24px] p-5 shadow-sm border border-gray-100 dark:border-gray-700/50">
          <div className="flex items-center gap-2 mb-3">
            <Globe size={15} className="text-blue-500" />
            <h3 className="text-xs font-black text-gray-500 uppercase tracking-[0.12em]">Підтримувані мови</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { code: '🇺🇦', name: 'Українська' },
              { code: '🇬🇧', name: 'English' },
              { code: '🇵🇱', name: 'Polski' },
              { code: '🇩🇪', name: 'Deutsch' },
              { code: '🇫🇷', name: 'Français' },
              { code: '🇪🇸', name: 'Español' },
              { code: '🇯🇵', name: '日本語' },
              { code: '🇨🇳', name: '中文' },
            ].map(lang => (
              <div key={lang.name} className="flex items-center gap-1.5 bg-gray-50 dark:bg-gray-700 px-2.5 py-1.5 rounded-xl">
                <span className="text-base leading-none">{lang.code}</span>
                <span className="text-[11px] font-semibold text-gray-700 dark:text-gray-300">{lang.name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Creator card */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#0f172a] to-[#1e3a8a] rounded-[24px] p-6">
          <div className="absolute -right-8 -top-8 w-32 h-32 bg-blue-500/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white font-black text-lg shadow-lg">
                Я
              </div>
              <div>
                <p className="text-sm font-black text-white">Ярослав Сторожук</p>
                <p className="text-[11px] text-blue-300">Засновник · Дизайнер · Розробник</p>
              </div>
            </div>
            <p className="text-blue-100/80 text-xs leading-relaxed mb-4">
              NEXOS створено як відповідь на одне питання: чому не існує системи, яка справді охоплює все важливе в житті людини — без компромісів між красою і функціональністю?
            </p>
            <div className="flex items-center gap-2">
              <Clock size={11} className="text-blue-400" />
              <span className="text-[10px] text-blue-300/70">Розробляється з 2025 · {BUILD_DATE}</span>
            </div>
          </div>
        </div>

        {/* Version footer */}
        <div className="text-center pb-2">
          <p className="text-[10px] text-gray-400 dark:text-gray-600 font-medium">
            NEXOS v{APP_VERSION} · {BUILD_DATE} · Всі права захищено
          </p>
        </div>

        <Watermark />
      </div>
    </div>
  );
}
