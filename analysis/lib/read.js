// Reading the merged cohort CSV files for the pilot analysis (S15).
//
// Input: the three files the coach view writes (cohort.html, Export the cohort; docs/DATA-SCHEMA.md,
// CSV export): responses.csv, scores.csv and sittings.csv, each the rows of every consenting
// student concatenated. Files exported for single students and concatenated by hand work the same
// way, provided each keeps one header row. The files are parsed with the tool's own RFC 4180
// parser (src/report/csv.js).
//
// Kept: rows with evaluationConsent "true", from assessment sittings that belong to a programme
// window (practice and self-directed sittings are never pilot evidence), optionally restricted to
// the pilot's sitting codes. Everything left out is counted.
import { readFile } from 'node:fs/promises';
import { parseCsvObjects } from '../../src/report/csv.js';
import { SITTING_COLUMNS, RESPONSE_COLUMNS, SCORE_COLUMNS, parsePracticeByTask } from '../../src/report/export.js';

const codeStem = (code) => (code ? code.replace(/-\d$/, '') : null);

function checkColumns(rows, columns, name) {
  if (!rows.length) return;
  const have = Object.keys(rows[0]);
  const missing = columns.filter((c) => !have.includes(c));
  if (missing.length) throw new RangeError(`${name}: missing column(s) ${missing.join(', ')}. Is this the right file?`);
}

/** A cell as a number, boolean or null (empty). */
export function cellValue(text) {
  if (text === '' || text === undefined || text === null) return null;
  if (text === 'true') return true;
  if (text === 'false') return false;
  const n = Number(text);
  return Number.isFinite(n) ? n : text;
}

/**
 * Parse and filter the three files (as text).
 * @param {{ responses: string, scores: string, sittings: string }} texts
 * @param {{ programmeCodes: string[] | null }} config
 */
export function loadPilot(texts, config) {
  const sittingsRaw = parseCsvObjects(texts.sittings);
  const responsesRaw = parseCsvObjects(texts.responses);
  const scoresRaw = parseCsvObjects(texts.scores);
  checkColumns(sittingsRaw, SITTING_COLUMNS, 'sittings.csv');
  checkColumns(responsesRaw, RESPONSE_COLUMNS, 'responses.csv');
  checkColumns(scoresRaw, SCORE_COLUMNS, 'scores.csv');

  const excluded = { noConsent: 0, practice: 0, selfDirected: 0, otherCode: 0, incomplete: 0, unknownSitting: 0 };
  const codes = config.programmeCodes ? new Set(config.programmeCodes) : null;
  const sittings = new Map();
  for (const s of sittingsRaw) {
    if (s.evaluationConsent !== 'true') { excluded.noConsent += 1; continue; }
    if (s.mode !== 'assessment') { excluded.practice += 1; continue; }
    if (!s.window) { excluded.selfDirected += 1; continue; }
    if (codes && !codes.has(codeStem(s.programmeCode))) { excluded.otherCode += 1; continue; }
    if (!s.completedAt) excluded.incomplete += 1;
    sittings.set(s.sittingId, {
      ...s,
      window: Number(s.window),
      seed: Number(s.seed),
      englishFirstLanguage: s.englishFirstLanguage || null,
      complete: Boolean(s.completedAt),
      // Practice before the sitting (S16): null for a sitting with no record (schema 6 data).
      practice: s.practiceRecorded === 'true' ? { recorded: true, tasks: parsePracticeByTask(s.practiceByTask) } : null,
    });
  }
  const known = new Set(sittingsRaw.map((x) => x.sittingId));
  const keep = (rows) => {
    const out = [];
    for (const r of rows) {
      const s = sittings.get(r.sittingId);
      if (!s) {
        if (!known.has(r.sittingId)) excluded.unknownSitting += 1;
        continue;
      }
      out.push(r);
    }
    return out;
  };
  const responses = keep(responsesRaw).map((r) => ({ ...r, correct: cellValue(r.correct), rtMs: cellValue(r.rtMs) }));
  const scores = keep(scoresRaw).map((r) => ({ ...r, value: cellValue(r.value) }));
  const synthetic = [...sittings.values()].some((s) => /^SYNTH/.test(s.programmeCode || ''));
  return { sittings, responses, scores, excluded, synthetic, counts: { sittings: sittingsRaw.length, responses: responsesRaw.length, scores: scoresRaw.length } };
}

/** Read the three files from disk. */
export async function readPilotFiles({ responses, scores, sittings }, config) {
  const [r, s, t] = await Promise.all([responses, scores, sittings].map((p) => readFile(p, 'utf8')));
  return loadPilot({ responses: r, scores: s, sittings: t }, config);
}
