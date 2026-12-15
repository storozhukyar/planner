import { useRef, useState } from 'react';
import {
  Camera,
  Check,
  Crop,
  Loader2,
  Receipt,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { AiErrorCallout } from './AiErrorCallout';
import { ImageCropper } from './ImageCropper';
import {
  CURRENCY_META,
  formatMoney,
  useAppContext,
  type CurrencyCode,
} from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { getStoredLanguage, getTranslation } from '../i18n/translations';
import { scanReceiptImage, type ReceiptScanResult } from '../ai/nexosAi';
import { toDateStr } from '../utils/date';
import { getAccountScope } from '../utils/fop';

const CURRENCIES: CurrencyCode[] = ['UAH', 'USD', 'EUR', 'PLN', 'GBP'];

export async function fileToBase64Resized(
  file: File
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  const previewUrl = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error(getTranslation(getStoredLanguage(), 'aiModal.errImageProcess')));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const mimeType = 'image/jpeg';
      const dataUrl = canvas.toDataURL(mimeType, 0.85);
      const base64 = dataUrl.split(',')[1] || '';
      resolve({ base64, mimeType, previewUrl });
    };
    img.onerror = () => reject(new Error(getTranslation(getStoredLanguage(), 'aiModal.errImageRead')));
    img.src = previewUrl;
  });
}

interface ReceiptScannerPanelProps {
  onSaved?: () => void;
  compact?: boolean;
}

export function ReceiptScannerPanel({ onSaved, compact = false }: ReceiptScannerPanelProps) {
  const {
    aiPrivacy,
    budgetCategories,
    financeAccounts,
    ensureBudgetCategory,
    addTransaction,
  } = useAppContext();
  const { language } = useLanguage();
  const isUk = language === 'uk';
  const todayStr = toDateStr();

  const personalAccounts = financeAccounts.filter(a => getAccountScope(a) === 'personal');

  const [originalUrl, setOriginalUrl] = useState('');
  const [filePreview, setFilePreview] = useState('');
  const [cropping, setCropping] = useState(false);
  const [base64Payload, setBase64Payload] = useState<{ base64: string; mimeType: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [draft, setDraft] = useState<ReceiptScanResult | null>(null);
  const [accountId, setAccountId] = useState<string>(() =>
    personalAccounts[0] ? String(personalAccounts[0].id) : ''
  );
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error(isUk ? 'Оберіть зображення чеку (JPG, PNG, WEBP)' : 'Please choose an image file');
      return;
    }
    try {
      const processed = await fileToBase64Resized(file);
      setOriginalUrl(processed.previewUrl);
      setFilePreview(processed.previewUrl);
      setBase64Payload({ base64: processed.base64, mimeType: processed.mimeType });
      setDraft(null);
      setError(null);
      setCropping(false);
    } catch (err) {
      setError(err);
    }
  };

  const resetScanner = () => {
    setOriginalUrl('');
    setFilePreview('');
    setBase64Payload(null);
    setDraft(null);
    setError(null);
    setCropping(false);
  };

  const runScan = async (grantedPrivacy?: Partial<typeof aiPrivacy>) => {
    if (!base64Payload) return;
    const effectivePrivacy = grantedPrivacy ? { ...aiPrivacy, ...grantedPrivacy } : aiPrivacy;
    setLoading(true);
    setError(null);
    try {
      const res = await scanReceiptImage(
        base64Payload.base64,
        base64Payload.mimeType,
        budgetCategories,
        todayStr,
        effectivePrivacy
      );
      setDraft(res);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  const saveTransaction = () => {
    if (!draft) return;
    const amt = Number(draft.totalAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error(isUk ? 'Перевірте суму чеку' : 'Check receipt amount');
      return;
    }
    ensureBudgetCategory(
      draft.category,
      'expense',
      draft.categoryEmoji || '🧾',
      draft.suggestedCategoryLimit || 0
    );
    addTransaction({
      title: draft.title || draft.merchant || (isUk ? 'Чек' : 'Receipt'),
      amount: amt,
      type: 'expense',
      category: draft.category,
      currency: draft.currency || 'UAH',
      accountId: accountId ? Number(accountId) : undefined,
      date: draft.date || todayStr,
      merchant: draft.merchant,
      items: draft.items,
      note: draft.note,
      scope: 'personal',
    });
    toast.success(
      draft.items && draft.items.length > 0
        ? isUk
          ? `Витрату за чеком збережено (${draft.items.length} поз.)`
          : `Receipt saved (${draft.items.length} items)`
        : isUk
          ? 'Витрату за чеком збережено'
          : 'Receipt transaction saved'
    );
    resetScanner();
    onSaved?.();
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={e => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = '';
        }}
      />

      {!filePreview ? (
        <div
          onDragOver={e => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={e => {
            e.preventDefault();
            setDragActive(false);
            const f = e.dataTransfer.files?.[0];
            if (f) void handleFile(f);
          }}
          className={`rounded-xl border border-dashed transition-colors ${
            dragActive
              ? 'border-primary bg-accent/70'
              : 'border-border bg-muted/40 hover:bg-muted/70'
          } ${compact ? 'p-4' : 'py-8 px-4'}`}
        >
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex flex-col items-center gap-2 text-center"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary-ink">
              <Camera className="h-5 w-5" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-foreground">
                {isUk
                  ? 'Перетягніть фото чеку або натисніть, щоб завантажити / зняти'
                  : 'Drop a receipt image or click to upload / capture'}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {isUk
                  ? 'ШІ розпізнає суму, дату, магазин, категорію та позиції чеку'
                  : 'AI extracts amount, date, merchant, category, and line items'}
              </p>
            </div>
          </button>
        </div>
      ) : cropping && originalUrl ? (
        <ImageCropper
          src={originalUrl}
          onApply={cropped => {
            setFilePreview(cropped.previewUrl);
            setBase64Payload({ base64: cropped.base64, mimeType: cropped.mimeType });
            setCropping(false);
          }}
          onCancel={() => setCropping(false)}
        />
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <img
              src={filePreview}
              alt="Receipt preview"
              className="max-h-48 w-full object-contain rounded-xl border border-border bg-muted/40"
            />
            <button
              type="button"
              onClick={resetScanner}
              aria-label={isUk ? 'Прибрати фото' : 'Remove photo'}
              className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-card/90 text-muted-foreground hover:text-foreground shadow-xs"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCropping(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted"
            >
              <Crop className="h-3.5 w-3.5" />
              <span>{isUk ? 'Обрізати' : 'Crop'}</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{isUk ? 'Інше фото' : 'Change'}</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void runScan()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 text-primary-foreground px-4 py-2 text-xs font-semibold"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>
                {loading
                  ? isUk
                    ? 'Розпізнаємо чек...'
                    : 'Scanning receipt...'
                  : isUk
                    ? 'Розпізнати чек'
                    : 'Scan receipt'}
              </span>
            </button>
          </div>
        </div>
      )}

      <AiErrorCallout
        error={error as string | Error | null}
        onRetry={grant => void runScan(grant)}
      />

      {draft && (
        <div className="space-y-3 pt-2 border-t border-border text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-foreground inline-flex items-center gap-1.5">
              <Receipt className="h-3.5 w-3.5 text-primary-ink" />
              <span>{isUk ? 'Перевірте дані чеку перед збереженням' : 'Review receipt before saving'}</span>
            </span>
            <span className="text-[11px] text-muted-foreground">
              {draft.categoryEmoji || '🧾'} {draft.category}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={draft.title}
              onChange={e => setDraft(p => (p ? { ...p, title: e.target.value } : p))}
              placeholder={isUk ? 'Назва / магазин' : 'Title / merchant'}
              className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-foreground"
            />
            <input
              type="number"
              step="0.01"
              value={draft.totalAmount}
              onChange={e =>
                setDraft(p => (p ? { ...p, totalAmount: Number(e.target.value) || 0 } : p))
              }
              className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-foreground tabular-nums"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={draft.currency}
              onChange={e =>
                setDraft(p => (p ? { ...p, currency: e.target.value as CurrencyCode } : p))
              }
              className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-foreground"
            >
              {CURRENCIES.map(cur => (
                <option key={cur} value={cur}>
                  {cur} ({CURRENCY_META[cur].symbol})
                </option>
              ))}
            </select>
            <input
              type="date"
              value={draft.date || todayStr}
              onChange={e => setDraft(p => (p ? { ...p, date: e.target.value } : p))}
              className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-foreground"
            />
            <select
              value={accountId}
              onChange={e => setAccountId(e.target.value)}
              className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-foreground"
            >
              <option value="">{isUk ? 'Без рахунку' : 'No account'}</option>
              {personalAccounts.map(a => (
                <option key={a.id} value={String(a.id)}>
                  {a.name} ({a.currency})
                </option>
              ))}
            </select>
          </div>

          {draft.items && draft.items.length > 0 && (
            <div className="rounded-xl border border-border bg-muted/40 p-2.5 space-y-1 max-h-32 overflow-y-auto">
              <p className="text-[11px] font-semibold text-muted-foreground">
                {isUk ? `Позиції в чеку (${draft.items.length})` : `Receipt items (${draft.items.length})`}
              </p>
              {draft.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate text-foreground">
                    {item.name}
                    {item.qty && item.qty > 1 ? ` × ${item.qty}` : ''}
                  </span>
                  <span className="tabular-nums text-muted-foreground shrink-0">
                    {formatMoney(item.price, draft.currency || 'UAH', language)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={saveTransaction}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground py-2 text-xs font-semibold"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{isUk ? 'Зберегти у витрати' : 'Save expense'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
