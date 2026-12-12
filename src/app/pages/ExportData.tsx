import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  AlertTriangle,
  ChevronLeft,
  Download,
  FileDown,
  FileJson,
  FileSpreadsheet,
  FileText,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { Watermark } from '../components/Watermark';
import { HelpTip } from '../components/HelpTip';
import { Modal } from '../components/Modal';
import { useAppContext } from '../context/AppContext';
import { toDateStr } from '../utils/date';
import { generateSystemAnalyticsAudit, type AIAnalyticsAudit } from '../ai/nexosAi';
import { useLanguage } from '../i18n/LanguageContext';

export function ExportData() {
  const navigate = useNavigate();
  const { t, language } = useLanguage();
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
    workspaceMode,
    exportFullBackup,
    importFullBackup,
  } = useAppContext();

  const [loadingAiDocx, setLoadingAiDocx] = useState(false);
  const [loadingStatsDocx, setLoadingStatsDocx] = useState(false);
  const [error, setError] = useState('');
  const [lastAudit, setLastAudit] = useState<AIAnalyticsAudit | null>(null);
  const [pendingRestore, setPendingRestore] = useState<unknown | null>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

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
    activeWorkspaceMode: workspaceMode,
    todayStr: toDateStr(),
  });

  const handleExportWithAI = async () => {
    setLoadingAiDocx(true);
    setError('');
    try {
      const snapshot = buildSnapshot();
      const audit = await generateSystemAnalyticsAudit(snapshot);
      setLastAudit(audit);
      const { generateAnalyticsDocxBlob, triggerBlobDownload } = await import('../utils/docxExport');
      const blob = await generateAnalyticsDocxBlob(snapshot, audit, language);
      triggerBlobDownload(blob, `nexos-ai-analytics-${snapshot.todayStr}.docx`);
      toast.success(t('export.toastAiOk'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('export.errBuild'));
    } finally {
      setLoadingAiDocx(false);
    }
  };

  const handleExportStatsOnly = async () => {
    setLoadingStatsDocx(true);
    setError('');
    try {
      const snapshot = buildSnapshot();
      const { generateAnalyticsDocxBlob, triggerBlobDownload } = await import('../utils/docxExport');
      const blob = await generateAnalyticsDocxBlob(snapshot, lastAudit, language);
      triggerBlobDownload(blob, `nexos-stats-${snapshot.todayStr}.docx`);
      toast.success(t('export.toastStatsOk'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('export.errBuild'));
    } finally {
      setLoadingStatsDocx(false);
    }
  };

  const handleDownloadJsonBackup = () => {
    const backup = exportFullBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexos-backup-${toDateStr()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success(t('export.jsonBtn'));
  };

  const handleDownloadCsv = () => {
    const header = ['date', 'type', 'category', 'title', 'amount', 'currency', 'note'];
    const escapeCell = (val: string | number | undefined) => {
      const s = String(val ?? '');
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = transactions.map(tx =>
      [tx.date, tx.type, tx.category, tx.title, tx.amount, tx.currency || 'UAH', tx.note || '']
        .map(escapeCell)
        .join(',')
    );
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexos-transactions-${toDateStr()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success(t('export.csvBtn'));
  };

  const handleSelectBackupFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || parsed.app !== 'NEXOS' || !parsed.data || typeof parsed.data !== 'object') {
        toast.error(t('export.restoreErr'));
        return;
      }
      setPendingRestore(parsed);
    } catch {
      toast.error(t('export.restoreErr'));
    }
  };

  const confirmRestore = () => {
    if (!pendingRestore) return;
    const ok = importFullBackup(pendingRestore);
    setPendingRestore(null);
    if (ok) {
      toast.success(t('export.restoreOk'));
    } else {
      toast.error(t('export.restoreErr'));
    }
  };

  return (
    <div className="min-h-full pb-6 md:pb-12">
      <div className="md:sticky md:top-0 z-20 border-b border-gray-200/50 bg-white/95 px-4 py-4 backdrop-blur-xl dark:border-gray-800 dark:bg-[#121212]/95">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(-1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 dark:bg-gray-800"
            >
              <ChevronLeft size={20} className="text-gray-700 dark:text-gray-300" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-gray-900 dark:text-white">{t('export.docxPageTitle')}</h1>
              <p className="text-[11px] text-gray-400">{t('export.subtitle')}</p>
            </div>
          </div>
          <HelpTip title={t('export.docxPageTitle')} description={t('export.helpDesc')} />
        </div>
      </div>

      <div className="mx-auto max-w-2xl space-y-5 p-6">
        {/* .DOCX Analytical Report */}
        <div className="rounded-[28px] border border-gray-100 bg-white p-6 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-900/25 dark:text-blue-400">
              <FileText size={24} />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">{t('export.docxCardTitle')}</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('export.docxCardDesc')}</p>
            </div>
          </div>

          <div className="mb-5 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
            <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
              <p className="font-black text-gray-900 dark:text-white">{tasks.length}</p>
              <p className="text-[11px] text-gray-400">{t('export.statTasks')}</p>
            </div>
            <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
              <p className="font-black text-gray-900 dark:text-white">{habits.length}</p>
              <p className="text-[11px] text-gray-400">{t('export.statHabits')}</p>
            </div>
            <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
              <p className="font-black text-gray-900 dark:text-white">{transactions.length}</p>
              <p className="text-[11px] text-gray-400">{t('export.statOps')}</p>
            </div>
            <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
              <p className="font-black text-gray-900 dark:text-white">{strategicGoals.length}</p>
              <p className="text-[11px] text-gray-400">{t('export.statMissions')}</p>
            </div>
            <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
              <p className="font-black text-gray-900 dark:text-white">{calendarEvents.length}</p>
              <p className="text-[11px] text-gray-400">{t('export.statEvents')}</p>
            </div>
            <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
              <p className="font-black text-gray-900 dark:text-white">{financeAccounts.length}</p>
              <p className="text-[11px] text-gray-400">{t('export.statAccounts')}</p>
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
              {loadingAiDocx ? t('export.btnAiDocxLoading') : t('export.btnAiDocx')}
            </button>

            <button
              type="button"
              disabled={loadingAiDocx || loadingStatsDocx}
              onClick={handleExportStatsOnly}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white py-3 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
            >
              {loadingStatsDocx ? <Loader2 size={15} className="animate-spin" /> : <FileDown size={15} />}
              {t('export.btnStatsDocx')}
            </button>
          </div>
        </div>

        {/* Full JSON Backup & Restore + CSV */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col justify-between rounded-[24px] border border-gray-100 bg-white p-5 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
            <div>
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/25 dark:text-emerald-400">
                <FileJson size={20} />
              </div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">{t('export.jsonTitle')}</h3>
              <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{t('export.jsonDesc')}</p>
            </div>
            <button
              type="button"
              onClick={handleDownloadJsonBackup}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Download size={14} /> {t('export.jsonBtn')}
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-[24px] border border-gray-100 bg-white p-5 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
            <div>
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-900/25 dark:text-amber-400">
                <Upload size={20} />
              </div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">{t('export.restoreTitle')}</h3>
              <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{t('export.restoreDesc')}</p>
            </div>
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={e => {
                const file = e.target.files?.[0];
                if (file) void handleSelectBackupFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 py-2.5 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:border-amber-900/40 dark:bg-amber-900/20 dark:text-amber-300"
            >
              <Upload size={14} /> {t('export.restoreBtn')}
            </button>
          </div>
        </div>

        {/* Finance CSV export */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-gray-100 bg-white p-5 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-900/25 dark:text-purple-400">
              <FileSpreadsheet size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">{t('export.csvTitle')}</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('export.csvDesc', { count: transactions.length })}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="flex items-center gap-1.5 rounded-xl bg-gray-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-gray-800 dark:bg-white dark:text-gray-900"
          >
            <Download size={14} /> {t('export.csvBtn')}
          </button>
        </div>

        {lastAudit && (
          <div className="space-y-3 rounded-[28px] border border-indigo-200 bg-white p-6 shadow-sm dark:border-indigo-900/40 dark:bg-gray-800">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">{t('export.lastAiTitle')}</h3>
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

      <Modal isOpen={Boolean(pendingRestore)} onClose={() => setPendingRestore(null)} title={t('backup.confirmTitle')}>
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-300">{t('backup.confirmRestore')}</p>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setPendingRestore(null)}
              className="flex-1 rounded-xl bg-gray-100 py-3 text-xs font-bold text-gray-700 dark:bg-gray-700 dark:text-gray-200"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={confirmRestore}
              className="flex-1 rounded-xl bg-amber-600 py-3 text-xs font-bold text-white hover:bg-amber-700"
            >
              {t('export.restoreBtn')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
