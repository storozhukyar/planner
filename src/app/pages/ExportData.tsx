import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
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
import { PageHero } from '../components/PageHero';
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
    <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-[1440px] mx-auto">
      <PageHero
        backButton={{ label: isUk ? 'Назад' : 'Back', onClick: () => navigate(-1) }}
        icon={<FileText className="h-4.5 w-4.5" />}
        iconClassName="bg-sky-500/12 text-sky-600 dark:text-sky-400"
        title={t('export.docxPageTitle')}
        subtitle={t('export.subtitle')}
      />

      {/* DOCX Report */}
      <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
            <FileText size={18} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              {t('export.docxCardTitle')}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t('export.docxCardDesc')}
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
            {[
              { val: tasks.length, label: t('export.statTasks'), cls: 'text-sky-600 dark:text-sky-400' },
              { val: notes.length, label: t('nav.notes'), cls: 'text-amber-600 dark:text-amber-400' },
              { val: personalStrategicGoals.length, label: t('export.statMissions'), cls: 'text-violet-600 dark:text-violet-400' },
              { val: habits.length, label: t('export.statHabits'), cls: 'text-teal-600 dark:text-teal-400' },
              { val: personalTransactions.length, label: t('export.statOps'), cls: 'text-emerald-600 dark:text-emerald-400' },
              { val: calendarEvents.length, label: t('export.statEvents'), cls: 'text-indigo-600 dark:text-indigo-400' },
            ].map((st, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-muted/35 p-3.5"
              >
                <p className={`text-xl font-bold font-mono tabular-nums ${st.cls}`}>
                  {st.val}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{st.label}</p>
              </div>
            ))}
          </div>

          <AiErrorCallout
            error={error as string | Error | null}
            onRetry={() => void handleExportWithAI()}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={loadingAiDocx || loadingStatsDocx}
              onClick={() => void handleExportWithAI()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 py-2.5 px-4 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs"
            >
              {loadingAiDocx ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              <span>{loadingAiDocx ? t('export.btnAiDocxLoading') : t('export.btnAiDocx')}</span>
            </button>

            <button
              type="button"
              disabled={loadingAiDocx || loadingStatsDocx}
              onClick={() => void handleExportStatsOnly()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-card hover:bg-muted/60 disabled:opacity-50 py-2.5 px-4 text-xs font-medium text-foreground"
            >
              {loadingStatsDocx ? <Loader2 size={15} className="animate-spin" /> : <FileDown size={15} />}
              <span>{t('export.btnStatsDocx')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Full JSON Backup & Restore */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
              <FileJson size={18} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t('export.jsonTitle')}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {t('export.jsonDesc')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDownloadJsonBackup}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary hover:bg-primary-hover py-2.5 text-xs font-semibold text-primary-foreground"
          >
            <Download size={14} />
            <span>{t('export.jsonBtn')}</span>
          </button>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-400">
              <Upload size={18} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t('export.restoreTitle')}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {t('export.restoreDesc')}
              </p>
            </div>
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
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-border py-2.5 text-xs font-medium text-foreground hover:bg-muted/60"
          >
            <Upload size={14} />
            <span>{t('export.restoreBtn')}</span>
          </button>
        </div>
      </div>

      {/* Finance CSV */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <FileSpreadsheet size={18} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              {t('export.csvTitle')}
            </h3>
            <p className="text-xs text-muted-foreground font-mono tabular-nums">
              {t('export.csvDesc', { count: personalTransactions.length })}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 px-4 py-2 text-xs font-semibold transition-colors"
        >
          <Download size={14} />
          <span>{t('export.csvBtn')}</span>
        </button>
      </section>

      {lastAudit && (
        <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="text-sm font-semibold text-foreground">
              {isUk ? 'Останній сформований висновок' : t('export.lastAiTitle')}
            </h3>
          </div>
          <p className="p-5 text-xs leading-relaxed text-muted-foreground">
            {lastAudit.executiveSummary}
          </p>
        </section>
      )}

      <Modal
        isOpen={Boolean(pendingRestore)}
        onClose={() => setPendingRestore(null)}
        title={t('backup.confirmTitle')}
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t('backup.confirmRestore')}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingRestore(null)}
              className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={confirmRestore}
              className="rounded-xl bg-primary hover:bg-primary-hover px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              {t('export.restoreBtn')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
