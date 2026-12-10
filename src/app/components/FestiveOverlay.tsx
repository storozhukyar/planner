import { useMemo } from 'react';
import { useAppContext } from '../context/AppContext';

interface SnowflakeSpec {
  id: number;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  opacity: number;
  glyph: string;
}

const GLYPHS = ['❄', '✦', '•', '❅', '✧'];

export function FestiveOverlay() {
  const { uiPreferences } = useAppContext();
  const active = Boolean(uiPreferences.festiveMode || uiPreferences.designTheme === 'festive');

  const flakes = useMemo<SnowflakeSpec[]>(() => {
    return Array.from({ length: 18 }, (_, i) => ({
      id: i,
      leftPct: ((i * 19 + 7) % 94) + 3,
      sizePx: i % 3 === 0 ? 14 : i % 2 === 0 ? 11 : 8,
      durationSec: 9 + (i % 7) * 2.1,
      delaySec: -((i * 1.7) % 11),
      opacity: i % 3 === 0 ? 0.52 : 0.34,
      glyph: GLYPHS[i % GLYPHS.length],
    }));
  }, []);

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
    >
      {/* Subtle winter frost shimmer along the top edge */}
      <div className="h-[3px] w-full bg-gradient-to-r from-sky-400/50 via-emerald-400/45 to-amber-300/55" />

      {/* Falling winter snowflakes */}
      {flakes.map(flake => (
        <span
          key={flake.id}
          className="nexos-snowflake absolute -top-6 text-sky-400/80 dark:text-sky-200/75"
          style={{
            left: `${flake.leftPct}%`,
            fontSize: `${flake.sizePx}px`,
            opacity: flake.opacity,
            animationDuration: `${flake.durationSec}s`,
            animationDelay: `${flake.delaySec}s`,
          }}
        >
          {flake.glyph}
        </span>
      ))}
    </div>
  );
}
