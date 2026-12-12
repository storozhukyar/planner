import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckSquare,
  FileSpreadsheet,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from './Modal';
import {
  CURRENCY_META,
  formatMoney,
  useAppContext,
  type CurrencyCode,
  type FinanceAccount,
  type Transaction,
} from '../context/AppContext';
import { useLanguage, type TranslateFn } from '../i18n/LanguageContext';
import { translateBuiltInCategory } from '../i18n/helpers';
import { toDateStr } from '../utils/date';
import {
  FOP_TAX_CATEGORY,
  getAccountScope,
  isFopTaxableIncomeTx,
  isTaxPaymentTx,
  matchesGoalScope,
  type WorkspaceMode,
} from '../utils/fop';

interface StatementImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ParsedSheetData {
  sheetNames: string[];
  activeSheet: string;
  headers: string[];
  rows: unknown[][];
}

interface ParsedWorkbook {
  sheetNames: string[];
  sheets: Record<string, unknown[][]>;
}

interface ColumnMapping {
  dateCol: number;
  titleCol: number;
  amountCol: number;
  debitCol: number;
  creditCol: number;
  currencyCol: number;
  categoryCol: number;
  noteCol: number;
  externalIdCol: number;
}

interface ImportRow {
  rowIndex: number;
  date: string;
  title: string;
  amount: number;
  type: 'income' | 'expense';
  currency: CurrencyCode;
  category: string;
  note?: string;
  externalId?: string;
  isDuplicate: boolean;
  selected: boolean;
  isFopIncome?: boolean;
  isTaxPayment?: boolean;
}

const CURRENCIES: CurrencyCode[] = ['UAH', 'USD', 'EUR', 'PLN', 'GBP'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function normalizeDate(val: unknown): string {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return `${val.getFullYear()}-${pad2(val.getMonth() + 1)}-${pad2(val.getDate())}`;
  }
  if (typeof val === 'number' && Number.isFinite(val) && val > 20000 && val < 90000) {
    // Excel serial date (days since 1899-12-30) -> UTC date
    const utcMs = Math.round((val - 25569) * 86400 * 1000);
    const d = new Date(utcMs);
    if (!Number.isNaN(d.getTime())) {
      return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
    }
  }
  const s = String(val ?? '').trim();
  if (!s) return toDateStr();

  // YYYY-MM-DD (optionally with time)
  const isoMatch = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${pad2(Number(isoMatch[2]))}-${pad2(Number(isoMatch[3]))}`;
  }

  // DD.MM.YYYY or DD/MM/YYYY or DD-MM-YYYY (with optional HH:mm:ss)
  const dmyMatch = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) year += 2000;
    const day = second > 12 ? second : first;
    const month = second > 12 ? first : second;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  const fallback = new Date(s);
  if (!Number.isNaN(fallback.getTime())) {
    return `${fallback.getFullYear()}-${pad2(fallback.getMonth() + 1)}-${pad2(fallback.getDate())}`;
  }
  return toDateStr();
}

function parseNumeric(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  let s = String(val ?? '').trim();
  if (!s) return null;
  s = s
    .replace(/\u2212/g, '-')
    .replace(/[\s\u00A0\u202F']/g, '')
    .replace(/(UAH|USD|EUR|PLN|GBP|ГРН|₴|\$|€|£|zł)/gi, '')
    .trim();
  if (!s) return null;

  // Handle parentheses negative format like (125.50)
  let negative = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    negative = true;
    s = s.slice(1, -1);
  }

  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    const after = s.slice(lastComma + 1);
    if (after.length <= 2 || !/^\d{3}$/.test(after)) {
      s = s.replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  }

  const num = Number(s);
  if (!Number.isFinite(num)) return null;
  return negative ? -Math.abs(num) : num;
}

function parseCurrency(val: unknown, fallback: CurrencyCode): CurrencyCode {
  const s = String(val ?? '').trim().toUpperCase();
  if (!s) return fallback;
  if (s.includes('USD') || s.includes('$') || s.includes('840')) return 'USD';
  if (s.includes('EUR') || s.includes('€') || s.includes('978')) return 'EUR';
  if (s.includes('PLN') || s.includes('ZŁ') || s.includes('985')) return 'PLN';
  if (s.includes('GBP') || s.includes('£') || s.includes('826')) return 'GBP';
  if (s.includes('UAH') || s.includes('ГРН') || s.includes('₴') || s.includes('980')) return 'UAH';
  return fallback;
}

function guessCategory(title: string, rawCategory: string, type: 'income' | 'expense'): string {
  if (rawCategory.trim()) return rawCategory.trim();
  const q = title.toLowerCase();
  if (type === 'income') {
    if (/зарплат|salary|payroll|аванс|оклад/.test(q)) return 'Зарплата';
    if (/фріланс|upwork|fiverr|консульт|гонорар/.test(q)) return 'Фріланс';
    if (/кешбек|cashback|відсотк|депозит|дивіденд/.test(q)) return 'Інвестиції';
    return 'Інший дохід';
  }
  if (type === 'expense' && /єсв|єдиний податок|військовий збір|податок|дпс|казначейств|tax service|unified tax/.test(q)) {
    return FOP_TAX_CATEGORY;
  }
  if (/сільпо|атб|фора|новус|варус|ашан|metro|продукт|супермаркет|кафе|кав|coffee|food|restaurant|glovo|bolt food|мак|kfc/.test(q)) {
    return 'Продукти';
  }
  if (/uber|bolt|uklon|таксі|метро|автобус|укрзаліз|wog|okko|socar|upg|пальн|бенз|парков/.test(q)) {
    return 'Транспорт';
  }
  if (/аптек|лікар|медиц|клінік|стомат|здоров|sport|фітнес|спорт|зал|басейн|тренуван/.test(q)) {
    return 'Здоров’я';
  }
  if (/комун|електр|газ|вода|опален|інтернет|київстар|vodafone|lifecell|оренд|кварт/.test(q)) {
    return 'Житло';
  }
  if (/кіно|театр|netflix|spotify|youtube|apple|steam|playstation|розваг|книг/.test(q)) {
    return 'Розваги';
  }
  if (/одяг|взуття|zara|reserved|rozetka|prom|епіцентр|покупк/.test(q)) {
    return 'Шопінг';
  }
  return 'Інші витрати';
}

const HEADER_KEYWORDS = [
  'дата', 'date', 'time', 'час', 'опис', 'деталі', 'признач', 'title', 'description',
  'сума', 'amount', 'витрат', 'дохід', 'дебет', 'кредит', 'debit', 'credit',
  'валюта', 'currency', 'категор', 'category', 'контрагент', 'merchant', 'balance', 'залишок',
];

function detectHeaderRowIndex(rows: unknown[][]): number {
  let bestIdx = 0;
  let bestScore = -1;
  const limit = Math.min(rows.length, 15);
  for (let i = 0; i < limit; i++) {
    const row = rows[i] || [];
    const nonEmpty = row.map(c => String(c ?? '').trim()).filter(Boolean);
    if (nonEmpty.length < 2) continue;
    let score = 0;
    for (const cell of nonEmpty) {
      const low = cell.toLowerCase();
      if (HEADER_KEYWORDS.some(k => low.includes(k))) score += 3;
      if (cell.length > 0 && cell.length < 40 && !/^\d+[.,]?\d*$/.test(cell)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function autoGuessMapping(headers: string[]): ColumnMapping {
  const lower = headers.map(h => h.toLowerCase().trim());
  const findCol = (patterns: RegExp[], exclude: number[] = []) =>
    lower.findIndex((h, idx) => !exclude.includes(idx) && patterns.some(p => p.test(h)));

  const dateCol = findCol([/дата.*опер/, /^дата/, /date/, /posted/, /created/, /час/]);
  const titleCol = findCol([/деталі/, /опис/, /признач/, /контрагент/, /назв/, /description/, /details/, /merchant/, /title/, /payee/, /narrative/]);
  const debitCol = findCol([/витрат/, /списан/, /дебет/, /debit/, /expense/, /outflow/, /withdrawal/]);
  const creditCol = findCol([/дохід/, /зарах/, /надход/, /кредит/, /credit/, /income/, /inflow/, /deposit/]);
  const amountCol = findCol(
    [/сума.*карт/, /сума.*валют/, /^сума/, /amount/, /total/, /sum/, /value/],
    [debitCol, creditCol].filter(x => x >= 0)
  );
  const currencyCol = findCol([/валюта/, /currency/, /ccy/, /curr/]);
  const categoryCol = findCol([/категор/, /category/, /mcc/, /група/]);
  const noteCol = findCol([/коментар/, /приміт/, /note/, /memo/, /comment/], [titleCol].filter(x => x >= 0));
  const externalIdCol = findCol([/^id$/, /ref/, /номер.*опер/, /код.*опер/, /transaction.*id/]);

  return {
    dateCol,
    titleCol,
    amountCol,
    debitCol,
    creditCol,
    currencyCol,
    categoryCol,
    noteCol,
    externalIdCol,
  };
}

function parseDelimitedText(text: string, delimiter: string): unknown[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function unwrapExcelCellValue(raw: unknown): unknown {
  if (raw === null || raw === undefined) return '';
  if (raw instanceof Date) return raw;
  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if ('result' in obj && obj.result !== undefined) return unwrapExcelCellValue(obj.result);
    if ('text' in obj && typeof obj.text === 'string') return obj.text;
    if ('richText' in obj && Array.isArray(obj.richText)) {
      return obj.richText
        .map(part => (part && typeof part === 'object' && 'text' in part ? String((part as { text?: unknown }).text ?? '') : ''))
        .join('');
    }
    if ('error' in obj) return '';
  }
  return raw;
}

function extractSheetRows(wb: ParsedWorkbook, sheetName: string, t: TranslateFn): { headers: string[]; rows: unknown[][] } {
  const rawMatrix = wb.sheets[sheetName];
  if (!rawMatrix) return { headers: [], rows: [] };
  const cleaned = rawMatrix.filter(r => Array.isArray(r) && r.some(c => String(c ?? '').trim() !== ''));
  if (cleaned.length === 0) return { headers: [], rows: [] };

  const headerIdx = detectHeaderRowIndex(cleaned);
  const rawHeaders = cleaned[headerIdx] || [];
  const colCount = Math.max(
    rawHeaders.length,
    ...cleaned.slice(headerIdx + 1, headerIdx + 20).map(r => r.length)
  );
  const headers = Array.from({ length: colCount }, (_, i) => {
    const val = String(rawHeaders[i] ?? '').trim();
    return val || t('stmt.columnNum', { num: i + 1 });
  });
  const rows = cleaned.slice(headerIdx + 1);
  return { headers, rows };
}

function txDuplicateKey(date: string, type: 'income' | 'expense', amount: number, title: string): string {
  return `${date}|${type}|${Math.round(amount * 100)}|${title.trim().toLowerCase()}`;
}

export function StatementImportModal({ isOpen, onClose }: StatementImportModalProps) {
  const {
    workspaceMode,
    transactions,
    addTransaction,
    ensureBudgetCategory,
    financeAccounts,
    getAccountBalance,
    updateFinanceAccount,
    strategicGoals,
    userProfile,
  } = useAppContext();
  const { language, t } = useLanguage();
  const fopConfig = userProfile.fopConfig;

  const [importScope, setImportScope] = useState<WorkspaceMode>(workspaceMode);
  const [fileName, setFileName] = useState('');
  const [parseError, setParseError] = useState('');
  const [workbook, setWorkbook] = useState<ParsedWorkbook | null>(null);
  const [sheetData, setSheetData] = useState<ParsedSheetData | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({
    dateCol: -1,
    titleCol: -1,
    amountCol: -1,
    debitCol: -1,
    creditCol: -1,
    currencyCol: -1,
    categoryCol: -1,
    noteCol: -1,
    externalIdCol: -1,
  });

  const [targetAccountId, setTargetAccountId] = useState<string>('');
  const [targetGoalId, setTargetGoalId] = useState<string>('');
  const [fallbackCurrency, setFallbackCurrency] = useState<CurrencyCode>('UAH');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [autoCreateCategories, setAutoCreateCategories] = useState(true);
  const [closingBalanceInput, setClosingBalanceInput] = useState('');
  const [rowOverrides, setRowOverrides] = useState<
    Record<number, { selected?: boolean; type?: 'income' | 'expense'; category?: string; isFopIncome?: boolean; isTaxPayment?: boolean }>
  >({});

  useEffect(() => {
    if (!isOpen) return;
    setImportScope(workspaceMode);
    const matched = financeAccounts.find(a => getAccountScope(a) === workspaceMode);
    setTargetAccountId(matched ? String(matched.id) : '');
    setFallbackCurrency(matched?.currency || 'UAH');
  }, [isOpen, workspaceMode, financeAccounts]);

  const resetState = () => {
    setFileName('');
    setParseError('');
    setWorkbook(null);
    setSheetData(null);
    setRowOverrides({});
    setClosingBalanceInput('');
    setTargetGoalId('');
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const applySheet = (wb: ParsedWorkbook, sheetName: string) => {
    const { headers, rows } = extractSheetRows(wb, sheetName, t);
    if (headers.length === 0 || rows.length === 0) {
      setParseError(t('stmt.errNoRowsSheet'));
      setSheetData(null);
      return;
    }
    setSheetData({ sheetNames: wb.sheetNames, activeSheet: sheetName, headers, rows });
    setMapping(autoGuessMapping(headers));
    setRowOverrides({});
    setParseError('');
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    setParseError('');
    setRowOverrides({});

    const lowerName = file.name.toLowerCase();
    try {
      if (lowerName.endsWith('.json')) {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const arr: Record<string, unknown>[] = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.transactions)
            ? parsed.transactions
            : Array.isArray(parsed?.rows)
              ? parsed.rows
              : Array.isArray(parsed?.data)
                ? parsed.data
                : [];
        if (arr.length === 0) {
          setParseError(t('stmt.errJsonEmpty'));
          return;
        }
        const keys = Array.from(new Set(arr.flatMap(obj => (obj && typeof obj === 'object' ? Object.keys(obj) : []))));
        const matrix: unknown[][] = [
          keys,
          ...arr.map(obj => keys.map(k => (obj && typeof obj === 'object' ? obj[k] : ''))),
        ];
        const wb: ParsedWorkbook = { sheetNames: ['JSON'], sheets: { JSON: matrix } };
        setWorkbook(wb);
        applySheet(wb, 'JSON');
        return;
      }

      if (lowerName.endsWith('.csv') || lowerName.endsWith('.tsv') || lowerName.endsWith('.txt')) {
        const rawText = (await file.text()).replace(/^\uFEFF/, '');
        const firstSample = rawText.split(/\r?\n/).slice(0, 5).join('\n');
        const semiCount = (firstSample.match(/;/g) || []).length;
        const commaCount = (firstSample.match(/,/g) || []).length;
        const tabCount = (firstSample.match(/\t/g) || []).length;
        const fs = tabCount > semiCount && tabCount > commaCount ? '\t' : semiCount > commaCount ? ';' : ',';
        const matrix = parseDelimitedText(rawText, fs);
        const wb: ParsedWorkbook = { sheetNames: ['CSV'], sheets: { CSV: matrix } };
        setWorkbook(wb);
        applySheet(wb, 'CSV');
        return;
      }

      const buf = await file.arrayBuffer();
      const head = new Uint8Array(buf.slice(0, 4));
      if (head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0) {
        setParseError(t('stmt.errLegacyXls'));
        return;
      }

      const ExcelJS = await import('exceljs');
      const excelWb = new ExcelJS.Workbook();
      await excelWb.xlsx.load(buf);

      const sheetNames: string[] = [];
      const sheets: Record<string, unknown[][]> = {};
      excelWb.worksheets.forEach(ws => {
        const name = ws.name || `Sheet ${sheetNames.length + 1}`;
        sheetNames.push(name);
        const rows: unknown[][] = [];
        ws.eachRow({ includeEmpty: false }, row => {
          const vals = row.values;
          if (Array.isArray(vals)) {
            rows.push(vals.slice(1).map(unwrapExcelCellValue));
          }
        });
        sheets[name] = rows;
      });

      if (!sheetNames.length) {
        setParseError(t('stmt.errEmptySheet'));
        return;
      }
      const wb: ParsedWorkbook = { sheetNames, sheets };
      setWorkbook(wb);
      applySheet(wb, wb.sheetNames[0]);
    } catch (err) {
      setParseError(
        err instanceof Error ? t('stmt.errParseFile', { msg: err.message }) : t('stmt.errNoValidRows')
      );
    }
  };

  const existingDuplicateKeys = useMemo(() => {
    const keys = new Set<string>();
    const extIds = new Set<string>();
    transactions.forEach((tx: Transaction) => {
      if (tx.externalId) extIds.add(tx.externalId);
      keys.add(txDuplicateKey(tx.date, tx.type, tx.amount, tx.title));
    });
    return { keys, extIds };
  }, [transactions]);

  const targetAccount: FinanceAccount | undefined = useMemo(
    () => financeAccounts.find(a => String(a.id) === targetAccountId),
    [financeAccounts, targetAccountId]
  );

  const parsedRows: ImportRow[] = useMemo(() => {
    if (!sheetData) return [];
    const effectiveFallbackCurrency = targetAccount?.currency || fallbackCurrency;
    const out: ImportRow[] = [];

    sheetData.rows.forEach((row, idx) => {
      const getVal = (col: number) => (col >= 0 ? row[col] : undefined);

      let amount = 0;
      let type: 'income' | 'expense' = 'expense';

      if (mapping.debitCol >= 0 || mapping.creditCol >= 0) {
        const debitVal = mapping.debitCol >= 0 ? parseNumeric(getVal(mapping.debitCol)) : null;
        const creditVal = mapping.creditCol >= 0 ? parseNumeric(getVal(mapping.creditCol)) : null;
        if (creditVal !== null && Math.abs(creditVal) > 0) {
          amount = Math.abs(creditVal);
          type = 'income';
        } else if (debitVal !== null && Math.abs(debitVal) > 0) {
          amount = Math.abs(debitVal);
          type = 'expense';
        }
      }

      if (amount === 0 && mapping.amountCol >= 0) {
        const num = parseNumeric(getVal(mapping.amountCol));
        if (num !== null && num !== 0) {
          amount = Math.abs(num);
          type = num > 0 ? 'income' : 'expense';
        }
      }

      if (!amount || amount <= 0) return;

      const rawTitle = mapping.titleCol >= 0 ? String(getVal(mapping.titleCol) ?? '').trim() : '';
      const rawCat = mapping.categoryCol >= 0 ? String(getVal(mapping.categoryCol) ?? '').trim() : '';
      const title = rawTitle || rawCat || t('stmt.opNumber', { num: idx + 1 });
      const date = mapping.dateCol >= 0 ? normalizeDate(getVal(mapping.dateCol)) : toDateStr();
      const currency = mapping.currencyCol >= 0 ? parseCurrency(getVal(mapping.currencyCol), effectiveFallbackCurrency) : effectiveFallbackCurrency;
      const note = mapping.noteCol >= 0 ? String(getVal(mapping.noteCol) ?? '').trim() || undefined : undefined;
      const externalId = mapping.externalIdCol >= 0 ? String(getVal(mapping.externalIdCol) ?? '').trim() || undefined : undefined;
      const override = rowOverrides[idx];
      const finalType = override?.type ?? type;
      const category = override?.category ?? guessCategory(title, rawCat, finalType);
      const parsedGoalId = targetGoalId ? Number(targetGoalId) : undefined;
      const autoTaxPayment =
        importScope === 'fop' &&
        finalType === 'expense' &&
        isTaxPaymentTx({ type: finalType, category, title });
      const isTaxPayment = importScope === 'fop' ? (override?.isTaxPayment ?? autoTaxPayment) : false;
      const autoFopIncome =
        importScope === 'fop' &&
        finalType === 'income' &&
        isFopTaxableIncomeTx({ title, type: finalType, category, goalId: parsedGoalId, scope: 'fop' }, fopConfig, financeAccounts);
      const isFopIncome = importScope === 'fop' ? (override?.isFopIncome ?? autoFopIncome) : false;

      const isDupByExt = Boolean(externalId && existingDuplicateKeys.extIds.has(externalId));
      const isDupByKey = existingDuplicateKeys.keys.has(txDuplicateKey(date, finalType, amount, title));
      const isDuplicate = isDupByExt || isDupByKey;

      const selected =
        override?.selected !== undefined ? override.selected : !(skipDuplicates && isDuplicate);

      out.push({
        rowIndex: idx,
        date,
        title,
        amount: Math.round(amount * 100) / 100,
        type: finalType,
        currency,
        category: isTaxPayment && finalType === 'expense' && category === 'Інші витрати' ? FOP_TAX_CATEGORY : category,
        note,
        externalId,
        isDuplicate,
        selected,
        isFopIncome: finalType === 'income' ? isFopIncome : undefined,
        isTaxPayment: finalType === 'expense' ? isTaxPayment : undefined,
      });
    });

    return out;
  }, [sheetData, mapping, targetAccount, fallbackCurrency, rowOverrides, existingDuplicateKeys, skipDuplicates, targetGoalId, importScope, fopConfig, financeAccounts, t]);

  const selectedRows = useMemo(() => parsedRows.filter(r => r.selected), [parsedRows]);
  const duplicateCount = useMemo(() => parsedRows.filter(r => r.isDuplicate).length, [parsedRows]);

  const importSummary = useMemo(() => {
    const primaryCur = targetAccount?.currency || fallbackCurrency;
    let inc = 0;
    let exp = 0;
    let accountNetDelta = 0;
    selectedRows.forEach(r => {
      if (r.type === 'income') {
        if (r.currency === primaryCur) inc += r.amount;
        if (targetAccount && r.currency === targetAccount.currency) accountNetDelta += r.amount;
      } else {
        if (r.currency === primaryCur) exp += r.amount;
        if (targetAccount && r.currency === targetAccount.currency) accountNetDelta -= r.amount;
      }
    });
    return {
      primaryCur,
      inc: Math.round(inc * 100) / 100,
      exp: Math.round(exp * 100) / 100,
      accountNetDelta: Math.round(accountNetDelta * 100) / 100,
    };
  }, [selectedRows, targetAccount, fallbackCurrency]);

  const currentAccountBalance = targetAccount ? getAccountBalance(targetAccount.id) : 0;
  const projectedBalanceAfterImport = currentAccountBalance + importSummary.accountNetDelta;
  const parsedClosingBalance = closingBalanceInput.trim() !== '' ? parseNumeric(closingBalanceInput) : null;
  const balanceAdjustmentDelta =
    targetAccount && parsedClosingBalance !== null
      ? Math.round((parsedClosingBalance - projectedBalanceAfterImport) * 100) / 100
      : 0;

  const toggleAllSelected = (selectAll: boolean) => {
    setRowOverrides(prev => {
      const next = { ...prev };
      parsedRows.forEach(r => {
        next[r.rowIndex] = { ...next[r.rowIndex], selected: selectAll };
      });
      return next;
    });
  };

  const handleCommitImport = () => {
    if (selectedRows.length === 0) return;

    if (autoCreateCategories) {
      const seen = new Set<string>();
      selectedRows.forEach(r => {
        const key = `${r.type}:${r.category.toLowerCase()}`;
        if (!seen.has(key)) {
          seen.add(key);
          ensureBudgetCategory(r.category, r.type, undefined, 0, importScope);
        }
      });
    }

    const parsedGoalId = targetGoalId ? Number(targetGoalId) : undefined;
    selectedRows.forEach(r => {
      const accountMatch = targetAccount && r.currency === targetAccount.currency ? targetAccount.id : undefined;
      const importTag = t('stmt.importNotePrefix', { file: fileName });
      addTransaction({
        title: r.title,
        amount: r.amount,
        type: r.type,
        category: r.category,
        date: r.date,
        currency: r.currency,
        accountId: accountMatch,
        note: r.note ? `${r.note} (${importTag})` : importTag,
        externalId: r.externalId,
        goalId: parsedGoalId,
        scope: importScope,
        isFopIncome: importScope === 'fop' && r.type === 'income' ? r.isFopIncome : false,
        isTaxPayment: importScope === 'fop' && r.type === 'expense' ? r.isTaxPayment : false,
      });
    });

    if (targetAccount && parsedClosingBalance !== null && Math.abs(balanceAdjustmentDelta) >= 0.01) {
      updateFinanceAccount({
        ...targetAccount,
        initialBalance: Math.round((targetAccount.initialBalance + balanceAdjustmentDelta) * 100) / 100,
      });
      toast.success(
        t('stmt.importAdjustedToast', {
          count: selectedRows.length,
          name: targetAccount.name,
          target: formatMoney(parsedClosingBalance, targetAccount.currency, language),
        })
      );
    } else {
      toast.success(t('stmt.importSimpleToast', { count: selectedRows.length }));
    }

    handleClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={t('stmt.modalTitleFull')} size="lg">
      <div className="space-y-4">
        {/* Dropzone / file picker */}
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/40 p-5 text-center transition-colors hover:bg-blue-50 dark:border-blue-900/50 dark:bg-blue-900/10">
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-300">
            {fileName ? <FileSpreadsheet size={22} /> : <Upload size={22} />}
          </div>
          <p className="text-sm font-bold text-gray-900 dark:text-white">
            {fileName || t('stmt.pickFile')}
          </p>
          <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
            {t('stmt.dropzoneHint')}
          </p>
          <input
            type="file"
            accept=".xlsx,.xls,.csv,.tsv,.json,.txt"
            onChange={e => handleFileChange(e.target.files?.[0])}
            className="hidden"
          />
        </label>

        {parseError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-300">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{parseError}</span>
          </div>
        )}

        {sheetData && (
          <>
            {/* Sheet selector if Excel has multiple sheets */}
            {workbook && sheetData.sheetNames.length > 1 && (
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                {t('stmt.sheetLabel')}
                <select
                  value={sheetData.activeSheet}
                  onChange={e => applySheet(workbook, e.target.value)}
                  className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-xs font-semibold text-gray-900 dark:bg-gray-800 dark:text-white"
                >
                  {sheetData.sheetNames.map(name => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </label>
            )}

            {/* Import contour switcher: Personal vs FOP */}
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-gray-100 bg-gray-50/70 p-2.5 dark:border-gray-700 dark:bg-gray-800/60">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                {t('stmt.contourLabel')}
              </span>
              <div className="inline-flex rounded-xl bg-gray-200/70 p-0.5 dark:bg-gray-900">
                {([['personal', t('mode.personal')], ['fop', t('mode.fop')]] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setImportScope(key);
                      const matched = financeAccounts.find(a => getAccountScope(a) === key);
                      setTargetAccountId(matched ? String(matched.id) : '');
                      if (matched) setFallbackCurrency(matched.currency);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                      importScope === key
                        ? key === 'fop'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-white text-gray-900 shadow-xs dark:bg-gray-700 dark:text-white'
                        : 'text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Target account, default currency, and optional project link */}
            <div className={`grid grid-cols-1 gap-2.5 ${strategicGoals.some(g => matchesGoalScope(g, importScope)) ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
              <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                {t('stmt.targetAccount')}
                <select
                  value={targetAccountId}
                  onChange={e => {
                    const val = e.target.value;
                    setTargetAccountId(val);
                    const acc = financeAccounts.find(a => String(a.id) === val);
                    if (acc) {
                      setFallbackCurrency(acc.currency);
                      setImportScope(getAccountScope(acc));
                    }
                  }}
                  className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-xs font-semibold text-gray-900 dark:bg-gray-800 dark:text-white"
                >
                  <option value="">{t('stmt.noAccountBinding')}</option>
                  {financeAccounts.map(acc => (
                    <option key={acc.id} value={String(acc.id)}>
                      {acc.icon || '💳'} [{getAccountScope(acc) === 'fop' ? t('mode.fop') : t('mode.personal')}] {acc.name} ({acc.currency})
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                {t('stmt.currencyIfNoAccount')}
                <select
                  value={targetAccount ? targetAccount.currency : fallbackCurrency}
                  disabled={Boolean(targetAccount)}
                  onChange={e => setFallbackCurrency(e.target.value as CurrencyCode)}
                  className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-xs font-semibold text-gray-900 disabled:opacity-60 dark:bg-gray-800 dark:text-white"
                >
                  {CURRENCIES.map(cur => (
                    <option key={cur} value={cur}>{CURRENCY_META[cur].symbol} {cur}</option>
                  ))}
                </select>
              </label>

              {strategicGoals.some(g => matchesGoalScope(g, importScope)) && (
                <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  {t('hub.goalLinkLabel')}
                  <select
                    value={targetGoalId}
                    onChange={e => setTargetGoalId(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-gray-50 p-2.5 text-xs font-semibold text-gray-900 dark:bg-gray-800 dark:text-white"
                  >
                    <option value="">{t('hub.noGoalOption')}</option>
                    {strategicGoals
                      .filter(g => matchesGoalScope(g, importScope))
                      .map(g => (
                        <option key={g.id} value={String(g.id)}>
                          🎯 {g.title}
                        </option>
                      ))}
                  </select>
                </label>
              )}
            </div>

            {/* Column mapping */}
            <div className="rounded-2xl border border-gray-100 bg-gray-50/70 p-3 dark:border-gray-700 dark:bg-gray-800/60">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                {t('stmt.mappingTitle')}
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {([
                  ['dateCol', t('stmt.colDateShort')],
                  ['titleCol', t('stmt.colDescShort')],
                  ['amountCol', t('stmt.colAmountShort')],
                  ['debitCol', t('stmt.colDebitShort')],
                  ['creditCol', t('stmt.colCreditShort')],
                  ['categoryCol', t('stmt.colCategoryShort')],
                  ['currencyCol', t('stmt.colCurrencyShort')],
                ] as const).map(([key, label]) => (
                  <label key={key} className="text-[10px] font-bold text-gray-500">
                    {label}
                    <select
                      value={mapping[key]}
                      onChange={e => setMapping(m => ({ ...m, [key]: Number(e.target.value) }))}
                      className="mt-0.5 w-full rounded-lg bg-white px-2 py-1.5 text-[11px] font-medium text-gray-900 dark:bg-gray-900 dark:text-white"
                    >
                      <option value={-1}>{t('stmt.notSelected')}</option>
                      {sheetData.headers.map((h, i) => (
                        <option key={i} value={i}>{h}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </div>

            {/* Import options */}
            <div className="flex flex-wrap gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-200">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={e => setSkipDuplicates(e.target.checked)}
                  className="h-4 w-4 rounded accent-blue-600"
                />
                {t('stmt.skipDuplicatesCount', { count: duplicateCount })}
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-200">
                <input
                  type="checkbox"
                  checked={autoCreateCategories}
                  onChange={e => setAutoCreateCategories(e.target.checked)}
                  className="h-4 w-4 rounded accent-blue-600"
                />
                <span className="flex items-center gap-1">
                  <Sparkles size={12} className="text-indigo-500" />
                  {t('stmt.autoCreateCats')}
                </span>
              </label>
            </div>

            {/* Balance reconciliation */}
            {targetAccount && (
              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3 dark:border-indigo-900/30 dark:bg-indigo-900/15">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-indigo-950 dark:text-indigo-200">
                      {t('stmt.reconcileTitle', { name: targetAccount.name })}
                    </p>
                    <p className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80">
                      {t('stmt.balanceNowAfter', {
                        now: formatMoney(currentAccountBalance, targetAccount.currency, language),
                        after: formatMoney(projectedBalanceAfterImport, targetAccount.currency, language),
                      })}
                    </p>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    value={closingBalanceInput}
                    onChange={e => setClosingBalanceInput(e.target.value)}
                    placeholder={t('stmt.closingBalancePh', { cur: targetAccount.currency })}
                    className="w-full sm:w-48 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-gray-900 outline-none ring-1 ring-indigo-200 dark:bg-gray-900 dark:text-white dark:ring-indigo-800"
                  />
                </div>
                {parsedClosingBalance !== null && (
                  <p className="mt-1.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                    {t('stmt.adjustNotice', {
                      delta: `${balanceAdjustmentDelta >= 0 ? '+' : ''}${formatMoney(balanceAdjustmentDelta, targetAccount.currency, language)}`,
                      target: formatMoney(parsedClosingBalance, targetAccount.currency, language),
                    })}
                  </p>
                )}
              </div>
            )}

            {/* Preview summary & list */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-gray-700 dark:text-gray-200">
                  {t('stmt.recognizedSelected', { parsed: parsedRows.length, selected: selectedRows.length })}
                  {' '}(+{formatMoney(importSummary.inc, importSummary.primaryCur, language)} / -{formatMoney(importSummary.exp, importSummary.primaryCur, language)})
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleAllSelected(true)}
                    className="text-[11px] font-bold text-blue-600 hover:underline"
                  >
                    {t('stmt.selectAll')}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAllSelected(false)}
                    className="text-[11px] font-bold text-gray-500 hover:underline"
                  >
                    {t('stmt.deselectAll')}
                  </button>
                </div>
              </div>

              {parsedRows.length === 0 ? (
                <div className="rounded-xl bg-gray-50 p-4 text-center text-xs text-gray-500 dark:bg-gray-800">
                  {t('stmt.noAmountsHint')}
                </div>
              ) : (
                <div className="max-h-60 space-y-1.5 overflow-y-auto rounded-2xl border border-gray-100 p-2 dark:border-gray-700">
                  {parsedRows.slice(0, 120).map(r => (
                    <div
                      key={r.rowIndex}
                      className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs ${
                        r.selected
                          ? 'bg-white shadow-xs dark:bg-gray-800'
                          : 'bg-gray-50/70 opacity-60 dark:bg-gray-900/40'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setRowOverrides(prev => ({
                            ...prev,
                            [r.rowIndex]: { ...prev[r.rowIndex], selected: !r.selected },
                          }))
                        }
                        className="shrink-0 text-blue-600"
                        aria-label={t('stmt.selectAll')}
                      >
                        {r.selected ? <CheckSquare size={16} /> : <Square size={16} className="text-gray-400" />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate font-bold text-gray-900 dark:text-white">{r.title}</p>
                          {r.isDuplicate && (
                            <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                              {t('stmt.duplicateBadge')}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-gray-400">
                          {r.date} · {translateBuiltInCategory(r.category, t)}
                        </p>
                      </div>

                      {importScope === 'fop' && r.type === 'income' && (
                        <button
                          type="button"
                          onClick={() =>
                            setRowOverrides(prev => ({
                              ...prev,
                              [r.rowIndex]: { ...prev[r.rowIndex], isFopIncome: !r.isFopIncome },
                            }))
                          }
                          className={`shrink-0 rounded-md px-1.5 py-1 text-[10px] font-bold transition-colors ${
                            r.isFopIncome
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                              : 'bg-gray-100 text-gray-400 dark:bg-gray-700 dark:text-gray-400'
                          }`}
                          title={t('fop.includeInFopIncome')}
                        >
                          {t('fop.txIncomeBadge')}
                        </button>
                      )}

                      {importScope === 'fop' && r.type === 'expense' && (
                        <button
                          type="button"
                          onClick={() =>
                            setRowOverrides(prev => ({
                              ...prev,
                              [r.rowIndex]: { ...prev[r.rowIndex], isTaxPayment: !r.isTaxPayment },
                            }))
                          }
                          className={`shrink-0 rounded-md px-1.5 py-1 text-[10px] font-bold transition-colors ${
                            r.isTaxPayment
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                              : 'bg-gray-100 text-gray-400 dark:bg-gray-700 dark:text-gray-400'
                          }`}
                          title={t('fop.markAsTaxPayment')}
                        >
                          🧾
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setRowOverrides(prev => ({
                            ...prev,
                            [r.rowIndex]: {
                              ...prev[r.rowIndex],
                              type: r.type === 'income' ? 'expense' : 'income',
                            },
                          }))
                        }
                        className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold tabular-nums ${
                          r.type === 'income'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                        }`}
                        title={t('stmt.toggleTypeHint')}
                      >
                        {r.type === 'income' ? '+' : '-'}{formatMoney(r.amount, r.currency, language)}
                      </button>
                    </div>
                  ))}
                  {parsedRows.length > 120 && (
                    <p className="py-1 text-center text-[10px] text-gray-400">
                      {t('stmt.previewCapNote', { total: parsedRows.length })}
                    </p>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={selectedRows.length === 0}
              onClick={handleCommitImport}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-40"
            >
              <Check size={16} /> {t('stmt.importBtn', { count: selectedRows.length })}
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
