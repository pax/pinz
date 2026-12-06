// CSV writer and parser (RFC 4180). Pure functions, no DOM.
// A cell that starts with = + - @ tab or CR gets a leading ' (spec section 8).
export const neutralize = (s) => (/^[=+\-@\t\r]/.test(s) ? "'" + s : s);

const cell = (v) => {
  const s = neutralize(v == null ? '' : String(v));
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

// UTF-8 BOM, CRLF rows.
export const toCsv = (head, rows) => '﻿' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';

// Returns an array of rows (arrays of strings). Handles a BOM, quoted multiline cells and doubled quotes.
export function parseCsv(text) {
  text = String(text).replace(/^﻿/, '');
  const rows = [];
  let row = [], c = '', q = false, any = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch;
    } else if (ch === '"') { q = true; any = true; }
    else if (ch === ',') { row.push(c); c = ''; any = true; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      if (any || c !== '') { row.push(c); rows.push(row); }
      row = []; c = ''; any = false;
    } else { c += ch; any = true; }
  }
  if (any || c !== '') { row.push(c); rows.push(row); }
  return rows;
}
