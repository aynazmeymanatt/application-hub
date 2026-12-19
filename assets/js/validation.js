import { COUNTRIES_BY_TYPE } from './fields.js';

const URL_FIELDS = ['organization_website', 'opportunity_url', 'application_portal_url'];
const EMAIL_FIELDS = ['supervisor_email', 'contact_email'];
const NUMBER_FIELDS = ['funding_amount', 'tuition_fee', 'salary_min', 'salary_max'];

const isUrl = (v) => {
  try { const u = new URL(v); return u.protocol === 'http:' || u.protocol === 'https:'; }
  catch { return false; }
};
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

/** values: output of collectValues(). Returns { fieldName: message }. Empty object = valid. */
export function validate(v) {
  const e = {};
  const need = (k, msg) => { if (v[k] == null) e[k] = msg; };

  need('opportunity_type', 'Choose Academic or Employment.');
  if (v.opportunity_type && !COUNTRIES_BY_TYPE[v.opportunity_type]) {
    e.opportunity_type = 'Type must be academic or employment.';
  } else if (v.opportunity_type) {
    need('country', 'Choose a country.');
    if (v.country && !COUNTRIES_BY_TYPE[v.opportunity_type].includes(v.country)) {
      e.country = 'This country isn’t available for the selected type.';
    }
  }
  need('organization_name', 'Enter the organization name.');
  need('opportunity_title', v.opportunity_type === 'employment' ? 'Enter the job title.' : 'Enter the opportunity title.');
  need('application_status', 'Choose a status.');

  need('opportunity_url', 'Enter the opportunity link (DAAD or job page).');

  for (const k of URL_FIELDS) if (v[k] != null && !isUrl(v[k])) e[k] = 'Enter a full link starting with http:// or https://.';
  for (const k of EMAIL_FIELDS) if (v[k] != null && !isEmail(v[k])) e[k] = 'Enter a valid email address.';
  for (const k of NUMBER_FIELDS) if (v[k] != null && v[k] < 0) e[k] = 'Enter 0 or a larger number.';

  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  if (ISO.test(v.application_open_date || '') && ISO.test(v.deadline || '') && v.deadline < v.application_open_date) {
    e.deadline = 'The deadline can’t be before the opening date.';
  }
  if (v.sop_word_limit != null && (!Number.isInteger(v.sop_word_limit) || v.sop_word_limit < 1)) {
    e.sop_word_limit = 'Enter a whole number of words (1 or more).';
  }
  if (v.match_score != null && (v.match_score < 0 || v.match_score > 100)) e.match_score = 'Enter a score between 0 and 100.';
  if (v.salary_min != null && v.salary_max != null && v.salary_max < v.salary_min) {
    e.salary_max = 'Maximum salary must be at least the minimum.';
  }
  if (v.application_date && v.response_date && v.response_date < v.application_date) {
    e.response_date = 'Response date can’t be before the application date.';
  }
  return e;
}
