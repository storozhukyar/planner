import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ChevronLeft, Download, CheckCircle2, FileText, Table, Code } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAppContext } from '../context/AppContext';
import { Watermark } from '../components/Watermark';
import { toDateStr } from '../utils/date';

type ExportFormat = 'json' | 'csv' | 'txt';

export function ExportData() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { tasks, habits, transactions, activityLog, savingsGoals, strategicGoals, calendarEvents, budgetCategories } = useAppContext();

  const [format, setFormat] = useState<ExportFormat>('json');
  const [include, setInclude] = useState({
    tasks: true,
    habits: true,
    transactions: true,
    goals: true,
    activity: false,
  });
  const [exported, setExported] = useState(false);

  const toggleInclude = (key: keyof typeof include) => {
    setInclude(p => ({ ...p, [key]: !p[key] }));
  };

  const handleExport = () => {
    const data: Record<string, unknown> = {};
    if (include.tasks) { data.tasks = tasks; data.calendarEvents = calendarEvents; }
    if (include.habits) data.habits = habits;
    if (include.transactions) { data.transactions = transactions; data.budgetCategories = budgetCategories; }
    if (include.goals) { data.goals = savingsGoals; data.strategicGoals = strategicGoals; }
    if (include.activity) data.activityLog = activityLog;

    let content = '';
    let mimeType = 'application/json';
    let ext = 'json';

    if (format === 'json') {
      content = JSON.stringify(data, null, 2);
    } else if (format === 'csv') {
      mimeType = 'text/csv';
      ext = 'csv';
      const rows: string[] = ['Category,Count,Data'];
      if (include.tasks) rows.push(`Tasks,${tasks.length},"${tasks.map(t => t.title).join('; ')}"`);
      if (include.habits) rows.push(`Habits,${habits.length},"${habits.map(h => h.name).join('; ')}"`);
      if (include.transactions) rows.push(`Transactions,${transactions.length},"${transactions.map(t => `${t.title}: ${t.amount}`).join('; ')}"`);
      content = rows.join('\n');
    } else {
      mimeType = 'text/plain';
      ext = 'txt';
      content = `NEXOS Data Export\n${new Date().toLocaleDateString()}\n\n`;
      if (include.tasks) content += `=== TASKS (${tasks.length}) ===\n${tasks.map(t => `• ${t.title} [${t.completed ? 'done' : 'pending'}]`).join('\n')}\n\n`;
      if (include.habits) content += `=== HABITS (${habits.length}) ===\n${habits.map(h => `• ${h.icon} ${h.name} — streak: ${h.streak}`).join('\n')}\n\n`;
      if (include.goals) content += `=== STRATEGIC GOALS (${strategicGoals.length}) ===\n${strategicGoals.map(g => `• ${g.title}${g.deadline ? ' (' + g.deadline + ')' : ''}\n${g.steps.map(st => `    ${st.done ? '[x]' : '[ ]'} ${st.title}`).join('\n')}`).join('\n')}\n\n`;
      if (include.transactions) content += `=== TRANSACTIONS (${transactions.length}) ===\n${transactions.map(t => `• ${t.type === 'income' ? '+' : '-'}₴${t.amount} ${t.title}`).join('\n')}\n\n`;
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexos-export-${toDateStr()}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    setTimeout(() => setExported(false), 3000);
  };

  const totalItems = (include.tasks ? tasks.length + calendarEvents.length : 0) + (include.habits ? habits.length : 0) +
    (include.transactions ? transactions.length : 0) + (include.goals ? savingsGoals.length + strategicGoals.length : 0) +
    (include.activity ? activityLog.length : 0);

  const FORMATS: { key: ExportFormat; label: string; icon: React.ReactNode; desc: string }[] = [
    { key: 'json', label: 'JSON', icon: <Code size={18} />, desc: 'Структурований формат для розробників' },
    { key: 'csv', label: 'CSV', icon: <Table size={18} />, desc: 'Таблиця для Excel / Google Sheets' },
    { key: 'txt', label: 'TXT', icon: <FileText size={18} />, desc: 'Читабельний текстовий формат' },
  ];

  const INCLUDE_ITEMS = [
    { key: 'tasks' as const, label: t('export.tasks'), count: tasks.length, icon: '✅' },
    { key: 'habits' as const, label: t('export.habits'), count: habits.length, icon: '🔥' },
    { key: 'transactions' as const, label: t('export.transactions'), count: transactions.length, icon: '💳' },
    { key: 'goals' as const, label: t('export.goals'), count: savingsGoals.length, icon: '🎯' },
    { key: 'activity' as const, label: t('export.activity'), count: activityLog.length, icon: '📋' },
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-[#121212]">
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-[#121212]/95 backdrop-blur-xl border-b border-gray-200/50 dark:border-gray-800 px-4 py-4 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
          <ChevronLeft size={20} className="text-gray-700 dark:text-gray-300" />
        </button>
        <h1 className="text-lg font-bold text-gray-900 dark:text-white">{t('export.title')}</h1>
      </div>

      <div className="max-w-md mx-auto p-5 space-y-5">
        {exported && (
          <div className="flex items-center gap-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-900/30 rounded-2xl p-4">
            <CheckCircle2 size={20} className="text-emerald-500" />
            <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">Файл завантажено!</p>
          </div>
        )}

        {/* Format Selection */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700/50 p-4">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">{t('export.format')}</h3>
          <div className="space-y-2">
            {FORMATS.map(fmt => (
              <button
                key={fmt.key}
                onClick={() => setFormat(fmt.key)}
                className={`w-full flex items-center gap-3 p-3.5 rounded-xl border transition-all text-left ${format === fmt.key ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-300 dark:border-blue-800' : 'border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50'}`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${format === fmt.key ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-500'}`}>
                  {fmt.icon}
                </div>
                <div className="flex-1">
                  <p className={`text-sm font-bold ${format === fmt.key ? 'text-blue-700 dark:text-blue-300' : 'text-gray-700 dark:text-gray-300'}`}>{fmt.label}</p>
                  <p className="text-[11px] text-gray-400">{fmt.desc}</p>
                </div>
                <div className={`w-4 h-4 rounded-full border-2 ${format === fmt.key ? 'bg-blue-600 border-blue-600' : 'border-gray-300 dark:border-gray-600'}`} />
              </button>
            ))}
          </div>
        </div>

        {/* Include Selection */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700/50 p-4">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">{t('export.include')}</h3>
          <div className="space-y-2">
            {INCLUDE_ITEMS.map(item => (
              <button
                key={item.key}
                onClick={() => toggleInclude(item.key)}
                className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors text-left"
              >
                <span className="text-xl w-8 text-center">{item.icon}</span>
                <div className="flex-1">
                  <p className="text-sm font-bold text-gray-800 dark:text-gray-200">{item.label}</p>
                  <p className="text-[11px] text-gray-400">{item.count} записів</p>
                </div>
                <div className={`w-5 h-5 rounded flex items-center justify-center border-2 transition-all ${include[item.key] ? 'bg-blue-600 border-blue-600' : 'border-gray-300 dark:border-gray-600'}`}>
                  {include[item.key] && <CheckCircle2 size={12} className="text-white" />}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Summary */}
        <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 flex justify-between items-center">
          <span className="text-xs font-bold text-gray-500 uppercase">Загалом записів</span>
          <span className="text-sm font-black text-gray-900 dark:text-white">{totalItems}</span>
        </div>

        {/* Export Button */}
        <button
          onClick={handleExport}
          disabled={totalItems === 0}
          className="w-full py-4 bg-blue-600 disabled:opacity-40 text-white font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20"
        >
          <Download size={18} />
          {t('export.download')} ({format.toUpperCase()})
        </button>

        <Watermark />
      </div>
    </div>
  );
}
