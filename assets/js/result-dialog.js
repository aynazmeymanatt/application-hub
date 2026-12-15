import { h } from './dom.js';
import { createBanner } from './banner.js';
import { fetchOne, updateOpportunity } from './opportunities.js';
import { todayLocal } from './format.js';
import { RESULT_STATUSES, RESPONSE_STATUSES, appliedDate, validateResult } from './results-model.js';

export function initResultDialog({ onChange }) {
  const title = h('h2', { id: 'result-dialog-title' }, 'Update result');
  const subtitle = h('p', { class: 'hint' });
  const alert = h('div', { class: 'banner', role: 'alert', hidden: true });
  const status = h('select', { id: 'result-status', name: 'application_status' },
    RESULT_STATUSES.map(value => h('option', { value }, value === 'Submitted' ? 'Submitted — no response yet' : value)));
  const applied = h('input', { id: 'result-applied', name: 'application_date', type: 'date', required: true });
  const response = h('input', { id: 'result-response', name: 'response_date', type: 'date' });
  const notes = h('textarea', { id: 'result-notes', name: 'notes', rows: 4, dir: 'auto' });
  const controls = { application_status: status, application_date: applied, response_date: response, notes };
  const errors = {};
  function field(name, label, control, help) {
    errors[name] = h('p', { class: 'field-error', id: `result-error-${name}`, 'aria-live': 'polite' });
    control.setAttribute('aria-describedby', `result-error-${name}${help ? ` result-help-${name}` : ''}`);
    return h('div', { class: 'field' }, h('label', { for: control.id }, label), control,
      help ? h('p', { class: 'result-help', id: `result-help-${name}` }, help) : null, errors[name]);
  }
  const save = h('button', { type: 'submit', class: 'primary' }, 'Save result');
  const cancel = h('button', { type: 'button', onclick: () => dialog.close() }, 'Cancel');
  const close = h('button', { type: 'button', onclick: () => dialog.close() }, 'Close');
  const form = h('form', { novalidate: true },
    field('application_status', 'Current status', status),
    h('div', { class: 'result-date-grid' },
      field('application_date', 'Application date *', applied),
      field('response_date', 'First response date', response, 'Keep the original date when the status changes again. Leave empty while waiting for the first response.')),
    field('notes', 'Notes', notes, 'Existing notes are shown here. You can add response details or the next steps.'),
    h('div', { class: 'actions result-dialog-actions' }, save, cancel));
  const dialog = h('dialog', { class: 'result-dialog', 'aria-labelledby': 'result-dialog-title' },
    h('div', { class: 'dialog-body' }, h('div', { class: 'dialog-head' }, h('div', {}, title, subtitle), close), alert, form));
  document.body.append(dialog);
  const banner = createBanner(alert);
  let current = null, saving = false, opening = false;

  function showErrors(messages = {}) {
    for (const [name, control] of Object.entries(controls)) {
      errors[name].textContent = messages[name] || '';
      if (messages[name]) control.setAttribute('aria-invalid', 'true');
      else control.removeAttribute('aria-invalid');
    }
  }
  function updateResponseRules() {
    response.required = RESPONSE_STATUSES.includes(status.value);
    response.min = applied.value || '';
    applied.max = response.max = todayLocal();
  }
  status.addEventListener('change', updateResponseRules);
  applied.addEventListener('change', updateResponseRules);
  form.addEventListener('input', () => { showErrors(); banner.hide(); });
  dialog.addEventListener('cancel', e => { if (saving) e.preventDefault(); });
  dialog.addEventListener('click', e => { if (e.target === dialog && !saving) dialog.close(); });

  async function open(id) {
    if (opening || saving || dialog.open) return;
    opening = true;
    try {
      const row = await fetchOne(id);
      if (!RESULT_STATUSES.includes(row.application_status)) throw new Error('This opportunity is no longer in Results. Refresh the list.');
      current = row;
      title.textContent = `Update result · #${row.seq_id}`;
      subtitle.textContent = `${row.organization_name} · ${row.opportunity_title}`;
      status.value = row.application_status;
      // Fallback helps older records; it is editable before saving.
      applied.value = appliedDate(row) || '';
      response.value = row.response_date || '';
      notes.value = row.notes || '';
      banner.hide(); showErrors(); updateResponseRules();
      dialog.showModal();
      status.focus();
    } catch (error) { onChange(`Couldn’t open result: ${error.message || error}`, 'error'); }
    finally { opening = false; }
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (saving || !current) return;
    const values = { application_status: status.value, application_date: applied.value || null,
      response_date: response.value || null, notes: notes.value.trim() || null };
    const messages = validateResult(values);
    showErrors(messages);
    const first = Object.keys(messages)[0];
    if (first) { controls[first].focus(); return; }
    saving = true;
    [save, cancel, close, ...Object.values(controls)].forEach(control => { control.disabled = true; });
    save.textContent = 'Saving…';
    try {
      await updateOpportunity(current.id, values, { expectedUpdatedAt: current.updated_at });
      dialog.close();
      onChange(`Saved result for #${current.seq_id}: ${values.application_status}.`);
    } catch (error) { banner.show('error', `Couldn’t save: ${error.message || error}`); }
    finally {
      saving = false;
      [save, cancel, close, ...Object.values(controls)].forEach(control => { control.disabled = false; });
      save.textContent = 'Save result';
    }
  });
  return { open };
}
