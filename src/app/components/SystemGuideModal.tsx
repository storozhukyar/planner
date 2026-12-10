import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Compass,
  Crosshair,
  LayoutDashboard,
  LineChart,
  MessageSquarePlus,
  Plus,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export type GuideSectionId = 'dashboard' | 'planner' | 'strategy' | 'finance' | 'analytics' | 'command';

interface GuideModule {
  id: GuideSectionId;
  icon: typeof LayoutDashboard;
  badgeColor: string;
  title: string;
  subtitle: string;
  route?: string;
  highlights: string[];
  proTip: string;
}

const GUIDE_MODULES: GuideModule[] = [
  {
    id: 'dashboard',
    icon: LayoutDashboard,
    badgeColor: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    title: 'Дашборд і Помодоро-фокус',
    subtitle: 'Центр вашого дня: задачі, звички, фокус-сесії та сигнал ризиків.',
    route: '/',
    highlights: [
      'Таймер Помодоро з гнучким налаштуванням тривалості фокусу, коротких/довгих перерв і циклів прямо на головному екрані (зручно і з телефону).',
      'Фокус дня показує поточні задачі, дедлайни та швидке відстеження звичок.',
      'Кнопка «Підсумок дня» формує автоматичну ШІ-нотатку на основі завершених справ, фінансів і фокусу.',
    ],
    proTip: 'На телефоні кнопка «Налаштування» біля Помодоро дозволяє в 1 дотик змінити 25/5, 50/10 або власний режим.',
  },
  {
    id: 'planner',
    icon: CalendarDays,
    badgeColor: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
    title: 'Планер і періодичні події',
    subtitle: 'День, тиждень, місяць і рік із підтримкою повторюваних циклів.',
    route: '/planner',
    highlights: [
      'Налаштовуйте події, що повторюються: щодня, через N днів (напр., «через 1 день» = інтервал 2), за вибраними днями тижня (напр., Пн/Ср/Пт 3 рази на тиждень), щомісяця або щороку.',
      'Вказуйте опційну дату завершення повторень («Діє до») та редагуйте будь-яку подію в один клік.',
      'У нотатках дня зберігаються ручні інсайти, розпізнані фото-нотатки та автопідсумки ШІ.',
    ],
    proTip: 'Для тренувань «3 рази на тиждень» оберіть режим «Вибрані дні тижня», а для графіка «день через день» — «Через N днів» з інтервалом 2.',
  },
  {
    id: 'strategy',
    icon: Crosshair,
    badgeColor: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300',
    title: 'Стратегія, Цілі та ШІ-підходи',
    subtitle: 'Трансформуйте великі цілі у кроки, звички та прив’язані задачі.',
    route: '/strategy',
    highlights: [
      'Створюйте цілі з проміжними кроками, окремими дедлайнами та фінансовими орієнтирами.',
      'ШІ-асистент у стратегії підкаже підхід, розіб’є ціль на кроки та запропонує автоприв’язку звичок і задач.',
      'Прогрес автоматично синхронізується з Аналітикою та Скарбничкою/Резервами.',
    ],
    proTip: 'Комбінуйте стратегічні кроки з щотижневими звичками, щоб бачити стабільний прогрес без перевантаження.',
  },
  {
    id: 'finance',
    icon: Wallet,
    badgeColor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
    title: 'Фінанси, Рахунки та Імпорт виписок',
    subtitle: 'Багатовалютні рахунки, контроль бюджетів, сканер чеків і Excel/CSV.',
    route: '/finance',
    highlights: [
      'Окремі рахунки (картка, готівка, заощадження) у UAH, USD, EUR, PLN, GBP без змішування валют у підсумках.',
      'Імпортуйте банківські виписки у форматах .xlsx, .xls, .csv або .json з перевіркою дублікатів, автостворенням категорій та коригуванням балансу.',
      'Внутрішні перекази між власними рахунками чи резервами не завищують операційні доходи та витрати.',
    ],
    proTip: 'Після імпорту виписки введіть кінцевий залишок з банку — система автоматично вирівняє початковий баланс рахунку.',
  },
  {
    id: 'analytics',
    icon: LineChart,
    badgeColor: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
    title: 'Аналітика та ШІ-звіт (.docx)',
    subtitle: 'Тренди, порівняння минулих періодів і глибокі Word-звіти.',
    route: '/analytics',
    highlights: [
      'Гнучкий конструктор віджетів дозволяє ховати або змінювати порядок блоків аналітики.',
      'Звіт у Word (.docx) містить операційну таблицю, окремий розріз валютних рахунків та порівняння поточного й минулого місяців.',
      'ШІ-блок звіту додає аналіз динаміки минулого періоду, системні пропозиції та стратегічні напрямки розвитку.',
    ],
    proTip: 'Перед вивантаженням .docx запустіть ШІ-аудит на сторінці Аналітики, щоб у файл потрапили найсвіжіші висновки.',
  },
  {
    id: 'command',
    icon: Plus,
    badgeColor: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
    title: 'Єдине меню «+», ШІ-сканер і Відгуки',
    subtitle: 'Швидке створення, керування днем, обрізка фото та зворотний зв’язок.',
    highlights: [
      'Уся функціональність колишнього «Пульта» перенесена в єдине меню «+»: швидка операція, задачі на сьогодні, звички та переходи.',
      'Єдина точка входу в ШІ-асистента об’єднує текстовий/голосовий розбір, скан чеків і розпізнавання нотаток із блокноту.',
      'При завантаженні фото чеку або нотатки ви можете виділити та обрізати потрібний фрагмент перед відправкою в ШІ.',
      'У вкладці «Відгуки та ідеї» в меню «+» залишайте коментарі, пропозиції або зауваження щодо роботи системи.',
    ],
    proTip: 'Якщо помітили незручність у системі — зафіксуйте її прямо у вкладці «Відгуки та ідеї» всередині меню «+».',
  },
];

interface SystemGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSection?: GuideSectionId;
}

export function SystemGuideModal({ isOpen, onClose, initialSection = 'dashboard' }: SystemGuideModalProps) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [activeId, setActiveId] = useState<GuideSectionId>(initialSection);
  const [reviewedIds, setReviewedIds] = useState<GuideSectionId[]>(['dashboard']);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeIndex = GUIDE_MODULES.findIndex(m => m.id === activeId);
  const current = GUIDE_MODULES[activeIndex >= 0 ? activeIndex : 0];
  const Icon = current.icon;

  const selectModule = (id: GuideSectionId) => {
    setActiveId(id);
    setReviewedIds(prev => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleGoNext = () => {
    const nextIdx = (activeIndex + 1) % GUIDE_MODULES.length;
    selectModule(GUIDE_MODULES[nextIdx].id);
  };

  const handleOpenRoute = () => {
    if (!current.route) {
      onClose();
      return;
    }
    navigate(current.route);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[105] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl dark:bg-[#18181b] sm:rounded-[28px]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 dark:border-gray-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
              <Compass size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white">{t('guide.title')}</h3>
              <p className="text-[11px] text-gray-400">
                Переглянуто розділів: {reviewedIds.length} з {GUIDE_MODULES.length}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити гайд"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-gray-500 transition-colors hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Module selector pills */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {GUIDE_MODULES.map(mod => {
              const ModIcon = mod.icon;
              const isSelected = mod.id === current.id;
              const isReviewed = reviewedIds.includes(mod.id);
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => selectModule(mod.id)}
                  className={`flex min-h-[44px] items-center gap-2 rounded-2xl border p-2.5 text-left transition-all ${
                    isSelected
                      ? 'border-blue-500 bg-blue-50/90 shadow-sm dark:border-blue-500 dark:bg-blue-900/25'
                      : 'border-gray-100 bg-gray-50/70 hover:bg-gray-100 dark:border-gray-800 dark:bg-gray-800/40 dark:hover:bg-gray-800'
                  }`}
                >
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${mod.badgeColor}`}>
                    <ModIcon size={16} />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs font-bold text-gray-800 dark:text-gray-100">
                    {mod.title.split(' ')[0]}
                  </span>
                  {isReviewed && (
                    <CheckCircle2 size={14} className="shrink-0 text-emerald-500" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Active module detail card */}
          <div className="rounded-[22px] border border-gray-100 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/40 space-y-3">
            <div className="flex items-start gap-3">
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${current.badgeColor}`}>
                <Icon size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-base font-bold text-gray-900 dark:text-white">{current.title}</h4>
                <p className="text-xs text-gray-500 dark:text-gray-400">{current.subtitle}</p>
              </div>
            </div>

            <ul className="space-y-2">
              {current.highlights.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 rounded-xl bg-white p-3 text-xs leading-relaxed text-gray-700 shadow-xs dark:bg-gray-900/60 dark:text-gray-200">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[10px] font-black text-blue-600 dark:bg-blue-900/40 dark:text-blue-300">
                    {idx + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="flex items-start gap-2 rounded-xl border border-amber-200/70 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-900/20 dark:text-amber-200">
              <Sparkles size={15} className="mt-0.5 shrink-0 text-amber-500" />
              <p><b>Порада:</b> {current.proTip}</p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 px-5 py-3.5 dark:border-gray-800">
          <button
            type="button"
            onClick={handleGoNext}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-gray-100 px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
          >
            Наступний розділ <ArrowRight size={14} />
          </button>

          <div className="flex items-center gap-2">
            {current.id === 'command' && (
              <span className="hidden items-center gap-1 text-[11px] text-gray-400 sm:inline-flex">
                <MessageSquarePlus size={13} /> Шукайте в меню «+»
              </span>
            )}
            {current.route ? (
              <button
                type="button"
                onClick={handleOpenRoute}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
              >
                Перейти до розділу <ArrowRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
              >
                Зрозуміло
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
