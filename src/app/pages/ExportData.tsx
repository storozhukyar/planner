import { useNavigate } from 'react-router';
import { ChevronLeft, Lock } from 'lucide-react';
import { Watermark } from '../components/Watermark';

export function ExportData() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-[#121212]">
      <div className="sticky top-0 z-20 border-b border-gray-200/50 bg-white/95 px-4 py-4 backdrop-blur-xl dark:border-gray-800 dark:bg-[#121212]/95">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <button onClick={() => navigate(-1)} className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 dark:bg-gray-800">
            <ChevronLeft size={20} className="text-gray-700 dark:text-gray-300" />
          </button>
          <h1 className="text-lg font-bold text-gray-900 dark:text-white">Експорт даних</h1>
        </div>
      </div>

      <div className="mx-auto max-w-2xl p-6">
        <div className="rounded-[28px] border border-gray-100 bg-white p-8 text-center shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-300">
            <Lock size={28} />
          </div>
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">Експорт файлів тимчасово недоступний</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-gray-500 dark:text-gray-400">
            Вивантаження файлів у форматах JSON, CSV та TXT наразі вимкнено. Ваші дані безпечно зберігаються в системі.
          </p>
          <button
            onClick={() => navigate('/settings')}
            className="mt-6 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white hover:bg-blue-700"
          >
            Повернутися до налаштувань
          </button>
        </div>

        <Watermark />
      </div>
    </div>
  );
}
