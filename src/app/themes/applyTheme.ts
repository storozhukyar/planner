import {
  getEffectiveThemeTokens,
  getThemePreset,
  resolveDesignTheme,
  type DesignTheme,
  type PaletteModeTokens,
  type ThemeColorOverrides,
} from './colorPalettes';

export const DESIGN_THEME_STORAGE_KEY = 'psos_design';
export const DARK_MODE_STORAGE_KEY = 'psos_dark';
export const THEME_OVERRIDES_STORAGE_KEY = 'psos_theme_overrides';

export function applyThemeToDocument(
  themeId: string | null | undefined,
  isDarkMode: boolean,
  overrides?: ThemeColorOverrides
): DesignTheme {
  const resolved = resolveDesignTheme(themeId);
  const preset = getThemePreset(resolved);
  const tokens: PaletteModeTokens = getEffectiveThemeTokens(resolved, isDarkMode, overrides);
  const root = document.documentElement;

  root.classList.toggle('dark', isDarkMode);
  root.setAttribute('data-design', resolved);

  root.style.setProperty('--background', tokens.background);
  root.style.setProperty('--foreground', tokens.foreground);
  root.style.setProperty('--card', tokens.card);
  root.style.setProperty('--card-foreground', tokens.cardForeground);
  root.style.setProperty('--popover', tokens.card);
  root.style.setProperty('--popover-foreground', tokens.cardForeground);
  root.style.setProperty('--secondary', tokens.muted);
  root.style.setProperty('--secondary-foreground', tokens.foreground);
  root.style.setProperty('--muted', tokens.muted);
  root.style.setProperty('--muted-foreground', tokens.mutedForeground);
  root.style.setProperty('--border', tokens.border);
  root.style.setProperty('--input-background', tokens.muted);
  root.style.setProperty('--primary', tokens.primary);
  root.style.setProperty('--primary-hover', tokens.primaryHover);
  root.style.setProperty('--primary-foreground', tokens.primaryForeground);
  root.style.setProperty('--primary-ink', tokens.primaryInk);
  root.style.setProperty('--ring', tokens.primary);
  root.style.setProperty('--accent', tokens.accent);
  root.style.setProperty('--accent-foreground', tokens.accentForeground);
  root.style.setProperty('--sidebar', tokens.sidebar);
  root.style.setProperty('--sidebar-foreground', tokens.sidebarForeground);
  root.style.setProperty('--sidebar-muted-foreground', tokens.sidebarMutedForeground);
  root.style.setProperty('--sidebar-primary', tokens.primary);
  root.style.setProperty('--sidebar-primary-foreground', tokens.primaryForeground);
  root.style.setProperty('--sidebar-accent', tokens.sidebarAccent);
  root.style.setProperty('--sidebar-accent-foreground', tokens.sidebarAccentForeground);
  root.style.setProperty('--sidebar-border', tokens.sidebarBorder);
  root.style.setProperty('--sidebar-ring', tokens.primary);
  root.style.setProperty('--chart-1', tokens.chartPrimary);
  root.style.setProperty('--chart-2', tokens.chartSecondary);
  root.style.setProperty('--chart-3', tokens.chartTertiary);
  root.style.setProperty(
    '--chart-4',
    preset.swatches[4]?.hex || preset.swatches[1]?.hex || tokens.chartSecondary
  );
  root.style.setProperty(
    '--chart-5',
    preset.swatches[5]?.hex || preset.swatches[2]?.hex || tokens.chartTertiary
  );
  root.style.setProperty('--chart-grid', tokens.chartGrid);
  root.style.setProperty('--shell-from', tokens.shellFrom);
  root.style.setProperty('--shell-via', tokens.shellVia);
  root.style.setProperty('--shell-to', tokens.shellTo);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', isDarkMode ? tokens.background : tokens.primary);
  }

  return resolved;
}

export function applyInitialStoredTheme(): void {
  try {
    const isDark = localStorage.getItem(DARK_MODE_STORAGE_KEY) === 'true';
    const storedDesign = localStorage.getItem(DESIGN_THEME_STORAGE_KEY);
    let overrides: ThemeColorOverrides | undefined;
    const rawOverrides = localStorage.getItem(THEME_OVERRIDES_STORAGE_KEY);
    if (rawOverrides) {
      overrides = JSON.parse(rawOverrides) as ThemeColorOverrides;
    }
    applyThemeToDocument(storedDesign, isDark, overrides);
  } catch {
    // Ignore storage access errors in restricted frames
  }
}
