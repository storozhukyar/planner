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
import { PageHero } from '../components/PageHero';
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
import { getSavingsGoalScope, matchesGoalScope } from '../utils/fop';
import { getNotesForGoal } from '../utils/notes';
import { computeGoalProgressPct, normalizeStrategicGoal } from '../utils/signals';
import { getEffectiveThemeTokens } from '../themes/colorPalettes';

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

const AREA_COLOR_STYLE: Record<
  LifeArea['color'],
  { dot: string; badge: string; bar: string }
> = {
  blue: {
    dot: 'bg-sky-500',
    badge: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
    bar: 'bg-sky-500',
  },
  indigo: {
    dot: 'bg-indigo-500',
    badge: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
    bar: 'bg-indigo-500',
  },
  teal: {
    dot: 'bg-teal-500',
    badge: 'bg-teal-500/12 text-teal-700 dark:text-teal-300',
    bar: 'bg-teal-500',
  },
  emerald: {
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
    bar: 'bg-emerald-500',
  },
  amber: {
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
    bar: 'bg-amber-500',
  },
  slate: {
    dot: 'bg-slate-500',
    badge: 'bg-slate-500/12 text-slate-700 dark:text-slate-300',
    bar: 'bg-slate-500',
  },
  rose: {
    dot: 'bg-rose-500',
    badge: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
    bar: 'bg-rose-500',
  },
  stone: {
    dot: 'bg-stone-500',
    badge: 'bg-stone-500/12 text-stone-700 dark:text-stone-300',
    bar: 'bg-stone-500',
  },
};

const HABIT_ICONS = ['🎯', '💪', '📚', '🧘', '💧', '🏃', '✍️', '🌱', '🧠', '🌙'];

export function Strategy() {
  const {
    userProfile,
    updateUserProfile,
    uiPreferences,
    isDarkMode,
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
  const themeTokens = useMemo(
    () =>
      getEffectiveThemeTokens(uiPreferences.designTheme, isDarkMode, {
        primaryHex: uiPreferences.customPrimaryHex,
        chartAccentHex: uiPreferences.customChartHex,
      }),
    [uiPreferences.designTheme, uiPreferences.customPrimaryHex, uiPreferences.customChartHex, isDarkMode]
  );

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

  const personalGoals = useMemo(
    () => strategicGoals.filter(g => matchesGoalScope(g, 'personal')),
    [strategicGoals]
  );

  const personalSavingsGoals = useMemo(
    () => savingsGoals.filter(sg => getSavingsGoalScope(sg) === 'personal'),
    [savingsGoals]
  );

  const weeklyFocusGoals = useMemo(
    () =>
      personalGoals.filter(g => (g.status || 'active') === 'active' && Boolean(g.isWeeklyActive)),
    [personalGoals]
  );

  const filteredGoals = useMemo(
    () =>
      personalGoals.filter(g => {
        if (selectedAreaId !== 'all' && (g.lifeAreaId || 'personal_growth') !== selectedAreaId) {
          return false;
        }
        const st = g.status || 'active';
        if (statusFilter !== 'all' && st !== statusFilter) return false;
        return true;
      }),
    [personalGoals, selectedAreaId, statusFilter]
  );

  const strategySummary = useMemo(() => {
    const active = personalGoals.filter(g => (g.status || 'active') === 'active');
    const avgProgress =
      active.length > 0
        ? Math.round(active.reduce((s, g) => s + computeGoalProgressPct(g, tasks), 0) / active.length)
        : 0;
    const avgHabitAdh =
      habits.length > 0
        ? Math.round(habits.reduce((s, h) => s + getHabitWeeklyAdherence(h, todayStr).adherencePct, 0) / habits.length)
        : 0;
    const doneHabitsToday = habits.filter(h => isHabitDoneForDate(h, todayStr)).length;
    return {
      activeCount: active.length,
      completedCount: personalGoals.filter(g => g.status === 'completed').length,
      avgProgress,
      avgHabitAdh,
      doneHabitsToday,
    };
  }, [personalGoals, tasks, habits, todayStr]);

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
    const addingWeeklySlot =
      goalDraft.isWeeklyActive &&
      goalDraft.status === 'active' &&
      (!editingGoal || !editingGoal.isWeeklyActive || (editingGoal.status || 'active') !== 'active');

    let effectiveWeeklyActive = goalDraft.isWeeklyActive;
    if (addingWeeklySlot && weeklyFocusGoals.length >= 3) {
      effectiveWeeklyActive = false;
      toast.warning(
        isUk
          ? 'У тижневому фокусі вже 3 цілі — ціль збережено без тижневого закріплення'
          : 'Weekly focus is capped at 3 goals — saved without weekly focus pin'
      );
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
          isWeeklyActive: effectiveWeeklyActive,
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
        isWeeklyActive: effectiveWeeklyActive,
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
      toast.warning(
        isUk
          ? 'У тижневому фокусі вже 3 цілі — зніміть одну, щоб додати нову'
          : 'Weekly focus is limited to 3 active goals — unpin one first'
      );
      return;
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
    privacyOverride?: Partial<typeof aiPrivacy>;
  }) => {
    if (!params.title.trim()) return;
    const effectivePrivacy = params.privacyOverride
      ? { ...aiPrivacy, ...params.privacyOverride }
      : aiPrivacy;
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
        aiPrivacy: effectivePrivacy,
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
        color: themeTokens.primary,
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
    <div className="p-4 sm:p-6 lg:p-7 space-y-5 max-w-[1440px] mx-auto">
      {/* Header */}
      <PageHero
        icon={<Target className="h-4.5 w-4.5" />}
        iconClassName="bg-violet-500/12 text-violet-600 dark:text-violet-400"
        title={t('nav.goals')}
        subtitle={
          isUk
            ? 'Сфери життя, 1–3 тижневі цілі та гнучкі звички без перевантаження'
            : 'Life areas, 1–3 weekly focus goals, and flexible non-punitive habits'
        }
        actions={
          goalsEnabled ? (
            <>
              <button
                type="button"
                onClick={openCreateGoalModal}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover transition-colors whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>{isUk ? 'Нова ціль' : 'New goal'}</span>
              </button>
              <button
                type="button"
                onClick={() => openAiAssistant({ tab: 'co-plan', focus: 'goal' })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                <span>{isUk ? 'Діалог з ШІ' : 'Co-plan with AI'}</span>
              </button>
              <button
                type="button"
                onClick={() => openAiForGoal(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/90 backdrop-blur-xs px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                <span>{isUk ? 'Декомпозиція цілі' : 'Break down goal'}</span>
              </button>
            </>
          ) : undefined
        }
      />

      {/* Stage 2 Early Activation Banner if Goals & Habits are not yet unlocked/enabled */}
      {!goalsEnabled && !habitsEnabled ? (
        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-4 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-400">
              <Compass className="h-5 w-5" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-foreground">
                {isUk ? 'Цілі та гнучкі звички' : 'Goals & Flexible Habits'}
              </h2>
              <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
                {isUk
                  ? 'Цей розділ допоможе планувати ключові цілі, кроки та підтримувати щоденні звички. Активуйте його, коли будете готові.'
                  : 'This section helps you plan key goals, milestones, and sustainable daily habits. Enable it whenever you are ready.'}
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-xs transition-colors"
            >
              <Target className="h-4 w-4" />
              <span>{isUk ? 'Активувати розділ' : 'Enable section'}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 4 KPI Summary Cards matching Dashboard */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between gap-3 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-400">
                  <Target size={18} />
                </div>
                <span className="text-xs font-medium text-muted-foreground truncate">
                  {isUk ? 'Активні цілі' : 'Active goals'}
                </span>
              </div>
              <div>
                <span className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-foreground leading-none">
                  {strategySummary.activeCount}
                </span>
                <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium truncate font-mono tabular-nums">
                  {strategySummary.completedCount} {isUk ? 'завершено' : 'completed'}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between gap-3 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
                  <Compass size={18} />
                </div>
                <span className="text-xs font-medium text-muted-foreground truncate">
                  {isUk ? 'Фокус тижня' : 'Weekly focus'}
                </span>
              </div>
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-foreground leading-none">
                    {weeklyFocusGoals.length}/3
                  </span>
                  <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                    {lifeAreas.length} {isUk ? 'сфер' : 'areas'}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-sky-500 transition-all"
                    style={{ width: `${Math.min(100, Math.round((weeklyFocusGoals.length / 3) * 100))}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between gap-3 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 size={18} />
                </div>
                <span className="text-xs font-medium text-muted-foreground truncate">
                  {isUk ? 'Середній прогрес' : 'Average progress'}
                </span>
              </div>
              <div className="space-y-2">
                <span className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 leading-none block">
                  {strategySummary.avgProgress}%
                </span>
                <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${Math.max(strategySummary.avgProgress > 0 ? 6 : 0, strategySummary.avgProgress)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-between gap-3 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
                  <Sparkles size={18} />
                </div>
                <span className="text-xs font-medium text-muted-foreground truncate">
                  {isUk ? 'Ритм звичок (7д)' : 'Habit rhythm (7d)'}
                </span>
              </div>
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl sm:text-[26px] font-bold font-mono tabular-nums text-foreground leading-none">
                    {strategySummary.avgHabitAdh}%
                  </span>
                  <span className="text-[11px] font-semibold font-mono tabular-nums text-amber-600 dark:text-amber-400 whitespace-nowrap">
                    {strategySummary.doneHabitsToday}/{habits.length}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground truncate">
                  {isUk ? 'сьогодні відмічено' : 'checked today'}
                </p>
              </div>
            </div>
          </section>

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
            <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xs">
              {/* Personal Vision */}
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 pb-3 border-b border-border">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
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
                        className="flex-1 rounded-lg border border-border bg-muted/60 px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30"
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            updateUserProfile({ vision: visionDraft.trim() });
                            setEditingVision(false);
                            toast.success(isUk ? 'Вектор збережено' : 'Vision saved');
                          }}
                          className="rounded-lg bg-primary text-primary-foreground px-3 py-1.5 text-xs font-medium"
                        >
                          {t('common.save')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingVision(false)}
                          className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
                        >
                          {t('common.cancel')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-foreground">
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
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary-ink hover:underline shrink-0"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>{isUk ? 'Редагувати' : 'Edit'}</span>
                  </button>
                )}
              </div>

              {/* Life Areas Filter Row */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {isUk ? 'Сфери життя' : 'Life areas'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setAreaModalOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary-ink hover:underline"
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
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                    }`}
                  >
                    {isUk ? 'Усі' : 'All'} ({personalGoals.length})
                  </button>
                  {lifeAreas.map(area => {
                    const count = personalGoals.filter(
                      g => (g.lifeAreaId || 'personal_growth') === area.id
                    ).length;
                    const active = selectedAreaId === area.id;
                    const areaStyle = AREA_COLOR_STYLE[area.color] || AREA_COLOR_STYLE.blue;
                    return (
                      <button
                        key={area.id}
                        type="button"
                        onClick={() => setSelectedAreaId(active ? 'all' : area.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            active ? 'bg-primary-foreground' : areaStyle.dot
                          }`}
                        />
                        <span>{area.name}</span>
                        {count > 0 ? <span className="font-mono tabular-nums">({count})</span> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* GOALS SECTION */}
          {!goalsEnabled ? (
            <div className="rounded-2xl border border-border bg-card p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {isUk ? 'Модуль «Цілі» вимкнений' : 'Goals module is turned off'}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {isUk
                    ? 'Увімкніть його, щоб працювати зі сферами життя та тижневим фокусом.'
                    : 'Turn it on to plan life areas and weekly focus goals.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => activateEvolutionModule('goals')}
                className="rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-3.5 py-2 text-xs font-medium"
              >
                {isUk ? 'Увімкнути Цілі' : 'Enable Goals'}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Weekly Focus Section (1-3 Active Goals) */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm sm:text-base font-semibold text-foreground flex items-center gap-2">
                    <Target className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                    <span>
                      {isUk
                        ? `Фокус цього тижня (${weeklyFocusGoals.length}/3)`
                        : `Weekly focus (${weeklyFocusGoals.length}/3)`}
                    </span>
                  </h2>
                </div>

                {weeklyFocusGoals.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-6 text-sm text-muted-foreground shadow-xs">
                    {isUk
                      ? 'Позначте 1–3 активні цілі кнопкою «У фокусі тижня», щоб бачити їх пріоритетно.'
                      : 'Pin 1–3 active goals for weekly focus so you stay clear on priorities.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    {weeklyFocusGoals.map(goal => {
                      const pct = computeGoalProgressPct(goal, tasks);
                      const areaObj = areaMap.get(goal.lifeAreaId || '');
                      const areaName = areaObj?.name;
                      const areaStyle = AREA_COLOR_STYLE[areaObj?.color || 'blue'] || AREA_COLOR_STYLE.blue;
                      return (
                        <div
                          key={`wf-${goal.id}`}
                          className="rounded-2xl border border-violet-500/25 bg-card p-4 sm:p-5 space-y-2.5 shadow-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setExpandedGoalId(goal.id)}
                              className="text-left text-sm font-semibold text-foreground hover:text-violet-600 dark:hover:text-violet-400 line-clamp-2"
                            >
                              {goal.title}
                            </button>
                            <span
                              className={`text-xs font-semibold font-mono tabular-nums shrink-0 ${
                                pct >= 70
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-violet-600 dark:text-violet-400'
                              }`}
                            >
                              {pct}%
                            </span>
                          </div>

                          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                pct >= 70 ? 'bg-emerald-500' : areaStyle.bar
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>

                          {goal.nextAction && (
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              <span className="font-medium text-foreground">
                                {isUk ? 'Наступний крок: ' : 'Next: '}
                              </span>
                              {goal.nextAction}
                            </p>
                          )}

                          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                            <span className={`h-2 w-2 rounded-full shrink-0 ${areaStyle.dot}`} />
                            <span className="truncate">
                              {areaName || (isUk ? 'Загальне' : 'General')}
                              {goal.deadline ? ` · ${goal.deadline}` : ''}
                            </span>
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
                  <h2 className="text-sm sm:text-base font-semibold text-foreground">
                    {isUk ? 'Усі цілі' : 'All goals'}
                  </h2>
                  <div className="inline-flex rounded-xl border border-border bg-muted/50 p-0.5 text-xs">
                    {(['active', 'paused', 'completed', 'all'] as const).map(st => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-colors ${
                          statusFilter === st
                            ? 'bg-card text-foreground shadow-xs'
                            : 'text-muted-foreground hover:text-foreground'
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
                  <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center space-y-3 shadow-xs">
                    <Target className="h-8 w-8 text-muted-foreground/50 mx-auto" />
                    <p className="text-sm font-medium text-foreground">
                      {isUk ? 'У цьому фільтрі цілей поки немає' : 'No goals in this view yet'}
                    </p>
                    <button
                      type="button"
                      onClick={openCreateGoalModal}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2 text-xs font-medium"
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
                      const areaObj = areaMap.get(goal.lifeAreaId || '');
                      const areaName = areaObj?.name;
                      const areaStyle = AREA_COLOR_STYLE[areaObj?.color || 'blue'] || AREA_COLOR_STYLE.blue;
                      const goalTasks = tasks.filter(tk => tk.goalId === goal.id);
                      const goalNotes = getNotesForGoal(notes, goal.id);
                      const goalSavings = personalSavingsGoals.filter(sg => sg.strategicGoalId === goal.id);
                      const statusLabel =
                        goal.status === 'completed'
                          ? isUk ? 'Завершена' : 'Completed'
                          : goal.status === 'paused'
                          ? isUk ? 'На паузі' : 'Paused'
                          : isUk ? 'Активна' : 'Active';
                      const statusTone =
                        goal.status === 'completed'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : goal.status === 'paused'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-sky-600 dark:text-sky-400';

                      return (
                        <div
                          key={goal.id}
                          className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs"
                        >
                          {/* Goal Header Row */}
                          <div className="p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <button
                              type="button"
                              onClick={() => setExpandedGoalId(isExpanded ? null : goal.id)}
                              className="flex-1 text-left min-w-0 space-y-1.5"
                            >
                              <div className="flex items-center gap-2">
                                <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${areaStyle.dot}`} />
                                <span className="text-base font-semibold text-foreground truncate">
                                  {goal.title}
                                </span>
                                <span
                                  className={`text-xs font-semibold font-mono tabular-nums shrink-0 ${
                                    pct >= 70
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-violet-600 dark:text-violet-400'
                                  }`}
                                >
                                  {pct}%
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground tabular-nums truncate">
                                <span className="text-foreground/80 font-medium">
                                  {areaName || (isUk ? 'Загальне' : 'General')}
                                </span>
                                {' · '}
                                <span className={`font-medium ${statusTone}`}>{statusLabel}</span>
                                {goal.isWeeklyActive ? (
                                  <span className="text-violet-600 dark:text-violet-400 font-medium">
                                    {isUk ? ' · У фокусі тижня' : ' · Weekly focus'}
                                  </span>
                                ) : null}
                                {goal.deadline ? ` · ${goal.deadline}` : ''}
                                {goal.steps.length > 0 && ` · ${goal.steps.filter(s => s.done).length}/${goal.steps.length} ${isUk ? 'кроків' : 'steps'}`}
                                {goalTasks.length > 0 && ` · ${goalTasks.filter(x => !x.completed).length} ${isUk ? 'акт. задач' : 'open tasks'}`}
                                {goalNotes.length > 0 && ` · ${goalNotes.length} ${isUk ? 'нотаток' : 'notes'}`}
                              </p>
                            </button>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleWeeklyActive(goal)}
                                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                                  goal.isWeeklyActive
                                    ? 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border border-violet-500/30'
                                    : 'border border-border text-muted-foreground hover:bg-muted/60 hover:text-foreground'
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
                                className="rounded-lg p-2 text-violet-600/80 dark:text-violet-400/85 hover:text-violet-600 dark:hover:text-violet-300 hover:bg-violet-500/12 transition-colors"
                              >
                                <Sparkles className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditGoalModal(goal)}
                                title={isUk ? 'Редагувати' : 'Edit'}
                                className="rounded-lg p-2 text-muted-foreground hover:text-foreground hover:bg-muted/60"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteGoalTarget(goal)}
                                title={isUk ? 'Видалити' : 'Delete'}
                                className="rounded-lg p-2 text-rose-600/80 dark:text-rose-400/85 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/12 transition-colors"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setExpandedGoalId(isExpanded ? null : goal.id)}
                                className="rounded-lg p-2 text-muted-foreground hover:text-foreground"
                              >
                                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                              </button>
                            </div>
                          </div>

                          {/* Expanded Workspace */}
                          {isExpanded && (
                            <div className="border-t border-border p-4 sm:p-5 space-y-5 bg-muted/35">
                              {/* Desired result & Next action */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                                    {isUk ? 'Бажаний результат' : 'Desired result'}
                                  </p>
                                  <p className="text-sm text-foreground">
                                    {goal.desiredResult || (isUk ? 'Не вказано' : 'Not specified')}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                                    {isUk ? 'Наступна конкретна дія' : 'Next Action'}
                                  </p>
                                  <input
                                    type="text"
                                    value={goal.nextAction || ''}
                                    onChange={e =>
                                      updateStrategicGoal({ ...goal, nextAction: e.target.value })
                                    }
                                    placeholder={isUk ? 'Що зробите першим кроком...' : 'What is the very next step...'}
                                    className="w-full rounded-lg border border-border bg-card px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                                  />
                                </div>
                              </div>

                              {/* Steps & Linked Tasks 2-column grid */}
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                                {/* Steps */}
                                <div className="space-y-2.5">
                                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    {isUk ? 'Кроки цілі' : 'Milestones & steps'}
                                  </p>
                                  <div className="space-y-1.5">
                                    {goal.steps.map(step => (
                                      <div
                                        key={step.id}
                                        className="flex items-start justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2"
                                      >
                                        <button
                                          type="button"
                                          onClick={() => toggleGoalStep(goal, step.id)}
                                          className="flex items-start gap-2 text-left flex-1 min-w-0"
                                        >
                                          {step.done ? (
                                            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                          ) : (
                                            <Circle className="h-4 w-4 text-muted-foreground/60 shrink-0 mt-0.5" />
                                          )}
                                          <div className="min-w-0">
                                            <p
                                              className={`text-sm ${
                                                step.done
                                                  ? 'line-through text-muted-foreground'
                                                  : 'text-foreground'
                                              }`}
                                            >
                                              {step.title}
                                            </p>
                                            {(step.deadline || step.comment) && (
                                              <p className="text-[11px] text-muted-foreground truncate">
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
                                            className="p-1 text-muted-foreground hover:text-foreground"
                                          >
                                            <Pencil className="h-3.5 w-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => removeGoalStep(goal, step.id)}
                                            className="p-1 rounded text-rose-600/75 dark:text-rose-400/80 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/12"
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
                                      className="flex-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => addInlineStep(goal)}
                                      className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60"
                                    >
                                      {isUk ? 'Додати' : 'Add'}
                                    </button>
                                  </div>
                                </div>

                                {/* Linked Tasks (created undated in Inbox/goal backlog, optional "On today") */}
                                <div className="space-y-2.5">
                                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    {isUk ? 'Задачі цілі' : 'Goal tasks'}
                                  </p>
                                  <div className="space-y-1.5">
                                    {goalTasks.map(tk => (
                                      <div
                                        key={tk.id}
                                        className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2"
                                      >
                                        <button
                                          type="button"
                                          onClick={() => toggleTask(tk.id)}
                                          className="flex items-center gap-2 text-left flex-1 min-w-0"
                                        >
                                          {tk.completed ? (
                                            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                          ) : (
                                            <Circle className="h-4 w-4 text-muted-foreground/60 shrink-0" />
                                          )}
                                          <span
                                            className={`text-sm truncate ${
                                              tk.completed
                                                ? 'line-through text-muted-foreground'
                                                : 'text-foreground'
                                            }`}
                                          >
                                            {tk.title}
                                          </span>
                                        </button>

                                        <div className="flex items-center gap-2 shrink-0 text-[11px] text-muted-foreground tabular-nums">
                                          {tk.date ? (
                                            <span>{tk.date}</span>
                                          ) : !tk.completed ? (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                updateTask({ ...tk, date: todayStr })
                                              }
                                              className="text-primary-ink hover:underline font-medium"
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
                                      className="flex-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => addGoalBacklogTask(goal)}
                                      className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60"
                                    >
                                      {isUk ? 'Додати' : 'Add'}
                                    </button>
                                  </div>
                                </div>
                              </div>

                              {/* Linked Knowledge Notes & Optional Savings */}
                              <div className="space-y-2.5 pt-2 border-t border-border">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                                    <span className="font-semibold text-muted-foreground flex items-center gap-1">
                                      <FileText className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                                      {isUk ? 'Нотатки:' : 'Notes:'}
                                    </span>
                                    {goalNotes.map(gn => (
                                      <span key={gn.id} className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5">
                                        <button
                                          type="button"
                                          onClick={() => navigate(`/notes?note=${gn.id}`)}
                                          className="text-amber-700 dark:text-amber-300 hover:underline font-medium"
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
                                          className="text-rose-600/75 dark:text-rose-400/80 hover:text-rose-600 dark:hover:text-rose-300"
                                          title={isUk ? 'Відв’язати' : 'Unlink'}
                                        >
                                          <X className="h-3 w-3" />
                                        </button>
                                      </span>
                                    ))}
                                    <button
                                      type="button"
                                      onClick={() => createLinkedNoteForGoal(goal)}
                                      className="inline-flex items-center gap-1 text-muted-foreground hover:text-amber-600 dark:hover:text-amber-400"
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
                                      <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                                        <select
                                          value={pick}
                                          onChange={e =>
                                            setGoalNoteLinkPick(p => ({ ...p, [goal.id]: e.target.value }))
                                          }
                                          className="min-w-0 flex-1 sm:flex-initial rounded-lg border border-border bg-card px-2 py-1 text-xs max-w-full sm:max-w-[200px]"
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
                                          className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium disabled:opacity-40"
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
                                    className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-medium tabular-nums"
                                  >
                                    <Landmark className="h-3.5 w-3.5" />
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
          <section className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-border">
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-foreground">
                  {isUk ? 'Гнучкі звички' : 'Flexible habits'}
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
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
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                    <span>{isUk ? 'Підібрати з ШІ' : 'Co-plan habits'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={openCreateHabitModal}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{isUk ? 'Додати звичку' : 'Add habit'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => activateEvolutionModule('habits')}
                  className="rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-3.5 py-2 text-xs font-medium"
                >
                  {isUk ? 'Увімкнути Звички' : 'Enable Habits'}
                </button>
              )}
            </div>

            {habitsEnabled && (
              <div className="p-4 sm:p-5">
              {habits.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border px-6 py-8 text-center">
                  <p className="text-sm text-muted-foreground">
                    {isUk
                      ? 'Додайте 1–3 ключові звички у зручному для вас ритмі.'
                      : 'Add 1–3 supportive habits in a sustainable rhythm.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {habits.map(habit => {
                    const doneToday = isHabitDoneForDate(habit, todayStr);
                    const restToday = isHabitRestDay(habit, todayStr);
                    const adh = getHabitWeeklyAdherence(habit, todayStr);
                    const linkedGoal = habit.linkedGoalId
                      ? personalGoals.find(g => g.id === habit.linkedGoalId)
                      : undefined;

                    return (
                      <div
                        key={habit.id}
                        className="rounded-2xl border border-border bg-muted/20 p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-lg shrink-0">{habit.icon || '🎯'}</span>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-foreground truncate">
                                {habit.name}
                              </p>
                              <p className="text-xs text-muted-foreground tabular-nums truncate">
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
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeHabit(habit.id)}
                              className="p-1.5 rounded-lg text-rose-600/80 dark:text-rose-400/85 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/12 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleHabit(habit.id, todayStr)}
                              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                                doneToday
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                  : 'border border-border text-foreground hover:bg-emerald-500/10 hover:border-emerald-500/35'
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
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35'
                                  : 'text-muted-foreground hover:bg-amber-500/10 hover:text-amber-700 dark:hover:text-amber-300'
                              }`}
                            >
                              <Coffee className="h-3.5 w-3.5" />
                              <span>{isUk ? 'Відпочинок' : 'Rest day'}</span>
                            </button>
                          </div>

                          <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 font-mono tabular-nums">
                            {(habit.scheduleType || 'daily') === 'weekly_target'
                              ? isUk
                                ? `За 28 дн.: ${habit.streak}×`
                                : `28d: ${habit.streak}×`
                              : `${isUk ? 'Серія' : 'Streak'}: ${habit.streak}${t('common.daysShort')}`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              </div>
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
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              {isUk ? 'Назва цілі' : 'Goal title'}
            </label>
            <input
              type="text"
              value={goalDraft.title}
              onChange={e => setGoalDraft(p => ({ ...p, title: e.target.value }))}
              placeholder={isUk ? 'Наприклад: Запустити особистий сайт' : 'e.g., Launch personal website'}
              className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                {isUk ? 'Сфера життя' : 'Life area'}
              </label>
              <select
                value={goalDraft.lifeAreaId}
                onChange={e => setGoalDraft(p => ({ ...p, lifeAreaId: e.target.value }))}
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
              >
                {lifeAreas.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                {isUk ? 'Орієнтовний горизонт (необов’язково)' : 'Target horizon (optional)'}
              </label>
              <input
                type="text"
                value={goalDraft.deadline}
                onChange={e => setGoalDraft(p => ({ ...p, deadline: e.target.value }))}
                placeholder={isUk ? 'Наприклад: Березень 2027' : 'e.g., Q2 2027'}
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              {isUk ? 'Бажаний результат' : 'Desired result'}
            </label>
            <textarea
              rows={2}
              value={goalDraft.desiredResult}
              onChange={e => setGoalDraft(p => ({ ...p, desiredResult: e.target.value }))}
              placeholder={isUk ? 'Як ви зрозумієте, що ціль досягнута?' : 'What does success look like?'}
              className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              {isUk ? 'Наступна дія (Next Action)' : 'Next Action'}
            </label>
            <input
              type="text"
              value={goalDraft.nextAction}
              onChange={e => setGoalDraft(p => ({ ...p, nextAction: e.target.value }))}
              placeholder={isUk ? 'Найперший простий крок...' : 'Very first concrete step...'}
              className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={goalDraft.isWeeklyActive}
                onChange={e => setGoalDraft(p => ({ ...p, isWeeklyActive: e.target.checked }))}
                className="rounded border-border text-primary-ink focus:ring-ring"
              />
              <span>{isUk ? 'Поставити у фокус цього тижня' : 'Pin to weekly focus'}</span>
            </label>

            {editingGoal && (
              <select
                value={goalDraft.status}
                onChange={e => setGoalDraft(p => ({ ...p, status: e.target.value as StrategicGoalStatus }))}
                className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs text-foreground"
              >
                <option value="active">{isUk ? 'Активна' : 'Active'}</option>
                <option value="paused">{isUk ? 'На паузі' : 'Paused'}</option>
                <option value="completed">{isUk ? 'Завершена' : 'Completed'}</option>
              </select>
            )}
          </div>

          {!editingGoal && (
            <div className="space-y-2 pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted-foreground">
                  {isUk ? 'Початкові кроки (необов’язково)' : 'Initial steps (optional)'}
                </label>
                <button
                  type="button"
                  onClick={() => setGoalStepsDraft(p => [...p, ''])}
                  className="text-xs font-medium text-primary-ink hover:underline"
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
                  className="w-full rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground"
                />
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={saveGoalModal}
              className="rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2 text-sm font-medium"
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
              className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
            <input
              type="text"
              value={editingStep.step.deadline || ''}
              onChange={e =>
                setEditingStep({ ...editingStep, step: { ...editingStep.step, deadline: e.target.value } })
              }
              placeholder={isUk ? 'Термін (необов’язково)' : 'Deadline (optional)'}
              className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
            <textarea
              rows={2}
              value={editingStep.step.comment || ''}
              onChange={e =>
                setEditingStep({ ...editingStep, step: { ...editingStep.step, comment: e.target.value } })
              }
              placeholder={isUk ? 'Коментар' : 'Comment'}
              className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingStep(null)}
                className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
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
                className="rounded-xl bg-primary text-primary-foreground px-4 py-2 text-sm font-medium"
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
            <p className="text-sm text-muted-foreground">
              {isUk
                ? `Ціль «${deleteGoalTarget.title}» та її кроки будуть видалені.`
                : `Goal "${deleteGoalTarget.title}" and its steps will be deleted.`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteGoalTarget(null)}
                className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-sm font-medium transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                <span>{t('common.delete')}</span>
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
            {lifeAreas.map(area => {
              const areaStyle = AREA_COLOR_STYLE[area.color] || AREA_COLOR_STYLE.blue;
              return (
                <div
                  key={area.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm"
                >
                  <span className="inline-flex items-center gap-2 text-foreground">
                    <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${areaStyle.dot}`} />
                    <span>{area.name}</span>
                  </span>
                  {!area.isPreset && (
                    <button
                      type="button"
                      onClick={() => removeLifeArea(area.id)}
                      className="rounded-md p-1 text-rose-600/80 dark:text-rose-400/85 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/12 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-border space-y-2">
            <label className="block text-xs font-medium text-muted-foreground">
              {isUk ? 'Додати власну сферу' : 'Add custom life area'}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newAreaName}
                onChange={e => setNewAreaName(e.target.value)}
                placeholder={isUk ? 'Назва сфери...' : 'Area name...'}
                className="flex-1 rounded-xl border border-border bg-card px-3 py-1.5 text-sm text-foreground"
              />
              <select
                value={newAreaColor}
                onChange={e => setNewAreaColor(e.target.value as LifeArea['color'])}
                className="rounded-xl border border-border bg-card px-2.5 py-1.5 text-xs text-foreground"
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
                className="rounded-xl bg-primary text-primary-foreground px-3 py-1.5 text-xs font-medium"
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
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              {isUk ? 'Назва' : 'Name'}
            </label>
            <input
              type="text"
              value={habitDraft.name}
              onChange={e => setHabitDraft(p => ({ ...p, name: e.target.value }))}
              placeholder={isUk ? 'Наприклад: 20 хв читання' : 'e.g., Read 20 mins'}
              className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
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
                      ? 'border-primary bg-accent'
                      : 'border-border'
                  }`}
                >
                  {ic}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">
              {isUk ? 'Ритм виконання' : 'Schedule rhythm'}
            </label>
            <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-1.5 text-xs">
              {(['daily', 'weekly_target', 'selected_days'] as HabitScheduleType[]).map(st => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setHabitDraft(p => ({ ...p, scheduleType: st }))}
                  className={`rounded-xl border px-2.5 py-2 font-medium transition-colors ${
                    habitDraft.scheduleType === st
                      ? 'border-primary bg-accent text-accent-foreground'
                      : 'border-border text-muted-foreground hover:text-foreground'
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                {isUk ? `Ціль разів на тиждень: ${habitDraft.weeklyTarget}` : `Weekly target: ${habitDraft.weeklyTarget}`}
              </label>
              <input
                type="range"
                min={1}
                max={7}
                value={habitDraft.weeklyTarget}
                onChange={e => setHabitDraft(p => ({ ...p, weeklyTarget: Number(e.target.value) }))}
                className="w-full accent-primary"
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
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {isUk ? wd.uk : wd.en}
                  </button>
                );
              })}
            </div>
          )}

          {goalsEnabled && personalGoals.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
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
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
              >
                <option value="">{isUk ? 'Без прив’язки' : 'None'}</option>
                {personalGoals.map(g => (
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
              className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={saveHabitModal}
              className="rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2 text-sm font-medium"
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
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
              />
              <textarea
                rows={2}
                value={aiNewGoalResult}
                onChange={e => setAiNewGoalResult(e.target.value)}
                placeholder={isUk ? 'Бажаний результат (необов’язково)' : 'Desired result (optional)'}
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={aiNewGoalAreaId}
                  onChange={e => setAiNewGoalAreaId(e.target.value)}
                  className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground"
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
                  className="rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground"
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
                className="w-full rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 text-primary-foreground py-2.5 text-sm font-medium"
              >
                {isUk ? 'Побудувати варіанти плану' : 'Generate plan options'}
              </button>
            </div>
          )}

          {aiLoading && (
            <div className="py-10 text-center space-y-2">
              <Loader2 className="h-6 w-6 animate-spin text-primary-ink mx-auto" />
              <p className="text-xs text-muted-foreground">
                {isUk ? 'Готуємо підходи та кроки...' : 'Preparing structured approaches...'}
              </p>
            </div>
          )}

          <AiErrorCallout
            error={aiError as string | Error | null}
            onRetry={grant => {
              if (aiTargetGoal) {
                void runAiDecomposition({
                  title: aiTargetGoal.title,
                  desiredResult: aiTargetGoal.desiredResult,
                  areaId: aiTargetGoal.lifeAreaId,
                  deadline: aiTargetGoal.deadline,
                  existingSteps: aiTargetGoal.steps.map(s => s.title),
                  privacyOverride: grant,
                });
              } else if (aiNewGoalTitle.trim()) {
                void runAiDecomposition({
                  title: aiNewGoalTitle,
                  desiredResult: aiNewGoalResult,
                  areaId: aiNewGoalAreaId,
                  deadline: aiNewGoalDeadline,
                  privacyOverride: grant,
                });
              }
            }}
          />

          {aiResult && (
            <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
              <p className="text-sm text-foreground leading-relaxed">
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
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border text-foreground hover:bg-muted/60'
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
                      <p className="text-xs text-muted-foreground">{app.summary}</p>
                    )}

                    {/* Confirm Steps */}
                    {stepsList.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-foreground">
                          {isUk ? 'Кроки для додавання' : 'Steps to add'}
                        </p>
                        {stepsList.map((st, idx) => (
                          <label
                            key={idx}
                            className="flex items-start gap-2 rounded-lg border border-border px-3 py-2 text-xs cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={selectedStepIdxs.includes(idx)}
                              onChange={e =>
                                setSelectedStepIdxs(prev =>
                                  e.target.checked ? [...prev, idx] : prev.filter(x => x !== idx)
                                )
                              }
                              className="mt-0.5 rounded text-primary-ink"
                            />
                            <span className="text-foreground">{st.title}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {/* Confirm Tasks */}
                    {tasksList.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-foreground">
                          {isUk ? 'Задачі у беклог цілі (без прив’язки до дати)' : 'Backlog tasks (undated)'}
                        </p>
                        {tasksList.map((tk, idx) => (
                          <label
                            key={idx}
                            className="flex items-start gap-2 rounded-lg border border-border px-3 py-2 text-xs cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={selectedTaskIdxs.includes(idx)}
                              onChange={e =>
                                setSelectedTaskIdxs(prev =>
                                  e.target.checked ? [...prev, idx] : prev.filter(x => x !== idx)
                                )
                              }
                              className="mt-0.5 rounded text-primary-ink"
                            />
                            <span className="text-foreground">{tk.title}</span>
                          </label>
                        ))}
                      </div>
                    )}

                    {app?.suggestedHabit && habitsEnabled && (
                      <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeSuggestedHabit}
                          onChange={e => setIncludeSuggestedHabit(e.target.checked)}
                          className="rounded text-primary-ink"
                        />
                        <span>
                          {isUk ? 'Додати звичку' : 'Add habit'}: {app.suggestedHabit.icon}{' '}
                          {app.suggestedHabit.name}
                        </span>
                      </label>
                    )}

                    {app?.suggestedFinanceGoal && financeEnabled && (
                      <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeSuggestedFinance}
                          onChange={e => setIncludeSuggestedFinance(e.target.checked)}
                          className="rounded text-primary-ink"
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

              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setAiModalOpen(false)}
                  className="rounded-xl border border-border px-4 py-2 text-sm text-foreground hover:bg-muted/60"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  onClick={applyAiDecomposition}
                  className="rounded-xl bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2 text-sm font-medium"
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
