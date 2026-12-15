import { SUBMITTED_STATUSES, todayLocal } from './format.js';

export const RESULT_STATUSES = [...SUBMITTED_STATUSES];
export const PENDING_STATUSES = ['Submitted', 'Under Review', 'Interview', 'Waitlisted'];
export const RESPONSE_STATUSES = ['Under Review', 'Interview', 'Accepted', 'Rejected', 'Waitlisted'];

export function isDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Subtract calendar dates in UTC so daylight-saving changes cannot add a day.
export function daysBetween(from, to) {
  if (!isDate(from) || !isDate(to)) return null;
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}

export function appliedDate(row) {
  if (isDate(row.application_date)) return row.application_date;
  if (!row.submitted_at) return null;
  const date = new Date(row.submitted_at);
  if (Number.isNaN(date.getTime())) return null;
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function responseTiming(row, today = todayLocal()) {
  const applied = appliedDate(row);
  if (row.response_date) {
    const days = daysBetween(applied, row.response_date);
    return { label: days == null || days < 0 ? '—' : `${days} d to first response`, waiting: false };
  }
  if (RESPONSE_STATUSES.includes(row.application_status)) return { label: 'Response date missing', waiting: false };
  if (row.application_status === 'Withdrawn') return { label: 'Withdrawn', waiting: false };
  const days = daysBetween(applied, today);
  return { label: days == null || days < 0 ? '—' : `${days} d waiting`, waiting: true };
}

export function validateResult(values, today = todayLocal()) {
  const errors = {};
  if (!RESULT_STATUSES.includes(values.application_status)) errors.application_status = 'Choose a valid application status.';
  if (!isDate(values.application_date)) errors.application_date = 'Enter the date you sent the application.';
  else if (values.application_date > today) errors.application_date = 'Application date cannot be in the future.';
  if (RESPONSE_STATUSES.includes(values.application_status) && !values.response_date) {
    errors.response_date = 'Enter the first response date.';
  }
  if (values.response_date) {
    if (!isDate(values.response_date)) errors.response_date = 'Enter a valid response date.';
    else if (values.response_date > today) errors.response_date = 'Response date cannot be in the future.';
    else if (isDate(values.application_date) && values.response_date < values.application_date) {
      errors.response_date = 'Response date cannot be before the application date.';
    }
    if (values.application_status === 'Submitted') errors.response_date = 'Clear the response date if no response has been received.';
  }
  return errors;
}
