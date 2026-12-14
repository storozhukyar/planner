import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Moon, Palette, RotateCcw, Sun } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import {
  COLOR_PALETTE_PRESETS,
  LEGACY_DESIGN_PRESETS,
  getEffectiveThemeTokens,
  getThemePreset,
  resolveDesignTheme,
} from '../themes/colorPalettes';

interface ThemeCustomizerPopoverProps {
  compact?: boolean;
}

export function ThemeCustomizerPopover({ compact = false }: ThemeCustomizerPopoverProps) {
  const { uiPreferences, updateUIPreferences, isDarkMode, toggleDarkMode } = useAppContext();
  const { language } = useLanguage();
  const isUk = language === 'uk';

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeThemeId = resolveDesignTheme(uiPreferences.designTheme);
  const activePreset = useMemo(() => getThemePreset(activeThemeId), [activeThemeId]);
  const effectiveTokens = useMemo(
    () =>
      getEffectiveThemeTokens(activeThemeId, isDarkMode, {
        primaryHex: uiPreferences.customPrimaryHex,
        chartAccentHex: uiPreferences.customChartHex,
      }),
    [activeThemeId, isDarkMode, uiPreferences.customPrimaryHex, uiPreferences.customChartHex]
  );

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const hasCustomOverrides = Boolean(
    uiPreferences.customPrimaryHex || uiPreferences.customChartHex
  );

  const handleSelectTheme = (themeId: typeof activePreset.id) => {
    updateUIPreferences({
      designTheme: themeId,
      customPrimaryHex: undefined,
      customChartHex: undefined,
    });
  };

  const resetCustomAccents = () => {
    updateUIPreferences({
      customPrimaryHex: undefined,
      customChartHex: undefined,
    });
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen(prev => !prev)}
        aria-expanded={open}
        aria-label={isUk ? 'Налаштування палітри та кольорів' : 'Customize palette & colors'}
        className={`inline-flex items-center gap-2 rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted/70 whitespace-nowrap shrink-0 ${
          compact ? 'h-8 px-2' : 'h-8 px-2.5 text-xs font-medium'
        }`}
      >
        <span className="flex items-center -space-x-1 shrink-0" aria-hidden="true">
          {[effectiveTokens.primary, effectiveTokens.chartSecondary, effectiveTokens.chartTertiary].map(
            (hex, idx) => (
              <span
                key={`dot-${idx}`}
                className="h-2.5 w-2.5 rounded-full border border-card"
                style={{ backgroundColor: hex }}
              />
            )
          )}
        </span>
        {!compact && (
          <>
            <span className="max-w-[140px] truncate">
              {isUk ? activePreset.nameUk : activePreset.nameEn}
            </span>
            <Palette size={13} className="text-muted-foreground shrink-0" />
          </>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={isUk ? 'Палітра та акценти' : 'Palette & accents'}
          className="fixed inset-x-3 top-[58px] z-50 rounded-xl border border-border bg-card p-4 shadow-lg space-y-4 max-h-[80dvh] overflow-y-auto sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[360px]"
        >
          {/* Header + Mode Switcher */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-foreground">
                {isUk ? 'Кольорова тема студії' : 'Studio Color Theme'}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {isUk ? 'Оберіть палітру та акценти' : 'Choose palette and accents'}
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-border bg-muted/60 p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (isDarkMode) toggleDarkMode();
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  !isDarkMode
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Sun size={12} />
                <span>{isUk ? 'Світла' : 'Light'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isDarkMode) toggleDarkMode();
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  isDarkMode
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Moon size={12} />
                <span>{isUk ? 'Темна' : 'Dark'}</span>
              </button>
            </div>
          </div>

          {/* Curated 10 Palettes */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-muted-foreground">
              {isUk ? 'Палітри (10 поєднань)' : 'Palettes (10 presets)'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {COLOR_PALETTE_PRESETS.map(preset => {
                const isSelected = activeThemeId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectTheme(preset.id)}
                    className={`rounded-xl border p-2 text-left transition-colors space-y-1.5 ${
                      isSelected
                        ? 'border-primary bg-accent/50 ring-1 ring-primary/30'
                        : 'border-border bg-card hover:bg-muted/40'
                    }`}
                  >
                    <div className="flex h-2.5 w-full overflow-hidden rounded-sm border border-black/10 dark:border-white/10">
                      {preset.swatches.map((sw, idx) => (
                        <span
                          key={`${preset.id}-pop-sw-${idx}`}
                          className="flex-1 h-full"
                          style={{ backgroundColor: sw.hex }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-[11px] font-medium text-foreground">
                        {isUk ? preset.nameUk : preset.nameEn}
                      </span>
                      {isSelected && <Check size={12} className="text-primary-ink shrink-0" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Base Classic Themes */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-muted-foreground">
              {isUk ? 'Базові стилі' : 'Base styles'}
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {LEGACY_DESIGN_PRESETS.map(preset => {
                const isSelected = activeThemeId === preset.id;
                const modeTokens = isDarkMode ? preset.dark : preset.light;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectTheme(preset.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                      isSelected
                        ? 'border-primary bg-accent text-accent-foreground'
                        : 'border-border text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0 border border-black/10"
                      style={{ backgroundColor: modeTokens.primary }}
                    />
                    <span className="truncate">
                      {isUk ? preset.nameUk : preset.nameEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Swatch Accent Customizer */}
          <div className="space-y-2.5 border-t border-border pt-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-foreground">
                {isUk ? 'Налаштувати акценти з палітри' : 'Tune palette accents'}
              </p>
              {hasCustomOverrides && (
                <button
                  type="button"
                  onClick={resetCustomAccents}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-primary-ink hover:underline whitespace-nowrap"
                >
                  <RotateCcw size={11} />
                  <span>{isUk ? 'Скинути' : 'Reset'}</span>
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{isUk ? 'Основний колір інтерфейсу' : 'Primary UI color'}</span>
                <span className="font-mono tabular-nums">{effectiveTokens.primary}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {activePreset.swatches.map((sw, idx) => {
                  const selected =
                    uiPreferences.customPrimaryHex?.toUpperCase() === sw.hex.toUpperCase();
                  return (
                    <button
                      key={`pop-pri-${sw.hex}-${idx}`}
                      type="button"
                      onClick={() => updateUIPreferences({ customPrimaryHex: sw.hex })}
                      title={sw.label ? `${sw.label} (${sw.hex})` : sw.hex}
                      className={`flex h-7 w-7 items-center justify-center rounded-lg border transition-transform hover:scale-105 ${
                        selected
                          ? 'ring-2 ring-primary ring-offset-1 ring-offset-card border-foreground'
                          : 'border-black/15 dark:border-white/15'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    >
                      {selected && (
                        <Check
                          size={12}
                          className="text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{isUk ? 'Акцент графіків і діаграм' : 'Chart accent color'}</span>
                <span className="font-mono tabular-nums">{effectiveTokens.chartSecondary}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {activePreset.swatches.map((sw, idx) => {
                  const selected =
                    uiPreferences.customChartHex?.toUpperCase() === sw.hex.toUpperCase();
                  return (
                    <button
                      key={`pop-cht-${sw.hex}-${idx}`}
                      type="button"
                      onClick={() => updateUIPreferences({ customChartHex: sw.hex })}
                      title={sw.label ? `${sw.label} (${sw.hex})` : sw.hex}
                      className={`flex h-7 w-7 items-center justify-center rounded-lg border transition-transform hover:scale-105 ${
                        selected
                          ? 'ring-2 ring-primary ring-offset-1 ring-offset-card border-foreground'
                          : 'border-black/15 dark:border-white/15'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    >
                      {selected && (
                        <Check
                          size={12}
                          className="text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
