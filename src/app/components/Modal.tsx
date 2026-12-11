import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { useLanguage } from "../i18n/LanguageContext";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_CLASSES: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md md:max-w-lg',
  lg: 'sm:max-w-xl md:max-w-2xl',
  xl: 'sm:max-w-2xl lg:max-w-3xl',
};

export function Modal({ isOpen, onClose, title, children, size = 'md' }: ModalProps) {
  const { t } = useLanguage();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsVisible(true);
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        document.body.style.overflow = '';
      };
    }
    const timer = setTimeout(() => setIsVisible(false), 300);
    document.body.style.overflow = '';
    return () => clearTimeout(timer);
  }, [isOpen, onClose]);

  if (!isVisible && !isOpen) return null;

  return (
    <div className={`fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0'}`}>
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Content */}
      <div
        className={`
          relative w-full ${SIZE_CLASSES[size]} bg-white dark:bg-[#18181b] rounded-t-[28px] sm:rounded-[28px] p-4 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-2xl
          transform transition-transform duration-300 ease-out max-h-[90dvh] overflow-y-auto overscroll-contain
          ${isOpen ? 'translate-y-0 scale-100' : 'translate-y-full sm:translate-y-10 sm:scale-95'}
        `}
      >
        <div className="flex justify-between items-center gap-3 mb-4 sm:mb-5 sticky top-0 bg-white dark:bg-[#18181b] z-10 pb-2 -mx-1 px-1">
          <h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white tracking-tight truncate">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('modal.closeAria')}
            className="w-10 h-10 sm:w-9 sm:h-9 shrink-0 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="text-gray-600 dark:text-gray-300">
          {children}
        </div>
      </div>
    </div>
  );
}
