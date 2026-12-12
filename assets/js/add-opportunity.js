import { initTopbar } from './nav.js';
import { FIELDS } from './fields.js';
import { buildForm, updateVisibility, collectValues, showErrors, resetForm, getControl, enableLiveClear } from './forms.js';
import { validate } from './validation.js';
import { createOpportunity } from './opportunities.js';
import { createBanner } from './banner.js';

const session = await initTopbar('add');
if (session) {
  const form = document.getElementById('opp-form');
  const saveBtn = document.getElementById('save-btn');
  const banner = createBanner(document.getElementById('banner'), (name) => getControl(form, name).focus());

  buildForm(form);
  resetForm(form);
  enableLiveClear(form);
  form.addEventListener('change', (e) => { if (e.target.name === 'opportunity_type') updateVisibility(form); });
  document.getElementById('clear-btn').addEventListener('click', () => { resetForm(form); banner.hide(); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = collectValues(form);
    const errors = validate(values);
    showErrors(form, errors);

    const items = FIELDS.filter(f => errors[f.name]).map(f => ({ name: f.name, label: f.label, message: errors[f.name] }));
    if (items.length) {
      banner.show('error', `Fix ${items.length} ${items.length === 1 ? 'field' : 'fields'} before saving`, items);
      return;
    }

    saveBtn.disabled = true;
    try {
      const row = await createOpportunity(values);
      resetForm(form);
      banner.show('success', `Saved. This opportunity is #${row.seq_id}.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      banner.show('error', `Couldn’t save: ${err.message || 'unknown error'}`);
    } finally {
      saveBtn.disabled = false;
    }
  });
}
