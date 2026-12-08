/**
 * Дата у форматі РРРР-ММ-ДД за ЛОКАЛЬНИМ часом пристрою.
 * (toISOString() рахує за UTC і біля опівночі дає вчорашню дату.)
 */
export function toDateStr(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
