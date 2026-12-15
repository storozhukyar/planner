import { useId, useMemo, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { getEffectiveThemeTokens } from '../themes/colorPalettes';

interface PageHeroProps {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  iconClassName?: string;
  badge?: ReactNode;
  backButton?: {
    label: string;
    onClick: () => void;
  };
  actions?: ReactNode;
  children?: ReactNode;
  showIllustration?: boolean;
  className?: string;
}

export function PageHero({
  title,
  subtitle,
  icon,
  iconClassName = 'bg-accent text-primary-ink',
  badge,
  backButton,
  actions,
  children,
  showIllustration = false,
  className = '',
}: PageHeroProps) {
  const { uiPreferences, isDarkMode } = useAppContext();
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const themeTokens = useMemo(
    () =>
      getEffectiveThemeTokens(uiPreferences.designTheme, isDarkMode, {
        primaryHex: uiPreferences.customPrimaryHex,
        chartAccentHex: uiPreferences.customChartHex,
      }),
    [
      uiPreferences.designTheme,
      uiPreferences.customPrimaryHex,
      uiPreferences.customChartHex,
      isDarkMode,
    ]
  );

  const skyGradId = `heroSkyGrad-${uid}`;
  const sunGlowId = `heroSunGlow-${uid}`;
  const peakFarId = `heroPeakFar-${uid}`;
  const peakMidId = `heroPeakMid-${uid}`;
  const peakNearId = `heroPeakNear-${uid}`;

  return (
    <section
      className={`relative overflow-hidden rounded-2xl border border-border bg-card shadow-xs ${className}`}
    >
      {showIllustration && (
        <>
          {/* Atmospheric Alpine Sunrise SVG Layer — adapts to all themes & dark/light */}
          <div
            className="pointer-events-none select-none absolute inset-y-0 right-0 w-full sm:w-[72%] lg:w-[64%]"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 800 240"
              preserveAspectRatio="xMidYMid slice"
              className="h-full w-full"
            >
              <defs>
                <linearGradient id={skyGradId} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={themeTokens.card} stopOpacity="0" />
                  <stop
                    offset="45%"
                    stopColor={themeTokens.chartSecondary}
                    stopOpacity={isDarkMode ? 0.24 : 0.22}
                  />
                  <stop
                    offset="100%"
                    stopColor={themeTokens.primary}
                    stopOpacity={isDarkMode ? 0.36 : 0.3}
                  />
                </linearGradient>
                <radialGradient id={sunGlowId} cx="72%" cy="44%" r="36%">
                  <stop
                    offset="0%"
                    stopColor={themeTokens.chartTertiary}
                    stopOpacity={isDarkMode ? 0.45 : 0.65}
                  />
                  <stop
                    offset="55%"
                    stopColor={themeTokens.chartSecondary}
                    stopOpacity={isDarkMode ? 0.16 : 0.24}
                  />
                  <stop offset="100%" stopColor={themeTokens.card} stopOpacity="0" />
                </radialGradient>
                <linearGradient id={peakFarId} x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={themeTokens.chartSecondary}
                    stopOpacity={isDarkMode ? 0.32 : 0.36}
                  />
                  <stop
                    offset="100%"
                    stopColor={themeTokens.shellVia}
                    stopOpacity={isDarkMode ? 0.42 : 0.18}
                  />
                </linearGradient>
                <linearGradient id={peakMidId} x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={themeTokens.primary}
                    stopOpacity={isDarkMode ? 0.42 : 0.48}
                  />
                  <stop
                    offset="100%"
                    stopColor={themeTokens.shellFrom}
                    stopOpacity={isDarkMode ? 0.62 : 0.28}
                  />
                </linearGradient>
                <linearGradient id={peakNearId} x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={themeTokens.shellFrom}
                    stopOpacity={isDarkMode ? 0.72 : 0.68}
                  />
                  <stop
                    offset="100%"
                    stopColor={themeTokens.shellTo}
                    stopOpacity={isDarkMode ? 0.85 : 0.52}
                  />
                </linearGradient>
              </defs>

              <rect width="800" height="240" fill={`url(#${skyGradId})`} />
              <rect width="800" height="240" fill={`url(#${sunGlowId})`} />

              <path
                d="M120,240 L250,152 L345,186 L470,104 L575,158 L695,72 L800,128 L800,240 Z"
                fill={`url(#${peakFarId})`}
              />
              <path
                d="M210,240 L330,148 L415,192 L540,98 L645,164 L748,86 L800,122 L800,240 Z"
                fill={`url(#${peakMidId})`}
              />
              <path
                d="M320,240 L438,162 L512,196 L628,128 L722,182 L800,142 L800,240 Z"
                fill={`url(#${peakNearId})`}
              />
              <path
                d="M628,128 L665,158 L644,164 L628,148 L602,166 Z"
                fill={themeTokens.card}
                fillOpacity={isDarkMode ? 0.2 : 0.48}
              />
              <path
                d="M438,162 L462,182 L446,186 L435,174 L415,190 Z"
                fill={themeTokens.card}
                fillOpacity={isDarkMode ? 0.16 : 0.38}
              />
            </svg>
          </div>

          {/* Left-to-right readability mask so typography stays crisp in every palette */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `linear-gradient(90deg, ${themeTokens.card} 0%, ${themeTokens.card} 42%, transparent 88%)`,
            }}
            aria-hidden="true"
          />
        </>
      )}

      <div className={`relative z-10 flex flex-col gap-4 p-5 sm:p-6 ${showIllustration ? 'lg:p-7 max-w-3xl' : ''}`}>
        {backButton && (
          <div>
            <button
              type="button"
              onClick={backButton.onClick}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors whitespace-nowrap"
            >
              <ArrowLeft size={14} />
              <span>{backButton.label}</span>
            </button>
          </div>
        )}

        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            {icon && (
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconClassName}`}>
                {icon}
              </div>
            )}
            <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-foreground leading-tight text-balance">
              {title}
            </h1>
            {badge}
          </div>
          {subtitle && (
            <p className="mt-1.5 text-sm text-muted-foreground max-w-xl">
              {subtitle}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
        )}

        {children}
      </div>
    </section>
  );
}
