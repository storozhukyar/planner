import { useState } from 'react';
import { useNavigate } from 'react-router';
import { CheckCircle2, Circle, Flame, NotebookPen, Plus, Receipt, SlidersHorizontal, Sparkles, Wallet, CalendarDays, Target, X, ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { CURRENCY_META, formatMoney, useAppContext, type CurrencyCode } from '../context/AppContext';
import { toDateStr } from '../utils/date';
import type { AIAssistantTab } from './AIAssistantModal';

interface QuickControlWidgetProps {
  onQuickCreate: (action?: 'task' | 'habit' | 'transaction' | 'goal') => void;
  onOpenAI?: (tab: AIAssistantTab) => void;
}

export function QuickControlWidget({ onQuickCreate, onOpenAI }: QuickControlWidgetProps) {
  const { tasks, habits, toggleTask, toggleHabit, transactions, addTransaction, budgetCategories, financeAccounts } = useAppContext();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [fastTxTitle, setFastTxTitle] = useState('');
  const [fastTxAmount, setFastTxAmount] = useState('');
  const [fastTxType, setFastTxType] = useState<'expense' | 'income'>('expense');
  const [fastTxAccountId, setFastTxAccountId] = useState('');
  const [fastTxCurrency, setFastTxCurrency] = useState<CurrencyCode>('UAH');

  const today = toDateStr();
  const todayTasks = tasks.filter(t => !t.date || t.date === today);
  const pendingTasks = todayTasks.filter(t => !t.completed);
  const uahTx = transactions.filter(t => (t.currency || 'UAH') === 'UAH');
  const income = uahTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = uahTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const handleFastTx = () => {
    const amount = Number(fastTxAmount);
    if (!fastTxTitle.trim() || !amount || amount <= 0) return;
    const acc = fastTxAccountId ? financeAccounts.find(a => String(a.id) === fastTxAccountId) : undefined;
    const defaultCat = budgetCategories.find(c => (c.type || 'expense') === fastTxType)?.name || (fastTxType === 'income' ? 'Інший дохід' : 'Без категорії');
    addTransaction({
      title: fastTxTitle.trim(),
      amount,
      type: fastTxType,
      category: defaultCat,
      date: today,
      currency: fastTxCurrency || acc?.currency || 'UAH',
      accountId: acc?.id,
    });
    setFastTxTitle('');
    setFastTxAmount('');
  };

  return (
    <>
      {/* Компактна кнопка віджета швидкого керування на телефоні (та доступ на ПК) */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Віджет швидкого керування"
        className="fixed bottom-[96px] right-4 z-40 flex items-center gap-1.5 rounded-full border border-gray-200/80 bg-white/95 px-3.5 py-2.5 text-xs font-bold text-gray-800 shadow-lg backdrop-blur-md transition-transform active:scale-95 dark:border-gray-700 dark:bg-gray-800/95 dark:text-gray-100 md:bottom-6 md:right-6"
      >
        <SlidersHorizontal size={15} className="text-blue-600 dark:text-blue-400" />
        <span>Пульт</span>
        {pendingTasks.length > 0 && (
          <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-black text-white">
            {pendingTasks.length}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/40 backdrop-blur-sm md:items-center md:p-4" onClick={() => setOpen(false)}>
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[28px] bg-white p-5 shadow-2xl dark:bg-[#18181b] md:rounded-[28px] max-h-[85vh] overflow-y-auto"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">Віджет швидкого керування</h3>
                <p className="text-[11px] text-gray-400">Миттєві дії та перемикання без переходів</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-500 dark:bg-gray-800"
              >
                <X size={16} />
              </button>
            </div>

            {/* Швидкі переходи та створення */}
            <div className="mb-4 grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => { setOpen(false); onQuickCreate('task'); }}
                className="flex flex-col items-center gap-1 rounded-2xl bg-blue-50 p-2.5 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300"
              >
                <Plus size={16} />
                <span className="text-[10px] font-bold">Задача</span>
              </button>
              <button
                type="button"
                onClick={() => { setOpen(false); navigate('/planner'); }}
                className="flex flex-col items-center gap-1 rounded-2xl bg-purple-50 p-2.5 text-purple-700 dark:bg-purple-900/20 dark:text-purple-300"
              >
                <CalendarDays size={16} />
                <span className="text-[10px] font-bold">Планер</span>
              </button>
              <button
                type="button"
                onClick={() => { setOpen(false); navigate('/finance'); }}
                className="flex flex-col items-center gap-1 rounded-2xl bg-emerald-50 p-2.5 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300"
              >
                <Wallet size={16} />
                <span className="text-[10px] font-bold">Фінанси</span>
              </button>
              <button
                type="button"
                onClick={() => { setOpen(false); onQuickCreate('goal'); }}
                className="flex flex-col items-center gap-1 rounded-2xl bg-amber-50 p-2.5 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300"
              >
                <Target size={16} />
                <span className="text-[10px] font-bold">Ціль</span>
              </button>
            </div>

            {onOpenAI && (
              <div className="mb-4 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => { setOpen(false); onOpenAI('agent'); }}
                  className="flex items-center justify-center gap-1 rounded-2xl border border-indigo-200 bg-indigo-50 py-2.5 text-[11px] font-bold text-indigo-700 dark:border-indigo-900/40 dark:bg-indigo-900/20 dark:text-indigo-300"
                >
                  <Sparkles size={13} /> ШІ-агент
                </button>
                <button
                  type="button"
                  onClick={() => { setOpen(false); onOpenAI('receipt'); }}
                  className="flex items-center justify-center gap-1 rounded-2xl border border-emerald-200 bg-emerald-50 py-2.5 text-[11px] font-bold text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-900/20 dark:text-emerald-300"
                >
                  <Receipt size={13} /> Скан чеку
                </button>
                <button
                  type="button"
                  onClick={() => { setOpen(false); onOpenAI('note-photo'); }}
                  className="flex items-center justify-center gap-1 rounded-2xl border border-purple-200 bg-purple-50 py-2.5 text-[11px] font-bold text-purple-700 dark:border-purple-900/40 dark:bg-purple-900/20 dark:text-purple-300"
                >
                  <NotebookPen size={13} /> Нотатка
                </button>
              </div>
            )}

            {/* Швидкий запис витрати / доходу */}
            <div className="mb-4 rounded-2xl border border-gray-100 bg-gray-50 p-3 dark:border-gray-800 dark:bg-gray-800/50">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Швидка операція</span>
                <span className="text-[11px] font-bold text-gray-700 dark:text-gray-300">
                  Баланс: {formatMoney(income - expense, 'UAH')}
                </span>
              </div>
              <div className="mb-2 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setFastTxType('expense')}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-bold ${fastTxType === 'expense' ? 'bg-rose-500 text-white' : 'bg-white text-gray-500 dark:bg-gray-800'}`}
                >
                  <ArrowUpRight size={13} /> Витрата
                </button>
                <button
                  type="button"
                  onClick={() => setFastTxType('income')}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-bold ${fastTxType === 'income' ? 'bg-emerald-500 text-white' : 'bg-white text-gray-500 dark:bg-gray-800'}`}
                >
                  <ArrowDownRight size={13} /> Дохід
                </button>
              </div>
              {financeAccounts.length > 0 && (
                <div className="mb-2 flex gap-2">
                  <select
                    value={fastTxAccountId}
                    onChange={e => {
                      const val = e.target.value;
                      setFastTxAccountId(val);
                      const acc = financeAccounts.find(a => String(a.id) === val);
                      if (acc) setFastTxCurrency(acc.currency);
                    }}
                    className="min-w-0 flex-1 rounded-xl bg-white px-2.5 py-1.5 text-[11px] outline-none dark:bg-gray-900 dark:text-white"
                  >
                    <option value="">Без рахунку</option>
                    {financeAccounts.map(a => (
                      <option key={a.id} value={String(a.id)}>{a.icon || '💳'} {a.name} ({a.currency})</option>
                    ))}
                  </select>
                  <select
                    value={fastTxCurrency}
                    onChange={e => setFastTxCurrency(e.target.value as CurrencyCode)}
                    className="rounded-xl bg-white px-2 py-1.5 text-[11px] font-bold outline-none dark:bg-gray-900 dark:text-white"
                  >
                    {(['UAH', 'USD', 'EUR', 'PLN', 'GBP'] as CurrencyCode[]).map(cur => (
                      <option key={cur} value={cur}>{cur}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex gap-2">
                <input
                  value={fastTxTitle}
                  onChange={e => setFastTxTitle(e.target.value)}
                  placeholder="Опис"
                  className="min-w-0 flex-1 rounded-xl bg-white px-3 py-2 text-xs outline-none dark:bg-gray-900 dark:text-white"
                />
                <input
                  type="number"
                  value={fastTxAmount}
                  onChange={e => setFastTxAmount(e.target.value)}
                  placeholder={CURRENCY_META[fastTxCurrency].symbol}
                  className="w-20 rounded-xl bg-white px-2.5 py-2 text-xs outline-none dark:bg-gray-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleFastTx}
                  className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white"
                >
                  OK
                </button>
              </div>
            </div>

            {/* Задачі на сьогодні */}
            <div className="mb-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Задачі сьогодні ({todayTasks.filter(t => t.completed).length}/{todayTasks.length})</span>
              </div>
              {todayTasks.length === 0 ? (
                <p className="rounded-xl bg-gray-50 p-3 text-center text-xs text-gray-400 dark:bg-gray-800/50">Немає задач на сьогодні</p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {todayTasks.slice(0, 6).map(t => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTask(t.id)}
                      className="flex w-full items-center gap-2.5 rounded-xl bg-gray-50 px-3 py-2 text-left dark:bg-gray-800/50"
                    >
                      {t.completed ? <CheckCircle2 size={17} className="shrink-0 text-emerald-500" /> : <Circle size={17} className="shrink-0 text-gray-300" />}
                      <span className={`flex-1 truncate text-xs font-medium ${t.completed ? 'line-through text-gray-400' : 'text-gray-800 dark:text-gray-200'}`}>
                        {t.title}
                      </span>
                      {t.time && <span className="text-[10px] text-gray-400">{t.time}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Звички сьогодні */}
            <div>
              <span className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-gray-500">Звички сьогодні</span>
              {habits.length === 0 ? (
                <p className="rounded-xl bg-gray-50 p-3 text-center text-xs text-gray-400 dark:bg-gray-800/50">Звичок ще немає</p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {habits.map(h => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => toggleHabit(h.id)}
                      className={`flex items-center gap-1.5 rounded-xl border p-2 text-left transition-all ${
                        h.completedToday
                          ? 'border-blue-400 bg-blue-50 dark:border-blue-700 dark:bg-blue-900/30'
                          : 'border-gray-100 bg-gray-50 dark:border-gray-800 dark:bg-gray-800/40'
                      }`}
                    >
                      <span className="text-base">{h.icon}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11px] font-bold text-gray-800 dark:text-gray-200">{h.name}</p>
                        <p className="flex items-center gap-0.5 text-[9px] font-bold text-amber-500">
                          <Flame size={9} />{h.streak}д
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
