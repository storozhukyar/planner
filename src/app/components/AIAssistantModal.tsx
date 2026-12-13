import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Camera,
  Check,
  Crop,
  FileText,
  Loader2,
  MessageCircleQuestion,
  MessageSquare,
  Mic,
  MicOff,
  NotebookPen,
  Receipt,
  Shield,
  Sparkles,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { AiErrorCallout } from './AiErrorCallout';
import { GuidedCoPlannerTab } from './GuidedCoPlannerTab';
import { ImageCropper } from './ImageCropper';
import { Modal } from './Modal';
import {
  CURRENCY_META,
  formatMoney,
  newId,
  useAppContext,
  type CurrencyCode,
} from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { getStoredLanguage, getTranslation, type Language } from '../i18n/translations';
import {
  askContextualAiAssistant,
  parseNaturalLanguageInput,
  scanNotePhotoImage,
  scanReceiptImage,
  type CoPlanFocusArea,
  type ContextualAiResponse,
  type NaturalLanguageParseResult,
  type NotePhotoScanResult,
  type ReceiptScanResult,
} from '../ai/nexosAi';
import { toDateStr } from '../utils/date';
import { emptyNoteLinks } from '../utils/notes';

export type AIAssistantTab = 'assistant' | 'co-plan' | 'agent' | 'receipt' | 'note-photo';

interface AIAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: AIAssistantTab;
  initialFocus?: CoPlanFocusArea;
  seedPrompt?: string;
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

export function AIAssistantModal({
  isOpen,
  onClose,
  initialTab = 'assistant',
  initialFocus = 'general',
  seedPrompt = '',
}: AIAssistantModalProps) {
  const {
    evolution,
    aiPrivacy,
    tasks,
    notes,
    dayNotes,
    strategicGoals,
    habits,
    transactions,
    calendarEvents,
    budgetCategories,
    financeAccounts,
    addTask,
    addCalendarEvent,
    addTransaction,
    addHabit,
    addStrategicGoal,
    ensureBudgetCategory,
    addNote,
  } = useAppContext();
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const isUk = language === 'uk';
  const todayStr = toDateStr();

  const [tab, setTab] = useState<AIAssistantTab>(initialTab);
  useEffect(() => {
    if (isOpen) setTab(initialTab);
  }, [isOpen, initialTab]);

  // Contextual Assistant state
  const [assistantPrompt, setAssistantPrompt] = useState('');
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantError, setAssistantError] = useState<unknown>(null);
  const [assistantResult, setAssistantResult] = useState<ContextualAiResponse | null>(null);
  const [assistantChecks, setAssistantChecks] = useState<Record<string, boolean>>({});

  // Smart Parse / Voice state
  const [promptText, setPromptText] = useState('');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState<unknown>(null);
  const [parsed, setParsed] = useState<NaturalLanguageParseResult | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Record<string, boolean>>({});
  const [agentAccountId, setAgentAccountId] = useState<string>('');

  // Receipt photo state
  const [receiptOriginalUrl, setReceiptOriginalUrl] = useState('');
  const [receiptFilePreview, setReceiptFilePreview] = useState('');
  const [receiptCropping, setReceiptCropping] = useState(false);
  const [receiptBase64, setReceiptBase64] = useState<{ base64: string; mimeType: string } | null>(null);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState<unknown>(null);
  const [receiptDraft, setReceiptDraft] = useState<ReceiptScanResult | null>(null);
  const [receiptAccountId, setReceiptAccountId] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Note photo state
  const [noteOriginalUrl, setNoteOriginalUrl] = useState('');
  const [noteFilePreview, setNoteFilePreview] = useState('');
  const [noteCropping, setNoteCropping] = useState(false);
  const [noteBase64, setNoteBase64] = useState<{ base64: string; mimeType: string } | null>(null);
  const [noteLoading, setNoteLoading] = useState(false);
  const [noteError, setNoteError] = useState<unknown>(null);
  const [noteDraft, setNoteDraft] = useState<NotePhotoScanResult | null>(null);
  const [saveAsNote, setSaveAsNote] = useState(true);
  const [noteSelectedKeys, setNoteSelectedKeys] = useState<Record<string, boolean>>({});
  const noteFileInputRef = useRef<HTMLInputElement | null>(null);

  const permittedLabels = [
    aiPrivacy.allowTasks && (isUk ? 'Задачі' : 'Tasks'),
    aiPrivacy.allowNotes && (isUk ? 'Нотатки' : 'Notes'),
    aiPrivacy.allowGoals && (isUk ? 'Цілі' : 'Goals'),
    aiPrivacy.allowHabits && (isUk ? 'Звички' : 'Habits'),
    aiPrivacy.allowCalendar && (isUk ? 'Календар' : 'Calendar'),
    aiPrivacy.allowFinance && (isUk ? 'Фінанси' : 'Finance'),
  ].filter(Boolean) as string[];

  const toggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setAgentError(new Error(t('aiModal.voiceUnsupported')));
      return;
    }
    setAgentError(null);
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
        if (chunk) setPromptText(prev => (prev ? `${prev} ${chunk}` : chunk));
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  // Contextual Assistant Submit
  const handleAskAssistant = async () => {
    if (!assistantPrompt.trim()) return;
    setAssistantLoading(true);
    setAssistantError(null);
    setAssistantResult(null);
    try {
      const res = await askContextualAiAssistant({
        prompt: assistantPrompt.trim(),
        evolutionStage: evolution.currentStage,
        aiPrivacy,
        todayStr,
        tasks,
        knowledgeNotes: notes,
        dayNotes,
        strategicGoals,
        habits,
        transactions,
        calendarEvents,
      });
      setAssistantResult(res);
      const checks: Record<string, boolean> = {};
      res.proposedTasks.forEach((_, i) => { checks[`pt-${i}`] = true; });
      res.proposedEvents.forEach((_, i) => { checks[`pe-${i}`] = true; });
      res.proposedNotes.forEach((_, i) => { checks[`pn-${i}`] = true; });
      res.proposedGoals.forEach((_, i) => { checks[`pg-${i}`] = true; });
      setAssistantChecks(checks);
    } catch (err) {
      setAssistantError(err);
    } finally {
      setAssistantLoading(false);
    }
  };

  const applyAssistantProposals = () => {
    if (!assistantResult) return;
    let added = 0;
    assistantResult.proposedTasks.forEach((tk, i) => {
      if (!assistantChecks[`pt-${i}`]) return;
      addTask({
        title: tk.title,
        completed: false,
        progress: 0,
        desc: tk.desc || '',
        date: tk.date || '',
        time: tk.time || undefined,
        duration: tk.duration || 30,
        priority: tk.priority || 'Medium',
      });
      added += 1;
    });
    assistantResult.proposedEvents.forEach((ev, i) => {
      if (!assistantChecks[`pe-${i}`]) return;
      addCalendarEvent({
        title: ev.title,
        date: ev.date || todayStr,
        time: ev.time || '10:00',
        endTime: ev.endTime,
        description: ev.description || '',
        color: ev.color || 'blue',
      });
      added += 1;
    });
    assistantResult.proposedNotes.forEach((nt, i) => {
      if (!assistantChecks[`pn-${i}`]) return;
      addNote({
        title: nt.title,
        content: nt.content || '',
        category: 'quick',
        tags: [],
        links: emptyNoteLinks(),
        checklist: [],
        externalLinks: [],
      });
      added += 1;
    });
    assistantResult.proposedGoals.forEach((gl, i) => {
      if (!assistantChecks[`pg-${i}`]) return;
      addStrategicGoal({
        title: gl.title,
        deadline: gl.deadline || '',
        status: 'active',
        steps: (gl.steps || []).map(s => ({
          id: newId(),
          title: s.title,
          progress: 0,
          done: false,
          deadline: s.deadline,
          comment: s.comment,
        })),
      });
      added += 1;
    });
    toast.success(isUk ? `Додано елементів: ${added}` : `Added ${added} item(s)`);
    setAssistantResult(null);
    setAssistantPrompt('');
    onClose();
  };

  // Smart Input Parse
  const handleParseText = async () => {
    if (!promptText.trim()) return;
    setAgentLoading(true);
    setAgentError(null);
    setParsed(null);
    try {
      const res = await parseNaturalLanguageInput(promptText.trim(), budgetCategories, todayStr, {
        dayNotes,
        knowledgeNotes: notes,
        evolutionStage: evolution.currentStage,
        aiPrivacy,
      });
      setParsed(res);
      const keys: Record<string, boolean> = {};
      res.tasks.forEach((_, i) => { keys[`t-${i}`] = true; });
      res.events.forEach((_, i) => { keys[`e-${i}`] = true; });
      res.transactions.forEach((_, i) => { keys[`tx-${i}`] = true; });
      res.habits.forEach((_, i) => { keys[`h-${i}`] = true; });
      res.goals.forEach((_, i) => { keys[`g-${i}`] = true; });
      (res.notes || []).forEach((_, i) => { keys[`n-${i}`] = true; });
      setSelectedKeys(keys);
    } catch (err) {
      setAgentError(err);
    } finally {
      setAgentLoading(false);
    }
  };

  const applyParsedItems = () => {
    if (!parsed) return;
    let count = 0;
    parsed.tasks.forEach((tk, i) => {
      if (!selectedKeys[`t-${i}`]) return;
      addTask({
        title: tk.title,
        completed: false,
        progress: 0,
        desc: tk.desc || '',
        date: tk.date || '',
        time: tk.time || undefined,
        duration: tk.duration || 30,
        priority: tk.priority || 'Medium',
      });
      count += 1;
    });
    parsed.events.forEach((ev, i) => {
      if (!selectedKeys[`e-${i}`]) return;
      addCalendarEvent({
        title: ev.title,
        date: ev.date || todayStr,
        time: ev.time || '10:00',
        endTime: ev.endTime,
        description: ev.description || '',
        color: ev.color || 'blue',
      });
      count += 1;
    });
    parsed.transactions.forEach((tx, i) => {
      if (!selectedKeys[`tx-${i}`]) return;
      ensureBudgetCategory(tx.category, tx.type, tx.categoryEmoji || '📦', tx.suggestedCategoryLimit || 0);
      addTransaction({
        title: tx.title,
        amount: tx.amount,
        type: tx.type,
        category: tx.category,
        currency: tx.currency || 'UAH',
        accountId: agentAccountId ? Number(agentAccountId) : undefined,
        date: tx.date || todayStr,
        items: tx.items,
        scope: 'personal',
      });
      count += 1;
    });
    parsed.habits.forEach((hb, i) => {
      if (!selectedKeys[`h-${i}`]) return;
      addHabit(hb.name, hb.icon || '🎯');
      count += 1;
    });
    parsed.goals.forEach((gl, i) => {
      if (!selectedKeys[`g-${i}`]) return;
      addStrategicGoal({
        title: gl.title,
        deadline: gl.deadline || '',
        status: 'active',
        steps: (gl.steps || []).map(s => ({
          id: newId(),
          title: s.title,
          progress: 0,
          done: false,
        })),
      });
      count += 1;
    });
    (parsed.notes || []).forEach((nt, i) => {
      if (!selectedKeys[`n-${i}`]) return;
      addNote({
        title: nt.title,
        content: nt.content || '',
        category: 'quick',
        tags: [],
        links: emptyNoteLinks(),
        checklist: [],
        externalLinks: [],
      });
      count += 1;
    });

    toast.success(isUk ? `Збережено елементів: ${count}` : `Saved ${count} item(s)`);
    setParsed(null);
    setPromptText('');
    onClose();
  };

  // Receipt Photo Handlers
  const handleReceiptFile = async (file: File) => {
    try {
      const processed = await fileToBase64Resized(file);
      setReceiptOriginalUrl(processed.previewUrl);
      setReceiptFilePreview(processed.previewUrl);
      setReceiptBase64({ base64: processed.base64, mimeType: processed.mimeType });
      setReceiptDraft(null);
      setReceiptError(null);
      setReceiptCropping(false);
    } catch (err) {
      setReceiptError(err);
    }
  };

  const runReceiptScan = async () => {
    if (!receiptBase64) return;
    setReceiptLoading(true);
    setReceiptError(null);
    try {
      const res = await scanReceiptImage(receiptBase64.base64, receiptBase64.mimeType, budgetCategories, todayStr);
      setReceiptDraft(res);
    } catch (err) {
      setReceiptError(err);
    } finally {
      setReceiptLoading(false);
    }
  };

  const saveReceiptTransaction = () => {
    if (!receiptDraft) return;
    ensureBudgetCategory(
      receiptDraft.category,
      'expense',
      receiptDraft.categoryEmoji || '🧾',
      receiptDraft.suggestedCategoryLimit || 0
    );
    addTransaction({
      title: receiptDraft.title || receiptDraft.merchant || (isUk ? 'Чек' : 'Receipt'),
      amount: receiptDraft.totalAmount,
      type: 'expense',
      category: receiptDraft.category,
      currency: receiptDraft.currency || 'UAH',
      accountId: receiptAccountId ? Number(receiptAccountId) : undefined,
      date: receiptDraft.date || todayStr,
      merchant: receiptDraft.merchant,
      items: receiptDraft.items,
      note: receiptDraft.note,
      scope: 'personal',
    });
    toast.success(isUk ? 'Витрату за чеком збережено' : 'Receipt transaction saved');
    setReceiptDraft(null);
    onClose();
  };

  // Note Photo Handlers
  const handleNoteFile = async (file: File) => {
    try {
      const processed = await fileToBase64Resized(file);
      setNoteOriginalUrl(processed.previewUrl);
      setNoteFilePreview(processed.previewUrl);
      setNoteBase64({ base64: processed.base64, mimeType: processed.mimeType });
      setNoteDraft(null);
      setNoteError(null);
      setNoteCropping(false);
    } catch (err) {
      setNoteError(err);
    }
  };

  const runNotePhotoScan = async () => {
    if (!noteBase64) return;
    setNoteLoading(true);
    setNoteError(null);
    try {
      const res = await scanNotePhotoImage(noteBase64.base64, noteBase64.mimeType, budgetCategories, todayStr);
      setNoteDraft(res);
      const keys: Record<string, boolean> = {};
      res.tasks.forEach((_, i) => { keys[`nt-${i}`] = true; });
      res.events.forEach((_, i) => { keys[`ne-${i}`] = true; });
      res.transactions.forEach((_, i) => { keys[`ntx-${i}`] = true; });
      setNoteSelectedKeys(keys);
    } catch (err) {
      setNoteError(err);
    } finally {
      setNoteLoading(false);
    }
  };

  const saveNotePhotoItems = () => {
    if (!noteDraft) return;
    if (saveAsNote) {
      addNote({
        title: noteDraft.noteTitle || (isUk ? 'Фото-нотатка' : 'Scanned note'),
        content: noteDraft.transcribedText || noteDraft.summary,
        category: 'quick',
        tags: ['photo-note'],
        links: emptyNoteLinks(),
        checklist: [],
        externalLinks: [],
      });
    }
    noteDraft.tasks.forEach((tk, i) => {
      if (!noteSelectedKeys[`nt-${i}`]) return;
      addTask({
        title: tk.title,
        completed: false,
        progress: 0,
        desc: tk.desc || '',
        date: tk.date || '',
        priority: tk.priority || 'Medium',
      });
    });
    noteDraft.events.forEach((ev, i) => {
      if (!noteSelectedKeys[`ne-${i}`]) return;
      addCalendarEvent({
        title: ev.title,
        date: ev.date || todayStr,
        time: ev.time || '10:00',
        description: ev.description || '',
        color: ev.color || 'blue',
      });
    });
    noteDraft.transactions.forEach((tx, i) => {
      if (!noteSelectedKeys[`ntx-${i}`]) return;
      ensureBudgetCategory(tx.category, tx.type, tx.categoryEmoji || '📦', 0);
      addTransaction({
        title: tx.title,
        amount: tx.amount,
        type: tx.type,
        category: tx.category,
        currency: tx.currency || 'UAH',
        date: tx.date || todayStr,
        scope: 'personal',
      });
    });
    toast.success(isUk ? 'Матеріали з фото збережено' : 'Scanned note saved');
    setNoteDraft(null);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size={tab === 'co-plan' ? 'xl' : 'lg'}
      title={isUk ? 'ШІ-помічник NEXOS' : 'NEXOS AI Assistant'}
    >
      <div className="space-y-4">
        {/* Privacy scope transparency bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-1.5 min-w-0">
            <Shield className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="truncate">
              {isUk ? 'Доступ ШІ:' : 'AI scope:'}{' '}
              {permittedLabels.length > 0 ? permittedLabels.join(' · ') : (isUk ? 'мінімальний контекст' : 'minimal')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate('/settings');
            }}
            className="font-medium text-blue-600 dark:text-blue-400 hover:underline shrink-0"
          >
            {isUk ? 'Приватність' : 'Privacy'}
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1 rounded-xl border border-slate-200 dark:border-slate-800 p-1 text-xs">
          <button
            type="button"
            onClick={() => setTab('assistant')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 px-2 font-medium whitespace-nowrap ${
              tab === 'assistant'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>{isUk ? 'Запитати' : 'Ask'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('co-plan')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 px-2 font-medium whitespace-nowrap ${
              tab === 'co-plan'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <MessageCircleQuestion className="h-3.5 w-3.5" />
            <span>{isUk ? 'Спільно з ШІ' : 'Co-plan'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('agent')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 px-2 font-medium whitespace-nowrap ${
              tab === 'agent'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{isUk ? 'Текст / Голос' : 'Smart parse'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('receipt')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 px-2 font-medium whitespace-nowrap ${
              tab === 'receipt'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Receipt className="h-3.5 w-3.5" />
            <span>{isUk ? 'Фото чека' : 'Receipt'}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('note-photo')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 px-2 font-medium whitespace-nowrap ${
              tab === 'note-photo'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <NotebookPen className="h-3.5 w-3.5" />
            <span>{isUk ? 'Фото нотатки' : 'Note photo'}</span>
          </button>
        </div>

        {/* TAB 0: INTERACTIVE GUIDED CO-PLANNER */}
        {tab === 'co-plan' && (
          <GuidedCoPlannerTab
            initialFocus={initialFocus}
            seedPrompt={seedPrompt}
            onClose={onClose}
          />
        )}

        {/* TAB 1: CONTEXTUAL ASSISTANT */}
        {tab === 'assistant' && (
          <div className="space-y-3">
            <textarea
              rows={3}
              value={assistantPrompt}
              onChange={e => setAssistantPrompt(e.target.value)}
              placeholder={
                isUk
                  ? 'Запитайте по своїх задачах, нотатках або попросіть скласти спокійний план...'
                  : 'Ask about your tasks, notes, or request a realistic plan...'
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />

            <AiErrorCallout
              error={assistantError as string | Error | null}
              onRetry={() => void handleAskAssistant()}
            />

            <button
              type="button"
              disabled={assistantLoading || !assistantPrompt.trim()}
              onClick={() => void handleAskAssistant()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-2.5 text-sm font-medium"
            >
              {assistantLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{assistantLoading ? (isUk ? 'Думаю...' : 'Thinking...') : (isUk ? 'Отримати відповідь' : 'Ask assistant')}</span>
            </button>

            {assistantResult && (
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 max-h-72 overflow-y-auto">
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {assistantResult.answer}
                </p>

                {assistantResult.citedNotes.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      {isUk ? 'Посилання на ваші нотатки' : 'Cited notes'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {assistantResult.citedNotes.map((cn, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            onClose();
                            navigate(cn.id ? `/notes?note=${cn.id}` : '/notes');
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>{cn.title}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(assistantResult.proposedTasks.length > 0 ||
                  assistantResult.proposedEvents.length > 0 ||
                  assistantResult.proposedNotes.length > 0 ||
                  assistantResult.proposedGoals.length > 0) && (
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {isUk ? 'Пропозиції до збереження (перевірте перед додаванням)' : 'Proposed additions (confirm to save)'}
                    </p>

                    {assistantResult.proposedTasks.map((tk, i) => (
                      <label key={`pt-${i}`} className="flex items-start gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(assistantChecks[`pt-${i}`])}
                          onChange={e => setAssistantChecks(p => ({ ...p, [`pt-${i}`]: e.target.checked }))}
                          className="mt-0.5 rounded text-blue-600"
                        />
                        <span className="text-slate-800 dark:text-slate-200">
                          {isUk ? 'Задача:' : 'Task:'} {tk.title} {tk.date ? `(${tk.date})` : '(Inbox)'}
                        </span>
                      </label>
                    ))}

                    {assistantResult.proposedEvents.map((ev, i) => (
                      <label key={`pe-${i}`} className="flex items-start gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(assistantChecks[`pe-${i}`])}
                          onChange={e => setAssistantChecks(p => ({ ...p, [`pe-${i}`]: e.target.checked }))}
                          className="mt-0.5 rounded text-blue-600"
                        />
                        <span className="text-slate-800 dark:text-slate-200">
                          {isUk ? 'Подія:' : 'Event:'} {ev.title} ({ev.date} {ev.time})
                        </span>
                      </label>
                    ))}

                    {assistantResult.proposedNotes.map((nt, i) => (
                      <label key={`pn-${i}`} className="flex items-start gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(assistantChecks[`pn-${i}`])}
                          onChange={e => setAssistantChecks(p => ({ ...p, [`pn-${i}`]: e.target.checked }))}
                          className="mt-0.5 rounded text-blue-600"
                        />
                        <span className="text-slate-800 dark:text-slate-200">
                          {isUk ? 'Нотатка:' : 'Note:'} {nt.title}
                        </span>
                      </label>
                    ))}

                    {assistantResult.proposedGoals.map((gl, i) => (
                      <label key={`pg-${i}`} className="flex items-start gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(assistantChecks[`pg-${i}`])}
                          onChange={e => setAssistantChecks(p => ({ ...p, [`pg-${i}`]: e.target.checked }))}
                          className="mt-0.5 rounded text-blue-600"
                        />
                        <span className="text-slate-800 dark:text-slate-200">
                          {isUk ? 'Ціль:' : 'Goal:'} {gl.title}
                        </span>
                      </label>
                    ))}

                    <button
                      type="button"
                      onClick={applyAssistantProposals}
                      className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-2 text-xs font-medium"
                    >
                      {isUk ? 'Зберегти обране' : 'Save selected'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: SMART TEXT / VOICE PARSER */}
        {tab === 'agent' && (
          <div className="space-y-3">
            <div className="relative">
              <textarea
                rows={4}
                value={promptText}
                onChange={e => setPromptText(e.target.value)}
                placeholder={
                  isUk
                    ? 'Напишіть або надиктуйте вільним текстом задачі, події, витрати чи нотатки...'
                    : 'Type or dictate tasks, events, expenses, or notes...'
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 pr-11 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
              <button
                type="button"
                onClick={toggleVoice}
                aria-label="Voice input"
                className={`absolute right-2.5 bottom-2.5 rounded-lg p-2 transition-colors ${
                  listening
                    ? 'bg-red-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            </div>

            <AiErrorCallout
              error={agentError as string | Error | null}
              onRetry={() => void handleParseText()}
            />

            <button
              type="button"
              disabled={agentLoading || !promptText.trim()}
              onClick={() => void handleParseText()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-2.5 text-sm font-medium"
            >
              {agentLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{agentLoading ? (isUk ? 'Розбираємо...' : 'Parsing...') : (isUk ? 'Розібрати через ШІ' : 'Parse with AI')}</span>
            </button>

            {parsed && (
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 max-h-72 overflow-y-auto">
                <p className="text-xs text-slate-600 dark:text-slate-300">{parsed.summary}</p>

                {parsed.transactions.length > 0 && financeAccounts.length > 0 && (
                  <select
                    value={agentAccountId}
                    onChange={e => setAgentAccountId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100"
                  >
                    <option value="">{isUk ? 'Рахунок для транзакцій (опціонально)' : 'Account (optional)'}</option>
                    {financeAccounts.map(a => (
                      <option key={a.id} value={String(a.id)}>
                        {a.name} ({a.currency})
                      </option>
                    ))}
                  </select>
                )}

                <div className="space-y-1.5 text-xs">
                  {parsed.tasks.map((tk, i) => (
                    <label key={`t-${i}`} className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`t-${i}`])}
                        onChange={e => setSelectedKeys(p => ({ ...p, [`t-${i}`]: e.target.checked }))}
                        className="mt-0.5 rounded text-blue-600"
                      />
                      <span className="text-slate-800 dark:text-slate-200">
                        ✅ {tk.title} {tk.date ? `(${tk.date})` : '(Inbox)'}
                      </span>
                    </label>
                  ))}
                  {parsed.events.map((ev, i) => (
                    <label key={`e-${i}`} className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`e-${i}`])}
                        onChange={e => setSelectedKeys(p => ({ ...p, [`e-${i}`]: e.target.checked }))}
                        className="mt-0.5 rounded text-blue-600"
                      />
                      <span className="text-slate-800 dark:text-slate-200">
                        📅 {ev.title} ({ev.date} {ev.time})
                      </span>
                    </label>
                  ))}
                  {parsed.transactions.map((tx, i) => (
                    <label key={`tx-${i}`} className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`tx-${i}`])}
                        onChange={e => setSelectedKeys(p => ({ ...p, [`tx-${i}`]: e.target.checked }))}
                        className="mt-0.5 rounded text-blue-600"
                      />
                      <span className="text-slate-800 dark:text-slate-200">
                        {tx.type === 'income' ? '+' : '−'}
                        {formatMoney(tx.amount, tx.currency || 'UAH', language)} · {tx.title} ({tx.category})
                      </span>
                    </label>
                  ))}
                  {parsed.habits.map((hb, i) => (
                    <label key={`h-${i}`} className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`h-${i}`])}
                        onChange={e => setSelectedKeys(p => ({ ...p, [`h-${i}`]: e.target.checked }))}
                        className="mt-0.5 rounded text-blue-600"
                      />
                      <span className="text-slate-800 dark:text-slate-200">
                        {hb.icon || '🎯'} {hb.name}
                      </span>
                    </label>
                  ))}
                  {parsed.goals.map((gl, i) => (
                    <label key={`g-${i}`} className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`g-${i}`])}
                        onChange={e => setSelectedKeys(p => ({ ...p, [`g-${i}`]: e.target.checked }))}
                        className="mt-0.5 rounded text-blue-600"
                      />
                      <span className="text-slate-800 dark:text-slate-200">🎯 {gl.title}</span>
                    </label>
                  ))}
                  {(parsed.notes || []).map((nt, i) => (
                    <label key={`n-${i}`} className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`n-${i}`])}
                        onChange={e => setSelectedKeys(p => ({ ...p, [`n-${i}`]: e.target.checked }))}
                        className="mt-0.5 rounded text-blue-600"
                      />
                      <span className="text-slate-800 dark:text-slate-200">📝 {nt.title}</span>
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={applyParsedItems}
                  className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{isUk ? 'Підтвердити та зберегти' : 'Confirm & save'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: RECEIPT SCAN */}
        {tab === 'receipt' && (
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={e => {
                const f = e.target.files?.[0];
                if (f) void handleReceiptFile(f);
                e.target.value = '';
              }}
            />

            {!receiptFilePreview ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-10 flex flex-col items-center gap-2 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <Camera className="h-6 w-6" />
                <span className="text-xs font-medium">
                  {isUk ? 'Завантажити або сфотографувати чек' : 'Upload or snap a receipt'}
                </span>
              </button>
            ) : receiptCropping && receiptOriginalUrl ? (
              <ImageCropper
                src={receiptOriginalUrl}
                onApply={cropped => {
                  setReceiptFilePreview(cropped.previewUrl);
                  setReceiptBase64({ base64: cropped.base64, mimeType: cropped.mimeType });
                  setReceiptCropping(false);
                }}
                onCancel={() => setReceiptCropping(false)}
              />
            ) : (
              <div className="space-y-3">
                <img
                  src={receiptFilePreview}
                  alt="Receipt preview"
                  className="max-h-48 w-full object-contain rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setReceiptCropping(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    <Crop className="h-3.5 w-3.5" />
                    <span>{isUk ? 'Обрізати' : 'Crop'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{isUk ? 'Інше фото' : 'Change'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={receiptLoading}
                    onClick={() => void runReceiptScan()}
                    className="flex-1 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-2 text-xs font-medium"
                  >
                    {receiptLoading ? (isUk ? 'Сканую...' : 'Scanning...') : (isUk ? 'Розпізнати чек' : 'Scan receipt')}
                  </button>
                </div>
              </div>
            )}

            <AiErrorCallout
              error={receiptError as string | Error | null}
              onRetry={() => void runReceiptScan()}
            />

            {receiptDraft && (
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={receiptDraft.title}
                    onChange={e => setReceiptDraft(p => (p ? { ...p, title: e.target.value } : p))}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="number"
                    value={receiptDraft.totalAmount}
                    onChange={e =>
                      setReceiptDraft(p => (p ? { ...p, totalAmount: Number(e.target.value) || 0 } : p))
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={receiptDraft.currency}
                    onChange={e =>
                      setReceiptDraft(p => (p ? { ...p, currency: e.target.value as CurrencyCode } : p))
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
                  >
                    {CURRENCIES.map(cur => (
                      <option key={cur} value={cur}>{cur} ({CURRENCY_META[cur].symbol})</option>
                    ))}
                  </select>
                  <select
                    value={receiptAccountId}
                    onChange={e => setReceiptAccountId(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">{isUk ? 'Без рахунку' : 'No account'}</option>
                    {financeAccounts.map(a => (
                      <option key={a.id} value={String(a.id)}>{a.name}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={saveReceiptTransaction}
                  className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-2 text-xs font-medium"
                >
                  {isUk ? 'Зберегти у витрати' : 'Save expense'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: NOTE PHOTO SCAN */}
        {tab === 'note-photo' && (
          <div className="space-y-3">
            <input
              ref={noteFileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={e => {
                const f = e.target.files?.[0];
                if (f) void handleNoteFile(f);
                e.target.value = '';
              }}
            />

            {!noteFilePreview ? (
              <button
                type="button"
                onClick={() => noteFileInputRef.current?.click()}
                className="w-full rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-10 flex flex-col items-center gap-2 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <NotebookPen className="h-6 w-6" />
                <span className="text-xs font-medium">
                  {isUk ? 'Завантажити фото нотатки з блокнота' : 'Upload photo of handwritten note'}
                </span>
              </button>
            ) : noteCropping && noteOriginalUrl ? (
              <ImageCropper
                src={noteOriginalUrl}
                onApply={cropped => {
                  setNoteFilePreview(cropped.previewUrl);
                  setNoteBase64({ base64: cropped.base64, mimeType: cropped.mimeType });
                  setNoteCropping(false);
                }}
                onCancel={() => setNoteCropping(false)}
              />
            ) : (
              <div className="space-y-3">
                <img
                  src={noteFilePreview}
                  alt="Note preview"
                  className="max-h-48 w-full object-contain rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setNoteCropping(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    <Crop className="h-3.5 w-3.5" />
                    <span>{isUk ? 'Обрізати' : 'Crop'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => noteFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{isUk ? 'Інше фото' : 'Change'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={noteLoading}
                    onClick={() => void runNotePhotoScan()}
                    className="flex-1 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-2 text-xs font-medium"
                  >
                    {noteLoading ? (isUk ? 'Оцифровую...' : 'Scanning...') : (isUk ? 'Розпізнати текст' : 'Transcribe')}
                  </button>
                </div>
              </div>
            )}

            <AiErrorCallout
              error={noteError as string | Error | null}
              onRetry={() => void runNotePhotoScan()}
            />

            {noteDraft && (
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs max-h-72 overflow-y-auto">
                <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-800 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={saveAsNote}
                    onChange={e => setSaveAsNote(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span>{isUk ? 'Зберегти у Базу знань' : 'Save to Knowledge Notes'}: {noteDraft.noteTitle}</span>
                </label>

                <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap rounded-lg bg-slate-50 dark:bg-slate-800/50 p-2.5">
                  {noteDraft.transcribedText || noteDraft.summary}
                </p>

                {noteDraft.tasks.map((tk, i) => (
                  <label key={`nt-${i}`} className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(noteSelectedKeys[`nt-${i}`])}
                      onChange={e => setNoteSelectedKeys(p => ({ ...p, [`nt-${i}`]: e.target.checked }))}
                      className="mt-0.5 rounded text-blue-600"
                    />
                    <span>✅ {tk.title}</span>
                  </label>
                ))}

                <button
                  type="button"
                  onClick={saveNotePhotoItems}
                  className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-2 text-xs font-medium"
                >
                  {isUk ? 'Зберегти вибране' : 'Save selected'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
