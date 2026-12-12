import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  CalendarClock,
  ChevronDown,
  CreditCard,
  Landmark,
  Minus,
  Pencil,
  PiggyBank,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  Trash2,
  Wallet,
  Receipt,
  Sparkles,
  Loader2,
  Check,
  FileSpreadsheet,
} from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '../components/Modal';
import { AIAssistantModal } from '../components/AIAssistantModal';
import { StatementImportModal } from '../components/StatementImportModal';
import { EmojiPicker } from '../components/EmojiPicker';
import { Watermark } from '../components/Watermark';
import { HelpTip } from '../components/HelpTip';
import { WorkspaceModeSwitch } from '../components/WorkspaceModeSwitch';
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
  type TransactionItem,
} from '../context/AppContext';
import { toDateStr } from '../utils/date';
import { generateFinanceOptimization, type FinanceOptimizationResult } from '../ai/nexosAi';
import { useLanguage, type TranslateFn } from '../i18n/LanguageContext';
import { buildFopDeadlineLabels, translateBuiltInCategory, translateCurrencyLabel } from '../i18n/helpers';
import {
  calculateFopSummary,
  FOP_TAX_CATEGORY,
  generateFopTaxDeadlines,
  getAccountScope,
  getBudgetCategoryScope,
  getDefaultFopConfig,
  getSavingsGoalScope,
  getTransactionScope,
  isFopTaxableIncomeTx,
  isTaxPaymentTx,
  matchesCategoryScope,
  matchesGoalScope,
  normalizeFopConfig,
  type CategoryScope,
  type FopConfig,
  type FopGroup,
  type WorkspaceMode,
} from '../utils/fop';

const COLORS = ['bg-blue-500', 'bg-emerald-500', 'bg-violet-500', 'bg-amber-500', 'bg-rose-500'];
const CURRENCIES: CurrencyCode[] = ['UAH', 'USD', 'EUR', 'PLN', 'GBP'];

export function Finance() {
  const { t, language, intlLocale, dateLocale } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    workspaceMode,
    setWorkspaceMode,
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
    userProfile,
    updateUserProfile,
  } = useAppContext();

  const [txOpen, setTxOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [fopModalOpen, setFopModalOpen] = useState(false);
  const [fopDraft, setFopDraft] = useState<FopConfig>(() =>
    normalizeFopConfig(userProfile.fopConfig)
  );
  const [goalOpen, setGoalOpen] = useState(false);
  const [editingSavingsGoal, setEditingSavingsGoal] = useState<SavingsGoal | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [metricsOpen, setMetricsOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [expanded, setExpanded] = useState<'reserve' | 'piggybank' | 'cushion' | null>('reserve');
  const [editingCategory, setEditingCategory] = useState<BudgetCategory | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [aiFinOpen, setAiFinOpen] = useState(false);
  const [aiFinLoading, setAiFinLoading] = useState(false);
  const [aiFinError, setAiFinError] = useState('');
  const [aiFinResult, setAiFinResult] = useState<FinanceOptimizationResult | null>(null);

  // Accounts modals
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<FinanceAccount | null>(null);
  const [accountForm, setAccountForm] = useState({
    name: '',
    kind: 'card' as FinanceAccount['kind'],
    currency: 'UAH' as CurrencyCode,
    initialBalance: '0',
    icon: '💳',
    scope: workspaceMode as WorkspaceMode,
  });
  const [accTransferOpen, setAccTransferOpen] = useState(false);
  const [accTransferForm, setAccTransferForm] = useState({
    fromId: '',
    toId: '',
    amount: '',
    targetAmount: '',
    note: '',
  });

  // Operations filter & split
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [txSearch, setTxSearch] = useState('');
  const [txCatFilter, setTxCatFilter] = useState('all');
  const [txAccountFilter, setTxAccountFilter] = useState('all');
  const [txCurrencyFilter, setTxCurrencyFilter] = useState<'all' | CurrencyCode>('all');
  const [showAllTx, setShowAllTx] = useState(false);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const [fundGoal, setFundGoal] = useState<SavingsGoal | null>(null);
  const [fundAmount, setFundAmount] = useState('');

  const [transferForm, setTransferForm] = useState<{
    fromId: string;
    toId: string;
    amount: string;
    note: string;
  }>({
    fromId: 'balance',
    toId: '',
    amount: '',
    note: '',
  });

  const [newTx, setNewTx] = useState({
    title: '',
    amount: '',
    type: 'expense' as 'income' | 'expense',
    category: '',
    currency: 'UAH' as CurrencyCode,
    accountId: '',
    date: toDateStr(),
    note: '',
    goalId: '',
    scope: workspaceMode as WorkspaceMode,
    isFopIncome: workspaceMode === 'fop',
    isTaxPayment: false,
  });
  const [newTxItems, setNewTxItems] = useState<TransactionItem[]>([]);

  const [newCategory, setNewCategory] = useState({
    name: '',
    emoji: '📦',
    limit: '',
    type: 'expense' as 'income' | 'expense',
    scope: workspaceMode as CategoryScope,
  });

  const [metrics, setMetrics] = useState({
    income: String((workspaceMode === 'fop' ? userProfile.fopMonthlyIncome : userProfile.monthlyIncome) || ''),
    expenseLimit: String((workspaceMode === 'fop' ? userProfile.fopMonthlyExpenseLimit : userProfile.monthlyExpenseLimit) || ''),
    savingsTarget: String((workspaceMode === 'fop' ? userProfile.fopMonthlySavingsTarget : userProfile.monthlySavingsTarget) || ''),
  });

  const [newGoal, setNewGoal] = useState({
    title: '',
    target: '',
    current: '0',
    icon: '🐷',
    kind: 'piggybank' as SavingsGoal['kind'],
    scope: workspaceMode as WorkspaceMode,
    strategicLink: '',
  });

  const currentMonthPrefix = toDateStr().slice(0, 7);

  // Contour-isolated views for Personal vs FOP
  const scopedAccounts = useMemo(
    () => financeAccounts.filter(acc => getAccountScope(acc) === workspaceMode),
    [financeAccounts, workspaceMode]
  );
  const scopedTransactions = useMemo(
    () => transactions.filter(tx => getTransactionScope(tx, financeAccounts) === workspaceMode),
    [transactions, financeAccounts, workspaceMode]
  );
  const scopedSavingsGoals = useMemo(
    () => savingsGoals.filter(g => getSavingsGoalScope(g) === workspaceMode),
    [savingsGoals, workspaceMode]
  );
  const scopedStrategicGoals = useMemo(
    () => strategicGoals.filter(g => matchesGoalScope(g, workspaceMode)),
    [strategicGoals, workspaceMode]
  );

  // Operating UAH stats exclude internal account transfers & reserve redirects
  const uahTransactions = useMemo(
    () => scopedTransactions.filter(item => (item.currency || 'UAH') === 'UAH'),
    [scopedTransactions]
  );
  const operatingUahTransactions = useMemo(
    () => uahTransactions.filter(item => !isInternalTransfer(item)),
    [uahTransactions]
  );
  const income = operatingUahTransactions.filter(item => item.type === 'income').reduce((sum, item) => sum + item.amount, 0);
  const expenses = operatingUahTransactions.filter(item => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0);
  const operatingNet = income - expenses;
  const totalReserves = scopedSavingsGoals.reduce((sum, g) => sum + g.current, 0);
  const totalTargetReserves = scopedSavingsGoals.reduce((sum, g) => sum + g.target, 0);
  const savingsRate = income > 0 ? Math.round((operatingNet / income) * 100) : 0;

  const planIncomeTarget = workspaceMode === 'fop' ? (userProfile.fopMonthlyIncome || 0) : (userProfile.monthlyIncome || 0);
  const planExpenseLimit = workspaceMode === 'fop' ? (userProfile.fopMonthlyExpenseLimit || 0) : (userProfile.monthlyExpenseLimit || 0);
  const planSavingsTarget = workspaceMode === 'fop' ? (userProfile.fopMonthlySavingsTarget || 0) : (userProfile.monthlySavingsTarget || 0);

  const currencyBalances = useMemo(() => {
    const map: Record<CurrencyCode, number> = { UAH: 0, USD: 0, EUR: 0, PLN: 0, GBP: 0 };
    scopedAccounts.forEach(acc => {
      map[acc.currency] = (map[acc.currency] || 0) + getAccountBalance(acc.id);
    });
    scopedTransactions.forEach(tx => {
      if (tx.accountId && financeAccounts.some(a => a.id === tx.accountId)) return;
      const cur: CurrencyCode = tx.currency || 'UAH';
      map[cur] = (map[cur] || 0) + (tx.type === 'income' ? tx.amount : -tx.amount);
    });
    return map;
  }, [scopedAccounts, scopedTransactions, financeAccounts, getAccountBalance]);

  const fopConfig = userProfile.fopConfig;
  const fopEnabled = Boolean(fopConfig?.enabled);
  const isFopView = workspaceMode === 'fop';
  const fopSummary = useMemo(
    () => (isFopView ? calculateFopSummary(transactions, financeAccounts, fopConfig) : null),
    [isFopView, transactions, financeAccounts, fopConfig]
  );
  const nextFopDeadline = useMemo(() => {
    if (!isFopView) return null;
    const todayStr = toDateStr();
    const labels = buildFopDeadlineLabels(t, dateLocale);
    const list = generateFopTaxDeadlines(
      normalizeFopConfig({ ...fopConfig, enabled: true }),
      new Date().getFullYear(),
      labels,
      userProfile.completedFopDeadlines || []
    );
    return list.find(d => !d.completed && d.date >= todayStr) || null;
  }, [isFopView, fopConfig, userProfile.completedFopDeadlines, t, dateLocale]);
  const goalTitleMap = useMemo(
    () => new Map(strategicGoals.map(g => [g.id, g.title])),
    [strategicGoals]
  );

  useEffect(() => {
    setTxAccountFilter('all');
    setTxCatFilter('all');
    setShowAllTx(false);
  }, [workspaceMode]);

  useEffect(() => {
    if (searchParams.get('fop') === '1') {
      setWorkspaceMode('fop');
      setFopDraft(normalizeFopConfig({ ...userProfile.fopConfig, enabled: true }));
      setFopModalOpen(true);
      searchParams.delete('fop');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, userProfile.fopConfig, setWorkspaceMode]);

  const groups = useMemo(
    () => ({
      reserve: scopedSavingsGoals.filter(goal => goal.kind === 'reserve'),
      piggybank: scopedSavingsGoals.filter(goal => !goal.kind || goal.kind === 'piggybank'),
      cushion: scopedSavingsGoals.filter(goal => goal.kind === 'cushion'),
    }),
    [scopedSavingsGoals]
  );

  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return scopedTransactions.filter(tx => {
      if (txTypeFilter !== 'all' && tx.type !== txTypeFilter) return false;
      if (txCatFilter !== 'all' && tx.category !== txCatFilter) return false;
      if (txAccountFilter !== 'all') {
        if (txAccountFilter === 'none' && tx.accountId) return false;
        if (txAccountFilter !== 'none' && String(tx.accountId) !== txAccountFilter) return false;
      }
      if (txCurrencyFilter !== 'all' && (tx.currency || 'UAH') !== txCurrencyFilter) return false;
      if (q) {
        const hay = [
          tx.title,
          tx.category,
          translateBuiltInCategory(tx.category, t),
          tx.merchant || '',
          tx.note || '',
          ...(tx.items || []).map(it => it.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedTransactions, txTypeFilter, txCatFilter, txAccountFilter, txCurrencyFilter, txSearch, t]);

  const splitStats = useMemo(() => {
    const cur = txCurrencyFilter === 'all' ? 'UAH' : txCurrencyFilter;
    const operatingRelevant = filteredTransactions.filter(
      tx => (tx.currency || 'UAH') === cur && !isInternalTransfer(tx)
    );
    const inc = operatingRelevant.filter(tx => tx.type === 'income').reduce((s, txItem) => s + txItem.amount, 0);
    const exp = operatingRelevant.filter(tx => tx.type === 'expense').reduce((s, txItem) => s + txItem.amount, 0);
    const transferCount = filteredTransactions.filter(tx => isInternalTransfer(tx)).length;
    return {
      currency: cur,
      incomeTotal: inc,
      expenseTotal: exp,
      incomeCount: filteredTransactions.filter(txItem => txItem.type === 'income').length,
      expenseCount: filteredTransactions.filter(txItem => txItem.type === 'expense').length,
      transferCount,
    };
  }, [filteredTransactions, txCurrencyFilter]);

  const spentFor = (name: string, type: 'income' | 'expense' = 'expense') =>
    operatingUahTransactions
      .filter(
        item =>
          item.type === type &&
          item.category === name &&
          (item.date || '').startsWith(currentMonthPrefix)
      )
      .reduce((sum, item) => sum + item.amount, 0);

  const categoriesForType = (type: 'income' | 'expense', mode: WorkspaceMode = workspaceMode) =>
    budgetCategories.filter(
      category => (category.type || 'expense') === type && matchesCategoryScope(category, mode)
    );

  const openCreateTx = () => {
    setEditingTx(null);
    const defaultAcc = scopedAccounts[0];
    setNewTx({
      title: '',
      amount: '',
      type: 'expense',
      category: '',
      currency: defaultAcc?.currency || 'UAH',
      accountId: defaultAcc ? String(defaultAcc.id) : '',
      date: toDateStr(),
      note: '',
      goalId: '',
      scope: workspaceMode,
      isFopIncome: workspaceMode === 'fop',
      isTaxPayment: false,
    });
    setNewTxItems([]);
    setTxOpen(true);
  };

  const openPayFopTaxTx = () => {
    ensureBudgetCategory(FOP_TAX_CATEGORY, 'expense', '🧾', 0, 'fop');
    const suggestedAmt =
      fopSummary && fopSummary.taxReserveRemainingUah > 0
        ? Math.round(fopSummary.taxReserveRemainingUah * 100) / 100
        : fopSummary
          ? Math.round(fopSummary.monthTotalTaxUah * 100) / 100
          : 0;
    const fopUahAcc =
      scopedAccounts.find(a => a.currency === 'UAH') ||
      scopedAccounts[0] ||
      financeAccounts.find(a => a.currency === 'UAH') ||
      financeAccounts[0];
    setEditingTx(null);
    setNewTx({
      title: nextFopDeadline?.title || t('fop.taxPaymentDefaultTitle'),
      amount: suggestedAmt > 0 ? String(suggestedAmt) : '',
      type: 'expense',
      category: FOP_TAX_CATEGORY,
      currency: fopUahAcc?.currency || 'UAH',
      accountId: fopUahAcc ? String(fopUahAcc.id) : '',
      date: toDateStr(),
      note: fopSummary ? t('fop.groupBadge', { group: fopSummary.group }) : '',
      goalId: '',
      scope: 'fop',
      isFopIncome: false,
      isTaxPayment: true,
    });
    setNewTxItems([]);
    setTxOpen(true);
  };

  const openFopModal = () => {
    setFopDraft(normalizeFopConfig(userProfile.fopConfig));
    setFopModalOpen(true);
  };

  const saveFopSettings = () => {
    if (fopDraft.enabled) {
      ensureBudgetCategory(FOP_TAX_CATEGORY, 'expense', '🧾', 0, 'fop');
    }
    updateUserProfile({ fopConfig: normalizeFopConfig(fopDraft) });
    setFopModalOpen(false);
    toast.success(t('fop.savedToast'));
  };

  const openEditTx = (tx: Transaction) => {
    const txScope = getTransactionScope(tx, financeAccounts);
    setEditingTx(tx);
    setNewTx({
      title: tx.title,
      amount: String(tx.amount),
      type: tx.type,
      category: tx.category,
      currency: tx.currency || 'UAH',
      accountId: tx.accountId ? String(tx.accountId) : '',
      date: tx.date || toDateStr(),
      note: tx.note || '',
      goalId: tx.goalId ? String(tx.goalId) : '',
      scope: txScope,
      isFopIncome: tx.type === 'income' ? isFopTaxableIncomeTx(tx, fopConfig, financeAccounts) : false,
      isTaxPayment: tx.type === 'expense' ? isTaxPaymentTx(tx) : false,
    });
    setNewTxItems(tx.items ? [...tx.items] : []);
    setSelectedTx(null);
    setTxOpen(true);
  };

  const saveTransaction = () => {
    const cleanItems = newTxItems.filter(it => it.name.trim() && it.price >= 0);
    const itemsSum = cleanItems.reduce((s, it) => s + Number(it.price || 0), 0);
    const amount = Number(newTx.amount) || itemsSum;
    if (!newTx.title.trim() || !amount || amount <= 0) return;
    const acc = newTx.accountId ? financeAccounts.find(a => String(a.id) === newTx.accountId) : undefined;
    const resolvedCat =
      newTx.category ||
      (newTx.isTaxPayment
        ? FOP_TAX_CATEGORY
        : newTx.type === 'income'
          ? (newTx.scope === 'fop' ? 'Дохід ФОП' : 'Інший дохід')
          : 'Без категорії');
    if (newTx.isTaxPayment || resolvedCat === FOP_TAX_CATEGORY) {
      ensureBudgetCategory(FOP_TAX_CATEGORY, 'expense', '🧾', 0, 'fop');
    }
    const payload = {
      title: newTx.title.trim(),
      amount: Math.round(amount * 100) / 100,
      type: newTx.type,
      category: resolvedCat,
      date: newTx.date || toDateStr(),
      currency: acc ? acc.currency : newTx.currency || 'UAH',
      accountId: acc?.id,
      items: cleanItems.length > 0 ? cleanItems : undefined,
      note: newTx.note.trim() || undefined,
      goalId: newTx.goalId ? Number(newTx.goalId) : undefined,
      scope: newTx.scope,
      isFopIncome: newTx.type === 'income' && newTx.scope === 'fop' ? newTx.isFopIncome : false,
      isTaxPayment: newTx.type === 'expense' && newTx.scope === 'fop' ? newTx.isTaxPayment : false,
    };
    if (editingTx) {
      updateTransaction({ ...editingTx, ...payload });
      toast.success(t('finance.opUpdatedToast'));
    } else {
      addTransaction(payload);
      toast.success(t('finance.opSavedToast'));
    }
    setEditingTx(null);
    setNewTx({
      title: '',
      amount: '',
      type: 'expense',
      category: '',
      currency: 'UAH',
      accountId: '',
      date: toDateStr(),
      note: '',
      goalId: '',
      scope: workspaceMode,
      isFopIncome: workspaceMode === 'fop',
      isTaxPayment: false,
    });
    setNewTxItems([]);
    setTxOpen(false);
  };

  // Account CRUD handlers
  const openCreateAccount = () => {
    setEditingAccount(null);
    setAccountForm({
      name: '',
      kind: 'card',
      currency: 'UAH',
      initialBalance: '0',
      icon: workspaceMode === 'fop' ? '🏦' : '💳',
      scope: workspaceMode,
    });
    setAccountModalOpen(true);
  };

  const openEditAccount = (acc: FinanceAccount) => {
    setEditingAccount(acc);
    setAccountForm({
      name: acc.name,
      kind: acc.kind,
      currency: acc.currency,
      initialBalance: String(acc.initialBalance),
      icon: acc.icon || (acc.kind === 'cash' ? '💵' : acc.kind === 'savings' ? '🏦' : '💳'),
      scope: getAccountScope(acc),
    });
    setAccountModalOpen(true);
  };

  const saveAccount = () => {
    if (!accountForm.name.trim()) return;
    const initBal = Number(accountForm.initialBalance) || 0;
    if (editingAccount) {
      updateFinanceAccount({
        ...editingAccount,
        name: accountForm.name.trim(),
        kind: accountForm.kind,
        currency: accountForm.currency,
        initialBalance: initBal,
        icon: accountForm.icon,
        scope: accountForm.scope,
      });
      toast.success(t('finance.accUpdatedToast'));
    } else {
      addFinanceAccount({
        name: accountForm.name.trim(),
        kind: accountForm.kind,
        currency: accountForm.currency,
        initialBalance: initBal,
        icon: accountForm.icon,
        scope: accountForm.scope,
      });
      toast.success(t('finance.accCreatedToast'));
    }
    setAccountModalOpen(false);
  };

  const openAccountTransfer = (presetFromId?: number) => {
    const first = presetFromId
      ? String(presetFromId)
      : String(scopedAccounts[0]?.id || financeAccounts[0]?.id || '');
    const opposite = financeAccounts.find(
      a => String(a.id) !== first && getAccountScope(a) !== (financeAccounts.find(x => String(x.id) === first) ? getAccountScope(financeAccounts.find(x => String(x.id) === first)!) : workspaceMode)
    );
    const second = String(opposite?.id || financeAccounts.find(a => String(a.id) !== first)?.id || '');
    setAccTransferForm({ fromId: first, toId: second, amount: '', targetAmount: '', note: '' });
    setAccTransferOpen(true);
  };

  const executeAccountTransfer = () => {
    const fromId = Number(accTransferForm.fromId);
    const toId = Number(accTransferForm.toId);
    const amount = Number(accTransferForm.amount);
    if (!fromId || !toId || fromId === toId || !amount || amount <= 0) return;
    const fromAcc = financeAccounts.find(a => a.id === fromId);
    const toAcc = financeAccounts.find(a => a.id === toId);
    const targetAmt =
      fromAcc && toAcc && fromAcc.currency !== toAcc.currency
        ? Number(accTransferForm.targetAmount) || amount
        : amount;
    transferBetweenAccounts({
      fromAccountId: fromId,
      toAccountId: toId,
      amount,
      targetAmount: targetAmt,
      note: accTransferForm.note,
    });
    toast.success(t('finance.accTransferDoneToast'));
    setAccTransferOpen(false);
  };

  const openCreateSavingsGoal = () => {
    setEditingSavingsGoal(null);
    setNewGoal({
      title: '',
      target: '',
      current: '0',
      icon: workspaceMode === 'fop' ? '🛡️' : '🐷',
      kind: workspaceMode === 'fop' ? 'reserve' : 'piggybank',
      scope: workspaceMode,
      strategicLink: '',
    });
    setGoalOpen(true);
  };

  const openEditSavingsGoal = (goal: SavingsGoal) => {
    setEditingSavingsGoal(goal);
    const link = goal.strategicGoalId
      ? goal.strategicStepId
        ? `${goal.strategicGoalId}:${goal.strategicStepId}`
        : String(goal.strategicGoalId)
      : '';
    setNewGoal({
      title: goal.title,
      target: String(goal.target),
      current: String(goal.current),
      icon: goal.icon,
      kind: goal.kind || 'piggybank',
      scope: getSavingsGoalScope(goal),
      strategicLink: link,
    });
    setGoalOpen(true);
  };

  const saveGoal = () => {
    if (!newGoal.title.trim() || !newGoal.target) return;
    const strategicGoalId = newGoal.strategicLink ? Number(newGoal.strategicLink.split(':')[0]) : undefined;
    const strategicStepId = newGoal.strategicLink.includes(':') ? Number(newGoal.strategicLink.split(':')[1]) : undefined;
    if (editingSavingsGoal) {
      updateSavingsGoal({
        ...editingSavingsGoal,
        title: newGoal.title.trim(),
        target: Math.max(0, Number(newGoal.target)),
        current: Math.max(0, Number(newGoal.current) || 0),
        icon: newGoal.icon || '🐷',
        kind: newGoal.kind,
        scope: newGoal.scope,
        strategicGoalId,
        strategicStepId,
      });
    } else {
      addSavingsGoal({
        title: newGoal.title.trim(),
        target: Math.max(0, Number(newGoal.target)),
        current: Math.max(0, Number(newGoal.current) || 0),
        icon: newGoal.icon || '🐷',
        color: COLORS[savingsGoals.length % COLORS.length],
        kind: newGoal.kind,
        scope: newGoal.scope,
        strategicGoalId,
        strategicStepId,
      });
    }
    setEditingSavingsGoal(null);
    setNewGoal({ title: '', target: '', current: '0', icon: '🐷', kind: 'piggybank', scope: workspaceMode, strategicLink: '' });
    setGoalOpen(false);
  };

  const openCategoryCreate = (type: 'income' | 'expense') => {
    setEditingCategory(null);
    setNewCategory({ name: '', emoji: type === 'income' ? '💰' : '📦', limit: '', type, scope: workspaceMode });
    setCategoryOpen(true);
  };

  const openCategoryEdit = (category: BudgetCategory) => {
    setEditingCategory(category);
    setNewCategory({
      name: category.name,
      emoji: category.emoji,
      limit: String(category.limit || ''),
      type: category.type || 'expense',
      scope: getBudgetCategoryScope(category),
    });
    setCategoryOpen(true);
  };

  const saveCategory = () => {
    if (!newCategory.name.trim()) return;
    const data = {
      name: newCategory.name.trim(),
      emoji: newCategory.emoji,
      limit: Math.max(0, Number(newCategory.limit) || 0),
      type: newCategory.type,
      scope: newCategory.scope,
    };
    if (editingCategory) updateBudgetCategory({ ...data, id: editingCategory.id });
    else addBudgetCategory(data);
    setEditingCategory(null);
    setNewCategory({ name: '', emoji: '📦', limit: '', type: 'expense', scope: workspaceMode });
    setCategoryOpen(false);
  };

  const addFunds = (sign: 1 | -1 = 1) => {
    if (!fundGoal || !fundAmount) return;
    const delta = Number(fundAmount) * sign;
    updateSavingsGoal({ ...fundGoal, current: Math.max(0, fundGoal.current + delta) });
    setFundGoal(null);
    setFundAmount('');
  };

  const openTransferModal = (presetFrom?: string, presetTo?: string) => {
    const firstGoalId = scopedSavingsGoals[0]?.id ? String(scopedSavingsGoals[0].id) : 'balance';
    setTransferForm({
      fromId: presetFrom ?? 'balance',
      toId: presetTo ?? (presetFrom === firstGoalId ? 'balance' : firstGoalId),
      amount: '',
      note: '',
    });
    setTransferOpen(true);
  };

  const executeTransfer = () => {
    const amount = Number(transferForm.amount);
    if (!amount || amount <= 0 || !transferForm.toId || transferForm.fromId === transferForm.toId) return;
    const fromVal = transferForm.fromId === 'balance' ? 'balance' : Number(transferForm.fromId);
    const toVal = transferForm.toId === 'balance' ? 'balance' : Number(transferForm.toId);
    transferSavingsFunds(fromVal, toVal, amount, transferForm.note, workspaceMode);
    setTransferOpen(false);
  };

  const openMetricsModal = () => {
    setMetrics({
      income: String(planIncomeTarget || ''),
      expenseLimit: String(planExpenseLimit || ''),
      savingsTarget: String(planSavingsTarget || ''),
    });
    setMetricsOpen(true);
  };

  const saveMetrics = () => {
    const incVal = Math.max(0, Number(metrics.income) || 0);
    const expVal = Math.max(0, Number(metrics.expenseLimit) || 0);
    const savVal = Math.max(0, Number(metrics.savingsTarget) || 0);
    if (workspaceMode === 'fop') {
      updateUserProfile({
        fopMonthlyIncome: incVal,
        fopMonthlyExpenseLimit: expVal,
        fopMonthlySavingsTarget: savVal,
      });
    } else {
      updateUserProfile({
        monthlyIncome: incVal,
        monthlyExpenseLimit: expVal,
        monthlySavingsTarget: savVal,
      });
    }
    setMetricsOpen(false);
  };

  const fromAccObj = financeAccounts.find(a => String(a.id) === accTransferForm.fromId);
  const toAccObj = financeAccounts.find(a => String(a.id) === accTransferForm.toId);
  const isCrossCurrency = Boolean(fromAccObj && toAccObj && fromAccObj.currency !== toAccObj.currency);

  const visibleTx = showAllTx ? filteredTransactions : filteredTransactions.slice(0, 15);
  const allCategoryNames = Array.from(new Set(scopedTransactions.map(txItem => txItem.category))).filter(Boolean);

  return (
    <div className="min-h-full pb-6 md:pb-10">
      <div className="mx-auto max-w-6xl p-4 sm:p-5 lg:p-8">
        <header className="mb-5 mt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white lg:text-3xl">{t('finance.title')}</h1>
                <p className="text-sm text-gray-500">
                  {isFopView ? t('finance.subtitleFop') : t('finance.subtitlePersonal')}
                </p>
              </div>
              <HelpTip
                title={t('finance.pageHelpTitle')}
                description={t('finance.pageHelpDesc')}
                tips={[t('finance.helpTip1'), t('finance.helpTip2')]}
              />
            </div>
            <WorkspaceModeSwitch />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setImportOpen(true)}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-bold text-indigo-700 shadow-sm hover:bg-indigo-100 dark:border-indigo-900/40 dark:bg-indigo-900/25 dark:text-indigo-300"
            >
              <FileSpreadsheet size={14} /> {t('finance.importBtn')}
            </button>
            <button
              onClick={() => setReceiptOpen(true)}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-700 shadow-sm hover:bg-emerald-100 dark:border-emerald-900/40 dark:bg-emerald-900/25 dark:text-emerald-300"
            >
              <Receipt size={14} /> {t('finance.scanReceiptFull')}
            </button>
            <button
              onClick={() => openTransferModal()}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-50 px-3 text-xs font-bold text-emerald-700 shadow-sm hover:bg-emerald-100 dark:bg-emerald-900/25 dark:text-emerald-300"
            >
              <ArrowLeftRight size={14} /> {t('finance.toReserveBtn')}
            </button>
            <button
              onClick={openCreateAccount}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-indigo-600 shadow-sm hover:bg-indigo-50 dark:bg-gray-800 dark:text-indigo-400"
            >
              <CreditCard size={14} /> {t('finance.addAccount')}
            </button>
            <button
              onClick={openCreateTx}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
            >
              <Plus size={15} /> {t('finance.opShortBtn')}
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left column: Balance + Accounts + Financial Indicators */}
          <div className="space-y-6 lg:col-span-6">
            <section className={`relative overflow-hidden rounded-[28px] bg-gray-900 p-5 text-white shadow-xl dark:bg-gray-800 ${isFopView ? 'ring-1 ring-emerald-500/35' : ''}`}>
              <button
                onClick={openMetricsModal}
                className="absolute right-4 top-4 flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white/90 hover:bg-white/20"
                aria-label={t('finance.editMetricsAria')}
              >
                <Pencil size={13} /> {t('finance.plansBtn')}
              </button>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                {isFopView ? t('finance.availBalanceFopUah') : t('finance.availBalancePersonalUah')}
              </p>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-3xl font-bold tabular-nums sm:text-4xl">{formatMoney(currencyBalances.UAH, 'UAH', language)}</h2>
                <span className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold tabular-nums text-blue-300">
                  {t('finance.inReserves', { amount: formatMoney(totalReserves, 'UAH', language) })}
                </span>
              </div>

              {/* Foreign currencies strip (without live forex conversion) */}
              {(['USD', 'EUR', 'PLN', 'GBP'] as CurrencyCode[]).some(c => currencyBalances[c] !== 0) && (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {(['USD', 'EUR', 'PLN', 'GBP'] as CurrencyCode[]).map(cur =>
                    currencyBalances[cur] !== 0 ? (
                      <span key={cur} className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-bold tabular-nums text-emerald-300">
                        {cur}: {formatMoney(currencyBalances[cur], cur, language)}
                      </span>
                    ) : null
                  )}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 border-t border-gray-700/50 pt-4">
                <Metric label={t('finance.incomeUah')} value={formatMoney(income, 'UAH', language)} icon={<ArrowDownRight size={13} />} color="text-emerald-400" />
                <Metric label={t('finance.expensesUah')} value={formatMoney(expenses, 'UAH', language)} icon={<ArrowUpRight size={13} />} color="text-rose-400" />
                <Metric label={t('finance.savedPct')} value={`${savingsRate}%`} icon={<PiggyBank size={13} />} color="text-blue-400" />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-gray-700/50 pt-4 text-[10px]">
                <div>
                  <p className="text-gray-400">{t('finance.incomePlan')}</p>
                  <p className="mt-1 font-bold tabular-nums">{formatMoney(planIncomeTarget, 'UAH', language)}</p>
                </div>
                <div>
                  <p className="text-gray-400">{t('finance.expenseLimit')}</p>
                  <p className="mt-1 font-bold tabular-nums">{formatMoney(planExpenseLimit, 'UAH', language)}</p>
                </div>
                <div>
                  <p className="text-gray-400">{t('finance.savingsDesired')}</p>
                  <p className="mt-1 font-bold tabular-nums">{formatMoney(planSavingsTarget, 'UAH', language)}</p>
                </div>
              </div>
            </section>

            {/* FOP Tax Shield — strictly visible in FOP mode */}
            {isFopView && fopSummary && (
              <section className="rounded-[24px] border border-gray-200 bg-white p-4 shadow-xs dark:border-gray-700/70 dark:bg-gray-800">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
                      <ShieldCheck size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-gray-900 dark:text-white">{t('fop.shieldTitle')}</h3>
                        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          · {t('fop.groupBadge', { group: fopSummary.group })}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-gray-500 dark:text-gray-400">
                        {nextFopDeadline
                          ? t('fop.nextDeadlineShort', { date: nextFopDeadline.date, title: nextFopDeadline.title })
                          : t('fop.noUpcomingDeadlines')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => navigate('/planner')}
                      className="flex min-h-[34px] items-center gap-1 rounded-xl border border-gray-200 px-2.5 text-[11px] font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-700/50"
                    >
                      <CalendarClock size={13} /> {t('fop.deadlinesBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={openFopModal}
                      className="flex min-h-[34px] items-center gap-1 rounded-xl bg-gray-100 px-2.5 text-[11px] font-bold text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
                    >
                      <SlidersHorizontal size={13} /> {t('fop.setupBtn')}
                    </button>
                  </div>
                </div>

                {/* Annual limit bar */}
                <div className="mb-3 rounded-2xl border border-gray-100 bg-gray-50/70 p-3 dark:border-gray-700/70 dark:bg-gray-900/40">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                    <span>{t('fop.ytdLimitLabel')}</span>
                    <span
                      className={`font-bold tabular-nums ${
                        fopSummary.limitStatus === 'danger'
                          ? 'text-rose-600'
                          : fopSummary.limitStatus === 'warning'
                            ? 'text-amber-600'
                            : 'text-emerald-600'
                      }`}
                    >
                      {fopSummary.limitUsedPct}%
                    </span>
                  </div>
                  <p className="mb-1.5 text-sm font-bold tabular-nums text-gray-900 dark:text-white">
                    {formatMoney(fopSummary.ytdFopIncomeUah, 'UAH', language)}
                    <span className="text-[11px] font-normal text-gray-400">
                      {' '}/ {formatMoney(fopSummary.annualLimitUah, 'UAH', language)}
                    </span>
                  </p>
                  <div className="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                    <div
                      className={`h-full rounded-full transition-all ${
                        fopSummary.limitStatus === 'danger'
                          ? 'bg-rose-500'
                          : fopSummary.limitStatus === 'warning'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(100, fopSummary.limitUsedPct)}%` }}
                    />
                  </div>
                </div>

                {/* Taxes breakdown + Net spendable */}
                <div className="mb-3 grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-2.5 dark:border-gray-700/70 dark:bg-gray-900/40">
                    <p className="text-[10px] font-semibold text-gray-500">{t('fop.monthAccruedLabel')}</p>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-gray-900 dark:text-white">
                      {formatMoney(fopSummary.monthTotalTaxUah, 'UAH', language)}
                    </p>
                    <p className="text-[10px] tabular-nums text-gray-400">
                      {t('fop.taxesSplitShort', {
                        ep: Math.round(fopSummary.monthSingleTaxUah),
                        vz: Math.round(fopSummary.monthMilitaryLevyUah),
                        esv: Math.round(fopSummary.monthEsvUah),
                      })}
                    </p>
                  </div>
                  <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-2.5 dark:border-gray-700/70 dark:bg-gray-900/40">
                    <p className="text-[10px] font-semibold text-gray-500">{t('fop.taxReserveDue')}</p>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-amber-600 dark:text-amber-400">
                      {formatMoney(fopSummary.taxReserveRemainingUah, 'UAH', language)}
                    </p>
                    <p className="text-[10px] tabular-nums text-gray-400">
                      {t('fop.paidYtdShort', { amount: formatMoney(fopSummary.ytdTaxPaidUah, 'UAH', language) })}
                    </p>
                  </div>
                  <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-2.5 dark:border-gray-700/70 dark:bg-gray-900/40">
                    <p className="text-[10px] font-semibold text-gray-500">{t('fop.netAfterTax')}</p>
                    <p
                      className={`mt-0.5 text-sm font-bold tabular-nums ${
                        fopSummary.netSpendableAfterTaxUah >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600'
                      }`}
                    >
                      {formatMoney(fopSummary.netSpendableAfterTaxUah, 'UAH', language)}
                    </p>
                    <p className="text-[10px] tabular-nums text-gray-400">
                      {t('fop.totalCashShort', { amount: formatMoney(fopSummary.totalCashUah, 'UAH', language) })}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={openPayFopTaxTx}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-amber-600"
                >
                  <ShieldCheck size={15} /> {t('fop.payTaxBtn')}
                </button>
              </section>
            )}

            {/* Accounts: cards, cash, currencies */}
            <section>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                    {isFopView ? t('finance.accountsHeadingFop') : t('finance.accountsHeadingPersonal')}
                  </h3>
                  <HelpTip
                    title={t('finance.accountsHelpTitle')}
                    description={t('finance.accountsHelpDesc')}
                  />
                </div>
                <div className="flex items-center gap-2">
                  {financeAccounts.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => openAccountTransfer()}
                      className="flex items-center gap-1 text-xs font-bold text-emerald-600 hover:underline"
                    >
                      <ArrowLeftRight size={12} /> {t('finance.transferBtn')}
                    </button>
                  )}
                  <button onClick={openCreateAccount} className="text-xs font-bold text-blue-600 hover:underline">
                    {t('finance.addAccount')}
                  </button>
                </div>
              </div>

              {scopedAccounts.length === 0 ? (
                <button
                  onClick={openCreateAccount}
                  className="w-full rounded-[22px] border border-dashed border-gray-300 bg-white p-5 text-center dark:border-gray-700 dark:bg-gray-800"
                >
                  <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-900/20">
                    <CreditCard size={20} />
                  </div>
                  <p className="text-sm font-bold text-gray-900 dark:text-white">
                    {isFopView ? t('finance.addAccountsCardTitleFop') : t('finance.addAccountsCardTitle')}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    {isFopView ? t('finance.addAccountsCardDescFop') : t('finance.addAccountsCardDesc')}
                  </p>
                </button>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {scopedAccounts.map(acc => {
                    const accBal = getAccountBalance(acc.id);
                    return (
                      <div key={acc.id} className="rounded-[18px] border border-gray-100 bg-white p-3.5 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gray-50 text-lg dark:bg-gray-700">
                              {acc.icon || (acc.kind === 'cash' ? '💵' : acc.kind === 'savings' ? '🏦' : '💳')}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{acc.name}</p>
                              <p className="flex items-center gap-1 text-[10px] text-gray-400">
                                {acc.kind === 'cash' ? <Banknote size={10} /> : <CreditCard size={10} />}
                                {acc.kind === 'cash' ? t('finance.accountTypeCash') : acc.kind === 'savings' ? t('finance.accDepositType') : t('finance.accountTypeCard')} · {acc.currency}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            {financeAccounts.length >= 2 && (
                              <button
                                onClick={() => openAccountTransfer(acc.id)}
                                title={t('finance.transferFromAria')}
                                className="rounded-lg p-1 text-gray-400 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-900/20"
                              >
                                <ArrowLeftRight size={13} />
                              </button>
                            )}
                            <button
                              onClick={() => openEditAccount(acc)}
                              title={t('finance.editAccountAria')}
                              className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-blue-600 dark:hover:bg-gray-700"
                            >
                              <Pencil size={13} />
                            </button>
                          </div>
                        </div>
                        <p className={`mt-2.5 text-lg font-black tabular-nums ${accBal < 0 ? 'text-rose-600' : 'text-gray-900 dark:text-white'}`}>
                          {formatMoney(accBal, acc.currency, language)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Financial Indicators (Reserves / Piggybank / Cushion) */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">{t('finance.indicatorsTitle')}</h3>
                  <HelpTip
                    title={t('finance.reservesTargetsHelpTitle')}
                    description={t('finance.reservesTargetsHelpDesc')}
                  />
                </div>
                <span className="text-[11px] font-bold text-gray-400">
                  {formatMoney(totalReserves, 'UAH', language)} / {formatMoney(totalTargetReserves, 'UAH', language)}
                </span>
              </div>

              <div className="space-y-2.5">
                <FundGroup
                  title={t('finance.reservesGroup')}
                  icon={<Landmark size={19} />}
                  goals={groups.reserve}
                  open={expanded === 'reserve'}
                  onToggle={() => setExpanded(expanded === 'reserve' ? null : 'reserve')}
                  onFund={setFundGoal}
                  onEdit={openEditSavingsGoal}
                  onTransfer={(goal) => openTransferModal('balance', String(goal.id))}
                  t={t}
                  intlLocale={intlLocale}
                />
                <FundGroup
                  title={t('finance.piggybankGroup')}
                  icon={<PiggyBank size={19} />}
                  goals={groups.piggybank}
                  open={expanded === 'piggybank'}
                  onToggle={() => setExpanded(expanded === 'piggybank' ? null : 'piggybank')}
                  onFund={setFundGoal}
                  onEdit={openEditSavingsGoal}
                  onTransfer={(goal) => openTransferModal('balance', String(goal.id))}
                  t={t}
                  intlLocale={intlLocale}
                />
                <FundGroup
                  title={t('finance.cushionGroup')}
                  icon={<ShieldCheck size={19} />}
                  goals={groups.cushion}
                  open={expanded === 'cushion'}
                  onToggle={() => setExpanded(expanded === 'cushion' ? null : 'cushion')}
                  onFund={setFundGoal}
                  onEdit={openEditSavingsGoal}
                  onTransfer={(goal) => openTransferModal('balance', String(goal.id))}
                  t={t}
                  intlLocale={intlLocale}
                />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  onClick={openCreateSavingsGoal}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-blue-300 py-3 text-xs font-bold text-blue-600 hover:bg-blue-50/50 dark:border-blue-800 dark:text-blue-400"
                >
                  <Plus size={15} /> {t('finance.newIndicatorBtn')}
                </button>
                <button
                  onClick={() => openTransferModal()}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-emerald-300 py-3 text-xs font-bold text-emerald-600 hover:bg-emerald-50/50 dark:border-emerald-800 dark:text-emerald-400"
                >
                  <ArrowLeftRight size={15} /> {t('finance.redirectFundsBtn')}
                </button>
              </div>
            </section>
          </div>

          {/* Right column: Categories & Filtered Operations */}
          <div className="space-y-6 lg:col-span-6">
            {/* Expense Categories */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                    {t('finance.categoriesExpense')} <span className="text-[11px] font-normal text-gray-400">({currentMonthPrefix})</span>
                  </h3>
                  <HelpTip
                    title={t('finance.categoriesExpense')}
                    description={t('finance.expCatsHelpDesc')}
                  />
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={async () => {
                      setAiFinOpen(true);
                      setAiFinLoading(true);
                      setAiFinError('');
                      setAiFinResult(null);
                      try {
                        const cats = categoriesForType('expense')
                          .concat(categoriesForType('income'))
                          .map(c => ({
                            id: c.id,
                            name: c.name,
                            type: (c.type || 'expense') as 'income' | 'expense',
                            limit: c.limit,
                            spent: spentFor(c.name, c.type || 'expense'),
                          }));
                        const res = await generateFinanceOptimization({
                          income,
                          expenses,
                          monthlyIncomeTarget: planIncomeTarget,
                          monthlyExpenseLimit: planExpenseLimit,
                          categories: cats,
                          savingsGoals: scopedSavingsGoals,
                          accounts: scopedAccounts.map(a => ({
                            name: a.name,
                            kind: a.kind,
                            currency: a.currency,
                            balance: getAccountBalance(a.id),
                          })),
                          fopSummary,
                        });
                        setAiFinResult(res);
                      } catch (err) {
                        setAiFinError(err instanceof Error ? err.message : t('finance.aiFinErr'));
                      } finally {
                        setAiFinLoading(false);
                      }
                    }}
                    className="flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/40 dark:bg-indigo-900/20 dark:text-indigo-300"
                  >
                    <Sparkles size={12} /> {t('finance.aiTipsBtn')}
                  </button>
                  <button onClick={() => openCategoryCreate('expense')} className="text-xs font-bold text-blue-600 hover:underline">
                    {t('finance.addShortBtn')}
                  </button>
                </div>
              </div>
              {categoriesForType('expense').length === 0 ? (
                <button
                  onClick={() => openCategoryCreate('expense')}
                  className="w-full rounded-[22px] border border-dashed border-gray-300 bg-white p-6 text-center dark:border-gray-700 dark:bg-gray-800"
                >
                  <p className="text-2xl">🧾</p>
                  <p className="mt-2 text-sm font-bold text-gray-900 dark:text-white">{t('finance.addExpCatCard')}</p>
                </button>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {categoriesForType('expense').map(category => {
                    const spent = spentFor(category.name, 'expense');
                    const percent = category.limit ? Math.min(100, (spent / category.limit) * 100) : 0;
                    const displayCatName = translateBuiltInCategory(category.name, t);
                    return (
                      <article key={category.id} className="rounded-[18px] border border-gray-100 bg-white p-3.5 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
                        <div className="mb-2 flex items-center gap-2.5">
                          <span className="text-xl">{category.emoji}</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{displayCatName}</p>
                            <p className="text-[10px] text-gray-400">
                              {category.limit > 0
                                ? t('finance.ofLimit', {
                                    spent: `₴${spent.toLocaleString(intlLocale)}`,
                                    limit: `₴${category.limit.toLocaleString(intlLocale)}`,
                                  })
                                : `₴${spent.toLocaleString(intlLocale)}`}
                            </p>
                          </div>
                          <button
                            onClick={() => openCategoryEdit(category)}
                            aria-label={`${t('common.edit')} ${displayCatName}`}
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-blue-600 dark:hover:bg-gray-700"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => removeBudgetCategory(category.id)}
                            aria-label={`${t('common.delete')} ${displayCatName}`}
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-900/20"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        {category.limit > 0 && (
                          <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                            <div className={`h-full rounded-full ${spent > category.limit ? 'bg-rose-500' : 'bg-blue-500'}`} style={{ width: `${percent}%` }} />
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Income Categories */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                    {t('finance.categoriesIncome')} <span className="text-[11px] font-normal text-gray-400">({currentMonthPrefix})</span>
                  </h3>
                </div>
                <button onClick={() => openCategoryCreate('income')} className="text-xs font-bold text-emerald-600 hover:underline">
                  {t('finance.addShortBtn')}
                </button>
              </div>
              {categoriesForType('income').length === 0 ? (
                <button
                  onClick={() => openCategoryCreate('income')}
                  className="w-full rounded-[22px] border border-dashed border-gray-300 bg-white p-5 text-center dark:border-gray-700 dark:bg-gray-800"
                >
                  <p className="text-sm font-bold text-gray-700 dark:text-gray-200">{t('finance.noIncCatsCard')}</p>
                </button>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {categoriesForType('income').map(category => {
                    const received = spentFor(category.name, 'income');
                    const percent = category.limit ? Math.min(100, (received / category.limit) * 100) : 0;
                    const displayCatName = translateBuiltInCategory(category.name, t);
                    return (
                      <article key={category.id} className="rounded-[18px] border border-gray-100 bg-white p-3.5 shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
                        <div className="mb-2 flex items-center gap-2.5">
                          <span className="text-xl">{category.emoji}</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{displayCatName}</p>
                            <p className="text-[10px] text-gray-400">
                              {category.limit > 0
                                ? t('finance.ofLimit', {
                                    spent: `₴${received.toLocaleString(intlLocale)}`,
                                    limit: `₴${category.limit.toLocaleString(intlLocale)}`,
                                  })
                                : `₴${received.toLocaleString(intlLocale)}`}
                            </p>
                          </div>
                          <button
                            onClick={() => openCategoryEdit(category)}
                            aria-label={`${t('common.edit')} ${displayCatName}`}
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-blue-600 dark:hover:bg-gray-700"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => removeBudgetCategory(category.id)}
                            aria-label={`${t('common.delete')} ${displayCatName}`}
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-900/20"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        {category.limit > 0 && (
                          <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${percent}%` }} />
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Operations with Income/Expense Split, Filters, and Itemized Receipts */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">{t('finance.operationsCount', { count: filteredTransactions.length })}</h3>
                <button onClick={openCreateTx} className="text-xs font-bold text-blue-600">
                  {t('finance.addShortBtn')}
                </button>
              </div>

              {/* Split tabs: All / Income / Expense */}
              <div className="mb-3 grid grid-cols-3 rounded-2xl bg-gray-100 p-1 dark:bg-gray-800">
                <button
                  type="button"
                  onClick={() => setTxTypeFilter('all')}
                  className={`rounded-xl py-2 text-xs font-bold transition-all ${
                    txTypeFilter === 'all' ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white' : 'text-gray-500'
                  }`}
                >
                  {t('finance.tabAll', { count: filteredTransactions.length })}
                </button>
                <button
                  type="button"
                  onClick={() => setTxTypeFilter('income')}
                  className={`rounded-xl py-2 text-xs font-bold transition-all ${
                    txTypeFilter === 'income' ? 'bg-white text-emerald-600 shadow-sm dark:bg-gray-700 dark:text-emerald-400' : 'text-gray-500'
                  }`}
                >
                  {t('finance.tabIncome', { count: splitStats.incomeCount })}
                </button>
                <button
                  type="button"
                  onClick={() => setTxTypeFilter('expense')}
                  className={`rounded-xl py-2 text-xs font-bold transition-all ${
                    txTypeFilter === 'expense' ? 'bg-white text-rose-600 shadow-sm dark:bg-gray-700 dark:text-rose-400' : 'text-gray-500'
                  }`}
                >
                  {t('finance.tabExpense', { count: splitStats.expenseCount })}
                </button>
              </div>

              {/* Split summary strip */}
              <div className="mb-3 grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 px-3 py-2 dark:border-emerald-900/30 dark:bg-emerald-900/15">
                  <p className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    {t('finance.opIncomeCur', { cur: splitStats.currency })}
                  </p>
                  <p className="text-sm font-black text-emerald-700 dark:text-emerald-300">
                    +{formatMoney(splitStats.incomeTotal, splitStats.currency, language)}
                  </p>
                </div>
                <div className="rounded-xl border border-rose-100 bg-rose-50/70 px-3 py-2 dark:border-rose-900/30 dark:bg-rose-900/15">
                  <p className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-400">
                    {t('finance.opExpenseCur', { cur: splitStats.currency })}
                  </p>
                  <p className="text-sm font-black text-rose-700 dark:text-rose-300">
                    -{formatMoney(splitStats.expenseTotal, splitStats.currency, language)}
                  </p>
                </div>
              </div>
              {splitStats.transferCount > 0 && (
                <p className="mb-2 text-[10px] text-gray-400">
                  {t('finance.transfersExcludedNote', { count: splitStats.transferCount })}
                </p>
              )}

              {/* Search & filters */}
              <div className="mb-3 space-y-2 rounded-2xl border border-gray-100 bg-white p-3 dark:border-gray-700/50 dark:bg-gray-800">
                <div className="flex items-center gap-2 rounded-xl bg-gray-50 px-3 py-2 dark:bg-gray-900">
                  <Search size={14} className="text-gray-400" />
                  <input
                    value={txSearch}
                    onChange={e => setTxSearch(e.target.value)}
                    placeholder={t('finance.searchPh')}
                    className="min-w-0 flex-1 bg-transparent text-xs outline-none dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <select
                    value={txCatFilter}
                    onChange={e => setTxCatFilter(e.target.value)}
                    className="w-full min-w-0 rounded-xl bg-gray-50 px-2.5 py-2 text-xs outline-none dark:bg-gray-900 dark:text-white sm:py-1.5 sm:text-[11px]"
                  >
                    <option value="all">{t('finance.allCats')}</option>
                    {allCategoryNames.map(c => (
                      <option key={c} value={c}>{translateBuiltInCategory(c, t)}</option>
                    ))}
                  </select>
                  <select
                    value={txAccountFilter}
                    onChange={e => setTxAccountFilter(e.target.value)}
                    className="w-full min-w-0 rounded-xl bg-gray-50 px-2.5 py-2 text-xs outline-none dark:bg-gray-900 dark:text-white sm:py-1.5 sm:text-[11px]"
                  >
                    <option value="all">{t('finance.allAccounts')}</option>
                    <option value="none">{t('finance.noAccount')}</option>
                    {scopedAccounts.map(a => (
                      <option key={a.id} value={String(a.id)}>{a.name}</option>
                    ))}
                  </select>
                  <select
                    value={txCurrencyFilter}
                    onChange={e => setTxCurrencyFilter(e.target.value as 'all' | CurrencyCode)}
                    className="w-full min-w-0 rounded-xl bg-gray-50 px-2.5 py-2 text-xs outline-none dark:bg-gray-900 dark:text-white sm:py-1.5 sm:text-[11px]"
                  >
                    <option value="all">{t('finance.allCurrencies')}</option>
                    {CURRENCIES.map(cur => (
                      <option key={cur} value={cur}>{cur}</option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredTransactions.length === 0 ? (
                <div className="rounded-[22px] bg-white p-6 text-center text-sm text-gray-400 dark:bg-gray-800">
                  {t('finance.noOpsFilter')}
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleTx.map(item => {
                    const acc = item.accountId ? financeAccounts.find(a => a.id === item.accountId) : undefined;
                    const cur: CurrencyCode = item.currency || 'UAH';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedTx(item)}
                        className="flex w-full items-center gap-3 rounded-[18px] border border-gray-100 bg-white p-3.5 text-left transition-colors hover:bg-gray-50 dark:border-gray-700/50 dark:bg-gray-800 dark:hover:bg-gray-700/40"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-50 text-xl dark:bg-gray-700">
                          {budgetCategories.find(category => category.name === item.category)?.emoji || (item.type === 'income' ? '💰' : '📦')}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{item.title}</p>
                            {isInternalTransfer(item) && (
                              <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                                {t('finance.txTransferBadge')}
                              </span>
                            )}
                            {isFopView && item.type === 'income' && isFopTaxableIncomeTx(item, fopConfig, financeAccounts) && (
                              <span className="shrink-0 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                                {t('fop.txIncomeBadge')}
                              </span>
                            )}
                            {isFopView && item.type === 'expense' && isTaxPaymentTx(item) && (
                              <span className="shrink-0 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                                {t('fop.txTaxBadge')}
                              </span>
                            )}
                            {item.goalId && goalTitleMap.has(item.goalId) && (
                              <span className="max-w-[140px] truncate shrink-0 rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                                🎯 {goalTitleMap.get(item.goalId)}
                              </span>
                            )}
                            {item.items && item.items.length > 0 && (
                              <span className="shrink-0 rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                                🧾 {t('finance.posShort', { count: item.items.length })}
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-gray-400">
                            {item.type === 'income' ? t('finance.txIncomeWord') : t('finance.txExpenseWord')} · {translateBuiltInCategory(item.category, t)} · {item.date}
                            {acc ? ` · ${acc.icon || '💳'} ${acc.name}` : ''}
                          </p>
                        </div>
                        <span className={`shrink-0 text-sm font-bold tabular-nums ${item.type === 'income' ? 'text-emerald-600' : 'text-gray-900 dark:text-white'}`}>
                          {item.type === 'income' ? '+' : '-'}{formatMoney(item.amount, cur, language)}
                        </span>
                      </button>
                    );
                  })}

                  {filteredTransactions.length > 15 && (
                    <button
                      type="button"
                      onClick={() => setShowAllTx(v => !v)}
                      className="w-full rounded-xl bg-white py-2.5 text-xs font-bold text-blue-600 shadow-xs dark:bg-gray-800 dark:text-blue-400"
                    >
                      {showAllTx ? t('finance.collapse15') : t('finance.showAllCount', { count: filteredTransactions.length })}
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>

        <Watermark />
      </div>

      {/* Transaction Detail Modal (Itemized Receipt Breakdown) */}
      <Modal isOpen={!!selectedTx} onClose={() => setSelectedTx(null)} title={selectedTx?.title || t('finance.itemDetailsTitle')}>
        {selectedTx && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-2xl bg-gray-50 p-4 dark:bg-gray-800">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`inline-block rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase ${
                    selectedTx.type === 'income' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                  }`}>
                    {selectedTx.type === 'income' ? t('finance.txIncomeOp') : t('finance.txExpenseOp')}
                  </span>
                  {isFopView && selectedTx.type === 'income' && isFopTaxableIncomeTx(selectedTx, fopConfig, financeAccounts) && (
                    <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                      {t('fop.txIncomeBadge')}
                    </span>
                  )}
                  {isFopView && selectedTx.type === 'expense' && isTaxPaymentTx(selectedTx) && (
                    <span className="rounded-lg bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                      {t('fop.txTaxBadge')}
                    </span>
                  )}
                  {selectedTx.goalId && goalTitleMap.has(selectedTx.goalId) && (
                    <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                      🎯 {goalTitleMap.get(selectedTx.goalId)}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  {translateBuiltInCategory(selectedTx.category, t)} · {selectedTx.date}
                </p>
                {selectedTx.merchant && (
                  <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">{t('finance.merchantLabel', { name: selectedTx.merchant })}</p>
                )}
              </div>
              <p className={`text-xl font-black tabular-nums ${selectedTx.type === 'income' ? 'text-emerald-600' : 'text-gray-900 dark:text-white'}`}>
                {selectedTx.type === 'income' ? '+' : '-'}{formatMoney(selectedTx.amount, selectedTx.currency || 'UAH', language)}
              </p>
            </div>

            {selectedTx.accountId && (
              <p className="text-xs text-gray-500">
                {t('finance.accountLabel')} <b>{financeAccounts.find(a => a.id === selectedTx.accountId)?.name || t('finance.deletedAccount')}</b> ({selectedTx.currency || 'UAH'})
              </p>
            )}

            {selectedTx.items && selectedTx.items.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-gray-100 bg-gray-50/70 p-3 dark:border-gray-700 dark:bg-gray-800/60">
                <p className="text-xs font-bold text-gray-700 dark:text-gray-200">
                  {t('finance.itemsDetailCount', { count: selectedTx.items.length })}
                </p>
                <div className="max-h-56 space-y-1.5 overflow-y-auto">
                  {selectedTx.items.map((it, idx) => (
                    <div key={idx} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs dark:bg-gray-900">
                      <span className="pr-2 font-medium text-gray-800 dark:text-gray-200">
                        {it.name}
                        {it.qty && it.qty > 1 ? <span className="ml-1 text-gray-400">× {it.qty}</span> : null}
                      </span>
                      <span className="shrink-0 font-bold text-gray-900 dark:text-white">
                        {formatMoney(it.price, selectedTx.currency || 'UAH', language)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedTx.note && (
              <p className="rounded-xl bg-amber-50/60 p-3 text-xs text-amber-900 dark:bg-amber-900/15 dark:text-amber-200">
                {selectedTx.note}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => openEditTx(selectedTx)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-50 py-3 text-xs font-bold text-blue-600 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-300"
              >
                <Pencil size={14} /> {t('common.edit')}
              </button>
              <button
                type="button"
                onClick={() => {
                  removeTransaction(selectedTx.id);
                  setSelectedTx(null);
                  toast.success(t('finance.opDeletedToast'));
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-50 py-3 text-xs font-bold text-rose-600 hover:bg-rose-100 dark:bg-rose-900/20"
              >
                <Trash2 size={14} /> {t('common.delete')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* New / Edit Transaction Modal */}
      <Modal
        isOpen={txOpen}
        onClose={() => {
          setTxOpen(false);
          setEditingTx(null);
        }}
        title={editingTx ? t('finance.editOpTitle') : t('finance.newOpTitle')}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
              {([['expense', t('finance.txExpenseWord')], ['income', t('finance.txIncomeWord')]] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setNewTx(current => ({ ...current, type: key, category: '' }))}
                  className={`flex-1 rounded-lg py-2 text-xs font-bold ${newTx.type === key ? 'bg-white shadow-sm dark:bg-gray-600' : 'text-gray-500'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
              {([['personal', t('mode.personal')], ['fop', t('mode.fop')]] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() =>
                    setNewTx(current => ({
                      ...current,
                      scope: key,
                      accountId: '',
                      category: '',
                      isFopIncome: key === 'fop',
                      isTaxPayment: key === 'fop' ? current.isTaxPayment : false,
                    }))
                  }
                  className={`flex-1 rounded-lg py-2 text-xs font-bold ${
                    newTx.scope === key
                      ? key === 'fop'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-white text-gray-900 shadow-sm dark:bg-gray-600 dark:text-white'
                      : 'text-gray-500'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <input
            value={newTx.title}
            onChange={event => setNewTx(current => ({ ...current, title: event.target.value }))}
            placeholder={t('finance.opNamePh')}
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              min="0"
              step="0.01"
              value={newTx.amount}
              onChange={event => setNewTx(current => ({ ...current, amount: event.target.value }))}
              placeholder={t('finance.amount')}
              className="col-span-2 rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
            />
            <select
              value={newTx.currency}
              onChange={event => setNewTx(current => ({ ...current, currency: event.target.value as CurrencyCode }))}
              disabled={Boolean(newTx.accountId)}
              className="rounded-xl bg-gray-50 p-3 text-xs font-bold text-gray-900 disabled:opacity-60 dark:bg-gray-800 dark:text-white"
            >
              {CURRENCIES.map(cur => (
                <option key={cur} value={cur}>{CURRENCY_META[cur].symbol} {cur}</option>
              ))}
            </select>
          </div>

          <input
            type="date"
            value={newTx.date}
            onChange={event => setNewTx(current => ({ ...current, date: event.target.value }))}
            className="w-full rounded-xl bg-gray-50 p-3 text-sm text-gray-900 dark:bg-gray-800 dark:text-white"
          />

          {financeAccounts.some(a => getAccountScope(a) === newTx.scope) && (
            <select
              value={newTx.accountId}
              onChange={event => {
                const val = event.target.value;
                const acc = financeAccounts.find(a => String(a.id) === val);
                setNewTx(current => ({
                  ...current,
                  accountId: val,
                  currency: acc ? acc.currency : current.currency,
                }));
              }}
              className="w-full rounded-xl bg-gray-50 p-3 text-sm text-gray-900 dark:bg-gray-800 dark:text-white"
            >
              <option value="">{t('finance.noAccBinding')}</option>
              {financeAccounts
                .filter(a => getAccountScope(a) === newTx.scope)
                .map(a => (
                  <option key={a.id} value={String(a.id)}>
                    {a.icon || '💳'} {a.name} ({a.currency} · {formatMoney(getAccountBalance(a.id), a.currency, language)})
                  </option>
                ))}
            </select>
          )}

          <select
            value={newTx.category}
            onChange={event => {
              const val = event.target.value;
              setNewTx(current => ({
                ...current,
                category: val,
                isTaxPayment: val === FOP_TAX_CATEGORY ? true : current.isTaxPayment,
              }));
            }}
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          >
            <option value="">{newTx.type === 'income' ? t('cat.Інший дохід') : t('cat.Без категорії')}</option>
            {categoriesForType(newTx.type, newTx.scope).map(category => (
              <option key={category.id} value={category.name}>
                {category.emoji} {translateBuiltInCategory(category.name, t)}
              </option>
            ))}
          </select>

          {strategicGoals.some(g => matchesGoalScope(g, newTx.scope)) && (
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
              {t('hub.goalLinkLabel')}
              <select
                value={newTx.goalId}
                onChange={e => setNewTx(c => ({ ...c, goalId: e.target.value }))}
                className="mt-1 w-full rounded-xl bg-gray-50 p-3 text-sm font-normal text-gray-900 dark:bg-gray-800 dark:text-white"
              >
                <option value="">{t('hub.noGoalOption')}</option>
                {strategicGoals
                  .filter(g => matchesGoalScope(g, newTx.scope))
                  .map(g => (
                    <option key={g.id} value={String(g.id)}>
                      🎯 {g.title}
                    </option>
                  ))}
              </select>
            </label>
          )}

          {newTx.scope === 'fop' && newTx.type === 'income' && (
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs font-semibold text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-900/15 dark:text-emerald-200">
              <input
                type="checkbox"
                checked={newTx.isFopIncome}
                onChange={e => setNewTx(c => ({ ...c, isFopIncome: e.target.checked }))}
                className="h-4 w-4 rounded accent-emerald-600"
              />
              <span>{t('fop.includeInFopIncome')}</span>
            </label>
          )}

          {newTx.scope === 'fop' && newTx.type === 'expense' && (
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs font-semibold text-amber-900 dark:border-amber-900/40 dark:bg-amber-900/15 dark:text-amber-200">
              <input
                type="checkbox"
                checked={newTx.isTaxPayment}
                onChange={e =>
                  setNewTx(c => ({
                    ...c,
                    isTaxPayment: e.target.checked,
                    category: e.target.checked ? FOP_TAX_CATEGORY : c.category,
                  }))
                }
                className="h-4 w-4 rounded accent-amber-600"
              />
              <span>{t('fop.markAsTaxPayment')}</span>
            </label>
          )}

          {/* Optional itemized goods list */}
          <div className="space-y-2 rounded-xl border border-gray-100 bg-gray-50/60 p-2.5 dark:border-gray-700 dark:bg-gray-800/40">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-600 dark:text-gray-300">
                {t('finance.positionsTitle', { count: newTxItems.length })}
              </span>
              <button
                type="button"
                onClick={() => setNewTxItems(prev => [...prev, { name: '', qty: 1, price: 0 }])}
                className="flex items-center gap-1 text-[11px] font-bold text-blue-600"
              >
                <Plus size={12} /> {t('finance.addItemBtn')}
              </button>
            </div>
            {newTxItems.map((it, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-1.5 sm:flex-nowrap">
                <input
                  value={it.name}
                  onChange={e => setNewTxItems(prev => prev.map((r, i) => i === idx ? { ...r, name: e.target.value } : r))}
                  placeholder={t('finance.itemPh')}
                  className="min-w-[120px] flex-1 rounded-lg bg-white px-2.5 py-1.5 text-xs dark:bg-gray-900"
                />
                <input
                  type="number"
                  min="1"
                  value={it.qty ?? 1}
                  onChange={e => setNewTxItems(prev => prev.map((r, i) => i === idx ? { ...r, qty: Number(e.target.value) || 1 } : r))}
                  className="w-14 rounded-lg bg-white px-1.5 py-1.5 text-center text-xs dark:bg-gray-900 sm:w-12"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={it.price}
                  onChange={e => setNewTxItems(prev => prev.map((r, i) => i === idx ? { ...r, price: Number(e.target.value) || 0 } : r))}
                  placeholder={t('finance.pricePh')}
                  className="w-20 rounded-lg bg-white px-2 py-1.5 text-right text-xs dark:bg-gray-900 sm:w-16"
                />
                <button
                  type="button"
                  onClick={() => setNewTxItems(prev => prev.filter((_, i) => i !== idx))}
                  aria-label={t('common.delete')}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-gray-400 hover:bg-rose-50 hover:text-rose-500 sm:h-7 sm:w-7"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          <input
            value={newTx.note}
            onChange={e => setNewTx(c => ({ ...c, note: e.target.value }))}
            placeholder={t('finance.noteOptPh')}
            className="w-full rounded-xl bg-gray-50 p-3 text-xs text-gray-900 dark:bg-gray-800 dark:text-white"
          />

          <button onClick={saveTransaction} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">
            {t('finance.saveOpBtn')}
          </button>
        </div>
      </Modal>

      {/* Create / Edit Finance Account Modal */}
      <Modal
        isOpen={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        title={editingAccount ? t('finance.editAccTitle') : t('finance.newAccTitle')}
      >
        <div className="space-y-4">
          <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
            {([['personal', t('mode.personal')], ['fop', t('mode.fop')]] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setAccountForm(f => ({ ...f, scope: key }))}
                className={`flex-1 rounded-lg py-2 text-xs font-bold ${
                  accountForm.scope === key
                    ? key === 'fop'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-white text-gray-900 shadow-sm dark:bg-gray-600 dark:text-white'
                    : 'text-gray-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {([
              ['card', `💳 ${t('finance.accountTypeCard')}`],
              ['cash', `💵 ${t('finance.accountTypeCash')}`],
              ['savings', `🏦 ${t('finance.accountTypeSavings')}`],
            ] as const).map(([kind, label]) => (
              <button
                key={kind}
                type="button"
                onClick={() =>
                  setAccountForm(f => ({
                    ...f,
                    kind,
                    icon: kind === 'cash' ? '💵' : kind === 'savings' ? '🏦' : '💳',
                  }))
                }
                className={`rounded-xl py-2.5 text-xs font-bold ${
                  accountForm.kind === kind
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <input
            value={accountForm.name}
            onChange={e => setAccountForm(f => ({ ...f, name: e.target.value }))}
            placeholder={accountForm.scope === 'fop' ? t('finance.accNamePhFop') : t('finance.accNamePh')}
            className="w-full rounded-xl bg-gray-50 p-3 text-sm text-gray-900 dark:bg-gray-800 dark:text-white"
          />

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-bold text-gray-500">
              {t('finance.currencyLabel')}
              <select
                value={accountForm.currency}
                onChange={e => setAccountForm(f => ({ ...f, currency: e.target.value as CurrencyCode }))}
                className="mt-1 w-full rounded-xl bg-gray-50 p-3 text-sm font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
              >
                {CURRENCIES.map(cur => (
                  <option key={cur} value={cur}>{translateCurrencyLabel(cur, t)}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold text-gray-500">
              {t('finance.initialBalance')}
              <input
                type="number"
                step="0.01"
                value={accountForm.initialBalance}
                onChange={e => setAccountForm(f => ({ ...f, initialBalance: e.target.value }))}
                className="mt-1 w-full rounded-xl bg-gray-50 p-3 text-sm font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
              />
            </label>
          </div>

          <button onClick={saveAccount} className="w-full rounded-xl bg-blue-600 py-3 font-bold text-white">
            {editingAccount ? t('finance.saveAccBtn') : t('finance.createAccBtn')}
          </button>

          {editingAccount && (
            <button
              type="button"
              onClick={() => {
                removeFinanceAccount(editingAccount.id);
                setAccountModalOpen(false);
                toast.success(t('finance.accDeletedToast'));
              }}
              className="flex w-full items-center justify-center gap-1.5 py-1 text-xs font-bold text-rose-500"
            >
              <Trash2 size={14} /> {t('finance.deleteAccBtn')}
            </button>
          )}
        </div>
      </Modal>

      {/* Transfer Between Accounts Modal */}
      <Modal isOpen={accTransferOpen} onClose={() => setAccTransferOpen(false)} title={t('finance.accTransferTitle')}>
        <div className="space-y-4">
          <p className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300">
            {t('finance.crossContourTransferHint')}
          </p>
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-500">
            {t('finance.fromAccount')}
            <select
              value={accTransferForm.fromId}
              onChange={e => setAccTransferForm(f => ({ ...f, fromId: e.target.value }))}
              className="mt-1 w-full rounded-xl bg-gray-50 p-3 text-sm text-gray-900 dark:bg-gray-800 dark:text-white"
            >
              {financeAccounts.map(a => (
                <option key={a.id} value={String(a.id)}>
                  {a.icon || '💳'} [{getAccountScope(a) === 'fop' ? t('mode.fop') : t('mode.personal')}] {a.name} ({formatMoney(getAccountBalance(a.id), a.currency, language)})
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-bold uppercase tracking-wider text-gray-500">
            {t('finance.toAccount')}
            <select
              value={accTransferForm.toId}
              onChange={e => setAccTransferForm(f => ({ ...f, toId: e.target.value }))}
              className="mt-1 w-full rounded-xl bg-gray-50 p-3 text-sm text-gray-900 dark:bg-gray-800 dark:text-white"
            >
              {financeAccounts.map(a => (
                <option key={a.id} value={String(a.id)}>
                  {a.icon || '💳'} [{getAccountScope(a) === 'fop' ? t('mode.fop') : t('mode.personal')}] {a.name} ({formatMoney(getAccountBalance(a.id), a.currency, language)})
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-bold uppercase tracking-wider text-gray-500">
            {t('finance.debitAmount', { cur: fromAccObj?.currency || 'UAH' })}
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={accTransferForm.amount}
              onChange={e => setAccTransferForm(f => ({ ...f, amount: e.target.value }))}
              className="mt-1 w-full rounded-xl bg-gray-50 p-3 text-sm text-gray-900 dark:bg-gray-800 dark:text-white"
            />
          </label>

          {isCrossCurrency && toAccObj && (
            <label className="block text-xs font-bold uppercase tracking-wider text-amber-600">
              {t('finance.creditCrossCurrency', { cur: toAccObj.currency })}
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={accTransferForm.targetAmount}
                onChange={e => setAccTransferForm(f => ({ ...f, targetAmount: e.target.value }))}
                placeholder={t('finance.receivedAmtPh', { cur: toAccObj.currency })}
                className="mt-1 w-full rounded-xl bg-amber-50 p-3 text-sm text-gray-900 dark:bg-amber-900/20 dark:text-white"
              />
            </label>
          )}

          <input
            value={accTransferForm.note}
            onChange={e => setAccTransferForm(f => ({ ...f, note: e.target.value }))}
            placeholder={t('finance.noteOptPh')}
            className="w-full rounded-xl bg-gray-50 p-3 text-sm text-gray-900 dark:bg-gray-800 dark:text-white"
          />

          <button
            onClick={executeAccountTransfer}
            disabled={!accTransferForm.amount || Number(accTransferForm.amount) <= 0 || accTransferForm.fromId === accTransferForm.toId}
            className="w-full rounded-xl bg-emerald-600 py-3.5 font-bold text-white disabled:opacity-40"
          >
            {t('finance.executeTransferBtn')}
          </button>
        </div>
      </Modal>

      {/* Create / Edit SavingsGoal Modal */}
      <Modal
        isOpen={goalOpen}
        onClose={() => {
          setGoalOpen(false);
          setEditingSavingsGoal(null);
        }}
        title={editingSavingsGoal ? t('finance.editIndicatorTitle') : t('finance.newIndicatorTitle')}
      >
        <div className="space-y-4">
          <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
            {([['personal', t('mode.personal')], ['fop', t('mode.fop')]] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setNewGoal(current => ({ ...current, scope: key }))}
                className={`flex-1 rounded-lg py-2 text-xs font-bold ${
                  newGoal.scope === key
                    ? key === 'fop'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-white text-gray-900 shadow-sm dark:bg-gray-600 dark:text-white'
                    : 'text-gray-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            value={newGoal.title}
            onChange={event => setNewGoal(current => ({ ...current, title: event.target.value }))}
            placeholder={t('finance.indicatorNamePh')}
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-[11px] font-bold uppercase text-gray-500">
              {t('finance.desiredAmtUah')}
              <input
                type="number"
                value={newGoal.target}
                onChange={event => setNewGoal(current => ({ ...current, target: event.target.value }))}
                placeholder="100000"
                className="mt-1 w-full rounded-xl bg-gray-50 p-3 text-sm font-normal text-gray-900 dark:bg-gray-800 dark:text-white"
              />
            </label>
            <label className="block text-[11px] font-bold uppercase text-gray-500">
              {t('finance.currentAmtUah')}
              <input
                type="number"
                value={newGoal.current}
                onChange={event => setNewGoal(current => ({ ...current, current: event.target.value }))}
                placeholder="0"
                className="mt-1 w-full rounded-xl bg-gray-50 p-3 text-sm font-normal text-gray-900 dark:bg-gray-800 dark:text-white"
              />
            </label>
          </div>
          <select
            value={newGoal.kind}
            onChange={event => setNewGoal(current => ({ ...current, kind: event.target.value as SavingsGoal['kind'] }))}
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          >
            <option value="piggybank">{t('finance.piggybankGroup')}</option>
            <option value="reserve">{t('finance.reservesGroup')}</option>
            <option value="cushion">{t('finance.cushionGroup')}</option>
          </select>
          <select
            value={newGoal.strategicLink}
            onChange={event => setNewGoal(current => ({ ...current, strategicLink: event.target.value }))}
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          >
            <option value="">{t('finance.noStratGoal')}</option>
            {scopedStrategicGoals.map(goal => [
              <option key={goal.id} value={goal.id}>
                {t('finance.goalPrefix', { title: goal.title })}
              </option>,
              ...goal.steps.map(step => (
                <option key={step.id} value={`${goal.id}:${step.id}`}>
                  {t('finance.stepPrefix', { title: step.title })}
                </option>
              )),
            ])}
          </select>
          <EmojiPicker value={newGoal.icon} onChange={icon => setNewGoal(current => ({ ...current, icon }))} />
          <button onClick={saveGoal} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">
            {editingSavingsGoal ? t('common.saveChanges') : t('finance.createIndicatorBtn')}
          </button>
          {editingSavingsGoal && (
            <button
              onClick={() => {
                removeSavingsGoal(editingSavingsGoal.id);
                setEditingSavingsGoal(null);
                setGoalOpen(false);
              }}
              className="flex w-full items-center justify-center gap-1.5 py-1 text-xs font-bold text-rose-500"
            >
              <Trash2 size={14} /> {t('finance.deleteIndicatorBtn')}
            </button>
          )}
        </div>
      </Modal>

      {/* Create / Edit Category Modal */}
      <Modal
        isOpen={categoryOpen}
        onClose={() => {
          setCategoryOpen(false);
          setEditingCategory(null);
        }}
        title={editingCategory ? t('finance.editCatTitle') : t('finance.newCatTitle')}
      >
        <div className="space-y-4">
          <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
            {([['expense', t('finance.filterExpense')], ['income', t('finance.filterIncome')]] as const).map(([type, label]) => (
              <button
                key={type}
                onClick={() => setNewCategory(current => ({ ...current, type }))}
                className={`flex-1 rounded-lg py-2 text-sm font-bold ${newCategory.type === type ? 'bg-white shadow-sm dark:bg-gray-600' : 'text-gray-500'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
            {([['personal', t('mode.personal')], ['fop', t('mode.fop')], ['both', t('mode.both')]] as const).map(([sc, label]) => (
              <button
                key={sc}
                type="button"
                onClick={() => setNewCategory(current => ({ ...current, scope: sc }))}
                className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                  newCategory.scope === sc
                    ? sc === 'fop'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-white text-gray-900 shadow-sm dark:bg-gray-600 dark:text-white'
                    : 'text-gray-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            value={newCategory.name}
            onChange={event => setNewCategory(current => ({ ...current, name: event.target.value }))}
            placeholder={t('finance.catNamePh')}
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          />
          <EmojiPicker value={newCategory.emoji} onChange={emoji => setNewCategory(current => ({ ...current, emoji }))} />
          <input
            type="number"
            value={newCategory.limit}
            onChange={event => setNewCategory(current => ({ ...current, limit: event.target.value }))}
            placeholder={newCategory.type === 'expense' ? t('finance.monthlyLimitPh') : t('finance.incomePlanOptPh')}
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          />
          <button onClick={saveCategory} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">
            {editingCategory ? t('common.saveChanges') : t('finance.addCatBtn')}
          </button>
          {editingCategory && (
            <button
              onClick={() => {
                removeBudgetCategory(editingCategory.id);
                setEditingCategory(null);
                setCategoryOpen(false);
              }}
              className="flex w-full items-center justify-center gap-2 py-1 text-xs font-bold text-rose-500"
            >
              <Trash2 size={14} /> {t('finance.deleteCatBtn')}
            </button>
          )}
        </div>
      </Modal>

      {/* Edit Monthly Targets Modal */}
      <Modal isOpen={metricsOpen} onClose={() => setMetricsOpen(false)} title={t('finance.monthlyTargetsTitle')}>
        <div className="space-y-4">
          <p className="rounded-xl bg-blue-50 p-3 text-xs text-blue-700 dark:bg-blue-900/20 dark:text-blue-300">
            {t('finance.monthlyTargetsHint')}
          </p>
          {([
            ['income', t('finance.desiredIncomeLabel')],
            ['expenseLimit', t('finance.monthlyLimitLabel')],
            ['savingsTarget', t('finance.desiredSavingsLabel')],
          ] as const).map(([key, label]) => (
            <label key={key} className="block text-xs font-bold uppercase tracking-wider text-gray-500">
              {label}
              <input
                type="number"
                value={metrics[key]}
                onChange={event => setMetrics(current => ({ ...current, [key]: event.target.value }))}
                className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 text-base font-normal text-gray-900 dark:bg-gray-800 dark:text-white"
              />
            </label>
          ))}
          <button onClick={saveMetrics} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">
            {t('finance.saveTargetsBtn')}
          </button>
        </div>
      </Modal>

      {/* Quick Add / Subtract Funds Modal */}
      <Modal isOpen={!!fundGoal} onClose={() => setFundGoal(null)} title={t('finance.changeFundTitle')}>
        <div className="space-y-4">
          <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
            <p className="text-sm font-bold text-gray-900 dark:text-white">
              {fundGoal?.icon} {fundGoal?.title}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {t('finance.nowAndTarget', {
                current: formatMoney(fundGoal?.current || 0, 'UAH', language),
                target: formatMoney(fundGoal?.target || 0, 'UAH', language),
              })}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[500, 1000, 2500, 5000].map(preset => (
              <button
                key={preset}
                type="button"
                onClick={() => setFundAmount(String(preset))}
                className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-600 dark:bg-blue-900/25 dark:text-blue-300"
              >
                +₴{preset.toLocaleString(intlLocale)}
              </button>
            ))}
          </div>
          <input
            type="number"
            min="1"
            value={fundAmount}
            onChange={event => setFundAmount(event.target.value)}
            placeholder={t('finance.enterAmtPh')}
            className="w-full rounded-xl bg-gray-50 p-3 text-gray-900 dark:bg-gray-800 dark:text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => addFunds(-1)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-50 py-3 text-sm font-bold text-rose-600 hover:bg-rose-100 dark:bg-rose-900/25 dark:text-rose-300"
            >
              <Minus size={15} /> {t('finance.withdrawBtn')}
            </button>
            <button
              onClick={() => addFunds(1)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700"
            >
              <Plus size={15} /> {t('finance.depositBtn')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Transfer / Redirect Funds Modal */}
      <Modal isOpen={transferOpen} onClose={() => setTransferOpen(false)} title={t('finance.redirectModalTitle')}>
        <div className="space-y-4">
          <p className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300">
            {t('finance.redirectModalHint')}
          </p>
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-500">
            {t('finance.fromSource')}
            <select
              value={transferForm.fromId}
              onChange={e => setTransferForm(f => ({ ...f, fromId: e.target.value }))}
              className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 text-sm font-normal text-gray-900 dark:bg-gray-800 dark:text-white"
            >
              <option value="balance">{t('finance.freeBalanceOpt', { amount: formatMoney(currencyBalances.UAH, 'UAH', language) })}</option>
              {scopedSavingsGoals.map(g => (
                <option key={g.id} value={g.id}>
                  {g.icon} {g.title} ({formatMoney(g.current, 'UAH', language)})
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-bold uppercase tracking-wider text-gray-500">
            {t('finance.toDest')}
            <select
              value={transferForm.toId}
              onChange={e => setTransferForm(f => ({ ...f, toId: e.target.value }))}
              className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 text-sm font-normal text-gray-900 dark:bg-gray-800 dark:text-white"
            >
              <option value="balance">{t('finance.freeBalanceOpt', { amount: formatMoney(currencyBalances.UAH, 'UAH', language) })}</option>
              {scopedSavingsGoals.map(g => (
                <option key={g.id} value={g.id}>
                  {g.icon} {g.title} ({formatMoney(g.current, 'UAH', language)} / {formatMoney(g.target, 'UAH', language)})
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-bold uppercase tracking-wider text-gray-500">
            {t('finance.transferAmtUah')}
            <input
              type="number"
              min="1"
              value={transferForm.amount}
              onChange={e => setTransferForm(f => ({ ...f, amount: e.target.value }))}
              placeholder={t('finance.amtExamplePh')}
              className="mt-1.5 w-full rounded-xl bg-gray-50 p-3 text-sm font-normal text-gray-900 dark:bg-gray-800 dark:text-white"
            />
          </label>

          <input
            value={transferForm.note}
            onChange={e => setTransferForm(f => ({ ...f, note: e.target.value }))}
            placeholder={t('finance.noteOptPh')}
            className="w-full rounded-xl bg-gray-50 p-3 text-sm text-gray-900 dark:bg-gray-800 dark:text-white"
          />

          <button
            onClick={executeTransfer}
            disabled={!transferForm.amount || Number(transferForm.amount) <= 0 || transferForm.fromId === transferForm.toId}
            className="w-full rounded-xl bg-emerald-600 py-3.5 font-bold text-white disabled:opacity-40"
          >
            {t('finance.redirectFundsBtn')}
          </button>
        </div>
      </Modal>

      <AIAssistantModal isOpen={receiptOpen} onClose={() => setReceiptOpen(false)} initialTab="receipt" />
      <StatementImportModal isOpen={importOpen} onClose={() => setImportOpen(false)} />

      {/* FOP Tax Configuration Modal */}
      <Modal isOpen={fopModalOpen} onClose={() => setFopModalOpen(false)} title={t('fop.configModalTitle')} size="lg">
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-gray-200 bg-gray-50/70 p-3.5 dark:border-gray-700 dark:bg-gray-800/60">
            <div>
              <p className="text-sm font-bold text-gray-900 dark:text-white">{t('fop.enableModeLabel')}</p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">{t('fop.enableModeDesc')}</p>
            </div>
            <button
              type="button"
              onClick={() => setFopDraft(d => ({ ...d, enabled: !d.enabled }))}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${fopDraft.enabled ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-600'}`}
              aria-label={t('fop.enableModeLabel')}
            >
              <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${fopDraft.enabled ? 'left-6' : 'left-1'}`} />
            </button>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500">{t('fop.groupLabel')}</p>
            <div className="grid grid-cols-3 gap-2">
              {([1, 2, 3] as FopGroup[]).map(g => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    const preset = getDefaultFopConfig(g);
                    setFopDraft(d => ({
                      ...preset,
                      enabled: true,
                      showTaxDeadlines: d.showTaxDeadlines,
                      includeAllNonTransferIncome: d.includeAllNonTransferIncome,
                      fxRates: d.fxRates,
                    }));
                  }}
                  className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                    fopDraft.group === g
                      ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                      : 'border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300'
                  }`}
                >
                  {t('fop.groupBadge', { group: g })}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {fopDraft.group === 3 ? (
              <>
                <label className="text-xs font-bold text-gray-500">
                  {t('fop.singleTaxPctLabel')}
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={fopDraft.singleTaxRatePct}
                    onChange={e => setFopDraft(d => ({ ...d, singleTaxRatePct: Math.max(0, Number(e.target.value) || 0) }))}
                    className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-sm font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
                  />
                </label>
                <label className="text-xs font-bold text-gray-500">
                  {t('fop.militaryPctLabel')}
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={fopDraft.militaryLevyPct}
                    onChange={e => setFopDraft(d => ({ ...d, militaryLevyPct: Math.max(0, Number(e.target.value) || 0) }))}
                    className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-sm font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
                  />
                </label>
              </>
            ) : (
              <>
                <label className="text-xs font-bold text-gray-500">
                  {t('fop.fixedSingleTaxLabel')}
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={fopDraft.fixedMonthlySingleTaxUah}
                    onChange={e => setFopDraft(d => ({ ...d, fixedMonthlySingleTaxUah: Math.max(0, Number(e.target.value) || 0) }))}
                    className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-sm font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
                  />
                </label>
                <label className="text-xs font-bold text-gray-500">
                  {t('fop.fixedMilitaryLabel')}
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={fopDraft.fixedMonthlyMilitaryLevyUah}
                    onChange={e => setFopDraft(d => ({ ...d, fixedMonthlyMilitaryLevyUah: Math.max(0, Number(e.target.value) || 0) }))}
                    className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-sm font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
                  />
                </label>
              </>
            )}

            <label className="text-xs font-bold text-gray-500">
              {t('fop.monthlyEsvLabel')}
              <input
                type="number"
                step="1"
                min="0"
                value={fopDraft.monthlyEsvUah}
                onChange={e => setFopDraft(d => ({ ...d, monthlyEsvUah: Math.max(0, Number(e.target.value) || 0) }))}
                className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-sm font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
              />
            </label>

            <label className="text-xs font-bold text-gray-500">
              {t('fop.annualLimitInputLabel')}
              <input
                type="number"
                step="1000"
                min="0"
                value={fopDraft.annualLimitUah}
                onChange={e => setFopDraft(d => ({ ...d, annualLimitUah: Math.max(0, Number(e.target.value) || 0) }))}
                className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-sm font-bold text-gray-900 dark:bg-gray-800 dark:text-white"
              />
            </label>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-gray-50/70 p-3 dark:border-gray-700 dark:bg-gray-800/40">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">{t('fop.fxRatesTitle')}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(['USD', 'EUR', 'PLN', 'GBP'] as const).map(cur => (
                <label key={cur} className="text-[11px] font-bold text-gray-500">
                  {cur} → ₴
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={fopDraft.fxRates[cur]}
                    onChange={e =>
                      setFopDraft(d => ({
                        ...d,
                        fxRates: { ...d.fxRates, [cur]: Math.max(0.01, Number(e.target.value) || 1) },
                      }))
                    }
                    className="mt-1 w-full rounded-lg bg-white px-2.5 py-2 text-xs font-bold text-gray-900 dark:bg-gray-900 dark:text-white"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-200">
              <input
                type="checkbox"
                checked={fopDraft.showTaxDeadlines}
                onChange={e => setFopDraft(d => ({ ...d, showTaxDeadlines: e.target.checked }))}
                className="h-4 w-4 rounded accent-blue-600"
              />
              <span>{t('fop.showDeadlinesOpt')}</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-200">
              <input
                type="checkbox"
                checked={fopDraft.includeAllNonTransferIncome}
                onChange={e => setFopDraft(d => ({ ...d, includeAllNonTransferIncome: e.target.checked }))}
                className="h-4 w-4 rounded accent-blue-600"
              />
              <span>{t('fop.includeAllIncomeOpt')}</span>
            </label>
          </div>

          <button
            type="button"
            onClick={saveFopSettings}
            className="min-h-[44px] w-full rounded-xl bg-blue-600 py-3 font-bold text-white hover:bg-blue-700"
          >
            {t('fop.saveConfigBtn')}
          </button>
        </div>
      </Modal>

      <Modal isOpen={aiFinOpen} onClose={() => setAiFinOpen(false)} title={t('finance.aiBudgetModalTitle')} size="lg">
        {aiFinLoading ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Loader2 size={28} className="animate-spin text-indigo-600" />
            <p className="mt-3 text-sm font-semibold text-gray-600 dark:text-gray-300">{t('finance.aiAnalyzingFin')}</p>
          </div>
        ) : aiFinError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs leading-relaxed text-rose-600 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-400">
            {aiFinError}
          </div>
        ) : aiFinResult ? (
          <div className="space-y-4">
            <p className="rounded-2xl bg-indigo-50 p-3 text-xs leading-relaxed text-indigo-900 dark:bg-indigo-900/20 dark:text-indigo-200">
              {aiFinResult.summary}
            </p>

            {aiFinResult.tips.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">{t('finance.aiTipsHeading')}</p>
                {aiFinResult.tips.map((tip, i) => (
                  <p key={i} className="rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                    • {tip}
                  </p>
                ))}
              </div>
            )}

            {aiFinResult.limitSuggestions.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">{t('finance.aiLimitsHeading')}</p>
                {aiFinResult.limitSuggestions.map((s, i) => {
                  const cat = budgetCategories.find(c => c.id === s.categoryId);
                  return (
                    <div key={i} className="rounded-xl border border-gray-100 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-gray-900 dark:text-white">{translateBuiltInCategory(s.categoryName, t)}</p>
                          <p className="text-[11px] text-gray-400">
                            {t('finance.wasLimit')} ₴{s.currentLimit.toLocaleString(intlLocale)} → {t('finance.willBeLimit')} <b className="text-emerald-600">₴{s.recommendedLimit.toLocaleString(intlLocale)}</b>
                          </p>
                        </div>
                        {cat && (
                          <button
                            type="button"
                            onClick={() => {
                              updateBudgetCategory({ ...cat, limit: Math.max(0, Math.round(s.recommendedLimit)) });
                              toast.success(t('finance.limitUpdatedToast', { name: translateBuiltInCategory(cat.name, t) }));
                            }}
                            className="flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <Check size={12} /> {t('finance.applyBtn')}
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 text-[11px] text-gray-500 dark:text-gray-400">{s.reason}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function Metric({ label, value, icon, color }: { label: string; value: string; icon: React.ReactNode; color: string }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 truncate text-[9px] uppercase tracking-wider text-gray-400">{label}</p>
      <p className={`flex items-center gap-1 break-words text-xs font-bold sm:text-sm ${color}`}>
        {icon}
        <span className="truncate">{value}</span>
      </p>
    </div>
  );
}

function FundGroup({
  title,
  icon,
  goals,
  open,
  onToggle,
  onFund,
  onEdit,
  onTransfer,
  t,
  intlLocale,
}: {
  title: string;
  icon: React.ReactNode;
  goals: SavingsGoal[];
  open: boolean;
  onToggle: () => void;
  onFund: (goal: SavingsGoal) => void;
  onEdit: (goal: SavingsGoal) => void;
  onTransfer: (goal: SavingsGoal) => void;
  t: TranslateFn;
  intlLocale: string;
}) {
  const total = goals.reduce((sum, goal) => sum + goal.current, 0);
  const target = goals.reduce((sum, goal) => sum + goal.target, 0);

  return (
    <article className="overflow-hidden rounded-[20px] border border-gray-100 bg-white shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
      <button onClick={onToggle} className="flex w-full items-center gap-3 p-4 text-left">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/20">{icon}</div>
        <div className="flex-1">
          <p className="text-sm font-bold text-gray-900 dark:text-white">{title}</p>
          <p className="text-xs text-gray-400">
            {t('finance.ofLimit', {
              spent: `₴${total.toLocaleString(intlLocale)}`,
              limit: `₴${target.toLocaleString(intlLocale)}`,
            })}
          </p>
        </div>
        <ChevronDown size={17} className={`text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="space-y-2 border-t border-gray-100 p-3 dark:border-gray-700">
          {goals.length === 0 ? (
            <p className="py-3 text-center text-xs text-gray-400">{t('finance.noIndicatorsYet')}</p>
          ) : (
            goals.map(goal => {
              const pct = goal.target > 0 ? Math.min(100, Math.round((goal.current / goal.target) * 100)) : 0;
              return (
                <div key={goal.id} className="rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl">{goal.icon}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-gray-900 dark:text-white">{goal.title}</p>
                      <p className="text-[10px] text-gray-500">
                        ₴{goal.current.toLocaleString(intlLocale)} / ₴{goal.target.toLocaleString(intlLocale)} ({pct}%)
                      </p>
                    </div>
                    <button
                      onClick={() => onFund(goal)}
                      title={t('finance.changeAmtAria')}
                      className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-900/25 dark:text-emerald-300"
                    >
                      <Wallet size={14} />
                    </button>
                    <button
                      onClick={() => onTransfer(goal)}
                      title={t('finance.redirectFundsBtn')}
                      className="rounded-lg bg-blue-50 p-1.5 text-blue-600 hover:bg-blue-100 dark:bg-blue-900/25 dark:text-blue-300"
                    >
                      <ArrowLeftRight size={14} />
                    </button>
                    <button
                      onClick={() => onEdit(goal)}
                      title={t('finance.editGoalAria')}
                      className="rounded-lg bg-white p-1.5 text-gray-500 hover:text-gray-800 dark:bg-gray-700 dark:text-gray-300"
                    >
                      <Pencil size={14} />
                    </button>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                    <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </article>
  );
}
