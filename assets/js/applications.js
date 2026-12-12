import { initTopbar } from './nav.js';
import { h } from './dom.js';
import { COUNTRIES } from './fields.js';
import { fetchPage, countWhere, updateOpportunity } from './opportunities.js';
import { createBanner } from './banner.js';
import { initRecordDialogs } from './record-dialogs.js';
import { statusBadge, countryCell } from './components.js';
import { TODO_STATUSES, SUBMITTED_STATUSES, TYPE_LABEL, fmtDate, fmtDateTime, daysUntil, todayLocal } from './format.js';

await initTopbar('applications');
const banner = createBanner(document.getElementById('banner'));
const COLS = 'id,seq_id,country,city,organization_name,opportunity_type,opportunity_title,field_of_study,industry,' +
  'application_status,deadline,priority,submitted_at,opportunity_url,application_portal_url';
const state = { tab: 'todo', filters: {}, page: 0, pageSize: 50, counts: { todo: 0, submitted: 0 } };
const isHttp = (v) => /^https?:\/\//i.test(String(v || ''));
const tabFilters = () => ({ ...state.filters, statuses: state.tab === 'todo' ? TODO_STATUSES : SUBMITTED_STATUSES });

const dialogs = initRecordDialogs({ onChange: (msg, kind = 'success') => { banner.show(kind, msg); load(); } });

function deadlineCell(r) {
  const d = daysUntil(r.deadline);
  if (d == null) return '—';
  const note = d < 0 ? `overdue ${-d} d` : d === 0 ? 'today' : `in ${d} d`;
  return h('span', {}, `${fmtDate(r.deadline)} `, h('span', { class: `due ${d < 0 ? 'late' : d <= 7 ? 'soon' : ''}` }, note));
}
async function markSubmitted(r) {
  if (!confirm(`Mark #${r.seq_id} (${r.organization_name}) as submitted?`)) return;
  try {
    await updateOpportunity(r.id, { application_status: 'Submitted', application_date: todayLocal() });
    banner.show('success', `#${r.seq_id} moved to Submitted.`);
    load();
  } catch (err) { banner.show('error', `Couldn’t update: ${err.message || err}`); }
}

const TODO_COLS = [
  ['Country', r => countryCell(r.country)], ['City', r => r.city || '—'],
  ['Organization', r => h('button', { type: 'button', class: 'linklike', onclick: () => dialogs.open(r.id) }, r.organization_name)],
  ['Title', r => r.opportunity_title, true], ['Status', r => statusBadge(r.application_status)],
  ['Deadline', deadlineCell], ['Priority', r => r.priority || '—'],
  ['Apply', (r) => { const link = [r.application_portal_url, r.opportunity_url].find(isHttp);
    return link ? h('a', { class: 'btn', href: link, target: '_blank', rel: 'noopener noreferrer' }, 'Open link') : '—'; }],
  ['', r => h('button', { type: 'button', class: 'primary', onclick: () => markSubmitted(r) }, 'Mark submitted')],
];
const DONE_COLS = [
  ['Country', r => countryCell(r.country)], ['City', r => r.city || '—'],
  ['Field / role', r => r.field_of_study || r.industry || r.opportunity_title, true],
  ['Organization', r => h('button', { type: 'button', class: 'linklike', onclick: () => dialogs.open(r.id) }, r.organization_name)],
  ['Type', r => TYPE_LABEL[r.opportunity_type]], ['Status', r => statusBadge(r.application_status)],
  ['Submitted', r => fmtDateTime(r.submitted_at)],
];

function renderTabs() {
  const tab = (id, label) => h('button', { type: 'button', role: 'tab', class: 'tab', 'aria-selected': String(state.tab === id),
    onclick: () => { state.tab = id; state.page = 0; load(); } }, `${label} (${state.counts[id]})`);
  document.getElementById('tabs').replaceChildren(tab('todo', 'To do'), tab('submitted', 'Submitted'));
}
function renderTable(rows) {
  const cols = state.tab === 'todo' ? TODO_COLS : DONE_COLS;
  document.getElementById('apps-table').replaceChildren(
    h('thead', {}, h('tr', {}, cols.map(([label]) => h('th', { scope: 'col' }, label)))),
    h('tbody', {}, rows.length ? rows.map(r => h('tr', {}, cols.map(([, render, wrap]) => h('td', { class: wrap ? 'wrap' : null }, render(r)))))
      : [h('tr', {}, h('td', { colspan: cols.length, class: 'empty' }, state.tab === 'todo' ? 'Nothing left to do.' : 'No submitted applications yet.'))]));
}
function renderPager(total) {
  const { page, pageSize } = state;
  const to = Math.min((page + 1) * pageSize, total);
  document.getElementById('pager').replaceChildren(h('span', {}, `${total ? page * pageSize + 1 : 0}–${to} of ${total}`),
    h('div', { class: 'pager-btns' },
      h('button', { type: 'button', disabled: page === 0, onclick: () => { state.page--; load(); } }, '‹ Previous'),
      h('button', { type: 'button', disabled: to >= total, onclick: () => { state.page++; load(); } }, 'Next ›')));
}

function filterSelect(key, label, options) {
  const sel = h('select', { id: `flt-${key}` }, h('option', { value: '' }, 'All'),
    options.map(([v, l]) => h('option', { value: v }, l)));
  sel.addEventListener('change', () => { if (sel.value) state.filters[key] = sel.value; else delete state.filters[key]; state.page = 0; load(); });
  return h('div', { class: 'field' }, h('label', { for: `flt-${key}` }, label), sel);
}
document.getElementById('filters').append(
  filterSelect('country', 'Country', COUNTRIES.map(c => [c, c])),
  filterSelect('opportunity_type', 'Type', [['academic', 'Academic'], ['employment', 'Employment']]));

let requestId = 0;
async function load() {
  const mine = ++requestId;
  try {
    const sort = state.tab === 'todo' ? { column: 'deadline', ascending: true } : { column: 'submitted_at', ascending: false };
    const [{ rows, total }, todo, submitted] = await Promise.all([
      fetchPage({ filters: tabFilters(), sort, page: state.page, pageSize: state.pageSize, columns: COLS }),
      countWhere({ ...state.filters, statuses: TODO_STATUSES }),
      countWhere({ ...state.filters, statuses: SUBMITTED_STATUSES }),
    ]);
    if (mine !== requestId) return;
    if (!rows.length && state.page > 0) { state.page--; return load(); }
    state.counts = { todo, submitted };
    renderTabs(); renderTable(rows); renderPager(total);
  } catch (err) {
    if (mine === requestId) banner.show('error', `Couldn’t load applications: ${err.message || err}`);
  }
}
load();
