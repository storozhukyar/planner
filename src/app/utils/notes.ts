export type NoteCategory =
  | 'quick'
  | 'work'
  | 'idea'
  | 'research'
  | 'meeting'
  | 'decision'
  | 'reference';

export interface NoteChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface NoteExternalLink {
  label: string;
  url: string;
}

export interface NoteLinks {
  goalIds: number[];
  stepIds: number[];
  taskIds: number[];
  eventIds: number[];
}

export interface KnowledgeNote {
  id: number;
  title: string;
  content: string;
  category: NoteCategory;
  tags: string[];
  isFavorite: boolean;
  isArchived: boolean;
  links: NoteLinks;
  checklist: NoteChecklistItem[];
  externalLinks: NoteExternalLink[];
  createdAt: string;
  updatedAt: string;
}

export const NOTE_CATEGORIES: NoteCategory[] = [
  'quick',
  'work',
  'idea',
  'research',
  'meeting',
  'decision',
  'reference',
];

export function emptyNoteLinks(): NoteLinks {
  return {
    goalIds: [],
    stepIds: [],
    taskIds: [],
    eventIds: [],
  };
}

export function normalizeNote(raw: Partial<KnowledgeNote> & { id: number }): KnowledgeNote {
  const now = new Date().toISOString();
  return {
    id: raw.id,
    title: typeof raw.title === 'string' ? raw.title : '',
    content: typeof raw.content === 'string' ? raw.content : '',
    category: raw.category && NOTE_CATEGORIES.includes(raw.category) ? raw.category : 'quick',
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0) : [],
    isFavorite: Boolean(raw.isFavorite),
    isArchived: Boolean(raw.isArchived),
    links: {
      goalIds: Array.isArray(raw.links?.goalIds) ? raw.links!.goalIds : [],
      stepIds: Array.isArray(raw.links?.stepIds) ? raw.links!.stepIds : [],
      taskIds: Array.isArray(raw.links?.taskIds) ? raw.links!.taskIds : [],
      eventIds: Array.isArray(raw.links?.eventIds) ? raw.links!.eventIds : [],
    },
    checklist: Array.isArray(raw.checklist)
      ? raw.checklist.filter(item => item && typeof item.text === 'string')
      : [],
    externalLinks: Array.isArray(raw.externalLinks)
      ? raw.externalLinks.filter(l => l && typeof l.url === 'string' && /^(https?:\/\/|mailto:)/i.test(l.url.trim()))
      : [],
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
  };
}

export function getNotesForGoal(notes: KnowledgeNote[], goalId: number): KnowledgeNote[] {
  return notes.filter(n => !n.isArchived && n.links.goalIds.includes(goalId));
}

export function getNotesForStep(notes: KnowledgeNote[], stepId: number): KnowledgeNote[] {
  return notes.filter(n => !n.isArchived && n.links.stepIds.includes(stepId));
}

export function getNotesForTask(notes: KnowledgeNote[], taskId: number): KnowledgeNote[] {
  return notes.filter(n => !n.isArchived && n.links.taskIds.includes(taskId));
}

export function getNotesForEvent(notes: KnowledgeNote[], eventId: number): KnowledgeNote[] {
  return notes.filter(n => !n.isArchived && n.links.eventIds.includes(eventId));
}
