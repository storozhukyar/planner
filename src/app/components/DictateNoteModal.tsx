import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  Eye,
  Link2,
  Loader2,
  Mic,
  MicOff,
  Pencil,
  RotateCcw,
  Sparkles,
  Star,
  Tag,
} from 'lucide-react';
import { toast } from 'sonner';
import { AiErrorCallout } from './AiErrorCallout';
import { Modal } from './Modal';
import { NoteLinksSection } from './NoteLinksSection';
import { RichNotePreview } from './RichNotePreview';
import { useAppContext } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import {
  structureDictatedNote,
  type NoteStructureResult,
  type NoteStructureVariant,
} from '../ai/nexosAi';
import { toDateStr } from '../utils/date';
import { matchesGoalScope } from '../utils/fop';
import {
  NOTE_CATEGORIES,
  emptyNoteLinks,
  type NoteCategory,
  type NoteChecklistItem,
  type NoteLinks,
} from '../utils/notes';
import { useVoiceDictation } from '../utils/speechDictation';

const CATEGORY_LABELS_UK: Record<NoteCategory, string> = {
  quick: 'Швидка думка',
  work: 'Робота',
  idea: 'Ідея',
  research: 'Дослідження',
  meeting: 'Зустріч',
  decision: 'Рішення',
  reference: 'Довідник',
};

const CATEGORY_LABELS_EN: Record<NoteCategory, string> = {
  quick: 'Quick note',
  work: 'Work',
  idea: 'Idea',
  research: 'Research',
  meeting: 'Meeting',
  decision: 'Decision',
  reference: 'Reference',
};

export interface StructuredNoteApplyPayload {
  title: string;
  category: NoteCategory;
  content: string;
  tags: string[];
  checklist: NoteChecklistItem[];
  links: NoteLinks;
  isFavorite?: boolean;
  createChecklistTasks?: boolean;
}

interface DictateNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: 'create' | 'apply';
  initialText?: string;
  autoStartMic?: boolean;
  onConfirm: (payload: StructuredNoteApplyPayload) => void;
}

export function DictateNoteModal({
  isOpen,
  onClose,
  mode = 'create',
  initialText = '',
  autoStartMic = false,
  onConfirm,
}: DictateNoteModalProps) {
  const { language } = useLanguage();
  const isUk = language === 'uk';
  const {
    notes,
    strategicGoals,
    tasks,
    calendarEvents,
    aiPrivacy,
  } = useAppContext();

  const [rawText, setRawText] = useState(initialText);
  const [autoAnalyzeOnStop, setAutoAnalyzeOnStop] = useState(true);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<unknown>(null);
  const [result, setResult] = useState<NoteStructureResult | null>(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [disabledTags, setDisabledTags] = useState<Record<string, boolean>>({});
  const [disabledChecklist, setDisabledChecklist] = useState<Record<string, boolean>>({});
  const [disabledLinks, setDisabledLinks] = useState<Record<string, boolean>>({});
  const [manualLinks, setManualLinks] = useState<NoteLinks>(() => emptyNoteLinks());
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] = useState<NoteCategory>('quick');
  const [draftContent, setDraftContent] = useState('');
  const [editingVariantBody, setEditingVariantBody] = useState(false);
  const [setupIsFavorite, setSetupIsFavorite] = useState(false);
  const [setupCreateTasks, setSetupCreateTasks] = useState(false);

  const rawTextRef = useRef(rawText);
  useEffect(() => {
    rawTextRef.current = rawText;
  }, [rawText]);

  const allExistingTags = useMemo(() => {
    const set = new Set<string>();
    notes.forEach(n => n.tags.forEach(tag => set.add(tag)));
    return Array.from(set);
  }, [notes]);

  const categoryLabels = isUk ? CATEGORY_LABELS_UK : CATEGORY_LABELS_EN;

  const runStructuring = useCallback(
    async (textOverride?: string) => {
      const source = (textOverride ?? rawTextRef.current).trim();
      if (!source) {
        toast.error(
          isUk
            ? 'Надиктуйте або введіть текст нотатки'
            : 'Dictate or enter some text first'
        );
        return;
      }
      setLoadingAi(true);
      setAiError(null);
      try {
        const personalGoals = strategicGoals.filter(g => matchesGoalScope(g, 'personal'));
        const res = await structureDictatedNote({
          rawText: source,
          todayStr: toDateStr(),
          existingTags: allExistingTags,
          existingGoals: personalGoals,
          existingTasks: tasks,
          existingEvents: calendarEvents,
          aiPrivacy,
        });
        setResult(res);
        setSelectedVariantIdx(0);
        setDisabledTags({});
        setDisabledChecklist({});
        setDisabledLinks({});
        setEditingVariantBody(false);
      } catch (err) {
        setAiError(err);
      } finally {
        setLoadingAi(false);
      }
    },
    [allExistingTags, strategicGoals, tasks, calendarEvents, aiPrivacy, isUk]
  );

  const handleFinalChunk = useCallback((chunk: string) => {
    setRawText(prev => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk));
  }, []);

  const handleSpeechStop = useCallback(
    (hadNewText: boolean) => {
      if (hadNewText && autoAnalyzeOnStop && rawTextRef.current.trim().length >= 8) {
        void runStructuring(rawTextRef.current);
      }
    },
    [autoAnalyzeOnStop, runStructuring]
  );

  const handleSpeechError = useCallback(
    (code: string) => {
      if (code === 'unsupported') {
        toast.error(
          isUk
            ? 'Голосове диктування не підтримується у цьому браузері'
            : 'Speech dictation is not supported in this browser'
        );
      } else if (code === 'not-allowed' || code === 'service-not-allowed') {
        toast.error(
          isUk
            ? 'Доступ до мікрофона заборонено у налаштуваннях браузера'
            : 'Microphone access was denied'
        );
      } else {
        toast.error(
          isUk
            ? 'Не вдалося розпізнати голос. Спробуйте ще раз або введіть текст.'
            : 'Voice recognition error. Please try again or type manually.'
        );
      }
    },
    [isUk]
  );

  const dictation = useVoiceDictation({
    language,
    onFinalChunk: handleFinalChunk,
    onStop: handleSpeechStop,
    onError: handleSpeechError,
  });

  useEffect(() => {
    if (!isOpen) {
      dictation.stop();
      return;
    }
    setRawText(initialText);
    setAiError(null);
    setResult(null);
    setSelectedVariantIdx(0);
    setDisabledTags({});
    setDisabledChecklist({});
    setDisabledLinks({});
    setManualLinks(emptyNoteLinks());
    setDraftTitle('');
    setDraftCategory('quick');
    setDraftContent('');
    setEditingVariantBody(false);
    setSetupIsFavorite(false);
    setSetupCreateTasks(false);

    if (autoStartMic && dictation.isSupported) {
      const id = setTimeout(() => {
        dictation.start();
      }, 150);
      return () => clearTimeout(id);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialText, autoStartMic]);

  const activeVariant: NoteStructureVariant | null =
    result && result.variants.length > 0
      ? result.variants[selectedVariantIdx] || result.variants[0]
      : null;

  useEffect(() => {
    if (!activeVariant) {
      setDraftTitle('');
      setDraftCategory('quick');
      setDraftContent('');
      return;
    }
    setDraftTitle(activeVariant.title || '');
    setDraftCategory(activeVariant.category || 'quick');
    setDraftContent(activeVariant.content || rawTextRef.current.trim());
    setEditingVariantBody(false);
  }, [activeVariant]);

  const handleApplyVariant = (variant: NoteStructureVariant) => {
    const activeTags = (variant.tags || [])
      .map(t => t.trim().replace(/^#/, ''))
      .filter(Boolean)
      .filter(t => !disabledTags[`${variant.id}:${t}`]);

    const checklist: NoteChecklistItem[] = (variant.checklist || [])
      .map(text => text.trim())
      .filter(Boolean)
      .filter((_, idx) => !disabledChecklist[`${variant.id}:${idx}`])
      .map((text, idx) => ({
        id: `${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        text,
        done: false,
      }));

    const validGoalIds = new Set(strategicGoals.map(g => g.id));
    const validTaskIds = new Set(tasks.map(t => t.id));
    const validEventIds = new Set(calendarEvents.map(e => e.id));

    const links: NoteLinks = {
      goalIds: Array.from(
        new Set([
          ...(variant.suggestedGoalIds || []).filter(
            id => validGoalIds.has(id) && !disabledLinks[`${variant.id}:goal:${id}`]
          ),
          ...manualLinks.goalIds.filter(id => validGoalIds.has(id)),
        ])
      ),
      stepIds: Array.from(new Set(manualLinks.stepIds)),
      taskIds: Array.from(
        new Set([
          ...(variant.suggestedTaskIds || []).filter(
            id => validTaskIds.has(id) && !disabledLinks[`${variant.id}:task:${id}`]
          ),
          ...manualLinks.taskIds.filter(id => validTaskIds.has(id)),
        ])
      ),
      eventIds: Array.from(
        new Set([
          ...(variant.suggestedEventIds || []).filter(
            id => validEventIds.has(id) && !disabledLinks[`${variant.id}:event:${id}`]
          ),
          ...manualLinks.eventIds.filter(id => validEventIds.has(id)),
        ])
      ),
    };

    onConfirm({
      title: draftTitle.trim() || variant.title.trim() || (isUk ? 'Нова нотатка' : 'Untitled note'),
      category: draftCategory || variant.category || 'quick',
      content: draftContent.trim() || variant.content || rawText.trim(),
      tags: activeTags,
      checklist,
      links,
      isFavorite: setupIsFavorite,
      createChecklistTasks: setupCreateTasks && checklist.length > 0,
    });
    dictation.stop();
    onClose();
  };

  const handleSaveRawDirectly = () => {
    const text = rawText.trim();
    if (!text) return;
    const firstLine = text.split('\n')[0].slice(0, 64).trim();
    onConfirm({
      title: firstLine || (isUk ? 'Голосова нотатка' : 'Voice note'),
      category: 'quick',
      content: text,
      tags: [],
      checklist: [],
      links: manualLinks,
      isFavorite: setupIsFavorite,
      createChecklistTasks: false,
    });
    dictation.stop();
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        dictation.stop();
        onClose();
      }}
      title={
        mode === 'create'
          ? isUk
            ? 'Голосова нотатка та ШІ-документування'
            : 'Voice Dictation & AI Note Setup'
          : isUk
            ? 'ШІ-варіанти документування нотатки'
            : 'AI Documentation & Setup Options'
      }
      size="xl"
    >
      <div className="space-y-4">
        {/* Dictation Controls */}
        <div className="rounded-xl border border-border bg-muted/50 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={dictation.toggle}
                disabled={!dictation.isSupported}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all disabled:opacity-40 ${
                  dictation.isRecording
                    ? 'bg-destructive hover:opacity-90 text-destructive-foreground shadow-sm'
                    : 'bg-primary hover:bg-primary-hover text-primary-foreground'
                }`}
              >
                {dictation.isRecording ? (
                  <>
                    <MicOff className="h-4 w-4" />
                    <span>{isUk ? 'Зупинити запис' : 'Stop dictation'}</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" />
                    <span>
                      {rawText.trim()
                        ? isUk
                          ? 'Додиктувати ще'
                          : 'Dictate more'
                        : isUk
                          ? 'Диктувати голосом'
                          : 'Start dictation'}
                    </span>
                  </>
                )}
              </button>

              {dictation.isRecording && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive">
                  <span className="h-2 w-2 rounded-full bg-destructive" />
                  <span>{isUk ? 'Слухаю...' : 'Listening...'}</span>
                </span>
              )}
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={autoAnalyzeOnStop}
                onChange={e => setAutoAnalyzeOnStop(e.target.checked)}
                className="rounded text-primary-ink"
              />
              <span>
                {isUk
                  ? 'Авто-варіанти після зупинки'
                  : 'Auto-propose variants on stop'}
              </span>
            </label>
          </div>

          {!dictation.isSupported && (
            <p className="text-xs text-muted-foreground">
              {isUk
                ? 'У цьому браузері Web Speech API недоступний — можете ввести чи вставити текст нижче, а ШІ запропонує оформлення.'
                : 'Browser speech recognition is unavailable here — type or paste text below for AI structuring.'}
            </p>
          )}

          <textarea
            rows={4}
            value={rawText}
            onChange={e => setRawText(e.target.value)}
            placeholder={
              isUk
                ? 'Натисніть «Диктувати голосом» і розкажіть думку, підсумки зустрічі чи план дій. ШІ очистить текст і запропонує кілька варіантів оформлення та зв’язків...'
                : 'Click "Start dictation" and speak naturally. AI will clean the transcript and propose documentation variants and setup...'
            }
            className="w-full rounded-xl border border-border bg-card p-3 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 resize-y"
          />

          {dictation.interimText && (
            <div className="rounded-lg border border-primary/25 bg-accent/70 px-3 py-1.5 text-xs text-accent-foreground italic">
              {dictation.interimText}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {rawText.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setRawText('');
                    setResult(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{isUk ? 'Очистити' : 'Clear'}</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {mode === 'create' && rawText.trim() && (
                <button
                  type="button"
                  onClick={handleSaveRawDirectly}
                  className="rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-medium text-foreground hover:bg-muted/60"
                >
                  {isUk ? 'Зберегти як є' : 'Save raw note'}
                </button>
              )}
              <button
                type="button"
                disabled={loadingAi || !rawText.trim()}
                onClick={() => void runStructuring()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2 text-xs font-semibold disabled:opacity-40 transition-colors"
              >
                {loadingAi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>
                  {loadingAi
                    ? isUk
                      ? 'Формуємо варіанти...'
                      : 'Structuring...'
                    : isUk
                      ? 'Запропонувати варіанти документування (ШІ)'
                      : 'Propose documentation variants (AI)'}
                </span>
              </button>
            </div>
          </div>
        </div>

        <AiErrorCallout
          error={aiError as string | Error | null}
          onRetry={() => void runStructuring()}
        />

        {/* AI Proposals */}
        {result && (
          <div className="space-y-4">
            {result.setupRecommendation && (
              <div className="rounded-xl border border-primary/25 bg-accent/70 p-3.5 space-y-1">
                <p className="text-xs font-semibold text-accent-foreground flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-primary-ink" />
                  <span>
                    {isUk
                      ? 'Рекомендоване налаштування нотатки'
                      : 'Recommended note configuration'}
                  </span>
                </p>
                <p className="text-xs leading-relaxed text-foreground">
                  {result.setupRecommendation}
                </p>
              </div>
            )}

            {/* Variant Selector Tabs */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {isUk
                  ? `Варіанти документування (${result.variants.length})`
                  : `Documentation options (${result.variants.length})`}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {result.variants.map((v, idx) => {
                  const active = idx === selectedVariantIdx;
                  return (
                    <button
                      key={v.id || idx}
                      type="button"
                      onClick={() => setSelectedVariantIdx(idx)}
                      className={`text-left rounded-xl border p-3 transition-all ${
                        active
                          ? 'border-primary bg-accent ring-1 ring-primary/30'
                          : 'border-border bg-card hover:bg-muted/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground truncate">
                          {v.styleName}
                        </span>
                        <span className="text-[11px] font-medium text-primary-ink shrink-0">
                          {categoryLabels[v.category] || v.category}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground line-clamp-2">
                        {v.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Variant Preview, Inline Edit & Setup Toggles */}
            {activeVariant && (
              <div className="rounded-xl border border-border bg-card p-4 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end border-b border-border pb-3">
                  <div className="sm:col-span-8">
                    <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                      {isUk ? 'Заголовок нотатки' : 'Note title'}
                    </label>
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={e => setDraftTitle(e.target.value)}
                      className="w-full rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-sm font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                      {isUk ? 'Категорія' : 'Category'}
                    </label>
                    <select
                      value={draftCategory}
                      onChange={e => setDraftCategory(e.target.value as NoteCategory)}
                      className="w-full rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      {NOTE_CATEGORIES.map(cat => (
                        <option key={cat} value={cat}>
                          {categoryLabels[cat]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {isUk ? 'Оформлений зміст' : 'Formatted content'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingVariantBody(v => !v)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                    >
                      {editingVariantBody ? (
                        <>
                          <Eye className="h-3 w-3" />
                          <span>{isUk ? 'Перегляд' : 'Preview'}</span>
                        </>
                      ) : (
                        <>
                          <Pencil className="h-3 w-3" />
                          <span>{isUk ? 'Редагувати текст' : 'Edit text'}</span>
                        </>
                      )}
                    </button>
                  </div>

                  {editingVariantBody ? (
                    <textarea
                      rows={7}
                      value={draftContent}
                      onChange={e => setDraftContent(e.target.value)}
                      className="w-full rounded-xl border border-border bg-muted/40 p-3 text-sm leading-relaxed text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 resize-y"
                    />
                  ) : (
                    <div className="rounded-xl bg-muted/40 border border-border p-3.5 max-h-60 overflow-y-auto">
                      <RichNotePreview content={draftContent} />
                    </div>
                  )}
                </div>

                {/* Tags */}
                {activeVariant.tags && activeVariant.tags.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                      <Tag className="h-3 w-3" />
                      <span>{isUk ? 'Запропоновані теги (натисніть, щоб увімк./вимк.)' : 'Suggested tags (click to toggle)'}</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {activeVariant.tags.map(tag => {
                        const clean = tag.trim().replace(/^#/, '');
                        const off = Boolean(disabledTags[`${activeVariant.id}:${clean}`]);
                        return (
                          <button
                            key={clean}
                            type="button"
                            onClick={() =>
                              setDisabledTags(prev => ({
                                ...prev,
                                [`${activeVariant.id}:${clean}`]: !off,
                              }))
                            }
                            className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors ${
                              off
                                ? 'border-border text-muted-foreground line-through opacity-60'
                                : 'border-primary/30 bg-accent text-accent-foreground'
                            }`}
                          >
                            #{clean}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Checklist */}
                {activeVariant.checklist && activeVariant.checklist.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                      <CheckSquare className="h-3 w-3" />
                      <span>{isUk ? 'Запропонований чекліст (натисніть, щоб увімк./вимк.)' : 'Suggested checklist (click to toggle)'}</span>
                    </p>
                    <div className="space-y-1">
                      {activeVariant.checklist.map((item, i) => {
                        const off = Boolean(disabledChecklist[`${activeVariant.id}:${i}`]);
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() =>
                              setDisabledChecklist(prev => ({
                                ...prev,
                                [`${activeVariant.id}:${i}`]: !off,
                              }))
                            }
                            className={`w-full text-left flex items-start gap-2 rounded-lg px-2 py-1 text-xs transition-colors ${
                              off
                                ? 'text-muted-foreground line-through opacity-60 hover:bg-muted/40'
                                : 'text-foreground hover:bg-muted/50'
                            }`}
                          >
                            <span
                              className={`mt-1 h-1.5 w-1.5 rounded-full shrink-0 ${
                                off ? 'bg-muted-foreground' : 'bg-primary'
                              }`}
                            />
                            <span>{item}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Suggested Links */}
                {(activeVariant.suggestedGoalIds.length > 0 ||
                  activeVariant.suggestedTaskIds.length > 0 ||
                  activeVariant.suggestedEventIds.length > 0) && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                      <Link2 className="h-3 w-3" />
                      <span>{isUk ? 'Рекомендовані ШІ зв’язки в системі' : 'AI suggested links'}</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {activeVariant.suggestedGoalIds.map(gId => {
                        const g = strategicGoals.find(x => x.id === gId);
                        if (!g) return null;
                        const off = Boolean(disabledLinks[`${activeVariant.id}:goal:${gId}`]);
                        return (
                          <button
                            key={`g-${gId}`}
                            type="button"
                            onClick={() =>
                              setDisabledLinks(prev => ({
                                ...prev,
                                [`${activeVariant.id}:goal:${gId}`]: !off,
                              }))
                            }
                            className={`rounded-lg px-2.5 py-1 text-xs font-medium border ${
                              off
                                ? 'border-border text-muted-foreground line-through opacity-60'
                                : 'border-primary/30 bg-accent text-accent-foreground'
                            }`}
                          >
                            🎯 {g.title}
                          </button>
                        );
                      })}
                      {activeVariant.suggestedTaskIds.map(tId => {
                        const tk = tasks.find(x => x.id === tId);
                        if (!tk) return null;
                        const off = Boolean(disabledLinks[`${activeVariant.id}:task:${tId}`]);
                        return (
                          <button
                            key={`t-${tId}`}
                            type="button"
                            onClick={() =>
                              setDisabledLinks(prev => ({
                                ...prev,
                                [`${activeVariant.id}:task:${tId}`]: !off,
                              }))
                            }
                            className={`rounded-lg px-2.5 py-1 text-xs font-medium border ${
                              off
                                ? 'border-border text-muted-foreground line-through opacity-60'
                                : 'border-primary/30 bg-accent text-accent-foreground'
                            }`}
                          >
                            ✓ {tk.title}
                          </button>
                        );
                      })}
                      {activeVariant.suggestedEventIds.map(eId => {
                        const ev = calendarEvents.find(x => x.id === eId);
                        if (!ev) return null;
                        const off = Boolean(disabledLinks[`${activeVariant.id}:event:${eId}`]);
                        return (
                          <button
                            key={`e-${eId}`}
                            type="button"
                            onClick={() =>
                              setDisabledLinks(prev => ({
                                ...prev,
                                [`${activeVariant.id}:event:${eId}`]: !off,
                              }))
                            }
                            className={`rounded-lg px-2.5 py-1 text-xs font-medium border ${
                              off
                                ? 'border-border text-muted-foreground line-through opacity-60'
                                : 'border-primary/30 bg-accent text-accent-foreground'
                            }`}
                          >
                            📅 {ev.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-border">
                  <NoteLinksSection
                    links={manualLinks}
                    onChange={setManualLinks}
                    compact
                    allowQuickCreate={false}
                    title={isUk ? 'Додатково прив’язати до плану або цілі' : 'Manually link to plans & goals'}
                    emptyText={
                      isUk
                        ? 'Можете вручну додати зв’язок із будь-якою ціллю, планом у календарі чи задачею.'
                        : 'Optionally attach this note to any goal, plan, or task.'
                    }
                  />
                </div>

                {/* Note setup options */}
                <div className="rounded-xl border border-border bg-muted/35 p-3 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {isUk ? 'Додаткові налаштування нотатки' : 'Note setup options'}
                  </p>
                  <div className="flex flex-wrap gap-x-5 gap-y-2">
                    <label className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={setupIsFavorite}
                        onChange={e => setSetupIsFavorite(e.target.checked)}
                        className="rounded text-primary-ink"
                      />
                      <Star className="h-3.5 w-3.5 text-amber-500" />
                      <span>{isUk ? 'Позначити як обрану' : 'Mark as favorite'}</span>
                    </label>
                    {activeVariant.checklist && activeVariant.checklist.length > 0 && (
                      <label className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer">
                        <input
                          type="checkbox"
                          checked={setupCreateTasks}
                          onChange={e => setSetupCreateTasks(e.target.checked)}
                          className="rounded text-primary-ink"
                        />
                        <span>
                          {isUk
                            ? 'Створити задачі у «Вхідних» із пунктів чекліста'
                            : 'Also add checklist items as Inbox tasks'}
                        </span>
                      </label>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-border">
                  <button
                    type="button"
                    onClick={() => handleApplyVariant(activeVariant)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2 text-xs font-semibold"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>
                      {mode === 'create'
                        ? isUk
                          ? 'Створити нотатку з цим варіантом'
                          : 'Create note with this option'
                        : isUk
                          ? 'Застосувати до нотатки'
                          : 'Apply to note'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
