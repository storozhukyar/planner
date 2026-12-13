import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Coffee,
  Compass,
  FileText,
  Landmark,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { AiErrorCallout } from '../components/AiErrorCallout';
import { EvolutionHint } from '../components/EvolutionHint';
import { Modal } from '../components/Modal';
import {
  formatMoney,
  newId,
  useAppContext,
  type Habit,
  type HabitScheduleType,
  type StrategicGoal,
  type StrategicGoalStatus,
  type StrategicStep,
} from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import {
  generateStrategyDecomposition,
  type StrategyApproach,
  type StrategyDecompositionResult,
} from '../ai/nexosAi';
import { toDateStr } from '../utils/date';
import {
  getHabitWeeklyAdherence,
  isHabitDoneForDate,
  isHabitRestDay,
} from '../utils/domainHelpers';
import { isModuleEnabled, type LifeArea } from '../utils/evolution';
import { getNotesForGoal } from '../utils/notes';
import { computeGoalProgressPct, normalizeStrategicGoal } from '../utils/signals';

const WEEKDAYS_MON_FIRST: { dayIdx: number; uk: string; en: string }[] = [
  { dayIdx: 1, uk: 'Пн', en: 'Mon' },
  { dayIdx: 2, uk: 'Вт', en: 'Tue' },
  { dayIdx: 3, uk: 'Ср', en: 'Wed' },
  { dayIdx: 4, uk: 'Чт', en: 'Thu' },
  { dayIdx: 5, uk: 'Пт', en: 'Fri' },
  { dayIdx: 6, uk: 'Сб', en: 'Sat' },
  { dayIdx: 0, uk: 'Нд', en: 'Sun' },
];

const AREA_COLORS: LifeArea['color'][] = [
  'blue',
  'indigo',
  'teal',
  'emerald',
  'amber',
  'slate',
  'rose',
  'stone',
];

const HABIT_ICONS = ['🎯', '💪', '📚', '🧘', '💧', '🏃', '✍️', '🌱', '🧠', '🌙'];

export function Strategy() {
  const {
    userProfile,
    updateUserProfile,
    evolution,
    activateEvolutionModule,
    lifeAreas,
    addLifeArea,
    removeLifeArea,
    aiPrivacy,
    strategicGoals,
    addStrategicGoal,
    updateStrategicGoal,
    removeStrategicGoal,
    tasks,
    addTask,
    toggleTask,
    updateTask,
    habits,
    addHabit,
    updateHabit,
    toggleHabit,
    toggleHabitRestDay,
    removeHabit,
    notes,
    addNote,
    updateNote,
    dayNotes,
    savingsGoals,
    addSavingsGoal,
    openAiAssistant,
  } = useAppContext();
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const isUk = language === 'uk';
  const todayStr = toDateStr();

  const goalsEnabled = isModuleEnabled(evolution, 'goals');
  const habitsEnabled = isModuleEnabled(evolution, 'habits');
  const financeEnabled = isModuleEnabled(evolution, 'finance');

  // Filters & UI state
  const [selectedAreaId, setSelectedAreaId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'active' | 'all' | 'paused' | 'completed'>('active');
  const [expandedGoalId, setExpandedGoalId] = useState<number | null>(null);

  // Vision editor
  const [editingVision, setEditingVision] = useState(false);
  const [visionDraft, setVisionDraft] = useState(userProfile.vision || '');

  // Life Area modal
  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [newAreaName, setNewAreaName] = useState('');
  const [newAreaColor, setNewAreaColor] = useState<LifeArea['color']>('blue');

  // Create / Edit Goal modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<StrategicGoal | null>(null);
  const [goalDraft, setGoalDraft] = useState<{
    title: string;
    lifeAreaId: string;
    desiredResult: string;
    nextAction: string;
    deadline: string;
    status: StrategicGoalStatus;
    isWeeklyActive: boolean;
  }>({
    title: '',
    lifeAreaId: lifeAreas[0]?.id || 'personal_growth',
    desiredResult: '',
    nextAction: '',
    deadline: '',
    status: 'active',
    isWeeklyActive: false,
  });
  const [goalStepsDraft, setGoalStepsDraft] = useState<string[]>(['']);
  const [deleteGoalTarget, setDeleteGoalTarget] = useState<StrategicGoal | null>(null);

  // Inline drafts inside expanded goal
  const [newStepTitle, setNewStepTitle] = useState<Record<number, string>>({});
  const [newGoalTaskTitle, setNewGoalTaskTitle] = useState<Record<number, string>>({});
  const [goalNoteLinkPick, setGoalNoteLinkPick] = useState<Record<number, string>>({});
  const [editingStep, setEditingStep] = useState<{ goalId: number; step: StrategicStep } | null>(null);

  // AI Goal Decomposition modal
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiTargetGoal, setAiTargetGoal] = useState<StrategicGoal | null>(null);
  const [aiNewGoalTitle, setAiNewGoalTitle] = useState('');
  const [aiNewGoalResult, setAiNewGoalResult] = useState('');
  const [aiNewGoalAreaId, setAiNewGoalAreaId] = useState<string>(lifeAreas[0]?.id || 'personal_growth');
  const [aiNewGoalDeadline, setAiNewGoalDeadline] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<unknown>(null);
  const [aiResult, setAiResult] = useState<StrategyDecompositionResult | null>(null);
  const [selectedApproachIdx, setSelectedApproachIdx] = useState(0);
  const [selectedStepIdxs, setSelectedStepIdxs] = useState<number[]>([]);
  const [selectedTaskIdxs, setSelectedTaskIdxs] = useState<number[]>([]);
  const [includeSuggestedHabit, setIncludeSuggestedHabit] = useState(true);
  const [includeSuggestedFinance, setIncludeSuggestedFinance] = useState(false);

  // Flexible Habits modal
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [habitDraft, setHabitDraft] = useState<{
    name: string;
    icon: string;
    scheduleType: HabitScheduleType;
    weeklyTarget: number;
    daysOfWeek: number[];
    linkedGoalId: number | '';
  }>({
    name: '',
    icon: '🎯',
    scheduleType: 'daily',
    weeklyTarget: 3,
    daysOfWeek: [1, 3, 5],
    linkedGoalId: '',
  });

  const areaMap = useMemo(() => new Map(lifeAreas.map(a => [a.id, a])), [lifeAreas]);

  const weeklyFocusGoals = useMemo(
    () =>
      strategicGoals.filter(g => (g.status || 'active') === 'active' && Boolean(g.isWeeklyActive)),
    [strategicGoals]
  );

  const filteredGoals = useMemo(
    () =>
      strategicGoals.filter(g => {
        if (selectedAreaId !== 'all' && (g.lifeAreaId || 'personal_growth') !== selectedAreaId) {
          return false;
        }
        const st = g.status || 'active';
        if (statusFilter !== 'all' && st !== statusFilter) return false;
        return true;
      }),
    [strategicGoals, selectedAreaId, statusFilter]
  );

  const openCreateGoalModal = () => {
    setEditingGoal(null);
    setGoalDraft({
      title: '',
      lifeAreaId: selectedAreaId !== 'all' ? selectedAreaId : lifeAreas[0]?.id || 'personal_growth',
      desiredResult: '',
      nextAction: '',
      deadline: '',
      status: 'active',
      isWeeklyActive: weeklyFocusGoals.length < 3,
    });
    setGoalStepsDraft(['']);
    setGoalModalOpen(true);
  };

  const openEditGoalModal = (goal: StrategicGoal) => {
    setEditingGoal(goal);
    setGoalDraft({
      title: goal.title,
      lifeAreaId: goal.lifeAreaId || lifeAreas[0]?.id || 'personal_growth',
      desiredResult: goal.desiredResult || '',
      nextAction: goal.nextAction || '',
      deadline: goal.deadline || '',
      status: goal.status || 'active',
      isWeeklyActive: Boolean(goal.isWeeklyActive),
    });
    setGoalModalOpen(true);
  };

  const saveGoalModal = () => {
    if (!goalDraft.title.trim()) {
      toast.error(isUk ? 'Вкажіть назву цілі' : 'Enter a goal title');
      return;
    }
    if (editingGoal) {
      updateStrategicGoal(
        normalizeStrategicGoal({
          ...editingGoal,
          title: goalDraft.title.trim(),
          lifeAreaId: goalDraft.lifeAreaId,
          desiredResult: goalDraft.desiredResult.trim() || undefined,
          nextAction: goalDraft.nextAction.trim() || undefined,
          deadline: goalDraft.deadline,
          status: goalDraft.status,
          isWeeklyActive: goalDraft.isWeeklyActive,
        })
      );
      toast.success(isUk ? 'Ціль оновлено' : 'Goal updated');
    } else {
      const steps: StrategicStep[] = goalStepsDraft
        .filter(s => s.trim())
        .map(s => ({
          id: newId(),
          title: s.trim(),
          progress: 0,
          done: false,
        }));
      const created = addStrategicGoal({
        title: goalDraft.title.trim(),
        lifeAreaId: goalDraft.lifeAreaId,
        desiredResult: goalDraft.desiredResult.trim() || undefined,
        nextAction: goalDraft.nextAction.trim() || undefined,
        deadline: goalDraft.deadline,
        status: goalDraft.status,
        isWeeklyActive: goalDraft.isWeeklyActive,
        scope: 'personal',
        steps,
      });
      setExpandedGoalId(created.id);
      toast.success(isUk ? 'Ціль створено' : 'Goal created');
    }
    setGoalModalOpen(false);
  };

  const toggleWeeklyActive = (goal: StrategicGoal) => {
    const next = !goal.isWeeklyActive;
    if (next && weeklyFocusGoals.length >= 3) {
      toast.info(
        isUk
          ? 'Рекомендуємо тримати у тижневому фокусі не більше 3 цілей'
          : 'Keeping 1–3 goals in weekly focus works best'
      );
    }
    updateStrategicGoal({ ...goal, isWeeklyActive: next });
  };

  const toggleGoalStep = (goal: StrategicGoal, stepId: number) => {
    const nextSteps = goal.steps.map(s =>
      s.id === stepId ? { ...s, done: !s.done, progress: s.done ? 0 : 100 } : s
    );
    updateStrategicGoal(normalizeStrategicGoal({ ...goal, steps: nextSteps }));
  };

  const addInlineStep = (goal: StrategicGoal) => {
    const title = (newStepTitle[goal.id] || '').trim();
    if (!title) return;
    updateStrategicGoal(
      normalizeStrategicGoal({
        ...goal,
        steps: [
          ...goal.steps,
          { id: newId(), title, progress: 0, done: false },
        ],
      })
    );
    setNewStepTitle(prev => ({ ...prev, [goal.id]: '' }));
  };

  const removeGoalStep = (goal: StrategicGoal, stepId: number) => {
    updateStrategicGoal(
      normalizeStrategicGoal({
        ...goal,
        steps: goal.steps.filter(s => s.id !== stepId),
      })
    );
  };

  // Creating a task inside a goal intentionally uses date: '' (Inbox / Goal backlog — NEVER forcing today!)
  const addGoalBacklogTask = (goal: StrategicGoal) => {
    const title = (newGoalTaskTitle[goal.id] || '').trim();
    if (!title) return;
    addTask({
      title,
      completed: false,
      progress: 0,
      desc: goal.title,
      priority: 'Medium',
      goalId: goal.id,
      date: '',
    });
    setNewGoalTaskTitle(prev => ({ ...prev, [goal.id]: '' }));
    toast.success(isUk ? 'Задачу додано до цілі (без прив’язки до дати)' : 'Task added to goal backlog');
  };

  const createLinkedNoteForGoal = (goal: StrategicGoal) => {
    const created = addNote({
      title: `${goal.title} — ${isUk ? 'Нотатка' : 'Note'}`,
      content: goal.desiredResult ? `${isUk ? 'Очікуваний результат' : 'Desired result'}: ${goal.desiredResult}\n\n` : '',
      category: 'work',
      tags: [],
      links: {
        goalIds: [goal.id],
        stepIds: [],
        taskIds: [],
        eventIds: [],
      },
      checklist: [],
      externalLinks: [],
    });
    navigate(`/notes?note=${created.id}`);
  };

  // AI Decomposition handlers
  const syncApproachSelections = (res: StrategyDecompositionResult, idx: number) => {
    const app = res.approaches?.[idx];
    const stepLen = app ? app.steps.length : res.steps.length;
    const taskLen = app ? app.tasks.length : res.tasks.length;
    setSelectedApproachIdx(idx);
    setSelectedStepIdxs(Array.from({ length: stepLen }, (_, i) => i));
    setSelectedTaskIdxs(Array.from({ length: taskLen }, (_, i) => i));
    setIncludeSuggestedHabit(Boolean(app?.suggestedHabit) && habitsEnabled);
    setIncludeSuggestedFinance(Boolean(app?.suggestedFinanceGoal) && financeEnabled);
  };

  const runAiDecomposition = async (params: {
    title: string;
    desiredResult?: string;
    areaId?: string;
    deadline?: string;
    existingSteps?: string[];
  }) => {
    if (!params.title.trim()) return;
    setAiLoading(true);
    setAiError(null);
    setAiResult(null);
    try {
      const areaName = params.areaId ? areaMap.get(params.areaId)?.name : undefined;
      const res = await generateStrategyDecomposition({
        goalTitle: params.title.trim(),
        desiredResult: params.desiredResult?.trim(),
        lifeArea: areaName,
        deadline: params.deadline || '',
        vision: userProfile.vision,
        existingSteps: params.existingSteps || [],
        existingHabits: habits.map(h => h.name),
        dayNotes,
        knowledgeNotes: notes,
        todayStr,
        aiPrivacy,
      });
      setAiResult(res);
      syncApproachSelections(res, 0);
    } catch (err) {
      setAiError(err);
    } finally {
      setAiLoading(false);
    }
  };

  const openAiForGoal = (goal: StrategicGoal | null) => {
    setAiTargetGoal(goal);
    setAiResult(null);
    setAiError(null);
    if (goal) {
      setAiModalOpen(true);
      void runAiDecomposition({
        title: goal.title,
        desiredResult: goal.desiredResult,
        areaId: goal.lifeAreaId,
        deadline: goal.deadline,
        existingSteps: goal.steps.map(s => s.title),
      });
    } else {
      setAiNewGoalTitle('');
      setAiNewGoalResult('');
      setAiNewGoalAreaId(lifeAreas[0]?.id || 'personal_growth');
      setAiNewGoalDeadline('');
      setAiModalOpen(true);
    }
  };

  const applyAiDecomposition = () => {
    if (!aiResult) return;
    const approach = aiResult.approaches?.[selectedApproachIdx];
    const sourceSteps = approach ? approach.steps : aiResult.steps;
    const sourceTasks = approach ? approach.tasks : aiResult.tasks;

    const chosenSteps: StrategicStep[] = sourceSteps
      .filter((_, i) => selectedStepIdxs.includes(i))
      .map(s => ({
        id: newId(),
        title: s.title,
        progress: 0,
        done: false,
        deadline: s.deadline || undefined,
        comment: s.comment || undefined,
      }));

    let targetGoalId: number;
    if (aiTargetGoal) {
      targetGoalId = aiTargetGoal.id;
      updateStrategicGoal(
        normalizeStrategicGoal({
          ...aiTargetGoal,
          nextAction: aiTargetGoal.nextAction || aiResult.nextAction,
          approach: approach?.name || aiTargetGoal.approach,
          steps: [...aiTargetGoal.steps, ...chosenSteps],
        })
      );
    } else {
      const created = addStrategicGoal({
        title: aiNewGoalTitle.trim(),
        lifeAreaId: aiNewGoalAreaId,
        desiredResult: aiNewGoalResult.trim() || undefined,
        nextAction: aiResult.nextAction || undefined,
        deadline: aiNewGoalDeadline,
        status: 'active',
        isWeeklyActive: weeklyFocusGoals.length < 3,
        scope: 'personal',
        approach: approach?.name,
        steps: chosenSteps,
      });
      targetGoalId = created.id;
      setExpandedGoalId(created.id);
    }

    // Tasks keep date: '' if AI didn't require a specific date (no forced today date)
    sourceTasks
      .filter((_, i) => selectedTaskIdxs.includes(i))
      .forEach(tk => {
        addTask({
          title: tk.title,
          completed: false,
          progress: 0,
          desc: tk.desc || '',
          date: '',
          duration: tk.duration || 30,
          priority: tk.priority || 'Medium',
          goalId: targetGoalId,
        });
      });

    if (includeSuggestedHabit && approach?.suggestedHabit && habitsEnabled) {
      addHabit(approach.suggestedHabit.name, approach.suggestedHabit.icon || '🎯', {
        scheduleType: 'weekly_target',
        weeklyTarget: 3,
        linkedGoalId: targetGoalId,
      });
    }

    if (includeSuggestedFinance && approach?.suggestedFinanceGoal && financeEnabled) {
      addSavingsGoal({
        title: approach.suggestedFinanceGoal.title,
        target: approach.suggestedFinanceGoal.target,
        current: 0,
        icon: approach.suggestedFinanceGoal.icon || '🏦',
        color: '#2563eb',
        kind: approach.suggestedFinanceGoal.kind || 'reserve',
        scope: 'personal',
        strategicGoalId: targetGoalId,
      });
    }

    setAiModalOpen(false);
    toast.success(isUk ? 'Вибрані елементи додано до цілі' : 'Selected items added to goal');
  };

  // Habits modals
  const openCreateHabitModal = () => {
    setEditingHabit(null);
    setHabitDraft({
      name: '',
      icon: '🎯',
      scheduleType: 'daily',
      weeklyTarget: 3,
      daysOfWeek: [1, 3, 5],
      linkedGoalId: '',
    });
    setHabitModalOpen(true);
  };

  const openEditHabitModal = (habit: Habit) => {
    setEditingHabit(habit);
    setHabitDraft({
      name: habit.name,
      icon: habit.icon || '🎯',
      scheduleType: habit.scheduleType || 'daily',
      weeklyTarget: habit.weeklyTarget || 3,
      daysOfWeek: habit.daysOfWeek && habit.daysOfWeek.length > 0 ? habit.daysOfWeek : [1, 3, 5],
      linkedGoalId: habit.linkedGoalId || '',
    });
    setHabitModalOpen(true);
  };

  const saveHabitModal = () => {
    if (!habitDraft.name.trim()) {
      toast.error(isUk ? 'Вкажіть назву звички' : 'Enter habit name');
      return;
    }
    const opts = {
      scheduleType: habitDraft.scheduleType,
      weeklyTarget: habitDraft.scheduleType === 'weekly_target' ? habitDraft.weeklyTarget : undefined,
      daysOfWeek: habitDraft.scheduleType === 'selected_days' ? habitDraft.daysOfWeek : undefined,
      linkedGoalId: habitDraft.linkedGoalId ? Number(habitDraft.linkedGoalId) : undefined,
    };
    if (editingHabit) {
      updateHabit({
        ...editingHabit,
        name: habitDraft.name.trim(),
        icon: habitDraft.icon,
        ...opts,
      });
      toast.success(isUk ? 'Звичку оновлено' : 'Habit updated');
    } else {
      addHabit(habitDraft.name.trim(), habitDraft.icon, opts);
      toast.success(isUk ? 'Звичку створено' : 'Habit added');
    }
    setHabitModalOpen(false);
  };

  const toggleHabitWeekday = (dayIdx: number) => {
    setHabitDraft(prev => {
      const exists = prev.daysOfWeek.includes(dayIdx);
      const next = exists ? prev.daysOfWeek.filter(d => d !== dayIdx) : [...prev.daysOfWeek, dayIdx];
      return { ...prev, daysOfWeek: next.length > 0 ? next : [dayIdx] };
    });
  };

  const formatHabitSchedule = (habit: Habit) => {
    const type = habit.scheduleType || 'daily';
    if (type === 'weekly_target') {
      return isUk ? `${habit.weeklyTarget || 3}× на тиждень` : `${habit.weeklyTarget || 3}×/week`;
    }
    if (type === 'selected_days') {
      const labels = WEEKDAYS_MON_FIRST.filter(d => (habit.daysOfWeek || [1, 3, 5]).includes(d.dayIdx))
        .map(d => (isUk ? d.uk : d.en))
        .join(', ');
      return labels || (isUk ? 'Обрані дні' : 'Selected days');
    }
    return isUk ? 'Щодня' : 'Daily';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('nav.goals')}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isUk
              ? 'Сфери життя, 1–3 тижневі цілі та гнучкі звички без перевантаження'
              : 'Life areas, 1–3 weekly focus goals, and flexible non-punitive habits'}
          </p>
        </div>

        {goalsEnabled && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => openAiAssistant({ tab: 'co-plan', focus: 'goal' })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-100/70 text-blue-700 dark:text-blue-300 px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              <span>{isUk ? 'Діалог з ШІ' : 'Co-plan with AI'}</span>
            </button>
            <button
              type="button"
              onClick={() => openAiForGoal(null)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors"
            >
              <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>{isUk ? 'Декомпозиція цілі' : 'Break down goal'}</span>
            </button>
            <button
              type="button"
              onClick={openCreateGoalModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>{isUk ? 'Нова ціль' : 'New goal'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Stage 2 Early Activation Banner if Goals & Habits are not yet unlocked/enabled */}
      {!goalsEnabled && !habitsEnabled ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <Compass className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {isUk ? 'Етап «Стратег»: Цілі та Гнучкі звички' : 'Strategist Stage: Goals & Flexible Habits'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                {isUk
                  ? 'Цей розділ відкривається автоматично після базової організації дня та нотаток (Рівень 2), але ви можете активувати його просто зараз.'
                  : 'This section unlocks naturally at Level 2 after daily planning and notes, or you can activate it early whenever ready.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                activateEvolutionModule('goals');
                activateEvolutionModule('habits');
                toast.success(isUk ? 'Модулі «Цілі» та «Звички» активовано' : 'Goals & Habits activated');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium transition-colors"
            >
              <Target className="h-4 w-4" />
              <span>{isUk ? 'Активувати достроково' : 'Activate early'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/evolution')}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {isUk ? 'Мапа еволюції' : 'Evolution map'}
            </button>
          </div>
        </div>
      ) : (
        <>
          <EvolutionHint
            hintId="hint_strategy_weekly_focus"
            title={isUk ? 'Тримайте 1–3 цілі у фокусі тижня' : 'Keep 1–3 goals in weekly focus'}
            description={
              isUk
                ? 'Не обов’язково тягнути всі довгострокові цілі одночасно. Позначте 1–3 пріоритетні на цей тиждень — вони з’являться на екрані «Сьогодні».'
                : 'You do not need to push every goal at once. Pin 1–3 goals for this week so they stay visible on Today.'
            }
          />

          {/* Vision + Life Areas */}
          {goalsEnabled && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
              {/* Personal Vision */}
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {isUk ? 'Особистий вектор' : 'Personal direction'}
                  </p>
                  {editingVision ? (
                    <div className="mt-2 flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={visionDraft}
                        onChange={e => setVisionDraft(e.target.value)}
                        placeholder={
                          isUk
                            ? 'Куди ви рухаєтесь у найближчі 6–12 місяців...'
                            : 'Where you want to be in 6–12 months...'
                        }
                        className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            updateUserProfile({ vision: visionDraft.trim() });
                            setEditingVision(false);
                            toast.success(isUk ? 'Вектор збережено' : 'Vision saved');
                          }}
                          className="rounded-lg bg-blue-600 text-white px-3 py-1.5 text-xs font-medium"
                        >
                          {t('common.save')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingVision(false)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300"
                        >
                          {t('common.cancel')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">
                      {userProfile.vision
                        ? userProfile.vision
                        : isUk
                        ? 'Додайте короткий опис вашого напрямку на півроку чи рік.'
                        : 'Add a short statement of your 6–12 month direction.'}
                    </p>
                  )}
                </div>

                {!editingVision && (
                  <button
                    type="button"
                    onClick={() => {
                      setVisionDraft(userProfile.vision || '');
                      setEditingVision(true);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>{isUk ? 'Редагувати' : 'Edit'}</span>
                  </button>
                )}
              </div>

              {/* Life Areas Filter Row */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {isUk ? 'Сфери життя' : 'Life areas'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setAreaModalOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <Plus className="h-3 w-3" />
                    <span>{isUk ? 'Керувати сферами' : 'Manage areas'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedAreaId('all')}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      selectedAreaId === 'all'
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isUk ? 'Усі' : 'All'} ({strategicGoals.length})
                  </button>
                  {lifeAreas.map(area => {
                    const count = strategicGoals.filter(
                      g => (g.lifeAreaId || 'personal_growth') === area.id
                    ).length;
                    const active = selectedAreaId === area.id;
                    return (
                      <button
                        key={area.id}
                        type="button"
                        onClick={() => setSelectedAreaId(active ? 'all' : area.id)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {area.name}
                        {count > 0 ? ` (${count})` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* GOALS SECTION */}
          {!goalsEnabled ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isUk ? 'Модуль «Цілі» вимкнений' : 'Goals module is turned off'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isUk
                    ? 'Увімкніть його, щоб працювати зі сферами життя та тижневим фокусом.'
                    : 'Turn it on to plan life areas and weekly focus goals.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => activateEvolutionModule('goals')}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-xs font-medium"
              >
                {isUk ? 'Увімкнути Цілі' : 'Enable Goals'}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Weekly Focus Section (1-3 Active Goals) */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Target className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span>
                      {isUk
                        ? `Фокус цього тижня (${weeklyFocusGoals.length}/3)`
                        : `Weekly focus (${weeklyFocusGoals.length}/3)`}
                    </span>
                  </h2>
                </div>

                {weeklyFocusGoals.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-5 text-sm text-slate-500 dark:text-slate-400">
                    {isUk
                      ? 'Позначте 1–3 активні цілі кнопкою «У фокусі тижня», щоб бачити їх пріоритетно.'
                      : 'Pin 1–3 active goals for weekly focus so you stay clear on priorities.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {weeklyFocusGoals.map(goal => {
                      const pct = computeGoalProgressPct(goal, tasks);
                      const areaName = areaMap.get(goal.lifeAreaId || '')?.name;
                      return (
                        <div
                          key={`wf-${goal.id}`}
                          className="rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-white dark:bg-slate-900 p-4 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setExpandedGoalId(goal.id)}
                              className="text-left text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 line-clamp-2"
                            >
                              {goal.title}
                            </button>
                            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums shrink-0">
                              {pct}%
                            </span>
                          </div>

                          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-blue-600 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>

                          {goal.nextAction && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                              <span className="font-medium text-slate-800 dark:text-slate-200">
                                {isUk ? 'Наступний крок: ' : 'Next: '}
                              </span>
                              {goal.nextAction}
                            </p>
                          )}

                          <p className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                            {areaName || (isUk ? 'Загальне' : 'General')}
                            {goal.deadline ? ` · ${goal.deadline}` : ''}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* All Goals List */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {isUk ? 'Усі цілі' : 'All goals'}
                  </h2>
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5 text-xs">
                    {(['active', 'paused', 'completed', 'all'] as const).map(st => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap ${
                          statusFilter === st
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        {st === 'active'
                          ? isUk ? 'Активні' : 'Active'
                          : st === 'paused'
                          ? isUk ? 'На паузі' : 'Paused'
                          : st === 'completed'
                          ? isUk ? 'Завершені' : 'Completed'
                          : isUk ? 'Всі' : 'All'}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredGoals.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-12 text-center space-y-3">
                    <Target className="h-8 w-8 text-slate-300 dark:text-slate-600 mx-auto" />
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      {isUk ? 'У цьому фільтрі цілей поки немає' : 'No goals in this view yet'}
                    </p>
                    <button
                      type="button"
                      onClick={openCreateGoalModal}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-xs font-medium"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{isUk ? 'Додати ціль' : 'Add goal'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredGoals.map(goal => {
                      const isExpanded = expandedGoalId === goal.id;
                      const pct = computeGoalProgressPct(goal, tasks);
                      const areaName = areaMap.get(goal.lifeAreaId || '')?.name;
                      const goalTasks = tasks.filter(tk => tk.goalId === goal.id);
                      const goalNotes = getNotesForGoal(notes, goal.id);
                      const goalSavings = savingsGoals.filter(sg => sg.strategicGoalId === goal.id);
                      const statusLabel =
                        goal.status === 'completed'
                          ? isUk ? 'Завершена' : 'Completed'
                          : goal.status === 'paused'
                          ? isUk ? 'На паузі' : 'Paused'
                          : isUk ? 'Активна' : 'Active';

                      return (
                        <div
                          key={goal.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
                        >
                          {/* Goal Header Row */}
                          <div className="p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <button
                              type="button"
                              onClick={() => setExpandedGoalId(isExpanded ? null : goal.id)}
                              className="flex-1 text-left min-w-0 space-y-1.5"
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {goal.title}
                                </span>
                                <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums shrink-0">
                                  {pct}%
                                </span>
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                                {areaName || (isUk ? 'Загальне' : 'General')}
                                {' · '}
                                {statusLabel}
                                {goal.isWeeklyActive ? (isUk ? ' · У фокусі тижня' : ' · Weekly focus') : ''}
                                {goal.deadline ? ` · ${goal.deadline}` : ''}
                                {goal.steps.length > 0 && ` · ${goal.steps.filter(s => s.done).length}/${goal.steps.length} ${isUk ? 'кроків' : 'steps'}`}
                                {goalTasks.length > 0 && ` · ${goalTasks.filter(x => !x.completed).length} ${isUk ? 'акт. задач' : 'open tasks'}`}
                                {goalNotes.length > 0 && ` · ${goalNotes.length} ${isUk ? 'нотаток' : 'notes'}`}
                              </p>
                            </button>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleWeeklyActive(goal)}
                                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                                  goal.isWeeklyActive
                                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                                    : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                              >
                                {goal.isWeeklyActive
                                  ? isUk ? 'У фокусі тижня' : 'In focus'
                                  : isUk ? 'На цей тиждень' : 'Set weekly'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openAiForGoal(goal)}
                                title={isUk ? 'Декомпозувати з ШІ' : 'Plan with AI'}
                                className="rounded-lg p-2 text-slate-500 hover:text-blue-600 hover:bg-slate-50 dark:hover:bg-slate-800"
                              >
                                <Sparkles className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditGoalModal(goal)}
                                title={isUk ? 'Редагувати' : 'Edit'}
                                className="rounded-lg p-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteGoalTarget(goal)}
                                title={isUk ? 'Видалити' : 'Delete'}
                                className="rounded-lg p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setExpandedGoalId(isExpanded ? null : goal.id)}
                                className="rounded-lg p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                              >
                                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                              </button>
                            </div>
                          </div>

                          {/* Expanded Workspace */}
                          {isExpanded && (
                            <div className="border-t border-slate-100 dark:border-slate-800 p-4 sm:p-5 space-y-5 bg-slate-50/40 dark:bg-slate-950/20">
                              {/* Desired result & Next action */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                                    {isUk ? 'Бажаний результат' : 'Desired result'}
                                  </p>
                                  <p className="text-sm text-slate-700 dark:text-slate-300">
                                    {goal.desiredResult || (isUk ? 'Не вказано' : 'Not specified')}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                                    {isUk ? 'Наступна конкретна дія' : 'Next Action'}
                                  </p>
                                  <input
                                    type="text"
                                    value={goal.nextAction || ''}
                                    onChange={e =>
                                      updateStrategicGoal({ ...goal, nextAction: e.target.value })
                                    }
                                    placeholder={isUk ? 'Що зробите першим кроком...' : 'What is the very next step...'}
                                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                  />
                                </div>
                              </div>

                              {/* Steps & Linked Tasks 2-column grid */}
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                                {/* Steps */}
                                <div className="space-y-2.5">
                                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    {isUk ? 'Кроки цілі' : 'Milestones & steps'}
                                  </p>
                                  <div className="space-y-1.5">
                                    {goal.steps.map(step => (
                                      <div
                                        key={step.id}
                                        className="flex items-start justify-between gap-2 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2"
                                      >
                                        <button
                                          type="button"
                                          onClick={() => toggleGoalStep(goal, step.id)}
                                          className="flex items-start gap-2 text-left flex-1 min-w-0"
                                        >
                                          {step.done ? (
                                            <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                                          ) : (
                                            <Circle className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                                          )}
                                          <div className="min-w-0">
                                            <p
                                              className={`text-sm ${
                                                step.done
                                                  ? 'line-through text-slate-400'
                                                  : 'text-slate-800 dark:text-slate-200'
                                              }`}
                                            >
                                              {step.title}
                                            </p>
                                            {(step.deadline || step.comment) && (
                                              <p className="text-[11px] text-slate-400 truncate">
                                                {step.deadline || ''}
                                                {step.deadline && step.comment ? ' · ' : ''}
                                                {step.comment || ''}
                                              </p>
                                            )}
                                          </div>
                                        </button>

                                        <div className="flex items-center gap-1 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => setEditingStep({ goalId: goal.id, step })}
                                            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                          >
                                            <Pencil className="h-3.5 w-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => removeGoalStep(goal, step.id)}
                                            className="p-1 text-slate-400 hover:text-red-500"
                                          >
                                            <X className="h-3.5 w-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>

                                  <div className="flex gap-2">
                                    <input
                                      type="text"
                                      value={newStepTitle[goal.id] || ''}
                                      onChange={e =>
                                        setNewStepTitle(p => ({ ...p, [goal.id]: e.target.value }))
                                      }
                                      onKeyDown={e => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          addInlineStep(goal);
                                        }
                                      }}
                                      placeholder={isUk ? 'Додати крок...' : 'Add step...'}
                                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => addInlineStep(goal)}
                                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                                    >
                                      {isUk ? 'Додати' : 'Add'}
                                    </button>
                                  </div>
                                </div>

                                {/* Linked Tasks (created undated in Inbox/goal backlog, optional "On today") */}
                                <div className="space-y-2.5">
                                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    {isUk ? 'Задачі цілі' : 'Goal tasks'}
                                  </p>
                                  <div className="space-y-1.5">
                                    {goalTasks.map(tk => (
                                      <div
                                        key={tk.id}
                                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2"
                                      >
                                        <button
                                          type="button"
                                          onClick={() => toggleTask(tk.id)}
                                          className="flex items-center gap-2 text-left flex-1 min-w-0"
                                        >
                                          {tk.completed ? (
                                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                                          ) : (
                                            <Circle className="h-4 w-4 text-slate-400 shrink-0" />
                                          )}
                                          <span
                                            className={`text-sm truncate ${
                                              tk.completed
                                                ? 'line-through text-slate-400'
                                                : 'text-slate-800 dark:text-slate-200'
                                            }`}
                                          >
                                            {tk.title}
                                          </span>
                                        </button>

                                        <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-400 tabular-nums">
                                          {tk.date ? (
                                            <span>{tk.date}</span>
                                          ) : !tk.completed ? (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                updateTask({ ...tk, date: todayStr })
                                              }
                                              className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                                            >
                                              {isUk ? 'На сьогодні' : 'Plan today'}
                                            </button>
                                          ) : (
                                            <span>Inbox</span>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>

                                  <div className="flex gap-2">
                                    <input
                                      type="text"
                                      value={newGoalTaskTitle[goal.id] || ''}
                                      onChange={e =>
                                        setNewGoalTaskTitle(p => ({ ...p, [goal.id]: e.target.value }))
                                      }
                                      onKeyDown={e => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          addGoalBacklogTask(goal);
                                        }
                                      }}
                                      placeholder={isUk ? 'Нова задача у беклог цілі...' : 'Add task to goal backlog...'}
                                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => addGoalBacklogTask(goal)}
                                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                                    >
                                      {isUk ? 'Додати' : 'Add'}
                                    </button>
                                  </div>
                                </div>
                              </div>

                              {/* Linked Knowledge Notes & Optional Savings */}
                              <div className="space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                                    <span className="font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                      <FileText className="h-3.5 w-3.5" />
                                      {isUk ? 'Нотатки:' : 'Notes:'}
                                    </span>
                                    {goalNotes.map(gn => (
                                      <span key={gn.id} className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5">
                                        <button
                                          type="button"
                                          onClick={() => navigate(`/notes?note=${gn.id}`)}
                                          className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                                        >
                                          {gn.title || (isUk ? 'Без назви' : 'Untitled')}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updateNote({
                                              ...gn,
                                              links: {
                                                ...gn.links,
                                                goalIds: gn.links.goalIds.filter(id => id !== goal.id),
                                              },
                                            })
                                          }
                                          className="text-slate-400 hover:text-red-500"
                                          title={isUk ? 'Відв’язати' : 'Unlink'}
                                        >
                                          <X className="h-3 w-3" />
                                        </button>
                                      </span>
                                    ))}
                                    <button
                                      type="button"
                                      onClick={() => createLinkedNoteForGoal(goal)}
                                      className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400"
                                    >
                                      <Plus className="h-3 w-3" />
                                      <span>{isUk ? 'Нова нотатка' : 'New note'}</span>
                                    </button>
                                  </div>

                                  {(() => {
                                    const unlinkedForGoal = notes.filter(
                                      n => !n.isArchived && !n.links.goalIds.includes(goal.id)
                                    );
                                    if (unlinkedForGoal.length === 0) return null;
                                    const pick = goalNoteLinkPick[goal.id] || '';
                                    return (
                                      <div className="flex items-center gap-1.5">
                                        <select
                                          value={pick}
                                          onChange={e =>
                                            setGoalNoteLinkPick(p => ({ ...p, [goal.id]: e.target.value }))
                                          }
                                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs max-w-[200px]"
                                        >
                                          <option value="">{isUk ? 'Прив’язати існуючу...' : 'Link existing...'}</option>
                                          {unlinkedForGoal.map(n => (
                                            <option key={n.id} value={n.id}>
                                              {n.title || (isUk ? 'Без назви' : 'Untitled')}
                                            </option>
                                          ))}
                                        </select>
                                        <button
                                          type="button"
                                          disabled={!pick}
                                          onClick={() => {
                                            const target = notes.find(n => n.id === Number(pick));
                                            if (!target) return;
                                            updateNote({
                                              ...target,
                                              links: { ...target.links, goalIds: [...target.links.goalIds, goal.id] },
                                            });
                                            setGoalNoteLinkPick(p => ({ ...p, [goal.id]: '' }));
                                            toast.success(isUk ? 'Нотатку прив’язано до цілі' : 'Note linked to goal');
                                          }}
                                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium disabled:opacity-40"
                                        >
                                          +
                                        </button>
                                      </div>
                                    );
                                  })()}
                                </div>

                                {financeEnabled && goalSavings.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => navigate('/finance')}
                                    className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 hover:text-blue-600 tabular-nums"
                                  >
                                    <Landmark className="h-3.5 w-3.5 text-emerald-600" />
                                    <span>
                                      {formatMoney(
                                        goalSavings.reduce((s, x) => s + x.current, 0),
                                        'UAH',
                                        language
                                      )}{' '}
                                      /{' '}
                                      {formatMoney(
                                        goalSavings.reduce((s, x) => s + x.target, 0),
                                        'UAH',
                                        language
                                      )}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* FLEXIBLE HABITS SECTION */}
          <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {isUk ? 'Гнучкі звички' : 'Flexible habits'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isUk
                    ? 'Щоденний ритм, N разів на тиждень або обрані дні — з правом на день відпочинку'
                    : 'Daily rhythm, N times/week, or selected weekdays — with guilt-free rest days'}
                </p>
              </div>

              {habitsEnabled ? (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => openAiAssistant({ tab: 'co-plan', focus: 'habit' })}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-100/70 text-blue-700 dark:text-blue-300 px-3 py-2 text-xs font-medium"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{isUk ? 'Підібрати з ШІ' : 'Co-plan habits'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={openCreateHabitModal}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-3.5 py-2 text-xs font-medium"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{isUk ? 'Додати звичку' : 'Add habit'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => activateEvolutionModule('habits')}
                  className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-xs font-medium"
                >
                  {isUk ? 'Увімкнути Звички' : 'Enable Habits'}
                </button>
              )}
            </div>

            {habitsEnabled && (
              habits.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-8 text-center">
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {isUk
                      ? 'Додайте 1–3 ключові звички у зручному для вас ритмі.'
                      : 'Add 1–3 supportive habits in a sustainable rhythm.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {habits.map(habit => {
                    const doneToday = isHabitDoneForDate(habit, todayStr);
                    const restToday = isHabitRestDay(habit, todayStr);
                    const adh = getHabitWeeklyAdherence(habit, todayStr);
                    const linkedGoal = habit.linkedGoalId
                      ? strategicGoals.find(g => g.id === habit.linkedGoalId)
                      : undefined;

                    return (
                      <div
                        key={habit.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-lg shrink-0">{habit.icon || '🎯'}</span>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {habit.name}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                                {formatHabitSchedule(habit)}
                                {' · '}
                                {adh.completedDays}/{adh.expectedDays} {isUk ? 'за 7 дн.' : '7d'} ({adh.adherencePct}%)
                                {linkedGoal ? ` · ${linkedGoal.title}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditHabitModal(habit)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeHabit(habit.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleHabit(habit.id, todayStr)}
                              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                                doneToday
                                  ? 'bg-emerald-600 text-white'
                                  : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>{doneToday ? (isUk ? 'Виконано' : 'Done') : (isUk ? 'Відмітити' : 'Complete')}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => toggleHabitRestDay(habit.id, todayStr)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                                restToday
                                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              <Coffee className="h-3.5 w-3.5" />
                              <span>{isUk ? 'Відпочинок' : 'Rest day'}</span>
                            </button>
                          </div>

                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                            {isUk ? 'Ритм' : 'Rhythm'}: {habit.streak}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}
          </section>
        </>
      )}

      {/* Goal Create / Edit Modal */}
      <Modal
        isOpen={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? (isUk ? 'Редагувати ціль' : 'Edit goal') : (isUk ? 'Нова ціль' : 'New goal')}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {isUk ? 'Назва цілі' : 'Goal title'}
            </label>
            <input
              type="text"
              value={goalDraft.title}
              onChange={e => setGoalDraft(p => ({ ...p, title: e.target.value }))}
              placeholder={isUk ? 'Наприклад: Запустити особистий сайт' : 'e.g., Launch personal website'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {isUk ? 'Сфера життя' : 'Life area'}
              </label>
              <select
                value={goalDraft.lifeAreaId}
                onChange={e => setGoalDraft(p => ({ ...p, lifeAreaId: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {lifeAreas.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {isUk ? 'Орієнтовний горизонт (необов’язково)' : 'Target horizon (optional)'}
              </label>
              <input
                type="text"
                value={goalDraft.deadline}
                onChange={e => setGoalDraft(p => ({ ...p, deadline: e.target.value }))}
                placeholder={isUk ? 'Наприклад: Березень 2027' : 'e.g., Q2 2027'}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {isUk ? 'Бажаний результат' : 'Desired result'}
            </label>
            <textarea
              rows={2}
              value={goalDraft.desiredResult}
              onChange={e => setGoalDraft(p => ({ ...p, desiredResult: e.target.value }))}
              placeholder={isUk ? 'Як ви зрозумієте, що ціль досягнута?' : 'What does success look like?'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {isUk ? 'Наступна дія (Next Action)' : 'Next Action'}
            </label>
            <input
              type="text"
              value={goalDraft.nextAction}
              onChange={e => setGoalDraft(p => ({ ...p, nextAction: e.target.value }))}
              placeholder={isUk ? 'Найперший простий крок...' : 'Very first concrete step...'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={goalDraft.isWeeklyActive}
                onChange={e => setGoalDraft(p => ({ ...p, isWeeklyActive: e.target.checked }))}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>{isUk ? 'Поставити у фокус цього тижня' : 'Pin to weekly focus'}</span>
            </label>

            {editingGoal && (
              <select
                value={goalDraft.status}
                onChange={e => setGoalDraft(p => ({ ...p, status: e.target.value as StrategicGoalStatus }))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200"
              >
                <option value="active">{isUk ? 'Активна' : 'Active'}</option>
                <option value="paused">{isUk ? 'На паузі' : 'Paused'}</option>
                <option value="completed">{isUk ? 'Завершена' : 'Completed'}</option>
              </select>
            )}
          </div>

          {!editingGoal && (
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {isUk ? 'Початкові кроки (необов’язково)' : 'Initial steps (optional)'}
                </label>
                <button
                  type="button"
                  onClick={() => setGoalStepsDraft(p => [...p, ''])}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  + {isUk ? 'Ще крок' : 'Add step'}
                </button>
              </div>
              {goalStepsDraft.map((st, idx) => (
                <input
                  key={idx}
                  type="text"
                  value={st}
                  onChange={e =>
                    setGoalStepsDraft(prev => prev.map((v, i) => (i === idx ? e.target.value : v)))
                  }
                  placeholder={`${isUk ? 'Крок' : 'Step'} ${idx + 1}`}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100"
                />
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={saveGoalModal}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium"
            >
              {t('common.save')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Edit Step Modal */}
      <Modal
        isOpen={Boolean(editingStep)}
        onClose={() => setEditingStep(null)}
        title={isUk ? 'Редагувати крок' : 'Edit step'}
      >
        {editingStep && (
          <div className="space-y-3">
            <input
              type="text"
              value={editingStep.step.title}
              onChange={e =>
                setEditingStep({ ...editingStep, step: { ...editingStep.step, title: e.target.value } })
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <input
              type="text"
              value={editingStep.step.deadline || ''}
              onChange={e =>
                setEditingStep({ ...editingStep, step: { ...editingStep.step, deadline: e.target.value } })
              }
              placeholder={isUk ? 'Термін (необов’язково)' : 'Deadline (optional)'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <textarea
              rows={2}
              value={editingStep.step.comment || ''}
              onChange={e =>
                setEditingStep({ ...editingStep, step: { ...editingStep.step, comment: e.target.value } })
              }
              placeholder={isUk ? 'Коментар' : 'Comment'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingStep(null)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const g = strategicGoals.find(x => x.id === editingStep.goalId);
                  if (g) {
                    updateStrategicGoal(
                      normalizeStrategicGoal({
                        ...g,
                        steps: g.steps.map(s => (s.id === editingStep.step.id ? editingStep.step : s)),
                      })
                    );
                  }
                  setEditingStep(null);
                }}
                className="rounded-xl bg-blue-600 text-white px-4 py-2 text-sm font-medium"
              >
                {t('common.save')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Goal Confirm Modal */}
      <Modal
        isOpen={Boolean(deleteGoalTarget)}
        onClose={() => setDeleteGoalTarget(null)}
        title={isUk ? 'Видалити ціль?' : 'Delete goal?'}
      >
        {deleteGoalTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {isUk
                ? `Ціль «${deleteGoalTarget.title}» та її кроки будуть видалені.`
                : `Goal "${deleteGoalTarget.title}" and its steps will be deleted.`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteGoalTarget(null)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  removeStrategicGoal(deleteGoalTarget.id);
                  setDeleteGoalTarget(null);
                  toast.success(isUk ? 'Ціль видалено' : 'Goal deleted');
                }}
                className="rounded-xl bg-red-600 text-white px-4 py-2 text-sm font-medium"
              >
                {t('common.delete')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Manage Life Areas Modal */}
      <Modal
        isOpen={areaModalOpen}
        onClose={() => setAreaModalOpen(false)}
        title={isUk ? 'Сфери життя' : 'Life areas'}
      >
        <div className="space-y-4">
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {lifeAreas.map(area => (
              <div
                key={area.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 dark:border-slate-800 px-3 py-2 text-sm"
              >
                <span className="text-slate-800 dark:text-slate-200">{area.name}</span>
                {!area.isPreset && (
                  <button
                    type="button"
                    onClick={() => removeLifeArea(area.id)}
                    className="text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              {isUk ? 'Додати власну сферу' : 'Add custom life area'}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newAreaName}
                onChange={e => setNewAreaName(e.target.value)}
                placeholder={isUk ? 'Назва сфери...' : 'Area name...'}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
              />
              <select
                value={newAreaColor}
                onChange={e => setNewAreaColor(e.target.value as LifeArea['color'])}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
              >
                {AREA_COLORS.map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (!newAreaName.trim()) return;
                  addLifeArea(newAreaName.trim(), newAreaColor);
                  setNewAreaName('');
                  toast.success(isUk ? 'Сферу додано' : 'Area added');
                }}
                className="rounded-xl bg-blue-600 text-white px-3 py-1.5 text-xs font-medium"
              >
                {isUk ? 'Додати' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Habit Create / Edit Modal */}
      <Modal
        isOpen={habitModalOpen}
        onClose={() => setHabitModalOpen(false)}
        title={editingHabit ? (isUk ? 'Редагувати звичку' : 'Edit habit') : (isUk ? 'Нова звичка' : 'New habit')}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {isUk ? 'Назва' : 'Name'}
            </label>
            <input
              type="text"
              value={habitDraft.name}
              onChange={e => setHabitDraft(p => ({ ...p, name: e.target.value }))}
              placeholder={isUk ? 'Наприклад: 20 хв читання' : 'e.g., Read 20 mins'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {isUk ? 'Іконка' : 'Icon'}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {HABIT_ICONS.map(ic => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setHabitDraft(p => ({ ...p, icon: ic }))}
                  className={`h-8 w-8 rounded-lg text-base flex items-center justify-center border transition-colors ${
                    habitDraft.icon === ic
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {ic}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {isUk ? 'Ритм виконання' : 'Schedule rhythm'}
            </label>
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              {(['daily', 'weekly_target', 'selected_days'] as HabitScheduleType[]).map(st => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setHabitDraft(p => ({ ...p, scheduleType: st }))}
                  className={`rounded-xl border px-2.5 py-2 font-medium transition-colors ${
                    habitDraft.scheduleType === st
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st === 'daily'
                    ? isUk ? 'Щодня' : 'Daily'
                    : st === 'weekly_target'
                    ? isUk ? 'N× / тиждень' : 'N× / week'
                    : isUk ? 'Дні тижня' : 'Weekdays'}
                </button>
              ))}
            </div>
          </div>

          {habitDraft.scheduleType === 'weekly_target' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {isUk ? `Ціль разів на тиждень: ${habitDraft.weeklyTarget}` : `Weekly target: ${habitDraft.weeklyTarget}`}
              </label>
              <input
                type="range"
                min={1}
                max={7}
                value={habitDraft.weeklyTarget}
                onChange={e => setHabitDraft(p => ({ ...p, weeklyTarget: Number(e.target.value) }))}
                className="w-full accent-blue-600"
              />
            </div>
          )}

          {habitDraft.scheduleType === 'selected_days' && (
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS_MON_FIRST.map(wd => {
                const active = habitDraft.daysOfWeek.includes(wd.dayIdx);
                return (
                  <button
                    key={wd.dayIdx}
                    type="button"
                    onClick={() => toggleHabitWeekday(wd.dayIdx)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium border ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {isUk ? wd.uk : wd.en}
                  </button>
                );
              })}
            </div>
          )}

          {goalsEnabled && strategicGoals.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {isUk ? 'Прив’язка до цілі (необов’язково)' : 'Linked goal (optional)'}
              </label>
              <select
                value={habitDraft.linkedGoalId}
                onChange={e =>
                  setHabitDraft(p => ({
                    ...p,
                    linkedGoalId: e.target.value ? Number(e.target.value) : '',
                  }))
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="">{isUk ? 'Без прив’язки' : 'None'}</option>
                {strategicGoals.map(g => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setHabitModalOpen(false)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={saveHabitModal}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium"
            >
              {t('common.save')}
            </button>
          </div>
        </div>
      </Modal>

      {/* AI Goal Decomposition Modal */}
      <Modal
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        title={isUk ? 'ШІ-декомпозиція цілі' : 'AI goal breakdown'}
      >
        <div className="space-y-4">
          {!aiTargetGoal && !aiResult && !aiLoading && (
            <div className="space-y-3">
              <input
                type="text"
                value={aiNewGoalTitle}
                onChange={e => setAiNewGoalTitle(e.target.value)}
                placeholder={isUk ? 'Назва цілі...' : 'Goal title...'}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <textarea
                rows={2}
                value={aiNewGoalResult}
                onChange={e => setAiNewGoalResult(e.target.value)}
                placeholder={isUk ? 'Бажаний результат (необов’язково)' : 'Desired result (optional)'}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={aiNewGoalAreaId}
                  onChange={e => setAiNewGoalAreaId(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-100"
                >
                  {lifeAreas.map(a => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={aiNewGoalDeadline}
                  onChange={e => setAiNewGoalDeadline(e.target.value)}
                  placeholder={isUk ? 'Горизонт (напр. 3 міс.)' : 'Horizon (optional)'}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-100"
                />
              </div>
              <button
                type="button"
                disabled={!aiNewGoalTitle.trim()}
                onClick={() =>
                  void runAiDecomposition({
                    title: aiNewGoalTitle,
                    desiredResult: aiNewGoalResult,
                    areaId: aiNewGoalAreaId,
                    deadline: aiNewGoalDeadline,
                  })
                }
                className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-2.5 text-sm font-medium"
              >
                {isUk ? 'Побудувати варіанти плану' : 'Generate plan options'}
              </button>
            </div>
          )}

          {aiLoading && (
            <div className="py-10 text-center space-y-2">
              <Loader2 className="h-6 w-6 animate-spin text-blue-600 mx-auto" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isUk ? 'Готуємо підходи та кроки...' : 'Preparing structured approaches...'}
              </p>
            </div>
          )}

          <AiErrorCallout
            error={aiError as string | Error | null}
            onRetry={() => {
              if (aiTargetGoal) {
                void runAiDecomposition({
                  title: aiTargetGoal.title,
                  desiredResult: aiTargetGoal.desiredResult,
                  areaId: aiTargetGoal.lifeAreaId,
                  deadline: aiTargetGoal.deadline,
                  existingSteps: aiTargetGoal.steps.map(s => s.title),
                });
              } else if (aiNewGoalTitle.trim()) {
                void runAiDecomposition({
                  title: aiNewGoalTitle,
                  desiredResult: aiNewGoalResult,
                  areaId: aiNewGoalAreaId,
                  deadline: aiNewGoalDeadline,
                });
              }
            }}
          />

          {aiResult && (
            <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {aiResult.advice}
              </p>

              {aiResult.approaches && aiResult.approaches.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {aiResult.approaches.map((app: StrategyApproach, idx: number) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => syncApproachSelections(aiResult, idx)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                        selectedApproachIdx === idx
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {app.name}
                    </button>
                  ))}
                </div>
              )}

              {(() => {
                const app = aiResult.approaches?.[selectedApproachIdx];
                const stepsList = app ? app.steps : aiResult.steps;
                const tasksList = app ? app.tasks : aiResult.tasks;
                return (
                  <div className="space-y-4">
                    {app?.summary && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">{app.summary}</p>
                    )}

                    {/* Confirm Steps */}
                    {stepsList.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {isUk ? 'Кроки для додавання' : 'Steps to add'}
                        </p>
                        {stepsList.map((st, idx) => (
                          <label
                            key={idx}
                            className="flex items-start gap-2 rounded-lg border border-slate-100 dark:border-slate-800 px-3 py-2 text-xs cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={selectedStepIdxs.includes(idx)}
                              onChange={e =>
                                setSelectedStepIdxs(prev =>
                                  e.target.checked ? [...prev, idx] : prev.filter(x => x !== idx)
                                )
                              }
                              className="mt-0.5 rounded text-blue-600"
                            />
                            <span className="text-slate-800 dark:text-slate-200">{st.title}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {/* Confirm Tasks */}
                    {tasksList.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {isUk ? 'Задачі у беклог цілі (без прив’язки до дати)' : 'Backlog tasks (undated)'}
                        </p>
                        {tasksList.map((tk, idx) => (
                          <label
                            key={idx}
                            className="flex items-start gap-2 rounded-lg border border-slate-100 dark:border-slate-800 px-3 py-2 text-xs cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={selectedTaskIdxs.includes(idx)}
                              onChange={e =>
                                setSelectedTaskIdxs(prev =>
                                  e.target.checked ? [...prev, idx] : prev.filter(x => x !== idx)
                                )
                              }
                              className="mt-0.5 rounded text-blue-600"
                            />
                            <span className="text-slate-800 dark:text-slate-200">{tk.title}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {app?.suggestedHabit && habitsEnabled && (
                      <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeSuggestedHabit}
                          onChange={e => setIncludeSuggestedHabit(e.target.checked)}
                          className="rounded text-blue-600"
                        />
                        <span>
                          {isUk ? 'Додати звичку' : 'Add habit'}: {app.suggestedHabit.icon}{' '}
                          {app.suggestedHabit.name}
                        </span>
                      </label>
                    )}

                    {app?.suggestedFinanceGoal && financeEnabled && (
                      <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeSuggestedFinance}
                          onChange={e => setIncludeSuggestedFinance(e.target.checked)}
                          className="rounded text-blue-600"
                        />
                        <span>
                          {isUk ? 'Додати фінансову ціль' : 'Add savings goal'}:{' '}
                          {app.suggestedFinanceGoal.title} (
                          {formatMoney(app.suggestedFinanceGoal.target, 'UAH', language)})
                        </span>
                      </label>
                    )}
                  </div>
                );
              })()}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAiModalOpen(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  onClick={applyAiDecomposition}
                  className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium"
                >
                  {isUk ? 'Зберегти вибране' : 'Confirm & add'}
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
