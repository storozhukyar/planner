import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckSquare,
  FileText,
  Landmark,
  Loader2,
  MessageCircleQuestion,
  Plus,
  Repeat2,
  Send,
  Sparkles,
  Target,
  Trash2,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { AiErrorCallout } from './AiErrorCallout';
import { newId, useAppContext } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import {
  runGuidedCoPlan,
  type CoPlanDraft,
  type CoPlanDraftBudgetSuggestion,
  type CoPlanDraftEvent,
  type CoPlanDraftGoal,
  type CoPlanDraftHabit,
  type CoPlanDraftNote,
  type CoPlanDraftSavingsGoal,
  type CoPlanDraftTask,
  type CoPlanFocusArea,
  type CoPlanQuestion,
} from '../ai/nexosAi';
import { toDateStr } from '../utils/date';
import { emptyNoteLinks } from '../utils/notes';

interface GuidedCoPlannerTabProps {
  initialFocus?: CoPlanFocusArea;
  seedPrompt?: string;
  onClose: () => void;
}

const FOCUS_OPTIONS_UK: { id: CoPlanFocusArea; label: string; hint: string }[] = [
  { id: 'general', label: 'Комплексний план', hint: 'Цілі, задачі, події, звички й фінанси разом' },
  { id: 'goal', label: 'Ціль і кроки', hint: 'Розкласти велику ціль на етапи й задачі' },
  { id: 'task', label: 'Задачі', hint: 'Сформувати реальний список задач на день або в Inbox' },
  { id: 'plan', label: 'Розклад / План', hint: 'Події й тайм-блоки на дні тижня' },
  { id: 'habit', label: 'Звички', hint: 'Гнучкий ритм без вигорання' },
  { id: 'finance', label: 'Фінанси й резерв', hint: 'Бюджетні ліміти та фінансові резерви' },
];

const FOCUS_OPTIONS_EN: { id: CoPlanFocusArea; label: string; hint: string }[] = [
  { id: 'general', label: 'Holistic plan', hint: 'Goals, tasks, events, habits, and finance together' },
  { id: 'goal', label: 'Goal & steps', hint: 'Break a goal into stages and next actions' },
  { id: 'task', label: 'Tasks', hint: 'Build realistic dated or Inbox tasks' },
  { id: 'plan', label: 'Schedule / Plan', hint: 'Time-blocks and calendar commitments' },
  { id: 'habit', label: 'Habits', hint: 'Flexible sustainable rhythm' },
  { id: 'finance', label: 'Finance & reserves', hint: 'Monthly limits and reserve targets' },
];

const EMPTY_DRAFT: CoPlanDraft = {
  goals: [],
  tasks: [],
  events: [],
  habits: [],
  notes: [],
  savingsGoals: [],
  budgetSuggestions: [],
};

export function GuidedCoPlannerTab({
  initialFocus = 'general',
  seedPrompt = '',
  onClose,
}: GuidedCoPlannerTabProps) {
  const {
    userProfile,
    aiPrivacy,
    tasks,
    strategicGoals,
    habits,
    notes,
    calendarEvents,
    budgetCategories,
    savingsGoals,
    addStrategicGoal,
    addTask,
    addCalendarEvent,
    addHabit,
    addNote,
    addSavingsGoal,
    ensureBudgetCategory,
    updateBudgetCategory,
    activateEvolutionModule,
  } = useAppContext();
  const { language } = useLanguage();
  const isUk = language === 'uk';
  const todayStr = toDateStr();

  const [focusArea, setFocusArea] = useState<CoPlanFocusArea>(initialFocus);
  const [step, setStep] = useState<'idea' | 'questions' | 'vision'>('idea');
  const [initialIdea, setInitialIdea] = useState(seedPrompt);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const [assistantMessage, setAssistantMessage] = useState('');
  const [questions, setQuestions] = useState<CoPlanQuestion[]>([]);
  const [answersById, setAnswersById] = useState<Record<string, string>>({});

  const [visionSummary, setVisionSummary] = useState('');
  const [draft, setDraft] = useState<CoPlanDraft>(EMPTY_DRAFT);
  const [checkedKeys, setCheckedKeys] = useState<Record<string, boolean>>({});
  const [history, setHistory] = useState<{ role: 'user' | 'ai'; text: string }[]>([]);
  const [refinementText, setRefinementText] = useState('');

  useEffect(() => {
    setFocusArea(initialFocus);
    if (seedPrompt) setInitialIdea(seedPrompt);
  }, [initialFocus, seedPrompt]);

  const focusList = isUk ? FOCUS_OPTIONS_UK : FOCUS_OPTIONS_EN;

  const initChecksForDraft = (d: CoPlanDraft) => {
    const next: Record<string, boolean> = {};
    d.goals.forEach((_, i) => { next[`goal-${i}`] = true; });
    d.tasks.forEach((_, i) => { next[`task-${i}`] = true; });
    d.events.forEach((_, i) => { next[`event-${i}`] = true; });
    d.habits.forEach((_, i) => { next[`habit-${i}`] = true; });
    d.notes.forEach((_, i) => { next[`note-${i}`] = true; });
    d.savingsGoals.forEach((_, i) => { next[`sav-${i}`] = true; });
    d.budgetSuggestions.forEach((_, i) => { next[`bud-${i}`] = true; });
    setCheckedKeys(next);
  };

  const applyServerResponse = (
    res: Awaited<ReturnType<typeof runGuidedCoPlan>>,
    userTurnText: string
  ) => {
    setAssistantMessage(res.assistantMessage || '');
    setHistory(prev => [
      ...prev,
      ...(userTurnText ? [{ role: 'user' as const, text: userTurnText }] : []),
      ...(res.assistantMessage ? [{ role: 'ai' as const, text: res.assistantMessage }] : []),
    ]);

    if (res.phase === 'questions' && res.questions.length > 0) {
      setQuestions(res.questions);
      const initialAns: Record<string, string> = {};
      res.questions.forEach(q => { initialAns[q.id] = ''; });
      setAnswersById(initialAns);
      setStep('questions');
    } else {
      setVisionSummary(res.visionSummary || '');
      const normalizedDraft: CoPlanDraft = {
        goals: res.draft?.goals || [],
        tasks: res.draft?.tasks || [],
        events: res.draft?.events || [],
        habits: res.draft?.habits || [],
        notes: res.draft?.notes || [],
        savingsGoals: res.draft?.savingsGoals || [],
        budgetSuggestions: res.draft?.budgetSuggestions || [],
      };
      setDraft(normalizedDraft);
      initChecksForDraft(normalizedDraft);
      setStep('vision');
    }
  };

  const handleStartQuestions = async (skipQuestions = false) => {
    const clean = initialIdea.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const targetPhase = skipQuestions ? 'vision' : 'questions';
      const res = await runGuidedCoPlan({
        focusArea,
        phase: targetPhase,
        initialIdea: clean,
        aiPrivacy,
        todayStr,
        weeklyWorkHours: userProfile.weeklyWorkHours,
        tasks,
        strategicGoals,
        habits,
        knowledgeNotes: notes,
        budgetCategories,
        savingsGoals,
      });
      applyServerResponse(res, clean);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAnswers = async () => {
    setLoading(true);
    setError(null);
    const qaList = questions.map(q => ({
      question: q.question,
      answer: (answersById[q.id] || '').trim() || (isUk ? 'На розсуд системи' : 'Use sensible defaults'),
    }));
    const summaryLine = qaList.map(x => `${x.question} -> ${x.answer}`).join(' | ');
    try {
      const res = await runGuidedCoPlan({
        focusArea,
        phase: 'vision',
        initialIdea: initialIdea.trim(),
        questionAnswers: qaList,
        conversationHistory: history,
        aiPrivacy,
        todayStr,
        weeklyWorkHours: userProfile.weeklyWorkHours,
        tasks,
        strategicGoals,
        habits,
        knowledgeNotes: notes,
        budgetCategories,
        savingsGoals,
      });
      applyServerResponse(res, summaryLine);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRefineVision = async () => {
    const msg = refinementText.trim();
    if (!msg) return;
    setLoading(true);
    setError(null);
    const qaList = questions.map(q => ({
      question: q.question,
      answer: (answersById[q.id] || '').trim(),
    }));
    try {
      const res = await runGuidedCoPlan({
        focusArea,
        phase: 'refine',
        initialIdea: initialIdea.trim(),
        questionAnswers: qaList,
        refinementMessage: msg,
        currentDraft: { visionSummary, draft },
        conversationHistory: history,
        aiPrivacy,
        todayStr,
        weeklyWorkHours: userProfile.weeklyWorkHours,
        tasks,
        strategicGoals,
        habits,
        knowledgeNotes: notes,
        budgetCategories,
        savingsGoals,
      });
      setRefinementText('');
      applyServerResponse(res, msg);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleOptionForQuestion = (qId: string, optionText: string) => {
    setAnswersById(prev => {
      const current = (prev[qId] || '').trim();
      if (!current) return { ...prev, [qId]: optionText };
      if (current === optionText) return { ...prev, [qId]: '' };
      if (current.includes(optionText)) return prev;
      return { ...prev, [qId]: `${current}, ${optionText}` };
    });
  };

  const patchGoal = (idx: number, patch: Partial<CoPlanDraftGoal>) =>
    setDraft(d => ({ ...d, goals: d.goals.map((g, i) => (i === idx ? { ...g, ...patch } : g)) }));
  const patchTask = (idx: number, patch: Partial<CoPlanDraftTask>) =>
    setDraft(d => ({ ...d, tasks: d.tasks.map((t, i) => (i === idx ? { ...t, ...patch } : t)) }));
  const patchEvent = (idx: number, patch: Partial<CoPlanDraftEvent>) =>
    setDraft(d => ({ ...d, events: d.events.map((e, i) => (i === idx ? { ...e, ...patch } : e)) }));
  const patchHabit = (idx: number, patch: Partial<CoPlanDraftHabit>) =>
    setDraft(d => ({ ...d, habits: d.habits.map((h, i) => (i === idx ? { ...h, ...patch } : h)) }));
  const patchNote = (idx: number, patch: Partial<CoPlanDraftNote>) =>
    setDraft(d => ({ ...d, notes: d.notes.map((n, i) => (i === idx ? { ...n, ...patch } : n)) }));
  const patchSaving = (idx: number, patch: Partial<CoPlanDraftSavingsGoal>) =>
    setDraft(d => ({ ...d, savingsGoals: d.savingsGoals.map((s, i) => (i === idx ? { ...s, ...patch } : s)) }));
  const patchBudget = (idx: number, patch: Partial<CoPlanDraftBudgetSuggestion>) =>
    setDraft(d => ({ ...d, budgetSuggestions: d.budgetSuggestions.map((b, i) => (i === idx ? { ...b, ...patch } : b)) }));

  const handleApplyToSystem = () => {
    const goalIdByTitle = new Map<string, number>();
    strategicGoals.forEach(g => goalIdByTitle.set(g.title.trim().toLowerCase(), g.id));
    const taskIdByTitle = new Map<string, number>();
    tasks.forEach(t => taskIdByTitle.set(t.title.trim().toLowerCase(), t.id));
    const eventIdByTitle = new Map<string, number>();
    calendarEvents.forEach(ev => eventIdByTitle.set(ev.title.trim().toLowerCase(), ev.id));

    let savedCount = 0;

    // 1. Goals
    draft.goals.forEach((g, idx) => {
      if (!checkedKeys[`goal-${idx}`] || !g.title.trim()) return;
      activateEvolutionModule('goals');
      const created = addStrategicGoal({
        title: g.title.trim(),
        lifeAreaId: g.lifeAreaId || 'personal_growth',
        deadline: g.deadline || '',
        nextAction: g.nextAction || '',
        status: 'active',
        steps: (g.steps || []).map(st => ({
          id: newId(),
          title: st.title,
          progress: 0,
          done: false,
          deadline: st.deadline || '',
          comment: st.comment || '',
        })),
      });
      goalIdByTitle.set(created.title.trim().toLowerCase(), created.id);
      savedCount += 1;
    });

    // 2. Tasks
    draft.tasks.forEach((tk, idx) => {
      if (!checkedKeys[`task-${idx}`] || !tk.title.trim()) return;
      const goalMatch = tk.linkToGoalTitle
        ? goalIdByTitle.get(tk.linkToGoalTitle.trim().toLowerCase())
        : undefined;
      const created = addTask({
        title: tk.title.trim(),
        desc: tk.desc || '',
        date: tk.date || '',
        time: tk.time || undefined,
        duration: Math.max(15, Number(tk.duration) || 30),
        priority: tk.priority || 'Medium',
        completed: false,
        progress: 0,
        goalId: goalMatch,
      });
      taskIdByTitle.set(created.title.trim().toLowerCase(), created.id);
      savedCount += 1;
    });

    // 3. Calendar Plans / Events
    draft.events.forEach((ev, idx) => {
      if (!checkedKeys[`event-${idx}`] || !ev.title.trim()) return;
      const created = addCalendarEvent({
        title: ev.title.trim(),
        date: ev.date || todayStr,
        time: ev.time || '10:00',
        endTime: ev.endTime || undefined,
        description: ev.description || '',
        color: 'blue',
      });
      eventIdByTitle.set(created.title.trim().toLowerCase(), created.id);
      savedCount += 1;
    });

    // 4. Habits
    draft.habits.forEach((hb, idx) => {
      if (!checkedKeys[`habit-${idx}`] || !hb.name.trim()) return;
      activateEvolutionModule('habits');
      const goalMatch = hb.linkToGoalTitle
        ? goalIdByTitle.get(hb.linkToGoalTitle.trim().toLowerCase())
        : undefined;
      addHabit(hb.name.trim(), hb.icon || '✨', {
        scheduleType: hb.scheduleType || 'daily',
        weeklyTarget: hb.scheduleType === 'weekly_target' ? Math.max(1, Number(hb.weeklyTarget) || 3) : undefined,
        daysOfWeek: hb.scheduleType === 'selected_days' ? (hb.daysOfWeek?.length ? hb.daysOfWeek : [1, 3, 5]) : undefined,
        linkedGoalId: goalMatch,
      });
      savedCount += 1;
    });

    // 5. Financial Reserves & Category Limits
    draft.savingsGoals.forEach((sg, idx) => {
      if (!checkedKeys[`sav-${idx}`] || !sg.title.trim() || !(sg.target > 0)) return;
      activateEvolutionModule('finance');
      addSavingsGoal({
        title: sg.title.trim(),
        current: 0,
        target: Math.round(sg.target),
        icon: '🎯',
        color: 'blue',
        kind: 'reserve',
        scope: 'personal',
      });
      savedCount += 1;
    });

    draft.budgetSuggestions.forEach((bs, idx) => {
      if (!checkedKeys[`bud-${idx}`] || !bs.categoryName.trim()) return;
      activateEvolutionModule('finance');
      const existing = budgetCategories.find(
        c => c.name.trim().toLowerCase() === bs.categoryName.trim().toLowerCase() && (c.type || 'expense') === bs.type
      );
      if (existing) {
        updateBudgetCategory({ ...existing, limit: Math.max(0, Math.round(bs.recommendedLimit)) });
      } else {
        ensureBudgetCategory(bs.categoryName.trim(), bs.type, '📊', Math.max(0, Math.round(bs.recommendedLimit)), 'personal');
      }
      savedCount += 1;
    });

    // 6. Notes (standalone or linked to created/existing Goal, Task, Event)
    draft.notes.forEach((nt, idx) => {
      if (!checkedKeys[`note-${idx}`] || !nt.title.trim()) return;
      const baseLinks = emptyNoteLinks();
      const gId = nt.linkToGoalTitle ? goalIdByTitle.get(nt.linkToGoalTitle.trim().toLowerCase()) : undefined;
      const tId = nt.linkToTaskTitle ? taskIdByTitle.get(nt.linkToTaskTitle.trim().toLowerCase()) : undefined;
      const eId = nt.linkToEventTitle ? eventIdByTitle.get(nt.linkToEventTitle.trim().toLowerCase()) : undefined;
      if (gId) baseLinks.goalIds.push(gId);
      if (tId) baseLinks.taskIds.push(tId);
      if (eId) baseLinks.eventIds.push(eId);
      addNote({
        title: nt.title.trim(),
        category: nt.category || 'idea',
        content: nt.content || '',
        tags: nt.tags || [],
        links: baseLinks,
        checklist: [],
        externalLinks: [],
      });
      savedCount += 1;
    });

    if (savedCount === 0) {
      toast.error(isUk ? 'Позначте хоча б один елемент для додавання' : 'Select at least one item to add');
      return;
    }

    toast.success(isUk ? `Додано ${savedCount} елемент(ів) у вашу систему` : `Added ${savedCount} item(s) to NEXOS`);
    setStep('idea');
    setInitialIdea('');
    setQuestions([]);
    setDraft(EMPTY_DRAFT);
    setHistory([]);
    onClose();
  };

  const resetToIdea = () => {
    setStep('idea');
    setError(null);
  };

  const totalSelected =
    draft.goals.filter((_, i) => checkedKeys[`goal-${i}`]).length +
    draft.tasks.filter((_, i) => checkedKeys[`task-${i}`]).length +
    draft.events.filter((_, i) => checkedKeys[`event-${i}`]).length +
    draft.habits.filter((_, i) => checkedKeys[`habit-${i}`]).length +
    draft.notes.filter((_, i) => checkedKeys[`note-${i}`]).length +
    draft.savingsGoals.filter((_, i) => checkedKeys[`sav-${i}`]).length +
    draft.budgetSuggestions.filter((_, i) => checkedKeys[`bud-${i}`]).length;

  return (
    <div className="space-y-4">
      {/* Step indicator */}
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <span className={step === 'idea' ? 'font-semibold text-blue-600 dark:text-blue-400' : ''}>
            1. {isUk ? 'Запит' : 'Intent'}
          </span>
          <span>·</span>
          <span className={step === 'questions' ? 'font-semibold text-blue-600 dark:text-blue-400' : ''}>
            2. {isUk ? 'Навідні питання' : 'Clarifying Q&A'}
          </span>
          <span>·</span>
          <span className={step === 'vision' ? 'font-semibold text-blue-600 dark:text-blue-400' : ''}>
            3. {isUk ? 'Бачення і правки' : 'Vision & edits'}
          </span>
        </div>
        {step !== 'idea' && (
          <button
            type="button"
            onClick={resetToIdea}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline"
          >
            <ArrowLeft className="h-3 w-3" />
            <span>{isUk ? 'Почати знову' : 'Start over'}</span>
          </button>
        )}
      </div>

      {/* STEP 1: INTENT */}
      {step === 'idea' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {focusList.map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFocusArea(opt.id)}
                className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                  focusArea === opt.id
                    ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                }`}
              >
                <p className="text-xs font-semibold truncate">{opt.label}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{opt.hint}</p>
              </button>
            ))}
          </div>

          <textarea
            rows={4}
            value={initialIdea}
            onChange={e => setInitialIdea(e.target.value)}
            placeholder={
              isUk
                ? 'Опишіть, що хочете додати або спланувати (наприклад: «Хочу запустити пет-проєкт за 2 місяці», «Потрібен план фінансового резерву на 100 000 грн», або «Розплануй мій тиждень із навчанням»)...'
                : 'Describe what you want to plan or add (goal, tasks, schedule, habit, or financial targets)...'
            }
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />

          <AiErrorCallout
            error={error as string | Error | null}
            onRetry={() => void handleStartQuestions(false)}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading || !initialIdea.trim()}
              onClick={() => void handleStartQuestions(false)}
              className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-2.5 px-4 text-sm font-medium"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircleQuestion className="h-4 w-4" />}
              <span>
                {loading
                  ? (isUk ? 'Готую уточнювальні питання...' : 'Preparing questions...')
                  : (isUk ? 'Почати з навідних питань' : 'Start with guiding questions')}
              </span>
            </button>
            <button
              type="button"
              disabled={loading || !initialIdea.trim()}
              onClick={() => void handleStartQuestions(true)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              {isUk ? 'Одразу бачення' : 'Skip to vision'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: GUIDING QUESTIONS */}
      {step === 'questions' && (
        <div className="space-y-4">
          {assistantMessage && (
            <p className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {assistantMessage}
            </p>
          )}

          <div className="space-y-3 max-h-[46vh] overflow-y-auto pr-1">
            {questions.map((q, qIdx) => (
              <div
                key={q.id || qIdx}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2.5"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {qIdx + 1}. {q.question}
                  </p>
                  {q.hint && (
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{q.hint}</p>
                  )}
                </div>

                {q.options && q.options.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {q.options.map((opt, oIdx) => {
                      const active = (answersById[q.id] || '').includes(opt);
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => toggleOptionForQuestion(q.id, opt)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                            active
                              ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                <input
                  type="text"
                  value={answersById[q.id] || ''}
                  onChange={e => setAnswersById(prev => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder={isUk ? 'Або напишіть власну відповідь...' : 'Or type your own answer...'}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/50 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            ))}
          </div>

          <AiErrorCallout
            error={error as string | Error | null}
            onRetry={() => void handleSubmitAnswers()}
          />

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleSubmitAnswers()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-2.5 text-sm font-medium"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>
              {loading
                ? (isUk ? 'Формую бачення й план...' : 'Synthesizing vision...')
                : (isUk ? 'Сформувати бачення ШІ' : 'Generate AI vision')}
            </span>
          </button>
        </div>
      )}

      {/* STEP 3: AI VISION + INLINE HUMAN EDITS + REFINEMENT DIALOGUE */}
      {step === 'vision' && (
        <div className="space-y-4">
          {assistantMessage && (
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {assistantMessage}
            </p>
          )}

          {/* Editable Vision Summary */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3 space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isUk ? 'Бачення плану (можна редагувати)' : 'Proposed vision (editable)'}
            </label>
            <textarea
              rows={2}
              value={visionSummary}
              onChange={e => setVisionSummary(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs leading-relaxed text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Editable Draft Items */}
          <div className="space-y-3 max-h-[38vh] overflow-y-auto pr-1 text-xs">
            {/* Goals */}
            {draft.goals.map((gl, idx) => (
              <div key={`g-${idx}`} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(checkedKeys[`goal-${idx}`])}
                    onChange={e => setCheckedKeys(p => ({ ...p, [`goal-${idx}`]: e.target.checked }))}
                    className="rounded text-blue-600"
                  />
                  <Target className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                  <input
                    value={gl.title}
                    onChange={e => patchGoal(idx, { title: e.target.value })}
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="date"
                    value={gl.deadline || ''}
                    onChange={e => patchGoal(idx, { deadline: e.target.value })}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono"
                  />
                </div>
                {gl.steps.length > 0 && (
                  <div className="pl-6 space-y-1">
                    {gl.steps.map((st, sIdx) => (
                      <div key={sIdx} className="flex items-center gap-1.5">
                        <span className="text-slate-400">·</span>
                        <input
                          value={st.title}
                          onChange={e => {
                            const nextSteps = gl.steps.map((x, j) => (j === sIdx ? { ...x, title: e.target.value } : x));
                            patchGoal(idx, { steps: nextSteps });
                          }}
                          className="flex-1 rounded border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => patchGoal(idx, { steps: gl.steps.filter((_, j) => j !== sIdx) })}
                          className="text-slate-400 hover:text-red-500 p-0.5"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {/* Tasks */}
            {draft.tasks.map((tk, idx) => (
              <div key={`t-${idx}`} className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(checkedKeys[`task-${idx}`])}
                    onChange={e => setCheckedKeys(p => ({ ...p, [`task-${idx}`]: e.target.checked }))}
                    className="rounded text-blue-600"
                  />
                  <CheckSquare className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <input
                    value={tk.title}
                    onChange={e => patchTask(idx, { title: e.target.value })}
                    className="flex-1 min-w-[160px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium"
                  />
                  <input
                    type="date"
                    value={tk.date || ''}
                    onChange={e => patchTask(idx, { date: e.target.value })}
                    title={isUk ? 'Порожньо = Вхідні (Inbox)' : 'Empty = Inbox'}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono"
                  />
                  {tk.date && (
                    <button
                      type="button"
                      onClick={() => patchTask(idx, { date: '' })}
                      className="text-[11px] text-slate-500 hover:underline"
                    >
                      Inbox
                    </button>
                  )}
                  <input
                    type="number"
                    min={15}
                    max={240}
                    step={5}
                    value={tk.duration || 30}
                    onChange={e => patchTask(idx, { duration: Math.max(15, Number(e.target.value) || 30) })}
                    className="w-16 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono tabular-nums"
                  />
                  <select
                    value={tk.priority}
                    onChange={e => patchTask(idx, { priority: e.target.value as CoPlanDraftTask['priority'] })}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>
            ))}

            {/* Events / Plans */}
            {draft.events.map((ev, idx) => (
              <div key={`e-${idx}`} className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 flex flex-wrap items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(checkedKeys[`event-${idx}`])}
                  onChange={e => setCheckedKeys(p => ({ ...p, [`event-${idx}`]: e.target.checked }))}
                  className="rounded text-blue-600"
                />
                <Calendar className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <input
                  value={ev.title}
                  onChange={e => patchEvent(idx, { title: e.target.value })}
                  className="flex-1 min-w-[150px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium"
                />
                <input
                  type="date"
                  value={ev.date}
                  onChange={e => patchEvent(idx, { date: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono"
                />
                <input
                  type="time"
                  value={ev.time}
                  onChange={e => patchEvent(idx, { time: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono"
                />
              </div>
            ))}

            {/* Habits */}
            {draft.habits.map((hb, idx) => (
              <div key={`h-${idx}`} className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 flex flex-wrap items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(checkedKeys[`habit-${idx}`])}
                  onChange={e => setCheckedKeys(p => ({ ...p, [`habit-${idx}`]: e.target.checked }))}
                  className="rounded text-blue-600"
                />
                <Repeat2 className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <input
                  value={hb.name}
                  onChange={e => patchHabit(idx, { name: e.target.value })}
                  className="flex-1 min-w-[140px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium"
                />
                <select
                  value={hb.scheduleType}
                  onChange={e => patchHabit(idx, { scheduleType: e.target.value as CoPlanDraftHabit['scheduleType'] })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                >
                  <option value="daily">{isUk ? 'Щодня' : 'Daily'}</option>
                  <option value="weekly_target">{isUk ? 'N / тиждень' : 'N / week'}</option>
                  <option value="selected_days">{isUk ? 'Обрані дні' : 'Selected days'}</option>
                </select>
                {hb.scheduleType === 'weekly_target' && (
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={hb.weeklyTarget || 3}
                    onChange={e => patchHabit(idx, { weeklyTarget: Math.max(1, Math.min(7, Number(e.target.value) || 3)) })}
                    className="w-14 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono tabular-nums"
                  />
                )}
              </div>
            ))}

            {/* Notes (Standalone or Linked) */}
            {draft.notes.map((nt, idx) => (
              <div key={`n-${idx}`} className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(checkedKeys[`note-${idx}`])}
                    onChange={e => setCheckedKeys(p => ({ ...p, [`note-${idx}`]: e.target.checked }))}
                    className="rounded text-blue-600"
                  />
                  <FileText className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                  <input
                    value={nt.title}
                    onChange={e => patchNote(idx, { title: e.target.value })}
                    className="flex-1 min-w-[150px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium"
                  />
                  <select
                    value={
                      nt.linkToGoalTitle
                        ? `goal:${nt.linkToGoalTitle}`
                        : nt.linkToTaskTitle
                          ? `task:${nt.linkToTaskTitle}`
                          : nt.linkToEventTitle
                            ? `event:${nt.linkToEventTitle}`
                            : ''
                    }
                    onChange={e => {
                      const val = e.target.value;
                      if (!val) {
                        patchNote(idx, { linkToGoalTitle: '', linkToTaskTitle: '', linkToEventTitle: '' });
                        return;
                      }
                      const colonIdx = val.indexOf(':');
                      const kind = val.slice(0, colonIdx);
                      const titleVal = val.slice(colonIdx + 1);
                      patchNote(idx, {
                        linkToGoalTitle: kind === 'goal' ? titleVal : '',
                        linkToTaskTitle: kind === 'task' ? titleVal : '',
                        linkToEventTitle: kind === 'event' ? titleVal : '',
                      });
                    }}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300 max-w-[200px]"
                  >
                    <option value="">{isUk ? 'Окрема нотатка' : 'Standalone note'}</option>
                    {draft.goals.map((g, gi) => (
                      <option key={`dg-${gi}`} value={`goal:${g.title}`}>
                        {isUk ? 'Ціль' : 'Goal'}: {g.title}
                      </option>
                    ))}
                    {draft.tasks.map((t, ti) => (
                      <option key={`dt-${ti}`} value={`task:${t.title}`}>
                        {isUk ? 'Задача' : 'Task'}: {t.title}
                      </option>
                    ))}
                    {draft.events.map((ev, ei) => (
                      <option key={`de-${ei}`} value={`event:${ev.title}`}>
                        {isUk ? 'План' : 'Plan'}: {ev.title}
                      </option>
                    ))}
                    {strategicGoals.filter(g => g.status !== 'completed').map(g => (
                      <option key={`eg-${g.id}`} value={`goal:${g.title}`}>
                        {isUk ? 'Ціль' : 'Goal'}: {g.title}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={nt.content}
                  onChange={e => patchNote(idx, { content: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 p-2 text-xs"
                />
              </div>
            ))}

            {/* Savings Goals */}
            {draft.savingsGoals.map((sg, idx) => (
              <div key={`s-${idx}`} className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 flex flex-wrap items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(checkedKeys[`sav-${idx}`])}
                  onChange={e => setCheckedKeys(p => ({ ...p, [`sav-${idx}`]: e.target.checked }))}
                  className="rounded text-blue-600"
                />
                <Landmark className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <input
                  value={sg.title}
                  onChange={e => patchSaving(idx, { title: e.target.value })}
                  className="flex-1 min-w-[140px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium"
                />
                <input
                  type="number"
                  min={0}
                  value={sg.target}
                  onChange={e => patchSaving(idx, { target: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono tabular-nums"
                />
                <input
                  type="date"
                  value={sg.deadline || ''}
                  onChange={e => patchSaving(idx, { deadline: e.target.value })}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono"
                />
              </div>
            ))}

            {/* Budget Limit Indicators */}
            {draft.budgetSuggestions.map((bs, idx) => (
              <div key={`b-${idx}`} className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 flex flex-wrap items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(checkedKeys[`bud-${idx}`])}
                  onChange={e => setCheckedKeys(p => ({ ...p, [`bud-${idx}`]: e.target.checked }))}
                  className="rounded text-blue-600"
                />
                <Wallet className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <input
                  value={bs.categoryName}
                  onChange={e => patchBudget(idx, { categoryName: e.target.value })}
                  className="w-36 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium"
                />
                <input
                  type="number"
                  min={0}
                  value={bs.recommendedLimit}
                  onChange={e => patchBudget(idx, { recommendedLimit: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono tabular-nums"
                />
                <span className="flex-1 text-[11px] text-slate-500 truncate">{bs.reason}</span>
              </div>
            ))}
          </div>

          {/* Add quick blank note inside draft if needed */}
          <button
            type="button"
            onClick={() => {
              const nextIdx = draft.notes.length;
              setDraft(d => ({
                ...d,
                notes: [
                  ...d.notes,
                  {
                    title: isUk ? 'Нотатка до плану' : 'Plan note',
                    category: 'idea',
                    content: visionSummary || '',
                    linkToGoalTitle: draft.goals[0]?.title || '',
                  },
                ],
              }));
              setCheckedKeys(p => ({ ...p, [`note-${nextIdx}`]: true }));
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{isUk ? 'Додати нотатку до цього плану' : 'Add note to this plan'}</span>
          </button>

          {/* Refinement input to write back to AI */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {isUk
                ? 'Напишіть ШІ, що виправити або уточнити (усі ваші правки вище врахуються):'
                : 'Write corrections to AI (your inline edits above are preserved):'}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={refinementText}
                onChange={e => setRefinementText(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && refinementText.trim() && !loading) {
                    e.preventDefault();
                    void handleRefineVision();
                  }
                }}
                placeholder={
                  isUk
                    ? 'Наприклад: «Зроби легший темп по 45 хв, перенеси на вівторок, бюджет 8000»...'
                    : 'E.g. Make pace lighter, move start to Tuesday, adjust budget limit...'
                }
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button
                type="button"
                disabled={loading || !refinementText.trim()}
                onClick={() => void handleRefineVision()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                <span>{isUk ? 'Уточнити' : 'Refine'}</span>
              </button>
            </div>
          </div>

          <AiErrorCallout
            error={error as string | Error | null}
            onRetry={() => (refinementText.trim() ? void handleRefineVision() : void handleSubmitAnswers())}
          />

          <button
            type="button"
            disabled={loading || totalSelected === 0}
            onClick={handleApplyToSystem}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white py-2.5 text-sm font-medium"
          >
            <Check className="h-4 w-4" />
            <span>
              {isUk
                ? `Зберегти вибране в систему (${totalSelected})`
                : `Apply selected to NEXOS (${totalSelected})`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
