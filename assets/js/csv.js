const needsQuote = /[",\r\n]/;
function cell(v) {
  if (v == null) return '';
  let s = String(v);
  if (typeof v === 'string' && /^[=+@]/.test(s)) s = `'${s}`;   // stops spreadsheet formula injection
  return needsQuote.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
/** UTF-8 with BOM (Excel-friendly), header row, empty values stay empty, dates stay ISO. */
export function toCsv(rows, columns = Object.keys(rows[0] || {})) {
  const lines = [columns.join(','), ...rows.map(r => columns.map(c => cell(r[c])).join(','))];
  return `\ufeff${lines.join('\r\n')}\r\n`;
}
export function downloadText(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
