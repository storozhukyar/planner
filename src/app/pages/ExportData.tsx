import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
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
import { AiErrorCallout } from '../components/AiErrorCallout';
import { Modal } from '../components/Modal';
import { useAppContext } from '../context/AppContext';
import { toDateStr } from '../utils/date';
import {
  generateSystemAnalyticsAudit,
  type AIAnalyticsAudit,
  type SystemSnapshotInput,
} from '../ai/nexosAi';
import {
  getAccountScope,
  getBudgetCategoryScope,
  getSavingsGoalScope,
  getTransactionScope,
  matchesGoalScope,
} from '../utils/fop';
import { useLanguage } from '../i18n/LanguageContext';

export function ExportData() {
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const isUk = language === 'uk';
  const {
    userProfile,
    evolution,
    aiPrivacy,
    tasks,
    habits,
    notes,
    transactions,
    budgetCategories,
    savingsGoals,
    strategicGoals,
    calendarEvents,
    attentionSignals,
    dayNotes,
    pomodoroLogs,
    financeAccounts,
    exportFullBackup,
    importFullBackup,
  } = useAppContext();

  const [loadingAiDocx, setLoadingAiDocx] = useState(false);
  const [loadingStatsDocx, setLoadingStatsDocx] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [lastAudit, setLastAudit] = useState<AIAnalyticsAudit | null>(null);
  const [pendingRestore, setPendingRestore] = useState<unknown | null>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const personalTransactions = useMemo(
    () => transactions.filter(tx => getTransactionScope(tx, financeAccounts) === 'personal'),
    [transactions, financeAccounts]
  );
  const personalBudgetCategories = useMemo(
    () => budgetCategories.filter(c => getBudgetCategoryScope(c) !== 'fop'),
    [budgetCategories]
  );
  const personalSavingsGoals = useMemo(
    () => savingsGoals.filter(sg => getSavingsGoalScope(sg) === 'personal'),
    [savingsGoals]
  );
  const personalStrategicGoals = useMemo(
    () => strategicGoals.filter(g => matchesGoalScope(g, 'personal')),
    [strategicGoals]
  );
  const personalAccounts = useMemo(
    () => financeAccounts.filter(a => getAccountScope(a) === 'personal'),
    [financeAccounts]
  );

  const buildSnapshot = (): SystemSnapshotInput => ({
    userProfile,
    tasks,
    habits,
    transactions: personalTransactions,
    budgetCategories: personalBudgetCategories,
    savingsGoals: personalSavingsGoals,
    strategicGoals: personalStrategicGoals,
    calendarEvents,
    attentionSignals,
    dayNotes,
    knowledgeNotes: notes,
    pomodoroLogs,
    financeAccounts: personalAccounts,
    activeWorkspaceMode: 'personal',
    evolutionStage: evolution.currentStage,
    aiPrivacy,
    todayStr: toDateStr(),
  });

  const handleExportWithAI = async () => {
    setLoadingAiDocx(true);
    setError(null);
    try {
      const snapshot = buildSnapshot();
      const audit = await generateSystemAnalyticsAudit(snapshot);
      setLastAudit(audit);
      const { generateAnalyticsDocxBlob, triggerBlobDownload } = await import(
        '../utils/docxExport'
      );
      const blob = await generateAnalyticsDocxBlob(snapshot, audit, language);
      triggerBlobDownload(blob, `nexos-ai-analytics-${snapshot.todayStr}.docx`);
      toast.success(t('export.toastAiOk'));
    } catch (err) {
      setError(err);
    } finally {
      setLoadingAiDocx(false);
    }
  };

  const handleExportStatsOnly = async () => {
    setLoadingStatsDocx(true);
    setError(null);
    try {
      const snapshot = buildSnapshot();
      const { generateAnalyticsDocxBlob, triggerBlobDownload } = await import(
        '../utils/docxExport'
      );
      const blob = await generateAnalyticsDocxBlob(snapshot, lastAudit, language);
      triggerBlobDownload(blob, `nexos-stats-${snapshot.todayStr}.docx`);
      toast.success(t('export.toastStatsOk'));
    } catch (err) {
      setError(err);
    } finally {
      setLoadingStatsDocx(false);
    }
  };

  const handleDownloadJsonBackup = () => {
    const backup = exportFullBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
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
    const rows = personalTransactions.map(tx =>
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
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        parsed.app !== 'NEXOS' ||
        !parsed.data ||
        typeof parsed.data !== 'object'
      ) {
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
    if (ok) toast.success(t('export.restoreOk'));
    else toast.error(t('export.restoreErr'));
  };

  return (
    <div className="min-h-screen bg-background pb-12">
      <div className="border-b border-border bg-card px-4 py-4">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ChevronLeft size={18} className="text-slate-700 dark:text-slate-200" />
          </button>
          <div>
            <h1 className="text-lg font-semibold text-foreground">
              {t('export.docxPageTitle')}
            </h1>
            <p className="text-xs text-muted-foreground">{t('export.subtitle')}</p>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
        {/* DOCX Report */}
        <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary-ink">
              <FileText size={20} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                {t('export.docxCardTitle')}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t('export.docxCardDesc')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            {[
              { val: tasks.length, label: t('export.statTasks') },
              { val: notes.length, label: t('nav.notes') },
              { val: personalStrategicGoals.length, label: t('export.statMissions') },
              { val: habits.length, label: t('export.statHabits') },
              { val: personalTransactions.length, label: t('export.statOps') },
              { val: calendarEvents.length, label: t('export.statEvents') },
            ].map((st, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-border bg-slate-50/70 dark:bg-slate-800/40 p-3"
              >
                <p className="text-base font-semibold text-foreground tabular-nums">
                  {st.val}
                </p>
                <p className="text-[11px] text-muted-foreground">{st.label}</p>
              </div>
            ))}
          </div>

          <AiErrorCallout
            error={error as string | Error | null}
            onRetry={() => void handleExportWithAI()}
          />

          <div className="space-y-2">
            <button
              type="button"
              disabled={loadingAiDocx || loadingStatsDocx}
              onClick={() => void handleExportWithAI()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 py-2.5 text-sm font-medium text-primary-foreground"
            >
              {loadingAiDocx ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              <span>{loadingAiDocx ? t('export.btnAiDocxLoading') : t('export.btnAiDocx')}</span>
            </button>

            <button
              type="button"
              disabled={loadingAiDocx || loadingStatsDocx}
              onClick={() => void handleExportStatsOnly()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-card hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              {loadingStatsDocx ? <Loader2 size={15} className="animate-spin" /> : <FileDown size={15} />}
              <span>{t('export.btnStatsDocx')}</span>
            </button>
          </div>
        </div>

        {/* Full JSON Backup & Restore */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border bg-card p-5 flex flex-col justify-between gap-4">
            <div>
              <FileJson size={20} className="text-emerald-600 mb-2" />
              <h3 className="text-sm font-semibold text-foreground">
                {t('export.jsonTitle')}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {t('export.jsonDesc')}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadJsonBackup}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2.5 text-xs font-medium text-white"
            >
              <Download size={14} />
              <span>{t('export.jsonBtn')}</span>
            </button>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 flex flex-col justify-between gap-4">
            <div>
              <Upload size={20} className="text-amber-600 mb-2" />
              <h3 className="text-sm font-semibold text-foreground">
                {t('export.restoreTitle')}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {t('export.restoreDesc')}
              </p>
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
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-border py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Upload size={14} />
              <span>{t('export.restoreBtn')}</span>
            </button>
          </div>
        </div>

        {/* Finance CSV */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-5">
          <div className="flex items-center gap-3">
            <FileSpreadsheet size={20} className="text-primary-ink shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t('export.csvTitle')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t('export.csvDesc', { count: personalTransactions.length })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 text-xs font-medium"
          >
            <Download size={14} />
            <span>{t('export.csvBtn')}</span>
          </button>
        </div>

        {lastAudit && (
          <div className="rounded-xl border border-border bg-card p-5 space-y-2">
            <h3 className="text-sm font-semibold text-foreground">
              {isUk ? 'Останній сформований висновок' : t('export.lastAiTitle')}
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {lastAudit.executiveSummary}
            </p>
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(pendingRestore)}
        onClose={() => setPendingRestore(null)}
        title={t('backup.confirmTitle')}
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {t('backup.confirmRestore')}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingRestore(null)}
              className="rounded-xl border border-border px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={confirmRestore}
              className="rounded-xl bg-amber-600 hover:bg-amber-700 px-4 py-2 text-sm font-medium text-white"
            >
              {t('export.restoreBtn')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
