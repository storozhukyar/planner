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

interface GuideModuleMeta {
  id: GuideSectionId;
  modIdx: number;
  icon: typeof LayoutDashboard;
  badgeColor: string;
  route?: string;
}

const GUIDE_META: GuideModuleMeta[] = [
  { id: 'dashboard', modIdx: 0, icon: LayoutDashboard, badgeColor: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300', route: '/' },
  { id: 'planner', modIdx: 1, icon: CalendarDays, badgeColor: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300', route: '/planner' },
  { id: 'strategy', modIdx: 2, icon: Crosshair, badgeColor: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300', route: '/strategy' },
  { id: 'finance', modIdx: 3, icon: Wallet, badgeColor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300', route: '/finance' },
  { id: 'analytics', modIdx: 4, icon: LineChart, badgeColor: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300', route: '/analytics' },
  { id: 'command', modIdx: 5, icon: Plus, badgeColor: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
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

  const activeIndex = GUIDE_META.findIndex(m => m.id === activeId);
  const currentMeta = GUIDE_META[activeIndex >= 0 ? activeIndex : 0];
  const Icon = currentMeta.icon;

  const getModuleContent = (meta: GuideModuleMeta) => ({
    title: t(`guide.mod${meta.modIdx}.title`),
    subtitle: t(`guide.mod${meta.modIdx}.subtitle`),
    highlights: [
      t(`guide.mod${meta.modIdx}.p1`),
      t(`guide.mod${meta.modIdx}.p2`),
      t(`guide.mod${meta.modIdx}.p3`),
    ],
    proTip: t(`guide.mod${meta.modIdx}.tip`),
  });

  const current = getModuleContent(currentMeta);

  const selectModule = (id: GuideSectionId) => {
    setActiveId(id);
    setReviewedIds(prev => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleGoNext = () => {
    const nextIdx = (activeIndex + 1) % GUIDE_META.length;
    selectModule(GUIDE_META[nextIdx].id);
  };

  const handleOpenRoute = () => {
    if (!currentMeta.route) {
      onClose();
      return;
    }
    navigate(currentMeta.route);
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
                {t('guide.reviewedCount', { done: reviewedIds.length, total: GUIDE_META.length })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('guide.closeAria')}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-gray-500 transition-colors hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {GUIDE_META.map(meta => {
              const ModIcon = meta.icon;
              const isSelected = meta.id === currentMeta.id;
              const isReviewed = reviewedIds.includes(meta.id);
              const title = t(`guide.mod${meta.modIdx}.title`);
              return (
                <button
                  key={meta.id}
                  type="button"
                  onClick={() => selectModule(meta.id)}
                  className={`flex min-h-[44px] items-center gap-2 rounded-2xl border p-2.5 text-left transition-all ${
                    isSelected
                      ? 'border-blue-500 bg-blue-50/90 shadow-sm dark:border-blue-500 dark:bg-blue-900/25'
                      : 'border-gray-100 bg-gray-50/70 hover:bg-gray-100 dark:border-gray-800 dark:bg-gray-800/40 dark:hover:bg-gray-800'
                  }`}
                >
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${meta.badgeColor}`}>
                    <ModIcon size={16} />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs font-bold text-gray-800 dark:text-gray-100">
                    {title.split(/[ ,、：]/)[0]}
                  </span>
                  {isReviewed && (
                    <CheckCircle2 size={14} className="shrink-0 text-emerald-500" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="rounded-[22px] border border-gray-100 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/40 space-y-3">
            <div className="flex items-start gap-3">
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${currentMeta.badgeColor}`}>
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
              <p><b>{t('guide.tipLabel')}</b> {current.proTip}</p>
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
            {t('guide.nextModule')} <ArrowRight size={14} />
          </button>

          <div className="flex items-center gap-2">
            {currentMeta.id === 'command' && (
              <span className="hidden items-center gap-1 text-[11px] text-gray-400 sm:inline-flex">
                <MessageSquarePlus size={13} /> {t('guide.findInPlus')}
              </span>
            )}
            {currentMeta.route ? (
              <button
                type="button"
                onClick={handleOpenRoute}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
              >
                {t('guide.goToSection')} <ArrowRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
              >
                {t('help.gotIt')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
