export const TYPE_LABEL = { academic: '🎓 Academic', employment: '💼 Employment' };
export const STATUS_CLASS = {
  'Saved': 's-neutral', 'Researching': 's-neutral',
  'Eligible': 's-info', 'Preparing': 's-info', 'Ready to Submit': 's-info',
  'Submitted': 's-progress', 'Under Review': 's-progress', 'Interview': 's-progress',
  'Accepted': 's-success', 'Rejected': 's-danger', 'Waitlisted': 's-warn', 'Withdrawn': 's-muted', 'Dismissed': 's-muted',
};
// Pipeline stages: "to do" = not sent yet, "done" = sent (or later).
export const TODO_STATUSES = ['Saved', 'Researching', 'Eligible', 'Preparing', 'Ready to Submit'];
export const SUBMITTED_STATUSES = ['Submitted', 'Under Review', 'Interview', 'Accepted', 'Rejected', 'Waitlisted', 'Withdrawn'];

export const fmtDate = (d) => (d ? String(d).slice(0, 10) : '—');
export const fmtLocalDate = (ts) => (ts ? new Date(ts).toLocaleDateString('en-CA') : '—');
export const todayLocal = () => new Date().toLocaleDateString('en-CA');
export function fmtDateTime(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return `${d.toLocaleDateString('en-CA')} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}
/** Whole days from today until a YYYY-MM-DD date (negative = past). */
export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = String(dateStr).slice(0, 10).split('-').map(Number);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, d) - today) / 86400000);
}
export const fmtScore = (s) => (s == null ? '—' : String(Math.round(Number(s) * 10) / 10));
