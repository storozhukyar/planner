import { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, Circle, Flag, Landmark, Lightbulb, Plus, Target, Trash2, X } from 'lucide-react';
import { Modal } from '../components/Modal';
import { Watermark } from '../components/Watermark';
import { newId, useAppContext, type StrategicStep } from '../context/AppContext';

export function Strategy() {
  const { strategicGoals, addStrategicGoal, updateStrategicGoal, removeStrategicGoal, savingsGoals, userProfile, updateUserProfile } = useAppContext();
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [visionDraft, setVisionDraft] = useState('');
  const [visionEdit, setVisionEdit] = useState(false);
  const [stepDrafts, setStepDrafts] = useState<Record<number, string>>({});
  const [deleteGoalId, setDeleteGoalId] = useState<number | null>(null);
  const vision = userProfile.vision || '';
  const [newGoal, setNewGoal] = useState({ title: '', deadline: '' });
  const [steps, setSteps] = useState<string[]>(['']);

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

  const addStepField = () => setSteps(current => [...current, '']);

  const createGoal = () => {
    if (!newGoal.title.trim()) return;
    addStrategicGoal({
      title: newGoal.title.trim(),
      deadline: newGoal.deadline,
      steps: steps
        .filter(step => step.trim())
        .map(title => ({ id: newId(), title: title.trim(), progress: 0, done: false })),
    });
    setNewGoal({ title: '', deadline: '' });
    setSteps(['']);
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
    const title = (stepDrafts[goalId] || '').trim();
    const goal = strategicGoals.find(item => item.id === goalId);
    if (!title || !goal) return;
    updateStrategicGoal({ ...goal, steps: [...goal.steps, { id: newId(), title, progress: 0, done: false }] });
    setStepDrafts(current => ({ ...current, [goalId]: '' }));
  };

  const removeStep = (goalId: number, stepId: number) => {
    const goal = strategicGoals.find(item => item.id === goalId);
    if (!goal) return;
    updateStrategicGoal({ ...goal, steps: goal.steps.filter(step => step.id !== stepId) });
  };

  const toggleVisionEdit = () => {
    if (visionEdit) updateUserProfile({ vision: visionDraft.trim() });
    else setVisionDraft(vision);
    setVisionEdit(value => !value);
  };

  return (
    <div className="flex min-h-full flex-col bg-[#f8fafc] p-5 pb-28 dark:bg-[#121212]">
      <header className="mb-5 mt-2">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Стратегія</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Цілі · кроки · фінансовий прогрес</p>
      </header>

      <section className="relative mb-5 overflow-hidden rounded-[24px] bg-gradient-to-br from-indigo-600 to-purple-700 p-5 text-white">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lightbulb size={18} className="text-yellow-300" />
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-200">Моє бачення</span>
          </div>
          <button onClick={toggleVisionEdit} className="rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold">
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
          <h2 className="text-base font-bold text-gray-900 dark:text-white">Стратегічні цілі</h2>
          <button onClick={() => setIsAddOpen(true)} className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-900/20">
            <Plus size={18} />
          </button>
        </div>

        {strategicGoals.length === 0 ? (
          <button onClick={() => setIsAddOpen(true)} className="w-full rounded-[24px] border border-dashed border-gray-300 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-800">
            <Target className="mx-auto mb-3 text-blue-600" size={28} />
            <p className="font-bold text-gray-900 dark:text-white">Створіть першу ціль</p>
            <p className="mt-1 text-xs text-gray-500">Додайте стільки послідовних кроків, скільки потрібно.</p>
          </button>
        ) : (
          <div className="space-y-3">
            {strategicGoals.map(goal => {
              const done = goal.steps.filter(step => step.done).length;
              const progress = goal.steps.length ? Math.round(done / goal.steps.length * 100) : 0;
              return (
                <article key={goal.id} className="overflow-hidden rounded-[24px] border border-gray-100 bg-white shadow-sm dark:border-gray-700/50 dark:bg-gray-800">
                  <div className="p-5">
                    <div className="mb-3 flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/20">
                        <Target size={20} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold text-gray-900 dark:text-white">{goal.title}</h3>
                        <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-gray-400">
                          {goal.deadline && <span className="flex items-center gap-1"><Flag size={11} />{goal.deadline}</span>}
                          <span className="flex items-center gap-1"><Landmark size={11} />Пов’язано ₴{(linkedAmounts[goal.id] || 0).toLocaleString('uk')}</span>
                        </div>
                      </div>
                      <span className="text-sm font-bold">{progress}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                      <div className="h-full rounded-full bg-blue-600" style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                  <button onClick={() => setExpandedId(expandedId === goal.id ? null : goal.id)} className="flex w-full items-center justify-center gap-2 border-t border-gray-100 py-3 text-xs font-bold text-gray-500 dark:border-gray-700">
                    Кроки ({goal.steps.length}) <ChevronDown size={14} className={expandedId === goal.id ? 'rotate-180' : ''} />
                  </button>
                  {expandedId === goal.id && (
                    <div className="space-y-2 px-5 pb-5">
                      {goal.steps.length === 0 && <p className="py-3 text-center text-xs text-gray-400">Кроків ще немає</p>}
                      {goal.steps.map(step => (
                        <div key={step.id} className="flex items-center gap-2 rounded-xl bg-gray-50 p-3 dark:bg-gray-700/30">
                          <button onClick={() => toggleStep(goal.id, step.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                            {step.done ? <CheckCircle2 size={19} className="shrink-0 text-emerald-500" /> : <Circle size={19} className="shrink-0 text-gray-300" />}
                            <span className={`flex-1 text-sm ${step.done ? 'text-gray-400 line-through' : 'text-gray-800 dark:text-gray-200'}`}>{step.title}</span>
                            {linkedStepAmounts[step.id] > 0 && <span className="text-[10px] font-bold text-emerald-600">₴{linkedStepAmounts[step.id].toLocaleString('uk')}</span>}
                          </button>
                          <button onClick={() => removeStep(goal.id, step.id)} aria-label="Видалити крок" className="rounded-lg p-1.5 text-gray-300 hover:text-rose-500"><X size={15} /></button>
                        </div>
                      ))}
                      <div className="flex gap-2 pt-1">
                        <input
                          value={stepDrafts[goal.id] || ''}
                          onChange={event => setStepDrafts(current => ({ ...current, [goal.id]: event.target.value }))}
                          onKeyDown={event => { if (event.key === 'Enter') addStepToGoal(goal.id); }}
                          placeholder="Новий крок"
                          className="min-w-0 flex-1 rounded-xl border border-gray-100 bg-gray-50 p-3 text-sm text-gray-900 outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                        />
                        <button onClick={() => addStepToGoal(goal.id)} aria-label="Додати крок" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white"><Plus size={18} /></button>
                      </div>
                      <button onClick={() => setDeleteGoalId(goal.id)} className="flex w-full items-center justify-center gap-2 pt-2 text-xs font-bold text-rose-500"><Trash2 size={14} /> Видалити ціль</button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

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
                <input key={index} value={step} onChange={event => setSteps(current => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder={`Крок ${index + 1}`} className="w-full rounded-xl border border-gray-100 bg-gray-50 p-3 text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-white" />
              ))}
            </div>
          </div>
          <button onClick={createGoal} className="w-full rounded-xl bg-blue-600 py-3.5 font-bold text-white">Створити ціль</button>
        </div>
      </Modal>
      <Modal isOpen={deleteGoalId !== null} onClose={() => setDeleteGoalId(null)} title="Видалити ціль?">
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">Ціль «{strategicGoals.find(item => item.id === deleteGoalId)?.title}» і всі її кроки буде видалено. Пов’язані фінансові цілі залишаться.</p>
          <div className="flex gap-3">
            <button onClick={() => setDeleteGoalId(null)} className="flex-1 rounded-xl bg-gray-100 py-3 font-bold text-gray-700 dark:bg-gray-700 dark:text-gray-200">Скасувати</button>
            <button onClick={() => { if (deleteGoalId !== null) removeStrategicGoal(deleteGoalId); setDeleteGoalId(null); }} className="flex-1 rounded-xl bg-rose-600 py-3 font-bold text-white">Видалити</button>
          </div>
        </div>
      </Modal>
      <Watermark />
    </div>
  );
}
