import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  FileSpreadsheet,
  Loader2,
  Pencil,
  PiggyBank,
  Plus,
  Receipt,
  Search,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { AIAssistantModal } from '../components/AIAssistantModal';
import { AiErrorCallout } from '../components/AiErrorCallout';
import { EvolutionHint } from '../components/EvolutionHint';
import { Modal } from '../components/Modal';
import { PageHero } from '../components/PageHero';
import { ReceiptScannerPanel } from '../components/ReceiptScannerPanel';
import { StatementImportModal } from '../components/StatementImportModal';
import {
  CURRENCY_META,
  formatMoney,
  isInternalTransfer,
  useAppContext,
  type BudgetCategory,
  type CurrencyCode,
  type FinanceAccount,
  type SavingsGoal,
  type Transaction,
} from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { translateBuiltInCategory } from '../i18n/helpers';
import { generateFinanceOptimization, type FinanceOptimizationResult } from '../ai/nexosAi';
import { toDateStr } from '../utils/date';
import { isModuleEnabled } from '../utils/evolution';
import {
  buildPeriodBreakdowns,
  formatPeriodLabel,
  getPeriodComparison,
  transactionMatchesPeriodKey,
  type FinancePeriodGranularity,
} from '../utils/financePeriods';
import {
  computeTotalCashUah,
  getAccountScope,
  getSavingsGoalScope,
  getTransactionScope,
  matchesCategoryScope,
  matchesGoalScope,
  toUahAmount,
} from '../utils/fop';
import { getEffectiveThemeTokens } from '../themes/colorPalettes';

const CURRENCIES: CurrencyCode[] = ['UAH', 'USD', 'EUR', 'PLN', 'GBP'];

export function Finance() {
  const { t, language, dateLocale } = useLanguage();
  const navigate = useNavigate();
  const isUk = language === 'uk';
  const todayStr = toDateStr();
  const currentMonthPrefix = todayStr.slice(0, 7);

  const {
    evolution,
    activateEvolutionModule,
    aiPrivacy,
    userProfile,
    transactions,
    addTransaction,
    updateTransaction,
    removeTransaction,
    financeAccounts,
    addFinanceAccount,
    updateFinanceAccount,
    removeFinanceAccount,
    transferBetweenAccounts,
    getAccountBalance,
    savingsGoals,
    addSavingsGoal,
    updateSavingsGoal,
    removeSavingsGoal,
    transferSavingsFunds,
    strategicGoals,
    budgetCategories,
    addBudgetCategory,
    updateBudgetCategory,
    removeBudgetCategory,
    openAiAssistant,
    uiPreferences,
    isDarkMode,
  } = useAppContext();

  const themeTokens = useMemo(
    () =>
      getEffectiveThemeTokens(uiPreferences.designTheme, isDarkMode, {
        primaryHex: uiPreferences.customPrimaryHex,
        chartAccentHex: uiPreferences.customChartHex,
      }),
    [uiPreferences.designTheme, uiPreferences.customPrimaryHex, uiPreferences.customChartHex, isDarkMode]
  );
  const financeEnabled = isModuleEnabled(evolution, 'finance');
  const fxRates = userProfile.fopConfig?.fxRates;

  // Modals & Inline Panels
  const [importOpen, setImportOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptPanelOpen, setReceiptPanelOpen] = useState(true);

  // Transaction Modal
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [txForm, setTxForm] = useState({
    title: '',
    amount: '',
    type: 'expense' as 'income' | 'expense',
    category: '',
    currency: 'UAH' as CurrencyCode,
    accountId: '',
    date: todayStr,
    note: '',
    goalId: '',
  });

  // Account Modals
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<FinanceAccount | null>(null);
  const [accountForm, setAccountForm] = useState({
    name: '',
    kind: 'card' as FinanceAccount['kind'],
    currency: 'UAH' as CurrencyCode,
    initialBalance: '0',
    icon: '💳',
  });
  const [accTransferOpen, setAccTransferOpen] = useState(false);
  const [accTransferForm, setAccTransferForm] = useState({
    fromId: '',
    toId: '',
    amount: '',
    targetAmount: '',
    note: '',
  });

  // Budget Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<BudgetCategory | null>(null);
  const [catForm, setCatForm] = useState({
    name: '',
    emoji: '📦',
    limit: '',
    type: 'expense' as 'income' | 'expense',
  });

  // Savings Goal & Fund Modal
  const [savingsModalOpen, setSavingsModalOpen] = useState(false);
  const [editingSavings, setEditingSavings] = useState<SavingsGoal | null>(null);
  const [savingsForm, setSavingsForm] = useState({
    title: '',
    target: '',
    current: '0',
    kind: 'cushion' as SavingsGoal['kind'],
    strategicGoalId: '',
  });
  const [fundTarget, setFundTarget] = useState<SavingsGoal | null>(null);
  const [fundAmount, setFundAmount] = useState('');
  const [fundDirection, setFundDirection] = useState<'in' | 'out'>('in');

  // AI Finance Optimization Modal
  const [aiFinOpen, setAiFinOpen] = useState(false);
  const [aiFinLoading, setAiFinLoading] = useState(false);
  const [aiFinError, setAiFinError] = useState<unknown>(null);
  const [aiFinResult, setAiFinResult] = useState<FinanceOptimizationResult | null>(null);

  // Period Breakdown state (day / week / month / quarter / year)
  const [periodGranularity, setPeriodGranularity] = useState<FinancePeriodGranularity>('month');
  const [selectedPeriodKey, setSelectedPeriodKey] = useState<string | null>(null);
  const [txPeriodFilterKey, setTxPeriodFilterKey] = useState<string | null>(null);

  // Filters for transaction list
  const [txSearch, setTxSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [txCatFilter, setTxCatFilter] = useState('all');
  const [txAccountFilter, setTxAccountFilter] = useState('all');
  const [showAllTx, setShowAllTx] = useState(false);

  // Personal-only datasets
  const scopedAccounts = useMemo(
    () => financeAccounts.filter(acc => getAccountScope(acc) === 'personal'),
    [financeAccounts]
  );

  const scopedTransactions = useMemo(
    () => transactions.filter(tx => getTransactionScope(tx, financeAccounts) === 'personal'),
    [transactions, financeAccounts]
  );

  const scopedSavingsGoals = useMemo(
    () => savingsGoals.filter(g => getSavingsGoalScope(g) === 'personal'),
    [savingsGoals]
  );

  const scopedCategories = useMemo(
    () => budgetCategories.filter(c => matchesCategoryScope(c, 'personal')),
    [budgetCategories]
  );

  const scopedStrategicGoals = useMemo(
    () => strategicGoals.filter(g => matchesGoalScope(g, 'personal')),
    [strategicGoals]
  );

  const monthOperatingTx = useMemo(
    () =>
      scopedTransactions.filter(
        tx =>
          !isInternalTransfer(tx) &&
          (tx.date || '').startsWith(currentMonthPrefix)
      ),
    [scopedTransactions, currentMonthPrefix]
  );

  const monthIncome = useMemo(
    () =>
      Math.round(
        monthOperatingTx
          .filter(t => t.type === 'income')
          .reduce((s, t) => s + toUahAmount(t.amount, t.currency, fxRates), 0)
      ),
    [monthOperatingTx, fxRates]
  );
  const monthExpenses = useMemo(
    () =>
      Math.round(
        monthOperatingTx
          .filter(t => t.type === 'expense')
          .reduce((s, t) => s + toUahAmount(t.amount, t.currency, fxRates), 0)
      ),
    [monthOperatingTx, fxRates]
  );
  const monthNet = monthIncome - monthExpenses;
  const totalCashUah = useMemo(
    () => computeTotalCashUah(transactions, financeAccounts, fxRates, 'personal'),
    [transactions, financeAccounts, fxRates]
  );

  const periodBreakdowns = useMemo(
    () =>
      buildPeriodBreakdowns({
        transactions: scopedTransactions,
        fxRates,
        granularity: periodGranularity,
        dateLocale,
        isUk,
        maxChartBuckets: 14,
      }),
    [scopedTransactions, fxRates, periodGranularity, dateLocale, isUk]
  );

  const activePeriodBucket = useMemo(() => {
    if (periodBreakdowns.rowsDesc.length === 0) return null;
    if (selectedPeriodKey) {
      const found = periodBreakdowns.rowsDesc.find(b => b.key === selectedPeriodKey);
      if (found) return found;
    }
    return periodBreakdowns.rowsDesc[0];
  }, [periodBreakdowns.rowsDesc, selectedPeriodKey]);

  const periodComparison = useMemo(
    () => getPeriodComparison(periodBreakdowns.rowsDesc, activePeriodBucket?.key),
    [periodBreakdowns.rowsDesc, activePeriodBucket?.key]
  );

  const filteredTx = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return scopedTransactions
      .filter(tx => {
        if (txPeriodFilterKey && !transactionMatchesPeriodKey(tx.date, txPeriodFilterKey, periodGranularity)) {
          return false;
        }
        if (txTypeFilter !== 'all' && tx.type !== txTypeFilter) return false;
        if (txCatFilter !== 'all' && tx.category !== txCatFilter) return false;
        if (txAccountFilter !== 'all' && String(tx.accountId || '') !== txAccountFilter) return false;
        if (q) {
          const hay = `${tx.title} ${tx.category} ${tx.merchant || ''} ${tx.note || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id - a.id);
  }, [scopedTransactions, txPeriodFilterKey, periodGranularity, txTypeFilter, txCatFilter, txAccountFilter, txSearch]);

  const visibleTx = showAllTx ? filteredTx : filteredTx.slice(0, 15);

  const spentForCategory = (catName: string) =>
    Math.round(
      monthOperatingTx
        .filter(tx => tx.type === 'expense' && tx.category === catName)
        .reduce((s, tx) => s + toUahAmount(tx.amount, tx.currency, fxRates), 0)
    );

  // Handlers
  const openCreateTx = (preset?: Partial<typeof txForm>) => {
    setEditingTx(null);
    const defaultAcc = scopedAccounts[0];
    setTxForm({
      title: '',
      amount: '',
      type: 'expense',
      category: '',
      currency: defaultAcc?.currency || 'UAH',
      accountId: defaultAcc ? String(defaultAcc.id) : '',
      date: todayStr,
      note: '',
      goalId: '',
      ...preset,
    });
    setTxModalOpen(true);
  };

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setTxForm({
      title: tx.title,
      amount: String(tx.amount),
      type: tx.type,
      category: tx.category,
      currency: tx.currency || 'UAH',
      accountId: tx.accountId ? String(tx.accountId) : '',
      date: tx.date || todayStr,
      note: tx.note || '',
      goalId: tx.goalId ? String(tx.goalId) : '',
    });
    setTxModalOpen(true);
  };

  const saveTxModal = () => {
    const amount = Number(txForm.amount.replace(',', '.'));
    if (!txForm.title.trim() || !Number.isFinite(amount) || amount <= 0) {
      toast.error(isUk ? 'Вкажіть назву та суму більше 0' : 'Enter title and valid amount');
      return;
    }
    const categoryName =
      txForm.category.trim() ||
      scopedCategories.find(c => (c.type || 'expense') === txForm.type)?.name ||
      (txForm.type === 'income' ? (isUk ? 'Дохід' : 'Income') : (isUk ? 'Інше' : 'Other'));

    const payload: Omit<Transaction, 'id'> = {
      title: txForm.title.trim(),
      amount,
      type: txForm.type,
      category: categoryName,
      currency: txForm.currency,
      accountId: txForm.accountId ? Number(txForm.accountId) : undefined,
      date: txForm.date || todayStr,
      note: txForm.note.trim() || undefined,
      goalId: txForm.goalId ? Number(txForm.goalId) : undefined,
      scope: 'personal',
      isFopIncome: false,
      isTaxPayment: false,
    };

    if (editingTx) {
      updateTransaction({ ...editingTx, ...payload });
      toast.success(isUk ? 'Операцію оновлено' : 'Transaction updated');
    } else {
      addTransaction(payload);
      toast.success(isUk ? 'Операцію додано' : 'Transaction added');
    }
    setTxModalOpen(false);
  };

  const saveAccountModal = () => {
    if (!accountForm.name.trim()) {
      toast.error(isUk ? 'Вкажіть назву рахунку' : 'Enter account name');
      return;
    }
    const initialBalance = Number(accountForm.initialBalance.replace(',', '.')) || 0;
    if (editingAccount) {
      updateFinanceAccount({
        ...editingAccount,
        name: accountForm.name.trim(),
        kind: accountForm.kind,
        currency: accountForm.currency,
        initialBalance,
        icon: accountForm.icon,
      });
      toast.success(isUk ? 'Рахунок оновлено' : 'Account updated');
    } else {
      addFinanceAccount({
        name: accountForm.name.trim(),
        kind: accountForm.kind,
        currency: accountForm.currency,
        initialBalance,
        icon: accountForm.icon,
        scope: 'personal',
      });
      toast.success(isUk ? 'Рахунок створено' : 'Account created');
    }
    setAccountModalOpen(false);
  };

  const handleAccountTransfer = () => {
    const fromId = Number(accTransferForm.fromId);
    const toId = Number(accTransferForm.toId);
    const amount = Number(accTransferForm.amount.replace(',', '.'));
    if (!fromId || !toId || fromId === toId || !Number.isFinite(amount) || amount <= 0) {
      toast.error(isUk ? 'Оберіть різні рахунки та коректну суму' : 'Select different accounts and valid amount');
      return;
    }
    const targetAmt = accTransferForm.targetAmount
      ? Number(accTransferForm.targetAmount.replace(',', '.'))
      : undefined;
    transferBetweenAccounts({
      fromAccountId: fromId,
      toAccountId: toId,
      amount,
      targetAmount: targetAmt && targetAmt > 0 ? targetAmt : undefined,
      note: accTransferForm.note.trim() || undefined,
      date: todayStr,
    });
    setAccTransferOpen(false);
    setAccTransferForm({ fromId: '', toId: '', amount: '', targetAmount: '', note: '' });
    toast.success(isUk ? 'Переказ виконано' : 'Transfer recorded');
  };

  const saveCatModal = () => {
    if (!catForm.name.trim()) return;
    const limit = Math.max(0, Number(catForm.limit.replace(',', '.')) || 0);
    if (editingCat) {
      updateBudgetCategory({
        ...editingCat,
        name: catForm.name.trim(),
        emoji: catForm.emoji || '📦',
        limit,
        type: catForm.type,
      });
    } else {
      addBudgetCategory({
        name: catForm.name.trim(),
        emoji: catForm.emoji || '📦',
        limit,
        type: catForm.type,
        scope: 'personal',
      });
    }
    setCatModalOpen(false);
    toast.success(isUk ? 'Категорію збережено' : 'Category saved');
  };

  const saveSavingsModal = () => {
    if (!savingsForm.title.trim()) return;
    const target = Math.max(1, Number(savingsForm.target.replace(',', '.')) || 1000);
    const current = Math.max(0, Number(savingsForm.current.replace(',', '.')) || 0);
    if (editingSavings) {
      updateSavingsGoal({
        ...editingSavings,
        title: savingsForm.title.trim(),
        target,
        current,
        kind: savingsForm.kind,
        strategicGoalId: savingsForm.strategicGoalId ? Number(savingsForm.strategicGoalId) : undefined,
      });
    } else {
      addSavingsGoal({
        title: savingsForm.title.trim(),
        target,
        current,
        icon: savingsForm.kind === 'cushion' ? '🛡️' : '🏦',
        color: themeTokens.primary,
        kind: savingsForm.kind,
        scope: 'personal',
        strategicGoalId: savingsForm.strategicGoalId ? Number(savingsForm.strategicGoalId) : undefined,
      });
    }
    setSavingsModalOpen(false);
    toast.success(isUk ? 'Резерв збережено' : 'Savings goal saved');
  };

  const handleFundTransfer = () => {
    if (!fundTarget) return;
    const amt = Number(fundAmount.replace(',', '.'));
    if (!Number.isFinite(amt) || amt <= 0) return;
    if (fundDirection === 'in') {
      transferSavingsFunds('balance', fundTarget.id, amt, undefined, 'personal');
    } else {
      transferSavingsFunds(fundTarget.id, 'balance', amt, undefined, 'personal');
    }
    setFundTarget(null);
    setFundAmount('');
    toast.success(isUk ? 'Операцію з резервом виконано' : 'Reserve updated');
  };

  const runAiBudgetAdvice = async (grantedPrivacy?: Partial<typeof aiPrivacy>) => {
    const effectivePrivacy = grantedPrivacy ? { ...aiPrivacy, ...grantedPrivacy } : aiPrivacy;
    setAiFinOpen(true);
    setAiFinLoading(true);
    setAiFinError(null);
    setAiFinResult(null);
    try {
      const res = await generateFinanceOptimization({
        income: monthIncome,
        expenses: monthExpenses,
        monthlyIncomeTarget: userProfile.monthlyIncome || 0,
        monthlyExpenseLimit: userProfile.monthlyExpenseLimit || 0,
        categories: scopedCategories.map(c => ({
          id: c.id,
          name: c.name,
          type: c.type || 'expense',
          limit: c.limit,
          spent: spentForCategory(c.name),
        })),
        savingsGoals: scopedSavingsGoals,
        accounts: scopedAccounts.map(a => ({
          name: a.name,
          kind: a.kind,
          currency: a.currency,
          balance: getAccountBalance(a.id),
        })),
        fopSummary: null,
        aiPrivacy: effectivePrivacy,
      });
      setAiFinResult(res);
    } catch (err) {
      setAiFinError(err);
    } finally {
      setAiFinLoading(false);
    }
  };

  if (!financeEnabled) {
    return (
      <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-[1440px] mx-auto">
        <PageHero
          title={t('nav.finance')}
          subtitle={
            isUk
              ? 'Особисті рахунки, бюджет, резерви та фінансова аналітика'
              : 'Personal accounts, budgets, reserves, and financial analytics'
          }
        />

        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-4 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary-ink">
              <Wallet className="h-5 w-5" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-foreground">
                {isUk ? 'Особисті фінанси' : 'Personal Finance'}
              </h2>
              <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
                {isUk
                  ? 'Цей розділ допоможе контролювати рахунки, категорії витрат, подушку безпеки та розбивки доходів і витрат за періодами. Активуйте його, коли будете готові.'
                  : 'This section helps track accounts, budget categories, emergency cushion, and cashflow period breakdowns. Enable it whenever you are ready.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                activateEvolutionModule('finance');
                toast.success(isUk ? 'Модуль «Фінанси» активовано' : 'Finance module activated');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors"
            >
              <Wallet className="h-4 w-4" />
              <span>{isUk ? 'Активувати розділ' : 'Enable section'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-[1440px] mx-auto">
      {/* Header */}
      <PageHero
        title={t('nav.finance')}
        icon={<Wallet className="h-5 w-5" />}
        iconClassName="bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
        subtitle={
          isUk
            ? 'Особисті рахунки, операції, аналітика за періодами та фінансова подушка'
            : 'Personal accounts, cashflow, period breakdowns, and emergency cushion'
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => openCreateTx()}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>{isUk ? 'Нова операція' : 'Transaction'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setReceiptPanelOpen(true);
                requestAnimationFrame(() => {
                  document.getElementById('finance-receipt-section')?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'nearest',
                  });
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors whitespace-nowrap"
            >
              <Receipt className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span>{isUk ? 'Чек по фото' : 'Scan receipt'}</span>
            </button>

            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{isUk ? 'Імпорт CSV' : 'Import CSV'}</span>
            </button>

            <button
              type="button"
              onClick={() => openAiAssistant({ tab: 'co-plan', focus: 'finance' })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
              <span>{isUk ? 'Фінплан з ШІ' : 'Finance co-plan'}</span>
            </button>

            <button
              type="button"
              onClick={() => void runAiBudgetAdvice()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
              <span>{isUk ? 'ШІ-аналіз' : 'AI review'}</span>
            </button>
          </>
        }
      />

      <EvolutionHint
        hintId="hint_finance_personal_first"
        title={isUk ? 'Ясність особистого бюджету без зайвого шуму' : 'Personal budget clarity first'}
        description={
          isUk
            ? 'Відстежуйте особисті рахунки, розбивку доходів і витрат по днях, тижнях, місяцях, кварталах і роках, а також подушку безпеки.'
            : 'Track personal accounts, cashflow breakdowns by day, week, month, quarter, and year, and your financial reserves.'
        }
      />

      {/* 4 KPI Cards Row matching Dashboard */}
      <section className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between gap-3 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
              <Wallet size={18} />
            </div>
            <span className="text-xs font-medium text-muted-foreground truncate">
              {isUk ? 'На рахунках (UAH екв.)' : 'Accounts total (UAH)'}
            </span>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-foreground leading-none truncate">
              {formatMoney(totalCashUah, 'UAH', language)}
            </p>
            <p className="mt-1.5 text-[11px] text-muted-foreground truncate">
              {scopedAccounts.length} {isUk ? 'рахунки' : 'accounts'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between gap-3 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <ArrowDownRight size={18} />
            </div>
            <span className="text-xs font-medium text-muted-foreground truncate">
              {isUk ? 'Дохід за місяць' : 'Monthly income'}
            </span>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 leading-none truncate">
              +{formatMoney(monthIncome, 'UAH', language)}
            </p>
            <p className="mt-1.5 text-[11px] text-muted-foreground truncate">
              {isUk ? 'поточний місяць (UAH екв.)' : 'current month (UAH eq.)'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between gap-3 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400">
              <ArrowUpRight size={18} />
            </div>
            <span className="text-xs font-medium text-muted-foreground truncate">
              {isUk ? 'Витрати за місяць' : 'Monthly expenses'}
            </span>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400 leading-none truncate">
              −{formatMoney(monthExpenses, 'UAH', language)}
            </p>
            <p className="mt-1.5 text-[11px] text-muted-foreground truncate">
              {isUk ? 'поточний місяць (UAH екв.)' : 'current month (UAH eq.)'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between gap-3 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
              <CalendarRange size={18} />
            </div>
            <span className="text-xs font-medium text-muted-foreground truncate">
              {isUk ? 'Чистий потік (місяць)' : 'Net cashflow (month)'}
            </span>
          </div>
          <div>
            <p
              className={`text-xl sm:text-2xl font-bold font-mono tabular-nums leading-none truncate ${
                monthNet >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {monthNet >= 0 ? '+' : ''}
              {formatMoney(monthNet, 'UAH', language)}
            </p>
            <p className="mt-1.5 text-[11px] text-muted-foreground truncate">
              {isUk ? 'баланс місяця' : 'month balance'}
            </p>
          </div>
        </div>
      </section>

      {/* Inline Receipt Upload & Recognition Panel — opens together with Finance */}
      <section
        id="finance-receipt-section"
        className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden"
      >
        <button
          type="button"
          onClick={() => setReceiptPanelOpen(prev => !prev)}
          className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-muted/30 transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 shrink-0">
              <Receipt className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-foreground">
                {isUk ? 'Завантаження чеку по фото' : 'Receipt photo upload'}
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                {isUk
                  ? 'Завантажте або перетягніть чек, щоб автоматично додати витрату й позиції'
                  : 'Upload or drop a receipt photo to extract expense details automatically'}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground shrink-0">
            <span>{receiptPanelOpen ? (isUk ? 'Згорнути' : 'Hide') : (isUk ? 'Відкрити' : 'Open')}</span>
            {receiptPanelOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </span>
        </button>

        {receiptPanelOpen && (
          <div className="px-5 pb-5 pt-3 border-t border-border">
            <ReceiptScannerPanel compact />
          </div>
        )}
      </section>

      {/* Period Breakdowns: Day / Week / Month / Quarter / Year */}
      <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-5 py-4 border-b border-border">
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-foreground flex items-center gap-2">
              <CalendarRange className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>{isUk ? 'Розбивка за періодами' : 'Breakdown by period'}</span>
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isUk
                ? 'Доходи, витрати та чистий потік в еквіваленті UAH без внутрішніх переказів'
                : 'Income, expenses, and net cashflow in UAH equivalent excluding transfers'}
            </p>
          </div>

          <div className="grid grid-cols-5 sm:inline-flex w-full sm:w-auto rounded-xl border border-border bg-muted/50 p-0.5 gap-0.5">
            {(
              [
                { id: 'day', uk: 'День', en: 'Day' },
                { id: 'week', uk: 'Тиждень', en: 'Week' },
                { id: 'month', uk: 'Місяць', en: 'Month' },
                { id: 'quarter', uk: 'Квартал', en: 'Quarter' },
                { id: 'year', uk: 'Рік', en: 'Year' },
              ] as const
            ).map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPeriodGranularity(item.id);
                  setSelectedPeriodKey(null);
                  setTxPeriodFilterKey(null);
                }}
                className={`px-1 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-medium text-center whitespace-nowrap transition-colors ${
                  periodGranularity === item.id
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {isUk ? item.uk : item.en}
              </button>
            ))}
          </div>
        </div>
        <div className="p-4 sm:p-5 space-y-4">

        {periodBreakdowns.rowsDesc.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
            {isUk
              ? 'Додайте операції або імпортуйте виписку, щоб побачити динаміку по днях, тижнях, місяцях, кварталах і роках.'
              : 'Add transactions or import a statement to see breakdowns by day, week, month, quarter, and year.'}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Selected Period KPI Strip + Comparison */}
            {activePeriodBucket && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                <div className="rounded-xl border border-border bg-muted/35 p-3">
                  <p className="text-[11px] text-muted-foreground truncate">
                    {isUk ? 'Дохід за період' : 'Period income'}
                  </p>
                  <p className="mt-1 text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    +{formatMoney(activePeriodBucket.incomeUah, 'UAH', language)}
                  </p>
                  {periodComparison.incomeDeltaPct !== null && (
                    <p className="mt-0.5 text-[10px] text-muted-foreground tabular-nums">
                      {periodComparison.incomeDeltaPct >= 0 ? '+' : ''}
                      {periodComparison.incomeDeltaPct}% {isUk ? 'до попер.' : 'vs prev.'}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-border bg-muted/35 p-3">
                  <p className="text-[11px] text-muted-foreground truncate">
                    {isUk ? 'Витрати за період' : 'Period expenses'}
                  </p>
                  <p className="mt-1 text-sm sm:text-base font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
                    −{formatMoney(activePeriodBucket.expenseUah, 'UAH', language)}
                  </p>
                  {periodComparison.expenseDeltaPct !== null && (
                    <p className="mt-0.5 text-[10px] text-muted-foreground tabular-nums">
                      {periodComparison.expenseDeltaPct >= 0 ? '+' : ''}
                      {periodComparison.expenseDeltaPct}% {isUk ? 'до попер.' : 'vs prev.'}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-border bg-muted/35 p-3">
                  <p className="text-[11px] text-muted-foreground truncate">
                    {isUk ? 'Чистий результат' : 'Net cashflow'}
                  </p>
                  <p
                    className={`mt-1 text-sm sm:text-base font-bold font-mono tabular-nums ${
                      activePeriodBucket.netUah >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {activePeriodBucket.netUah >= 0 ? '+' : ''}
                    {formatMoney(activePeriodBucket.netUah, 'UAH', language)}
                  </p>
                  {periodComparison.netDeltaUah !== null && (
                    <p className="mt-0.5 text-[10px] text-muted-foreground tabular-nums">
                      {periodComparison.netDeltaUah >= 0 ? '+' : ''}
                      {formatMoney(periodComparison.netDeltaUah, 'UAH', language)} {isUk ? 'різниця' : 'delta'}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-border bg-muted/35 p-3">
                  <p className="text-[11px] text-muted-foreground truncate">
                    {isUk
                      ? `Середній потік (${periodBreakdowns.rowsDesc.length})`
                      : `Avg per period (${periodBreakdowns.rowsDesc.length})`}
                  </p>
                  <p
                    className={`mt-1 text-sm sm:text-base font-bold font-mono tabular-nums ${
                      periodComparison.avgNetUah >= 0 ? 'text-foreground' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {periodComparison.avgNetUah >= 0 ? '+' : ''}
                    {formatMoney(periodComparison.avgNetUah, 'UAH', language)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground tabular-nums truncate">
                    +{formatMoney(periodComparison.avgIncomeUah, 'UAH', language)} / −
                    {formatMoney(periodComparison.avgExpenseUah, 'UAH', language)}
                  </p>
                </div>
              </div>
            )}

            {/* Bar Chart */}
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={periodBreakdowns.chartAsc} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={themeTokens.chartGrid} vertical={false} />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fontSize: 11, fill: themeTokens.mutedForeground }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: themeTokens.mutedForeground }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={val => (Math.abs(val) >= 1000 ? `${Math.round(val / 1000)}k` : String(val))}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const bucket = payload[0]?.payload as (typeof periodBreakdowns.chartAsc)[number];
                      if (!bucket) return null;
                      return (
                        <div className="rounded-xl border border-border bg-card px-3 py-2 shadow-md text-xs space-y-1">
                          <p className="font-semibold text-foreground">{bucket.label}</p>
                          <p className="text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
                            {isUk ? 'Дохід:' : 'Income:'} +{formatMoney(bucket.incomeUah, 'UAH', language)}
                          </p>
                          <p className="text-rose-600 dark:text-rose-400 font-medium tabular-nums">
                            {isUk ? 'Витрати:' : 'Expenses:'} −{formatMoney(bucket.expenseUah, 'UAH', language)}
                          </p>
                          <p
                            className={`font-semibold tabular-nums ${
                              bucket.netUah >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {isUk ? 'Чистий:' : 'Net:'} {bucket.netUah >= 0 ? '+' : ''}
                            {formatMoney(bucket.netUah, 'UAH', language)}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="incomeUah"
                    name={isUk ? 'Дохід' : 'Income'}
                    fill={isDarkMode ? '#34D399' : '#10B981'}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                    className="cursor-pointer"
                    onClick={entry => {
                      const key = (entry as unknown as { key?: string })?.key;
                      if (key) setSelectedPeriodKey(key);
                    }}
                  />
                  <Bar
                    dataKey="expenseUah"
                    name={isUk ? 'Витрати' : 'Expenses'}
                    fill={isDarkMode ? '#FB7185' : '#E11D48'}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                    className="cursor-pointer"
                    onClick={entry => {
                      const key = (entry as unknown as { key?: string })?.key;
                      if (key) setSelectedPeriodKey(key);
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Breakdown Table + Selected Period Categories */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="min-w-0 lg:col-span-7 overflow-hidden rounded-xl border border-border">
                <div className="max-h-72 overflow-y-auto divide-y divide-border">
                  {periodBreakdowns.rowsDesc.map(bucket => {
                    const isSelected = activePeriodBucket?.key === bucket.key;
                    const isFiltered = txPeriodFilterKey === bucket.key;
                    return (
                      <button
                        key={bucket.key}
                        type="button"
                        onClick={() => setSelectedPeriodKey(bucket.key)}
                        className={`w-full px-3.5 py-2.5 text-left transition-colors flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                          isSelected
                            ? 'bg-accent/80'
                            : 'hover:bg-muted/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-foreground truncate">
                              {bucket.label}
                            </span>
                            {isFiltered && (
                              <span className="rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-medium text-primary-foreground shrink-0">
                                {isUk ? 'Фільтр' : 'Filtered'}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {bucket.txCount} {isUk ? 'опер.' : 'ops'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums shrink-0">
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            +{formatMoney(bucket.incomeUah, 'UAH', language)}
                          </span>
                          <span className="text-rose-600 dark:text-rose-400 font-medium">
                            −{formatMoney(bucket.expenseUah, 'UAH', language)}
                          </span>
                          <span
                            className={`font-semibold sm:min-w-[78px] sm:text-right ${
                              bucket.netUah >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {bucket.netUah >= 0 ? '+' : ''}
                            {formatMoney(bucket.netUah, 'UAH', language)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {activePeriodBucket && (
                <div className="min-w-0 lg:col-span-5 rounded-xl border border-border bg-muted/40 p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        {activePeriodBucket.label}
                      </p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {isUk ? 'Чистий потік:' : 'Net:'}{' '}
                        <span
                          className={
                            activePeriodBucket.netUah >= 0
                              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                              : 'text-rose-600 dark:text-rose-400 font-semibold'
                          }
                        >
                          {activePeriodBucket.netUah >= 0 ? '+' : ''}
                          {formatMoney(activePeriodBucket.netUah, 'UAH', language)}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setTxPeriodFilterKey(prev =>
                          prev === activePeriodBucket.key ? null : activePeriodBucket.key
                        )
                      }
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        txPeriodFilterKey === activePeriodBucket.key
                          ? 'bg-primary text-primary-foreground'
                          : 'border border-border bg-card text-foreground hover:bg-muted/70'
                      }`}
                    >
                      {txPeriodFilterKey === activePeriodBucket.key
                        ? isUk
                          ? 'Скинути фільтр'
                          : 'Clear filter'
                        : isUk
                          ? 'Показати операції'
                          : 'Filter transactions'}
                    </button>
                  </div>

                  {activePeriodBucket.topExpenses.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-600/85 dark:text-rose-400/85">
                        {isUk ? 'Основні витрати' : 'Top expenses'}
                      </p>
                      <div className="space-y-1">
                        {activePeriodBucket.topExpenses.map(cat => {
                          const share =
                            activePeriodBucket.expenseUah > 0
                              ? Math.round((cat.totalUah / activePeriodBucket.expenseUah) * 100)
                              : 0;
                          return (
                            <div key={cat.category} className="space-y-0.5 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-foreground">
                                  {translateBuiltInCategory(cat.category, t)}
                                </span>
                                <span className="tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                                  {formatMoney(cat.totalUah, 'UAH', language)} ({share}%)
                                </span>
                              </div>
                              <div className="h-1 rounded-full bg-muted overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-rose-500/80"
                                  style={{ width: `${Math.min(100, share)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {activePeriodBucket.topIncome.length > 0 && (
                    <div className="space-y-1.5 pt-1 border-t border-border">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600/85 dark:text-emerald-400/85">
                        {isUk ? 'Джерела доходу' : 'Income sources'}
                      </p>
                      <div className="space-y-1">
                        {activePeriodBucket.topIncome.map(cat => (
                          <div key={cat.category} className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate text-foreground">
                              {translateBuiltInCategory(cat.category, t)}
                            </span>
                            <span className="tabular-nums font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                              +{formatMoney(cat.totalUah, 'UAH', language)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
        </div>
      </section>

      {/* Accounts Row */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            <span>{isUk ? 'Рахунки' : 'Accounts'}</span>
          </h2>
          <div className="flex items-center gap-2">
            {scopedAccounts.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  setAccTransferForm({
                    fromId: String(scopedAccounts[0]?.id || ''),
                    toId: String(scopedAccounts[1]?.id || ''),
                    amount: '',
                    targetAmount: '',
                    note: '',
                  });
                  setAccTransferOpen(true);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary-ink"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>{isUk ? 'Переказ' : 'Transfer'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingAccount(null);
                setAccountForm({
                  name: '',
                  kind: 'card',
                  currency: 'UAH',
                  initialBalance: '0',
                  icon: '💳',
                });
                setAccountModalOpen(true);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary-ink hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isUk ? 'Додати рахунок' : 'Add account'}</span>
            </button>
          </div>
        </div>

        {scopedAccounts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground shadow-xs">
            {isUk ? 'Поки немає рахунків у цьому контурі.' : 'No accounts in this view yet.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {scopedAccounts.map(acc => {
              const bal = getAccountBalance(acc.id);
              return (
                <div
                  key={acc.id}
                  className="rounded-2xl border border-border bg-card p-4 shadow-xs flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground truncate">
                      {acc.icon || '💳'} {acc.name}
                    </p>
                    <p className="text-lg font-bold font-mono tabular-nums text-foreground mt-1">
                      {formatMoney(bal, acc.currency, language)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAccount(acc);
                        setAccountForm({
                          name: acc.name,
                          kind: acc.kind,
                          currency: acc.currency,
                          initialBalance: String(acc.initialBalance),
                          icon: acc.icon || '💳',
                        });
                        setAccountModalOpen(true);
                      }}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        removeFinanceAccount(acc.id);
                        toast.success(isUk ? 'Рахунок видалено' : 'Account removed');
                      }}
                      className="p-1.5 rounded-lg text-rose-600/80 dark:text-rose-400/85 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/12 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Main 2-column grid: Transactions (left) + Budget Limits & Reserves (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Transactions List */}
        <section className="min-w-0 lg:col-span-7 rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-border">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-semibold text-foreground">
                {isUk ? 'Операції' : 'Transactions'}
              </h2>
              <span className="text-xs font-mono tabular-nums text-muted-foreground">
                {filteredTx.length}
              </span>
              {txPeriodFilterKey && (
                <button
                  type="button"
                  onClick={() => setTxPeriodFilterKey(null)}
                  className="inline-flex items-center gap-1 rounded-lg bg-accent border border-primary/25 px-2 py-0.5 text-[11px] font-medium text-accent-foreground"
                >
                  <span>{formatPeriodLabel(txPeriodFilterKey, periodGranularity, dateLocale, isUk)}</span>
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <div className="inline-flex rounded-xl border border-border bg-muted/50 p-0.5 text-xs">
              {(['all', 'expense', 'income'] as const).map(tp => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setTxTypeFilter(tp)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                    txTypeFilter === tp
                      ? tp === 'expense'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : tp === 'income'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-card text-foreground shadow-xs'
                      : tp === 'expense'
                        ? 'text-rose-600/80 dark:text-rose-400/80 hover:text-rose-600'
                        : tp === 'income'
                          ? 'text-emerald-600/80 dark:text-emerald-400/80 hover:text-emerald-600'
                          : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tp === 'all' ? (isUk ? 'Всі' : 'All') : tp === 'expense' ? (isUk ? 'Витрати' : 'Expenses') : (isUk ? 'Дохід' : 'Income')}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={txSearch}
                onChange={e => setTxSearch(e.target.value)}
                placeholder={isUk ? 'Пошук...' : 'Search...'}
                className="w-full rounded-lg border border-border bg-muted/60 pl-8 pr-2.5 py-1.5 text-xs text-foreground"
              />
            </div>

            <select
              value={txCatFilter}
              onChange={e => setTxCatFilter(e.target.value)}
              className="rounded-lg border border-border bg-muted/60 px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="all">{isUk ? 'Всі категорії' : 'All categories'}</option>
              {scopedCategories.map(c => (
                <option key={c.id} value={c.name}>
                  {c.emoji} {translateBuiltInCategory(c.name, t)}
                </option>
              ))}
            </select>

            <select
              value={txAccountFilter}
              onChange={e => setTxAccountFilter(e.target.value)}
              className="rounded-lg border border-border bg-muted/60 px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="all">{isUk ? 'Всі рахунки' : 'All accounts'}</option>
              {scopedAccounts.map(a => (
                <option key={a.id} value={String(a.id)}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          {visibleTx.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              {isUk ? 'Операцій за цим фільтром поки немає.' : 'No transactions match this filter.'}
            </div>
          ) : (
            <div className="divide-y divide-border">
              {visibleTx.map(tx => {
                const isInc = tx.type === 'income';
                const acc = financeAccounts.find(a => a.id === tx.accountId);
                return (
                  <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3 group">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isInc
                            ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                            : 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isInc ? <ArrowDownRight className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {tx.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground tabular-nums truncate">
                          {translateBuiltInCategory(tx.category, t)}
                          {acc ? ` · ${acc.name}` : ''}
                          {tx.date ? ` · ${tx.date}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-sm font-semibold tabular-nums ${
                          isInc
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isInc ? '+' : '−'}
                        {formatMoney(tx.amount, tx.currency || 'UAH', language)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditTx(tx)}
                        aria-label={isUk ? 'Редагувати операцію' : 'Edit transaction'}
                        className="p-1.5 rounded-md text-muted-foreground hover:text-foreground opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          removeTransaction(tx.id);
                          toast.success(isUk ? 'Видалено' : 'Deleted');
                        }}
                        aria-label={isUk ? 'Видалити операцію' : 'Delete transaction'}
                        className="p-1.5 rounded-md text-rose-600/80 dark:text-rose-400/85 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/12 opacity-100 md:opacity-75 md:group-hover:opacity-100 focus-visible:opacity-100 transition-all"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {filteredTx.length > 15 && (
            <button
              type="button"
              onClick={() => setShowAllTx(p => !p)}
              className="w-full rounded-xl border border-border py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60"
            >
              {showAllTx
                ? isUk ? 'Згорнути' : 'Show less'
                : isUk ? `Показати всі (${filteredTx.length})` : `Show all (${filteredTx.length})`}
            </button>
          )}
          </div>
        </section>

        {/* Right Column: Budget Limits + Savings Goals */}
        <div className="min-w-0 lg:col-span-5 space-y-5">
          {/* Category Budgets */}
          <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h2 className="text-sm sm:text-base font-semibold text-foreground">
                {isUk ? 'Місячні ліміти категорій' : 'Monthly budget limits'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingCat(null);
                  setCatForm({ name: '', emoji: '📦', limit: '', type: 'expense' });
                  setCatModalOpen(true);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary-ink hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isUk ? 'Категорія' : 'Category'}</span>
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              {scopedCategories
                .filter(c => (c.type || 'expense') === 'expense')
                .map(cat => {
                  const spent = spentForCategory(cat.name);
                  const pct = cat.limit > 0 ? Math.min(100, Math.round((spent / cat.limit) * 100)) : 0;
                  const exceeded = cat.limit > 0 && spent > cat.limit;
                  const nearLimit = cat.limit > 0 && !exceeded && pct >= 80;
                  return (
                    <div key={cat.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-medium text-foreground truncate">
                          {cat.emoji} {translateBuiltInCategory(cat.name, t)}
                        </span>
                        <div className="flex items-center gap-2 shrink-0 tabular-nums">
                          <span
                            className={
                              exceeded
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : nearLimit
                                  ? 'text-amber-600 dark:text-amber-400 font-medium'
                                  : 'text-muted-foreground'
                            }
                          >
                            {formatMoney(spent, 'UAH', language)}
                            {cat.limit > 0 ? ` / ${formatMoney(cat.limit, 'UAH', language)}` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCat(cat);
                              setCatForm({
                                name: cat.name,
                                emoji: cat.emoji || '📦',
                                limit: String(cat.limit || 0),
                                type: cat.type || 'expense',
                              });
                              setCatModalOpen(true);
                            }}
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      {cat.limit > 0 && (
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              exceeded
                                ? 'bg-rose-600 dark:bg-rose-500'
                                : nearLimit
                                  ? 'bg-amber-500'
                                  : 'bg-teal-600 dark:bg-teal-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </section>

          {/* Savings Goals / Cushion */}
          <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h2 className="text-sm sm:text-base font-semibold text-foreground flex items-center gap-2">
                <PiggyBank className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                <span>{isUk ? 'Резерви та скарбнички' : 'Reserves & savings goals'}</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingSavings(null);
                  setSavingsForm({ title: '', target: '', current: '0', kind: 'cushion', strategicGoalId: '' });
                  setSavingsModalOpen(true);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary-ink hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isUk ? 'Створити' : 'Add'}</span>
              </button>
            </div>
            <div className="p-4 sm:p-5">

            {scopedSavingsGoals.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {isUk
                  ? 'Створіть фінансову подушку або резерв під конкретну ціль.'
                  : 'Create an emergency cushion or goal reserve.'}
              </p>
            ) : (
              <div className="space-y-3">
                {scopedSavingsGoals.map(sg => {
                  const pct = sg.target > 0 ? Math.min(100, Math.round((sg.current / sg.target) * 100)) : 0;
                  return (
                    <div
                      key={sg.id}
                      className="rounded-xl border border-border p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-foreground truncate">
                          {sg.icon || '🏦'} {sg.title}
                        </span>
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                          {pct}%
                        </span>
                      </div>

                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
                      </div>

                      <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                        <span>
                          {formatMoney(sg.current, 'UAH', language)} / {formatMoney(sg.target, 'UAH', language)}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setFundTarget(sg);
                              setFundDirection('in');
                              setFundAmount('');
                            }}
                            className="text-primary-ink hover:underline font-medium"
                          >
                            {isUk ? 'Змінити баланс' : 'Adjust'}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeSavingsGoal(sg.id)}
                            className="rounded-md p-1 text-rose-600/80 dark:text-rose-400/85 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/12 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            </div>
          </section>
        </div>
      </div>

      {/* Modals */}
      <StatementImportModal isOpen={importOpen} onClose={() => setImportOpen(false)} />
      <AIAssistantModal isOpen={receiptOpen} onClose={() => setReceiptOpen(false)} initialTab="receipt" />

      {/* Transaction Create/Edit Modal */}
      <Modal
        isOpen={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        title={editingTx ? (isUk ? 'Редагувати операцію' : 'Edit transaction') : (isUk ? 'Нова операція' : 'New transaction')}
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {(['expense', 'income'] as const).map(tp => (
              <button
                key={tp}
                type="button"
                onClick={() => setTxForm(p => ({ ...p, type: tp }))}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 font-medium border transition-colors ${
                  txForm.type === tp
                    ? tp === 'expense'
                      ? 'border-rose-600 bg-rose-600 text-white shadow-xs'
                      : 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                    : tp === 'expense'
                      ? 'border-border text-rose-600/80 dark:text-rose-400/80 hover:bg-rose-500/10'
                      : 'border-border text-emerald-600/80 dark:text-emerald-400/80 hover:bg-emerald-500/10'
                }`}
              >
                {tp === 'expense' ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                <span>{tp === 'expense' ? (isUk ? 'Витрата' : 'Expense') : (isUk ? 'Дохід' : 'Income')}</span>
              </button>
            ))}
          </div>

          <input
            type="text"
            value={txForm.title}
            onChange={e => setTxForm(p => ({ ...p, title: e.target.value }))}
            placeholder={isUk ? 'Опис операції...' : 'Description...'}
            className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="0.01"
              value={txForm.amount}
              onChange={e => setTxForm(p => ({ ...p, amount: e.target.value }))}
              placeholder="0.00"
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground tabular-nums"
            />
            <select
              value={txForm.currency}
              onChange={e => setTxForm(p => ({ ...p, currency: e.target.value as CurrencyCode }))}
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            >
              {CURRENCIES.map(cur => (
                <option key={cur} value={cur}>
                  {cur} ({CURRENCY_META[cur].symbol})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={txForm.category}
              onChange={e => setTxForm(p => ({ ...p, category: e.target.value }))}
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            >
              <option value="">{isUk ? 'Оберіть категорію' : 'Select category'}</option>
              {scopedCategories
                .filter(c => (c.type || 'expense') === txForm.type)
                .map(c => (
                  <option key={c.id} value={c.name}>
                    {c.emoji} {translateBuiltInCategory(c.name, t)}
                  </option>
                ))}
            </select>

            <input
              type="date"
              value={txForm.date}
              onChange={e => setTxForm(p => ({ ...p, date: e.target.value }))}
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={txForm.accountId}
              onChange={e => {
                const nextAcc = scopedAccounts.find(a => String(a.id) === e.target.value);
                setTxForm(p => ({
                  ...p,
                  accountId: e.target.value,
                  currency: nextAcc ? nextAcc.currency : p.currency,
                }));
              }}
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            >
              <option value="">{isUk ? 'Без прив’язки до рахунку' : 'No account'}</option>
              {scopedAccounts.map(a => (
                <option key={a.id} value={String(a.id)}>
                  {a.name} ({a.currency})
                </option>
              ))}
            </select>

            <select
              value={txForm.goalId}
              onChange={e => setTxForm(p => ({ ...p, goalId: e.target.value }))}
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            >
              <option value="">{isUk ? 'Без прив’язки до цілі' : 'No linked goal'}</option>
              {scopedStrategicGoals.map(g => (
                <option key={g.id} value={String(g.id)}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTxModalOpen(false)}
              className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={saveTxModal}
              className="rounded-xl bg-primary text-primary-foreground px-4 py-2 text-sm font-medium"
            >
              {t('common.save')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Account Add/Edit Modal */}
      <Modal
        isOpen={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        title={editingAccount ? (isUk ? 'Редагувати рахунок' : 'Edit account') : (isUk ? 'Новий рахунок' : 'New account')}
      >
        <div className="space-y-3.5">
          <input
            type="text"
            value={accountForm.name}
            onChange={e => setAccountForm(p => ({ ...p, name: e.target.value }))}
            placeholder={isUk ? 'Наприклад: Основна картка' : 'e.g., Main Card'}
            className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={accountForm.kind}
              onChange={e => setAccountForm(p => ({ ...p, kind: e.target.value as FinanceAccount['kind'] }))}
              className="rounded-xl border border-border bg-card px-2.5 py-2 text-xs text-foreground"
            >
              <option value="card">{isUk ? 'Картка' : 'Card'}</option>
              <option value="cash">{isUk ? 'Готівка' : 'Cash'}</option>
              <option value="savings">{isUk ? 'Скарбничка' : 'Savings'}</option>
            </select>
            <select
              value={accountForm.currency}
              onChange={e => setAccountForm(p => ({ ...p, currency: e.target.value as CurrencyCode }))}
              className="rounded-xl border border-border bg-card px-2.5 py-2 text-xs text-foreground"
            >
              {CURRENCIES.map(cur => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              value={accountForm.initialBalance}
              onChange={e => setAccountForm(p => ({ ...p, initialBalance: e.target.value }))}
              placeholder={isUk ? 'Поч. баланс' : 'Initial'}
              className="rounded-xl border border-border bg-card px-2.5 py-2 text-xs text-foreground tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAccountModalOpen(false)}
              className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={saveAccountModal}
              className="rounded-xl bg-primary text-primary-foreground px-4 py-2 text-sm font-medium"
            >
              {t('common.save')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Transfer Between Accounts Modal */}
      <Modal
        isOpen={accTransferOpen}
        onClose={() => setAccTransferOpen(false)}
        title={isUk ? 'Переказ між рахунками' : 'Transfer between accounts'}
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={accTransferForm.fromId}
              onChange={e => setAccTransferForm(p => ({ ...p, fromId: e.target.value }))}
              className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground"
            >
              <option value="">{isUk ? 'З рахунку' : 'From'}</option>
              {scopedAccounts.map(a => (
                <option key={a.id} value={String(a.id)}>
                  {a.name} ({a.currency})
                </option>
              ))}
            </select>
            <select
              value={accTransferForm.toId}
              onChange={e => setAccTransferForm(p => ({ ...p, toId: e.target.value }))}
              className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground"
            >
              <option value="">{isUk ? 'На рахунок' : 'To'}</option>
              {scopedAccounts.map(a => (
                <option key={a.id} value={String(a.id)}>
                  {a.name} ({a.currency})
                </option>
              ))}
            </select>
          </div>

          <input
            type="number"
            step="0.01"
            value={accTransferForm.amount}
            onChange={e => setAccTransferForm(p => ({ ...p, amount: e.target.value }))}
            placeholder={isUk ? 'Сума списання' : 'Amount'}
            className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
          />
          <input
            type="number"
            step="0.01"
            value={accTransferForm.targetAmount}
            onChange={e => setAccTransferForm(p => ({ ...p, targetAmount: e.target.value }))}
            placeholder={isUk ? 'Сума зарахування (якщо інша валюта)' : 'Target amount (if different currency)'}
            className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAccTransferOpen(false)}
              className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={handleAccountTransfer}
              className="rounded-xl bg-primary text-primary-foreground px-4 py-2 text-sm font-medium"
            >
              {isUk ? 'Переказати' : 'Transfer'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Budget Category Modal */}
      <Modal
        isOpen={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? (isUk ? 'Редагувати категорію' : 'Edit category') : (isUk ? 'Нова категорія' : 'New category')}
      >
        <div className="space-y-3.5">
          <div className="flex gap-2">
            <input
              type="text"
              value={catForm.emoji}
              onChange={e => setCatForm(p => ({ ...p, emoji: e.target.value }))}
              className="w-14 text-center rounded-xl border border-border bg-card px-2 py-2 text-base"
            />
            <input
              type="text"
              value={catForm.name}
              onChange={e => setCatForm(p => ({ ...p, name: e.target.value }))}
              placeholder={isUk ? 'Назва категорії' : 'Category name'}
              className="flex-1 rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </div>
          <input
            type="number"
            value={catForm.limit}
            onChange={e => setCatForm(p => ({ ...p, limit: e.target.value }))}
            placeholder={isUk ? 'Місячний ліміт (UAH, 0 = без ліміту)' : 'Monthly limit (0 = no limit)'}
            className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
          />
          <div className="flex justify-between gap-2 pt-2">
            {editingCat ? (
              <button
                type="button"
                onClick={() => {
                  removeBudgetCategory(editingCat.id);
                  setCatModalOpen(false);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/12 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t('common.delete')}</span>
              </button>
            ) : <span />}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={saveCatModal}
                className="rounded-xl bg-primary text-primary-foreground px-4 py-2 text-sm font-medium"
              >
                {t('common.save')}
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Savings Goal Create Modal */}
      <Modal
        isOpen={savingsModalOpen}
        onClose={() => setSavingsModalOpen(false)}
        title={isUk ? 'Новий резерв / скарбничка' : 'New reserve / savings goal'}
      >
        <div className="space-y-3.5">
          <input
            type="text"
            value={savingsForm.title}
            onChange={e => setSavingsForm(p => ({ ...p, title: e.target.value }))}
            placeholder={isUk ? 'Наприклад: Подушка безпеки' : 'e.g., Emergency Cushion'}
            className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
          />
          <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
            <input
              type="number"
              value={savingsForm.target}
              onChange={e => setSavingsForm(p => ({ ...p, target: e.target.value }))}
              placeholder={isUk ? 'Ціль (UAH)' : 'Target (UAH)'}
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
            <input
              type="number"
              value={savingsForm.current}
              onChange={e => setSavingsForm(p => ({ ...p, current: e.target.value }))}
              placeholder={isUk ? 'Вже відкладено' : 'Current'}
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </div>
          <select
            value={savingsForm.kind}
            onChange={e => setSavingsForm(p => ({ ...p, kind: e.target.value as SavingsGoal['kind'] }))}
            className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
          >
            <option value="cushion">{isUk ? 'Фінансова подушка' : 'Emergency cushion'}</option>
            <option value="reserve">{isUk ? 'Резерв під ціль або задачу' : 'Goal reserve'}</option>
            <option value="piggybank">{isUk ? 'Скарбничка' : 'Savings goal'}</option>
          </select>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSavingsModalOpen(false)}
              className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={saveSavingsModal}
              className="rounded-xl bg-primary text-primary-foreground px-4 py-2 text-sm font-medium"
            >
              {t('common.save')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Adjust Savings Reserve Modal */}
      <Modal
        isOpen={Boolean(fundTarget)}
        onClose={() => setFundTarget(null)}
        title={fundTarget?.title || ''}
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setFundDirection('in')}
              className={`rounded-xl py-2 font-medium border transition-colors ${
                fundDirection === 'in'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-border text-emerald-600/80 dark:text-emerald-400/80 hover:bg-emerald-500/10'
              }`}
            >
              {isUk ? 'Поповнити' : 'Deposit'}
            </button>
            <button
              type="button"
              onClick={() => setFundDirection('out')}
              className={`rounded-xl py-2 font-medium border transition-colors ${
                fundDirection === 'out'
                  ? 'border-rose-600 bg-rose-600 text-white'
                  : 'border-border text-rose-600/80 dark:text-rose-400/80 hover:bg-rose-500/10'
              }`}
            >
              {isUk ? 'Вивести' : 'Withdraw'}
            </button>
          </div>
          <input
            type="number"
            value={fundAmount}
            onChange={e => setFundAmount(e.target.value)}
            placeholder={isUk ? 'Сума (UAH)' : 'Amount (UAH)'}
            className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFundTarget(null)}
              className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={handleFundTransfer}
              className="rounded-xl bg-primary text-primary-foreground px-4 py-2 text-sm font-medium"
            >
              {isUk ? 'Підтвердити' : 'Confirm'}
            </button>
          </div>
        </div>
      </Modal>

      {/* AI Budget Optimization Modal */}
      <Modal
        isOpen={aiFinOpen}
        onClose={() => setAiFinOpen(false)}
        title={isUk ? 'ШІ-оптимізація бюджету' : 'AI budget optimization'}
      >
        <div className="space-y-4">
          {aiFinLoading && (
            <div className="py-10 text-center space-y-2">
              <Loader2 className="h-6 w-6 animate-spin text-primary-ink mx-auto" />
              <p className="text-xs text-muted-foreground">
                {isUk ? 'Аналізуємо операції та ліміти...' : 'Analyzing transactions and limits...'}
              </p>
            </div>
          )}

          <AiErrorCallout
            error={aiFinError as string | Error | null}
            onRetry={grant => void runAiBudgetAdvice(grant)}
          />

          {aiFinResult && (
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
              <p className="text-sm text-foreground leading-relaxed">
                {aiFinResult.summary}
              </p>

              {aiFinResult.tips.length > 0 && (
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {aiFinResult.tips.map((tip, i) => (
                    <li key={i}>• {tip}</li>
                  ))}
                </ul>
              )}

              {aiFinResult.limitSuggestions.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-foreground">
                    {isUk ? 'Рекомендовані корекції лімітів' : 'Suggested limit adjustments'}
                  </p>
                  {aiFinResult.limitSuggestions.map(sug => (
                    <div
                      key={sug.categoryId}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 rounded-xl border border-border p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground">
                          {sug.categoryName}: {formatMoney(sug.currentLimit, 'UAH', language)} →{' '}
                          {formatMoney(sug.recommendedLimit, 'UAH', language)}
                        </p>
                        <p className="text-muted-foreground mt-0.5">{sug.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const cat = budgetCategories.find(c => c.id === sug.categoryId);
                          if (cat) {
                            updateBudgetCategory({ ...cat, limit: sug.recommendedLimit });
                            toast.success(isUk ? 'Ліміт оновлено' : 'Limit updated');
                          }
                        }}
                        className="rounded-lg bg-primary text-primary-foreground px-2.5 py-1.5 font-medium shrink-0 self-start sm:self-auto inline-flex items-center gap-1"
                      >
                        <Check className="h-3 w-3" />
                        <span>{isUk ? 'Застосувати' : 'Apply'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
