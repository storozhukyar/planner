import { BriefcaseBusiness, User } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import type { WorkspaceMode } from '../utils/fop';

interface WorkspaceModeSwitchProps {
  fullWidth?: boolean;
  compact?: boolean;
  className?: string;
}

export function WorkspaceModeSwitch({
  fullWidth = false,
  compact = false,
  className = '',
}: WorkspaceModeSwitchProps) {
  const { workspaceMode, setWorkspaceMode, userProfile } = useAppContext();
  const { t } = useLanguage();

  const fopGroup = userProfile.fopConfig?.group ?? 3;
  const fopEnabled = Boolean(userProfile.fopConfig?.enabled);

  const options: Array<{
    key: WorkspaceMode;
    label: string;
    icon: typeof User;
  }> = [
    { key: 'personal', label: t('mode.personal'), icon: User },
    {
      key: 'fop',
      label: fopEnabled && !compact ? `${t('mode.fop')} · ${t('fop.groupBadge', { group: fopGroup })}` : t('mode.fop'),
      icon: BriefcaseBusiness,
    },
  ];

  return (
    <div
      role="group"
      aria-label={t('mode.switcherAria')}
      className={`inline-flex items-center gap-1 rounded-2xl border border-gray-200/70 bg-gray-100 p-1 dark:border-gray-700/60 dark:bg-gray-800/90 ${
        fullWidth ? 'w-full' : 'w-fit'
      } ${className}`}
    >
      {options.map(opt => {
        const Icon = opt.icon;
        const active = workspaceMode === opt.key;
        const activeClass =
          opt.key === 'fop'
            ? 'bg-emerald-600 text-white shadow-xs dark:bg-emerald-600 dark:text-white'
            : 'bg-white text-gray-900 shadow-xs dark:bg-gray-700 dark:text-white';
        const idleClass =
          'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200';

        return (
          <button
            key={opt.key}
            type="button"
            aria-pressed={active}
            onClick={() => setWorkspaceMode(opt.key)}
            className={`flex ${fullWidth ? 'flex-1' : ''} ${
              compact ? 'min-h-[36px] px-2.5 text-xs' : 'min-h-[40px] px-3 text-xs'
            } shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-bold transition-all ${
              active ? activeClass : idleClass
            }`}
          >
            <Icon size={compact ? 14 : 15} className="shrink-0" />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
