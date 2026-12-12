import { requireAuth, signOut } from './auth.js';
import { FIELDS } from './fields.js';
import { buildForm, updateVisibility, collectValues, showErrors, resetForm, getControl, enableLiveClear } from './forms.js';
import { validate } from './validation.js';
import { createOpportunity } from './opportunities.js';

const session = await requireAuth();
if (session) {
  document.getElementById('user-email').textContent = session.user.email;
  document.getElementById('sign-out').addEventListener('click', signOut);

  const form = document.getElementById('opp-form');
  const saveBtn = document.getElementById('save-btn');
  const banner = document.getElementById('banner');

  const hideBanner = () => { banner.hidden = true; banner.replaceChildren(); };

  // kind: 'error' | 'success'. items: [{ name, label, message }] -> clickable list of problems.
  function showBanner(kind, title, items = []) {
    banner.className = `banner ${kind}`;
    banner.replaceChildren();

    const head = document.createElement('div');
    head.className = 'banner-head';
    const strong = document.createElement('strong');
    strong.textContent = title;
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Dismiss';
    close.addEventListener('click', hideBanner);
    head.append(strong, close);
    banner.append(head);

    if (items.length) {
      const ul = document.createElement('ul');
      for (const { name, label, message } of items) {
        const a = document.createElement('a');
        a.href = `#f-${name}`;
        a.textContent = `${label}: ${message}`;
        a.addEventListener('click', (e) => { e.preventDefault(); getControl(form, name).focus(); });
        const li = document.createElement('li');
        li.append(a);
        ul.append(li);
      }
      banner.append(ul);
    }
    banner.hidden = false;
  }

  buildForm(form);
  resetForm(form);
  enableLiveClear(form);
  form.addEventListener('change', (e) => { if (e.target.name === 'opportunity_type') updateVisibility(form); });
  document.getElementById('clear-btn').addEventListener('click', () => { resetForm(form); hideBanner(); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = collectValues(form);
    const errors = validate(values);
    showErrors(form, errors);

    const items = FIELDS.filter(f => errors[f.name]).map(f => ({ name: f.name, label: f.label, message: errors[f.name] }));
    if (items.length) {
      showBanner('error', `Fix ${items.length} ${items.length === 1 ? 'field' : 'fields'} before saving`, items);
      return;
    }

    saveBtn.disabled = true;
    try {
      const row = await createOpportunity(values);
      resetForm(form);
      showBanner('success', `Saved. This opportunity is #${row.seq_id}.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showBanner('error', `Couldn’t save: ${err.message || 'unknown error'}`);
    } finally {
      saveBtn.disabled = false;
    }
  });
}
