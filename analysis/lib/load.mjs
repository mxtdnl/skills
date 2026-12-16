// Reading and merging the CSV exports for the pilot analyses (S15). Input: any number of
// responses.csv and scores.csv files (the cohort files from cohort.html, or students' own CSV
// files), plain or gzip-compressed. Rules: docs/VALIDATION-PLAN.md, Analysis scripts.

import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { basename } from 'node:path';
import { parseCsvObjects } from '../../src/report/csv.js';
import { RESPONSE_COLUMNS, SCORE_COLUMNS } from '../../src/report/export.js';

export const SYNTHETIC_CODE = /^SYNTH/;

export class InputRefused extends Error {}

/** Columns added in S15 (appVersion 0.14.0); files without them cannot be analysed. */
const S15_COLUMNS = ['windowId', 'sittingStartedAt', 'englishFirstLanguage'];

/** Text of a file, gunzipped when its name ends in .gz. */
export function readText(path) {
  const buf = readFileSync(path);
  return path.endsWith('.gz') ? gunzipSync(buf).toString('utf8') : buf.toString('utf8');
}

/**
 * The kind of a CSV file from its header: 'responses' or 'scores'.
 * @throws {InputRefused} for any other header, or an export from before appVersion 0.14.0
 */
export function kindOf(header, name) {
  const has = (cols) => cols.every((c) => header.includes(c));
  if (has(RESPONSE_COLUMNS)) return 'responses';
  if (has(SCORE_COLUMNS)) return 'scores';
  const older = ['participantId', 'sittingId', 'measure'].every((c) => header.includes(c)) || ['participantId', 'sittingId', 'itemId'].every((c) => header.includes(c));
  if (older && S15_COLUMNS.some((c) => !header.includes(c))) {
    throw new InputRefused(`${name}: this file has no ${S15_COLUMNS.join(', ')} columns, so it was exported before version 0.14.0 of the tool. Read the students' JSON files into cohort.html again and download the cohort CSV files.`);
  }
  throw new InputRefused(`${name}: not a responses.csv or scores.csv file from the tool.`);
}

/**
 * Read and merge CSV files.
 *   - Rows identical in every column are kept once (the same file read twice, or a student's file
 *     inside a cohort file).
 *   - Scores: two rows of the same participant, sitting and measure with different values are a
 *     clash; the first is kept and the clash reported.
 *   - Consent: a participant is analysed only if every row of theirs, in every file, has
 *     evaluationConsent "true" (D-64).
 * @param {{ name: string, text: string }[]} files
 * @returns {{ responses: object[], scores: object[], log: object }}
 */
export function mergeFiles(files) {
  const log = { files: [], duplicateRows: 0, clashes: [], excludedNoConsent: [], scoringVersions: new Set(), appVersions: new Set() };
  const seen = new Set();
  const out = { responses: [], scores: [] };
  const scoreKeys = new Map();
  for (const { name, text } of files) {
    const s = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
    const header = s.slice(0, s.search(/\r?\n|$/)).split(',');
    const kind = kindOf(header, name);
    const rows = parseCsvObjects(text);
    let added = 0;
    for (const row of rows) {
      const key = `${kind}\u0000${header.map((c) => row[c]).join('\u0000')}`;
      if (seen.has(key)) { log.duplicateRows += 1; continue; }
      seen.add(key);
      if (kind === 'scores') {
        const k = `${row.participantId}|${row.sittingId}|${row.measure}`;
        if (scoreKeys.has(k)) {
          if (scoreKeys.get(k) !== row.value) log.clashes.push({ participantId: row.participantId, sittingId: row.sittingId, measure: row.measure, kept: scoreKeys.get(k), ignored: row.value });
          continue;
        }
        scoreKeys.set(k, row.value);
      }
      if (row.scoringVersion) log.scoringVersions.add(row.scoringVersion);
      if (row.appVersion) log.appVersions.add(row.appVersion);
      out[kind].push(row);
      added += 1;
    }
    log.files.push({ name: basename(name), kind, rows: rows.length, added });
  }
  const refused = new Set([...out.responses, ...out.scores].filter((r) => r.evaluationConsent !== 'true').map((r) => r.participantId));
  log.excludedNoConsent = [...refused].sort();
  out.responses = out.responses.filter((r) => !refused.has(r.participantId));
  out.scores = out.scores.filter((r) => !refused.has(r.participantId));
  return { ...out, log: { ...log, scoringVersions: [...log.scoringVersions].sort(), appVersions: [...log.appVersions].sort() } };
}

/** "programme:PILOT26-2" -> { code: "PILOT26", window: 2 }; anything else -> null. */
export function parseWindowId(windowId) {
  const m = /^programme:([A-Z0-9]{2,12})-([1-9])$/.exec(windowId || '');
  return m ? { code: m[1], window: Number(m[2]) } : null;
}

/** A CSV cell as a number, boolean or null. */
export function cellValue(s) {
  if (s === '' || s === undefined || s === null) return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  const n = Number(s);
  return Number.isFinite(n) ? n : s;
}

/**
 * The pilot data set: programme assessment sittings with the configured codes, and for each
 * participant and skill the earliest sitting in the main window and in the retest window.
 * @param {{ responses: object[], scores: object[] }} merged
 * @param {object} config  PILOT_CONFIG
 */
export function pilotData(merged, config) {
  const codes = new Set(config.codes || []);
  const sittings = new Map();
  const excluded = { practice: 0, selfDirected: 0, otherCode: 0, otherWindow: 0, laterInWindow: 0 };
  const note = (row) => {
    if (sittings.has(row.sittingId)) return;
    if (row.mode !== 'assessment') { excluded.practice += 1; sittings.set(row.sittingId, null); return; }
    const w = parseWindowId(row.windowId);
    if (!w) { excluded.selfDirected += 1; sittings.set(row.sittingId, null); return; }
    if (codes.size && !codes.has(w.code)) { excluded.otherCode += 1; sittings.set(row.sittingId, null); return; }
    sittings.set(row.sittingId, {
      sittingId: row.sittingId, participantId: row.participantId, skillId: row.skillId, formId: row.formId,
      code: w.code, window: w.window, startedAt: row.sittingStartedAt, language: row.englishFirstLanguage || null,
    });
  };
  for (const row of merged.scores) note(row);
  for (const row of merged.responses) note(row);

  // The earliest sitting per participant, skill and window (D-55).
  const occasion = new Map();
  for (const s of sittings.values()) {
    if (!s) continue;
    if (s.window !== config.mainWindow && s.window !== config.retestWindow) { excluded.otherWindow += 1; continue; }
    const k = `${s.participantId}|${s.skillId}|${s.window}`;
    const prev = occasion.get(k);
    if (!prev || s.startedAt < prev.startedAt || (s.startedAt === prev.startedAt && s.sittingId < prev.sittingId)) {
      if (prev) excluded.laterInWindow += 1;
      occasion.set(k, s);
    } else excluded.laterInWindow += 1;
  }
  const used = new Map([...occasion.values()].map((s) => [s.sittingId, s]));

  const responses = new Map();
  for (const row of merged.responses) {
    if (!used.has(row.sittingId)) continue;
    const k = `${row.sittingId}|${row.taskId}`;
    if (!responses.has(k)) responses.set(k, []);
    responses.get(k).push(row);
  }
  for (const list of responses.values()) list.sort((a, b) => (a.shownAt < b.shownAt ? -1 : a.shownAt > b.shownAt ? 1 : 0));
  const scores = new Map();
  for (const row of merged.scores) {
    if (!used.has(row.sittingId)) continue;
    if (!scores.has(row.sittingId)) scores.set(row.sittingId, new Map());
    scores.get(row.sittingId).set(row.measure, { value: cellValue(row.value), scale: row.scale || null, facet: row.facet || null });
  }
  const codesFound = [...new Set([...used.values()].map((s) => s.code))].sort();
  return {
    sittings: [...used.values()].sort((a, b) => (a.participantId + a.skillId + a.window).localeCompare(b.participantId + b.skillId + b.window)),
    responses, scores, excluded, codesFound,
    synthetic: codesFound.some((c) => SYNTHETIC_CODE.test(c)),
    language: new Map([...used.values()].map((s) => [s.participantId, s.language])),
  };
}

/** Sittings of one window. */
export const sittingsIn = (data, window) => data.sittings.filter((s) => s.window === window);
