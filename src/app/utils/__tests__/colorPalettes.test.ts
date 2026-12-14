import { describe, expect, it } from 'vitest';
import {
  ALL_THEME_PRESETS,
  COLOR_PALETTE_PRESETS,
  LEGACY_DESIGN_PRESETS,
  getEffectiveThemeTokens,
  getThemeModeTokens,
  getThemePreset,
  resolveDesignTheme,
} from '../../themes/colorPalettes';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function luminance([r, g, b]: [number, number, number]): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(a: string, b: string): number {
  const l1 = luminance(hexToRgb(a));
  const l2 = luminance(hexToRgb(b));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('colorPalettes', () => {
  it('registers all 11 curated palettes and 3 legacy themes without numeric color codes', () => {
    expect(COLOR_PALETTE_PRESETS).toHaveLength(11);
    expect(LEGACY_DESIGN_PRESETS).toHaveLength(3);
    expect(ALL_THEME_PRESETS).toHaveLength(14);
    for (const preset of ALL_THEME_PRESETS) {
      for (const sw of preset.swatches) {
        if (sw.label) {
          expect(/^\d+$/.test(sw.label.trim())).toBe(false);
        }
      }
    }
  });

  it('resolves valid and unknown theme identifiers safely', () => {
    expect(resolveDesignTheme('alpine_horizon')).toBe('alpine_horizon');
    expect(resolveDesignTheme('studio_terracotta')).toBe('studio_terracotta');
    expect(resolveDesignTheme('teal_botanical')).toBe('teal_botanical');
    expect(resolveDesignTheme('caesar_burgundy')).toBe('caesar_burgundy');
    expect(resolveDesignTheme('unknown_theme')).toBe('alpine_horizon');
    expect(resolveDesignTheme(undefined)).toBe('alpine_horizon');
  });

  it('ensures WCAG AA text, sidebar & primary contrast in both light and dark modes', () => {
    for (const preset of ALL_THEME_PRESETS) {
      for (const isDark of [false, true]) {
        const tokens = getThemeModeTokens(preset.id, isDark);
        expect(contrastRatio(tokens.foreground, tokens.background)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(tokens.cardForeground, tokens.card)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(tokens.mutedForeground, tokens.card)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(tokens.sidebarForeground, tokens.sidebar)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(tokens.sidebarMutedForeground, tokens.sidebar)).toBeGreaterThanOrEqual(4.0);
        expect(contrastRatio(tokens.primaryForeground, tokens.primary)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(tokens.primaryInk, tokens.card)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(tokens.accentForeground, tokens.accent)).toBeGreaterThanOrEqual(4.5);
      }
      expect(getThemePreset(preset.id).id).toBe(preset.id);
    }
  });

  it('maintains WCAG AA contrast when customizing primary accent from palette swatches', () => {
    for (const preset of COLOR_PALETTE_PRESETS) {
      for (const swatch of preset.swatches) {
        for (const isDark of [false, true]) {
          const customized = getEffectiveThemeTokens(preset.id, isDark, {
            primaryHex: swatch.hex,
          });
          expect(contrastRatio(customized.primaryForeground, customized.primary)).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(customized.primaryInk, customized.card)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});
