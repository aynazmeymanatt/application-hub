import { FIELDS, COUNTRIES, COUNTRIES_BY_TYPE } from './fields.js';
import { validate } from './validation.js';

// Must match assets/import_template.csv (the file Mohsen's collector writes).
export const IMPORT_COLUMNS = ['opportunity_type', 'country', 'city', 'organization_name', 'opportunity_title',
  'organization_website', 'opportunity_url', 'application_portal_url', 'application_method', 'deadline', 'start_date',
  'currency', 'source', 'match_score', 'degree_level', 'field_of_study', 'department', 'research_area', 'supervisor_name',
  'supervisor_email', 'funding_type', 'funding_amount', 'tuition_fee', 'program_language', 'language_requirement',
  'ielts_requirement', 'toefl_requirement', 'gpa_requirement', 'duration', 'industry', 'employment_type',
  'experience_level', 'work_mode', 'salary_min', 'salary_max', 'hiring_manager', 'required_skills',
  'required_experience', 'contact_person', 'contact_email', 'notes', 'application_open_date'];
export const REQUIRED_COLUMNS = ['opportunity_type', 'country', 'organization_name', 'opportunity_title', 'opportunity_url'];

const byName = Object.fromEntries(FIELDS.map(f => [f.name, f]));
const canon = (options) => new Map(options.map(o => { const v = typeof o === 'string' ? o : o.value; return [v.toLowerCase(), v]; }));
const ENUMS = Object.fromEntries(FIELDS.filter(f => f.type === 'select').map(f => [f.name, canon(f.options)]));
const COUNTRY_MAP = canon(COUNTRIES);
const isRealDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

export function checkHeaders(headers) {
  const set = new Set(headers);
  return {
    missing: REQUIRED_COLUMNS.filter(c => !set.has(c)),
    unknown: headers.filter(h => h && !IMPORT_COLUMNS.includes(h)),
  };
}

/** Cleans one CSV row. Returns { values, errors, warnings }. errors = row can't be imported. */
export function normalizeRow(raw) {
  const values = {}, errors = [], warnings = [];
  for (const col of IMPORT_COLUMNS) {
    const v = raw[col] == null ? '' : String(raw[col]).trim();
    values[col] = v === '' ? null : v;
  }
  if (values.opportunity_type) values.opportunity_type = values.opportunity_type.toLowerCase();
  if (values.country) values.country = COUNTRY_MAP.get(values.country.toLowerCase()) ?? values.country;

  for (const [col, map] of Object.entries(ENUMS)) {
    if (!(col in values) || values[col] == null) continue;
    const c = map.get(values[col].toLowerCase());
    if (c) values[col] = c;
    else errors.push(`${col}: “${values[col]}” isn’t allowed. Use one of: ${[...map.values()].join(', ')}.`);
  }

  // Columns that belong to the other type are ignored (the database would refuse them).
  const type = values.opportunity_type;
  if (type === 'academic' || type === 'employment') {
    const other = type === 'academic' ? 'employment' : 'academic';
    let dropped = 0;
    for (const col of IMPORT_COLUMNS) if (byName[col]?.section === other && values[col] != null) { values[col] = null; dropped++; }
    if (dropped) warnings.push(`${dropped} ${other}-only value${dropped > 1 ? 's' : ''} ignored`);
  }

  for (const col of IMPORT_COLUMNS) {
    const f = byName[col];
    if (!f || values[col] == null) continue;
    if (f.type === 'number') {
      const n = Number(values[col]);
      if (Number.isFinite(n)) values[col] = n;
      else errors.push(`${col}: “${values[col]}” isn’t a number (no commas or symbols).`);
    } else if (f.type === 'date' && !isRealDate(values[col])) {
      errors.push(`${col}: “${values[col]}” isn’t a valid date. Use YYYY-MM-DD.`);
    }
  }

  let countryReported = false;
  if (values.country) {
    if (!COUNTRIES.includes(values.country)) {
      errors.push(`country: “${values.country}” isn’t a recognised country. Use exactly one of: ${COUNTRIES.join(', ')}.`);
      countryReported = true;
    } else if (COUNTRIES_BY_TYPE[type] && !COUNTRIES_BY_TYPE[type].includes(values.country)) {
      errors.push(`country: ${values.country} isn’t a target country for ${type} opportunities. Allowed for ${type}: ${COUNTRIES_BY_TYPE[type].join(', ')}.`);
      countryReported = true;
    }
  }

  values.job_title = type === 'employment' ? values.opportunity_title : null;
  values.application_status = 'Saved';
  for (const [col, msg] of Object.entries(validate(values))) {
    if (col === 'country' && countryReported) continue;
    errors.push(`${col}: ${msg}`);
  }
  return { values, errors, warnings };
}
