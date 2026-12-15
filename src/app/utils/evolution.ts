export type EvolutionStage =
  | 'organizer'
  | 'strategist'
  | 'resource_manager'
  | 'analyst'
  | 'life_architect';

export type EvolutionModuleId =
  | 'today'
  | 'planner'
  | 'notes'
  | 'basic_review'
  | 'goals'
  | 'habits'
  | 'finance'
  | 'advanced_analytics'
  | 'life_architecture';

export type LifeAreaId =
  | 'business'
  | 'career'
  | 'learning'
  | 'health'
  | 'finance'
  | 'personal_growth'
  | 'family_relationships'
  | 'leisure_travel'
  | string;

export interface LifeArea {
  id: LifeAreaId;
  name: string;
  isPreset: boolean;
  color: 'blue' | 'slate' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'teal' | 'stone';
}

export const DEFAULT_LIFE_AREAS: LifeArea[] = [
  { id: 'business', name: 'Бізнес', isPreset: true, color: 'blue' },
  { id: 'career', name: "Кар'єра", isPreset: true, color: 'indigo' },
  { id: 'learning', name: 'Навчання', isPreset: true, color: 'teal' },
  { id: 'health', name: "Здоров'я", isPreset: true, color: 'emerald' },
  { id: 'finance', name: 'Фінанси', isPreset: true, color: 'amber' },
  { id: 'personal_growth', name: 'Особистий розвиток', isPreset: true, color: 'slate' },
  { id: 'family_relationships', name: 'Родина та стосунки', isPreset: true, color: 'rose' },
  { id: 'leisure_travel', name: 'Відпочинок та подорожі', isPreset: true, color: 'stone' },
];

export interface AiPrivacySettings {
  allowTasks: boolean;
  allowNotes: boolean;
  allowGoals: boolean;
  allowHabits: boolean;
  allowFinance: boolean;
  allowCalendar: boolean;
}

export const DEFAULT_AI_PRIVACY: AiPrivacySettings = {
  allowTasks: true,
  allowNotes: false,
  allowGoals: true,
  allowHabits: true,
  allowFinance: false,
  allowCalendar: true,
};

export interface DashboardDisplayPrefs {
  showSchedule: boolean;
  showQuickNotes: boolean;
  showEvolutionStrip: boolean;
  showActiveGoals: boolean;
  showHabits: boolean;
  showFinanceSummary: boolean;
  showSignals: boolean;
}

export const DEFAULT_DASHBOARD_PREFS: DashboardDisplayPrefs = {
  showSchedule: true,
  showQuickNotes: true,
  showEvolutionStrip: false,
  showActiveGoals: true,
  showHabits: true,
  showFinanceSummary: true,
  showSignals: true,
};

export interface UserAchievement {
  id: string;
  unlockedAt: string;
}

export interface StageHistoryEntry {
  stage: EvolutionStage;
  unlockedAt: string;
}

export interface UserEvolution {
  currentStage: EvolutionStage;
  unlockedModules: EvolutionModuleId[];
  enabledModules: EvolutionModuleId[];
  hiddenInNavModules: EvolutionModuleId[];
  needsDataModules: EvolutionModuleId[];
  completedMilestones: string[];
  achievements: UserAchievement[];
  dismissedHints: string[];
  stageHistory: StageHistoryEntry[];
  weeklyReviewDates: string[];
}

export const EVOLUTION_STAGE_ORDER: EvolutionStage[] = [
  'organizer',
  'strategist',
  'resource_manager',
  'analyst',
  'life_architect',
];

export interface StageDefinition {
  id: EvolutionStage;
  levelNumber: number;
  unlockModules: EvolutionModuleId[];
  milestonesToAdvance: string[];
}

export const STAGE_DEFINITIONS: Record<EvolutionStage, StageDefinition> = {
  organizer: {
    id: 'organizer',
    levelNumber: 1,
    unlockModules: ['today', 'planner', 'notes', 'basic_review'],
    milestonesToAdvance: [
      'm_first_task_planned',
      'm_multi_day_plan',
      'm_first_note_created',
      'm_weekly_review_done',
    ],
  },
  strategist: {
    id: 'strategist',
    levelNumber: 2,
    unlockModules: ['goals', 'habits'],
    milestonesToAdvance: [
      'm_first_goal_created',
      'm_goal_linked_task',
      'm_weekly_active_goal',
      'm_habit_rhythm_started',
    ],
  },
  resource_manager: {
    id: 'resource_manager',
    levelNumber: 3,
    unlockModules: ['finance'],
    milestonesToAdvance: [
      'm_account_or_balance_added',
      'm_transactions_logged',
      'm_budget_or_reserve_set',
    ],
  },
  analyst: {
    id: 'analyst',
    levelNumber: 4,
    unlockModules: ['advanced_analytics'],
    milestonesToAdvance: [
      'm_consistent_tasks',
      'm_notes_linked_to_context',
      'm_analytics_reviewed',
    ],
  },
  life_architect: {
    id: 'life_architect',
    levelNumber: 5,
    unlockModules: ['life_architecture'],
    milestonesToAdvance: [],
  },
};

export interface ModuleDefinition {
  id: EvolutionModuleId;
  stage: EvolutionStage;
  routePath: string;
  coreRequired: boolean;
}

export const MODULE_DEFINITIONS: ModuleDefinition[] = [
  { id: 'today', stage: 'organizer', routePath: '/', coreRequired: true },
  { id: 'planner', stage: 'organizer', routePath: '/planner', coreRequired: true },
  { id: 'notes', stage: 'organizer', routePath: '/notes', coreRequired: false },
  { id: 'basic_review', stage: 'organizer', routePath: '/analytics', coreRequired: false },
  { id: 'goals', stage: 'strategist', routePath: '/strategy', coreRequired: false },
  { id: 'habits', stage: 'strategist', routePath: '/strategy', coreRequired: false },
  { id: 'finance', stage: 'resource_manager', routePath: '/finance', coreRequired: false },
  { id: 'advanced_analytics', stage: 'analyst', routePath: '/analytics', coreRequired: false },
  { id: 'life_architecture', stage: 'life_architect', routePath: '/analytics', coreRequired: false },
];

export const ACHIEVEMENT_IDS = [
  'ach_first_day_structured',
  'ach_inbox_clarity',
  'ach_knowledge_seed',
  'ach_weekly_reflection',
  'ach_strategic_direction',
  'ach_habit_consistency',
  'ach_resource_clarity',
  'ach_multi_area_system',
] as const;

export function getStageIndex(stage: EvolutionStage): number {
  return EVOLUTION_STAGE_ORDER.indexOf(stage);
}

export function createInitialEvolution(nowIso = new Date().toISOString()): UserEvolution {
  return {
    currentStage: 'organizer',
    unlockedModules: ['today', 'planner', 'notes', 'basic_review'],
    enabledModules: ['today', 'planner', 'notes', 'basic_review'],
    hiddenInNavModules: [],
    needsDataModules: ['notes'],
    completedMilestones: [],
    achievements: [],
    dismissedHints: [],
    stageHistory: [{ stage: 'organizer', unlockedAt: nowIso }],
    weeklyReviewDates: [],
  };
}

export interface EvolutionSignalsInput {
  plannedDaysCount: number;
  tasksCount: number;
  completedTasksCount: number;
  inboxTasksCount: number;
  notesCount: number;
  linkedNotesCount: number;
  dayNotesCount: number;
  weeklyReviewsCount: number;
  goalsCount: number;
  weeklyActiveGoalsCount: number;
  goalsWithTasksCount: number;
  habitsCount: number;
  habitCheckinsCount: number;
  accountsCount: number;
  transactionsCount: number;
  budgetsWithLimitCount: number;
  savingsGoalsCount: number;
  lifeAreasUsedCount: number;
  analyticsVisited?: boolean;
}

export function normalizeEvolution(raw?: Partial<UserEvolution> | null): UserEvolution {
  const base = createInitialEvolution();
  if (!raw) return base;
  const stage: EvolutionStage =
    raw.currentStage && EVOLUTION_STAGE_ORDER.includes(raw.currentStage)
      ? raw.currentStage
      : 'organizer';
  const stageIdx = getStageIndex(stage);
  const stageUnlocked = new Set<EvolutionModuleId>(['today', 'planner', 'notes', 'basic_review']);
  for (let i = 0; i <= stageIdx; i++) {
    const st = EVOLUTION_STAGE_ORDER[i];
    STAGE_DEFINITIONS[st].unlockModules.forEach(m => stageUnlocked.add(m));
  }
  const unlocked = new Set<EvolutionModuleId>([
    ...stageUnlocked,
    ...((raw.unlockedModules || []).filter((m): m is EvolutionModuleId =>
      MODULE_DEFINITIONS.some(d => d.id === m)
    )),
  ]);
  const enabled = new Set<EvolutionModuleId>([
    'today',
    'planner',
    ...((raw.enabledModules || []).filter((m): m is EvolutionModuleId => unlocked.has(m))),
  ]);
  if (raw.enabledModules === undefined) {
    unlocked.forEach(m => enabled.add(m));
  }
  const hiddenInNav = (raw.hiddenInNavModules || []).filter(
    (m): m is EvolutionModuleId => m !== 'today' && m !== 'planner' && enabled.has(m)
  );

  return {
    currentStage: stage,
    unlockedModules: Array.from(unlocked),
    enabledModules: Array.from(enabled),
    hiddenInNavModules: Array.from(new Set(hiddenInNav)),
    needsDataModules: Array.isArray(raw.needsDataModules) ? raw.needsDataModules : [],
    completedMilestones: Array.isArray(raw.completedMilestones)
      ? Array.from(new Set(raw.completedMilestones))
      : [],
    achievements: Array.isArray(raw.achievements) ? raw.achievements : [],
    dismissedHints: Array.isArray(raw.dismissedHints)
      ? Array.from(new Set(raw.dismissedHints))
      : [],
    stageHistory:
      Array.isArray(raw.stageHistory) && raw.stageHistory.length > 0
        ? raw.stageHistory
        : base.stageHistory,
    weeklyReviewDates: Array.isArray(raw.weeklyReviewDates)
      ? Array.from(new Set(raw.weeklyReviewDates))
      : [],
  };
}

export function inferInitialEvolutionFromLegacyData(
  signals: EvolutionSignalsInput,
  onboardingCompleted: boolean,
  nowIso = new Date().toISOString()
): UserEvolution {
  const base = createInitialEvolution(nowIso);
  if (!onboardingCompleted && signals.tasksCount === 0 && signals.goalsCount === 0 && signals.transactionsCount === 0) {
    return base;
  }

  let inferredStage: EvolutionStage = 'organizer';
  const hasStrategy = signals.goalsCount > 0 || signals.habitsCount > 0;
  const hasFinance = signals.transactionsCount > 0 || signals.accountsCount > 0 || signals.savingsGoalsCount > 0;

  if (hasStrategy) inferredStage = 'strategist';
  if (hasFinance) inferredStage = 'resource_manager';
  if (hasStrategy && hasFinance && signals.completedTasksCount >= 10) {
    inferredStage = 'analyst';
  }

  const stageIdx = getStageIndex(inferredStage);
  const unlocked = new Set<EvolutionModuleId>(['today', 'planner', 'notes', 'basic_review']);
  const history: StageHistoryEntry[] = [];
  for (let i = 0; i <= stageIdx; i++) {
    const st = EVOLUTION_STAGE_ORDER[i];
    STAGE_DEFINITIONS[st].unlockModules.forEach(m => unlocked.add(m));
    history.push({ stage: st, unlockedAt: nowIso });
  }

  return evaluateEvolution(
    {
      ...base,
      currentStage: inferredStage,
      unlockedModules: Array.from(unlocked),
      enabledModules: Array.from(unlocked),
      stageHistory: history,
    },
    signals,
    nowIso
  );
}

export function evaluateEvolution(
  currentRaw: UserEvolution | undefined | null,
  signals: EvolutionSignalsInput,
  nowIso = new Date().toISOString()
): UserEvolution {
  const current = normalizeEvolution(currentRaw);
  const milestones = new Set(current.completedMilestones);

  const analyticsStageActive =
    current.enabledModules.includes('advanced_analytics') ||
    current.unlockedModules.includes('advanced_analytics');

  // Stage 1 -> 2 milestones (real planning & weekly review, no task-count shortcuts)
  if (signals.tasksCount > 0 && signals.plannedDaysCount >= 1) milestones.add('m_first_task_planned');
  if (signals.plannedDaysCount >= 3) milestones.add('m_multi_day_plan');
  if (signals.notesCount >= 1 || signals.dayNotesCount >= 1) milestones.add('m_first_note_created');
  if (signals.weeklyReviewsCount >= 1) {
    milestones.add('m_weekly_review_done');
  }

  // Stage 2 -> 3 milestones (real weekly focus, goal-linked tasks & habit check-ins)
  if (signals.goalsCount >= 1) milestones.add('m_first_goal_created');
  if (signals.goalsWithTasksCount >= 1) milestones.add('m_goal_linked_task');
  if (signals.weeklyActiveGoalsCount >= 1) milestones.add('m_weekly_active_goal');
  if (signals.habitCheckinsCount >= 3) milestones.add('m_habit_rhythm_started');

  // Stage 3 -> 4 milestones
  if (signals.accountsCount >= 1 || signals.transactionsCount >= 1) milestones.add('m_account_or_balance_added');
  if (signals.transactionsCount >= 3) milestones.add('m_transactions_logged');
  if (signals.budgetsWithLimitCount >= 1 || signals.savingsGoalsCount >= 1) milestones.add('m_budget_or_reserve_set');

  // Stage 4 -> 5 milestones (m_analytics_reviewed only unlocks once Analyst/advanced_analytics is active)
  if (signals.completedTasksCount >= 12) milestones.add('m_consistent_tasks');
  if (signals.linkedNotesCount >= 1) milestones.add('m_notes_linked_to_context');
  if (analyticsStageActive && (signals.analyticsVisited || signals.weeklyReviewsCount >= 2)) {
    milestones.add('m_analytics_reviewed');
  }

  // Achievements (non-punitive, additive)
  const existingAch = new Map(current.achievements.map(a => [a.id, a]));
  const addAch = (id: string, condition: boolean) => {
    if (condition && !existingAch.has(id)) {
      existingAch.set(id, { id, unlockedAt: nowIso });
    }
  };
  addAch('ach_first_day_structured', signals.tasksCount >= 1 && signals.plannedDaysCount >= 1);
  addAch('ach_inbox_clarity', signals.completedTasksCount >= 3 && signals.plannedDaysCount >= 2);
  addAch('ach_knowledge_seed', signals.notesCount >= 1);
  addAch('ach_weekly_reflection', signals.weeklyReviewsCount >= 1);
  addAch('ach_strategic_direction', signals.goalsCount >= 1 && signals.goalsWithTasksCount >= 1);
  addAch('ach_habit_consistency', signals.habitCheckinsCount >= 5);
  addAch('ach_resource_clarity', signals.transactionsCount >= 3 && (signals.budgetsWithLimitCount >= 1 || signals.savingsGoalsCount >= 1));
  addAch('ach_multi_area_system', signals.lifeAreasUsedCount >= 3 && signals.linkedNotesCount >= 1);

  // Determine stage progression (can advance sequentially, never regresses)
  let stageIdx = getStageIndex(current.currentStage);
  const unlocked = new Set<EvolutionModuleId>(current.unlockedModules);
  const enabled = new Set<EvolutionModuleId>(current.enabledModules);
  const history = [...current.stageHistory];

  while (stageIdx < EVOLUTION_STAGE_ORDER.length - 1) {
    const stageId = EVOLUTION_STAGE_ORDER[stageIdx];
    const reqs = STAGE_DEFINITIONS[stageId].milestonesToAdvance;
    const allMet = reqs.length > 0 && reqs.every(m => milestones.has(m));
    if (!allMet) break;
    stageIdx += 1;
    const nextStage = EVOLUTION_STAGE_ORDER[stageIdx];
    if (!history.some(h => h.stage === nextStage)) {
      history.push({ stage: nextStage, unlockedAt: nowIso });
    }
    STAGE_DEFINITIONS[nextStage].unlockModules.forEach(m => {
      unlocked.add(m);
      enabled.add(m);
    });
  }

  const nextStage = EVOLUTION_STAGE_ORDER[stageIdx];

  // Recompute needsDataModules (strictly state of data completeness, not access!)
  const needsData: EvolutionModuleId[] = [];
  if (enabled.has('notes') && signals.notesCount === 0) needsData.push('notes');
  if (enabled.has('goals') && signals.goalsCount === 0) needsData.push('goals');
  if (enabled.has('habits') && signals.habitsCount === 0) needsData.push('habits');
  if (enabled.has('finance') && signals.transactionsCount === 0 && signals.accountsCount === 0) {
    needsData.push('finance');
  }

  return {
    ...current,
    currentStage: nextStage,
    unlockedModules: Array.from(unlocked),
    enabledModules: Array.from(enabled),
    needsDataModules: needsData,
    completedMilestones: Array.from(milestones),
    achievements: Array.from(existingAch.values()),
    stageHistory: history,
  };
}

export function isModuleUnlocked(evolution: UserEvolution, moduleId: EvolutionModuleId): boolean {
  return evolution.unlockedModules.includes(moduleId);
}

export function isModuleEnabled(evolution: UserEvolution, moduleId: EvolutionModuleId): boolean {
  return evolution.unlockedModules.includes(moduleId) && evolution.enabledModules.includes(moduleId);
}

export function isModuleVisibleInNav(evolution: UserEvolution, moduleId: EvolutionModuleId): boolean {
  return isModuleEnabled(evolution, moduleId) && !evolution.hiddenInNavModules.includes(moduleId);
}

export function isModuleNeedingData(evolution: UserEvolution, moduleId: EvolutionModuleId): boolean {
  return evolution.needsDataModules.includes(moduleId);
}

export function activateModuleEarly(
  evolution: UserEvolution,
  moduleId: EvolutionModuleId
): UserEvolution {
  const unlocked = Array.from(new Set([...evolution.unlockedModules, moduleId]));
  const enabled = Array.from(new Set([...evolution.enabledModules, moduleId]));
  const hidden = evolution.hiddenInNavModules.filter(m => m !== moduleId);
  return {
    ...evolution,
    unlockedModules: unlocked,
    enabledModules: enabled,
    hiddenInNavModules: hidden,
  };
}

export function setModuleEnabledState(
  evolution: UserEvolution,
  moduleId: EvolutionModuleId,
  nextEnabled: boolean
): UserEvolution {
  if (moduleId === 'today' || moduleId === 'planner') return evolution;
  if (nextEnabled) {
    return activateModuleEarly(evolution, moduleId);
  }
  return {
    ...evolution,
    enabledModules: evolution.enabledModules.filter(m => m !== moduleId),
  };
}

export function setModuleHiddenInNav(
  evolution: UserEvolution,
  moduleId: EvolutionModuleId,
  hidden: boolean
): UserEvolution {
  if (moduleId === 'today' || moduleId === 'planner') return evolution;
  const nextHidden = hidden
    ? Array.from(new Set([...evolution.hiddenInNavModules, moduleId]))
    : evolution.hiddenInNavModules.filter(m => m !== moduleId);
  return {
    ...evolution,
    hiddenInNavModules: nextHidden,
  };
}

export function dismissEvolutionHint(evolution: UserEvolution, hintId: string): UserEvolution {
  if (evolution.dismissedHints.includes(hintId)) return evolution;
  return {
    ...evolution,
    dismissedHints: [...evolution.dismissedHints, hintId],
  };
}

export function reopenEvolutionHint(evolution: UserEvolution, hintId: string): UserEvolution {
  return {
    ...evolution,
    dismissedHints: evolution.dismissedHints.filter(h => h !== hintId),
  };
}

export function markWeeklyReviewRecorded(
  evolution: UserEvolution,
  weekKey: string
): UserEvolution {
  if (evolution.weeklyReviewDates.includes(weekKey)) return evolution;
  return {
    ...evolution,
    weeklyReviewDates: [...evolution.weeklyReviewDates, weekKey],
    completedMilestones: Array.from(new Set([...evolution.completedMilestones, 'm_weekly_review_done'])),
  };
}
