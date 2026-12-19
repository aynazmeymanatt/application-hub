import { FIELDS, SECTIONS, COUNTRIES_BY_TYPE, flagUrl } from './fields.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

// Big clickable chips (radio buttons) - used for Type and Country, with flag images.
function buildChoice(f, id) {
  const group = el('div', 'choice-group');
  group.id = id;
  group.setAttribute('role', 'radiogroup');
  group.setAttribute('aria-labelledby', `lbl-${f.name}`);
  for (const o of f.options) {
    const label = el('label', 'choice');
    const radio = el('input');
    radio.type = 'radio';
    radio.name = f.name;
    radio.value = o.value;
    label.append(radio);
    if (o.flag) {
      const img = el('img', 'flag');
      img.src = flagUrl(o.value);
      img.alt = '';
      img.width = 28;
      img.height = 21;
      label.append(img);
    }
    label.append(el('span', '', o.label));
    group.append(label);
  }
  return group;
}

function buildField(f) {
  const wrap = el('div', f.wide ? 'field wide' : 'field');
  const id = `f-${f.name}`;
  const isChoice = f.type === 'choice';

  const label = el(isChoice ? 'span' : 'label', 'lbl');
  if (isChoice) label.id = `lbl-${f.name}`; else label.htmlFor = id;
  label.append(f.label, el('span', f.required ? 'req' : 'opt', f.required ? ' *' : ' (optional)'));

  let control;
  if (isChoice) {
    control = buildChoice(f, id);
  } else if (f.type === 'select') {
    control = el('select');
    control.append(new Option('Select…', ''));
    for (const o of f.options) control.append(typeof o === 'string' ? new Option(o, o) : new Option(o.label, o.value));
  } else if (f.type === 'textarea') {
    control = el('textarea');
    control.rows = 3;
  } else {
    control = el('input');
    control.type = f.type;
    if (f.type === 'number') { control.step = 'any'; control.min = '0'; }
  }
  if (!isChoice) { control.id = id; control.name = f.name; }
  if (f.required) control.setAttribute('aria-required', 'true');
  control.setAttribute('aria-describedby', `err-${f.name}`);

  const err = el('p', 'field-error');
  err.id = `err-${f.name}`;
  err.setAttribute('aria-live', 'polite');

  wrap.append(label, control, err);
  return wrap;
}

/** The element that should receive focus for a field (first radio for chip groups). */
export function getControl(form, name) {
  const c = form.elements[name];
  return c instanceof RadioNodeList ? c[0] : c;
}

/** Renders all sections into the form, before its .actions row. */
export function buildForm(form) {
  const actions = form.querySelector('.actions');
  for (const s of SECTIONS) {
    const fs = el('fieldset');
    fs.dataset.section = s.id;
    if (s.only) fs.dataset.only = s.only;
    fs.append(el('legend', '', s.title));
    const grid = el('div', 'grid');
    for (const f of FIELDS.filter(x => x.section === s.id)) grid.append(buildField(f));
    fs.append(grid);
    actions.before(fs);
  }
  enableSopCounter(form);
}

/** Live word count under the SOP text, compared with the SOP word limit. */
function enableSopCounter(form) {
  const text = form.elements.sop_text, limit = form.elements.sop_word_limit;
  const note = el('p', 'hint sop-count');
  text.closest('.field').append(note);
  const update = () => {
    const n = (text.value.trim().match(/\S+/g) || []).length;
    const max = Number(limit.value) || 0;
    note.textContent = max ? `${n} / ${max} words` : `${n} words`;
    note.classList.toggle('over', max > 0 && n > max);
    note.classList.toggle('near', max > 0 && n <= max && n >= max * 0.9);
  };
  text.addEventListener('input', update);
  limit.addEventListener('input', update);
  form._sopUpdate = update;
  update();
}

/** Show Academic or Employment fields depending on the selected type. */
export function updateVisibility(form) {
  const type = form.elements.opportunity_type.value;
  form.querySelectorAll('fieldset[data-only]').forEach(fs => { fs.hidden = fs.dataset.only !== type; });
  document.getElementById('type-hint').hidden = Boolean(type);

  // Country chips depend on the type: hidden until a type is chosen, then only that type's countries.
  const allowed = COUNTRIES_BY_TYPE[type] || [];
  document.getElementById('f-country').closest('.field').hidden = !type;
  form.querySelectorAll('input[name="country"]').forEach((radio) => {
    const ok = allowed.includes(radio.value);
    radio.closest('.choice').hidden = !ok;
    if (!ok && radio.checked) radio.checked = false;
  });
}

/** When the user edits a field, remove that field's error message. */
export function enableLiveClear(form) {
  form.addEventListener('input', (e) => {
    const name = e.target.name;
    if (!name) return;
    const err = document.getElementById(`err-${name}`);
    if (err) err.textContent = '';
    document.getElementById(`f-${name}`)?.removeAttribute('aria-invalid');
  });
}

/** Reads the form. Empty -> null. Fields of the other type are forced to null. */
export function collectValues(form) {
  const type = form.elements.opportunity_type.value;
  const out = {};
  for (const f of FIELDS) {
    const only = SECTIONS.find(s => s.id === f.section).only;
    if (only && only !== type) { out[f.name] = null; continue; }
    const raw = form.elements[f.name].value.trim();
    out[f.name] = raw === '' ? null : f.type === 'number' ? Number(raw) : raw;
  }
  out.job_title = type === 'employment' ? out.opportunity_title : null;
  return out;
}

export function showErrors(form, errors) {
  for (const f of FIELDS) {
    const msg = errors[f.name] || '';
    document.getElementById(`err-${f.name}`).textContent = msg;
    const control = document.getElementById(`f-${f.name}`);
    if (msg) control.setAttribute('aria-invalid', 'true'); else control.removeAttribute('aria-invalid');
  }
  const first = FIELDS.find(f => errors[f.name]);
  if (first) getControl(form, first.name).focus();
}

export function resetForm(form) {
  form.reset();
  form.elements.application_status.value = 'Saved';
  form._sopUpdate?.();
  showErrors(form, {});
  updateVisibility(form);
}

/** Fills the form from a database row (used by the Edit dialog). */
export function setValues(form, row) {
  form.reset();
  form.querySelectorAll('input[name="opportunity_type"]').forEach(r => { r.checked = r.value === row.opportunity_type; });
  updateVisibility(form);   // shows the right sections/countries for this type
  for (const f of FIELDS) {
    if (f.name === 'opportunity_type') continue;
    const v = row[f.name];
    if (f.type === 'choice') {
      form.querySelectorAll(`input[name="${f.name}"]`).forEach(r => { r.checked = r.value === v; });
    } else {
      form.elements[f.name].value = v ?? '';
    }
  }
  form._sopUpdate?.();
  showErrors(form, {});
}
