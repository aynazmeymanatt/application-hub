import { initTopbar } from './nav.js';
import { h, fill } from './dom.js';
import { COUNTRIES } from './fields.js';
import { fetchPage, countWhere, updateOpportunity, fetchHistory } from './opportunities.js';
import { createBanner } from './banner.js';
import { initRecordDialogs } from './record-dialogs.js';
import { statusBadge, countryCell } from './components.js';
import { TODO_STATUSES, SUBMITTED_STATUSES, TYPE_LABEL, fmtDate, fmtDateTime, fmtScore, daysUntil, todayLocal } from './format.js';

await initTopbar('applications');
const banner = createBanner(document.getElementById('banner'));
const COLS = 'id,seq_id,country,city,organization_name,opportunity_type,opportunity_title,field_of_study,industry,' +
  'application_status,deadline,priority,match_score,submitted_at,dismissed_at,opportunity_url,application_portal_url';
const SORTS = {
  match: { column: 'match_score', ascending: false, thenBy: [{ column: 'deadline', ascending: true }] },
  deadline: { column: 'deadline', ascending: true, thenBy: [{ column: 'match_score', ascending: false }] },
};
const state = { tab: 'todo', sortMode: 'match', filters: {}, page: 0, pageSize: 50, counts: { todo: 0, submitted: 0, dismissed: 0 } };
const STATUS_SETS = { todo: TODO_STATUSES, submitted: SUBMITTED_STATUSES, dismissed: ['Dismissed'] };
const isHttp = (v) => /^https?:\/\//i.test(String(v || ''));
const tabFilters = () => ({ ...state.filters, statuses: STATUS_SETS[state.tab] });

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

async function dismiss(r) {
  try {
    await updateOpportunity(r.id, { application_status: 'Dismissed' });
    banner.show('success', `#${r.seq_id} (${r.organization_name}) removed from To do. It stays in the database as Dismissed.`, [], {
      label: 'Undo',
      onClick: async () => {
        try { await updateOpportunity(r.id, { application_status: r.application_status }); banner.hide(); load(); }
        catch (err) { banner.show('error', `Couldn’t undo: ${err.message || err}`); }
      } });
    load();
  } catch (err) { banner.show('error', `Couldn’t dismiss: ${err.message || err}`); }
}
async function restore(r) {
  try {
    const last = [...await fetchHistory(r.id)].reverse().find(x => x.new_status === 'Dismissed');
    const back = last?.old_status && last.old_status !== 'Dismissed' ? last.old_status : 'Saved';
    await updateOpportunity(r.id, { application_status: back });
    banner.show('success', `#${r.seq_id} restored to ${back}.`);
    load();
  } catch (err) { banner.show('error', `Couldn’t restore: ${err.message || err}`); }
}

const TODO_COLS = [
  ['Country', r => countryCell(r.country)], ['City', r => r.city || '—'],
  ['Organization', r => h('button', { type: 'button', class: 'linklike', onclick: () => dialogs.open(r.id) }, r.organization_name)],
  ['Title', r => r.opportunity_title, true], ['Match', r => fmtScore(r.match_score)], ['Status', r => statusBadge(r.application_status)],
  ['Deadline', deadlineCell], ['Priority', r => r.priority || '—'],
  ['Apply', (r) => { const link = [r.application_portal_url, r.opportunity_url].find(isHttp);
    return link ? h('a', { class: 'btn', href: link, target: '_blank', rel: 'noopener noreferrer' }, 'Open link') : '—'; }],
  ['', r => h('span', { class: 'row-actions' }, h('button', { type: 'button', class: 'primary', onclick: () => markSubmitted(r) }, 'Mark submitted'),
    h('button', { type: 'button', onclick: () => dismiss(r) }, 'Dismiss'))],
];
const DISMISSED_COLS = [
  ['Country', r => countryCell(r.country)], ['City', r => r.city || '—'],
  ['Organization', r => h('button', { type: 'button', class: 'linklike', onclick: () => dialogs.open(r.id) }, r.organization_name)],
  ['Title', r => r.opportunity_title, true], ['Match', r => fmtScore(r.match_score)],
  ['Dismissed', r => fmtDateTime(r.dismissed_at)],
  ['', r => h('button', { type: 'button', onclick: () => restore(r) }, 'Restore')],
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
  fill(document.getElementById('tabs'), tab('todo', 'To do'), tab('submitted', 'Submitted'), tab('dismissed', 'Dismissed'));
}
function renderTable(rows) {
  const cols = { todo: TODO_COLS, submitted: DONE_COLS, dismissed: DISMISSED_COLS }[state.tab];
  fill(document.getElementById('apps-table'), 
    h('thead', {}, h('tr', {}, cols.map(([label]) => h('th', { scope: 'col' }, label)))),
    h('tbody', {}, rows.length ? rows.map(r => h('tr', {}, cols.map(([, render, wrap]) => h('td', { class: wrap ? 'wrap' : null }, render(r)))))
      : [h('tr', {}, h('td', { colspan: cols.length, class: 'empty' }, { todo: 'Nothing left to do.', submitted: 'No submitted applications yet.', dismissed: 'Nothing dismissed.' }[state.tab]))]));
}
function renderPager(total) {
  const { page, pageSize } = state;
  const to = Math.min((page + 1) * pageSize, total);
  fill(document.getElementById('pager'), h('span', {}, `${total ? page * pageSize + 1 : 0}–${to} of ${total}`),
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
  filterSelect('opportunity_type', 'Type', [['academic', 'Academic'], ['employment', 'Employment']]),
  (() => {
    const sel = h('select', { id: 'sort-todo' }, h('option', { value: 'match' }, 'Best match first'), h('option', { value: 'deadline' }, 'Nearest deadline first'));
    sel.addEventListener('change', () => { state.sortMode = sel.value; state.page = 0; load(); });
    return h('div', { class: 'field' }, h('label', { for: 'sort-todo' }, 'Sort To do by'), sel);
  })());

let requestId = 0;
async function load() {
  const mine = ++requestId;
  try {
    const sort = { todo: SORTS[state.sortMode], submitted: { column: 'submitted_at', ascending: false }, dismissed: { column: 'dismissed_at', ascending: false } }[state.tab];
    const [{ rows, total }, todo, submitted, dismissed] = await Promise.all([
      fetchPage({ filters: tabFilters(), sort, page: state.page, pageSize: state.pageSize, columns: COLS }),
      countWhere({ ...state.filters, statuses: TODO_STATUSES }),
      countWhere({ ...state.filters, statuses: SUBMITTED_STATUSES }),
      countWhere({ ...state.filters, statuses: ['Dismissed'] }),
    ]);
    if (mine !== requestId) return;
    if (!rows.length && state.page > 0) { state.page--; return load(); }
    state.counts = { todo, submitted, dismissed };
    renderTabs(); renderTable(rows); renderPager(total);
  } catch (err) {
    if (mine === requestId) banner.show('error', `Couldn’t load applications: ${err.message || err}`);
  }
}
load();
