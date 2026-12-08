import { useMemo, useState } from 'react';
import {
  CheckCircle2, ChevronDown, Circle, Flag, Landmark, Lightbulb,
  MessageSquare, Pencil, Plus, Target, Trash2, Calendar, X, Sparkles, Loader2, Check
} from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '../components/Modal';
import { HelpTip } from '../components/HelpTip';
import { Watermark } from '../components/Watermark';
import { newId, useAppContext, type StrategicGoal, type StrategicStep } from '../context/AppContext';
import { toDateStr } from '../utils/date';
import { generateStrategyDecomposition, type StrategyDecompositionResult } from '../ai/nexosAi';

interface DraftStep {
  title: string;
  deadline: string;
  comment: string;
}

export function Strategy() {
  const {
    strategicGoals, addStrategicGoal, updateStrategicGoal, removeStrategicGoal,
    savingsGoals, tasks, addTask, toggleTask, userProfile, updateUserProfile,
  } = useAppContext();

  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [visionDraft, setVisionDraft] = useState('');
  const [visionEdit, setVisionEdit] = useState(false);

  // Draft for adding a new step inside an existing goal
  const [stepDrafts, setStepDrafts] = useState<Record<number, DraftStep>>({});
  const [taskDrafts, setTaskDrafts] = useState<Record<number, string>>({});

  // Modal for editing an existing step
  const [editingStep, setEditingStep] = useState<{ goalId: number; step: StrategicStep } | null>(null);

  // Modal for editing goal title/deadline
  const [editingGoal, setEditingGoal] = useState<StrategicGoal | null>(null);

  const [deleteGoalId, setDeleteGoalId] = useState<number | null>(null);
  const [aiGoal, setAiGoal] = useState<StrategicGoal | null>(null);
  const [aiGoalLoading, setAiGoalLoading] = useState(false);
  const [aiGoalError, setAiGoalError] = useState('');
  const [aiGoalResult, setAiGoalResult] = useState<StrategyDecompositionResult | null>(null);
  const vision = userProfile.vision || '';

  const [newGoal, setNewGoal] = useState({ title: '', deadline: '' });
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

  const addStepField = () => setSteps(current => [...current, { title: '', deadline: '', comment: '' }]);

  const createGoal = () => {
    if (!newGoal.title.trim()) return;
    addStrategicGoal({
      title: newGoal.title.trim(),
      deadline: newGoal.deadline,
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
    setNewGoal({ title: '', deadline: '' });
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
      desc: `Завдання до стратегічної цілі «${goal.title}»`,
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

  return (
    <div className="flex min-h-full flex-col bg-[#f8fafc] p-4 sm:p-6 pb-28 md:pb-8 dark:bg-[#121212]">
      <header className="mb-5 mt-1 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Стратегія</h1>
            <HelpTip
              title="Стратегія та Цілі"
              description="Розбивайте великі цілі на кроки з окремими термінами виконання, коментарями та прив’язаними щоденними задачами."
              tips={[
                'Розкрийте картку цілі, щоб редагувати кроки, додавати до них коментарі й терміни виконання.',
                'Можна також додавати окремі задачі безпосередньо до кожної цілі.',
              ]}
            />
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">Цілі · кроки з термінами й коментарями · фінансовий прогрес</p>
        </div>
        <button
          onClick={() => setIsAddOpen(true)}
          className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
        >
          <Plus size={15} /> Нова ціль
        </button>
      </header>

      <section className="relative mb-5 overflow-hidden rounded-[24px] bg-gradient-to-br from-indigo-600 to-purple-700 p-5 text-white">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lightbulb size={18} className="text-yellow-300" />
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-200">Моє бачення</span>
          </div>
          <button onClick={toggleVisionEdit} className="rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold hover:bg-white/25">
            {visionEdit ? 'Зберегти' : 'Змінити'}
          </button>
        </div>
        {visionEdit ? (
          <textarea
            value={visionDraft}
            onChange={event => setVisionDraft(event.target.value)}
            placeholder="Опишіть, до якого життя або результату ви прагнете"
            className="min-h-20 w-full resize-none rounded-xl bg-white/10 p-3 text-sm outline-none placeholder:text-indigo-200"
          />
        ) : (
          <p className="text-sm leading-relaxed text-indigo-100">
            {vision || 'Додайте своє бачення — воно допоможе тримати довгостроковий напрям.'}
          </p>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-gray-900 dark:text-white">Стратегічні цілі ({strategicGoals.length})</h2>
        </div>

        {strategicGoals.length === 0 ? (
          <button onClick={() => setIsAddOpen(true)} className="w-full rounded-[24px] border border-dashed border-gray-300 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-800">
            <Target className="mx-auto mb-3 text-blue-600" size={28} />
            <p className="font-bold text-gray-900 dark:text-white">Створіть першу ціль</p>
            <p className="mt-1 text-xs text-gray-500">Додайте кроки з окремими термінами виконання та коментарями.</p>
          </button>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            {strategicGoals.map(goal => {
              const done = goal.steps.filter(step => step.done).length;
              const progress = goal.steps.length ? Math.round(done / goal.steps.length * 100) : 0;
              const goalTasks = tasks.filter(t => t.goalId === goal.id);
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
                            aria-label="Редагувати ціль"
                            className="p-1 text-gray-400 hover:text-blue-600"
                          >
                            <Pencil size={13} />
                          </button>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-gray-400">
                          {goal.deadline && <span className="flex items-center gap-1"><Flag size={11} />{goal.deadline}</span>}
                          <span className="flex items-center gap-1"><Landmark size={11} />Пов’язано ₴{(linkedAmounts[goal.id] || 0).toLocaleString('uk')}</span>
                        </div>
                      </div>
                      <span className="text-sm font-bold text-blue-600">{progress}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                      <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                  <button
                    onClick={() => setExpandedId(expandedId === goal.id ? null : goal.id)}
                    className="flex w-full items-center justify-center gap-2 border-t border-gray-100 py-3 text-xs font-bold text-gray-500 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-700/30"
                  >
                    Кроки ({goal.steps.length}) · Задачі ({goalTasks.length}) <ChevronDown size={14} className={`transition-transform ${expandedId === goal.id ? 'rotate-180' : ''}`} />
                  </button>
                  {expandedId === goal.id && (
                    <div className="space-y-3 border-t border-gray-100 px-5 py-4 dark:border-gray-700">
                      {/* Кроки */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Кроки досягнення</p>
                          <button
                            type="button"
                            onClick={async () => {
                              setAiGoal(goal);
                              setAiGoalLoading(true);
                              setAiGoalError('');
                              setAiGoalResult(null);
                              try {
                                const res = await generateStrategyDecomposition({
                                  goalTitle: goal.title,
                                  deadline: goal.deadline,
                                  vision,
                                  existingSteps: goal.steps.map(s => s.title),
                                  todayStr: toDateStr(),
                                });
                                setAiGoalResult(res);
                              } catch (err) {
                                setAiGoalError(err instanceof Error ? err.message : 'Помилка ШІ-декомпозиції');
                              } finally {
                                setAiGoalLoading(false);
                              }
                            }}
                            className="flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/40 dark:bg-indigo-900/20 dark:text-indigo-300"
                          >
                            <Sparkles size={12} /> ШІ: кроки і задачі
                          </button>
                        </div>
                        {goal.steps.length === 0 && <p className="py-2 text-center text-xs text-gray-400">Кроків ще немає</p>}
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
                                      ₴{linkedStepAmounts[step.id].toLocaleString('uk')}
                                    </span>
                                  )}
                                </div>

                                {(step.deadline || step.comment) && (
                                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                                    {step.deadline && (
                                      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 font-semibold text-blue-600 dark:bg-blue-900/25 dark:text-blue-300">
                                        <Calendar size={10} /> До {step.deadline}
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
                                  aria-label="Редагувати крок"
                                  className="rounded-lg p-1.5 text-gray-400 hover:bg-white hover:text-blue-600 dark:hover:bg-gray-800"
                                >
                                  <Pencil size={14} />
                                </button>
                                <button
                                  onClick={() => removeStep(goal.id, step.id)}
                                  aria-label="Видалити крок"
                                  className="rounded-lg p-1.5 text-gray-400 hover:bg-white hover:text-rose-500 dark:hover:bg-gray-800"
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Додавання нового кроку з терміном та коментарем */}
                      <div className="space-y-2 rounded-2xl border border-gray-100 bg-gray-50/70 p-3 dark:border-gray-700 dark:bg-gray-900/30">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Додати новий крок</p>
                        <input
                          value={draft.title}
                          onChange={event => setStepDrafts(current => ({ ...current, [goal.id]: { ...draft, title: event.target.value } }))}
                          onKeyDown={event => { if (event.key === 'Enter') addStepToGoal(goal.id); }}
                          placeholder="Назва кроку"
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
                            placeholder="Коментар до кроку..."
                            className="rounded-xl border border-gray-100 bg-white px-3 py-2 text-xs text-gray-900 outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                          />
                        </div>
                        <button
                          onClick={() => addStepToGoal(goal.id)}
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2 text-xs font-bold text-white hover:bg-blue-700"
                        >
                          <Plus size={14} /> Додати крок
                        </button>
                      </div>

                      {/* Пов'язані задачі */}
                      <div className="space-y-2 border-t border-gray-100 pt-3 dark:border-gray-700">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Завдання для досягнення цілі</p>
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
                            placeholder="Додати завдання в Планер..."
                            className="min-w-0 flex-1 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 text-xs outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                          />
                          <button
                            onClick={() => addTaskForGoal(goal)}
                            className="rounded-xl bg-gray-900 px-3 py-2 text-xs font-bold text-white dark:bg-white dark:text-gray-900"
                          >
                            + Задача
                          </button>
                        </div>
                      </div>

                      <button onClick={() => setDeleteGoalId(goal.id)} className="flex w-full items-center justify-center gap-2 pt-2 text-xs font-bold text-rose-500">
                        <Trash2 size={14} /> Видалити ціль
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
      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Нова стратегічна ціль">
        <div className="space-y-4">
          <input value={newGoal.title} onChange={event => setNewGoal(current => ({ ...current, title: event.target.value }))} placeholder="Назва цілі" className="w-full rounded-xl border border-gray-100 bg-gray-50 p-3 text-gray-900 outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white" />
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">Термін</label>
            <input type="month" value={newGoal.deadline} onChange={event => setNewGoal(current => ({ ...current, deadline: event.target.value }))} className="w-full rounded-xl border border-gray-100 bg-gray-50 p-3 text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white" />
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-500">Кроки до цілі</label>
              <button onClick={addStepField} className="flex items-center gap-1 text-xs font-bold text-blue-600"><Plus size={14} /> Додати крок</button>
            </div>
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {steps.map((step, index) => (
                <div key={index} className="space-y-1.5 rounded-xl bg-gray-50 p-2.5 dark:bg-gray-800">
                  <input
                    value={step.title}
                    onChange={event => setSteps(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item))}
                    placeholder={`Крок ${index + 1}`}
                    className="w-full rounded-lg border border-gray-100 bg-white px-2.5 py-2 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="date"
                      value={step.deadline}
                      onChange={event => setSteps(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, deadline: event.target.value } : item))}
                      className="rounded-lg border border-gray-100 bg-white px-2 py-1.5 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                    />
                    <input
                      value={step.comment}
                      onChange={event => setSteps(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, comment: event.target.value } : item))}
                      placeholder="Коментар..."
                      className="rounded-lg border border-gray-100 bg-white px-2 py-1.5 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <button onClick={createGoal} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">Створити ціль</button>
        </div>
      </Modal>

      {/* Edit Step Modal */}
      <Modal isOpen={!!editingStep} onClose={() => setEditingStep(null)} title="Редагувати крок">
        {editingStep && (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-gray-500">Назва кроку</label>
              <input
                value={editingStep.step.title}
                onChange={e => setEditingStep(s => s ? { ...s, step: { ...s.step, title: e.target.value } } : s)}
                className="w-full rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-gray-500">Термін виконання</label>
              <input
                type="date"
                value={editingStep.step.deadline || ''}
                onChange={e => setEditingStep(s => s ? { ...s, step: { ...s.step, deadline: e.target.value } } : s)}
                className="w-full rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-gray-500">Коментар</label>
              <textarea
                value={editingStep.step.comment || ''}
                onChange={e => setEditingStep(s => s ? { ...s, step: { ...s.step, comment: e.target.value } } : s)}
                placeholder="Деталі, нотатки або посилання..."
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
                Видалити
              </button>
              <button
                onClick={saveStepEdits}
                className="flex-1 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white"
              >
                Зберегти крок
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Goal Modal */}
      <Modal isOpen={!!editingGoal} onClose={() => setEditingGoal(null)} title="Редагувати ціль">
        {editingGoal && (
          <div className="space-y-4">
            <input
              value={editingGoal.title}
              onChange={e => setEditingGoal(g => g ? { ...g, title: e.target.value } : g)}
              className="w-full rounded-xl bg-gray-50 p-3 text-sm dark:bg-gray-800 dark:text-white"
            />
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-gray-500">Термін</label>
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
              Зберегти зміни
            </button>
          </div>
        )}
      </Modal>

      {/* Delete Goal Modal */}
      <Modal isOpen={deleteGoalId !== null} onClose={() => setDeleteGoalId(null)} title="Видалити ціль?">
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">Ціль «{strategicGoals.find(item => item.id === deleteGoalId)?.title}» і всі її кроки буде видалено. Пов’язані фінансові цілі залишаться.</p>
          <div className="flex gap-3">
            <button onClick={() => setDeleteGoalId(null)} className="flex-1 rounded-xl bg-gray-100 py-3 font-bold text-gray-700 dark:bg-gray-700 dark:text-gray-200">Скасувати</button>
            <button onClick={() => { if (deleteGoalId !== null) removeStrategicGoal(deleteGoalId); setDeleteGoalId(null); }} className="flex-1 rounded-xl bg-rose-600 py-3 font-bold text-white">Видалити</button>
          </div>
        </div>
      </Modal>
      {/* AI Goal Decomposition Modal */}
      <Modal isOpen={!!aiGoal} onClose={() => setAiGoal(null)} title={aiGoal ? `ШІ-план: ${aiGoal.title}` : 'ШІ-план цілі'}>
        {aiGoalLoading ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Loader2 size={28} className="animate-spin text-indigo-600" />
            <p className="mt-3 text-sm font-semibold text-gray-600 dark:text-gray-300">ШІ формує кроки та задачі...</p>
          </div>
        ) : aiGoalError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs leading-relaxed text-rose-600 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-400">
            {aiGoalError}
          </div>
        ) : aiGoal && aiGoalResult ? (
          <div className="space-y-4">
            <p className="rounded-2xl bg-indigo-50 p-3 text-xs leading-relaxed text-indigo-900 dark:bg-indigo-900/20 dark:text-indigo-200">
              {aiGoalResult.advice}
            </p>

            {aiGoalResult.steps.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Запропоновані кроки ({aiGoalResult.steps.length})</p>
                {aiGoalResult.steps.map((st, idx) => (
                  <div key={idx} className="rounded-xl bg-gray-50 p-2.5 text-xs dark:bg-gray-800">
                    <p className="font-bold text-gray-900 dark:text-white">{st.title}</p>
                    <p className="mt-0.5 text-[11px] text-gray-400">До {st.deadline} · {st.comment}</p>
                  </div>
                ))}
              </div>
            )}

            {aiGoalResult.tasks.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Задачі для планера ({aiGoalResult.tasks.length})</p>
                {aiGoalResult.tasks.map((t, idx) => (
                  <div key={idx} className="rounded-xl bg-blue-50/60 p-2.5 text-xs dark:bg-blue-900/15">
                    <p className="font-bold text-gray-900 dark:text-white">{t.title}</p>
                    <p className="mt-0.5 text-[11px] text-gray-500">{t.date} · {t.time} ({t.duration} хв) · {t.priority}</p>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                const newSteps: StrategicStep[] = aiGoalResult.steps.map(s => ({
                  id: newId(),
                  title: s.title,
                  progress: 0,
                  done: false,
                  deadline: s.deadline || undefined,
                  comment: s.comment || undefined,
                }));
                updateStrategicGoal({
                  ...aiGoal,
                  steps: [...aiGoal.steps, ...newSteps],
                });
                aiGoalResult.tasks.forEach(t => {
                  addTask({
                    title: t.title,
                    completed: false,
                    progress: 0,
                    desc: t.desc || `Завдання до цілі «${aiGoal.title}»`,
                    priority: t.priority,
                    goalId: aiGoal.id,
                    date: t.date || toDateStr(),
                    deadline: t.date || toDateStr(),
                    time: t.time || '09:00',
                    duration: t.duration || 30,
                  });
                });
                toast.success(`Додано ${newSteps.length} кроків і ${aiGoalResult.tasks.length} задач`);
                setAiGoal(null);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-xs font-bold text-white hover:bg-blue-700"
            >
              <Check size={15} /> Додати всі кроки та задачі
            </button>
          </div>
        ) : null}
      </Modal>
      <Watermark />
    </div>
  );
}
