// Reading external.csv for the validity strand (S17).
//
// external.csv holds scores on measures given outside the tool (docs/VALIDATION-PLAN.md, Validity).
// One row per participant per measure per administration:
//
//   participantId   the pseudonymous code from the student's export (P-XXXX-XXXXC), as in the other files
//   measureId       one of the identifiers in lib/measures.js (EXTERNAL_MEASURES)
//   score           a number; the direction is higher = more of the construct (see the measure's note)
//   date            the date of administration, YYYY-MM-DD or a full ISO 8601 time
//
// Kept: rows for participants in the pilot sample (consenting students with a programme sitting). If
// a participant has several rows for one measure, the earliest date is kept and the rest counted.
// Everything left out is counted. No item of any external instrument is in this file or the tool.
import { parseCsvObjects } from '../../src/report/csv.js';
import { EXTERNAL_IDS } from './measures.js';

export const EXTERNAL_COLUMNS = Object.freeze(['participantId', 'measureId', 'score', 'date']);

const ISO = /^\d{4}-\d{2}-\d{2}(T[\d:.+Z-]*)?$/;

/**
 * @param {string} text   the file's text
 * @param {{ sittings: Map<string, { participantId: string }> }} data   from loadPilot
 * @returns {{ values: Map<string, Map<string, number>>, excluded: Record<string, number>, rows: number, dates: { min: string | null, max: string | null } }}
 */
export function loadExternal(text, data) {
  const raw = parseCsvObjects(text);
  if (raw.length) {
    const missing = EXTERNAL_COLUMNS.filter((c) => !(c in raw[0]));
    if (missing.length) throw new RangeError(`external.csv: missing column(s) ${missing.join(', ')}. Expected ${EXTERNAL_COLUMNS.join(', ')}.`);
  }
  const people = new Set([...data.sittings.values()].map((s) => s.participantId));
  const excluded = { unknownMeasure: 0, badScore: 0, badDate: 0, notInSample: 0, repeated: 0 };
  const best = new Map();
  for (const r of raw) {
    if (!EXTERNAL_IDS.includes(r.measureId)) { excluded.unknownMeasure += 1; continue; }
    const score = r.score === '' ? NaN : Number(r.score);
    if (!Number.isFinite(score)) { excluded.badScore += 1; continue; }
    if (!ISO.test(r.date) || Number.isNaN(Date.parse(r.date))) { excluded.badDate += 1; continue; }
    if (!people.has(r.participantId)) { excluded.notInSample += 1; continue; }
    const key = `${r.measureId}|${r.participantId}`;
    const prev = best.get(key);
    if (prev) {
      excluded.repeated += 1;
      if (Date.parse(r.date) >= Date.parse(prev.date)) continue;
    }
    best.set(key, { measureId: r.measureId, participantId: r.participantId, score, date: r.date });
  }
  const values = new Map();
  const dates = [];
  for (const x of best.values()) {
    if (!values.has(x.measureId)) values.set(x.measureId, new Map());
    values.get(x.measureId).set(x.participantId, x.score);
    dates.push(x.date.slice(0, 10));
  }
  dates.sort();
  return { values, excluded, rows: raw.length, dates: { min: dates[0] || null, max: dates[dates.length - 1] || null } };
}
