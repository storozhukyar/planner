import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { format } from 'date-fns';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Calendar,
  Check,
  CheckSquare,
  ExternalLink,
  FileText,
  Link2,
  Plus,
  Search,
  Sparkles,
  Square,
  Star,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { EvolutionHint } from '../components/EvolutionHint';
import { Modal } from '../components/Modal';
import { useAppContext, type DayNote } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import {
  NOTE_CATEGORIES,
  emptyNoteLinks,
  type KnowledgeNote,
  type NoteCategory,
  type NoteChecklistItem,
  type NoteExternalLink,
} from '../utils/notes';
import { isModuleEnabled } from '../utils/evolution';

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
    tasks,
    strategicGoals,
    calendarEvents,
    evolution,
  } = useAppContext();
  const { language, dateLocale, t } = useLanguage();
  const navigate = useNavigate();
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
  const [tagInput, setTagInput] = useState('');
  const [checklistInput, setChecklistInput] = useState('');
  const [linkLabelInput, setLinkLabelInput] = useState('');
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [showLinkPicker, setShowLinkPicker] = useState(false);
  const [linkPickerTab, setLinkPickerTab] = useState<'goals' | 'steps' | 'tasks' | 'events'>('goals');
  const [linkPickerSearch, setLinkPickerSearch] = useState('');
  const [confirmDeleteNote, setConfirmDeleteNote] = useState<KnowledgeNote | null>(null);

  // Daily summary new/edit modal
  const [showNewDayNote, setShowNewDayNote] = useState(false);
  const [newDayTitle, setNewDayTitle] = useState('');
  const [newDayContent, setNewDayContent] = useState('');
  const [newDayDate, setNewDayDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));

  const categoryLabels = isUk ? CATEGORY_LABELS_UK : CATEGORY_LABELS_EN;
  const goalsEnabled = isModuleEnabled(evolution, 'goals');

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

  // Flattened goal steps for linking
  const allGoalSteps = useMemo(
    () =>
      strategicGoals.flatMap(g =>
        g.steps.map(s => ({
          id: s.id,
          title: s.title,
          goalTitle: g.title,
          goalId: g.id,
        }))
      ),
    [strategicGoals]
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

  const toggleEntityLink = (kind: 'goalIds' | 'stepIds' | 'taskIds' | 'eventIds', id: number) => {
    if (!selectedNote) return;
    const curr = selectedNote.links[kind];
    const next = curr.includes(id) ? curr.filter(x => x !== id) : [...curr, id];
    patchSelectedNote({
      links: {
        ...selectedNote.links,
        [kind]: next,
      },
    });
  };

  const insertContentTemplate = (snippet: string) => {
    if (!selectedNote) return;
    const sep = selectedNote.content && !selectedNote.content.endsWith('\n') ? '\n\n' : '';
    patchSelectedNote({ content: `${selectedNote.content}${sep}${snippet}` });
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
      links: emptyNoteLinks(),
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
    const created = addDayNote({
      date: newDayDate,
      title: newDayTitle.trim() || (isUk ? `Нотатка за ${newDayDate}` : `Note for ${newDayDate}`),
      content: newDayContent.trim(),
      source: 'manual',
    });
    setShowNewDayNote(false);
    setNewDayTitle('');
    setNewDayContent('');
    setSelectedDayNoteId(created.id);
    setMobileShowEditor(true);
    toast.success(isUk ? 'Щоденну нотатку збережено' : 'Daily note saved');
  };

  const countTotalLinks = (n: KnowledgeNote) =>
    n.links.goalIds.length + n.links.stepIds.length + n.links.taskIds.length + n.links.eventIds.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('nav.notes')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isUk
              ? 'Структуровані нотатки, ідеї, чеклісти та зв’язки з задачами і цілями'
              : 'Structured notes, ideas, checklists, and links to tasks and goals'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('knowledge')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                activeTab === 'knowledge'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {isUk ? `База знань (${notes.filter(n => !n.isArchived).length})` : `Knowledge (${notes.filter(n => !n.isArchived).length})`}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('daily')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                activeTab === 'daily'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {isUk ? `Підсумки дня (${dayNotes.length})` : `Daily notes (${dayNotes.length})`}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (activeTab === 'knowledge') handleCreateNote();
              else setShowNewDayNote(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>{isUk ? 'Нова нотатка' : 'New note'}</span>
          </button>
        </div>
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
            className={`lg:col-span-4 space-y-3 ${
              mobileShowEditor ? 'hidden lg:block' : 'block'
            }`}
          >
            {/* Search */}
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={isUk ? 'Пошук по заголовках, тексту, тегах...' : 'Search titles, text, tags...'}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            {/* Scope + Category + Tag controls */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2.5">
              <div className="flex items-center gap-1 text-xs">
                {(['active', 'favorites', 'archived'] as const).map(scope => (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => setFilterScope(scope)}
                    className={`flex-1 py-1.5 px-2 rounded-lg font-medium whitespace-nowrap transition-colors ${
                      filterScope === scope
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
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

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={categoryFilter}
                  onChange={e => setCategoryFilter(e.target.value as NoteCategory | 'all')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 focus:outline-none"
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
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 focus:outline-none"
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
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 focus:outline-none"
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
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {filteredNotes.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <FileText className="h-7 w-7 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {isUk ? 'Нотаток поки немає' : 'No notes match this filter'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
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
                          ? 'bg-blue-50/70 dark:bg-blue-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`text-sm font-medium line-clamp-1 ${
                            isActive
                              ? 'text-blue-700 dark:text-blue-300'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {note.title || (isUk ? 'Без назви' : 'Untitled')}
                        </p>
                        {note.isFavorite && (
                          <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500 shrink-0 mt-0.5" />
                        )}
                      </div>

                      {note.content && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {note.content}
                        </p>
                      )}

                      <p className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums truncate">
                        {categoryLabels[note.category]}
                        {' · '}
                        {format(new Date(note.updatedAt), 'd MMM', { locale: dateLocale })}
                        {note.tags.length > 0 && ` · ${note.tags.slice(0, 2).map(tg => `#${tg}`).join(' ')}`}
                        {note.checklist.length > 0 && ` · ${checklistDone}/${note.checklist.length}`}
                        {linksTotal > 0
                          ? ` · ${linksTotal} ${isUk ? 'зв.' : 'links'}`
                          : ` · ${isUk ? 'Окрема нотатка' : 'Standalone'}`}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Editor Workspace */}
          <div
            className={`lg:col-span-8 ${
              mobileShowEditor ? 'block' : 'hidden lg:block'
            }`}
          >
            {selectedNote ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5">
                {/* Editor Top Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMobileShowEditor(false)}
                      className="lg:hidden inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>{isUk ? 'Список' : 'List'}</span>
                    </button>

                    <select
                      value={selectedNote.category}
                      onChange={e => patchSelectedNote({ category: e.target.value as NoteCategory })}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
                    >
                      {NOTE_CATEGORIES.map(cat => (
                        <option key={cat} value={cat}>
                          {categoryLabels[cat]}
                        </option>
                      ))}
                    </select>

                    <span className="text-xs text-slate-400 dark:text-slate-500 tabular-nums hidden sm:inline">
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
                          ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/30'
                          : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200'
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
                      className="rounded-lg p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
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
                      className="rounded-lg p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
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
                  className="w-full text-xl font-semibold text-slate-900 dark:text-slate-100 bg-transparent placeholder:text-slate-400 focus:outline-none"
                />

                {/* Tags row */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {selectedNote.tags.map(tag => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-medium"
                    >
                      <span>#{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        aria-label={`Remove ${tag}`}
                        className="text-slate-400 hover:text-red-500"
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
                      className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {/* Quick Formatting Snippets */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      insertContentTemplate(
                        isUk
                          ? '### Контекст\n\n### Аргументи та варіанти\n- \n\n### Прийняте рішення\n'
                          : '### Context\n\n### Options\n- \n\n### Decision\n'
                      )
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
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
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    {isUk ? '+ Нотатка зустрічі' : '+ Meeting notes'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertContentTemplate('| Колона 1 | Колона 2 |\n| --- | --- |\n| ... | ... |')
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    {isUk ? '+ Таблиця' : '+ Table'}
                  </button>
                </div>

                {/* Main Content */}
                <textarea
                  rows={10}
                  value={selectedNote.content}
                  onChange={e => patchSelectedNote({ content: e.target.value })}
                  placeholder={
                    isUk
                      ? 'Записуйте ідеї, конспекти, рішення або робочі матеріали...'
                      : 'Write ideas, briefs, decisions, or reference materials...'
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3.5 text-sm leading-relaxed text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 resize-y"
                />

                {/* Interactive Checklist */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <CheckSquare className="h-3.5 w-3.5" />
                      <span>{isUk ? 'Чекліст всередині нотатки' : 'Checklist'}</span>
                    </h3>
                    {selectedNote.checklist.length > 0 && (
                      <span className="text-xs text-slate-400 tabular-nums">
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
                            className="text-slate-500 hover:text-blue-600 dark:text-slate-400 shrink-0"
                          >
                            {item.done ? (
                              <CheckSquare className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                            ) : (
                              <Square className="h-4 w-4" />
                            )}
                          </button>
                          <span
                            className={`flex-1 text-sm ${
                              item.done
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {item.text}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveChecklistItem(item.id)}
                            className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition-opacity"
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
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddChecklistItem}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {isUk ? 'Додати' : 'Add'}
                    </button>
                  </div>
                </div>

                {/* External Links */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>{isUk ? 'Зовнішні матеріали та посилання' : 'External references'}</span>
                  </h3>

                  {selectedNote.externalLinks.length > 0 && (
                    <div className="space-y-1.5">
                      {selectedNote.externalLinks.map((lnk, idx) => (
                        <div
                          key={`${lnk.url}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-1.5 text-xs"
                        >
                          <a
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:underline truncate"
                          >
                            <ExternalLink className="h-3 w-3 shrink-0" />
                            <span className="truncate">{lnk.label}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleRemoveExternalLink(idx)}
                            className="text-slate-400 hover:text-red-500 shrink-0"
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
                      className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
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
                      className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddExternalLink}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {isUk ? 'Прикріпити' : 'Attach'}
                    </button>
                  </div>
                </div>

                {/* System Context Links (Goals, Steps, Tasks, Events) */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Link2 className="h-3.5 w-3.5" />
                      <span>{isUk ? 'Зв’язки в системі NEXOS' : 'Linked system items'}</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowLinkPicker(prev => !prev)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{showLinkPicker ? (isUk ? 'Згорнути' : 'Close') : (isUk ? 'Прив’язати' : 'Link item')}</span>
                    </button>
                  </div>

                  {/* Linked chips (interactive removal / click-through) */}
                  {countTotalLinks(selectedNote) === 0 ? (
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      {isUk
                        ? 'Це окрема (самостійна) нотатка. За потреби прив’яжіть її до цілі, плану/події або задачі.'
                        : 'This is a standalone note. You can optionally link it to a goal, plan/event, or task.'}
                    </p>
                  ) : (
                    <div className="space-y-1.5 text-xs">
                      {selectedNote.links.goalIds.map(gId => {
                        const g = strategicGoals.find(x => x.id === gId);
                        if (!g) return null;
                        return (
                          <div key={`g-${gId}`} className="flex items-center justify-between gap-2 py-1">
                            <button
                              type="button"
                              onClick={() => navigate('/strategy')}
                              className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 truncate"
                            >
                              <Target className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                              <span className="truncate">{isUk ? 'Ціль' : 'Goal'}: {g.title}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleEntityLink('goalIds', gId)}
                              className="text-slate-400 hover:text-red-500 shrink-0"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}

                      {selectedNote.links.stepIds.map(sId => {
                        const st = allGoalSteps.find(x => x.id === sId);
                        if (!st) return null;
                        return (
                          <div key={`s-${sId}`} className="flex items-center justify-between gap-2 py-1">
                            <button
                              type="button"
                              onClick={() => navigate('/strategy')}
                              className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 truncate"
                            >
                              <Target className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{st.goalTitle} → {st.title}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleEntityLink('stepIds', sId)}
                              className="text-slate-400 hover:text-red-500 shrink-0"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}

                      {selectedNote.links.taskIds.map(tId => {
                        const tk = tasks.find(x => x.id === tId);
                        if (!tk) return null;
                        return (
                          <div key={`t-${tId}`} className="flex items-center justify-between gap-2 py-1">
                            <button
                              type="button"
                              onClick={() => navigate(tk.date ? '/planner' : '/planner?tab=inbox')}
                              className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 truncate"
                            >
                              <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              <span className="truncate">
                                {isUk ? 'Задача' : 'Task'}: {tk.title} {tk.date ? `(${tk.date})` : '(Inbox)'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleEntityLink('taskIds', tId)}
                              className="text-slate-400 hover:text-red-500 shrink-0"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}

                      {selectedNote.links.eventIds.map(eId => {
                        const ev = calendarEvents.find(x => x.id === eId);
                        if (!ev) return null;
                        return (
                          <div key={`e-${eId}`} className="flex items-center justify-between gap-2 py-1">
                            <button
                              type="button"
                              onClick={() => navigate('/planner')}
                              className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 truncate"
                            >
                              <Calendar className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                              <span className="truncate">
                                {isUk ? 'План / Подія' : 'Plan / Event'}: {ev.title} ({ev.date})
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleEntityLink('eventIds', eId)}
                              className="text-slate-400 hover:text-red-500 shrink-0"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Inline Link Picker */}
                  {showLinkPicker && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-1 text-xs">
                        {goalsEnabled && (
                          <>
                            <button
                              type="button"
                              onClick={() => setLinkPickerTab('goals')}
                              className={`px-2.5 py-1 rounded-lg font-medium ${
                                linkPickerTab === 'goals'
                                  ? 'bg-blue-600 text-white'
                                  : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                              }`}
                            >
                              {isUk ? 'Цілі' : 'Goals'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setLinkPickerTab('steps')}
                              className={`px-2.5 py-1 rounded-lg font-medium ${
                                linkPickerTab === 'steps'
                                  ? 'bg-blue-600 text-white'
                                  : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                              }`}
                            >
                              {isUk ? 'Кроки цілей' : 'Steps'}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setLinkPickerTab('tasks')}
                          className={`px-2.5 py-1 rounded-lg font-medium ${
                            linkPickerTab === 'tasks'
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                          }`}
                        >
                          {isUk ? 'Задачі' : 'Tasks'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setLinkPickerTab('events')}
                          className={`px-2.5 py-1 rounded-lg font-medium ${
                            linkPickerTab === 'events'
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                          }`}
                        >
                          {isUk ? 'Плани / Події' : 'Plans / Events'}
                        </button>
                      </div>

                      <input
                        type="text"
                        value={linkPickerSearch}
                        onChange={e => setLinkPickerSearch(e.target.value)}
                        placeholder={isUk ? 'Фільтрувати список...' : 'Filter items...'}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none"
                      />

                      <div className="max-h-44 overflow-y-auto space-y-1">
                        {linkPickerTab === 'goals' &&
                          strategicGoals
                            .filter(g => g.title.toLowerCase().includes(linkPickerSearch.trim().toLowerCase()))
                            .map(g => {
                              const linked = selectedNote.links.goalIds.includes(g.id);
                              return (
                                <button
                                  key={g.id}
                                  type="button"
                                  onClick={() => toggleEntityLink('goalIds', g.id)}
                                  className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left hover:bg-white dark:hover:bg-slate-800"
                                >
                                  <span className="truncate text-slate-800 dark:text-slate-200">{g.title}</span>
                                  {linked && <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />}
                                </button>
                              );
                            })}

                        {linkPickerTab === 'steps' &&
                          allGoalSteps
                            .filter(st =>
                              `${st.goalTitle} ${st.title}`.toLowerCase().includes(linkPickerSearch.trim().toLowerCase())
                            )
                            .map(st => {
                              const linked = selectedNote.links.stepIds.includes(st.id);
                              return (
                                <button
                                  key={st.id}
                                  type="button"
                                  onClick={() => toggleEntityLink('stepIds', st.id)}
                                  className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left hover:bg-white dark:hover:bg-slate-800"
                                >
                                  <span className="truncate text-slate-800 dark:text-slate-200">
                                    {st.goalTitle} → {st.title}
                                  </span>
                                  {linked && <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />}
                                </button>
                              );
                            })}

                        {linkPickerTab === 'tasks' &&
                          tasks
                            .filter(tk => tk.title.toLowerCase().includes(linkPickerSearch.trim().toLowerCase()))
                            .slice(0, 30)
                            .map(tk => {
                              const linked = selectedNote.links.taskIds.includes(tk.id);
                              return (
                                <button
                                  key={tk.id}
                                  type="button"
                                  onClick={() => toggleEntityLink('taskIds', tk.id)}
                                  className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left hover:bg-white dark:hover:bg-slate-800"
                                >
                                  <span className="truncate text-slate-800 dark:text-slate-200">
                                    {tk.title} {tk.date ? `· ${tk.date}` : '· Inbox'}
                                  </span>
                                  {linked && <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />}
                                </button>
                              );
                            })}

                        {linkPickerTab === 'events' &&
                          calendarEvents
                            .filter(ev => ev.title.toLowerCase().includes(linkPickerSearch.trim().toLowerCase()))
                            .slice(0, 30)
                            .map(ev => {
                              const linked = selectedNote.links.eventIds.includes(ev.id);
                              return (
                                <button
                                  key={ev.id}
                                  type="button"
                                  onClick={() => toggleEntityLink('eventIds', ev.id)}
                                  className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left hover:bg-white dark:hover:bg-slate-800"
                                >
                                  <span className="truncate text-slate-800 dark:text-slate-200">
                                    {ev.title} · {ev.date}
                                  </span>
                                  {linked && <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />}
                                </button>
                              );
                            })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-16 text-center">
                <FileText className="h-8 w-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {isUk ? 'Оберіть нотатку або створіть нову' : 'Select a note or create a new one'}
                </p>
                <button
                  type="button"
                  onClick={handleCreateNote}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-xs font-medium transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isUk ? 'Створити нотатку' : 'Create note'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Daily Summaries Tab (DayNote legacy + AI summaries) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className={`lg:col-span-4 space-y-3 ${mobileShowEditor ? 'hidden lg:block' : 'block'}`}>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={isUk ? 'Пошук по підсумках дня...' : 'Search daily notes...'}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {filteredDayNotes.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <Sparkles className="h-7 w-7 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {isUk ? 'Підсумків дня поки немає' : 'No daily notes yet'}
                  </p>
                </div>
              ) : (
                filteredDayNotes.map(dn => {
                  const isActive = selectedDayNote?.id === dn.id;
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
                          ? 'bg-blue-50/70 dark:bg-blue-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                        {dn.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {dn.content}
                      </p>
                      <p className="mt-1.5 text-[11px] text-slate-400 tabular-nums">
                        {dn.date}
                        {' · '}
                        {dn.source === 'ai-summary'
                          ? 'AI'
                          : dn.source === 'photo-note'
                          ? (isUk ? 'Фото' : 'Photo')
                          : (isUk ? 'Вручну' : 'Manual')}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className={`lg:col-span-8 ${mobileShowEditor ? 'block' : 'hidden lg:block'}`}>
            {selectedDayNote ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMobileShowEditor(false)}
                      className="lg:hidden inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>{isUk ? 'Список' : 'List'}</span>
                    </button>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      {selectedDayNote.date}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleConvertDayNoteToKnowledge(selectedDayNote)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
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
                      className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={selectedDayNote.title}
                  onChange={e => updateDayNote({ ...selectedDayNote, title: e.target.value })}
                  className="w-full text-lg font-semibold text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none"
                />

                <textarea
                  rows={10}
                  value={selectedDayNote.content}
                  onChange={e => updateDayNote({ ...selectedDayNote, content: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3.5 text-sm leading-relaxed text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30 resize-y"
                />

                {selectedDayNote.highlights && selectedDayNote.highlights.length > 0 && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3.5 space-y-1">
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {isUk ? 'Ключові моменти' : 'Highlights'}
                    </p>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                      {selectedDayNote.highlights.map((hl, i) => (
                        <li key={i}>• {hl}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-16 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">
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
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {isUk
                ? `Нотатка «${confirmDeleteNote.title || 'Без назви'}» буде видалена назавжди.`
                : `Note "${confirmDeleteNote.title || 'Untitled'}" will be permanently deleted.`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteNote(null)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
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
                className="rounded-xl bg-red-600 hover:bg-red-700 text-white px-4 py-2 text-sm font-medium"
              >
                {t('common.delete')}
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
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {isUk ? 'Дата' : 'Date'}
            </label>
            <input
              type="date"
              value={newDayDate}
              onChange={e => setNewDayDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {isUk ? 'Заголовок' : 'Title'}
            </label>
            <input
              type="text"
              value={newDayTitle}
              onChange={e => setNewDayTitle(e.target.value)}
              placeholder={isUk ? 'Підсумки дня...' : 'Daily reflection...'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {isUk ? 'Зміст' : 'Content'}
            </label>
            <textarea
              rows={5}
              value={newDayContent}
              onChange={e => setNewDayContent(e.target.value)}
              placeholder={isUk ? 'Що вдалось сьогодні...' : 'What went well today...'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewDayNote(false)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={handleCreateDayNote}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium"
            >
              {t('common.save')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
