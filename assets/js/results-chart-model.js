import { appliedDate, isDate } from './results-model.js';

export const GROUPS = [
  ['country', 'Country'], ['application_status', 'Status'], ['opportunity_type', 'Opportunity type'],
  ['created_month', 'Month added'], ['application_month', 'Application month'],
];
export const isMonthly = key => ['created_month', 'application_month'].includes(key);
const UNKNOWN = 'Not specified';

function category(row, key) {
  if (key === 'application_month') return appliedDate(row)?.slice(0, 7) || UNKNOWN;
  if (key === 'created_month') {
    if (!row.created_at) return UNKNOWN;
    const date = new Date(row.created_at);
    if (Number.isNaN(date.getTime())) return UNKNOWN;
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }
  if (key === 'opportunity_type') return {academic: 'Academic', employment: 'Employment'}[row[key]] || UNKNOWN;
  return String(row[key] || UNKNOWN);
}

/** Count every row once; include missing categories and empty months explicitly. */
export function groupCounts(rows, key) {
  if (!GROUPS.some(([value]) => value === key)) throw new Error('Unsupported chart grouping.');
  const counts = new Map();
  for (const row of rows) {
    const label = category(row, key);
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  if (isMonthly(key)) {
    const months = [...counts.keys()].filter(value => isDate(`${value}-01`)).sort();
    if (months.length) {
      let [year, month] = months[0].split('-').map(Number);
      const last = months.at(-1);
      let value = months[0];
      while (value < last) {
        if (!counts.has(value)) counts.set(value, 0);
        if (++month > 12) { month = 1; year++; }
        value = `${year}-${String(month).padStart(2, '0')}`;
      }
    }
  }
  return [...counts].map(([label, count]) => ({label, count})).sort((a, b) => {
    if (a.label === UNKNOWN) return 1;
    if (b.label === UNKNOWN) return -1;
    return isMonthly(key) ? a.label.localeCompare(b.label) : b.count - a.count || a.label.localeCompare(b.label);
  });
}
