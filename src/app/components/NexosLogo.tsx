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
        <rect width="120" height="120" rx="26" fill="#0f172a" />
        {/* Teal ring — top left */}
        <circle cx="44" cy="42" r="23" fill="none" stroke="#0d9488" strokeWidth="7" opacity="0.95" />
        {/* Blue ring — top right */}
        <circle cx="76" cy="42" r="23" fill="none" stroke="#2563eb" strokeWidth="7" opacity="0.95" />
        {/* Gold ring — bottom center */}
        <circle cx="60" cy="72" r="23" fill="none" stroke="#f59e0b" strokeWidth="7" opacity="0.95" />
        {/* Center dot */}
        <circle cx="60" cy="52" r="5" fill="white" opacity="0.95" />
      </svg>
      {showText && (
        <span className={`font-black tracking-widest text-gray-900 dark:text-white ${textSize}`}>
          NEXOS
        </span>
      )}
    </div>
  );
}
