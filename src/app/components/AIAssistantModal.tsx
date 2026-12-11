import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Crop,
  Loader2,
  Mic,
  MicOff,
  NotebookPen,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from './Modal';
import { ImageCropper } from './ImageCropper';
import {
  AI_STYLES,
  CURRENCY_META,
  formatMoney,
  newId,
  useAppContext,
  type AIStyle,
  type CurrencyCode,
} from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { translateAiStyle, translateBuiltInCategory } from '../i18n/helpers';
import { getStoredLanguage, getTranslation, type Language } from '../i18n/translations';
import {
  parseNaturalLanguageInput,
  scanNotePhotoImage,
  scanReceiptImage,
  type NaturalLanguageParseResult,
  type NotePhotoScanResult,
  type ReceiptScanResult,
} from '../ai/nexosAi';
import { toDateStr } from '../utils/date';

export type AIAssistantTab = 'agent' | 'receipt' | 'note-photo';

interface AIAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: AIAssistantTab;
}

const SPEECH_LOCALES: Record<Language, string> = {
  uk: 'uk-UA',
  en: 'en-US',
  pl: 'pl-PL',
  de: 'de-DE',
  fr: 'fr-FR',
  es: 'es-ES',
  ja: 'ja-JP',
  zh: 'zh-CN',
};

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as
    | (new () => SpeechRecognitionInstance)
    | null;
}

async function fileToBase64Resized(file: File): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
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

const CURRENCIES: CurrencyCode[] = ['UAH', 'USD', 'EUR', 'PLN', 'GBP'];

export function AIAssistantModal({ isOpen, onClose, initialTab = 'agent' }: AIAssistantModalProps) {
  const {
    uiPreferences,
    updateUIPreferences,
    budgetCategories,
    financeAccounts,
    dayNotes,
    addTask,
    addCalendarEvent,
    addTransaction,
    addHabit,
    addStrategicGoal,
    ensureBudgetCategory,
    addDayNote,
  } = useAppContext();
  const { language, t } = useLanguage();

  const activeAiStyle: AIStyle =
    uiPreferences.aiStyle && uiPreferences.aiStyle in AI_STYLES ? uiPreferences.aiStyle : 'friendly';
  const activeStyleT = translateAiStyle(activeAiStyle, t);

  const [tab, setTab] = useState<AIAssistantTab>(initialTab);
  useEffect(() => {
    if (isOpen) setTab(initialTab);
  }, [isOpen, initialTab]);

  // Agent state
  const [promptText, setPromptText] = useState('');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState('');
  const [parsed, setParsed] = useState<NaturalLanguageParseResult | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Record<string, boolean>>({});
  const [agentAccountId, setAgentAccountId] = useState<string>('');

  // Receipt state
  const [receiptOriginalUrl, setReceiptOriginalUrl] = useState('');
  const [receiptFilePreview, setReceiptFilePreview] = useState('');
  const [receiptCropping, setReceiptCropping] = useState(false);
  const [receiptBase64, setReceiptBase64] = useState<{ base64: string; mimeType: string } | null>(null);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const [receiptDraft, setReceiptDraft] = useState<ReceiptScanResult | null>(null);
  const [receiptAccountId, setReceiptAccountId] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Note photo state
  const [noteOriginalUrl, setNoteOriginalUrl] = useState('');
  const [noteFilePreview, setNoteFilePreview] = useState('');
  const [noteCropping, setNoteCropping] = useState(false);
  const [noteBase64, setNoteBase64] = useState<{ base64: string; mimeType: string } | null>(null);
  const [noteLoading, setNoteLoading] = useState(false);
  const [noteError, setNoteError] = useState('');
  const [noteDraft, setNoteDraft] = useState<NotePhotoScanResult | null>(null);
  const [saveAsNote, setSaveAsNote] = useState(true);
  const [noteSelectedKeys, setNoteSelectedKeys] = useState<Record<string, boolean>>({});
  const [noteAccountId, setNoteAccountId] = useState<string>('');
  const noteFileInputRef = useRef<HTMLInputElement | null>(null);

  const categoryExists = (name: string, type: 'income' | 'expense') =>
    budgetCategories.some(
      c => (c.type || 'expense') === type && c.name.trim().toLowerCase() === (name || '').trim().toLowerCase()
    );

  const toggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setAgentError(t('aiModal.voiceUnsupported'));
      return;
    }
    setAgentError('');
    try {
      const rec = new Ctor();
      rec.lang = SPEECH_LOCALES[language] || 'uk-UA';
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = ev => {
        const parts: string[] = [];
        for (let i = 0; i < ev.results.length; i++) {
          parts.push(ev.results[i][0].transcript);
        }
        const chunk = parts.join(' ').trim();
        if (chunk) {
          setPromptText(prev => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk));
        }
      };
      rec.onerror = ev => {
        setListening(false);
        if (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed') {
          setAgentError(t('aiModal.micDenied'));
        }
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setAgentError(t('aiModal.micStartErr'));
    }
  };

  const handleParseText = async () => {
    if (!promptText.trim()) return;
    setAgentLoading(true);
    setAgentError('');
    setParsed(null);
    try {
      const res = await parseNaturalLanguageInput(promptText.trim(), budgetCategories, toDateStr(), dayNotes);
      const initSel: Record<string, boolean> = {};
      res.tasks.forEach((_, i) => { initSel[`task-${i}`] = true; });
      res.events.forEach((_, i) => { initSel[`event-${i}`] = true; });
      res.transactions.forEach((_, i) => { initSel[`tx-${i}`] = true; });
      res.habits.forEach((_, i) => { initSel[`habit-${i}`] = true; });
      res.goals.forEach((_, i) => { initSel[`goal-${i}`] = true; });
      (res.notes || []).forEach((_, i) => { initSel[`note-${i}`] = true; });
      setSelectedKeys(initSel);
      setParsed(res);
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : t('aiErr.generic'));
    } finally {
      setAgentLoading(false);
    }
  };

  const handleSaveParsed = () => {
    if (!parsed) return;
    let count = 0;
    let createdCats = 0;
    const chosenAcc = agentAccountId ? financeAccounts.find(a => String(a.id) === agentAccountId) : undefined;

    parsed.tasks.forEach((t, i) => {
      if (!selectedKeys[`task-${i}`]) return;
      addTask({
        title: t.title,
        date: t.date || toDateStr(),
        deadline: t.date || toDateStr(),
        time: t.time,
        duration: t.duration || 30,
        priority: t.priority || 'Medium',
        desc: t.desc || '',
        completed: false,
        progress: 0,
      });
      count++;
    });

    parsed.events.forEach((ev, i) => {
      if (!selectedKeys[`event-${i}`]) return;
      addCalendarEvent({
        title: ev.title,
        date: ev.date || toDateStr(),
        time: ev.time || '10:00',
        endTime: ev.endTime,
        description: ev.description || '',
        color: ev.color || 'blue',
        completed: false,
      });
      count++;
    });

    parsed.transactions.forEach((tx, i) => {
      if (!selectedKeys[`tx-${i}`] || tx.amount <= 0) return;
      let catName = (tx.category || '').trim();
      if (catName && (!categoryExists(catName, tx.type) || tx.isNewCategory)) {
        const created = ensureBudgetCategory(catName, tx.type, tx.categoryEmoji, tx.suggestedCategoryLimit || 0);
        catName = created.name;
        createdCats++;
      }
      addTransaction({
        title: tx.title,
        amount: tx.amount,
        type: tx.type,
        category: catName || (tx.type === 'income' ? 'Інший дохід' : 'Без категорії'),
        date: tx.date || toDateStr(),
        currency: tx.currency || chosenAcc?.currency || 'UAH',
        accountId: chosenAcc?.id,
        items: tx.items && tx.items.length > 0 ? tx.items : undefined,
      });
      count++;
    });

    parsed.habits.forEach((h, i) => {
      if (!selectedKeys[`habit-${i}`]) return;
      addHabit(h.name, h.icon || '⭐');
      count++;
    });

    parsed.goals.forEach((g, i) => {
      if (!selectedKeys[`goal-${i}`]) return;
      addStrategicGoal({
        title: g.title,
        deadline: g.deadline || '',
        steps: (g.steps || []).map(s => ({
          id: newId(),
          title: s.title,
          progress: 0,
          done: false,
          deadline: s.deadline || undefined,
          comment: s.comment || undefined,
        })),
      });
      count++;
    });

    (parsed.notes || []).forEach((n, i) => {
      if (!selectedKeys[`note-${i}`]) return;
      addDayNote({
        title: n.title || t('aiModal.noteFallbackTitle'),
        content: n.content,
        date: n.date || toDateStr(),
        source: 'manual',
      });
      count++;
    });

    toast.success(
      createdCats > 0
        ? t('aiModal.addedCatsToast', { count, cats: createdCats })
        : t('aiModal.addedToast', { count })
    );
    setPromptText('');
    setParsed(null);
    onClose();
  };

  // ── Receipt handlers ────────────────────────────────────────────────────────
  const handleReceiptSelected = async (file: File | undefined) => {
    if (!file) return;
    setReceiptError('');
    setReceiptDraft(null);
    setReceiptCropping(false);
    try {
      const processed = await fileToBase64Resized(file);
      setReceiptOriginalUrl(processed.previewUrl);
      setReceiptFilePreview(processed.previewUrl);
      setReceiptBase64({ base64: processed.base64, mimeType: processed.mimeType });
    } catch (err) {
      setReceiptError(err instanceof Error ? err.message : t('aiErr.generic'));
    }
  };

  const handleScanReceipt = async () => {
    if (!receiptBase64) return;
    setReceiptLoading(true);
    setReceiptError('');
    try {
      const res = await scanReceiptImage(receiptBase64.base64, receiptBase64.mimeType, budgetCategories, toDateStr());
      setReceiptDraft({
        ...res,
        currency: res.currency || 'UAH',
        items: Array.isArray(res.items) ? res.items : [],
      });
    } catch (err) {
      setReceiptError(err instanceof Error ? err.message : t('aiErr.generic'));
    } finally {
      setReceiptLoading(false);
    }
  };

  const handleSaveReceipt = () => {
    if (!receiptDraft || receiptDraft.totalAmount <= 0) return;
    const chosenAcc = receiptAccountId ? financeAccounts.find(a => String(a.id) === receiptAccountId) : undefined;
    let catName = (receiptDraft.category || '').trim();
    let createdNewCat = false;
    if (catName && (!categoryExists(catName, 'expense') || receiptDraft.isNewCategory)) {
      const created = ensureBudgetCategory(
        catName,
        'expense',
        receiptDraft.categoryEmoji,
        receiptDraft.suggestedCategoryLimit || 0
      );
      catName = created.name;
      createdNewCat = true;
    }
    const cleanItems = (receiptDraft.items || []).filter(it => it.name.trim() && it.price >= 0);
    const currency = receiptDraft.currency || chosenAcc?.currency || 'UAH';

    addTransaction({
      title: receiptDraft.title.trim() || receiptDraft.merchant || t('aiModal.receiptFallbackTitle'),
      amount: Number(receiptDraft.totalAmount),
      type: 'expense',
      category: catName || 'Інше',
      date: receiptDraft.date || toDateStr(),
      currency,
      accountId: chosenAcc?.id,
      merchant: receiptDraft.merchant || undefined,
      items: cleanItems.length > 0 ? cleanItems : undefined,
      note: receiptDraft.note || undefined,
    });
    const formattedAmt = formatMoney(receiptDraft.totalAmount, currency, language);
    toast.success(
      createdNewCat
        ? t('aiModal.receiptSavedWithCatToast', { amount: formattedAmt, cat: translateBuiltInCategory(catName, t) })
        : t('aiModal.receiptSavedSimpleToast', { amount: formattedAmt })
    );
    setReceiptDraft(null);
    setReceiptBase64(null);
    setReceiptFilePreview('');
    setReceiptOriginalUrl('');
    setReceiptCropping(false);
    onClose();
  };

  // ── Note photo handlers ─────────────────────────────────────────────────────
  const handleNoteFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setNoteError('');
    setNoteDraft(null);
    setNoteCropping(false);
    try {
      const processed = await fileToBase64Resized(file);
      setNoteOriginalUrl(processed.previewUrl);
      setNoteFilePreview(processed.previewUrl);
      setNoteBase64({ base64: processed.base64, mimeType: processed.mimeType });
    } catch (err) {
      setNoteError(err instanceof Error ? err.message : t('aiErr.generic'));
    }
  };

  const handleScanNotePhoto = async () => {
    if (!noteBase64) return;
    setNoteLoading(true);
    setNoteError('');
    try {
      const res = await scanNotePhotoImage(noteBase64.base64, noteBase64.mimeType, budgetCategories, toDateStr());
      const initSel: Record<string, boolean> = {};
      res.tasks.forEach((_, i) => { initSel[`task-${i}`] = true; });
      res.events.forEach((_, i) => { initSel[`event-${i}`] = true; });
      res.transactions.forEach((_, i) => { initSel[`tx-${i}`] = true; });
      res.habits.forEach((_, i) => { initSel[`habit-${i}`] = true; });
      res.goals.forEach((_, i) => { initSel[`goal-${i}`] = true; });
      setNoteSelectedKeys(initSel);
      setSaveAsNote(true);
      setNoteDraft(res);
    } catch (err) {
      setNoteError(err instanceof Error ? err.message : t('aiErr.generic'));
    } finally {
      setNoteLoading(false);
    }
  };

  const handleSaveNotePhoto = () => {
    if (!noteDraft) return;
    let count = 0;
    let createdCats = 0;
    const chosenAcc = noteAccountId ? financeAccounts.find(a => String(a.id) === noteAccountId) : undefined;
    const noteDate = noteDraft.date || toDateStr();

    if (saveAsNote && noteDraft.transcribedText.trim()) {
      addDayNote({
        title: noteDraft.noteTitle.trim() || t('aiModal.noteFallbackTitle'),
        content: noteDraft.transcribedText.trim(),
        date: noteDate,
        source: 'photo-note',
      });
      count++;
    }

    noteDraft.tasks.forEach((t, i) => {
      if (!noteSelectedKeys[`task-${i}`]) return;
      addTask({
        title: t.title,
        date: t.date || noteDate,
        deadline: t.date || noteDate,
        time: t.time,
        duration: t.duration || 30,
        priority: t.priority || 'Medium',
        desc: t.desc || '',
        completed: false,
        progress: 0,
      });
      count++;
    });

    noteDraft.events.forEach((ev, i) => {
      if (!noteSelectedKeys[`event-${i}`]) return;
      addCalendarEvent({
        title: ev.title,
        date: ev.date || noteDate,
        time: ev.time || '10:00',
        endTime: ev.endTime,
        description: ev.description || '',
        color: ev.color || 'blue',
        completed: false,
      });
      count++;
    });

    noteDraft.transactions.forEach((tx, i) => {
      if (!noteSelectedKeys[`tx-${i}`] || tx.amount <= 0) return;
      let catName = (tx.category || '').trim();
      if (catName && (!categoryExists(catName, tx.type) || tx.isNewCategory)) {
        const created = ensureBudgetCategory(catName, tx.type, tx.categoryEmoji, tx.suggestedCategoryLimit || 0);
        catName = created.name;
        createdCats++;
      }
      addTransaction({
        title: tx.title,
        amount: tx.amount,
        type: tx.type,
        category: catName || (tx.type === 'income' ? 'Інший дохід' : 'Без категорії'),
        date: tx.date || noteDate,
        currency: tx.currency || chosenAcc?.currency || 'UAH',
        accountId: chosenAcc?.id,
        items: tx.items && tx.items.length > 0 ? tx.items : undefined,
      });
      count++;
    });

    noteDraft.habits.forEach((h, i) => {
      if (!noteSelectedKeys[`habit-${i}`]) return;
      addHabit(h.name, h.icon || '⭐');
      count++;
    });

    noteDraft.goals.forEach((g, i) => {
      if (!noteSelectedKeys[`goal-${i}`]) return;
      addStrategicGoal({
        title: g.title,
        deadline: g.deadline || '',
        steps: (g.steps || []).map(s => ({
          id: newId(),
          title: s.title,
          progress: 0,
          done: false,
          deadline: s.deadline || undefined,
          comment: s.comment || undefined,
        })),
      });
      count++;
    });

    toast.success(
      createdCats > 0
        ? t('aiModal.noteSavedCatsToast', { count, cats: createdCats })
        : t('aiModal.noteSavedSimpleToast', { count })
    );
    setNoteDraft(null);
    setNoteBase64(null);
    setNoteFilePreview('');
    setNoteOriginalUrl('');
    setNoteCropping(false);
    onClose();
  };

  const expenseCategories = budgetCategories.filter(c => (c.type || 'expense') === 'expense');
  const receiptNeedsNewCat = Boolean(
    receiptDraft?.category && !categoryExists(receiptDraft.category, 'expense')
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('aiModal.title')} size="lg">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800">
          <button
            type="button"
            onClick={() => setTab('agent')}
            className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-bold transition-all sm:text-xs ${
              tab === 'agent'
                ? 'bg-white text-blue-600 shadow-sm dark:bg-gray-700 dark:text-blue-400'
                : 'text-gray-500'
            }`}
          >
            <Sparkles size={13} className="shrink-0" /> <span className="truncate">{t('aiModal.tabText')}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('receipt')}
            className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-bold transition-all sm:text-xs ${
              tab === 'receipt'
                ? 'bg-white text-emerald-600 shadow-sm dark:bg-gray-700 dark:text-emerald-400'
                : 'text-gray-500'
            }`}
          >
            <Receipt size={13} className="shrink-0" /> <span className="truncate">{t('aiModal.tabReceipt')}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('note-photo')}
            className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-bold transition-all sm:text-xs ${
              tab === 'note-photo'
                ? 'bg-white text-purple-600 shadow-sm dark:bg-gray-700 dark:text-purple-400'
                : 'text-gray-500'
            }`}
          >
            <NotebookPen size={13} className="shrink-0" /> <span className="truncate">{t('aiModal.tabNote')}</span>
          </button>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-gray-50/80 p-2.5 dark:border-gray-700/60 dark:bg-gray-800/60">
          <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              {t('aiModal.styleLabel')}
            </span>
            <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
              {AI_STYLES[activeAiStyle].emoji} {activeStyleT.shortDesc}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(AI_STYLES) as AIStyle[]).map(styleKey => {
              const meta = AI_STYLES[styleKey];
              const styleT = translateAiStyle(styleKey, t);
              const isSelected = activeAiStyle === styleKey;
              return (
                <button
                  key={styleKey}
                  type="button"
                  title={styleT.shortDesc}
                  onClick={() => updateUIPreferences({ aiStyle: styleKey })}
                  className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition-all ${
                    isSelected
                      ? 'border-blue-500 bg-blue-600 text-white shadow-xs'
                      : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-700'
                  }`}
                >
                  <span>{meta.emoji}</span>
                  <span>{styleT.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── TAB 1: AGENT ──────────────────────────────────────────────────── */}
        {tab === 'agent' && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              {t('aiModal.textIntro')}
            </p>

            <div className="relative">
              <textarea
                value={promptText}
                onChange={e => setPromptText(e.target.value)}
                placeholder={t('aiModal.textPlaceholder')}
                className="min-h-28 w-full resize-none rounded-2xl border border-gray-200 bg-gray-50 p-3.5 pr-12 text-sm outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              />
              {getSpeechRecognitionCtor() && (
                <button
                  type="button"
                  onClick={toggleVoice}
                  title={listening ? t('aiModal.stopVoiceTitle') : t('aiModal.startVoiceTitle')}
                  className={`absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                    listening
                      ? 'animate-pulse bg-rose-500 text-white'
                      : 'bg-white text-gray-600 shadow-sm hover:bg-gray-100 dark:bg-gray-700 dark:text-gray-200'
                  }`}
                >
                  {listening ? <MicOff size={16} /> : <Mic size={16} />}
                </button>
              )}
            </div>

            {agentError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-400">
                {agentError}
              </div>
            )}

            <button
              type="button"
              disabled={agentLoading || !promptText.trim()}
              onClick={handleParseText}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-md shadow-blue-600/20 transition-all hover:bg-blue-700 disabled:opacity-50"
            >
              {agentLoading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              {agentLoading ? t('aiModal.parsing') : t('aiModal.parseBtn')}
            </button>

            {parsed && (
              <div className="space-y-3 rounded-2xl border border-blue-100 bg-blue-50/50 p-3.5 dark:border-blue-900/30 dark:bg-blue-900/10">
                <p className="text-xs font-semibold text-blue-800 dark:text-blue-200">{parsed.summary}</p>

                {parsed.transactions.length > 0 && financeAccounts.length > 0 && (
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-gray-500">
                      {t('aiModal.accountOptional')}
                    </label>
                    <select
                      value={agentAccountId}
                      onChange={e => setAgentAccountId(e.target.value)}
                      className="w-full rounded-xl bg-white p-2 text-xs outline-none dark:bg-gray-800 dark:text-white"
                    >
                      <option value="">{t('aiModal.noAccountOpt')}</option>
                      {financeAccounts.map(a => (
                        <option key={a.id} value={String(a.id)}>
                          {a.icon || (a.kind === 'cash' ? '💵' : '💳')} {a.name} ({a.currency})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {parsed.tasks.map((task, i) => (
                    <label key={`task-${i}`} className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white p-2.5 text-xs dark:bg-gray-800">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`task-${i}`])}
                        onChange={e => setSelectedKeys(s => ({ ...s, [`task-${i}`]: e.target.checked }))}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-blue-600">[{t('aiModal.tagTask')}]</span>{' '}
                        <span className="font-semibold text-gray-900 dark:text-white">{task.title}</span>
                        <p className="text-[11px] text-gray-400">
                          {task.date} {task.time ? `· ${task.time}` : ''} · {t('aiModal.priorityPrefix', { p: t(`common.${(task.priority || 'Medium').toLowerCase()}`) })}
                        </p>
                      </div>
                    </label>
                  ))}

                  {parsed.events.map((ev, i) => (
                    <label key={`event-${i}`} className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white p-2.5 text-xs dark:bg-gray-800">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`event-${i}`])}
                        onChange={e => setSelectedKeys(s => ({ ...s, [`event-${i}`]: e.target.checked }))}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-purple-600">[{t('aiModal.tagEvent')}]</span>{' '}
                        <span className="font-semibold text-gray-900 dark:text-white">{ev.title}</span>
                        <p className="text-[11px] text-gray-400">
                          {ev.date} · {ev.time}{ev.endTime ? `–${ev.endTime}` : ''}
                        </p>
                      </div>
                    </label>
                  ))}

                  {parsed.transactions.map((tx, i) => {
                    const isNewCat = Boolean(tx.category && (!categoryExists(tx.category, tx.type) || tx.isNewCategory));
                    return (
                      <label key={`tx-${i}`} className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white p-2.5 text-xs dark:bg-gray-800">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedKeys[`tx-${i}`])}
                          onChange={e => setSelectedKeys(s => ({ ...s, [`tx-${i}`]: e.target.checked }))}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <span className={`font-bold ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                            [{tx.type === 'income' ? t('quickCreate.income') : t('quickCreate.expense')}]
                          </span>{' '}
                          <span className="font-semibold text-gray-900 dark:text-white">
                            {tx.title} — {formatMoney(tx.amount, tx.currency || 'UAH', language)}
                          </span>
                          <p className="text-[11px] text-gray-400">
                            {t('aiModal.categoryPrefix')} {tx.categoryEmoji ? `${tx.categoryEmoji} ` : ''}{translateBuiltInCategory(tx.category, t)} · {tx.date}
                          </p>
                          {isNewCat && (
                            <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                              {t('aiModal.newCatAuto')}
                            </p>
                          )}
                          {tx.items && tx.items.length > 0 && (
                            <div className="mt-1.5 space-y-0.5 rounded-lg bg-gray-50 p-1.5 text-[10px] text-gray-600 dark:bg-gray-900 dark:text-gray-300">
                              {tx.items.map((it, idx) => (
                                <div key={idx} className="flex justify-between">
                                  <span>{it.name}{it.qty && it.qty > 1 ? ` × ${it.qty}` : ''}</span>
                                  <span className="font-semibold">{formatMoney(it.price, tx.currency || 'UAH', language)}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </label>
                    );
                  })}

                  {parsed.habits.map((h, i) => (
                    <label key={`habit-${i}`} className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white p-2.5 text-xs dark:bg-gray-800">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`habit-${i}`])}
                        onChange={e => setSelectedKeys(s => ({ ...s, [`habit-${i}`]: e.target.checked }))}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-amber-600">[{t('aiModal.tagHabit')}]</span>{' '}
                        <span className="font-semibold text-gray-900 dark:text-white">{h.icon} {h.name}</span>
                      </div>
                    </label>
                  ))}

                  {parsed.goals.map((g, i) => (
                    <label key={`goal-${i}`} className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white p-2.5 text-xs dark:bg-gray-800">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`goal-${i}`])}
                        onChange={e => setSelectedKeys(s => ({ ...s, [`goal-${i}`]: e.target.checked }))}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-indigo-600">[{t('aiModal.tagGoal')}]</span>{' '}
                        <span className="font-semibold text-gray-900 dark:text-white">{g.title}</span>
                        <p className="text-[11px] text-gray-400">
                          {t('aiModal.stepsAndTerm', { count: g.steps?.length || 0 })} {g.deadline ? `· ${t('aiModal.termPrefix', { d: g.deadline })}` : ''}
                        </p>
                      </div>
                    </label>
                  ))}

                  {(parsed.notes || []).map((n, i) => (
                    <label key={`note-${i}`} className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white p-2.5 text-xs dark:bg-gray-800">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`note-${i}`])}
                        onChange={e => setSelectedKeys(s => ({ ...s, [`note-${i}`]: e.target.checked }))}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-teal-600">[{t('aiModal.tagNote')}]</span>{' '}
                        <span className="font-semibold text-gray-900 dark:text-white">{n.title}</span>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-gray-500">{n.content}</p>
                      </div>
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleSaveParsed}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Check size={15} /> {t('common.confirm')}
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: RECEIPT SCANNER ────────────────────────────────────────── */}
        {tab === 'receipt' && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              {t('aiModal.receiptIntro')}
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={e => handleReceiptSelected(e.target.files?.[0])}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-gray-300 bg-gray-50 py-4 text-xs font-bold text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
            >
              <Camera size={16} className="text-emerald-600" />
              {receiptFilePreview ? t('aiModal.changeReceiptPhoto') : t('aiModal.uploadReceiptPhoto')}
            </button>

            {receiptFilePreview && (
              <div className="space-y-2">
                {receiptCropping && receiptOriginalUrl ? (
                  <ImageCropper
                    src={receiptOriginalUrl}
                    onApply={cropped => {
                      setReceiptFilePreview(cropped.previewUrl);
                      setReceiptBase64({ base64: cropped.base64, mimeType: cropped.mimeType });
                      setReceiptCropping(false);
                      toast.success(t('aiModal.cropAppliedReceipt'));
                    }}
                    onCancel={() => setReceiptCropping(false)}
                  />
                ) : (
                  <div className="overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-800">
                    <img src={receiptFilePreview} alt={t('aiModal.tabReceipt')} className="max-h-48 w-full object-contain" />
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setReceiptCropping(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-blue-600 shadow-sm hover:bg-blue-50 dark:bg-gray-700 dark:text-blue-300"
                      >
                        <Crop size={13} /> {t('aiModal.cropFragmentBtn')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {receiptError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-400">
                {receiptError}
              </div>
            )}

            {receiptBase64 && (
              <button
                type="button"
                disabled={receiptLoading}
                onClick={handleScanReceipt}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700 disabled:opacity-50"
              >
                {receiptLoading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                {receiptLoading ? t('aiModal.scanningReceipt') : t('aiModal.analyzeReceiptBtn')}
              </button>
            )}

            {receiptDraft && (
              <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-900/30 dark:bg-emerald-900/10">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    {t('aiModal.receiptBreakdown')}
                  </span>
                  {receiptDraft.merchant && (
                    <span className="text-[11px] font-semibold text-gray-500">{receiptDraft.merchant}</span>
                  )}
                </div>

                <input
                  value={receiptDraft.title}
                  onChange={e => setReceiptDraft(d => (d ? { ...d, title: e.target.value } : d))}
                  placeholder={t('aiModal.expenseTitlePh')}
                  className="w-full rounded-xl bg-white p-2.5 text-xs font-medium outline-none dark:bg-gray-800 dark:text-white"
                />

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={receiptDraft.totalAmount}
                    onChange={e =>
                      setReceiptDraft(d => (d ? { ...d, totalAmount: Number(e.target.value) || 0 } : d))
                    }
                    className="w-full min-w-0 rounded-xl bg-white p-2.5 text-xs font-bold outline-none dark:bg-gray-800 dark:text-white"
                  />
                  <select
                    value={receiptDraft.currency || 'UAH'}
                    onChange={e =>
                      setReceiptDraft(d => (d ? { ...d, currency: e.target.value as CurrencyCode } : d))
                    }
                    className="w-full min-w-0 rounded-xl bg-white p-2.5 text-xs font-bold outline-none dark:bg-gray-800 dark:text-white"
                  >
                    {CURRENCIES.map(cur => (
                      <option key={cur} value={cur}>
                        {CURRENCY_META[cur].symbol} {cur}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={receiptDraft.date}
                    onChange={e => setReceiptDraft(d => (d ? { ...d, date: e.target.value } : d))}
                    className="w-full min-w-0 rounded-xl bg-white p-2.5 text-xs outline-none dark:bg-gray-800 dark:text-white"
                  />
                </div>

                {financeAccounts.length > 0 && (
                  <select
                    value={receiptAccountId}
                    onChange={e => {
                      const val = e.target.value;
                      setReceiptAccountId(val);
                      const acc = financeAccounts.find(a => String(a.id) === val);
                      if (acc) {
                        setReceiptDraft(d => (d ? { ...d, currency: acc.currency } : d));
                      }
                    }}
                    className="w-full rounded-xl bg-white p-2.5 text-xs outline-none dark:bg-gray-800 dark:text-white"
                  >
                    <option value="">{t('layout.accountBindingNone')}</option>
                    {financeAccounts.map(a => (
                      <option key={a.id} value={String(a.id)}>
                        {a.icon || (a.kind === 'cash' ? '💵' : '💳')} {a.name} ({a.currency})
                      </option>
                    ))}
                  </select>
                )}

                <div className="space-y-1.5">
                  <select
                    value={receiptDraft.category}
                    onChange={e =>
                      setReceiptDraft(d =>
                        d ? { ...d, category: e.target.value, isNewCategory: !categoryExists(e.target.value, 'expense') } : d
                      )
                    }
                    className="w-full rounded-xl bg-white p-2.5 text-xs outline-none dark:bg-gray-800 dark:text-white"
                  >
                    <option value="">{t('layout.noCategory')}</option>
                    {receiptNeedsNewCat && (
                      <option value={receiptDraft.category}>
                        ✨ {receiptDraft.categoryEmoji || '📦'} {receiptDraft.category} {t('aiModal.newCatShort')}
                      </option>
                    )}
                    {expenseCategories.map(c => (
                      <option key={c.id} value={c.name}>
                        {c.emoji} {translateBuiltInCategory(c.name, t)}
                      </option>
                    ))}
                  </select>

                  {receiptNeedsNewCat && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] dark:border-amber-900/40 dark:bg-amber-900/20">
                      <p className="font-bold text-amber-800 dark:text-amber-300">
                        {t('aiModal.aiSuggestsNewCat')}
                      </p>
                      <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                        <input
                          value={receiptDraft.categoryEmoji || '📦'}
                          onChange={e => setReceiptDraft(d => (d ? { ...d, categoryEmoji: e.target.value } : d))}
                          placeholder={t('aiModal.emojiPh')}
                          className="rounded-lg bg-white px-2 py-1 text-xs outline-none dark:bg-gray-800"
                        />
                        <input
                          value={receiptDraft.category}
                          onChange={e => setReceiptDraft(d => (d ? { ...d, category: e.target.value } : d))}
                          placeholder={t('aiModal.catNamePh')}
                          className="col-span-2 rounded-lg bg-white px-2 py-1 text-xs outline-none dark:bg-gray-800"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Line items */}
                <div className="space-y-1.5 rounded-xl bg-white/90 p-2.5 dark:bg-gray-800/90">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-gray-700 dark:text-gray-200">
                      {t('aiModal.itemsHeading', { count: receiptDraft.items.length })}
                    </span>
                    <div className="flex items-center gap-2">
                      {receiptDraft.items.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const sum = receiptDraft.items.reduce((s, it) => s + Number(it.price || 0), 0);
                            setReceiptDraft(d => (d ? { ...d, totalAmount: Math.round(sum * 100) / 100 } : d));
                          }}
                          className="text-[10px] font-bold text-blue-600 hover:underline"
                        >
                          {t('aiModal.sumItemsBtn')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setReceiptDraft(d =>
                            d ? { ...d, items: [...d.items, { name: '', qty: 1, price: 0 }] } : d
                          )
                        }
                        className="flex items-center gap-0.5 text-[10px] font-bold text-emerald-600"
                      >
                        <Plus size={11} /> {t('aiModal.addItemBtn')}
                      </button>
                    </div>
                  </div>

                  {receiptDraft.items.length === 0 ? (
                    <p className="text-[11px] text-gray-400">{t('aiModal.noItemsHint')}</p>
                  ) : (
                    <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                      {receiptDraft.items.map((it, idx) => (
                        <div key={idx} className="flex flex-wrap items-center gap-1.5 text-xs sm:flex-nowrap">
                          <input
                            value={it.name}
                            onChange={e =>
                              setReceiptDraft(d =>
                                d
                                  ? {
                                      ...d,
                                      items: d.items.map((row, r) => (r === idx ? { ...row, name: e.target.value } : row)),
                                    }
                                  : d
                              )
                            }
                            placeholder={t('aiModal.itemPh')}
                            className="min-w-[120px] flex-1 rounded-lg bg-gray-50 px-2.5 py-1.5 text-xs outline-none dark:bg-gray-900"
                          />
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={it.qty ?? 1}
                            onChange={e =>
                              setReceiptDraft(d =>
                                d
                                  ? {
                                      ...d,
                                      items: d.items.map((row, r) =>
                                        r === idx ? { ...row, qty: Number(e.target.value) || 1 } : row
                                      ),
                                    }
                                  : d
                              )
                            }
                            title={t('aiModal.qtyTitle')}
                            className="w-14 rounded-lg bg-gray-50 px-1.5 py-1.5 text-center text-xs outline-none dark:bg-gray-900 sm:w-12"
                          />
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={it.price}
                            onChange={e =>
                              setReceiptDraft(d =>
                                d
                                  ? {
                                      ...d,
                                      items: d.items.map((row, r) =>
                                        r === idx ? { ...row, price: Number(e.target.value) || 0 } : row
                                      ),
                                    }
                                  : d
                              )
                            }
                            title={t('aiModal.itemPriceTitle')}
                            className="w-20 rounded-lg bg-gray-50 px-2 py-1.5 text-right text-xs font-semibold outline-none dark:bg-gray-900 sm:w-18"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setReceiptDraft(d =>
                                d ? { ...d, items: d.items.filter((_, r) => r !== idx) } : d
                              )
                            }
                            aria-label={t('common.delete')}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-gray-400 hover:bg-rose-50 hover:text-rose-500 sm:h-7 sm:w-7"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {receiptDraft.note && (
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">{receiptDraft.note}</p>
                )}

                <button
                  type="button"
                  onClick={handleSaveReceipt}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Check size={15} /> {t('aiModal.saveReceiptBtn')}
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── TAB 3: NOTEBOOK / HANDWRITTEN NOTE PHOTO ──────────────────────── */}
        {tab === 'note-photo' && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              {t('aiModal.noteIntro')}
            </p>

            <input
              ref={noteFileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={e => handleNoteFileSelected(e.target.files?.[0])}
            />

            <button
              type="button"
              onClick={() => noteFileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-purple-300 bg-purple-50/40 py-4 text-xs font-bold text-purple-800 hover:bg-purple-50 dark:border-purple-800 dark:bg-purple-900/10 dark:text-purple-200"
            >
              <Camera size={16} className="text-purple-600" />
              {noteFilePreview ? t('aiModal.changeNotePhoto') : t('aiModal.uploadNotePhoto')}
            </button>

            {noteFilePreview && (
              <div className="space-y-2">
                {noteCropping && noteOriginalUrl ? (
                  <ImageCropper
                    src={noteOriginalUrl}
                    onApply={cropped => {
                      setNoteFilePreview(cropped.previewUrl);
                      setNoteBase64({ base64: cropped.base64, mimeType: cropped.mimeType });
                      setNoteCropping(false);
                      toast.success(t('aiModal.cropAppliedNote'));
                    }}
                    onCancel={() => setNoteCropping(false)}
                  />
                ) : (
                  <div className="overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-800">
                    <img src={noteFilePreview} alt={t('aiModal.tabNote')} className="max-h-48 w-full object-contain" />
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setNoteCropping(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-purple-600 shadow-sm hover:bg-purple-50 dark:bg-gray-700 dark:text-purple-300"
                      >
                        <Crop size={13} /> {t('aiModal.cropFragmentBtn')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {noteError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-400">
                {noteError}
              </div>
            )}

            {noteBase64 && (
              <button
                type="button"
                disabled={noteLoading}
                onClick={handleScanNotePhoto}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-purple-600 py-3 text-sm font-bold text-white shadow-md shadow-purple-600/20 hover:bg-purple-700 disabled:opacity-50"
              >
                {noteLoading ? <Loader2 size={16} className="animate-spin" /> : <NotebookPen size={16} />}
                {noteLoading ? t('aiModal.scanningNote') : t('aiModal.analyzeNoteBtn')}
              </button>
            )}

            {noteDraft && (
              <div className="space-y-3 rounded-2xl border border-purple-200 bg-purple-50/40 p-3.5 dark:border-purple-900/30 dark:bg-purple-900/10">
                <p className="text-xs font-semibold text-purple-900 dark:text-purple-200">{noteDraft.summary}</p>

                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-gray-800 dark:text-gray-200">
                  <input
                    type="checkbox"
                    checked={saveAsNote}
                    onChange={e => setSaveAsNote(e.target.checked)}
                  />
                  {t('aiModal.saveAsNoteLabel')}
                </label>

                {saveAsNote && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        value={noteDraft.noteTitle}
                        onChange={e => setNoteDraft(d => (d ? { ...d, noteTitle: e.target.value } : d))}
                        placeholder={t('aiModal.noteTitlePh')}
                        className="w-full min-w-0 rounded-xl bg-white p-2.5 text-xs font-semibold outline-none dark:bg-gray-800 sm:col-span-2"
                      />
                      <input
                        type="date"
                        value={noteDraft.date}
                        onChange={e => setNoteDraft(d => (d ? { ...d, date: e.target.value } : d))}
                        className="w-full min-w-0 rounded-xl bg-white p-2.5 text-xs outline-none dark:bg-gray-800"
                      />
                    </div>
                    <textarea
                      value={noteDraft.transcribedText}
                      onChange={e => setNoteDraft(d => (d ? { ...d, transcribedText: e.target.value } : d))}
                      className="min-h-20 w-full resize-none rounded-xl bg-white p-2.5 text-xs outline-none dark:bg-gray-800"
                    />
                  </div>
                )}

                {noteDraft.transactions.length > 0 && financeAccounts.length > 0 && (
                  <select
                    value={noteAccountId}
                    onChange={e => setNoteAccountId(e.target.value)}
                    className="w-full rounded-xl bg-white p-2 text-xs outline-none dark:bg-gray-800"
                  >
                    <option value="">{t('aiModal.accountOptional')}</option>
                    {financeAccounts.map(a => (
                      <option key={a.id} value={String(a.id)}>
                        {a.icon || '💳'} {a.name} ({a.currency})
                      </option>
                    ))}
                  </select>
                )}

                <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {noteDraft.tasks.map((task, i) => (
                    <label key={`ntask-${i}`} className="flex cursor-pointer items-start gap-2 rounded-xl bg-white p-2 text-xs dark:bg-gray-800">
                      <input
                        type="checkbox"
                        checked={Boolean(noteSelectedKeys[`task-${i}`])}
                        onChange={e => setNoteSelectedKeys(s => ({ ...s, [`task-${i}`]: e.target.checked }))}
                        className="mt-0.5"
                      />
                      <div>
                        <span className="font-bold text-blue-600">[{t('aiModal.tagTask')}]</span> {task.title}
                        <p className="text-[10px] text-gray-400">{task.date} {task.time || ''}</p>
                      </div>
                    </label>
                  ))}

                  {noteDraft.events.map((ev, i) => (
                    <label key={`nevent-${i}`} className="flex cursor-pointer items-start gap-2 rounded-xl bg-white p-2 text-xs dark:bg-gray-800">
                      <input
                        type="checkbox"
                        checked={Boolean(noteSelectedKeys[`event-${i}`])}
                        onChange={e => setNoteSelectedKeys(s => ({ ...s, [`event-${i}`]: e.target.checked }))}
                        className="mt-0.5"
                      />
                      <div>
                        <span className="font-bold text-purple-600">[{t('aiModal.tagEvent')}]</span> {ev.title}
                        <p className="text-[10px] text-gray-400">{ev.date} · {ev.time}</p>
                      </div>
                    </label>
                  ))}

                  {noteDraft.transactions.map((tx, i) => {
                    const isNewCat = Boolean(tx.category && (!categoryExists(tx.category, tx.type) || tx.isNewCategory));
                    return (
                      <label key={`ntx-${i}`} className="flex cursor-pointer items-start gap-2 rounded-xl bg-white p-2 text-xs dark:bg-gray-800">
                        <input
                          type="checkbox"
                          checked={Boolean(noteSelectedKeys[`tx-${i}`])}
                          onChange={e => setNoteSelectedKeys(s => ({ ...s, [`tx-${i}`]: e.target.checked }))}
                          className="mt-0.5"
                        />
                        <div className="flex-1">
                          <span className={`font-bold ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                            [{tx.type === 'income' ? t('quickCreate.income') : t('quickCreate.expense')}]
                          </span>{' '}
                          {tx.title} — {formatMoney(tx.amount, tx.currency || 'UAH', language)}
                          <p className="text-[10px] text-gray-400">
                            {translateBuiltInCategory(tx.category, t)}{isNewCat ? ` · ${t('aiModal.newCatShort')}` : ''}
                          </p>
                        </div>
                      </label>
                    );
                  })}

                  {noteDraft.habits.map((h, i) => (
                    <label key={`nhabit-${i}`} className="flex cursor-pointer items-start gap-2 rounded-xl bg-white p-2 text-xs dark:bg-gray-800">
                      <input
                        type="checkbox"
                        checked={Boolean(noteSelectedKeys[`habit-${i}`])}
                        onChange={e => setNoteSelectedKeys(s => ({ ...s, [`habit-${i}`]: e.target.checked }))}
                        className="mt-0.5"
                      />
                      <div>
                        <span className="font-bold text-amber-600">[{t('aiModal.tagHabit')}]</span> {h.icon} {h.name}
                      </div>
                    </label>
                  ))}

                  {noteDraft.goals.map((g, i) => (
                    <label key={`ngoal-${i}`} className="flex cursor-pointer items-start gap-2 rounded-xl bg-white p-2 text-xs dark:bg-gray-800">
                      <input
                        type="checkbox"
                        checked={Boolean(noteSelectedKeys[`goal-${i}`])}
                        onChange={e => setNoteSelectedKeys(s => ({ ...s, [`goal-${i}`]: e.target.checked }))}
                        className="mt-0.5"
                      />
                      <div>
                        <span className="font-bold text-indigo-600">[{t('aiModal.tagGoal')}]</span> {g.title}
                      </div>
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleSaveNotePhoto}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-purple-600 py-2.5 text-xs font-bold text-white hover:bg-purple-700"
                >
                  <Check size={15} /> {t('aiModal.saveNoteItemsBtn')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
