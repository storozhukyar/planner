import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  CheckCircle2, ChevronDown, Circle, Flag, Landmark, Lightbulb,
  MessageSquare, Pencil, Plus, Target, Trash2, Calendar, X, Sparkles, Loader2, Check, Flame, Coins
} from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '../components/Modal';
import { HelpTip } from '../components/HelpTip';
import { WorkspaceModeSwitch } from '../components/WorkspaceModeSwitch';
import { Watermark } from '../components/Watermark';
import { formatMoney, newId, useAppContext, type StrategicGoal, type StrategicStep } from '../context/AppContext';
import { toDateStr } from '../utils/date';
import { useLanguage } from '../i18n/LanguageContext';
import {
  buildGoalFlowMetrics,
  getSavingsGoalScope,
  getTransactionScope,
  matchesGoalScope,
  type WorkspaceMode,
} from '../utils/fop';
import {
  generateStrategyDecomposition,
  type StrategyApproach,
  type StrategyDecompositionResult,
} from '../ai/nexosAi';

interface DraftStep {
  title: string;
  deadline: string;
  comment: string;
}

const PACE_META: Record<StrategyApproach['pace'], { labelKey: string; prefix: string; badge: string }> = {
  intensive: { labelKey: 'strategy.paceFast', prefix: '🔥 ', badge: 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' },
  balanced: { labelKey: 'strategy.paceBalanced', prefix: '⚖️ ', badge: 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
  steady: { labelKey: 'strategy.paceSystemic', prefix: '🌱 ', badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
};

export function Strategy() {
  const { t, intlLocale, language } = useLanguage();
  const navigate = useNavigate();
  const {
    strategicGoals, addStrategicGoal, updateStrategicGoal, removeStrategicGoal,
    savingsGoals, addSavingsGoal,
    tasks, addTask, toggleTask,
    transactions, financeAccounts,
    habits, addHabit, toggleHabit,
    dayNotes,
    userProfile, updateUserProfile,
    workspaceMode,
  } = useAppContext();

  const [scopeFilter, setScopeFilter] = useState<'all' | WorkspaceMode>(workspaceMode);
  useEffect(() => {
    setScopeFilter(workspaceMode);
  }, [workspaceMode]);

  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [visionDraft, setVisionDraft] = useState('');
  const [visionEdit, setVisionEdit] = useState(false);

  const [stepDrafts, setStepDrafts] = useState<Record<number, DraftStep>>({});
  const [taskDrafts, setTaskDrafts] = useState<Record<number, string>>({});
  const [editingStep, setEditingStep] = useState<{ goalId: number; step: StrategicStep } | null>(null);
  const [editingGoal, setEditingGoal] = useState<StrategicGoal | null>(null);
  const [deleteGoalId, setDeleteGoalId] = useState<number | null>(null);

  // AI Strategy state (supports both existing goal decomposition & creating a brand-new goal)
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiTargetGoal, setAiTargetGoal] = useState<StrategicGoal | null>(null);
  const [aiNewTitle, setAiNewTitle] = useState('');
  const [aiNewDeadline, setAiNewDeadline] = useState('');
  const [aiNewScope, setAiNewScope] = useState<WorkspaceMode>(workspaceMode);
  const [aiGoalLoading, setAiGoalLoading] = useState(false);
  const [aiGoalError, setAiGoalError] = useState('');
  const [aiGoalResult, setAiGoalResult] = useState<StrategyDecompositionResult | null>(null);
  const [selectedApproachIdx, setSelectedApproachIdx] = useState(0);
  const [autoLinkTasks, setAutoLinkTasks] = useState(true);
  const [autoLinkHabit, setAutoLinkHabit] = useState(true);
  const [autoLinkFinance, setAutoLinkFinance] = useState(true);

  const vision = userProfile.vision || '';

  const [newGoal, setNewGoal] = useState<{ title: string; deadline: string; scope: WorkspaceMode }>({
    title: '',
    deadline: '',
    scope: workspaceMode,
  });
  const [steps, setSteps] = useState<DraftStep[]>([{ title: '', deadline: '', comment: '' }]);

  const linkedAmounts = useMemo(() => {
    const result: Record<number, number> = {};
    savingsGoals.forEach(goal => {
      if (goal.strategicGoalId) result[goal.strategicGoalId] = (result[goal.strategicGoalId] || 0) + goal.current;
    });
    return result;
  }, [savingsGoals]);

  const linkedStepAmounts = useMemo(() => {
    const result: Record<number, number> = {};
    savingsGoals.forEach(goal => {
      if (goal.strategicStepId) result[goal.strategicStepId] = (result[goal.strategicStepId] || 0) + goal.current;
    });
    return result;
  }, [savingsGoals]);

  const filteredGoals = useMemo(
    () =>
      scopeFilter === 'all'
        ? strategicGoals
        : strategicGoals.filter(g => matchesGoalScope(g, scopeFilter)),
    [strategicGoals, scopeFilter]
  );

  const goalFlowMap = useMemo(() => {
    const txs = scopeFilter === 'all'
      ? transactions
      : transactions.filter(tx => getTransactionScope(tx, financeAccounts) === scopeFilter);
    const sgs = scopeFilter === 'all'
      ? savingsGoals
      : savingsGoals.filter(g => getSavingsGoalScope(g) === scopeFilter);
    const items = buildGoalFlowMetrics(filteredGoals, tasks, txs, sgs, userProfile.fopConfig);
    return new Map(items.map(it => [it.goal.id, it]));
  }, [filteredGoals, tasks, transactions, financeAccounts, savingsGoals, scopeFilter, userProfile.fopConfig]);

  const addStepField = () => setSteps(current => [...current, { title: '', deadline: '', comment: '' }]);

  const createGoal = () => {
    if (!newGoal.title.trim()) return;
    addStrategicGoal({
      title: newGoal.title.trim(),
      deadline: newGoal.deadline,
      scope: newGoal.scope,
      steps: steps
        .filter(step => step.title.trim())
        .map(step => ({
          id: newId(),
          title: step.title.trim(),
          progress: 0,
          done: false,
          deadline: step.deadline || undefined,
          comment: step.comment.trim() || undefined,
        })),
    });
    setNewGoal({ title: '', deadline: '', scope: workspaceMode });
    setSteps([{ title: '', deadline: '', comment: '' }]);
    setIsAddOpen(false);
  };

  const toggleStep = (goalId: number, stepId: number) => {
    const goal = strategicGoals.find(item => item.id === goalId);
    if (!goal) return;
    const nextSteps: StrategicStep[] = goal.steps.map(step =>
      step.id === stepId ? { ...step, done: !step.done, progress: step.done ? 0 : 100 } : step
    );
    updateStrategicGoal({ ...goal, steps: nextSteps });
  };

  const addStepToGoal = (goalId: number) => {
    const draft = stepDrafts[goalId] || { title: '', deadline: '', comment: '' };
    const title = draft.title.trim();
    const goal = strategicGoals.find(item => item.id === goalId);
    if (!title || !goal) return;
    updateStrategicGoal({
      ...goal,
      steps: [
        ...goal.steps,
        {
          id: newId(),
          title,
          progress: 0,
          done: false,
          deadline: draft.deadline || undefined,
          comment: draft.comment.trim() || undefined,
        },
      ],
    });
    setStepDrafts(current => ({ ...current, [goalId]: { title: '', deadline: '', comment: '' } }));
  };

  const saveStepEdits = () => {
    if (!editingStep || !editingStep.step.title.trim()) return;
    const goal = strategicGoals.find(g => g.id === editingStep.goalId);
    if (!goal) return;
    updateStrategicGoal({
      ...goal,
      steps: goal.steps.map(s => (s.id === editingStep.step.id ? editingStep.step : s)),
    });
    setEditingStep(null);
  };

  const removeStep = (goalId: number, stepId: number) => {
    const goal = strategicGoals.find(item => item.id === goalId);
    if (!goal) return;
    updateStrategicGoal({ ...goal, steps: goal.steps.filter(step => step.id !== stepId) });
  };

  const addTaskForGoal = (goal: StrategicGoal) => {
    const title = (taskDrafts[goal.id] || '').trim();
    if (!title) return;
    addTask({
      title,
      completed: false,
      progress: 0,
      desc: t('strategy.taskForGoalDesc', { title: goal.title }),
      priority: 'Medium',
      goalId: goal.id,
      date: toDateStr(),
      deadline: toDateStr(),
    });
    setTaskDrafts(c => ({ ...c, [goal.id]: '' }));
  };

  const toggleVisionEdit = () => {
    if (visionEdit) updateUserProfile({ vision: visionDraft.trim() });
    else setVisionDraft(vision);
    setVisionEdit(value => !value);
  };

  const runAiStrategy = async (goalTitle: string, deadline: string, existingSteps: string[]) => {
    if (!goalTitle.trim()) return;
    setAiGoalLoading(true);
    setAiGoalError('');
    setAiGoalResult(null);
    setSelectedApproachIdx(0);
    setAutoLinkTasks(true);
    setAutoLinkHabit(true);
    setAutoLinkFinance(true);
    try {
      const res = await generateStrategyDecomposition({
        goalTitle: goalTitle.trim(),
        deadline,
        vision,
        existingSteps,
        existingHabits: habits.map(h => h.name),
        dayNotes,
        todayStr: toDateStr(),
      });
      setAiGoalResult(res);
    } catch (err) {
      setAiGoalError(err instanceof Error ? err.message : t('strategy.aiGenErr'));
    } finally {
      setAiGoalLoading(false);
    }
  };

  const openAiForExistingGoal = (goal: StrategicGoal) => {
    setAiTargetGoal(goal);
    setAiNewTitle(goal.title);
    setAiNewDeadline(goal.deadline || '');
    setAiModalOpen(true);
    void runAiStrategy(goal.title, goal.deadline || '', goal.steps.map(s => s.title));
  };

  const openAiNewStrategy = () => {
    setAiTargetGoal(null);
    setAiNewTitle('');
    setAiNewDeadline('');
    setAiNewScope(workspaceMode);
    setAiGoalError('');
    setAiGoalResult(null);
    setAiModalOpen(true);
  };

  const approaches = aiGoalResult?.approaches && aiGoalResult.approaches.length > 0 ? aiGoalResult.approaches : null;
  const activeApproach: StrategyApproach | null = approaches ? approaches[selectedApproachIdx] || approaches[0] : null;
  const effectiveSteps = activeApproach ? activeApproach.steps : aiGoalResult?.steps || [];
  const effectiveTasks = activeApproach ? activeApproach.tasks : aiGoalResult?.tasks || [];

  const applyAiStrategy = () => {
    if (!aiGoalResult) return;

    const createdSteps: StrategicStep[] = effectiveSteps.map(s => ({
      id: newId(),
      title: s.title,
      progress: 0,
      done: false,
      deadline: s.deadline || undefined,
      comment: s.comment || undefined,
    }));

    const paceMeta = activeApproach ? PACE_META[activeApproach.pace] || PACE_META.balanced : null;
    const approachLabel = activeApproach
      ? `${paceMeta ? `${paceMeta.prefix}${t(paceMeta.labelKey)}` : ''} ${activeApproach.name}`.trim()
      : undefined;

    let linkedHabitId: number | undefined;
    if (autoLinkHabit && activeApproach?.suggestedHabit?.name) {
      const targetName = activeApproach.suggestedHabit.name.trim();
      const existingHabit = habits.find(h => h.name.trim().toLowerCase() === targetName.toLowerCase());
      if (existingHabit) {
        linkedHabitId = existingHabit.id;
      } else {
        const createdH = addHabit(targetName, activeApproach.suggestedHabit.icon || '🎯');
        linkedHabitId = createdH.id;
      }
    }

    let finalGoal: StrategicGoal;
    if (aiTargetGoal) {
      const mergedHabits = Array.from(
        new Set([...(aiTargetGoal.linkedHabitIds || []), ...(linkedHabitId ? [linkedHabitId] : [])])
      );
      finalGoal = {
        ...aiTargetGoal,
        approach: approachLabel || aiTargetGoal.approach,
        linkedHabitIds: mergedHabits.length > 0 ? mergedHabits : undefined,
        steps: [...aiTargetGoal.steps, ...createdSteps],
      };
      updateStrategicGoal(finalGoal);
    } else {
      finalGoal = addStrategicGoal({
        title: aiNewTitle.trim() || t('strategy.newGoalFallback'),
        deadline: aiNewDeadline,
        scope: aiNewScope,
        approach: approachLabel,
        linkedHabitIds: linkedHabitId ? [linkedHabitId] : undefined,
        steps: createdSteps,
      });
      setExpandedId(finalGoal.id);
    }

    let addedTasksCount = 0;
    if (autoLinkTasks) {
      effectiveTasks.forEach(taskItem => {
        addTask({
          title: taskItem.title,
          completed: false,
          progress: 0,
          desc: taskItem.desc || t('strategy.taskForGoalDesc', { title: finalGoal.title }),
          priority: taskItem.priority,
          goalId: finalGoal.id,
          date: taskItem.date || toDateStr(),
          deadline: taskItem.date || toDateStr(),
          time: taskItem.time || '09:00',
          duration: taskItem.duration || 30,
        });
        addedTasksCount++;
      });
    }

    let addedFinGoal = false;
    if (autoLinkFinance && activeApproach?.suggestedFinanceGoal && activeApproach.suggestedFinanceGoal.target > 0) {
      addSavingsGoal({
        title: activeApproach.suggestedFinanceGoal.title,
        target: activeApproach.suggestedFinanceGoal.target,
        current: 0,
        icon: activeApproach.suggestedFinanceGoal.icon || '🎯',
        color: 'bg-blue-500',
        kind: activeApproach.suggestedFinanceGoal.kind || 'piggybank',
        strategicGoalId: finalGoal.id,
        scope: finalGoal.scope || workspaceMode,
      });
      addedFinGoal = true;
    }

    const parts = [t('strategy.partsSteps', { n: createdSteps.length })];
    if (addedTasksCount > 0) parts.push(t('strategy.partsTasks', { n: addedTasksCount }));
    if (linkedHabitId) parts.push(t('strategy.partsHabit'));
    if (addedFinGoal) parts.push(t('strategy.partsFinance'));
    toast.success(t('strategy.appliedSummaryToast', { parts: parts.join(', ') }));
    setAiModalOpen(false);
  };

  return (
    <div className="flex min-h-full flex-col p-4 sm:p-6 pb-6 md:pb-8">
      <header className="mb-5 mt-1 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">{t('strategy.title')}</h1>
            <HelpTip
              title={t('strategy.helpTitle')}
              description={t('strategy.helpDesc')}
              tips={[t('strategy.helpTip1')]}
            />
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">{t('strategy.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <WorkspaceModeSwitch compact />
          <button
            type="button"
            onClick={openAiNewStrategy}
            className="flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 shadow-sm hover:bg-indigo-100 dark:border-indigo-900/40 dark:bg-indigo-900/20 dark:text-indigo-300"
          >
            <Sparkles size={14} /> {t('strategy.aiStrategyBtn')}
          </button>
          <button
            onClick={() => {
              setNewGoal(g => ({ ...g, scope: workspaceMode }));
              setIsAddOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
          >
            <Plus size={15} /> {t('strategy.newGoalBtn')}
          </button>
        </div>
      </header>

      <section className="relative mb-5 overflow-hidden rounded-[24px] bg-gradient-to-br from-indigo-600 to-purple-700 p-5 text-white">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lightbulb size={18} className="text-yellow-300" />
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-200">{t('strategy.visionLabel')}</span>
          </div>
          <button onClick={toggleVisionEdit} className="rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold hover:bg-white/25">
            {visionEdit ? t('strategy.visionSave') : t('strategy.visionEdit')}
          </button>
        </div>
        {visionEdit ? (
          <textarea
            value={visionDraft}
            onChange={event => setVisionDraft(event.target.value)}
            placeholder={t('strategy.visionEditPh')}
            className="min-h-20 w-full resize-none rounded-xl bg-white/10 p-3 text-sm outline-none placeholder:text-indigo-200"
          />
        ) : (
          <p className="text-sm leading-relaxed text-indigo-100">
            {vision || t('strategy.visionEmpty')}
          </p>
        )}
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-gray-900 dark:text-white">{t('strategy.goalsCountTitle', { count: filteredGoals.length })}</h2>
          <div className="inline-flex rounded-xl bg-gray-100 p-0.5 dark:bg-gray-800">
            {([
              ['all', t('common.all')],
              ['personal', t('mode.personal')],
              ['fop', t('mode.fop')],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setScopeFilter(key)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  scopeFilter === key
                    ? key === 'fop'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white'
                    : 'text-gray-500 hover:text-gray-800 dark:text-gray-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredGoals.length === 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button onClick={openAiNewStrategy} className="rounded-[24px] border border-dashed border-indigo-300 bg-indigo-50/40 p-8 text-center dark:border-indigo-800 dark:bg-indigo-900/10">
              <Sparkles className="mx-auto mb-3 text-indigo-600" size={28} />
              <p className="font-bold text-gray-900 dark:text-white">{t('strategy.aiCreateCardTitle')}</p>
              <p className="mt-1 text-xs text-gray-500">{t('strategy.aiCreateCardDesc')}</p>
            </button>
            <button onClick={() => { setNewGoal(g => ({ ...g, scope: workspaceMode })); setIsAddOpen(true); }} className="rounded-[24px] border border-dashed border-gray-300 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-800">
              <Target className="mx-auto mb-3 text-blue-600" size={28} />
              <p className="font-bold text-gray-900 dark:text-white">{t('strategy.manualCreateCardTitle')}</p>
              <p className="mt-1 text-xs text-gray-500">{t('strategy.manualCreateCardDesc')}</p>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            {filteredGoals.map(goal => {
              const done = goal.steps.filter(step => step.done).length;
              const progress = goal.steps.length ? Math.round(done / goal.steps.length * 100) : 0;
              const goalTasks = tasks.filter(taskItem => taskItem.goalId === goal.id);
              const linkedHabits = habits.filter(h => goal.linkedHabitIds?.includes(h.id));
              const draft = stepDrafts[goal.id] || { title: '', deadline: '', comment: '' };

              return (
                <article key={goal.id} className="overflow-hidden rounded-[24px] border border-gray-100 bg-white shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
                  <div className="p-5">
                    <div className="mb-3 flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/20">
                        <Target size={20} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-gray-900 dark:text-white truncate">{goal.title}</h3>
                          <button
                            onClick={() => setEditingGoal(goal)}
                            aria-label={t('common.edit')}
                            className="p-1 text-gray-400 hover:text-blue-600"
                          >
                            <Pencil size={13} />
                          </button>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-gray-400">
                          {goal.scope && (
                            <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                              goal.scope === 'fop'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                                : 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                            }`}>
                              {goal.scope === 'fop' ? t('mode.fop') : t('mode.personal')}
                            </span>
                          )}
                          {goal.deadline && <span className="flex items-center gap-1"><Flag size={11} />{goal.deadline}</span>}
                          <span className="flex items-center gap-1"><Landmark size={11} />{t('strategy.linkedMoney', { amount: `₴${(linkedAmounts[goal.id] || 0).toLocaleString(intlLocale)}` })}</span>
                          {goal.approach && (
                            <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                              {goal.approach}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-sm font-bold text-blue-600">{progress}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                      <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
                    </div>
                    {(() => {
                      const flow = goalFlowMap.get(goal.id);
                      if (!flow) return null;
                      return (
                        <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
                          <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-2 dark:border-gray-700/60 dark:bg-gray-900/40">
                            <p className="text-[10px] font-semibold uppercase text-gray-400">{t('hub.colTasks')}</p>
                            <p className="font-bold tabular-nums text-gray-900 dark:text-white">
                              {flow.tasksDone}/{flow.tasksTotal} · {flow.focusHours} {t('dash.hoursShort')}
                            </p>
                          </div>
                          <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-2 dark:border-gray-700/60 dark:bg-gray-900/40">
                            <p className="text-[10px] font-semibold uppercase text-gray-400">{t('hub.colMoney')}</p>
                            <p className={`font-bold tabular-nums ${flow.netMoneyUah >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
                              {flow.netMoneyUah >= 0 ? '+' : ''}{formatMoney(flow.netMoneyUah, 'UAH', language)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate('/finance')}
                            className="rounded-xl border border-gray-100 bg-gray-50/70 p-2 text-left transition-colors hover:bg-blue-50/60 dark:border-gray-700/60 dark:bg-gray-900/40 dark:hover:bg-blue-900/20"
                          >
                            <p className="flex items-center justify-between text-[10px] font-semibold uppercase text-gray-400">
                              <span>{t('hub.colRate')}</span>
                              <Coins size={11} className="text-blue-500" />
                            </p>
                            <p className="font-bold tabular-nums text-gray-900 dark:text-white">
                              {flow.effectiveHourlyRateUah !== null ? `${formatMoney(flow.effectiveHourlyRateUah, 'UAH', language)}/${t('dash.hoursShort')}` : '—'}
                            </p>
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                  <button
                    onClick={() => setExpandedId(expandedId === goal.id ? null : goal.id)}
                    className="flex w-full items-center justify-center gap-2 border-t border-gray-100 py-3 text-xs font-bold text-gray-500 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-700/30"
                  >
                    {t('strategy.stepsTab', { steps: goal.steps.length, tasks: goalTasks.length })}
                    {linkedHabits.length > 0 ? t('strategy.habitsSuffix', { count: linkedHabits.length }) : ''}
                    <ChevronDown size={14} className={`transition-transform ${expandedId === goal.id ? 'rotate-180' : ''}`} />
                  </button>
                  {expandedId === goal.id && (
                    <div className="space-y-3 border-t border-gray-100 px-5 py-4 dark:border-gray-700">
                      {linkedHabits.length > 0 && (
                        <div className="space-y-1.5 rounded-2xl border border-amber-100 bg-amber-50/50 p-3 dark:border-amber-900/30 dark:bg-amber-900/10">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                            {t('strategy.linkedHabitsTitle')}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {linkedHabits.map(h => (
                              <button
                                key={h.id}
                                type="button"
                                onClick={() => toggleHabit(h.id)}
                                className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors ${
                                  h.completedToday
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
                                    : 'bg-white text-gray-800 dark:bg-gray-800 dark:text-gray-200'
                                }`}
                              >
                                <span>{h.icon}</span>
                                <span>{h.name}</span>
                                <span className="flex items-center gap-0.5 text-[10px] text-amber-500">
                                  <Flame size={10} />{h.streak}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Steps */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{t('strategy.achievementStepsTitle')}</p>
                          <button
                            type="button"
                            onClick={() => openAiForExistingGoal(goal)}
                            className="flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/40 dark:bg-indigo-900/20 dark:text-indigo-300"
                          >
                            <Sparkles size={12} /> {t('strategy.aiStepsBtn')}
                          </button>
                        </div>
                        {goal.steps.length === 0 && <p className="py-2 text-center text-xs text-gray-400">{t('strategy.noStepsYet')}</p>}
                        {goal.steps.map(step => (
                          <div key={step.id} className="rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
                            <div className="flex items-start gap-2">
                              <button onClick={() => toggleStep(goal.id, step.id)} className="mt-0.5 shrink-0">
                                {step.done ? <CheckCircle2 size={19} className="text-emerald-500" /> : <Circle size={19} className="text-gray-300 hover:text-blue-500" />}
                              </button>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <span className={`text-sm font-medium ${step.done ? 'text-gray-400 line-through' : 'text-gray-800 dark:text-gray-200'}`}>
                                    {step.title}
                                  </span>
                                  {linkedStepAmounts[step.id] > 0 && (
                                    <span className="shrink-0 text-[10px] font-bold text-emerald-600">
                                      ₴{linkedStepAmounts[step.id].toLocaleString(intlLocale)}
                                    </span>
                                  )}
                                </div>

                                {(step.deadline || step.comment) && (
                                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                                    {step.deadline && (
                                      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 font-semibold text-blue-600 dark:bg-blue-900/25 dark:text-blue-300">
                                        <Calendar size={10} /> {t('strategy.duePrefix', { date: step.deadline })}
                                      </span>
                                    )}
                                    {step.comment && (
                                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
                                        <MessageSquare size={10} /> {step.comment}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => setEditingStep({ goalId: goal.id, step: { ...step } })}
                                  aria-label={t('common.edit')}
                                  className="rounded-lg p-1.5 text-gray-400 hover:bg-white hover:text-blue-600 dark:hover:bg-gray-800"
                                >
                                  <Pencil size={14} />
                                </button>
                                <button
                                  onClick={() => removeStep(goal.id, step.id)}
                                  aria-label={t('common.delete')}
                                  className="rounded-lg p-1.5 text-gray-400 hover:bg-white hover:text-rose-500 dark:hover:bg-gray-800"
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Add new step */}
                      <div className="space-y-2 rounded-2xl border border-gray-100 bg-gray-50/70 p-3 dark:border-gray-700 dark:bg-gray-900/30">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">{t('strategy.addNewStepTitle')}</p>
                        <input
                          value={draft.title}
                          onChange={event => setStepDrafts(current => ({ ...current, [goal.id]: { ...draft, title: event.target.value } }))}
                          onKeyDown={event => { if (event.key === 'Enter') addStepToGoal(goal.id); }}
                          placeholder={t('strategy.stepNamePh')}
                          className="w-full rounded-xl border border-gray-100 bg-white px-3 py-2 text-sm text-gray-900 outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="date"
                            value={draft.deadline}
                            onChange={event => setStepDrafts(current => ({ ...current, [goal.id]: { ...draft, deadline: event.target.value } }))}
                            className="rounded-xl border border-gray-100 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                          />
                          <input
                            value={draft.comment}
                            onChange={event => setStepDrafts(current => ({ ...current, [goal.id]: { ...draft, comment: event.target.value } }))}
                            placeholder={t('strategy.stepCommentPh')}
                            className="rounded-xl border border-gray-100 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                          />
                        </div>
                        <button
                          onClick={() => addStepToGoal(goal.id)}
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2 text-xs font-bold text-white hover:bg-blue-700"
                        >
                          <Plus size={14} /> {t('strategy.addStepBtn')}
                        </button>
                      </div>

                      {/* Linked tasks */}
                      <div className="space-y-2 border-t border-gray-100 pt-3 dark:border-gray-700">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{t('strategy.goalTasksTitle')}</p>
                        {goalTasks.map(gt => (
                          <button
                            key={gt.id}
                            onClick={() => toggleTask(gt.id)}
                            className="flex w-full items-center gap-2.5 rounded-xl bg-blue-50/60 px-3 py-2 text-left dark:bg-blue-900/15"
                          >
                            {gt.completed ? <CheckCircle2 size={16} className="text-emerald-500 shrink-0" /> : <Circle size={16} className="text-blue-400 shrink-0" />}
                            <span className={`flex-1 text-xs font-medium ${gt.completed ? 'line-through text-gray-400' : 'text-gray-800 dark:text-gray-200'}`}>
                              {gt.title}
                            </span>
                            {gt.deadline && <span className="text-[10px] text-gray-400">{gt.deadline}</span>}
                          </button>
                        ))}
                        <div className="flex gap-2">
                          <input
                            value={taskDrafts[goal.id] || ''}
                            onChange={e => setTaskDrafts(c => ({ ...c, [goal.id]: e.target.value }))}
                            onKeyDown={e => e.key === 'Enter' && addTaskForGoal(goal)}
                            placeholder={t('strategy.addToPlannerPh')}
                            className="min-w-0 flex-1 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 text-xs outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                          />
                          <button
                            onClick={() => addTaskForGoal(goal)}
                            className="rounded-xl bg-gray-900 px-3 py-2 text-xs font-bold text-white dark:bg-white dark:text-gray-900"
                          >
                            {t('strategy.addTaskShortBtn')}
                          </button>
                        </div>
                      </div>

                      <button onClick={() => setDeleteGoalId(goal.id)} className="flex w-full items-center justify-center gap-2 pt-2 text-xs font-bold text-rose-500">
                        <Trash2 size={14} /> {t('strategy.deleteGoalBtn')}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* New Goal Modal */}
      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title={t('strategy.newGoalModalTitle')}>
        <div className="space-y-4">
          <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
            {([['personal', t('mode.personal')], ['fop', t('mode.fop')]] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setNewGoal(current => ({ ...current, scope: key }))}
                className={`flex-1 rounded-lg py-2 text-xs font-bold ${
                  newGoal.scope === key
                    ? key === 'fop'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-white text-gray-900 shadow-sm dark:bg-gray-600 dark:text-white'
                    : 'text-gray-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <input value={newGoal.title} onChange={event => setNewGoal(current => ({ ...current, title: event.target.value }))} placeholder={t('strategy.goalNamePh')} className="w-full rounded-xl border border-gray-100 bg-gray-50 p-3 text-gray-900 outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white" />
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">{t('strategy.termLabel')}</label>
            <input type="month" value={newGoal.deadline} onChange={event => setNewGoal(current => ({ ...current, deadline: event.target.value }))} className="w-full rounded-xl border border-gray-100 bg-gray-50 p-3 text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white" />
          </div>
          {newGoal.title.trim() && (
            <button
              type="button"
              onClick={() => {
                setIsAddOpen(false);
                setAiTargetGoal(null);
                setAiNewTitle(newGoal.title.trim());
                setAiNewDeadline(newGoal.deadline);
                setAiNewScope(newGoal.scope);
                setAiModalOpen(true);
                void runAiStrategy(newGoal.title.trim(), newGoal.deadline, []);
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 py-2.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/40 dark:bg-indigo-900/20 dark:text-indigo-300"
            >
              <Sparkles size={14} /> {t('strategy.aiPickApproachesBtn')}
            </button>
          )}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-500">{t('strategy.stepsToGoalLabel')}</label>
              <button onClick={addStepField} className="flex items-center gap-1 text-xs font-bold text-blue-600"><Plus size={14} /> {t('strategy.addStepBtn')}</button>
            </div>
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {steps.map((step, index) => (
                <div key={index} className="space-y-1.5 rounded-xl bg-gray-50 p-2.5 dark:bg-gray-800">
                  <input
                    value={step.title}
                    onChange={event => setSteps(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item))}
                    placeholder={t('strategy.stepNumPh', { num: index + 1 })}
                    className="w-full rounded-lg border border-gray-100 bg-white px-2.5 py-2 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                  />
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    <input
                      type="date"
                      value={step.deadline}
                      onChange={event => setSteps(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, deadline: event.target.value } : item))}
                      className="rounded-lg border border-gray-100 bg-white px-2 py-1.5 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                    />
                    <input
                      value={step.comment}
                      onChange={event => setSteps(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, comment: event.target.value } : item))}
                      placeholder={t('strategy.stepCommentPh')}
                      className="rounded-lg border border-gray-100 bg-white px-2 py-1.5 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <button onClick={createGoal} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">{t('strategy.createGoalBtn')}</button>
        </div>
      </Modal>

      {/* Edit Step Modal */}
      <Modal isOpen={!!editingStep} onClose={() => setEditingStep(null)} title={t('strategy.editStepModalTitle')}>
        {editingStep && (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-gray-500">{t('strategy.stepNameLabel')}</label>
              <input
                value={editingStep.step.title}
                onChange={e => setEditingStep(s => s ? { ...s, step: { ...s.step, title: e.target.value } } : s)}
                className="w-full rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-gray-500">{t('strategy.stepDeadlineLabel')}</label>
              <input
                type="date"
                value={editingStep.step.deadline || ''}
                onChange={e => setEditingStep(s => s ? { ...s, step: { ...s.step, deadline: e.target.value } } : s)}
                className="w-full rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-gray-500">{t('strategy.stepCommentLabel')}</label>
              <textarea
                value={editingStep.step.comment || ''}
                onChange={e => setEditingStep(s => s ? { ...s, step: { ...s.step, comment: e.target.value } } : s)}
                placeholder={t('strategy.stepCommentDetailPh')}
                className="min-h-20 w-full resize-none rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800 dark:text-white"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  removeStep(editingStep.goalId, editingStep.step.id);
                  setEditingStep(null);
                }}
                className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-bold text-rose-600 dark:bg-rose-900/20"
              >
                {t('common.delete')}
              </button>
              <button
                onClick={saveStepEdits}
                className="flex-1 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white"
              >
                {t('strategy.saveStepBtn')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Goal Modal */}
      <Modal isOpen={!!editingGoal} onClose={() => setEditingGoal(null)} title={t('strategy.editGoalModalTitle')}>
        {editingGoal && (
          <div className="space-y-4">
            <div className="flex rounded-xl bg-gray-100 p-1 dark:bg-gray-700">
              {([['personal', t('mode.personal')], ['fop', t('mode.fop')]] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setEditingGoal(g => g ? { ...g, scope: key } : g)}
                  className={`flex-1 rounded-lg py-2 text-xs font-bold ${
                    (editingGoal.scope || workspaceMode) === key
                      ? key === 'fop'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-white text-gray-900 shadow-sm dark:bg-gray-600 dark:text-white'
                      : 'text-gray-500'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <input
              value={editingGoal.title}
              onChange={e => setEditingGoal(g => g ? { ...g, title: e.target.value } : g)}
              className="w-full rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800 dark:text-white"
            />
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-gray-500">{t('strategy.termLabel')}</label>
              <input
                type="month"
                value={editingGoal.deadline}
                onChange={e => setEditingGoal(g => g ? { ...g, deadline: e.target.value } : g)}
                className="w-full rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800 dark:text-white"
              />
            </div>
            <button
              onClick={() => {
                if (editingGoal.title.trim()) {
                  updateStrategicGoal({ ...editingGoal, title: editingGoal.title.trim() });
                  setEditingGoal(null);
                }
              }}
              className="w-full rounded-xl bg-blue-600 py-3 font-bold text-white"
            >
              {t('common.saveChanges')}
            </button>
          </div>
        )}
      </Modal>

      {/* Delete Goal Modal */}
      <Modal isOpen={deleteGoalId !== null} onClose={() => setDeleteGoalId(null)} title={t('strategy.deleteGoalTitle')}>
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {t('strategy.deleteGoalBody', { title: strategicGoals.find(item => item.id === deleteGoalId)?.title || '' })}
          </p>
          <div className="flex gap-3">
            <button onClick={() => setDeleteGoalId(null)} className="flex-1 rounded-xl bg-gray-100 py-3 font-bold text-gray-700 dark:bg-gray-700 dark:text-gray-200">{t('common.cancel')}</button>
            <button onClick={() => { if (deleteGoalId !== null) removeStrategicGoal(deleteGoalId); setDeleteGoalId(null); }} className="flex-1 rounded-xl bg-rose-600 py-3 font-bold text-white">{t('common.delete')}</button>
          </div>
        </div>
      </Modal>

      {/* AI Strategy Modal (Approaches, Plans & Auto-Linking) */}
      <Modal
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        title={aiTargetGoal ? t('strategy.aiGoalTitlePrefix', { title: aiTargetGoal.title }) : t('strategy.aiCreateCardTitle')}
        size="lg"
      >
        <div className="space-y-4">
          {!aiTargetGoal && !aiGoalLoading && (
            <div className="space-y-2.5 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-3 dark:border-indigo-900/30 dark:bg-indigo-900/10">
              <div className="flex rounded-xl bg-white/80 p-1 dark:bg-gray-800">
                {([['personal', t('mode.personal')], ['fop', t('mode.fop')]] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAiNewScope(key)}
                    className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                      aiNewScope === key
                        ? key === 'fop'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-blue-600 text-white shadow-sm'
                        : 'text-gray-500'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input
                value={aiNewTitle}
                onChange={e => setAiNewTitle(e.target.value)}
                placeholder={t('strategy.aiGoalPh')}
                className="w-full rounded-xl bg-white p-2.5 text-sm outline-none dark:bg-gray-800 dark:text-white"
              />
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="month"
                  value={aiNewDeadline}
                  onChange={e => setAiNewDeadline(e.target.value)}
                  className="w-full min-w-0 flex-1 rounded-xl bg-white p-2.5 text-xs outline-none dark:bg-gray-800 dark:text-white"
                />
                <button
                  type="button"
                  disabled={!aiNewTitle.trim()}
                  onClick={() => void runAiStrategy(aiNewTitle, aiNewDeadline, [])}
                  className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Sparkles size={13} /> {t('strategy.aiSuggestBtn')}
                </button>
              </div>
            </div>
          )}

          {aiGoalLoading ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Loader2 size={28} className="animate-spin text-indigo-600" />
              <p className="mt-3 text-sm font-semibold text-gray-600 dark:text-gray-300">
                {t('strategy.aiLoadingFull')}
              </p>
            </div>
          ) : aiGoalError ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs leading-relaxed text-rose-600 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-400">
              {aiGoalError}
            </div>
          ) : aiGoalResult ? (
            <div className="space-y-4">
              <p className="rounded-2xl bg-indigo-50 p-3 text-xs leading-relaxed text-indigo-900 dark:bg-indigo-900/20 dark:text-indigo-200">
                {aiGoalResult.advice}
              </p>

              {approaches && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                    {t('strategy.chooseApproachCount', { count: approaches.length })}
                  </p>
                  <div className="space-y-2">
                    {approaches.map((ap, idx) => {
                      const active = selectedApproachIdx === idx;
                      const pace = PACE_META[ap.pace] || PACE_META.balanced;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedApproachIdx(idx)}
                          className={`w-full rounded-2xl border p-3 text-left transition-all ${
                            active
                              ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500 dark:border-indigo-400 dark:bg-indigo-900/25'
                              : 'border-gray-200 bg-white hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-gray-900 dark:text-white">{ap.name}</span>
                            <span className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${pace.badge}`}>
                              {pace.prefix}{t(pace.labelKey)}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-gray-600 dark:text-gray-300">{ap.summary}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {effectiveSteps.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                    {t('strategy.stepsPlanCount', { count: effectiveSteps.length })}
                  </p>
                  <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                    {effectiveSteps.map((st, idx) => (
                      <div key={idx} className="rounded-xl bg-gray-50 p-2.5 text-xs dark:bg-gray-800">
                        <p className="font-bold text-gray-900 dark:text-white">{st.title}</p>
                        <p className="mt-0.5 text-[11px] text-gray-400">{t('strategy.duePrefix', { date: st.deadline })} · {st.comment}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* System auto-linking */}
              <div className="space-y-2 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-3 dark:border-emerald-900/30 dark:bg-emerald-900/10">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  {t('strategy.autoLinkSysTitle')}
                </p>

                {effectiveTasks.length > 0 && (
                  <label className="flex cursor-pointer items-start gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={autoLinkTasks}
                      onChange={e => setAutoLinkTasks(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span className="text-gray-800 dark:text-gray-200">
                      {t('strategy.autoLinkTasksText', { count: effectiveTasks.length })}
                    </span>
                  </label>
                )}

                {activeApproach?.suggestedHabit?.name && (
                  <label className="flex cursor-pointer items-start gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={autoLinkHabit}
                      onChange={e => setAutoLinkHabit(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span className="text-gray-800 dark:text-gray-200">
                      {t('strategy.autoLinkHabitText')} <b>{activeApproach.suggestedHabit.icon} {activeApproach.suggestedHabit.name}</b>
                    </span>
                  </label>
                )}

                {activeApproach?.suggestedFinanceGoal && activeApproach.suggestedFinanceGoal.target > 0 && (
                  <label className="flex cursor-pointer items-start gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={autoLinkFinance}
                      onChange={e => setAutoLinkFinance(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span className="text-gray-800 dark:text-gray-200">
                      {t('strategy.autoLinkFinanceText')} <b>{activeApproach.suggestedFinanceGoal.icon} {activeApproach.suggestedFinanceGoal.title}</b> (₴{activeApproach.suggestedFinanceGoal.target.toLocaleString(intlLocale)})
                    </span>
                  </label>
                )}
              </div>

              <button
                type="button"
                onClick={applyAiStrategy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Check size={15} /> {aiTargetGoal ? t('strategy.applyAndLinkBtn') : t('strategy.createWithAutoLinkBtn')}
              </button>
            </div>
          ) : null}
        </div>
      </Modal>
      <Watermark />
    </div>
  );
}
