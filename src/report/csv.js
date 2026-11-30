// CSV writing and reading (S12), RFC 4180: fields separated by commas, records by CRLF; a field
// containing a comma, a double quote, a carriage return or a line feed is enclosed in double
// quotes, and a double quote inside it is doubled. Files start with a UTF-8 byte order mark so
// that Excel reads them as UTF-8 (docs/DATA-SCHEMA.md, CSV export).

export const BOM = '﻿';
export const CRLF = '\r\n';

/**
 * One field. null and undefined are empty; booleans are true or false; numbers are written in
 * full (no rounding); anything else is written with String().
 * @param {unknown} value
 * @returns {string}
 */
export function csvCell(value) {
  if (value === null || value === undefined) return '';
  const s = typeof value === 'number' ? (Number.isFinite(value) ? String(value) : '') : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * A whole file: BOM, header row, then one row per object, every row ending in CRLF.
 * @param {string[]} columns
 * @param {object[]} rows
 * @returns {string}
 */
export function toCsv(columns, rows) {
  const line = (values) => values.map(csvCell).join(',') + CRLF;
  return BOM + line(columns) + rows.map((r) => line(columns.map((c) => r[c]))).join('');
}

/**
 * Parse RFC 4180 text into rows of strings. A leading BOM is ignored; CRLF and LF both end a
 * record. Used by the tests and, from S13, the coach view.
 * @param {string} text
 * @returns {string[][]}
 */
export function parseCsv(text) {
  const s = text.startsWith(BOM) ? text.slice(1) : text;
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { field += '"'; i += 2; continue; }
      if (c === '"') { quoted = false; i += 1; continue; }
      field += c; i += 1; continue;
    }
    if (c === '"' && field === '') { quoted = true; i += 1; continue; }
    if (c === ',') { row.push(field); field = ''; i += 1; continue; }
    if (c === '\r' && s[i + 1] === '\n') { row.push(field); rows.push(row); row = []; field = ''; i += 2; continue; }
    if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; i += 1; continue; }
    field += c; i += 1;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/** Rows as objects keyed by the header row. */
export function parseCsvObjects(text) {
  const [header, ...rows] = parseCsv(text);
  return rows.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
}
