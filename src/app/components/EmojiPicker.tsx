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
      <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-500">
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
                ? "bg-blue-100 ring-2 ring-blue-500 dark:bg-blue-900/30"
                : "bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700"
            }`}
          >
            {emoji}
          </button>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <div className="flex h-11 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-2xl dark:bg-blue-900/20">
          {value || "🙂"}
        </div>
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={8}
          inputMode="text"
          placeholder={t('emoji.customPh')}
          className="min-w-0 flex-1 rounded-xl bg-gray-50 p-3 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 dark:bg-gray-800"
        />
      </div>
    </div>
  );
}
