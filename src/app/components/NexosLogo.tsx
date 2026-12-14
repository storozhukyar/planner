interface NexosLogoProps {
  size?: number;
  showText?: boolean;
  textSize?: string;
}

export function NexosLogo({ size = 40, showText = false, textSize = 'text-xl' }: NexosLogoProps) {
  const s = size;
  return (
    <div className="flex items-center gap-2.5">
      <svg width={s} height={s} viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ flexShrink: 0 }}>
        <rect width="120" height="120" rx="26" style={{ fill: 'var(--shell-from, #0f172a)' }} />
        {/* Primary ring — top left */}
        <circle cx="44" cy="42" r="23" fill="none" strokeWidth="7" opacity="0.95" style={{ stroke: 'var(--chart-2, #0d9488)' }} />
        {/* Secondary ring — top right */}
        <circle cx="76" cy="42" r="23" fill="none" strokeWidth="7" opacity="0.95" style={{ stroke: 'var(--chart-1, #2563eb)' }} />
        {/* Tertiary ring — bottom center */}
        <circle cx="60" cy="72" r="23" fill="none" strokeWidth="7" opacity="0.95" style={{ stroke: 'var(--chart-3, #f59e0b)' }} />
        {/* Center dot */}
        <circle cx="60" cy="52" r="5" fill="white" opacity="0.95" />
      </svg>
      {showText && (
        <span className={`font-black tracking-widest text-foreground ${textSize}`}>
          NEXOS
        </span>
      )}
    </div>
  );
}
