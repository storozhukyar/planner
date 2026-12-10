import { useState } from 'react';
import { useNavigate } from 'react-router';
import { AlertTriangle, ChevronLeft, FileDown, FileText, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Watermark } from '../components/Watermark';
import { useAppContext } from '../context/AppContext';
import { toDateStr } from '../utils/date';
import { generateSystemAnalyticsAudit, type AIAnalyticsAudit } from '../ai/nexosAi';
import { generateAnalyticsDocxBlob, triggerBlobDownload } from '../utils/docxExport';

export function ExportData() {
  const navigate = useNavigate();
  const {
    userProfile,
    tasks,
    habits,
    transactions,
    budgetCategories,
    savingsGoals,
    strategicGoals,
    calendarEvents,
    riskScore,
    dayNotes,
    pomodoroLogs,
    financeAccounts,
  } = useAppContext();

  const [loadingAiDocx, setLoadingAiDocx] = useState(false);
  const [loadingStatsDocx, setLoadingStatsDocx] = useState(false);
  const [error, setError] = useState('');
  const [lastAudit, setLastAudit] = useState<AIAnalyticsAudit | null>(null);

  const buildSnapshot = () => ({
    userProfile,
    tasks,
    habits,
    transactions,
    budgetCategories,
    savingsGoals,
    strategicGoals,
    calendarEvents,
    riskScore,
    dayNotes,
    pomodoroLogs,
    financeAccounts,
    todayStr: toDateStr(),
  });

  const handleExportWithAI = async () => {
    setLoadingAiDocx(true);
    setError('');
    try {
      const snapshot = buildSnapshot();
      const audit = await generateSystemAnalyticsAudit(snapshot);
      setLastAudit(audit);
      const blob = await generateAnalyticsDocxBlob(snapshot, audit);
      triggerBlobDownload(blob, `nexos-ai-analytics-${snapshot.todayStr}.docx`);
      toast.success('Аналітичний звіт .docx із ШІ-аудитом завантажено');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося сформувати звіт');
    } finally {
      setLoadingAiDocx(false);
    }
  };

  const handleExportStatsOnly = async () => {
    setLoadingStatsDocx(true);
    setError('');
    try {
      const snapshot = buildSnapshot();
      const blob = await generateAnalyticsDocxBlob(snapshot, lastAudit);
      triggerBlobDownload(blob, `nexos-stats-${snapshot.todayStr}.docx`);
      toast.success('Статистичний звіт .docx завантажено');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося сформувати файл .docx');
    } finally {
      setLoadingStatsDocx(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-20 dark:bg-[#121212]">
      <div className="sticky top-0 z-20 border-b border-gray-200/50 bg-white/95 px-4 py-4 backdrop-blur-xl dark:border-gray-800 dark:bg-[#121212]/95">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 dark:bg-gray-800"
          >
            <ChevronLeft size={20} className="text-gray-700 dark:text-gray-300" />
          </button>
          <h1 className="text-lg font-bold text-gray-900 dark:text-white">Експорт аналітики (.docx)</h1>
        </div>
      </div>

      <div className="mx-auto max-w-2xl space-y-5 p-6">
        <div className="rounded-[28px] border border-gray-100 bg-white p-6 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-900/25 dark:text-blue-400">
              <FileText size={24} />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Аналітичний звіт у Word (.docx)</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Повний звіт із таблицями, критичними точками, недоліками та порадами ШІ
              </p>
            </div>
          </div>

          <div className="mb-5 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
            <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
              <p className="font-black text-gray-900 dark:text-white">{tasks.length}</p>
              <p className="text-[11px] text-gray-400">Задач</p>
            </div>
            <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
              <p className="font-black text-gray-900 dark:text-white">{habits.length}</p>
              <p className="text-[11px] text-gray-400">Звичок</p>
            </div>
            <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
              <p className="font-black text-gray-900 dark:text-white">{transactions.length}</p>
              <p className="text-[11px] text-gray-400">Операцій</p>
            </div>
            <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
              <p className="font-black text-gray-900 dark:text-white">{strategicGoals.length}</p>
              <p className="text-[11px] text-gray-400">Місій / цілей</p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={loadingAiDocx || loadingStatsDocx}
              onClick={handleExportWithAI}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3.5 text-sm font-bold text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-50"
            >
              {loadingAiDocx ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              {loadingAiDocx ? 'ШІ формує аналітику та .docx...' : 'Згенерувати ШІ-аудит і завантажити .docx'}
            </button>

            <button
              type="button"
              disabled={loadingAiDocx || loadingStatsDocx}
              onClick={handleExportStatsOnly}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white py-3 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
            >
              {loadingStatsDocx ? <Loader2 size={15} className="animate-spin" /> : <FileDown size={15} />}
              Завантажити .docx зі статистикою (без ШІ)
            </button>
          </div>
        </div>

        {lastAudit && (
          <div className="space-y-3 rounded-[28px] border border-indigo-200 bg-white p-6 shadow-sm dark:border-indigo-900/40 dark:bg-gray-800">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">Останній ШІ-висновок</h3>
              <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-black text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                {lastAudit.healthScore}/100
              </span>
            </div>
            <p className="text-xs leading-relaxed text-gray-600 dark:text-gray-300">{lastAudit.executiveSummary}</p>
            {lastAudit.criticalPoints.length > 0 && (
              <div className="space-y-2 pt-1">
                {lastAudit.criticalPoints.map((cp, i) => (
                  <div key={i} className="flex items-start gap-2 rounded-xl bg-rose-50/70 p-2.5 text-xs dark:bg-rose-900/15">
                    <AlertTriangle size={14} className="mt-0.5 shrink-0 text-rose-500" />
                    <div>
                      <p className="font-bold text-gray-900 dark:text-white">{cp.title}</p>
                      <p className="text-gray-600 dark:text-gray-300">{cp.details}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <Watermark />
      </div>
    </div>
  );
}
