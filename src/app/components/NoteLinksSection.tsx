import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Calendar,
  Check,
  Link2,
  Plus,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAppContext } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { toDateStr } from '../utils/date';
import { isModuleEnabled } from '../utils/evolution';
import { matchesGoalScope } from '../utils/fop';
import { type NoteLinks } from '../utils/notes';

type PickerTab = 'goals' | 'steps' | 'events' | 'tasks';

interface NoteLinksSectionProps {
  links: NoteLinks;
  onChange: (next: NoteLinks) => void;
  title?: string;
  emptyText?: string;
  defaultOpen?: boolean;
  compact?: boolean;
  allowQuickCreate?: boolean;
}

export function NoteLinksSection({
  links,
  onChange,
  title,
  emptyText,
  defaultOpen = false,
  compact = false,
  allowQuickCreate = true,
}: NoteLinksSectionProps) {
  const {
    strategicGoals,
    tasks,
    calendarEvents,
    evolution,
    activateEvolutionModule,
    addStrategicGoal,
    addCalendarEvent,
    addTask,
  } = useAppContext();
  const { language } = useLanguage();
  const navigate = useNavigate();
  const isUk = language === 'uk';

  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [tab, setTab] = useState<PickerTab>('goals');
  const [search, setSearch] = useState('');

  // Quick-create inputs inside the link picker
  const [quickGoalTitle, setQuickGoalTitle] = useState('');
  const [quickPlanTitle, setQuickPlanTitle] = useState('');
  const [quickPlanDate, setQuickPlanDate] = useState(() => toDateStr());
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickTaskDate, setQuickTaskDate] = useState('');

  const goalsEnabled = isModuleEnabled(evolution, 'goals');

  const personalGoals = useMemo(
    () => strategicGoals.filter(g => matchesGoalScope(g, 'personal')),
    [strategicGoals]
  );

  const allGoalSteps = useMemo(
    () =>
      personalGoals.flatMap(g =>
        g.steps.map(s => ({
          id: s.id,
          title: s.title,
          done: s.done,
          goalTitle: g.title,
          goalId: g.id,
        }))
      ),
    [personalGoals]
  );

  const sortedEvents = useMemo(
    () =>
      [...calendarEvents].sort(
        (a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time)
      ),
    [calendarEvents]
  );

  const sortedTasks = useMemo(
    () =>
      [...tasks].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return (b.date || '').localeCompare(a.date || '');
      }),
    [tasks]
  );

  const totalLinks =
    links.goalIds.length +
    links.stepIds.length +
    links.eventIds.length +
    links.taskIds.length;

  const toggleEntityLink = (
    kind: 'goalIds' | 'stepIds' | 'taskIds' | 'eventIds',
    id: number
  ) => {
    const curr = links[kind];
    const next = curr.includes(id) ? curr.filter(x => x !== id) : [...curr, id];
    onChange({
      ...links,
      [kind]: next,
    });
  };

  const handleQuickCreateGoal = () => {
    const clean = quickGoalTitle.trim();
    if (!clean) return;
    if (!goalsEnabled) {
      activateEvolutionModule('goals');
    }
    const deadlineDate = new Date();
    deadlineDate.setDate(deadlineDate.getDate() + 30);
    const created = addStrategicGoal({
      title: clean,
      deadline: toDateStr(deadlineDate),
      steps: [],
      scope: 'personal',
      status: 'active',
    });
    if (!links.goalIds.includes(created.id)) {
      onChange({ ...links, goalIds: [...links.goalIds, created.id] });
    }
    setQuickGoalTitle('');
    toast.success(isUk ? 'Ціль створено та прив’язано' : 'Goal created and linked');
  };

  const handleQuickCreatePlan = () => {
    const clean = quickPlanTitle.trim();
    if (!clean) return;
    const dateVal = quickPlanDate || toDateStr();
    const created = addCalendarEvent({
      title: clean,
      date: dateVal,
      time: '10:00',
      description: '',
      color: 'blue',
    });
    if (!links.eventIds.includes(created.id)) {
      onChange({ ...links, eventIds: [...links.eventIds, created.id] });
    }
    setQuickPlanTitle('');
    toast.success(isUk ? 'План створено та прив’язано' : 'Plan created and linked');
  };

  const handleQuickCreateTask = () => {
    const clean = quickTaskTitle.trim();
    if (!clean) return;
    const created = addTask({
      title: clean,
      completed: false,
      progress: 0,
      desc: '',
      priority: 'Medium',
      ...(quickTaskDate ? { date: quickTaskDate } : {}),
    });
    if (!links.taskIds.includes(created.id)) {
      onChange({ ...links, taskIds: [...links.taskIds, created.id] });
    }
    setQuickTaskTitle('');
    toast.success(isUk ? 'Задачу створено та прив’язано' : 'Task created and linked');
  };

  const q = search.trim().toLowerCase();

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Link2 className="h-3.5 w-3.5 text-primary-ink" />
          <span>
            {title || (isUk ? 'Прив’язка до планів і цілей' : 'Linked Plans & Goals')}
          </span>
          {totalLinks > 0 && (
            <span className="rounded-md bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-foreground tabular-nums">
              {totalLinks}
            </span>
          )}
        </h3>

        <button
          type="button"
          onClick={() => setIsOpen(prev => !prev)}
          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
            isOpen
              ? 'border border-border bg-muted text-foreground'
              : 'border border-primary/25 bg-accent/80 text-accent-foreground hover:bg-accent'
          }`}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>
            {isOpen
              ? isUk
                ? 'Згорнути'
                : 'Close'
              : isUk
                ? 'Прив’язати до плану / цілі'
                : 'Link plan or goal'}
          </span>
        </button>
      </div>

      {/* Active linked chips */}
      {totalLinks === 0 ? (
        <p className="text-xs text-muted-foreground">
          {emptyText ||
            (isUk
              ? 'Поки не прив’язано. Натисніть «Прив’язати до плану / цілі», щоб пов’язати нотатку з ціллю, планом у календарі або задачею.'
              : 'No links yet. Link this note to a goal, calendar plan, or task.')}
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5 text-xs">
          {links.goalIds.map(gId => {
            const g = strategicGoals.find(x => x.id === gId);
            if (!g) return null;
            return (
              <div
                key={`g-${gId}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-accent/80 px-2.5 py-1 text-accent-foreground max-w-full"
              >
                <button
                  type="button"
                  onClick={() => navigate('/strategy')}
                  className="inline-flex items-center gap-1.5 hover:underline truncate"
                >
                  <Target className="h-3 w-3 text-primary-ink shrink-0" />
                  <span className="truncate font-medium">
                    {isUk ? 'Ціль' : 'Goal'}: {g.title}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleEntityLink('goalIds', gId)}
                  aria-label={isUk ? 'Відв’язати ціль' : 'Unlink goal'}
                  className="text-muted-foreground hover:text-destructive shrink-0"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}

          {links.stepIds.map(sId => {
            const st = allGoalSteps.find(x => x.id === sId);
            if (!st) return null;
            return (
              <div
                key={`s-${sId}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 bg-accent/50 px-2.5 py-1 text-foreground max-w-full"
              >
                <button
                  type="button"
                  onClick={() => navigate('/strategy')}
                  className="inline-flex items-center gap-1.5 hover:underline truncate"
                >
                  <Target className="h-3 w-3 text-muted-foreground shrink-0" />
                  <span className="truncate">
                    {st.goalTitle} → {st.title}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleEntityLink('stepIds', sId)}
                  aria-label={isUk ? 'Відв’язати крок' : 'Unlink step'}
                  className="text-muted-foreground hover:text-destructive shrink-0"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}

          {links.eventIds.map(eId => {
            const ev = calendarEvents.find(x => x.id === eId);
            if (!ev) return null;
            return (
              <div
                key={`e-${eId}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/70 px-2.5 py-1 text-foreground max-w-full"
              >
                <button
                  type="button"
                  onClick={() => navigate('/planner')}
                  className="inline-flex items-center gap-1.5 hover:underline truncate"
                >
                  <Calendar className="h-3 w-3 text-primary-ink shrink-0" />
                  <span className="truncate">
                    {isUk ? 'План' : 'Plan'}: {ev.title} ({ev.date})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleEntityLink('eventIds', eId)}
                  aria-label={isUk ? 'Відв’язати план' : 'Unlink plan'}
                  className="text-muted-foreground hover:text-destructive shrink-0"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}

          {links.taskIds.map(tId => {
            const tk = tasks.find(x => x.id === tId);
            if (!tk) return null;
            return (
              <div
                key={`t-${tId}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/70 px-2.5 py-1 text-foreground max-w-full"
              >
                <button
                  type="button"
                  onClick={() => navigate(tk.date ? '/planner' : '/planner?tab=inbox')}
                  className="inline-flex items-center gap-1.5 hover:underline truncate"
                >
                  <Check className="h-3 w-3 text-primary-ink shrink-0" />
                  <span className="truncate">
                    {isUk ? 'Задача' : 'Task'}: {tk.title} {tk.date ? `(${tk.date})` : '(Inbox)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleEntityLink('taskIds', tId)}
                  aria-label={isUk ? 'Відв’язати задачу' : 'Unlink task'}
                  className="text-muted-foreground hover:text-destructive shrink-0"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Expandable Picker */}
      {isOpen && (
        <div
          className={`rounded-xl border border-border bg-muted/50 space-y-2.5 ${
            compact ? 'p-2.5' : 'p-3'
          }`}
        >
          <div className="flex flex-wrap items-center gap-1 text-xs">
            {(
              [
                {
                  id: 'goals' as PickerTab,
                  label: `${isUk ? 'Цілі' : 'Goals'} (${personalGoals.length})`,
                },
                {
                  id: 'steps' as PickerTab,
                  label: `${isUk ? 'Кроки цілей' : 'Goal steps'} (${allGoalSteps.length})`,
                },
                {
                  id: 'events' as PickerTab,
                  label: `${isUk ? 'Плани / Події' : 'Plans / Events'} (${calendarEvents.length})`,
                },
                {
                  id: 'tasks' as PickerTab,
                  label: `${isUk ? 'Задачі' : 'Tasks'} (${tasks.length})`,
                },
              ] as const
            ).map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  tab === item.id
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-card hover:text-foreground'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={isUk ? 'Пошук за назвою...' : 'Filter items...'}
            className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />

          {/* Quick-create inline controls */}
          {allowQuickCreate && tab === 'goals' && (
            <div className="space-y-1.5">
              {!goalsEnabled && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-accent/60 px-2.5 py-1.5 text-[11px] text-accent-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="h-3 w-3 text-primary-ink shrink-0" />
                    {isUk
                      ? 'Розділ «Цілі» зараз вимкнено в меню, але ви вже можете прив’язувати або створювати цілі.'
                      : 'Goals nav is currently off, yet you can link or create goals right here.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      activateEvolutionModule('goals');
                      toast.success(isUk ? 'Модуль «Цілі» активовано' : 'Goals module activated');
                    }}
                    className="font-semibold text-primary-ink hover:underline shrink-0"
                  >
                    {isUk ? 'Увімкнути у меню' : 'Enable in menu'}
                  </button>
                </div>
              )}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={quickGoalTitle}
                  onChange={e => setQuickGoalTitle(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleQuickCreateGoal();
                    }
                  }}
                  placeholder={isUk ? '+ Швидко створити та прив’язати ціль...' : '+ Quick create & link goal...'}
                  className="flex-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleQuickCreateGoal}
                  disabled={!quickGoalTitle.trim()}
                  className="rounded-lg bg-primary text-primary-foreground px-2.5 py-1.5 text-xs font-medium disabled:opacity-40 shrink-0"
                >
                  {isUk ? 'Створити' : 'Create'}
                </button>
              </div>
            </div>
          )}

          {allowQuickCreate && tab === 'events' && (
            <div className="flex flex-wrap gap-1.5">
              <input
                type="text"
                value={quickPlanTitle}
                onChange={e => setQuickPlanTitle(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleQuickCreatePlan();
                  }
                }}
                placeholder={isUk ? '+ Швидко створити план / подію...' : '+ Quick create plan / event...'}
                className="flex-1 min-w-[160px] rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <input
                type="date"
                value={quickPlanDate}
                onChange={e => setQuickPlanDate(e.target.value)}
                className="rounded-lg border border-border bg-card px-2 py-1.5 text-xs text-foreground"
              />
              <button
                type="button"
                onClick={handleQuickCreatePlan}
                disabled={!quickPlanTitle.trim()}
                className="rounded-lg bg-primary text-primary-foreground px-2.5 py-1.5 text-xs font-medium disabled:opacity-40 shrink-0"
              >
                {isUk ? 'Створити' : 'Create'}
              </button>
            </div>
          )}

          {allowQuickCreate && tab === 'tasks' && (
            <div className="flex flex-wrap gap-1.5">
              <input
                type="text"
                value={quickTaskTitle}
                onChange={e => setQuickTaskTitle(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleQuickCreateTask();
                  }
                }}
                placeholder={isUk ? '+ Швидко створити задачу...' : '+ Quick create task...'}
                className="flex-1 min-w-[160px] rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <input
                type="date"
                value={quickTaskDate}
                onChange={e => setQuickTaskDate(e.target.value)}
                className="rounded-lg border border-border bg-card px-2 py-1.5 text-xs text-foreground"
              />
              <button
                type="button"
                onClick={handleQuickCreateTask}
                disabled={!quickTaskTitle.trim()}
                className="rounded-lg bg-primary text-primary-foreground px-2.5 py-1.5 text-xs font-medium disabled:opacity-40 shrink-0"
              >
                {isUk ? 'Створити' : 'Create'}
              </button>
            </div>
          )}

          {/* Items list */}
          <div className="max-h-44 overflow-y-auto space-y-1">
            {tab === 'goals' && (() => {
              const items = personalGoals.filter(g => g.title.toLowerCase().includes(q));
              if (items.length === 0) {
                return (
                  <p className="py-3 text-center text-xs text-muted-foreground">
                    {isUk ? 'Цілей поки не знайдено.' : 'No matching goals.'}
                  </p>
                );
              }
              return items.map(g => {
                const linked = links.goalIds.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleEntityLink('goalIds', g.id)}
                    className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left transition-colors ${
                      linked ? 'bg-accent text-accent-foreground' : 'hover:bg-card'
                    }`}
                  >
                    <span className="truncate">
                      🎯 {g.title}
                      {g.deadline ? ` · ${g.deadline}` : ''}
                    </span>
                    {linked && <Check className="h-3.5 w-3.5 text-primary-ink shrink-0" />}
                  </button>
                );
              });
            })()}

            {tab === 'steps' && (() => {
              const items = allGoalSteps.filter(st =>
                `${st.goalTitle} ${st.title}`.toLowerCase().includes(q)
              );
              if (items.length === 0) {
                return (
                  <p className="py-3 text-center text-xs text-muted-foreground">
                    {isUk ? 'Кроків цілей поки немає.' : 'No matching goal steps.'}
                  </p>
                );
              }
              return items.map(st => {
                const linked = links.stepIds.includes(st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => toggleEntityLink('stepIds', st.id)}
                    className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left transition-colors ${
                      linked ? 'bg-accent text-accent-foreground' : 'hover:bg-card'
                    }`}
                  >
                    <span className="truncate">
                      {st.goalTitle} → {st.title}
                    </span>
                    {linked && <Check className="h-3.5 w-3.5 text-primary-ink shrink-0" />}
                  </button>
                );
              });
            })()}

            {tab === 'events' && (() => {
              const items = sortedEvents
                .filter(ev => ev.title.toLowerCase().includes(q))
                .slice(0, 40);
              if (items.length === 0) {
                return (
                  <p className="py-3 text-center text-xs text-muted-foreground">
                    {isUk ? 'Планів або подій не знайдено.' : 'No matching plans or events.'}
                  </p>
                );
              }
              return items.map(ev => {
                const linked = links.eventIds.includes(ev.id);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => toggleEntityLink('eventIds', ev.id)}
                    className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left transition-colors ${
                      linked ? 'bg-accent text-accent-foreground' : 'hover:bg-card'
                    }`}
                  >
                    <span className="truncate">
                      📅 {ev.title} · {ev.date} {ev.time ? `(${ev.time})` : ''}
                    </span>
                    {linked && <Check className="h-3.5 w-3.5 text-primary-ink shrink-0" />}
                  </button>
                );
              });
            })()}

            {tab === 'tasks' && (() => {
              const items = sortedTasks
                .filter(tk => tk.title.toLowerCase().includes(q))
                .slice(0, 40);
              if (items.length === 0) {
                return (
                  <p className="py-3 text-center text-xs text-muted-foreground">
                    {isUk ? 'Задач не знайдено.' : 'No matching tasks.'}
                  </p>
                );
              }
              return items.map(tk => {
                const linked = links.taskIds.includes(tk.id);
                return (
                  <button
                    key={tk.id}
                    type="button"
                    onClick={() => toggleEntityLink('taskIds', tk.id)}
                    className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left transition-colors ${
                      linked ? 'bg-accent text-accent-foreground' : 'hover:bg-card'
                    }`}
                  >
                    <span className={`truncate ${tk.completed ? 'line-through text-muted-foreground' : ''}`}>
                      {tk.title} {tk.date ? `· ${tk.date}` : '· Inbox'}
                    </span>
                    {linked && <Check className="h-3.5 w-3.5 text-primary-ink shrink-0" />}
                  </button>
                );
              });
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
