import { useState } from "react";
import { Target, ChevronDown, CheckCircle2, Circle, AlertTriangle, TrendingUp, Plus, Flag, Lightbulb, Map } from "lucide-react";
import { Modal } from "../components/Modal";
import { FloatingActionButton } from "../components/FloatingActionButton";
import { Watermark } from "../components/Watermark";

interface KeyResult {
  id: number;
  title: string;
  progress: number;
  done: boolean;
}

interface Objective {
  id: number;
  title: string;
  status: "On Track" | "At Risk" | "Done";
  progress: number;
  risk: "Low" | "High";
  deadline: string;
  keyResults: KeyResult[];
}

export function Strategy() {
  const [expandedId, setExpandedId] = useState<number | null>(1);
  const [isAddObjectiveModal, setIsAddObjectiveModal] = useState(false);
  const [addKRModal, setAddKRModal] = useState<number | null>(null); // objective id
  const [visionEdit, setVisionEdit] = useState(false);
  const [visionText, setVisionText] = useState("Стати незалежним підприємцем, який живе на власних умовах, з пасивним доходом ₴200k+/міс і часом для родини, здоров'я та саморозвитку.");

  const [objectives, setObjectives] = useState<Objective[]>([
    {
      id: 1,
      title: "Запустити власний бізнес",
      status: "On Track",
      progress: 68,
      risk: "Low",
      deadline: "Груд 2026",
      keyResults: [
        { id: 101, title: "Завершити MVP продукту", progress: 80, done: true },
        { id: 102, title: "Залучити 100 перших юзерів", progress: 45, done: false },
        { id: 103, title: "Зареєструвати компанію (ФОП)", progress: 10, done: false },
      ],
    },
    {
      id: 2,
      title: "Фінансова незалежність",
      status: "At Risk",
      progress: 32,
      risk: "High",
      deadline: "Черв 2027",
      keyResults: [
        { id: 201, title: "Сформувати подушку на 6 міс.", progress: 50, done: false },
        { id: 202, title: "Оптимізувати витрати на 15%", progress: 20, done: false },
        { id: 203, title: "Пасивний дохід ₴10k+/міс", progress: 5, done: false },
      ],
    },
  ]);

  // New forms state
  const [newObj, setNewObj] = useState({ title: "", deadline: "", kr1: "", kr2: "" });
  const [newKR, setNewKR] = useState("");

  const handleAddObjective = () => {
    if (!newObj.title.trim()) return;
    const krs: KeyResult[] = [];
    if (newObj.kr1.trim()) krs.push({ id: Date.now(), title: newObj.kr1, progress: 0, done: false });
    if (newObj.kr2.trim()) krs.push({ id: Date.now() + 1, title: newObj.kr2, progress: 0, done: false });
    setObjectives(prev => [...prev, {
      id: Date.now(), title: newObj.title, status: "On Track", progress: 0, risk: "Low",
      deadline: newObj.deadline || "TBD", keyResults: krs,
    }]);
    setNewObj({ title: "", deadline: "", kr1: "", kr2: "" });
    setIsAddObjectiveModal(false);
  };

  const handleAddKR = (objId: number) => {
    if (!newKR.trim()) return;
    setObjectives(prev => prev.map(o =>
      o.id === objId
        ? { ...o, keyResults: [...o.keyResults, { id: Date.now(), title: newKR, progress: 0, done: false }] }
        : o
    ));
    setNewKR("");
    setAddKRModal(null);
  };

  const toggleKR = (objId: number, krId: number) => {
    setObjectives(prev => prev.map(o => {
      if (o.id !== objId) return o;
      const krs = o.keyResults.map(kr =>
        kr.id === krId ? { ...kr, done: !kr.done, progress: !kr.done ? 100 : kr.progress } : kr
      );
      const progress = Math.round(krs.reduce((s, k) => s + k.progress, 0) / krs.length);
      return { ...o, keyResults: krs, progress };
    }));
  };

  const ROADMAP = [
    { quarter: "Q1 2026", status: "done", items: ["Дослідження ринку", "Прототип MVP", "Перші 10 юзерів"] },
    { quarter: "Q2 2026", status: "active", items: ["Публічний запуск", "Перші ₴50k виручки", "Команда 3 ос."] },
    { quarter: "Q3 2026", status: "planned", items: ["Масштабування", "Інвестиційний раунд", "100 юзерів"] },
    { quarter: "Q4 2026", status: "planned", items: ["Break-even", "Пасивний дохід", "Планування 2027"] },
  ];

  return (
    <div className="flex flex-col min-h-full bg-[#f8fafc] dark:bg-[#121212] p-5 pb-28">
      <header className="mb-5 mt-2">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Стратегія</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">OKR · Дорожня карта · Візія</p>
      </header>

      {/* Vision Block */}
      <div className="bg-gradient-to-br from-indigo-600 to-purple-700 rounded-[24px] p-5 mb-5 text-white relative overflow-hidden">
        <div className="absolute right-0 top-0 w-32 h-32 bg-white/10 rounded-full -mr-10 -mt-10 blur-2xl" />
        <div className="relative z-10">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Lightbulb size={18} className="text-yellow-300" />
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-200">Моя Візія</span>
            </div>
            <button
              onClick={() => setVisionEdit(v => !v)}
              className="text-[10px] font-bold text-indigo-200 bg-white/10 px-2 py-1 rounded-lg hover:bg-white/20 transition-colors"
            >
              {visionEdit ? "Зберегти" : "Змінити"}
            </button>
          </div>
          {visionEdit ? (
            <textarea
              className="w-full bg-white/10 rounded-xl p-3 text-sm text-white placeholder:text-indigo-300 focus:outline-none focus:ring-2 focus:ring-white/30 min-h-[80px] resize-none"
              value={visionText}
              onChange={e => setVisionText(e.target.value)}
            />
          ) : (
            <p className="text-sm leading-relaxed text-indigo-100">{visionText}</p>
          )}
        </div>
      </div>

      {/* OKR List */}
      <section className="mb-6">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-base font-bold text-gray-900 dark:text-white">OKR — Цілі та результати</h2>
          <button onClick={() => setIsAddObjectiveModal(true)} className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-600 flex items-center justify-center hover:bg-blue-100 transition-colors">
            <Plus size={18} />
          </button>
        </div>

        <div className="flex flex-col gap-4">
          {objectives.map((obj) => (
            <div key={obj.id} className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 overflow-hidden">
              <div className="p-5 pb-0">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-[12px] bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 flex items-center justify-center flex-shrink-0">
                      <Target size={20} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-gray-900 dark:text-white leading-tight mb-1">{obj.title}</h3>
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge status={obj.status} />
                        <span className="text-[11px] font-bold text-gray-400 flex items-center gap-1">
                          {obj.risk === 'Low' ? <TrendingUp size={11} /> : <AlertTriangle size={11} />}
                          Risk: {obj.risk}
                        </span>
                        <span className="text-[11px] text-gray-400 flex items-center gap-1">
                          <Flag size={10} /> {obj.deadline}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-gray-900 dark:text-white ml-3 flex-shrink-0">{obj.progress}%</span>
                </div>

                <div className="mb-5">
                  <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-2.5 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${obj.status === 'On Track' ? 'bg-gradient-to-r from-blue-500 to-blue-600' : 'bg-gradient-to-r from-amber-400 to-amber-500'}`}
                      style={{ width: `${obj.progress}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                onClick={() => setExpandedId(expandedId === obj.id ? null : obj.id)}
                className="w-full flex items-center justify-center gap-2 py-3 border-t border-gray-50 dark:border-gray-700/50 text-xs font-bold text-gray-500 uppercase tracking-wider hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors"
              >
                Key Results ({obj.keyResults.length})
                <ChevronDown size={14} className={`transition-transform duration-300 ${expandedId === obj.id ? 'rotate-180' : ''}`} />
              </button>

              {expandedId === obj.id && (
                <div className="px-5 pb-5 pt-1 animate-in slide-in-from-top-2 duration-200">
                  <div className="space-y-3">
                    {obj.keyResults.map((kr) => (
                      <div key={kr.id} className="flex items-start gap-3 p-3 bg-gray-50 dark:bg-gray-700/20 rounded-[16px]">
                        <button
                          onClick={() => toggleKR(obj.id, kr.id)}
                          className={`mt-0.5 transition-colors flex-shrink-0 ${kr.done ? 'text-emerald-500' : 'text-gray-300 dark:text-gray-600 hover:text-blue-500'}`}
                        >
                          {kr.done ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-center mb-1.5">
                            <span className={`text-sm font-semibold ${kr.done ? 'line-through text-gray-400' : 'text-gray-800 dark:text-gray-200'}`}>{kr.title}</span>
                            <span className="text-[10px] font-bold text-gray-400 ml-2">{kr.progress}%</span>
                          </div>
                          <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${kr.done ? 'bg-emerald-500' : 'bg-blue-500'}`}
                              style={{ width: `${kr.progress}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                    <button
                      onClick={() => setAddKRModal(obj.id)}
                      className="w-full py-2.5 rounded-xl border border-dashed border-gray-300 dark:border-gray-600 text-gray-400 text-xs font-bold uppercase tracking-wider hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors flex items-center justify-center gap-2"
                    >
                      <Plus size={14} /> Додати Key Result
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Quarterly Roadmap */}
      <section className="mb-6">
        <div className="flex items-center gap-2 mb-3">
          <Map size={16} className="text-gray-500" />
          <h2 className="text-base font-bold text-gray-900 dark:text-white">Дорожня карта 2026</h2>
        </div>
        <div className="relative pl-5">
          {/* Vertical line */}
          <div className="absolute left-[17px] top-3 bottom-3 w-0.5 bg-gray-200 dark:bg-gray-700" />
          <div className="space-y-4">
            {ROADMAP.map((q, i) => (
              <div key={q.quarter} className="relative flex gap-4">
                <div className={`w-4 h-4 rounded-full flex-shrink-0 mt-0.5 border-2 z-10 ${
                  q.status === 'done' ? 'bg-emerald-500 border-emerald-500' :
                  q.status === 'active' ? 'bg-blue-600 border-blue-600 shadow-[0_0_0_3px_rgba(37,99,235,0.15)]' :
                  'bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600'
                }`} />
                <div className={`flex-1 p-4 rounded-[20px] border ${
                  q.status === 'active'
                    ? 'bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-900/30'
                    : q.status === 'done'
                      ? 'bg-gray-50 dark:bg-gray-800/50 border-gray-100 dark:border-gray-700/50'
                      : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700/50'
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-xs font-bold ${q.status === 'active' ? 'text-blue-700 dark:text-blue-400' : 'text-gray-700 dark:text-gray-300'}`}>
                      {q.quarter}
                    </span>
                    {q.status === 'done' && <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded uppercase">Завершено</span>}
                    {q.status === 'active' && <span className="text-[9px] font-bold text-blue-600 bg-blue-100 dark:bg-blue-900/30 px-2 py-0.5 rounded uppercase">Зараз</span>}
                  </div>
                  <div className="space-y-1">
                    {q.items.map((item, j) => (
                      <div key={j} className="flex items-center gap-2">
                        <div className={`w-1 h-1 rounded-full flex-shrink-0 ${q.status === 'done' ? 'bg-emerald-400' : q.status === 'active' ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'}`} />
                        <span className={`text-xs ${q.status === 'done' ? 'text-gray-400 line-through' : 'text-gray-600 dark:text-gray-400'}`}>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <FloatingActionButton onClick={() => setIsAddObjectiveModal(true)} />

      {/* Add Objective Modal */}
      <Modal isOpen={isAddObjectiveModal} onClose={() => setIsAddObjectiveModal(false)} title="Нова глобальна ціль">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Назва цілі (Objective)</label>
            <input
              className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
              placeholder="Наприклад: Купити квартиру"
              value={newObj.title}
              onChange={e => setNewObj(p => ({ ...p, title: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Дедлайн</label>
            <input type="month" className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none text-gray-900 dark:text-white"
              value={newObj.deadline} onChange={e => setNewObj(p => ({ ...p, deadline: e.target.value }))} />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Key Results (перші кроки)</label>
            <div className="space-y-2">
              <input className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none text-gray-900 dark:text-white"
                placeholder="KR 1: Що конкретно виміряти?"
                value={newObj.kr1} onChange={e => setNewObj(p => ({ ...p, kr1: e.target.value }))} />
              <input className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none text-gray-900 dark:text-white"
                placeholder="KR 2 (опціонально)"
                value={newObj.kr2} onChange={e => setNewObj(p => ({ ...p, kr2: e.target.value }))} />
            </div>
          </div>
          <button onClick={handleAddObjective} className="w-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-bold py-3.5 rounded-xl">
            Створити ціль
          </button>
        </div>
      </Modal>

      {/* Add Key Result Modal */}
      <Modal isOpen={addKRModal !== null} onClose={() => setAddKRModal(null)} title="Новий Key Result">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">Key Result</label>
            <input
              className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl p-3 outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-900 dark:text-white"
              placeholder="Що конкретно виміряти?"
              value={newKR}
              onChange={e => setNewKR(e.target.value)}
            />
          </div>
          <p className="text-xs text-gray-500 bg-amber-50 dark:bg-amber-900/10 p-3 rounded-xl">
            💡 Хороший KR — це вимірюваний результат. Напр.: «Залучити 50 нових клієнтів», «Збільшити дохід до ₴30k/міс»
          </p>
          <button
            onClick={() => addKRModal !== null && handleAddKR(addKRModal)}
            className="w-full bg-blue-600 text-white font-bold py-3.5 rounded-xl hover:bg-blue-700 transition-colors"
          >
            Додати результат
          </button>
        </div>
      </Modal>
      <Watermark />
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const isOk = status === 'On Track';
  const isDone = status === 'Done';
  return (
    <span className={`text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
      isDone ? 'bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400' :
      isOk ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400' :
      'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400'
    }`}>
      {status}
    </span>
  );
}
