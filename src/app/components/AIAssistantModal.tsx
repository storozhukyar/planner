import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Loader2,
  Mic,
  MicOff,
  Receipt,
  Sparkles,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from './Modal';
import { newId, useAppContext } from '../context/AppContext';
import {
  parseNaturalLanguageInput,
  scanReceiptImage,
  type NaturalLanguageParseResult,
  type ReceiptScanResult,
} from '../ai/nexosAi';
import { toDateStr } from '../utils/date';

export type AIAssistantTab = 'agent' | 'receipt';

interface AIAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: AIAssistantTab;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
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
        reject(new Error('Не вдалося обробити зображення'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const mimeType = 'image/jpeg';
      const dataUrl = canvas.toDataURL(mimeType, 0.85);
      const base64 = dataUrl.split(',')[1] || '';
      resolve({ base64, mimeType, previewUrl });
    };
    img.onerror = () => reject(new Error('Не вдалося прочитати файл зображення'));
    img.src = previewUrl;
  });
}

export function AIAssistantModal({ isOpen, onClose, initialTab = 'agent' }: AIAssistantModalProps) {
  const {
    budgetCategories,
    addTask,
    addCalendarEvent,
    addTransaction,
    addHabit,
    addStrategicGoal,
  } = useAppContext();

  const [tab, setTab] = useState<AIAssistantTab>(initialTab);
  useEffect(() => {
    if (isOpen) setTab(initialTab);
  }, [isOpen, initialTab]);
  const [promptText, setPromptText] = useState('');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState('');
  const [parsed, setParsed] = useState<NaturalLanguageParseResult | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Record<string, boolean>>({});

  const [receiptFilePreview, setReceiptFilePreview] = useState('');
  const [receiptBase64, setReceiptBase64] = useState<{ base64: string; mimeType: string } | null>(null);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const [receiptDraft, setReceiptDraft] = useState<ReceiptScanResult | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const toggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setAgentError('Голосове введення не підтримується у цьому браузері.');
      return;
    }
    setAgentError('');
    const rec = new Ctor();
    rec.lang = 'uk-UA';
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
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleParseText = async () => {
    if (!promptText.trim()) return;
    setAgentLoading(true);
    setAgentError('');
    setParsed(null);
    try {
      const res = await parseNaturalLanguageInput(promptText.trim(), budgetCategories, toDateStr());
      const initSel: Record<string, boolean> = {};
      res.tasks.forEach((_, i) => { initSel[`task-${i}`] = true; });
      res.events.forEach((_, i) => { initSel[`event-${i}`] = true; });
      res.transactions.forEach((_, i) => { initSel[`tx-${i}`] = true; });
      res.habits.forEach((_, i) => { initSel[`habit-${i}`] = true; });
      res.goals.forEach((_, i) => { initSel[`goal-${i}`] = true; });
      setSelectedKeys(initSel);
      setParsed(res);
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : 'Помилка аналізу тексту');
    } finally {
      setAgentLoading(false);
    }
  };

  const handleSaveParsed = () => {
    if (!parsed) return;
    let count = 0;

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
      addTransaction({
        title: tx.title,
        amount: tx.amount,
        type: tx.type,
        category: tx.category || (tx.type === 'income' ? 'Інший дохід' : 'Без категорії'),
        date: tx.date || toDateStr(),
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

    toast.success(`Додано елементів у систему: ${count}`);
    setPromptText('');
    setParsed(null);
    onClose();
  };

  const handleReceiptSelected = async (file: File | undefined) => {
    if (!file) return;
    setReceiptError('');
    setReceiptDraft(null);
    try {
      const processed = await fileToBase64Resized(file);
      setReceiptFilePreview(processed.previewUrl);
      setReceiptBase64({ base64: processed.base64, mimeType: processed.mimeType });
    } catch (err) {
      setReceiptError(err instanceof Error ? err.message : 'Не вдалося завантажити фото');
    }
  };

  const handleScanReceipt = async () => {
    if (!receiptBase64) return;
    setReceiptLoading(true);
    setReceiptError('');
    try {
      const res = await scanReceiptImage(receiptBase64.base64, receiptBase64.mimeType, budgetCategories, toDateStr());
      setReceiptDraft(res);
    } catch (err) {
      setReceiptError(err instanceof Error ? err.message : 'Не вдалося розпізнати чек');
    } finally {
      setReceiptLoading(false);
    }
  };

  const handleSaveReceipt = () => {
    if (!receiptDraft || receiptDraft.totalAmount <= 0) return;
    addTransaction({
      title: receiptDraft.title.trim() || receiptDraft.merchant || 'Покупка по чеку',
      amount: Number(receiptDraft.totalAmount),
      type: 'expense',
      category: receiptDraft.category || 'Без категорії',
      date: receiptDraft.date || toDateStr(),
    });
    toast.success(`Витрату ₴${receiptDraft.totalAmount.toLocaleString('uk')} додано`);
    setReceiptDraft(null);
    setReceiptBase64(null);
    setReceiptFilePreview('');
    onClose();
  };

  const expenseCategories = budgetCategories.filter(c => (c.type || 'expense') === 'expense');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="ШІ-помічник NEXOS">
      <div className="space-y-4">
        {/* Перемикач режимів */}
        <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-800">
          <button
            type="button"
            onClick={() => setTab('agent')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all ${
              tab === 'agent'
                ? 'bg-white text-blue-600 shadow-sm dark:bg-gray-700 dark:text-blue-400'
                : 'text-gray-500'
            }`}
          >
            <Sparkles size={14} /> Текст / Голос
          </button>
          <button
            type="button"
            onClick={() => setTab('receipt')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all ${
              tab === 'receipt'
                ? 'bg-white text-emerald-600 shadow-sm dark:bg-gray-700 dark:text-emerald-400'
                : 'text-gray-500'
            }`}
          >
            <Receipt size={14} /> Фото чеку
          </button>
        </div>

        {tab === 'agent' ? (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              Напишіть або надиктуйте вільним текстом ваші задачі, події, доходи/витрати, звички чи стратегічні місії — ШІ розкладе все по розділах для підтвердження.
            </p>

            <div className="relative">
              <textarea
                value={promptText}
                onChange={e => setPromptText(e.target.value)}
                placeholder="Напр.: Витратив 380 грн на продукти в Сільпо, завтра о 10:00 зустріч по проєкту, додай звичку читати 20 хв і ціль підготувати портфоліо до травня..."
                className="min-h-28 w-full resize-none rounded-2xl border border-gray-200 bg-gray-50 p-3.5 pr-12 text-sm outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              />
              {getSpeechRecognitionCtor() && (
                <button
                  type="button"
                  onClick={toggleVoice}
                  title={listening ? 'Зупинити диктування' : 'Надиктувати голосом'}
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
              {agentLoading ? 'ШІ аналізує...' : 'Розібрати через ШІ'}
            </button>

            {parsed && (
              <div className="space-y-3 rounded-2xl border border-blue-100 bg-blue-50/50 p-3.5 dark:border-blue-900/30 dark:bg-blue-900/10">
                <p className="text-xs font-semibold text-blue-800 dark:text-blue-200">{parsed.summary}</p>

                <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                  {parsed.tasks.map((t, i) => (
                    <label
                      key={`task-${i}`}
                      className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white p-2.5 text-xs dark:bg-gray-800"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`task-${i}`])}
                        onChange={e => setSelectedKeys(s => ({ ...s, [`task-${i}`]: e.target.checked }))}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-blue-600">[Задача]</span>{' '}
                        <span className="font-semibold text-gray-900 dark:text-white">{t.title}</span>
                        <p className="text-[11px] text-gray-400">
                          {t.date} {t.time ? `· ${t.time}` : ''} · Пріоритет: {t.priority}
                        </p>
                      </div>
                    </label>
                  ))}

                  {parsed.events.map((ev, i) => (
                    <label
                      key={`event-${i}`}
                      className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white p-2.5 text-xs dark:bg-gray-800"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`event-${i}`])}
                        onChange={e => setSelectedKeys(s => ({ ...s, [`event-${i}`]: e.target.checked }))}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-purple-600">[Подія]</span>{' '}
                        <span className="font-semibold text-gray-900 dark:text-white">{ev.title}</span>
                        <p className="text-[11px] text-gray-400">
                          {ev.date} · {ev.time}{ev.endTime ? `–${ev.endTime}` : ''}
                        </p>
                      </div>
                    </label>
                  ))}

                  {parsed.transactions.map((tx, i) => (
                    <label
                      key={`tx-${i}`}
                      className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white p-2.5 text-xs dark:bg-gray-800"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`tx-${i}`])}
                        onChange={e => setSelectedKeys(s => ({ ...s, [`tx-${i}`]: e.target.checked }))}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <span className={`font-bold ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                          [{tx.type === 'income' ? 'Дохід' : 'Витрата'}]
                        </span>{' '}
                        <span className="font-semibold text-gray-900 dark:text-white">
                          {tx.title} — ₴{tx.amount.toLocaleString('uk')}
                        </span>
                        <p className="text-[11px] text-gray-400">
                          Категорія: {tx.category} · {tx.date}
                        </p>
                      </div>
                    </label>
                  ))}

                  {parsed.habits.map((h, i) => (
                    <label
                      key={`habit-${i}`}
                      className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white p-2.5 text-xs dark:bg-gray-800"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`habit-${i}`])}
                        onChange={e => setSelectedKeys(s => ({ ...s, [`habit-${i}`]: e.target.checked }))}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-amber-600">[Звичка]</span>{' '}
                        <span className="font-semibold text-gray-900 dark:text-white">
                          {h.icon} {h.name}
                        </span>
                      </div>
                    </label>
                  ))}

                  {parsed.goals.map((g, i) => (
                    <label
                      key={`goal-${i}`}
                      className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white p-2.5 text-xs dark:bg-gray-800"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(selectedKeys[`goal-${i}`])}
                        onChange={e => setSelectedKeys(s => ({ ...s, [`goal-${i}`]: e.target.checked }))}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-indigo-600">[Ціль/Місія]</span>{' '}
                        <span className="font-semibold text-gray-900 dark:text-white">{g.title}</span>
                        <p className="text-[11px] text-gray-400">
                          Кроків: {g.steps?.length || 0} {g.deadline ? `· Термін: ${g.deadline}` : ''}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleSaveParsed}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Check size={15} /> Підтвердити і додати в систему
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              Завантажте або сфотографуйте чек — ШІ автоматично зчитає магазин, суму, дату, позиції та підбере категорію витрат.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={e => handleReceiptSelected(e.target.files?.[0])}
            />

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-dashed border-gray-300 bg-gray-50 py-4 text-xs font-bold text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
              >
                <Camera size={16} className="text-emerald-600" />
                {receiptFilePreview ? 'Обрати інше фото' : 'Завантажити / Зняти чек'}
              </button>
            </div>

            {receiptFilePreview && (
              <div className="overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800">
                <img src={receiptFilePreview} alt="Чек" className="max-h-48 w-full object-contain" />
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
                {receiptLoading ? 'Розпізнаємо чек...' : 'Розпізнати чек'}
              </button>
            )}

            {receiptDraft && (
              <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-900/30 dark:bg-emerald-900/10">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    Перевірте дані перед збереженням
                  </span>
                  {receiptDraft.merchant && (
                    <span className="text-[11px] font-semibold text-gray-500">{receiptDraft.merchant}</span>
                  )}
                </div>

                <input
                  value={receiptDraft.title}
                  onChange={e => setReceiptDraft(d => (d ? { ...d, title: e.target.value } : d))}
                  placeholder="Назва витрати"
                  className="w-full rounded-xl bg-white p-2.5 text-xs font-medium outline-none dark:bg-gray-800 dark:text-white"
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={receiptDraft.totalAmount}
                    onChange={e =>
                      setReceiptDraft(d => (d ? { ...d, totalAmount: Number(e.target.value) || 0 } : d))
                    }
                    className="rounded-xl bg-white p-2.5 text-xs font-bold outline-none dark:bg-gray-800 dark:text-white"
                  />
                  <input
                    type="date"
                    value={receiptDraft.date}
                    onChange={e => setReceiptDraft(d => (d ? { ...d, date: e.target.value } : d))}
                    className="rounded-xl bg-white p-2.5 text-xs outline-none dark:bg-gray-800 dark:text-white"
                  />
                </div>

                <select
                  value={receiptDraft.category}
                  onChange={e => setReceiptDraft(d => (d ? { ...d, category: e.target.value } : d))}
                  className="w-full rounded-xl bg-white p-2.5 text-xs outline-none dark:bg-gray-800 dark:text-white"
                >
                  <option value="">Без категорії</option>
                  {expenseCategories.map(c => (
                    <option key={c.id} value={c.name}>
                      {c.emoji} {c.name}
                    </option>
                  ))}
                </select>

                {receiptDraft.items.length > 0 && (
                  <div className="max-h-28 space-y-1 overflow-y-auto rounded-xl bg-white/80 p-2 text-[11px] dark:bg-gray-800/80">
                    {receiptDraft.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between text-gray-600 dark:text-gray-300">
                        <span className="truncate pr-2">{it.name}</span>
                        <span className="shrink-0 font-semibold">₴{it.price}</span>
                      </div>
                    ))}
                  </div>
                )}

                {receiptDraft.note && (
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">{receiptDraft.note}</p>
                )}

                <button
                  type="button"
                  onClick={handleSaveReceipt}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Check size={15} /> Додати витрату в список
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
