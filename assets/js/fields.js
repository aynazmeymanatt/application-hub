// Single source of truth for the form: every column the user can fill in.
// Flag emoji don't render on Windows (they show as letters), so we use local SVG flag files.
export const COUNTRY_CODES = { Germany: 'de', Austria: 'at', Canada: 'ca', Finland: 'fi', Netherlands: 'nl',
  Ireland: 'ie', 'United Kingdom': 'gb', Sweden: 'se', France: 'fr' };
export const COUNTRIES = Object.keys(COUNTRY_CODES);

// Which countries are targeted for each type. To change the lists later, edit here AND in
// database/update-countries.sql (the database enforces the same rule).
export const COUNTRIES_BY_TYPE = {
  academic: ['Germany', 'Austria', 'Canada', 'Finland', 'Sweden', 'France'],
  employment: ['Netherlands', 'Germany', 'Austria', 'Ireland', 'United Kingdom', 'Finland', 'Canada'],
};
export const flagUrl = (country) => new URL(`../flags/${COUNTRY_CODES[country]}.svg`, import.meta.url).href;
export const STATUSES = ['Saved','Researching','Eligible','Preparing','Ready to Submit','Submitted',
  'Under Review','Interview','Accepted','Rejected','Waitlisted','Withdrawn','Dismissed'];

export const SECTIONS = [
  { id: 'basic', title: 'Basic information' },
  { id: 'academic', title: 'Academic details', only: 'academic' },
  { id: 'employment', title: 'Employment details', only: 'employment' },
  { id: 'application', title: 'Application tracking' },
];

const f = (section, name, label, type = 'text', extra = {}) => ({ section, name, label, type, ...extra });

export const FIELDS = [
  f('basic', 'opportunity_type', 'Opportunity type', 'choice', { required: true, wide: true,
    options: [{ value: 'academic', label: '🎓 Academic' }, { value: 'employment', label: '💼 Employment' }] }),
  f('basic', 'country', 'Country', 'choice', { required: true, wide: true,
    options: COUNTRIES.map(c => ({ value: c, label: c, flag: true })) }),
  f('basic', 'city', 'City'),
  f('basic', 'organization_name', 'Organization name', 'text', { required: true }),
  f('basic', 'opportunity_title', 'Opportunity title (job title for jobs)', 'text', { required: true }),
  f('basic', 'organization_website', 'Organization website', 'url'),
  f('basic', 'opportunity_url', 'Opportunity link (DAAD or job page)', 'url', { required: true }),
  f('basic', 'start_date', 'Start date', 'date'),
  f('basic', 'currency', 'Currency for amounts', 'select', { options: ['EUR', 'CAD', 'USD', 'GBP', 'SEK', 'Other'] }),

  f('academic', 'degree_level', 'Degree level', 'select', { options: ['Bachelor', 'Master', 'PhD', 'Other'] }),
  f('academic', 'field_of_study', 'Field of study'),
  f('academic', 'department', 'Department'),
  f('academic', 'research_area', 'Research area'),
  f('academic', 'supervisor_name', 'Supervisor name'),
  f('academic', 'supervisor_email', 'Supervisor email', 'email'),
  f('academic', 'funding_type', 'Funding type', 'select',
    { options: ['Fully Funded', 'Partially Funded', 'Self-Funded', 'No Funding', 'Unknown'] }),
  f('academic', 'funding_amount', 'Funding amount', 'number'),
  f('academic', 'tuition_fee', 'Tuition fee', 'number'),
  f('academic', 'program_language', 'Program language'),
  f('academic', 'language_requirement', 'Language requirement'),
  f('academic', 'ielts_requirement', 'IELTS requirement'),
  f('academic', 'toefl_requirement', 'TOEFL requirement'),
  f('academic', 'gpa_requirement', 'GPA requirement'),
  f('academic', 'duration', 'Duration'),

  f('employment', 'industry', 'Industry'),
  f('employment', 'employment_type', 'Employment type', 'select',
    { options: ['Full-time', 'Part-time', 'Internship', 'Contract', 'Temporary', 'Other'] }),
  f('employment', 'experience_level', 'Experience level'),
  f('employment', 'work_mode', 'Work mode', 'select', { options: ['Remote', 'Hybrid', 'On-site', 'Unknown'] }),
  f('employment', 'salary_min', 'Salary minimum', 'number'),
  f('employment', 'salary_max', 'Salary maximum', 'number'),
  f('employment', 'hiring_manager', 'Hiring manager'),
  f('employment', 'required_skills', 'Required skills'),
  f('employment', 'required_experience', 'Required experience', 'textarea', { wide: true }),

  f('application', 'application_status', 'Status', 'select', { required: true, options: STATUSES }),
  f('application', 'priority', 'Priority', 'select', { options: ['High', 'Medium', 'Low'] }),
  f('application', 'match_score', 'Match score (0–100)', 'number'),
  f('application', 'application_date', 'Application date', 'date'),
  f('application', 'response_date', 'Response date', 'date'),
  f('application', 'application_open_date', 'Application opens', 'date'),
  f('application', 'deadline', 'Application deadline', 'date'),
  f('application', 'application_method', 'Application method', 'select',
    { options: ['University Portal', 'Company Website', 'Email', 'LinkedIn', 'External Platform', 'Other'] }),
  f('application', 'application_portal_url', 'University page / portal link', 'url'),
  f('application', 'application_id', 'Application ID'),
  f('application', 'contact_person', 'Contact person'),
  f('application', 'contact_email', 'Contact email', 'email'),
  f('application', 'sop_word_limit', 'SOP word limit', 'number'),
  f('application', 'sop_text', 'SOP / motivation text', 'textarea', { wide: true }),
  f('application', 'notes', 'Notes', 'textarea', { wide: true }),
];
