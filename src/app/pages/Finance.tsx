import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  CreditCard,
  FileSpreadsheet,
  Landmark,
  Loader2,
  Pencil,
  PiggyBank,
  Plus,
  Receipt,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { AIAssistantModal } from '../components/AIAssistantModal';
import { AiErrorCallout } from '../components/AiErrorCallout';
import { EvolutionHint } from '../components/EvolutionHint';
import { Modal } from '../components/Modal';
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
import { buildFopDeadlineLabels, translateBuiltInCategory } from '../i18n/helpers';
import { generateFinanceOptimization, type FinanceOptimizationResult } from '../ai/nexosAi';
import { toDateStr } from '../utils/date';
import { isModuleEnabled } from '../utils/evolution';
import {
  FOP_TAX_CATEGORY,
  calculateFopSummary,
  computeTotalCashUah,
  generateFopTaxDeadlines,
  getAccountScope,
  getDefaultFopConfig,
  getSavingsGoalScope,
  getTransactionScope,
  matchesCategoryScope,
  normalizeFopConfig,
  type FopConfig,
  type FopGroup,
  type WorkspaceMode,
} from '../utils/fop';

const CURRENCIES: CurrencyCode[] = ['UAH', 'USD', 'EUR', 'PLN', 'GBP'];

export function Finance() {
  const { t, language, dateLocale } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isUk = language === 'uk';
  const todayStr = toDateStr();
  const currentMonthPrefix = todayStr.slice(0, 7);

  const {
    evolution,
    activateEvolutionModule,
    userProfile,
    updateUserProfile,
    setEntrepreneurshipEnabled,
    toggleFopDeadline,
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
    ensureBudgetCategory,
    updateBudgetCategory,
    removeBudgetCategory,
    openAiAssistant,
  } = useAppContext();

  const financeEnabled = isModuleEnabled(evolution, 'finance');
  const fopConfig = userProfile.fopConfig;
  const fopEnabled = Boolean(fopConfig?.enabled);

  // Contour defaults to 'personal'; FOP contour only visible when opt-in fopEnabled === true
  const [contour, setContour] = useState<WorkspaceMode>('personal');
  const activeContour: WorkspaceMode = fopEnabled ? contour : 'personal';

  useEffect(() => {
    if (searchParams.get('fop') === '1') {
      if (!fopEnabled) setEntrepreneurshipEnabled(true);
      setContour('fop');
      searchParams.delete('fop');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, fopEnabled, setEntrepreneurshipEnabled]);

  // Modals
  const [importOpen, setImportOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);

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
    isFopIncome: false,
    isTaxPayment: false,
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

  // FOP Settings Modal
  const [fopModalOpen, setFopModalOpen] = useState(false);
  const [fopDraft, setFopDraft] = useState<FopConfig>(() => normalizeFopConfig(fopConfig));

  // AI Finance Optimization Modal
  const [aiFinOpen, setAiFinOpen] = useState(false);
  const [aiFinLoading, setAiFinLoading] = useState(false);
  const [aiFinError, setAiFinError] = useState<unknown>(null);
  const [aiFinResult, setAiFinResult] = useState<FinanceOptimizationResult | null>(null);

  // Filters for transaction list
  const [txSearch, setTxSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [txCatFilter, setTxCatFilter] = useState('all');
  const [txAccountFilter, setTxAccountFilter] = useState('all');
  const [showAllTx, setShowAllTx] = useState(false);

  // Scoped datasets
  const scopedAccounts = useMemo(
    () => financeAccounts.filter(acc => getAccountScope(acc) === activeContour),
    [financeAccounts, activeContour]
  );

  const scopedTransactions = useMemo(
    () => transactions.filter(tx => getTransactionScope(tx, financeAccounts) === activeContour),
    [transactions, financeAccounts, activeContour]
  );

  const scopedSavingsGoals = useMemo(
    () => savingsGoals.filter(g => getSavingsGoalScope(g) === activeContour),
    [savingsGoals, activeContour]
  );

  const scopedCategories = useMemo(
    () => budgetCategories.filter(c => matchesCategoryScope(c, activeContour)),
    [budgetCategories, activeContour]
  );

  const monthOperatingUah = useMemo(
    () =>
      scopedTransactions.filter(
        tx =>
          !isInternalTransfer(tx) &&
          (tx.currency || 'UAH') === 'UAH' &&
          (tx.date || '').startsWith(currentMonthPrefix)
      ),
    [scopedTransactions, currentMonthPrefix]
  );

  const monthIncome = monthOperatingUah
    .filter(t => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const monthExpenses = monthOperatingUah
    .filter(t => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
  const monthNet = monthIncome - monthExpenses;
  const totalCashUah = useMemo(
    () => computeTotalCashUah(transactions, financeAccounts, fopConfig?.fxRates, activeContour),
    [transactions, financeAccounts, fopConfig?.fxRates, activeContour]
  );

  const filteredTx = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return scopedTransactions
      .filter(tx => {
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
  }, [scopedTransactions, txTypeFilter, txCatFilter, txAccountFilter, txSearch]);

  const visibleTx = showAllTx ? filteredTx : filteredTx.slice(0, 15);

  const fopSummary = useMemo(
    () =>
      fopEnabled
        ? calculateFopSummary(transactions, financeAccounts, fopConfig, new Date(`${todayStr}T12:00:00`))
        : null,
    [fopEnabled, transactions, financeAccounts, fopConfig, todayStr]
  );

  const upcomingFopDeadlines = useMemo(() => {
    if (!fopEnabled) return [];
    const labels = buildFopDeadlineLabels(t, dateLocale);
    return generateFopTaxDeadlines(
      normalizeFopConfig(fopConfig),
      new Date().getFullYear(),
      labels,
      userProfile.completedFopDeadlines || []
    ).filter(d => d.date >= todayStr || !d.completed).slice(0, 5);
  }, [fopEnabled, fopConfig, userProfile.completedFopDeadlines, t, dateLocale, todayStr]);

  const spentForCategory = (catName: string) =>
    monthOperatingUah
      .filter(tx => tx.type === 'expense' && tx.category === catName)
      .reduce((s, tx) => s + tx.amount, 0);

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
      isFopIncome: activeContour === 'fop',
      isTaxPayment: false,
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
      isFopIncome: Boolean(tx.isFopIncome),
      isTaxPayment: Boolean(tx.isTaxPayment),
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
      scope: activeContour,
      isFopIncome: activeContour === 'fop' && txForm.type === 'income' ? txForm.isFopIncome : false,
      isTaxPayment: activeContour === 'fop' && txForm.type === 'expense' ? txForm.isTaxPayment : false,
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
        scope: activeContour,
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
        scope: activeContour,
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
        color: '#2563eb',
        kind: savingsForm.kind,
        scope: activeContour,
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
      transferSavingsFunds('balance', fundTarget.id, amt, undefined, activeContour);
    } else {
      transferSavingsFunds(fundTarget.id, 'balance', amt, undefined, activeContour);
    }
    setFundTarget(null);
    setFundAmount('');
    toast.success(isUk ? 'Операцію з резервом виконано' : 'Reserve updated');
  };

  const runAiBudgetAdvice = async () => {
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
        fopSummary: activeContour === 'fop' ? fopSummary : null,
      });
      setAiFinResult(res);
    } catch (err) {
      setAiFinError(err);
    } finally {
      setAiFinLoading(false);
    }
  };

  const saveFopModal = () => {
    if (fopDraft.enabled) {
      ensureBudgetCategory(FOP_TAX_CATEGORY, 'expense', '🧾', 0, 'fop');
    }
    updateUserProfile({ fopConfig: normalizeFopConfig(fopDraft) });
    if (!fopDraft.enabled) setContour('personal');
    setFopModalOpen(false);
    toast.success(isUk ? 'Налаштування ФОП збережено' : 'Business settings saved');
  };

  if (!financeEnabled) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('nav.finance')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isUk
              ? 'Особисті рахунки, бюджет, резерви та опціональний контур ФОП'
              : 'Personal accounts, budgets, reserves, and optional business tracking'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <Wallet className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {isUk ? 'Етап «Менеджер ресурсів»: Фінанси' : 'Resource Manager Stage: Finance'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                {isUk
                  ? 'Цей розділ відкривається на Рівні 3, коли ви вже організували день і цілі. Але ви можете активувати його достроково прямо зараз.'
                  : 'This module unlocks naturally at Level 3 after your daily rhythm and goals, or you can activate it right now.'}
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium"
            >
              <Wallet className="h-4 w-4" />
              <span>{isUk ? 'Активувати достроково' : 'Activate early'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/evolution')}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {isUk ? 'Мапа еволюції' : 'Evolution map'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('nav.finance')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {activeContour === 'fop'
              ? isUk
                ? 'Ізольований контур підприємця: дохід, ліміти та податки ФОП'
                : 'Isolated business contour: revenue, annual limits, and tax reserve'
              : isUk
              ? 'Особисті рахунки, операції, місячні ліміти та фінансова подушка'
              : 'Personal accounts, cashflow, monthly limits, and emergency cushion'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {fopEnabled && (
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
              <button
                type="button"
                onClick={() => setContour('personal')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  activeContour === 'personal'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {isUk ? 'Особисті' : 'Personal'}
              </button>
              <button
                type="button"
                onClick={() => setContour('fop')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  activeContour === 'fop'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {isUk ? 'ФОП' : 'Business (FOP)'}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 py-2 text-xs font-medium whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>{isUk ? 'Імпорт CSV' : 'Import CSV'}</span>
          </button>

          <button
            type="button"
            onClick={() => setReceiptOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 py-2 text-xs font-medium whitespace-nowrap"
          >
            <Receipt className="h-3.5 w-3.5" />
            <span>{isUk ? 'Чек по фото' : 'Scan receipt'}</span>
          </button>

          <button
            type="button"
            onClick={() => openAiAssistant({ tab: 'co-plan', focus: 'finance' })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-100/70 text-blue-700 dark:text-blue-300 px-3 py-2 text-xs font-medium whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{isUk ? 'Фінплан з ШІ' : 'Finance co-plan'}</span>
          </button>

          <button
            type="button"
            onClick={() => void runAiBudgetAdvice()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 py-2 text-xs font-medium whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span>{isUk ? 'ШІ-аналіз' : 'AI review'}</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateTx()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-sm font-medium whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{isUk ? 'Операція' : 'Transaction'}</span>
          </button>
        </div>
      </div>

      <EvolutionHint
        hintId="hint_finance_personal_first"
        title={isUk ? 'Ясність особистого бюджету без зайвого шуму' : 'Personal budget clarity first'}
        description={
          isUk
            ? 'Спочатку відстежуйте особисті рахунки, щомісячні ліміти та подушку безпеки. Якщо ви підприємець — окремий контур ФОП вмикається внизу сторінки.'
            : 'Track personal accounts, monthly limits, and reserves calmly. Need business tax tracking? Enable the separate FOP contour below.'
        }
      />

      {/* Top 4 Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isUk ? 'На рахунках (UAH екв.)' : 'Accounts total (UAH)'}
          </p>
          <p className="mt-1.5 text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatMoney(totalCashUah, 'UAH', language)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isUk ? 'Дохід за місяць' : 'Monthly income'}
          </p>
          <p className="mt-1.5 text-xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            +{formatMoney(monthIncome, 'UAH', language)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isUk ? 'Витрати за місяць' : 'Monthly expenses'}
          </p>
          <p className="mt-1.5 text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            −{formatMoney(monthExpenses, 'UAH', language)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isUk ? 'Чистий потік (місяць)' : 'Net cashflow (month)'}
          </p>
          <p
            className={`mt-1.5 text-xl font-semibold tabular-nums ${
              monthNet >= 0 ? 'text-blue-600 dark:text-blue-400' : 'text-red-600 dark:text-red-400'
            }`}
          >
            {monthNet >= 0 ? '+' : ''}
            {formatMoney(monthNet, 'UAH', language)}
          </p>
        </div>
      </div>

      {/* Dedicated FOP Summary Panel (ONLY when fopEnabled && activeContour === 'fop') */}
      {fopEnabled && activeContour === 'fop' && fopSummary && (
        <section className="rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {isUk ? `ФОП ${fopSummary.group} група · Податковий огляд` : `FOP Group ${fopSummary.group} · Tax overview`}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {isUk ? 'Дохід за рік (YTD):' : 'YTD revenue:'} {formatMoney(fopSummary.ytdFopIncomeUah, 'UAH', language)} ·{' '}
                {isUk ? 'Використано ліміту:' : 'Limit used:'} {fopSummary.limitUsedPct}%
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  ensureBudgetCategory(FOP_TAX_CATEGORY, 'expense', '🧾', 0, 'fop');
                  openCreateTx({
                    title: isUk ? 'Сплата податків ФОП' : 'FOP tax payment',
                    amount:
                      fopSummary.taxReserveRemainingUah > 0
                        ? String(Math.round(fopSummary.taxReserveRemainingUah))
                        : String(Math.round(fopSummary.monthTotalTaxUah)),
                    type: 'expense',
                    category: FOP_TAX_CATEGORY,
                    isTaxPayment: true,
                    isFopIncome: false,
                  });
                }}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 text-xs font-medium"
              >
                {isUk ? 'Сплатити податок' : 'Log tax payment'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFopDraft(normalizeFopConfig(fopConfig));
                  setFopModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{isUk ? 'Параметри ФОП' : 'FOP settings'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  fopSummary.limitStatus === 'danger'
                    ? 'bg-red-600'
                    : fopSummary.limitStatus === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-blue-600'
                }`}
                style={{ width: `${Math.min(100, fopSummary.limitUsedPct)}%` }}
              />
            </div>
            <div className="flex flex-wrap justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>
                {isUk ? 'Залишок річного ліміту:' : 'Remaining annual limit:'}{' '}
                {formatMoney(fopSummary.limitRemainingUah, 'UAH', language)}
              </span>
              <span>
                {isUk ? 'Податковий резерв до сплати:' : 'Tax reserve due:'}{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {formatMoney(fopSummary.taxReserveRemainingUah, 'UAH', language)}
                </strong>
              </span>
            </div>
          </div>

          {upcomingFopDeadlines.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <CalendarClock className="h-3.5 w-3.5" />
                <span>{isUk ? 'Найближчі податкові дедлайни' : 'Upcoming tax deadlines'}</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {upcomingFopDeadlines.map(d => (
                  <button
                    key={d.deadlineKey}
                    type="button"
                    onClick={() => toggleFopDeadline(d.deadlineKey)}
                    className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    {d.completed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <p className={`text-xs font-medium ${d.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}>
                        {d.title}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">{d.date} · {d.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Accounts Row */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>{isUk ? 'Рахунки' : 'Accounts'}</span>
          </h2>
          <div className="flex items-center gap-2">
            {financeAccounts.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  setAccTransferForm({
                    fromId: String(scopedAccounts[0]?.id || financeAccounts[0]?.id || ''),
                    toId: String(scopedAccounts[1]?.id || financeAccounts[1]?.id || ''),
                    amount: '',
                    targetAmount: '',
                    note: '',
                  });
                  setAccTransferOpen(true);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600"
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
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isUk ? 'Додати рахунок' : 'Add account'}</span>
            </button>
          </div>
        </div>

        {scopedAccounts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-sm text-slate-500 dark:text-slate-400">
            {isUk ? 'Поки немає рахунків у цьому контурі.' : 'No accounts in this view yet.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {scopedAccounts.map(acc => {
              const bal = getAccountBalance(acc.id);
              return (
                <div
                  key={acc.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {acc.icon || '💳'} {acc.name}
                    </p>
                    <p className="text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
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
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        removeFinanceAccount(acc.id);
                        toast.success(isUk ? 'Рахунок видалено' : 'Account removed');
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500"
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
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isUk ? `Операції (${filteredTx.length})` : `Transactions (${filteredTx.length})`}
            </h2>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 text-xs">
              {(['all', 'expense', 'income'] as const).map(tp => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setTxTypeFilter(tp)}
                  className={`px-2.5 py-1 rounded-md font-medium ${
                    txTypeFilter === tp
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {tp === 'all' ? (isUk ? 'Всі' : 'All') : tp === 'expense' ? (isUk ? 'Витрати' : 'Expenses') : (isUk ? 'Дохід' : 'Income')}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={txSearch}
                onChange={e => setTxSearch(e.target.value)}
                placeholder={isUk ? 'Пошук...' : 'Search...'}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100"
              />
            </div>

            <select
              value={txCatFilter}
              onChange={e => setTxCatFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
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
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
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
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {isUk ? 'Операцій за цим фільтром поки немає.' : 'No transactions match this filter.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleTx.map(tx => {
                const isInc = tx.type === 'income';
                const acc = financeAccounts.find(a => a.id === tx.accountId);
                return (
                  <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3 group">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isInc
                            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {isInc ? <ArrowDownRight className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {tx.title}
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums truncate">
                          {translateBuiltInCategory(tx.category, t)}
                          {acc ? ` · ${acc.name}` : ''}
                          {tx.date ? ` · ${tx.date}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-sm font-semibold tabular-nums ${
                          isInc ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {isInc ? '+' : '−'}
                        {formatMoney(tx.amount, tx.currency || 'UAH', language)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditTx(tx)}
                        className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          removeTransaction(tx.id);
                          toast.success(isUk ? 'Видалено' : 'Deleted');
                        }}
                        className="p-1 text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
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
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {showAllTx
                ? isUk ? 'Згорнути' : 'Show less'
                : isUk ? `Показати всі (${filteredTx.length})` : `Show all (${filteredTx.length})`}
            </button>
          )}
        </section>

        {/* Right Column: Budget Limits + Savings Goals */}
        <div className="lg:col-span-5 space-y-5">
          {/* Category Budgets */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isUk ? 'Місячні ліміти категорій' : 'Monthly budget limits'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingCat(null);
                  setCatForm({ name: '', emoji: '📦', limit: '', type: 'expense' });
                  setCatModalOpen(true);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isUk ? 'Категорія' : 'Category'}</span>
              </button>
            </div>

            <div className="space-y-3">
              {scopedCategories
                .filter(c => (c.type || 'expense') === 'expense')
                .map(cat => {
                  const spent = spentForCategory(cat.name);
                  const pct = cat.limit > 0 ? Math.min(100, Math.round((spent / cat.limit) * 100)) : 0;
                  const exceeded = cat.limit > 0 && spent > cat.limit;
                  return (
                    <div key={cat.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          {cat.emoji} {translateBuiltInCategory(cat.name, t)}
                        </span>
                        <div className="flex items-center gap-2 shrink-0 tabular-nums">
                          <span className={exceeded ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-slate-500 dark:text-slate-400'}>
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
                            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      {cat.limit > 0 && (
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              exceeded ? 'bg-red-600' : 'bg-blue-600'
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
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <PiggyBank className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>{isUk ? 'Резерви та скарбнички' : 'Reserves & savings goals'}</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingSavings(null);
                  setSavingsForm({ title: '', target: '', current: '0', kind: 'cushion', strategicGoalId: '' });
                  setSavingsModalOpen(true);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isUk ? 'Створити' : 'Add'}</span>
              </button>
            </div>

            {scopedSavingsGoals.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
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
                      className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {sg.icon || '🏦'} {sg.title}
                        </span>
                        <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums shrink-0">
                          {pct}%
                        </span>
                      </div>

                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${pct}%` }} />
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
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
                            className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                          >
                            {isUk ? 'Змінити баланс' : 'Adjust'}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeSavingsGoal(sg.id)}
                            className="text-slate-400 hover:text-red-500"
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
          </section>
        </div>
      </div>

      {/* Quiet Opt-in FOP Toggle Card at Bottom */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Building2 className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {isUk ? 'Режим підприємництва (ФОП)' : 'Entrepreneurship / Business Mode (FOP)'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {fopEnabled
                ? isUk
                  ? 'Окремий облік доходу ФОП, лімітів та податкових дедлайнів увімкнено.'
                  : 'Separate business income, limits, and tax deadlines enabled.'
                : isUk
                ? 'Опціональний контур для українських ФОП: облік ліміту, ЄП/ВЗ/ЄСВ та дедлайнів окремо від особистих грошей.'
                : 'Optional module for Ukrainian sole proprietors (FOP) kept separate from personal finances.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {fopEnabled && (
            <button
              type="button"
              onClick={() => {
                setFopDraft(normalizeFopConfig(fopConfig));
                setFopModalOpen(true);
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              {isUk ? 'Налаштувати' : 'Configure'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const next = !fopEnabled;
              setEntrepreneurshipEnabled(next);
              setContour(next ? 'fop' : 'personal');
              toast.success(
                next
                  ? isUk ? 'Режим ФОП увімкнено' : 'FOP mode enabled'
                  : isUk ? 'Режим ФОП вимкнено (дані збережені)' : 'FOP mode disabled'
              );
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              fopEnabled
                ? 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {fopEnabled ? (isUk ? 'Вимкнути ФОП' : 'Disable FOP') : (isUk ? 'Увімкнути ФОП' : 'Enable FOP')}
          </button>
        </div>
      </section>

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
                className={`rounded-xl py-2 font-medium border ${
                  txForm.type === tp
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {tp === 'expense' ? (isUk ? 'Витрата' : 'Expense') : (isUk ? 'Дохід' : 'Income')}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={txForm.title}
            onChange={e => setTxForm(p => ({ ...p, title: e.target.value }))}
            placeholder={isUk ? 'Опис операції...' : 'Description...'}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="0.01"
              value={txForm.amount}
              onChange={e => setTxForm(p => ({ ...p, amount: e.target.value }))}
              placeholder="0.00"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums"
            />
            <select
              value={txForm.currency}
              onChange={e => setTxForm(p => ({ ...p, currency: e.target.value as CurrencyCode }))}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {CURRENCIES.map(cur => (
                <option key={cur} value={cur}>
                  {cur} ({CURRENCY_META[cur].symbol})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={txForm.category}
              onChange={e => setTxForm(p => ({ ...p, category: e.target.value }))}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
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
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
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
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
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
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="">{isUk ? 'Без прив’язки до цілі' : 'No linked goal'}</option>
              {strategicGoals.map(g => (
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
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={saveTxModal}
              className="rounded-xl bg-blue-600 text-white px-4 py-2 text-sm font-medium"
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
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          />
          <div className="grid grid-cols-3 gap-2">
            <select
              value={accountForm.kind}
              onChange={e => setAccountForm(p => ({ ...p, kind: e.target.value as FinanceAccount['kind'] }))}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="card">{isUk ? 'Картка' : 'Card'}</option>
              <option value="cash">{isUk ? 'Готівка' : 'Cash'}</option>
              <option value="savings">{isUk ? 'Скарбничка' : 'Savings'}</option>
            </select>
            <select
              value={accountForm.currency}
              onChange={e => setAccountForm(p => ({ ...p, currency: e.target.value as CurrencyCode }))}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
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
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAccountModalOpen(false)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={saveAccountModal}
              className="rounded-xl bg-blue-600 text-white px-4 py-2 text-sm font-medium"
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
          <div className="grid grid-cols-2 gap-2">
            <select
              value={accTransferForm.fromId}
              onChange={e => setAccTransferForm(p => ({ ...p, fromId: e.target.value }))}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="">{isUk ? 'З рахунку' : 'From'}</option>
              {financeAccounts.map(a => (
                <option key={a.id} value={String(a.id)}>
                  {a.name} ({a.currency})
                </option>
              ))}
            </select>
            <select
              value={accTransferForm.toId}
              onChange={e => setAccTransferForm(p => ({ ...p, toId: e.target.value }))}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="">{isUk ? 'На рахунок' : 'To'}</option>
              {financeAccounts.map(a => (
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
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          />
          <input
            type="number"
            step="0.01"
            value={accTransferForm.targetAmount}
            onChange={e => setAccTransferForm(p => ({ ...p, targetAmount: e.target.value }))}
            placeholder={isUk ? 'Сума зарахування (якщо інша валюта)' : 'Target amount (if different currency)'}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAccTransferOpen(false)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={handleAccountTransfer}
              className="rounded-xl bg-blue-600 text-white px-4 py-2 text-sm font-medium"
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
              className="w-14 text-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-2 text-base"
            />
            <input
              type="text"
              value={catForm.name}
              onChange={e => setCatForm(p => ({ ...p, name: e.target.value }))}
              placeholder={isUk ? 'Назва категорії' : 'Category name'}
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <input
            type="number"
            value={catForm.limit}
            onChange={e => setCatForm(p => ({ ...p, limit: e.target.value }))}
            placeholder={isUk ? 'Місячний ліміт (UAH, 0 = без ліміту)' : 'Monthly limit (0 = no limit)'}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          />
          <div className="flex justify-between gap-2 pt-2">
            {editingCat ? (
              <button
                type="button"
                onClick={() => {
                  removeBudgetCategory(editingCat.id);
                  setCatModalOpen(false);
                }}
                className="text-xs font-medium text-red-600 hover:underline"
              >
                {t('common.delete')}
              </button>
            ) : <span />}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={saveCatModal}
                className="rounded-xl bg-blue-600 text-white px-4 py-2 text-sm font-medium"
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
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              value={savingsForm.target}
              onChange={e => setSavingsForm(p => ({ ...p, target: e.target.value }))}
              placeholder={isUk ? 'Ціль (UAH)' : 'Target (UAH)'}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <input
              type="number"
              value={savingsForm.current}
              onChange={e => setSavingsForm(p => ({ ...p, current: e.target.value }))}
              placeholder={isUk ? 'Вже відкладено' : 'Current'}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <select
            value={savingsForm.kind}
            onChange={e => setSavingsForm(p => ({ ...p, kind: e.target.value as SavingsGoal['kind'] }))}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="cushion">{isUk ? 'Фінансова подушка' : 'Emergency cushion'}</option>
            <option value="reserve">{isUk ? 'Резерв під задачу / податки' : 'Reserve'}</option>
            <option value="piggybank">{isUk ? 'Скарбничка' : 'Savings goal'}</option>
          </select>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSavingsModalOpen(false)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={saveSavingsModal}
              className="rounded-xl bg-blue-600 text-white px-4 py-2 text-sm font-medium"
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
              className={`rounded-xl py-2 font-medium border ${
                fundDirection === 'in'
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {isUk ? 'Поповнити' : 'Deposit'}
            </button>
            <button
              type="button"
              onClick={() => setFundDirection('out')}
              className={`rounded-xl py-2 font-medium border ${
                fundDirection === 'out'
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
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
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFundTarget(null)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={handleFundTransfer}
              className="rounded-xl bg-blue-600 text-white px-4 py-2 text-sm font-medium"
            >
              {isUk ? 'Підтвердити' : 'Confirm'}
            </button>
          </div>
        </div>
      </Modal>

      {/* FOP Settings Modal */}
      <Modal
        isOpen={fopModalOpen}
        onClose={() => setFopModalOpen(false)}
        title={isUk ? 'Налаштування контуру ФОП' : 'FOP Business Settings'}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {isUk ? 'Група ФОП' : 'FOP Group'}
            </label>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {([1, 2, 3] as FopGroup[]).map(grp => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setFopDraft({ ...getDefaultFopConfig(grp), fxRates: fopDraft.fxRates })}
                  className={`rounded-xl py-2 font-medium border ${
                    fopDraft.group === grp
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {grp} {isUk ? 'група' : 'Group'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">{isUk ? 'ЄП (%)' : 'Single tax (%)'}</label>
              <input
                type="number"
                step="0.1"
                value={fopDraft.singleTaxRatePct}
                onChange={e => setFopDraft(p => ({ ...p, singleTaxRatePct: Number(e.target.value) || 0 }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">{isUk ? 'ВЗ (%)' : 'Military levy (%)'}</label>
              <input
                type="number"
                step="0.1"
                value={fopDraft.militaryLevyPct}
                onChange={e => setFopDraft(p => ({ ...p, militaryLevyPct: Number(e.target.value) || 0 }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">{isUk ? 'ЄСВ / міс. (UAH)' : 'ESV / month'}</label>
              <input
                type="number"
                value={fopDraft.monthlyEsvUah}
                onChange={e => setFopDraft(p => ({ ...p, monthlyEsvUah: Number(e.target.value) || 0 }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">{isUk ? 'Річний ліміт (UAH)' : 'Annual limit'}</label>
              <input
                type="number"
                value={fopDraft.annualLimitUah}
                onChange={e => setFopDraft(p => ({ ...p, annualLimitUah: Number(e.target.value) || 0 }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={fopDraft.showTaxDeadlines !== false}
              onChange={e => setFopDraft(p => ({ ...p, showTaxDeadlines: e.target.checked }))}
              className="rounded text-blue-600"
            />
            <span>{isUk ? 'Показувати податкові дедлайни у Планері' : 'Show tax deadlines in Planner'}</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFopModalOpen(false)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={saveFopModal}
              className="rounded-xl bg-blue-600 text-white px-4 py-2 text-sm font-medium"
            >
              {t('common.save')}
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
              <Loader2 className="h-6 w-6 animate-spin text-blue-600 mx-auto" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isUk ? 'Аналізуємо операції та ліміти...' : 'Analyzing transactions and limits...'}
              </p>
            </div>
          )}

          <AiErrorCallout
            error={aiFinError as string | Error | null}
            onRetry={() => void runAiBudgetAdvice()}
          />

          {aiFinResult && (
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {aiFinResult.summary}
              </p>

              {aiFinResult.tips.length > 0 && (
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {aiFinResult.tips.map((tip, i) => (
                    <li key={i}>• {tip}</li>
                  ))}
                </ul>
              )}

              {aiFinResult.limitSuggestions.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {isUk ? 'Рекомендовані корекції лімітів' : 'Suggested limit adjustments'}
                  </p>
                  {aiFinResult.limitSuggestions.map(sug => (
                    <div
                      key={sug.categoryId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          {sug.categoryName}: {formatMoney(sug.currentLimit, 'UAH', language)} →{' '}
                          {formatMoney(sug.recommendedLimit, 'UAH', language)}
                        </p>
                        <p className="text-slate-500 mt-0.5">{sug.reason}</p>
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
                        className="rounded-lg bg-blue-600 text-white px-2.5 py-1.5 font-medium shrink-0 inline-flex items-center gap-1"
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
