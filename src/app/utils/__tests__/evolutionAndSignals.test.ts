import { describe, expect, it } from 'vitest';
import {
  activateModuleEarly,
  createInitialEvolution,
  evaluateEvolution,
  inferInitialEvolutionFromLegacyData,
  isModuleEnabled,
  isModuleVisibleInNav,
  setModuleEnabledState,
  setModuleHiddenInNav,
} from '../evolution';
import {
  computeAttentionSignals,
  computeDayWorkload,
  computeGoalProgressPct,
  getInboxTasks,
  getPlannedTasksForDate,
  normalizeStrategicStep,
} from '../signals';
import { normalizeNote, getNotesForGoal } from '../notes';
import { cleanEnvValue, resolveFirebaseProjectId } from '../../../../server';

describe('Evolution progression and module states', () => {
  it('starts at organizer level with core modules active', () => {
    const evo = createInitialEvolution('2026-12-13T10:00:00Z');
    expect(evo.currentStage).toBe('organizer');
    expect(isModuleEnabled(evo, 'today')).toBe(true);
    expect(isModuleEnabled(evo, 'planner')).toBe(true);
    expect(isModuleEnabled(evo, 'notes')).toBe(true);
    expect(isModuleEnabled(evo, 'finance')).toBe(false);
  });

  it('keeps unlocked/enabled/hiddenInNav states independent and supports early activation', () => {
    let evo = createInitialEvolution();
    evo = activateModuleEarly(evo, 'finance');
    expect(isModuleEnabled(evo, 'finance')).toBe(true);
    expect(isModuleVisibleInNav(evo, 'finance')).toBe(true);

    evo = setModuleHiddenInNav(evo, 'finance', true);
    expect(isModuleEnabled(evo, 'finance')).toBe(true);
    expect(isModuleVisibleInNav(evo, 'finance')).toBe(false);

    evo = setModuleEnabledState(evo, 'finance', false);
    expect(isModuleEnabled(evo, 'finance')).toBe(false);
  });

  it('advances stages sequentially when milestones are satisfied', () => {
    const base = createInitialEvolution();
    const advanced = evaluateEvolution(base, {
      plannedDaysCount: 3,
      tasksCount: 6,
      completedTasksCount: 5,
      inboxTasksCount: 1,
      notesCount: 2,
      linkedNotesCount: 0,
      dayNotesCount: 1,
      weeklyReviewsCount: 1,
      goalsCount: 0,
      weeklyActiveGoalsCount: 0,
      goalsWithTasksCount: 0,
      habitsCount: 0,
      habitCheckinsCount: 0,
      accountsCount: 0,
      transactionsCount: 0,
      budgetsWithLimitCount: 0,
      savingsGoalsCount: 0,
      lifeAreasUsedCount: 0,
    });
    expect(advanced.currentStage).toBe('strategist');
    expect(isModuleEnabled(advanced, 'goals')).toBe(true);
    expect(isModuleEnabled(advanced, 'habits')).toBe(true);
    expect(advanced.needsDataModules).toContain('goals');
  });

  it('preserves advanced stages for legacy users without resetting them', () => {
    const legacy = inferInitialEvolutionFromLegacyData(
      {
        plannedDaysCount: 4,
        tasksCount: 12,
        completedTasksCount: 10,
        inboxTasksCount: 1,
        notesCount: 1,
        linkedNotesCount: 0,
        dayNotesCount: 2,
        weeklyReviewsCount: 0,
        goalsCount: 2,
        weeklyActiveGoalsCount: 1,
        goalsWithTasksCount: 2,
        habitsCount: 2,
        habitCheckinsCount: 5,
        accountsCount: 1,
        transactionsCount: 5,
        budgetsWithLimitCount: 1,
        savingsGoalsCount: 1,
        lifeAreasUsedCount: 2,
      },
      true
    );
    expect(legacy.currentStage).toBe('analyst');
    expect(isModuleEnabled(legacy, 'finance')).toBe(true);
  });
});

describe('Signals, Inbox separation, Day Workload & Notes linking', () => {
  it('separates undated Inbox tasks from today planned tasks cleanly', () => {
    const tasks = [
      { id: 1, title: 'Inbox idea', completed: false, progress: 0, desc: '' },
      { id: 2, title: 'Planned task', completed: false, progress: 0, desc: '', date: '2026-12-13', duration: 90 },
    ];
    expect(getInboxTasks(tasks)).toHaveLength(1);
    expect(getPlannedTasksForDate(tasks, '2026-12-13')).toHaveLength(1);

    const workload = computeDayWorkload(tasks, [], '2026-12-13', 40);
    expect(workload.taskMinutes).toBe(90);
    expect(workload.capacityMinutes).toBe(480);
  });

  it('syncs strategic step done and progress cleanly', () => {
    const step = normalizeStrategicStep({ id: 1, title: 'Step', done: true, progress: 0 });
    expect(step.progress).toBe(100);
    const goal = {
      id: 1,
      title: 'Goal',
      deadline: '',
      steps: [step, { id: 2, title: 'Step 2', done: false, progress: 50 }],
    };
    expect(computeGoalProgressPct(goal, [])).toBe(75);
  });

  it('computes factual attention signals instead of arbitrary risk score', () => {
    const signals = computeAttentionSignals({
      tasks: [{ id: 1, title: 'Late', completed: false, progress: 0, desc: '', deadline: '2026-12-10' }],
      events: [],
      habits: [],
      transactions: [],
      budgetCategories: [],
      financeAccounts: [],
      todayStr: '2026-12-13',
      weeklyWorkHours: 40,
    });
    expect(signals.some(s => s.kind === 'overdue_deadlines')).toBe(true);
  });

  it('filters knowledge notes linked to a specific goal and blocks unsafe external URLs', () => {
    const note = normalizeNote({
      id: 10,
      title: 'Research',
      content: 'Spec notes',
      links: { goalIds: [5], stepIds: [], taskIds: [], eventIds: [] },
      externalLinks: [
        { label: 'Valid', url: 'https://example.com' },
        { label: 'Unsafe', url: 'javascript:alert(1)' },
      ],
    });
    expect(note.externalLinks).toHaveLength(1);
    expect(getNotesForGoal([note], 5)).toHaveLength(1);
  });
});

describe('Server environment auto-detection helpers', () => {
  it('strips accidental quotes around Render env secrets', () => {
    expect(cleanEnvValue(' "my-project-id" ')).toBe('my-project-id');
    expect(cleanEnvValue(" 'AIzaTest' ")).toBe('AIzaTest');
  });

  it('resolves FIREBASE_PROJECT_ID from VITE_FIREBASE_PROJECT_ID or authDomain when explicit var missing', () => {
    const prevFb = process.env.FIREBASE_PROJECT_ID;
    const prevVite = process.env.VITE_FIREBASE_PROJECT_ID;
    try {
      delete process.env.FIREBASE_PROJECT_ID;
      process.env.VITE_FIREBASE_PROJECT_ID = '"demo-render-proj"';
      const resolved = resolveFirebaseProjectId();
      expect(resolved.projectId).toBe('demo-render-proj');
      expect(resolved.source).toBe('VITE_FIREBASE_PROJECT_ID');
    } finally {
      if (prevFb !== undefined) process.env.FIREBASE_PROJECT_ID = prevFb;
      else delete process.env.FIREBASE_PROJECT_ID;
      if (prevVite !== undefined) process.env.VITE_FIREBASE_PROJECT_ID = prevVite;
      else delete process.env.VITE_FIREBASE_PROJECT_ID;
    }
  });
});
