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
        <defs>
          <linearGradient id="nexosInfinityGrad" x1="12" y1="30" x2="108" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" style={{ stopColor: 'var(--chart-4, #60A5FA)' }} />
            <stop offset="50%" style={{ stopColor: 'var(--primary, #1D6CF2)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--chart-2, #10B981)' }} />
          </linearGradient>
        </defs>
        <path
          d="M36 42C22.7 42 12 50.1 12 60C12 69.9 22.7 78 36 78C52 78 68 42 84 42C97.3 42 108 50.1 108 60C108 69.9 97.3 78 84 78C68 78 52 42 36 42Z"
          stroke="url(#nexosInfinityGrad)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <span className={`font-black tracking-widest text-foreground ${textSize}`}>
          NEXOS
        </span>
      )}
    </div>
  );
}
