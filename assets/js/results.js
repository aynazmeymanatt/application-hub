import { initTopbar } from './nav.js';
import { h, fill } from './dom.js';
import { COUNTRIES, STATUSES } from './fields.js';
import { fetchPage, fetchForExport } from './opportunities.js';
import { createBanner } from './banner.js';
import { toCsv, downloadText } from './csv.js';
import { initRecordDialogs } from './record-dialogs.js';
import { statusBadge, countryCell } from './components.js';
import { fmtDate, fmtLocalDate, fmtScore, todayLocal, TYPE_LABEL } from './format.js';

await initTopbar('results');
const banner = createBanner(document.getElementById('banner'));
const state = { filters: {}, sort: { column: 'created_at', ascending: false }, page: 0, pageSize: 25,
  total: 0, rows: [], selected: new Set(), exporting: false };

const FILTER_LABELS = { q: 'Search', country: 'Country', opportunity_type: 'Type', degree_level: 'Degree',
  field_of_study: 'Field', application_status: 'Status', funding_type: 'Funding', priority: 'Priority',
  deadline_from: 'Deadline from', deadline_to: 'Deadline to' };
const SELECTS = [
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
  { key: 'city', label: 'City' },
  { key: 'organization_name', label: 'Organization', sort: true, open: true },
  { key: 'opportunity_type', label: 'Type', cell: r => TYPE_LABEL[r.opportunity_type] },
  { key: 'opportunity_title', label: 'Title', wrap: true },
  { key: 'degree_level', label: 'Degree' },
  { key: 'field_of_study', label: 'Field' },
  { key: 'application_status', label: 'Status', sort: true, cell: r => statusBadge(r.application_status) },
  { key: 'application_date', label: 'Applied', cell: r => fmtDate(r.application_date) },
  { key: 'deadline', label: 'Deadline', sort: true, cell: r => fmtDate(r.deadline) },
  { key: 'priority', label: 'Priority' },
  { key: 'match_score', label: 'Score', sort: true, cell: r => fmtScore(r.match_score) },
  { key: 'created_at', label: 'Created', sort: true, cell: r => fmtLocalDate(r.created_at) },
];

const dialogs = initRecordDialogs({
  onChange: (msg, kind = 'success') => { banner.show(kind, msg); load(); },
});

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
  inputFilter('deadline_from', 'date'),
  inputFilter('deadline_to', 'date'),
);
function clearInput(key) { document.getElementById(`flt-${key}`).value = ''; }
function displayValue(k, v) { return k === 'opportunity_type' ? TYPE_LABEL[v] : v; }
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
  const allOnPage = state.rows.length > 0 && state.rows.every(r => state.selected.has(r.id));
  const selectAll = h('input', { type: 'checkbox', 'aria-label': 'Select all rows on this page', checked: allOnPage });
  selectAll.addEventListener('change', () => {
    state.rows.forEach(r => (selectAll.checked ? state.selected.add(r.id) : state.selected.delete(r.id)));
    renderTable(); renderExportBar();
  });
  const head = h('tr', {}, h('th', {}, selectAll), COLUMNS.map(c => {
    const active = state.sort.column === c.key;
    const label = c.sort ? h('button', { type: 'button', class: 'sort-btn', onclick: () => {
      state.sort = { column: c.key, ascending: active ? !state.sort.ascending : true };
      state.page = 0; load();
    } }, c.label, active ? (state.sort.ascending ? ' ▲' : ' ▼') : '') : c.label;
    return h('th', { scope: 'col', 'aria-sort': active ? (state.sort.ascending ? 'ascending' : 'descending') : null }, label);
  }));
  const body = state.rows.length ? state.rows.map((r) => {
    const box = h('input', { type: 'checkbox', 'aria-label': `Select #${r.seq_id}`, checked: state.selected.has(r.id) });
    box.addEventListener('change', () => { box.checked ? state.selected.add(r.id) : state.selected.delete(r.id); renderExportBar(); });
    return h('tr', { class: 'row' }, h('td', {}, box), COLUMNS.map(c => {
      const content = c.cell ? c.cell(r) : (r[c.key] ?? '—');
      return h('td', { class: c.wrap ? 'wrap' : null },
        c.open ? h('button', { type: 'button', class: 'linklike', onclick: () => dialogs.open(r.id) }, String(content)) : content);
    }));
  }) : [h('tr', {}, h('td', { colspan: COLUMNS.length + 1, class: 'empty' }, 'No records match these filters.'))];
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
      h('button', { type: 'button', disabled: page === 0, onclick: () => { state.page--; load(); } }, '‹ Previous'),
      h('button', { type: 'button', disabled: to >= total, onclick: () => { state.page++; load(); } }, 'Next ›')));
}

// ---------- export ----------
async function doExport(mode) {
  state.exporting = true; renderExportBar();
  try {
    const rows = mode === 'selected' ? await fetchForExport({ ids: [...state.selected] })
      : await fetchForExport({ filters: mode === 'filtered' ? state.filters : {} });
    if (!rows.length) { banner.show('error', 'Nothing to export.'); return; }
    downloadText(`opportunities_${mode}_${todayLocal()}.csv`, toCsv(rows));
    banner.show('success', `Exported ${rows.length} records (${mode}).`);
  } catch (err) {
    banner.show('error', `Export failed: ${err.message || err}`);
  } finally {
    state.exporting = false; renderExportBar();
  }
}
function renderExportBar() {
  const n = state.selected.size;
  const btn = (label, mode, disabled = false) => h('button', { type: 'button', disabled: disabled || state.exporting, onclick: () => doExport(mode) }, label);
  fill(document.getElementById('export-bar'), 
    h('span', { class: 'hint' }, n ? `${n} selected` : 'Select rows to export just those'),
    btn('Export all', 'all'),
    btn(`Export filtered (${state.total})`, 'filtered'),
    btn(`Export selected (${n})`, 'selected', n === 0),
    n ? h('button', { type: 'button', onclick: () => { state.selected.clear(); renderTable(); renderExportBar(); } }, 'Clear selection') : null);
}

// ---------- loading ----------
let requestId = 0;
async function load() {
  const mine = ++requestId;
  document.getElementById('results-table').setAttribute('aria-busy', 'true');
  try {
    const { rows, total } = await fetchPage({ filters: state.filters, sort: state.sort, page: state.page, pageSize: state.pageSize });
    if (mine !== requestId) return;
    if (!rows.length && state.page > 0) { state.page--; return load(); }
    Object.assign(state, { rows, total });
    renderTable(); renderPager(); renderExportBar();
  } catch (err) {
    if (mine === requestId) banner.show('error', `Couldn’t load records: ${err.message || err}`);
  } finally {
    if (mine === requestId) document.getElementById('results-table').removeAttribute('aria-busy');
  }
}
renderChips();
load();
