import { initTopbar } from './nav.js';
import { h, fill } from './dom.js';
import { COUNTRIES, STATUSES } from './fields.js';
import { fetchPage, fetchForAnalysis } from './opportunities.js';
import { createBanner } from './banner.js';
import { initResultsChart } from './results-chart.js';
import { initRecordDialogs } from './record-dialogs.js';
import { initResultDialog } from './result-dialog.js';
import { RESULT_STATUSES, PENDING_STATUSES, appliedDate, responseTiming } from './results-model.js';
import { statusBadge, countryCell } from './components.js';
import { fmtDate, TYPE_LABEL } from './format.js';

await initTopbar('results');
const banner = createBanner(document.getElementById('banner'));
const state = { filters: {}, sort: { column: 'application_date', ascending: false }, page: 0, pageSize: 25,
  total: 0, rows: [], loading: true };
const resultFilters = (filters = state.filters) => {
  const { dataset, ...rest } = filters;
  return dataset === 'sent' ? { ...rest, statuses: RESULT_STATUSES } : rest;
};
const chart = initResultsChart(document.getElementById('chart-card'));
let analysisCache = null;
function reload() { analysisCache = null; load(); }
const RESULT_COLUMNS = 'id,seq_id,country,city,organization_name,opportunity_type,opportunity_title,' +
  'degree_level,field_of_study,application_status,application_date,response_date,submitted_at,notes';

const FILTER_LABELS = { q: 'Search', country: 'Country', opportunity_type: 'Type', degree_level: 'Degree',
  field_of_study: 'Field', application_status: 'Status', funding_type: 'Funding', priority: 'Priority',
  deadline_from: 'Deadline from', deadline_to: 'Deadline to', dataset: 'Data set',
  application_from: 'Applied from', application_to: 'Applied to' };
const SELECTS = [
  ['dataset', [['sent', 'Sent applications only']]],
  ['country', COUNTRIES],
  ['opportunity_type', [['academic', 'Academic'], ['employment', 'Employment']]],
  ['degree_level', ['Bachelor', 'Master', 'PhD', 'Other']],
  ['application_status', STATUSES],
  ['funding_type', ['Fully Funded', 'Partially Funded', 'Self-Funded', 'No Funding', 'Unknown']],
  ['priority', ['High', 'Medium', 'Low']],
];
const COLUMNS = [
  { key: 'seq_id', label: 'ID', sort: true },
  { key: 'country', label: 'Country', sort: true, cell: r => countryCell(r.country) },
  { key: 'organization_name', label: 'Application', sort: true, cell: r => h('div', {},
    h('button', { type: 'button', class: 'linklike result-heading', onclick: () => dialogs.open(r.id) }, r.organization_name),
    h('span', { class: 'result-subtitle', dir: 'auto' }, r.opportunity_title),
    r.city ? h('span', { class: 'result-subtitle' }, r.city) : null), wrap: true },
  { key: 'opportunity_type', label: 'Type', cell: r => TYPE_LABEL[r.opportunity_type] },
  { key: 'application_status', label: 'Status', sort: true, cell: r => statusBadge(r.application_status) },
  { key: 'application_date', label: 'Applied', sort: true, cell: r => fmtDate(appliedDate(r)) },
  { key: 'response_date', label: 'First response', sort: true, cell: r => h('span', {}, fmtDate(r.response_date),
    h('span', { class: 'result-timing' }, responseTiming(r).label)) },
  { key: 'notes', label: 'Notes', wrap: true, cell: r => r.notes
    ? h('details', { class: 'result-note' }, h('summary', {}, 'View notes'), h('div', { dir: 'auto' }, r.notes)) : '—' },
  { key: 'actions', label: 'Update', cell: r => h('button', { type: 'button', class: 'primary',
    'aria-label': `${RESULT_STATUSES.includes(r.application_status) ? 'Update result' : 'View details'} for #${r.seq_id}`,
    onclick: () => RESULT_STATUSES.includes(r.application_status) ? resultDialog.open(r.id) : dialogs.open(r.id) },
    RESULT_STATUSES.includes(r.application_status) ? 'Update result' : 'View details') },
];

const dialogs = initRecordDialogs({
  onChange: (msg, kind = 'success') => { banner.show(kind, msg); if (kind === 'success') reload(); },
});
const resultDialog = initResultDialog({
  onChange: (msg, kind = 'success') => { banner.show(kind, msg); if (kind === 'success') reload(); },
});

function renderSummary(counts) {
  const tiles = [[state.total, 'Matching records', 'For current slicers, across all pages', ''],
    [counts.pending, 'Awaiting decision', 'Submitted, in review, interview or waitlisted', ''],
    [counts.accepted, 'Accepted', 'Positive decisions', 'result-accepted'],
    [counts.rejected, 'Rejected', 'Negative decisions', 'result-rejected'],
    [counts.withdrawn, 'Withdrawn', 'Applications you withdrew', '']];
  fill(document.getElementById('results-summary'), tiles.map(([value, label, help, cls]) =>
    h('div', { class: `tile ${cls}` }, h('b', {}, String(value)), h('span', {}, label), h('small', {}, help))));
}

// ---------- filters ----------
function setFilter(key, value) {
  if (value) state.filters[key] = value; else delete state.filters[key];
  state.page = 0;
  renderChips();
  load();
}
function selectFilter(key, options) {
  const sel = h('select', { id: `flt-${key}` }, h('option', { value: '' }, 'All'),
    options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v }, l); }));
  sel.addEventListener('change', () => setFilter(key, sel.value));
  return h('div', { class: 'field' }, h('label', { for: `flt-${key}` }, FILTER_LABELS[key]), sel);
}
function inputFilter(key, type, { wide = false, placeholder = '', debounce = false } = {}) {
  const inp = h('input', { id: `flt-${key}`, type, placeholder });
  let t;
  inp.addEventListener(debounce ? 'input' : 'change', () => {
    clearTimeout(t);
    t = setTimeout(() => setFilter(key, inp.value.trim()), debounce ? 300 : 0);
  });
  return h('div', { class: wide ? 'field wide' : 'field' }, h('label', { for: `flt-${key}` }, FILTER_LABELS[key]), inp);
}
document.getElementById('filters').append(
  inputFilter('q', 'search', { wide: true, debounce: true, placeholder: 'Organization, title, city, field…' }),
  ...SELECTS.map(([k, o]) => selectFilter(k, o)),
  inputFilter('field_of_study', 'search', { debounce: true, placeholder: 'e.g. Computer Science' }),
  inputFilter('application_from', 'date'),
  inputFilter('application_to', 'date'),
  inputFilter('deadline_from', 'date'),
  inputFilter('deadline_to', 'date'),
);
function clearInput(key) { document.getElementById(`flt-${key}`).value = ''; }
function displayValue(k, v) { return k === 'opportunity_type' ? TYPE_LABEL[v] : k === 'dataset' ? 'Sent applications only' : v; }
function renderChips() {
  const keys = Object.keys(state.filters);
  fill(document.getElementById('chips'), ...(keys.length ? [
    ...keys.map(k => h('button', { type: 'button', class: 'chip', 'aria-label': `Remove filter ${FILTER_LABELS[k]}`,
      onclick: () => { clearInput(k); setFilter(k, ''); } }, `${FILTER_LABELS[k]}: ${displayValue(k, state.filters[k])}  ×`)),
    h('button', { type: 'button', class: 'chip clear', onclick: () => { keys.forEach(clearInput); state.filters = {}; state.page = 0; renderChips(); load(); } }, 'Clear all filters'),
  ] : [h('span', { class: 'hint' }, 'No filters applied')]));
}

// ---------- table ----------
function renderTable() {
  const table = document.getElementById('results-table');
  const head = h('tr', {}, COLUMNS.map(c => {
    const active = state.sort.column === c.key;
    const label = c.sort ? h('button', { type: 'button', class: 'sort-btn', onclick: () => {
      state.sort = { column: c.key, ascending: active ? !state.sort.ascending : true };
      state.page = 0; load();
    } }, c.label, active ? (state.sort.ascending ? ' ▲' : ' ▼') : '') : c.label;
    return h('th', { scope: 'col', 'aria-sort': active ? (state.sort.ascending ? 'ascending' : 'descending') : null }, label);
  }));
  const body = state.rows.length ? state.rows.map((r) => {
    return h('tr', { class: 'row' }, COLUMNS.map(c => {
      const content = c.cell ? c.cell(r) : (r[c.key] ?? '—');
      return h('td', { class: c.wrap ? 'wrap' : null },
        content);
    }));
  }) : [h('tr', {}, h('td', { colspan: COLUMNS.length, class: 'empty' },
    Object.keys(state.filters).length ? 'No records match these slicers.' : 'No opportunities yet. Add or import opportunities to build your dashboard.'))];
  fill(table, h('thead', {}, head), h('tbody', {}, body));
}

function renderPager() {
  const { page, pageSize, total } = state;
  const from = total ? page * pageSize + 1 : 0;
  const to = Math.min((page + 1) * pageSize, total);
  const size = h('select', { 'aria-label': 'Rows per page' }, [25, 50, 100].map(n => h('option', { value: n, selected: n === pageSize }, `${n} per page`)));
  size.addEventListener('change', () => { state.pageSize = Number(size.value); state.page = 0; load(); });
  fill(document.getElementById('pager'), 
    h('span', {}, `${from}–${to} of ${total}`),
    h('div', { class: 'pager-btns' }, size,
      h('button', { type: 'button', disabled: state.loading || page === 0, onclick: () => { state.page--; load(); } }, '‹ Previous'),
      h('button', { type: 'button', disabled: state.loading || to >= total, onclick: () => { state.page++; load(); } }, 'Next ›')));
}

// ---------- loading ----------
let requestId = 0;
async function load() {
  const mine = ++requestId;
  state.loading = true;
  chart.setLoading();
  const loading = document.getElementById('results-loading');
  loading.hidden = false;
  loading.textContent = 'Loading applications…';
  document.getElementById('results-summary').setAttribute('aria-busy', 'true');
  document.getElementById('results-table').setAttribute('aria-busy', 'true');
  renderPager();
  try {
    const filters = resultFilters();
    const key = JSON.stringify(filters);
    const [{ rows, total }, analysis] = await Promise.all([
      fetchPage({ filters, sort: state.sort, page: state.page, pageSize: state.pageSize, columns: RESULT_COLUMNS }),
      analysisCache?.key === key ? analysisCache.rows : fetchForAnalysis(filters),
    ]);
    if (mine !== requestId) return;
    analysisCache = {key, rows: analysis};
    if (!rows.length && state.page > 0) { state.page = Math.max(0, Math.ceil(total / state.pageSize) - 1); return load(); }
    Object.assign(state, { rows, total });
    const counts = {pending: 0, accepted: 0, rejected: 0, withdrawn: 0};
    for (const row of analysis) {
      if (PENDING_STATUSES.includes(row.application_status)) counts.pending++;
      if (row.application_status === 'Accepted') counts.accepted++;
      if (row.application_status === 'Rejected') counts.rejected++;
      if (row.application_status === 'Withdrawn') counts.withdrawn++;
    }
    renderSummary(counts);
    chart.update(analysis);
    renderTable();
    loading.hidden = true;
  } catch (err) {
    if (mine === requestId) {
      banner.show('error', `Couldn’t load results: ${err.message || err}`);
      loading.textContent = 'Results could not be loaded.';
      loading.append(' ', h('button', { type: 'button', onclick: load }, 'Try again'));
      fill(document.getElementById('results-summary'));
      fill(document.getElementById('results-table'));
      chart.showError();
      state.rows = []; state.total = 0;
    }
  } finally {
    if (mine === requestId) {
      state.loading = false;
      document.getElementById('results-table').removeAttribute('aria-busy');
      document.getElementById('results-summary').removeAttribute('aria-busy');
      renderPager();
    }
  }
}
renderChips();
document.getElementById('refresh-results').addEventListener('click', reload);
load();
