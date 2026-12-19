import Papa from '../vendor/papaparse.js';
import { initTopbar } from './nav.js';
import { h, fill } from './dom.js';
import { createBanner } from './banner.js';
import { fetchExistingUrls, importRows } from './opportunities.js';
import { checkHeaders, normalizeRow } from './import-rows.js';
import { toCsv, downloadText } from './csv.js';
import { countryCell } from './components.js';
import { COUNTRIES } from './fields.js';
import { COLUMN_GUIDE } from './column-guide.js';
import { todayLocal, fmtScore } from './format.js';

await initTopbar('import');
const banner = createBanner(document.getElementById('banner'));
const $ = (id) => document.getElementById(id);
const MAX_PREVIEW = 300;
let analysis = null;
let importing = false;

const kindOf = (r) => (r.errors.length ? 'error' : r.duplicate ? 'duplicate' : 'ready');
const KIND_BADGE = { ready: ['s-success', 'Ready'], duplicate: ['s-warn', 'Duplicate'], error: ['s-danger', 'Error'] };

async function handleFile(file) {
  banner.hide();
  fill($('preview'), );
  analysis = null;
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) { banner.show('error', 'This file is larger than 20 MB.'); return; }
  $('status').textContent = 'Reading file…';
  try {
    const text = await file.text();
    if (!text.trim()) { $('status').textContent = ''; banner.show('error', 'The file is empty.'); return; }
    const parsed = Papa.parse(text, { header: true, skipEmptyLines: 'greedy',
      transformHeader: (x) => x.replace(/^\ufeff/, '').trim().toLowerCase() });
    const headers = parsed.meta.fields || [];
    const { missing, unknown } = checkHeaders(headers);
    if (missing.length) { $('status').textContent = ''; banner.show('error', `Missing required column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Columns found in this file: ${headers.slice(0, 25).join(', ')}${headers.length > 25 ? '…' : ''}`); return; }
    if (!parsed.data.length) { $('status').textContent = ''; banner.show('error', 'The file has no data rows.'); return; }

    const rows = parsed.data.map((raw, i) => ({ rowNumber: i + 2, raw, ...normalizeRow(raw) }));
    const firstSeen = new Map();
    for (const r of rows) {                                  // same link twice in the file
      const url = r.values.opportunity_url;
      if (!url || r.errors.length) continue;
      if (firstSeen.has(url)) r.duplicate = `Same link as row ${firstSeen.get(url)}.`; else firstSeen.set(url, r.rowNumber);
    }
    $('status').textContent = 'Checking for duplicates…';
    const existing = await fetchExistingUrls([...firstSeen.keys()]);
    for (const r of rows) if (!r.duplicate && !r.errors.length && existing.has(r.values.opportunity_url)) r.duplicate = 'Already in the database.';
    analysis = { fileName: file.name, headers, unknown, rows };
    $('status').textContent = '';
    renderPreview();
  } catch (err) {
    $('status').textContent = '';
    banner.show('error', `Couldn’t read this file: ${err.message || err}`);
  }
}

function errorReport(rows, messageOf) {
  const cols = [...analysis.headers, 'import_error'];
  downloadText(`import_errors_${todayLocal()}.csv`, toCsv(rows.map(r => ({ ...r.raw, import_error: messageOf(r) })), cols));
}

function renderPreview() {
  const { rows, unknown } = analysis;
  const count = (k) => rows.filter(r => kindOf(r) === k).length;
  const ready = rows.filter(r => kindOf(r) === 'ready');
  const errors = rows.filter(r => kindOf(r) === 'error');
  const skipped = rows.length - ready.length;
  const tile = (n, label) => h('div', { class: 'tile' }, h('b', {}, String(n)), h('span', {}, label));
  const byColumn = {};
  for (const r of errors) for (const col of new Set(r.errors.map(e => e.split(':')[0]))) byColumn[col] = (byColumn[col] || 0) + 1;
  const common = Object.entries(byColumn).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const order = { error: 0, duplicate: 1, ready: 2 };
  const shown = [...rows].sort((a, b) => order[kindOf(a)] - order[kindOf(b)] || (b.values.match_score ?? -1) - (a.values.match_score ?? -1) || a.rowNumber - b.rowNumber).slice(0, MAX_PREVIEW);

  fill($('preview'), 
    h('div', { class: 'tiles' }, tile(rows.length, 'Rows in file'), tile(count('ready'), 'Ready to import'),
      tile(count('duplicate'), 'Duplicates (skipped)'), tile(count('error'), 'Rows with errors (skipped)')),
    common.length ? h('div', { class: 'chips' }, h('strong', {}, 'Most common problems:'),
      common.map(([col, n]) => h('span', { class: 'chip static' }, `${col}: ${n} row${n === 1 ? '' : 's'}`))) : null,
    unknown.length ? h('p', { class: 'hint' }, `Ignored columns (not part of the template): ${unknown.join(', ')}`) : null,
    h('p', { class: 'hint' }, skipped ? 'Only the valid rows are saved. Duplicates and rows with errors are skipped; nothing else is affected.' : 'All rows are valid.'),
    h('div', { class: 'export-bar' },
      h('button', { id: 'import-btn', type: 'button', class: 'primary', disabled: !ready.length, onclick: doImport },
        `Import ${ready.length} valid row${ready.length === 1 ? '' : 's'}${skipped ? ` (${skipped} will be skipped)` : ''}`),
      errors.length ? h('button', { type: 'button', onclick: () => errorReport(errors, r => r.errors.join(' | ')) }, 'Download rows with errors (CSV)') : null),
    h('progress', { id: 'progress', max: 1, value: 0, hidden: true }),
    h('div', { class: 'card table-card' }, h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, ['Row', 'Result', 'Country', 'Organization', 'Title', 'Score', 'Details'].map(t => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, shown.map((r) => {
        const [cls, label] = KIND_BADGE[kindOf(r)];
        const note = r.errors.length ? r.errors.join(' ') : r.duplicate || r.warnings.join('; ');
        return h('tr', {}, h('td', {}, String(r.rowNumber)), h('td', {}, h('span', { class: `badge ${cls}` }, label)),
          h('td', {}, COUNTRIES.includes(r.values.country) ? countryCell(r.values.country) : (r.values.country || '—')),
          h('td', {}, r.values.organization_name || '—'), h('td', { class: 'wrap' }, r.values.opportunity_title || '—'), h('td', {}, fmtScore(r.values.match_score)),
          h('td', { class: `wrap ${r.errors.length ? 'error' : ''}` }, note || ''));
      })))),
      rows.length > MAX_PREVIEW ? h('p', { class: 'hint pad' }, `Showing the first ${MAX_PREVIEW} of ${rows.length} rows (problems first, then best match).`) : null),
  );
}

async function doImport() {
  if (importing || !analysis) return;
  const ready = analysis.rows.filter(r => kindOf(r) === 'ready');
  if (!ready.length) return;
  importing = true;
  $('import-btn').disabled = true;
  const bar = $('progress');
  bar.hidden = false;
  const payload = ready.map(r => (r.payload = { ...r.values, source: r.values.source ?? `import:${analysis.fileName}` }));
  try {
    const { inserted, failed } = await importRows(payload, (done) => { bar.value = done / payload.length; });
    const skipped = payload.length - inserted - failed.length;
    const links = h('span', {}, ' ', h('a', { href: new URL('applications.html', location.href).href }, 'Open Applications'));
    banner.show(failed.length ? 'error' : 'success',
      `Imported ${inserted} new ${inserted === 1 ? 'opportunity' : 'opportunities'}.` +
      (skipped ? ` ${skipped} already existed and were skipped.` : '') + (failed.length ? ` ${failed.length} failed.` : ''));
    document.getElementById('banner').append(links);
    if (failed.length) {
      const failedRows = failed.map(f => ({ r: ready.find(x => x.payload === f.row), message: f.message })).filter(x => x.r);
      fill($('preview'), h('button', { type: 'button', onclick: () => errorReport(failedRows.map(x => x.r), r => failedRows.find(x => x.r === r).message) }, 'Download failed rows (CSV)'));
    } else {
      fill($('preview'), );
    }
    analysis = null;
    $('file').value = '';
  } catch (err) {
    banner.show('error', `Import stopped: ${err.message || err}. Rows already saved stay saved; run the import again to continue (duplicates are skipped).`);
    $('import-btn').disabled = false;
  } finally {
    importing = false;
  }
}

$('file').addEventListener('change', (e) => handleFile(e.target.files[0]));
const zone = $('dropzone');
['dragenter', 'dragover'].forEach(t => zone.addEventListener(t, (e) => { e.preventDefault(); zone.classList.add('drag'); }));
['dragleave', 'drop'].forEach(t => zone.addEventListener(t, (e) => { e.preventDefault(); zone.classList.remove('drag'); }));
zone.addEventListener('drop', (e) => handleFile(e.dataTransfer.files[0]));

// Column guide: what each CSV column means
$('guide').append(h('details', { class: 'guide card' }, h('summary', {}, 'Column guide: what each column is for'),
  h('div', { class: 'table-wrap' }, h('table', {},
    h('thead', {}, h('tr', {}, ['Column', '', 'Meaning', 'Allowed values / example'].map(t => h('th', { scope: 'col' }, t)))),
    h('tbody', {}, COLUMN_GUIDE.map(([col, req, meaning, ex]) => h('tr', {},
      h('td', {}, col), h('td', {}, h('span', { class: `badge ${req === 'Required' ? 's-danger' : 's-neutral'}` }, req)), h('td', {}, meaning), h('td', {}, ex))))))));
