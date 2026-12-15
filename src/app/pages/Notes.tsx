import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { format } from 'date-fns';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  CheckSquare,
  ExternalLink,
  FileText,
  Mic,
  MicOff,
  Plus,
  Search,
  Sparkles,
  Square,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { DictateNoteModal, type StructuredNoteApplyPayload } from '../components/DictateNoteModal';
import { EvolutionHint } from '../components/EvolutionHint';
import { Modal } from '../components/Modal';
import { PageHero } from '../components/PageHero';
import {
  NoteFormattingToolbar,
  type NoteEditorViewMode,
} from '../components/NoteFormattingToolbar';
import { NoteLinksSection } from '../components/NoteLinksSection';
import { RichNotePreview } from '../components/RichNotePreview';
import { useAppContext, type DayNote } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import {
  applyInlineFormat,
  continueListOnEnter,
  stripMarkdownPreview,
  toggleChecklistLineAt,
} from '../utils/markdown';
import {
  NOTE_CATEGORIES,
  emptyNoteLinks,
  type KnowledgeNote,
  type NoteCategory,
  type NoteChecklistItem,
  type NoteExternalLink,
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

const NOTE_CATEGORY_STYLES: Record<
  NoteCategory,
  { badge: string; dot: string }
> = {
  quick: {
    badge: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  work: {
    badge: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
    dot: 'bg-sky-500',
  },
  idea: {
    badge: 'bg-violet-500/12 text-violet-700 dark:text-violet-300',
    dot: 'bg-violet-500',
  },
  research: {
    badge: 'bg-teal-500/12 text-teal-700 dark:text-teal-300',
    dot: 'bg-teal-500',
  },
  meeting: {
    badge: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
    dot: 'bg-indigo-500',
  },
  decision: {
    badge: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
    dot: 'bg-emerald-500',
  },
  reference: {
    badge: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
    dot: 'bg-rose-500',
  },
};

export function Notes() {
  const {
    notes,
    addNote,
    updateNote,
    removeNote,
    toggleNoteFavorite,
    toggleNoteArchive,
    dayNotes,
    addDayNote,
    updateDayNote,
    removeDayNote,
    addTask,
  } = useAppContext();
  const { language, dateLocale, t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const isUk = language === 'uk';

  const [activeTab, setActiveTab] = useState<'knowledge' | 'daily'>('knowledge');
  const [filterScope, setFilterScope] = useState<'active' | 'favorites' | 'archived'>('active');
  const [categoryFilter, setCategoryFilter] = useState<NoteCategory | 'all'>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [linkFilter, setLinkFilter] = useState<'all' | 'standalone' | 'linked' | 'goals' | 'tasks' | 'events'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(null);
  const [selectedDayNoteId, setSelectedDayNoteId] = useState<number | null>(null);
  const [mobileShowEditor, setMobileShowEditor] = useState(false);

  // Editor states
  const contentTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const dayTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const newDayTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [editorViewMode, setEditorViewMode] = useState<NoteEditorViewMode>('edit');
  const [dayEditorViewMode, setDayEditorViewMode] = useState<NoteEditorViewMode>('edit');
  const [newDayViewMode, setNewDayViewMode] = useState<NoteEditorViewMode>('edit');

  const [tagInput, setTagInput] = useState('');
  const [checklistInput, setChecklistInput] = useState('');
  const [linkLabelInput, setLinkLabelInput] = useState('');
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [confirmDeleteNote, setConfirmDeleteNote] = useState<KnowledgeNote | null>(null);

  // Daily summary new/edit modal
  const [showNewDayNote, setShowNewDayNote] = useState(false);
  const [newDayTitle, setNewDayTitle] = useState('');
  const [newDayContent, setNewDayContent] = useState('');
  const [newDayDate, setNewDayDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [newDayLinks, setNewDayLinks] = useState<NoteLinks>(() => emptyNoteLinks());

  // Voice dictation + AI documentation modal
  const [dictateModalOpen, setDictateModalOpen] = useState(false);
  const [dictateModalMode, setDictateModalMode] = useState<'create' | 'apply'>('create');
  const [dictateTarget, setDictateTarget] = useState<'knowledge' | 'day-modal'>('knowledge');
  const [dictateAutoStart, setDictateAutoStart] = useState(false);
  const [dictateSeedText, setDictateSeedText] = useState('');

  const categoryLabels = isUk ? CATEGORY_LABELS_UK : CATEGORY_LABELS_EN;

  // Deep link ?note=<id>
  useEffect(() => {
    const paramId = searchParams.get('note');
    if (paramId) {
      const parsed = Number(paramId);
      if (Number.isFinite(parsed)) {
        const found = notes.find(n => n.id === parsed);
        if (found) {
          setActiveTab('knowledge');
          if (found.isArchived) setFilterScope('archived');
          else setFilterScope('active');
          setSelectedNoteId(found.id);
          setMobileShowEditor(true);
        }
      }
    }
  }, [searchParams, notes]);

  // All unique tags
  const allTags = useMemo(() => {
    const set = new Set<string>();
    notes.forEach(n => n.tags.forEach(tag => set.add(tag)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter(n => {
        if (filterScope === 'archived') {
          if (!n.isArchived) return false;
        } else {
          if (n.isArchived) return false;
          if (filterScope === 'favorites' && !n.isFavorite) return false;
        }
        if (categoryFilter !== 'all' && n.category !== categoryFilter) return false;
        if (tagFilter !== 'all' && !n.tags.includes(tagFilter)) return false;
        const totalLinks = n.links.goalIds.length + n.links.stepIds.length + n.links.taskIds.length + n.links.eventIds.length;
        if (linkFilter === 'standalone' && totalLinks > 0) return false;
        if (linkFilter === 'linked' && totalLinks === 0) return false;
        if (linkFilter === 'goals' && n.links.goalIds.length === 0 && n.links.stepIds.length === 0) return false;
        if (linkFilter === 'tasks' && n.links.taskIds.length === 0) return false;
        if (linkFilter === 'events' && n.links.eventIds.length === 0) return false;
        if (q) {
          const hay = `${n.title} ${n.content} ${n.tags.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isFavorite !== b.isFavorite && filterScope === 'active') {
          return a.isFavorite ? -1 : 1;
        }
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [notes, filterScope, categoryFilter, tagFilter, linkFilter, searchQuery]);

  const selectedNote = useMemo(
    () => notes.find(n => n.id === selectedNoteId) || filteredNotes[0] || null,
    [notes, selectedNoteId, filteredNotes]
  );

  const filteredDayNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...dayNotes]
      .filter(dn => {
        if (!q) return true;
        return `${dn.title} ${dn.content} ${dn.date}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [dayNotes, searchQuery]);

  const selectedDayNote = useMemo(
    () => dayNotes.find(d => d.id === selectedDayNoteId) || filteredDayNotes[0] || null,
    [dayNotes, selectedDayNoteId, filteredDayNotes]
  );

  const handleCreateNote = () => {
    const created = addNote({
      title: isUk ? 'Нова нотатка' : 'Untitled note',
      content: '',
      category: categoryFilter !== 'all' ? categoryFilter : 'quick',
      tags: tagFilter !== 'all' ? [tagFilter] : [],
      links: emptyNoteLinks(),
      checklist: [],
      externalLinks: [],
    });
    setActiveTab('knowledge');
    setFilterScope('active');
    setSelectedNoteId(created.id);
    setMobileShowEditor(true);
    setSearchParams({ note: String(created.id) }, { replace: true });
  };

  const patchSelectedNote = (updates: Partial<KnowledgeNote>) => {
    if (!selectedNote) return;
    updateNote({
      ...selectedNote,
      ...updates,
      updatedAt: new Date().toISOString(),
    });
  };

  const editorDictation = useVoiceDictation({
    language,
    onFinalChunk: chunk => {
      if (!selectedNote) return;
      const prev = selectedNote.content || '';
      const sep = prev.trim() ? (prev.endsWith('\n') ? '' : ' ') : '';
      patchSelectedNote({ content: `${prev}${sep}${chunk}` });
    },
    onError: code => {
      if (code === 'unsupported') {
        toast.error(isUk ? 'Диктування не підтримується у цьому браузері' : 'Speech recognition unsupported');
      } else if (code === 'not-allowed' || code === 'service-not-allowed') {
        toast.error(isUk ? 'Доступ до мікрофона заборонено' : 'Microphone permission denied');
      }
    },
  });

  const dayNoteDictation = useVoiceDictation({
    language,
    onFinalChunk: chunk => {
      setNewDayContent(prev => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk));
    },
    onError: code => {
      if (code === 'unsupported') {
        toast.error(isUk ? 'Диктування не підтримується у цьому браузері' : 'Speech recognition unsupported');
      } else if (code === 'not-allowed' || code === 'service-not-allowed') {
        toast.error(isUk ? 'Доступ до мікрофона заборонено' : 'Microphone permission denied');
      }
    },
  });

  const openDictateCreateModal = (autoStart = true) => {
    editorDictation.stop();
    setDictateTarget('knowledge');
    setDictateModalMode('create');
    setDictateSeedText('');
    setDictateAutoStart(autoStart);
    setDictateModalOpen(true);
  };

  const openStructureCurrentNoteModal = (autoStart = false) => {
    if (!selectedNote) return;
    editorDictation.stop();
    setDictateTarget('knowledge');
    setDictateModalMode('apply');
    setDictateSeedText(
      [selectedNote.title && selectedNote.title !== (isUk ? 'Нова нотатка' : 'Untitled note') ? selectedNote.title : '', selectedNote.content]
        .filter(Boolean)
        .join('\n\n')
    );
    setDictateAutoStart(autoStart);
    setDictateModalOpen(true);
  };

  const openStructureDayModal = (autoStart = false) => {
    dayNoteDictation.stop();
    setDictateTarget('day-modal');
    setDictateModalMode('apply');
    setDictateSeedText([newDayTitle.trim(), newDayContent.trim()].filter(Boolean).join('\n\n'));
    setDictateAutoStart(autoStart);
    setDictateModalOpen(true);
  };

  const handleConfirmStructuredNote = (payload: StructuredNoteApplyPayload) => {
    const maybeCreateChecklistTasks = () => {
      if (!payload.createChecklistTasks || payload.checklist.length === 0) return;
      payload.checklist.forEach(item => {
        if (!item.text.trim()) return;
        addTask({
          title: item.text.trim(),
          completed: false,
          progress: 0,
          desc: isUk ? `Із нотатки: ${payload.title}` : `From note: ${payload.title}`,
          date: '',
          duration: 30,
          priority: 'Medium',
        });
      });
    };

    if (dictateTarget === 'day-modal') {
      const checklistMd =
        payload.checklist.length > 0
          ? `\n\n### ${isUk ? 'Наступні кроки' : 'Checklist'}\n${payload.checklist.map(c => `- [ ] ${c.text}`).join('\n')}`
          : '';
      setNewDayTitle(payload.title);
      setNewDayContent(`${payload.content.trim()}${checklistMd}`.trim());
      setNewDayLinks(prev => ({
        goalIds: Array.from(new Set([...prev.goalIds, ...payload.links.goalIds])),
        stepIds: Array.from(new Set([...prev.stepIds, ...payload.links.stepIds])),
        taskIds: Array.from(new Set([...prev.taskIds, ...payload.links.taskIds])),
        eventIds: Array.from(new Set([...prev.eventIds, ...payload.links.eventIds])),
      }));
      maybeCreateChecklistTasks();
      toast.success(isUk ? 'ШІ-оформлення застосовано до запису' : 'AI formatting applied to daily note');
      return;
    }

    if (dictateModalMode === 'create') {
      const created = addNote({
        title: payload.title,
        content: payload.content,
        category: payload.category,
        tags: payload.tags,
        links: payload.links,
        checklist: payload.checklist,
        externalLinks: [],
        isFavorite: Boolean(payload.isFavorite),
      });
      maybeCreateChecklistTasks();
      setActiveTab('knowledge');
      setFilterScope('active');
      setSelectedNoteId(created.id);
      setMobileShowEditor(true);
      setSearchParams({ note: String(created.id) }, { replace: true });
      toast.success(isUk ? 'Нотатку створено та структуровано' : 'Note created & structured');
      return;
    }

    if (!selectedNote) return;
    const mergedTags = Array.from(new Set([...selectedNote.tags, ...payload.tags]));
    const existingChecklistTexts = new Set(selectedNote.checklist.map(c => c.text.toLowerCase()));
    const mergedChecklist = [
      ...selectedNote.checklist,
      ...payload.checklist.filter(c => !existingChecklistTexts.has(c.text.toLowerCase())),
    ];
    const mergedLinks = {
      goalIds: Array.from(new Set([...selectedNote.links.goalIds, ...payload.links.goalIds])),
      stepIds: Array.from(new Set([...selectedNote.links.stepIds, ...payload.links.stepIds])),
      taskIds: Array.from(new Set([...selectedNote.links.taskIds, ...payload.links.taskIds])),
      eventIds: Array.from(new Set([...selectedNote.links.eventIds, ...payload.links.eventIds])),
    };
    patchSelectedNote({
      title: payload.title,
      category: payload.category,
      content: payload.content,
      tags: mergedTags,
      checklist: mergedChecklist,
      links: mergedLinks,
      ...(payload.isFavorite ? { isFavorite: true } : {}),
    });
    maybeCreateChecklistTasks();
    toast.success(isUk ? 'Варіант оформлення застосовано' : 'Documentation option applied');
  };

  const handleAddTag = () => {
    if (!selectedNote) return;
    const cleaned = tagInput.trim().replace(/^#/, '');
    if (!cleaned) return;
    if (!selectedNote.tags.includes(cleaned)) {
      patchSelectedNote({ tags: [...selectedNote.tags, cleaned] });
    }
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    if (!selectedNote) return;
    patchSelectedNote({ tags: selectedNote.tags.filter(tItem => tItem !== tag) });
  };

  const handleAddChecklistItem = () => {
    if (!selectedNote || !checklistInput.trim()) return;
    const nextItem: NoteChecklistItem = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text: checklistInput.trim(),
      done: false,
    };
    patchSelectedNote({ checklist: [...selectedNote.checklist, nextItem] });
    setChecklistInput('');
  };

  const handleToggleChecklistItem = (itemId: string) => {
    if (!selectedNote) return;
    patchSelectedNote({
      checklist: selectedNote.checklist.map(item =>
        item.id === itemId ? { ...item, done: !item.done } : item
      ),
    });
  };

  const handleRemoveChecklistItem = (itemId: string) => {
    if (!selectedNote) return;
    patchSelectedNote({
      checklist: selectedNote.checklist.filter(item => item.id !== itemId),
    });
  };

  const handleAddExternalLink = () => {
    if (!selectedNote) return;
    const rawUrl = linkUrlInput.trim();
    if (!rawUrl) return;
    const normalizedUrl = /^(https?:\/\/|mailto:)/i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    if (!/^(https?:\/\/|mailto:)/i.test(normalizedUrl)) {
      toast.error(isUk ? 'Вкажіть коректне посилання (https://...)' : 'Enter a valid URL (https://...)');
      return;
    }
    const nextLink: NoteExternalLink = {
      label: linkLabelInput.trim() || normalizedUrl.replace(/^https?:\/\//i, '').slice(0, 36),
      url: normalizedUrl,
    };
    patchSelectedNote({ externalLinks: [...selectedNote.externalLinks, nextLink] });
    setLinkLabelInput('');
    setLinkUrlInput('');
  };

  const handleRemoveExternalLink = (idx: number) => {
    if (!selectedNote) return;
    patchSelectedNote({
      externalLinks: selectedNote.externalLinks.filter((_, i) => i !== idx),
    });
  };

  const handleMarkdownKeyDown = (
    e: KeyboardEvent<HTMLTextAreaElement>,
    value: string,
    onChange: (nextVal: string) => void,
    textareaEl: HTMLTextAreaElement | null
  ) => {
    const start = textareaEl ? textareaEl.selectionStart : value.length;
    const end = textareaEl ? textareaEl.selectionEnd : value.length;

    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const lower = e.key.toLowerCase();
      if (lower === 'b') {
        e.preventDefault();
        const res = applyInlineFormat(value, start, end, '**', isUk ? 'жирний текст' : 'bold text');
        onChange(res.nextText);
        requestAnimationFrame(() => {
          textareaEl?.focus();
          textareaEl?.setSelectionRange(res.nextStart, res.nextEnd);
        });
        return;
      }
      if (lower === 'i') {
        e.preventDefault();
        const res = applyInlineFormat(value, start, end, '*', isUk ? 'курсив' : 'italic');
        onChange(res.nextText);
        requestAnimationFrame(() => {
          textareaEl?.focus();
          textareaEl?.setSelectionRange(res.nextStart, res.nextEnd);
        });
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const res = continueListOnEnter(value, start, end);
      if (res) {
        e.preventDefault();
        onChange(res.nextText);
        requestAnimationFrame(() => {
          textareaEl?.focus();
          textareaEl?.setSelectionRange(res.nextStart, res.nextEnd);
        });
      }
    }
  };

  const insertContentTemplate = (snippet: string) => {
    if (!selectedNote) return;
    const sep = selectedNote.content && !selectedNote.content.endsWith('\n') ? '\n\n' : '';
    patchSelectedNote({ content: `${selectedNote.content}${sep}${snippet}` });
    if (editorViewMode === 'preview') setEditorViewMode('edit');
  };

  const handleConvertDayNoteToKnowledge = (dn: DayNote) => {
    const converted = addNote({
      title: dn.title || (isUk ? `Підсумок ${dn.date}` : `Summary ${dn.date}`),
      content: [
        dn.content,
        ...(dn.highlights && dn.highlights.length > 0
          ? ['', isUk ? 'Головне:' : 'Highlights:', ...dn.highlights.map(h => `- ${h}`)]
          : []),
      ].join('\n'),
      category: 'reference',
      tags: ['daily-summary', dn.date],
      links: dn.links || emptyNoteLinks(),
      checklist: [],
      externalLinks: [],
    });
    setActiveTab('knowledge');
    setFilterScope('active');
    setSelectedNoteId(converted.id);
    setMobileShowEditor(true);
    toast.success(isUk ? 'Перенесено в Базу знань' : 'Converted to Knowledge Note');
  };

  const handleCreateDayNote = () => {
    if (!newDayTitle.trim() && !newDayContent.trim()) return;
    const hasLinks =
      newDayLinks.goalIds.length +
        newDayLinks.stepIds.length +
        newDayLinks.taskIds.length +
        newDayLinks.eventIds.length >
      0;
    const created = addDayNote({
      date: newDayDate,
      title: newDayTitle.trim() || (isUk ? `Нотатка за ${newDayDate}` : `Note for ${newDayDate}`),
      content: newDayContent.trim(),
      source: 'manual',
      ...(hasLinks ? { links: newDayLinks } : {}),
    });
    setShowNewDayNote(false);
    setNewDayTitle('');
    setNewDayContent('');
    setNewDayLinks(emptyNoteLinks());
    setNewDayViewMode('edit');
    setSelectedDayNoteId(created.id);
    setMobileShowEditor(true);
    toast.success(isUk ? 'Щоденну нотатку збережено' : 'Daily note saved');
  };

  const countTotalLinks = (n: KnowledgeNote) =>
    n.links.goalIds.length + n.links.stepIds.length + n.links.taskIds.length + n.links.eventIds.length;

  const countDayNoteLinks = (dn: DayNote) =>
    dn.links
      ? dn.links.goalIds.length +
        dn.links.stepIds.length +
        dn.links.taskIds.length +
        dn.links.eventIds.length
      : 0;

  return (
    <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-[1440px] mx-auto">
      {/* Header */}
      <PageHero
        icon={<FileText className="h-4.5 w-4.5" />}
        iconClassName="bg-amber-500/12 text-amber-600 dark:text-amber-400"
        title={t('nav.notes')}
        subtitle={
          isUk
            ? 'Структуровані нотатки, ідеї, чеклісти та зв’язки з задачами і цілями'
            : 'Structured notes, ideas, checklists, and links to tasks and goals'
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                if (activeTab === 'knowledge') handleCreateNote();
                else setShowNewDayNote(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>{isUk ? 'Нова нотатка' : 'New note'}</span>
            </button>

            <button
              type="button"
              onClick={() => openDictateCreateModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors whitespace-nowrap shrink-0"
            >
              <Mic className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              <span>{isUk ? 'Надиктувати з ШІ' : 'Dictate & AI'}</span>
            </button>
          </>
        }
      />

      {/* Segmented View Switcher */}
      <div className="inline-flex rounded-xl border border-border bg-muted/50 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('knowledge')}
          className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
            activeTab === 'knowledge'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {isUk ? 'База знань' : 'Knowledge'}{' '}
          <span className="font-mono tabular-nums text-muted-foreground">
            ({notes.filter(n => !n.isArchived).length})
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('daily')}
          className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
            activeTab === 'daily'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {isUk ? 'Підсумки дня' : 'Daily notes'}{' '}
          <span className="font-mono tabular-nums text-muted-foreground">
            ({dayNotes.length})
          </span>
        </button>
      </div>

      {/* Dismissible contextual evolution hint */}
      <EvolutionHint
        hintId="hint_notes_links"
        title={isUk ? 'Контекст замість хаосу' : 'Context over clutter'}
        description={
          isUk
            ? 'Будь-яку нотатку можна прив’язати до задачі, події календаря чи кроку цілі — тоді вона з’явиться прямо в їхній картці.'
            : 'Link any note to a task, calendar event, or goal step so it appears right where you need it.'
        }
      />

      {activeTab === 'knowledge' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Search, Filters & Note List */}
          <div
            className={`min-w-0 lg:col-span-4 space-y-3 ${
              mobileShowEditor ? 'hidden lg:block' : 'block'
            }`}
          >
            {/* Search */}
            <div className="relative">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={isUk ? 'Пошук по заголовках, тексту, тегах...' : 'Search titles, text, tags...'}
                className="w-full rounded-xl border border-border bg-card pl-9 pr-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>

            {/* Scope + Category + Tag controls */}
            <div className="rounded-2xl border border-border bg-card p-3.5 space-y-2.5 shadow-xs">
              <div className="flex items-center gap-1 rounded-xl border border-border bg-muted/50 p-0.5 text-xs">
                {(['active', 'favorites', 'archived'] as const).map(scope => (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => setFilterScope(scope)}
                    className={`flex-1 py-1.5 px-2 rounded-lg font-medium whitespace-nowrap transition-colors ${
                      filterScope === scope
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {scope === 'active'
                      ? isUk ? 'Активні' : 'Active'
                      : scope === 'favorites'
                      ? isUk ? 'Обрані' : 'Starred'
                      : isUk ? 'Архів' : 'Archived'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={categoryFilter}
                  onChange={e => setCategoryFilter(e.target.value as NoteCategory | 'all')}
                  className="rounded-lg border border-border bg-muted/60 px-2.5 py-1.5 text-xs text-foreground focus:outline-none"
                >
                  <option value="all">{isUk ? 'Всі категорії' : 'All categories'}</option>
                  {NOTE_CATEGORIES.map(cat => (
                    <option key={cat} value={cat}>
                      {categoryLabels[cat]}
                    </option>
                  ))}
                </select>

                <select
                  value={tagFilter}
                  onChange={e => setTagFilter(e.target.value)}
                  className="rounded-lg border border-border bg-muted/60 px-2.5 py-1.5 text-xs text-foreground focus:outline-none"
                >
                  <option value="all">{isUk ? 'Всі теги' : 'All tags'}</option>
                  {allTags.map(tg => (
                    <option key={tg} value={tg}>
                      #{tg}
                    </option>
                  ))}
                </select>
              </div>

              <select
                value={linkFilter}
                onChange={e => setLinkFilter(e.target.value as typeof linkFilter)}
                className="w-full rounded-lg border border-border bg-muted/60 px-2.5 py-1.5 text-xs text-foreground focus:outline-none"
              >
                <option value="all">{isUk ? 'Тип зв’язку: Усі нотатки' : 'Link scope: All notes'}</option>
                <option value="standalone">{isUk ? 'Лише окремі (самостійні)' : 'Standalone only'}</option>
                <option value="linked">{isUk ? 'З прив’язкою до системи' : 'Linked to system items'}</option>
                <option value="goals">{isUk ? 'Прив’язані до цілей / кроків' : 'Linked to goals / steps'}</option>
                <option value="events">{isUk ? 'Прив’язані до планів / подій' : 'Linked to plans / events'}</option>
                <option value="tasks">{isUk ? 'Прив’язані до задач' : 'Linked to tasks'}</option>
              </select>
            </div>

            {/* Notes List */}
            <div className="rounded-2xl border border-border bg-card divide-y divide-border/80 shadow-xs overflow-hidden">
              {filteredNotes.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <FileText className="h-7 w-7 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-sm font-medium text-foreground">
                    {isUk ? 'Нотаток поки немає' : 'No notes match this filter'}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {isUk
                      ? 'Створіть першу структуровану нотатку або ідею.'
                      : 'Create your first structured note or idea.'}
                  </p>
                </div>
              ) : (
                filteredNotes.map(note => {
                  const isActive = selectedNote?.id === note.id;
                  const linksTotal = countTotalLinks(note);
                  const checklistDone = note.checklist.filter(c => c.done).length;
                  const catStyle = NOTE_CATEGORY_STYLES[note.category] || NOTE_CATEGORY_STYLES.quick;
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => {
                        setSelectedNoteId(note.id);
                        setMobileShowEditor(true);
                        setSearchParams({ note: String(note.id) }, { replace: true });
                      }}
                      className={`w-full text-left px-4 py-3 transition-colors ${
                        isActive
                          ? 'bg-accent/80'
                          : 'hover:bg-muted/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`text-sm font-medium line-clamp-1 ${
                            isActive
                              ? 'text-accent-foreground'
                              : 'text-foreground'
                          }`}
                        >
                          {note.title || (isUk ? 'Без назви' : 'Untitled')}
                        </p>
                        {note.isFavorite && (
                          <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500 shrink-0 mt-0.5" />
                        )}
                      </div>

                      {note.content && (
                        <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                          {stripMarkdownPreview(note.content)}
                        </p>
                      )}

                      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground/85 tabular-nums truncate">
                        <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium shrink-0 ${catStyle.badge}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${catStyle.dot}`} />
                          {categoryLabels[note.category]}
                        </span>
                        <span className="truncate">
                          {'· '}
                          {format(new Date(note.updatedAt), 'd MMM', { locale: dateLocale })}
                          {note.tags.length > 0 && ` · ${note.tags.slice(0, 2).map(tg => `#${tg}`).join(' ')}`}
                          {note.checklist.length > 0 && ` · ${checklistDone}/${note.checklist.length}`}
                          {linksTotal > 0
                            ? ` · ${linksTotal} ${isUk ? 'зв.' : 'links'}`
                            : ` · ${isUk ? 'Окрема нотатка' : 'Standalone'}`}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Editor Workspace */}
          <div
            className={`min-w-0 lg:col-span-8 ${
              mobileShowEditor ? 'block' : 'hidden lg:block'
            }`}
          >
            {selectedNote ? (
              <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-5 shadow-xs">
                {/* Editor Top Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMobileShowEditor(false)}
                      className="lg:hidden inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>{isUk ? 'Список' : 'List'}</span>
                    </button>

                    <div className="inline-flex items-center gap-1.5">
                      <span
                        className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                          (NOTE_CATEGORY_STYLES[selectedNote.category] || NOTE_CATEGORY_STYLES.quick).dot
                        }`}
                      />
                      <select
                        value={selectedNote.category}
                        onChange={e => patchSelectedNote({ category: e.target.value as NoteCategory })}
                        className="rounded-lg border border-border bg-muted/60 px-2.5 py-1.5 text-xs font-medium text-foreground focus:outline-none"
                      >
                        {NOTE_CATEGORIES.map(cat => (
                          <option key={cat} value={cat}>
                            {categoryLabels[cat]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <span className="text-xs text-muted-foreground tabular-nums hidden sm:inline">
                      {isUk ? 'Оновлено' : 'Updated'}{' '}
                      {format(new Date(selectedNote.updatedAt), 'd MMM HH:mm', { locale: dateLocale })}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleNoteFavorite(selectedNote.id)}
                      title={isUk ? 'Обране' : 'Star note'}
                      className={`rounded-lg p-2 transition-colors ${
                        selectedNote.isFavorite
                          ? 'text-amber-500 bg-amber-500/12'
                          : 'text-muted-foreground hover:text-amber-500 hover:bg-amber-500/10'
                      }`}
                    >
                      <Star className={`h-4 w-4 ${selectedNote.isFavorite ? 'fill-amber-500' : ''}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        toggleNoteArchive(selectedNote.id);
                        toast.success(
                          selectedNote.isArchived
                            ? (isUk ? 'Повернуто з архіву' : 'Restored from archive')
                            : (isUk ? 'Переміщено в архів' : 'Archived')
                        );
                      }}
                      title={selectedNote.isArchived ? (isUk ? 'Розархівувати' : 'Restore') : (isUk ? 'Архівувати' : 'Archive')}
                      className="rounded-lg p-2 text-muted-foreground hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-500/10 transition-colors"
                    >
                      {selectedNote.isArchived ? (
                        <ArchiveRestore className="h-4 w-4" />
                      ) : (
                        <Archive className="h-4 w-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfirmDeleteNote(selectedNote)}
                      title={isUk ? 'Видалити' : 'Delete'}
                      className="rounded-lg p-2 text-rose-600/80 dark:text-rose-400/85 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/12 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Title */}
                <input
                  type="text"
                  value={selectedNote.title}
                  onChange={e => patchSelectedNote({ title: e.target.value })}
                  placeholder={isUk ? 'Заголовок нотатки...' : 'Note title...'}
                  className="w-full text-xl font-semibold text-foreground bg-transparent placeholder:text-muted-foreground focus:outline-none"
                />

                {/* Tags row */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {selectedNote.tags.map(tag => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 text-foreground/85 font-medium"
                    >
                      <span>#{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        aria-label={`Remove ${tag}`}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <div className="inline-flex items-center gap-1">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={e => setTagInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTag();
                        }
                      }}
                      placeholder={isUk ? '+ тег' : '+ tag'}
                      className="w-24 rounded-lg border border-border bg-muted/60 px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                </div>

                {/* Prominent Plans & Goals linking right under tags */}
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <NoteLinksSection
                    links={selectedNote.links}
                    onChange={nextLinks => patchSelectedNote({ links: nextLinks })}
                    compact
                  />
                </div>

                {!selectedNote.content.trim() && (
                  <div className="rounded-xl border border-primary/25 bg-accent/60 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-primary-ink shrink-0" />
                        <span>
                          {isUk
                            ? 'Можете просто надиктувати думку голосом — ШІ оформить і налаштує нотатку'
                            : 'Dictate your thoughts — AI will propose documentation formats & setup'}
                        </span>
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {isUk
                          ? 'Отримаєте кілька варіантів структури, теги, чекліст та зв’язки в системі.'
                          : 'Get structured format variants, tags, checklist items, and system links.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openStructureCurrentNoteModal(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground px-3 py-1.5 text-xs font-semibold transition-colors"
                      >
                        <Mic className="h-3.5 w-3.5" />
                        <span>{isUk ? 'Диктувати й оформити' : 'Dictate & format'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Quick Templates + Voice & AI Structuring */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={editorDictation.toggle}
                    disabled={!editorDictation.isSupported}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium transition-colors disabled:opacity-40 ${
                      editorDictation.isRecording
                        ? 'border-rose-600 bg-rose-600 text-white'
                        : 'border-sky-500/30 bg-sky-500/12 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20'
                    }`}
                  >
                    {editorDictation.isRecording ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                    <span>{editorDictation.isRecording ? (isUk ? 'Стоп запис' : 'Stop') : (isUk ? 'Диктувати' : 'Dictate')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openStructureCurrentNoteModal(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/30 bg-violet-500/12 text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 px-2.5 py-1 font-medium transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{isUk ? 'ШІ-варіанти оформлення' : 'AI structure options'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      insertContentTemplate(
                        isUk
                          ? '### Контекст\n\n### Аргументи та варіанти\n- \n\n### Прийняте рішення\n'
                          : '### Context\n\n### Options\n- \n\n### Decision\n'
                      )
                    }
                    className="rounded-lg border border-border px-2.5 py-1 text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors"
                  >
                    {isUk ? '+ Шаблон рішення' : '+ Decision template'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertContentTemplate(
                        isUk
                          ? '### Порядок денний\n- \n\n### Домовленості\n- '
                          : '### Agenda\n- \n\n### Takeaways\n- '
                      )
                    }
                    className="rounded-lg border border-border px-2.5 py-1 text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors"
                  >
                    {isUk ? '+ Нотатка зустрічі' : '+ Meeting notes'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertContentTemplate('| Колона 1 | Колона 2 |\n| --- | --- |\n| ... | ... |')
                    }
                    className="rounded-lg border border-border px-2.5 py-1 text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors"
                  >
                    {isUk ? '+ Таблиця' : '+ Table'}
                  </button>
                </div>

                {editorDictation.interimText && (
                  <div className="rounded-lg border border-primary/25 bg-accent/70 px-3 py-1.5 text-xs text-accent-foreground italic">
                    🎙 {editorDictation.interimText}
                  </div>
                )}

                {/* Formatting Toolbar + Main Content Editor / Split / Preview */}
                <div className="space-y-2">
                  <NoteFormattingToolbar
                    textareaRef={contentTextareaRef}
                    value={selectedNote.content}
                    onChange={nextVal => patchSelectedNote({ content: nextVal })}
                    viewMode={editorViewMode}
                    onViewModeChange={setEditorViewMode}
                    isUk={isUk}
                  />

                  <div
                    className={
                      editorViewMode === 'split'
                        ? 'grid grid-cols-1 lg:grid-cols-2 gap-3'
                        : 'space-y-2'
                    }
                  >
                    {editorViewMode !== 'preview' && (
                      <textarea
                        ref={contentTextareaRef}
                        rows={11}
                        value={selectedNote.content}
                        onChange={e => patchSelectedNote({ content: e.target.value })}
                        onKeyDown={e =>
                          handleMarkdownKeyDown(
                            e,
                            selectedNote.content,
                            nextVal => patchSelectedNote({ content: nextVal }),
                            contentTextareaRef.current
                          )
                        }
                        placeholder={
                          isUk
                            ? 'Записуйте, форматуйте або диктуйте ідеї, конспекти, рішення. Підтримуються заголовки, жирний (Ctrl+B), курсив (Ctrl+I), списки та чекбокси...'
                            : 'Write, format, or dictate ideas, briefs, decisions. Supports headings, bold (Ctrl+B), italic (Ctrl+I), lists, and checkboxes...'
                        }
                        className="w-full rounded-xl border border-border bg-muted/40 p-3.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 resize-y"
                      />
                    )}

                    {(editorViewMode === 'preview' || editorViewMode === 'split') && (
                      <div className="rounded-xl border border-border bg-muted/30 p-3.5 min-h-[240px] max-h-[460px] overflow-y-auto">
                        <RichNotePreview
                          content={selectedNote.content}
                          emptyText={
                            isUk
                              ? 'Попередній перегляд з’явиться, щойно ви почнете писати...'
                              : 'Preview appears as you type...'
                          }
                          onToggleCheckboxLine={lineIdx =>
                            patchSelectedNote({
                              content: toggleChecklistLineAt(selectedNote.content, lineIdx),
                            })
                          }
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Interactive Checklist */}
                <div className="pt-2 border-t border-border space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <CheckSquare className="h-3.5 w-3.5" />
                      <span>{isUk ? 'Чекліст всередині нотатки' : 'Checklist'}</span>
                    </h3>
                    {selectedNote.checklist.length > 0 && (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {selectedNote.checklist.filter(c => c.done).length}/{selectedNote.checklist.length}
                      </span>
                    )}
                  </div>

                  {selectedNote.checklist.length > 0 && (
                    <div className="space-y-1.5">
                      {selectedNote.checklist.map(item => (
                        <div key={item.id} className="flex items-center gap-2 group">
                          <button
                            type="button"
                            onClick={() => handleToggleChecklistItem(item.id)}
                            className="text-muted-foreground hover:text-emerald-600 dark:hover:text-emerald-400 shrink-0"
                          >
                            {item.done ? (
                              <CheckSquare className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Square className="h-4 w-4" />
                            )}
                          </button>
                          <span
                            className={`flex-1 text-sm ${
                              item.done
                                ? 'line-through text-muted-foreground'
                                : 'text-foreground'
                            }`}
                          >
                            {item.text}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveChecklistItem(item.id)}
                            aria-label={isUk ? 'Видалити пункт' : 'Remove item'}
                            className="opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 p-1 rounded text-rose-600/80 dark:text-rose-400/85 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/12 transition-all"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={checklistInput}
                      onChange={e => setChecklistInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddChecklistItem();
                        }
                      }}
                      placeholder={isUk ? 'Додати пункт чекліста...' : 'Add checklist item...'}
                      className="flex-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    <button
                      type="button"
                      onClick={handleAddChecklistItem}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60"
                    >
                      {isUk ? 'Додати' : 'Add'}
                    </button>
                  </div>
                </div>

                {/* External Links */}
                <div className="pt-2 border-t border-border space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>{isUk ? 'Зовнішні матеріали та посилання' : 'External references'}</span>
                  </h3>

                  {selectedNote.externalLinks.length > 0 && (
                    <div className="space-y-1.5">
                      {selectedNote.externalLinks.map((lnk, idx) => (
                        <div
                          key={`${lnk.url}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/50 px-3 py-1.5 text-xs"
                        >
                          <a
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-primary-ink hover:underline truncate"
                          >
                            <ExternalLink className="h-3 w-3 shrink-0" />
                            <span className="truncate">{lnk.label}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleRemoveExternalLink(idx)}
                            className="p-1 rounded text-rose-600/80 dark:text-rose-400/85 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/12 shrink-0 transition-colors"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                    <input
                      type="text"
                      value={linkLabelInput}
                      onChange={e => setLinkLabelInput(e.target.value)}
                      placeholder={isUk ? 'Назва (необов’язково)' : 'Label (optional)'}
                      className="sm:col-span-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    <input
                      type="url"
                      value={linkUrlInput}
                      onChange={e => setLinkUrlInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddExternalLink();
                        }
                      }}
                      placeholder="https://..."
                      className="sm:col-span-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    <button
                      type="button"
                      onClick={handleAddExternalLink}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60"
                    >
                      {isUk ? 'Прикріпити' : 'Attach'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center shadow-xs">
                <FileText className="h-8 w-8 text-muted-foreground/40 mx-auto mb-3" />
                <p className="text-sm font-medium text-foreground">
                  {isUk ? 'Оберіть нотатку або створіть нову' : 'Select a note or create a new one'}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => openDictateCreateModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-primary/25 bg-accent/80 text-accent-foreground px-4 py-2 text-xs font-medium transition-colors"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    <span>{isUk ? 'Надиктувати з ШІ' : 'Dictate & AI'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateNote}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2 text-xs font-medium transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{isUk ? 'Створити нотатку' : 'Create note'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Daily Summaries Tab (DayNote legacy + AI summaries) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className={`min-w-0 lg:col-span-4 space-y-3 ${mobileShowEditor ? 'hidden lg:block' : 'block'}`}>
            <div className="relative">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={isUk ? 'Пошук по підсумках дня...' : 'Search daily notes...'}
                className="w-full rounded-xl border border-border bg-card pl-9 pr-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>

            <div className="rounded-2xl border border-border bg-card divide-y divide-border/80 shadow-xs overflow-hidden">
              {filteredDayNotes.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <Sparkles className="h-7 w-7 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">
                    {isUk ? 'Підсумків дня поки немає' : 'No daily notes yet'}
                  </p>
                </div>
              ) : (
                filteredDayNotes.map(dn => {
                  const isActive = selectedDayNote?.id === dn.id;
                  const dnLinks = countDayNoteLinks(dn);
                  return (
                    <button
                      key={dn.id}
                      type="button"
                      onClick={() => {
                        setSelectedDayNoteId(dn.id);
                        setMobileShowEditor(true);
                      }}
                      className={`w-full text-left px-4 py-3 transition-colors ${
                        isActive
                          ? 'bg-accent/80'
                          : 'hover:bg-muted/50'
                      }`}
                    >
                      <p className="text-sm font-medium text-foreground line-clamp-1">
                        {dn.title}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                        {stripMarkdownPreview(dn.content)}
                      </p>
                      <p className="mt-1.5 text-[11px] text-muted-foreground/80 tabular-nums">
                        {dn.date}
                        {' · '}
                        {dn.source === 'ai-summary'
                          ? 'AI'
                          : dn.source === 'photo-note'
                          ? (isUk ? 'Фото' : 'Photo')
                          : (isUk ? 'Вручну' : 'Manual')}
                        {dnLinks > 0 && ` · ${dnLinks} ${isUk ? 'зв.' : 'links'}`}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className={`min-w-0 lg:col-span-8 ${mobileShowEditor ? 'block' : 'hidden lg:block'}`}>
            {selectedDayNote ? (
              <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMobileShowEditor(false)}
                      className="lg:hidden inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>{isUk ? 'Список' : 'List'}</span>
                    </button>
                    <span className="text-xs font-medium text-muted-foreground tabular-nums">
                      {selectedDayNote.date}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleConvertDayNoteToKnowledge(selectedDayNote)}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60"
                    >
                      {isUk ? 'В Базу знань' : 'Convert to Knowledge Note'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        removeDayNote(selectedDayNote.id);
                        setSelectedDayNoteId(null);
                        setMobileShowEditor(false);
                        toast.success(isUk ? 'Видалено' : 'Deleted');
                      }}
                      className="rounded-lg p-1.5 text-rose-600/80 dark:text-rose-400/85 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/12 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={selectedDayNote.title}
                  onChange={e => updateDayNote({ ...selectedDayNote, title: e.target.value })}
                  className="w-full text-lg font-semibold text-foreground bg-transparent focus:outline-none"
                />

                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <NoteLinksSection
                    links={selectedDayNote.links || emptyNoteLinks()}
                    onChange={nextLinks => updateDayNote({ ...selectedDayNote, links: nextLinks })}
                    compact
                  />
                </div>

                <div className="space-y-2">
                  <NoteFormattingToolbar
                    textareaRef={dayTextareaRef}
                    value={selectedDayNote.content}
                    onChange={nextVal => updateDayNote({ ...selectedDayNote, content: nextVal })}
                    viewMode={dayEditorViewMode}
                    onViewModeChange={setDayEditorViewMode}
                    isUk={isUk}
                  />

                  <div
                    className={
                      dayEditorViewMode === 'split'
                        ? 'grid grid-cols-1 lg:grid-cols-2 gap-3'
                        : 'space-y-2'
                    }
                  >
                    {dayEditorViewMode !== 'preview' && (
                      <textarea
                        ref={dayTextareaRef}
                        rows={10}
                        value={selectedDayNote.content}
                        onChange={e => updateDayNote({ ...selectedDayNote, content: e.target.value })}
                        onKeyDown={e =>
                          handleMarkdownKeyDown(
                            e,
                            selectedDayNote.content,
                            nextVal => updateDayNote({ ...selectedDayNote, content: nextVal }),
                            dayTextareaRef.current
                          )
                        }
                        className="w-full rounded-xl border border-border bg-muted/40 p-3.5 text-sm leading-relaxed text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 resize-y"
                      />
                    )}

                    {(dayEditorViewMode === 'preview' || dayEditorViewMode === 'split') && (
                      <div className="rounded-xl border border-border bg-muted/30 p-3.5 min-h-[220px] max-h-[420px] overflow-y-auto">
                        <RichNotePreview
                          content={selectedDayNote.content}
                          onToggleCheckboxLine={lineIdx =>
                            updateDayNote({
                              ...selectedDayNote,
                              content: toggleChecklistLineAt(selectedDayNote.content, lineIdx),
                            })
                          }
                        />
                      </div>
                    )}
                  </div>
                </div>

                {selectedDayNote.highlights && selectedDayNote.highlights.length > 0 && (
                  <div className="rounded-xl bg-muted/50 p-3.5 space-y-1">
                    <p className="text-xs font-semibold text-foreground">
                      {isUk ? 'Ключові моменти' : 'Highlights'}
                    </p>
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {selectedDayNote.highlights.map((hl, i) => (
                        <li key={i}>• {hl}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center shadow-xs">
                <p className="text-sm text-muted-foreground">
                  {isUk ? 'Оберіть або додайте щоденний запис' : 'Select or create a daily note'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      <Modal
        isOpen={Boolean(confirmDeleteNote)}
        onClose={() => setConfirmDeleteNote(null)}
        title={isUk ? 'Видалити нотатку?' : 'Delete note?'}
      >
        {confirmDeleteNote && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {isUk
                ? `Нотатка «${confirmDeleteNote.title || 'Без назви'}» буде видалена назавжди.`
                : `Note "${confirmDeleteNote.title || 'Untitled'}" will be permanently deleted.`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteNote(null)}
                className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  removeNote(confirmDeleteNote.id);
                  setConfirmDeleteNote(null);
                  setSelectedNoteId(null);
                  setMobileShowEditor(false);
                  toast.success(isUk ? 'Нотатку видалено' : 'Note deleted');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-sm font-medium transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                <span>{t('common.delete')}</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* New Day Note modal */}
      <Modal
        isOpen={showNewDayNote}
        onClose={() => setShowNewDayNote(false)}
        title={isUk ? 'Новий щоденний підсумок' : 'New daily note'}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              {isUk ? 'Дата' : 'Date'}
            </label>
            <input
              type="date"
              value={newDayDate}
              onChange={e => setNewDayDate(e.target.value)}
              className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              {isUk ? 'Заголовок' : 'Title'}
            </label>
            <input
              type="text"
              value={newDayTitle}
              onChange={e => setNewDayTitle(e.target.value)}
              placeholder={isUk ? 'Підсумки дня...' : 'Daily reflection...'}
              className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-medium text-muted-foreground">
                {isUk ? 'Зміст' : 'Content'}
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={dayNoteDictation.toggle}
                  disabled={!dayNoteDictation.isSupported}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40 ${
                    dayNoteDictation.isRecording
                      ? 'bg-destructive text-destructive-foreground'
                      : 'bg-accent text-accent-foreground'
                  }`}
                >
                  {dayNoteDictation.isRecording ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                  <span>{dayNoteDictation.isRecording ? (isUk ? 'Стоп' : 'Stop') : (isUk ? 'Диктувати' : 'Dictate')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openStructureDayModal(!newDayContent.trim())}
                  className="inline-flex items-center gap-1 rounded-lg border border-violet-500/30 bg-violet-500/12 text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 px-2.5 py-1 text-xs font-medium transition-colors"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{isUk ? 'ШІ-варіанти оформлення' : 'AI format & setup'}</span>
                </button>
              </div>
            </div>
            {dayNoteDictation.interimText && (
              <p className="mb-1.5 text-xs text-primary-ink italic">
                🎙 {dayNoteDictation.interimText}
              </p>
            )}
            <NoteFormattingToolbar
              textareaRef={newDayTextareaRef}
              value={newDayContent}
              onChange={setNewDayContent}
              viewMode={newDayViewMode}
              onViewModeChange={setNewDayViewMode}
              isUk={isUk}
            />
            {newDayViewMode !== 'preview' ? (
              <textarea
                ref={newDayTextareaRef}
                rows={5}
                value={newDayContent}
                onChange={e => setNewDayContent(e.target.value)}
                onKeyDown={e =>
                  handleMarkdownKeyDown(
                    e,
                    newDayContent,
                    setNewDayContent,
                    newDayTextareaRef.current
                  )
                }
                placeholder={isUk ? 'Що вдалось сьогодні...' : 'What went well today...'}
                className="w-full rounded-xl border border-border bg-card p-3 text-sm text-foreground"
              />
            ) : (
              <div className="rounded-xl border border-border bg-muted/30 p-3 min-h-[120px]">
                <RichNotePreview
                  content={newDayContent}
                  onToggleCheckboxLine={lineIdx =>
                    setNewDayContent(prev => toggleChecklistLineAt(prev, lineIdx))
                  }
                />
              </div>
            )}
          </div>
          <div className="rounded-xl border border-border bg-muted/30 p-3">
            <NoteLinksSection
              links={newDayLinks}
              onChange={setNewDayLinks}
              compact
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                dayNoteDictation.stop();
                setShowNewDayNote(false);
              }}
              className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={() => {
                dayNoteDictation.stop();
                handleCreateDayNote();
              }}
              className="rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2 text-sm font-medium"
            >
              {t('common.save')}
            </button>
          </div>
        </div>
      </Modal>

      <DictateNoteModal
        isOpen={dictateModalOpen}
        onClose={() => setDictateModalOpen(false)}
        mode={dictateModalMode}
        initialText={dictateSeedText}
        autoStartMic={dictateAutoStart}
        onConfirm={handleConfirmStructuredNote}
      />
    </div>
  );
}
