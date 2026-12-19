import { h, fill } from './dom.js';
import { FIELDS, SECTIONS } from './fields.js';
import { buildForm, collectValues, showErrors, setValues, enableLiveClear, getControl } from './forms.js';
import { validate } from './validation.js';
import { fetchOne, fetchHistory, updateOpportunity, deleteOpportunity } from './opportunities.js';
import { createBanner } from './banner.js';
import { countryCell, statusBadge } from './components.js';
import { fmtDate, fmtDateTime, TYPE_LABEL } from './format.js';

const isHttp = (v) => /^https?:\/\//i.test(String(v));
export const plainLabel = (f) => f.label.replace(/ \(.*\)$/, '');

export function valueNode(f, v) {
  if (f.name === 'country') return countryCell(v);
  if (f.name === 'opportunity_type') return TYPE_LABEL[v] || v;
  if (f.name === 'application_status') return statusBadge(v);
  if (f.type === 'url') return isHttp(v) ? h('a', { href: v, target: '_blank', rel: 'noopener noreferrer' }, v) : String(v);
  if (f.type === 'email') return h('a', { href: `mailto:${v}` }, v);
  if (f.type === 'date') return fmtDate(v);
  return String(v);
}

function renderDetail(row, history) {
  const sections = SECTIONS.map((s) => {
    const items = FIELDS.filter(f => f.section === s.id && row[f.name] != null && row[f.name] !== '');
    if (!items.length) return null;
    return h('section', { class: 'detail-section' }, h('h3', {}, s.title),
      h('dl', { class: 'detail-grid' }, items.flatMap(f => [h('dt', {}, plainLabel(f)), h('dd', {}, valueNode(f, row[f.name]))])));
  });
  const meta = [['ID', `#${row.seq_id}`], ['Created', fmtDateTime(row.created_at)], ['Last updated', fmtDateTime(row.updated_at)],
    ['Submitted at', fmtDateTime(row.submitted_at)], ['Source', row.source || '—']];
  return [
    ...sections,
    h('section', { class: 'detail-section' }, h('h3', {}, 'Record'),
      h('dl', { class: 'detail-grid' }, meta.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]))),
    history.length ? h('section', { class: 'detail-section' }, h('h3', {}, 'Status history'),
      h('ul', { class: 'history' }, history.map(x => h('li', {}, `${fmtDateTime(x.changed_at)}: ${x.old_status ? `${x.old_status} → ` : ''}${x.new_status}`, x.changed_by_email ? h('span', { class: 'who' }, `  by ${x.changed_by_email}`) : null)))) : null,
  ];
}

/**
 * Builds the Details / Edit dialogs once per page. open(id) shows a record.
 * onChange(message) is called after a successful edit or delete so the page can reload.
 */
export function initRecordDialogs({ onChange }) {
  const detailBody = h('div', { class: 'dialog-body' });
  const detail = h('dialog', { class: 'dialog', 'aria-label': 'Opportunity details' }, detailBody);

  const editBanner = h('div', { class: 'banner', role: 'alert', hidden: true });
  const editTitle = h('h2', {}, 'Edit opportunity');
  const editForm = h('form', { novalidate: true },
    h('p', { id: 'type-hint', class: 'hint', hidden: true }, 'Choose an opportunity type first.'),
    h('div', { class: 'actions' }, h('button', { class: 'primary', type: 'submit' }, 'Save changes'),
      h('button', { type: 'button', onclick: () => edit.close() }, 'Cancel')));
  const edit = h('dialog', { class: 'dialog', 'aria-label': 'Edit opportunity' },
    h('div', { class: 'dialog-body' }, editTitle, editBanner, editForm));
  document.body.append(detail, edit);
  for (const d of [detail, edit]) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });

  buildForm(editForm);
  enableLiveClear(editForm);
  const banner = createBanner(editBanner, (name) => getControl(editForm, name).focus());
  let current = null;

  async function open(id) {
    try {
      const [row, history] = await Promise.all([fetchOne(id), fetchHistory(id)]);
      current = row;
      const link = [row.opportunity_url, row.application_portal_url].find(isHttp);
      fill(detailBody, 
        h('div', { class: 'dialog-head' },
          h('div', {}, h('h2', {}, `#${row.seq_id} ${row.organization_name}`), h('p', { class: 'hint' }, row.opportunity_title)),
          h('button', { type: 'button', onclick: () => detail.close() }, 'Close')),
        ...renderDetail(row, history),
        h('div', { class: 'actions' },
          link ? h('a', { class: 'btn primary', href: link, target: '_blank', rel: 'noopener noreferrer' }, 'Open application link') : null,
          h('button', { type: 'button', onclick: startEdit }, 'Edit'),
          h('button', { type: 'button', class: 'danger', onclick: remove }, 'Delete permanently')),
      );
      detail.showModal();
    } catch (err) {
      onChange(`Couldn’t open the record: ${err.message || err}`, 'error');
    }
  }

  function startEdit() {
    editTitle.textContent = `Edit #${current.seq_id} ${current.organization_name}`;
    banner.hide();
    setValues(editForm, current);
    detail.close();
    edit.showModal();
  }

  async function remove() {
    if (!confirm(`Delete #${current.seq_id} (${current.organization_name}) permanently? This can’t be undone.\n\nTo keep a record instead, set its status to Dismissed.`)) return;
    try {
      await deleteOpportunity(current.id);
      detail.close();
      onChange(`Deleted #${current.seq_id}.`, 'success');
    } catch (err) {
      onChange(`Couldn’t delete: ${err.message || err}`, 'error');
    }
  }

  editForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = collectValues(editForm);
    const errors = validate(values);
    showErrors(editForm, errors);
    const items = FIELDS.filter(f => errors[f.name]).map(f => ({ name: f.name, label: plainLabel(f), message: errors[f.name] }));
    if (items.length) { banner.show('error', `Fix ${items.length} ${items.length === 1 ? 'field' : 'fields'} before saving`, items); return; }
    try {
      await updateOpportunity(current.id, values);
      edit.close();
      onChange(`Saved changes to #${current.seq_id}.`, 'success');
    } catch (err) {
      banner.show('error', `Couldn’t save: ${err.message || err}`);
    }
  });

  return { open };
}
