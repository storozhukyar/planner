import { useLanguage } from '../i18n/LanguageContext';

const DEFAULT_EMOJIS = [
  "⭐", "🎯", "💡", "🔥", "💪", "🧘", "🏃", "📚",
  "💧", "🍎", "🌱", "✍️", "💰", "🐷", "🏠", "✈️",
  "🎁", "🎓", "🚗", "🍔", "🎮", "🐾", "💊", "📦",
];

interface EmojiPickerProps {
  value: string;
  onChange: (emoji: string) => void;
  emojis?: string[];
  label?: string;
}

export function EmojiPicker({
  value,
  onChange,
  emojis = DEFAULT_EMOJIS,
  label,
}: EmojiPickerProps) {
  const { t } = useLanguage();
  return (
    <div>
      <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-muted-foreground">
        {label ?? t('emoji.label')}
      </label>
      <div className="grid grid-cols-8 gap-1.5">
        {emojis.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onChange(emoji)}
            aria-label={t('emoji.pickAria', { emoji })}
            aria-pressed={value === emoji}
            className={`flex aspect-square items-center justify-center rounded-xl text-xl transition-all ${
              value === emoji
                ? "bg-accent ring-2 ring-primary"
                : "bg-muted/60 hover:bg-muted"
            }`}
          >
            {emoji}
          </button>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <div className="flex h-11 w-12 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-accent text-2xl">
          {value || "🙂"}
        </div>
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={8}
          inputMode="text"
          placeholder={t('emoji.customPh')}
          className="min-w-0 flex-1 rounded-xl border border-border bg-card p-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring/20"
        />
      </div>
    </div>
  );
}
