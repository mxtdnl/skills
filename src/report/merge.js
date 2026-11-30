// Import (S12): reads an export file, migrates it, rescores it and merges it into this browser's
// records by sitting ID, without duplicates. Rules: docs/DATA-SCHEMA.md, Import.
//
// Nothing is written unless the whole file can be read: a file that is not JSON, not an export of
// this tool, of an unknown schema version or of another participant's code is refused with a
// plain message and changes nothing.

import { SCHEMA_VERSION, SCORING_VERSION } from '../core/version.js';
import { RECORD_TYPES, EXPORT_FORMAT, validate } from '../core/schema.js';
import { migrate, MIGRATIONS } from '../core/migrate.js';
import { stepsFor, SELF_REPORT_STEP } from '../skills/registry.js';
import { rescoreRecords } from './rescore.js';

/** An import refused as a whole. `message` is written for the student. */
export class ImportRefused extends Error {
  constructor(message) {
    super(message);
    this.name = 'ImportRefused';
  }
}

export const MESSAGES = Object.freeze({
  notJson: 'This file could not be read. Choose a .json file that was exported from this tool. Nothing was imported.',
  notExport: 'This file is not an export from the 5C skills tool. Nothing was imported.',
  newer: (v) => `This file uses data format version ${v}, which is newer than this version of the tool (${SCHEMA_VERSION}). Use the latest version of the tool to import it. Nothing was imported.`,
  unknown: (v) => `This file uses data format version ${v}, which this tool does not recognise. Nothing was imported.`,
  noParticipant: 'This file does not contain a code, so it cannot be imported. Nothing was imported.',
  otherParticipant: (file, here) => `This file belongs to the code ${file}, but this browser is set up for the code ${here}. You can import only your own files. Nothing was imported.`,
  broken: 'Part of this file is damaged, so it cannot be imported. Nothing was imported.',
});

/** Schema versions this build can read: the first version and every migration target. */
export function knownSchemaVersions(migrations = MIGRATIONS) {
  return [...new Set([1, ...migrations.map((m) => m.to)])].filter((v) => v <= SCHEMA_VERSION).sort((a, b) => a - b);
}

/**
 * Parse and check a file, and migrate it to the current schema version.
 * @param {string | object} input  the file's text, or an already parsed object
 * @returns {{ bundle: object, migrations: string[] }}
 * @throws {ImportRefused}
 */
export function readExportFile(input, { migrations = MIGRATIONS } = {}) {
  let data = input;
  if (typeof input === 'string') {
    try {
      data = JSON.parse(input.replace(/^﻿/, ''));
    } catch {
      throw new ImportRefused(MESSAGES.notJson);
    }
  }
  if (!data || typeof data !== 'object' || data.format !== EXPORT_FORMAT || !data.records || typeof data.records !== 'object') {
    throw new ImportRefused(MESSAGES.notExport);
  }
  const v = data.schemaVersion;
  if (Number.isInteger(v) && v > SCHEMA_VERSION) throw new ImportRefused(MESSAGES.newer(v));
  if (!knownSchemaVersions(migrations).includes(v)) throw new ImportRefused(MESSAGES.unknown(JSON.stringify(v) ?? 'none'));
  for (const [type, list] of Object.entries(data.records)) {
    if (!RECORD_TYPES.includes(type) || !Array.isArray(list) || list.some((r) => !r || typeof r !== 'object')) throw new ImportRefused(MESSAGES.broken);
  }
  try {
    const { bundle, applied } = migrate({ ...data, records: { ...data.records } }, { migrations });
    return { bundle, migrations: applied };
  } catch {
    throw new ImportRefused(MESSAGES.broken);
  }
}

const stepKey = (r) => `${r.sittingId}|${r.type}|${r.type === 'selfReport' ? SELF_REPORT_STEP : r.taskId}`;
const windowKey = (s) => `${s.skillId}|${s.windowId}`;

/**
 * Merge an export file into the store.
 *
 *   - The file must hold one participant. If this browser has one, the codes must match; its own
 *     participant record (consent and settings as set here) is kept. If it has none, the file's is added.
 *   - Complete records from an older scoringVersion are rescored first (rescore.js).
 *   - Sittings merge by ID. A sitting not stored here is added with its records, unless this
 *     browser already has a different assessment sitting of the same skill in the same window
 *     (one per skill per window): then it is skipped with its records.
 *   - Within a sitting stored here, a record already stored (same ID) is kept, unless the stored
 *     copy is in progress and the file's is complete: then the file's replaces it. A record with a
 *     new ID is added unless an assessment sitting here already has a record of the same step.
 *   - A stored sitting that the merge completes gets its completedAt.
 *
 * @param {object} store
 * @param {string | object} input  file text or parsed object
 * @param {{ registry: { get: Function }, migrations?: object[] }} options
 * @returns {Promise<object>} report: added, updated, unchanged, skipped, rejected, migrations, rescored, rescoreFailed
 * @throws {ImportRefused}
 */
export async function mergeImport(store, input, { registry, migrations = MIGRATIONS }) {
  const { bundle, migrations: applied } = readExportFile(input, { migrations });
  const file = Object.fromEntries(RECORD_TYPES.map((t) => [t, bundle.records[t] || []]));
  const rejected = [];
  for (const t of RECORD_TYPES) {
    file[t] = file[t].filter((r) => {
      const v = validate(t, r);
      if (!v.valid) rejected.push({ type: t, id: r.id || null, reason: v.errors.map((e) => `${e.path} ${e.message}`).join('; ') });
      return v.valid;
    });
  }
  const fileIds = [...new Set(file.participant.map((p) => p.id))];
  if (fileIds.length !== 1) throw new ImportRefused(MESSAGES.noParticipant);
  const pid = fileIds[0];
  const [local] = await store.list('participant');
  if (local && local.id !== pid) throw new ImportRefused(MESSAGES.otherParticipant(pid, local.id));

  const { records: rescoredFile, rescored, failed } = await rescoreRecords(
    { sitting: file.sitting, taskAttempt: file.taskAttempt, selfReport: file.selfReport }, registry, { scoringVersion: SCORING_VERSION });
  Object.assign(file, rescoredFile);

  const here = {
    sitting: new Map((await store.list('sitting')).map((s) => [s.id, s])),
    taskAttempt: new Map((await store.list('taskAttempt')).map((r) => [r.id, r])),
    selfReport: new Map((await store.list('selfReport')).map((r) => [r.id, r])),
  };
  const windows = new Map([...here.sitting.values()].filter((s) => s.mode === 'assessment' && s.participantId === pid).map((s) => [windowKey(s), s.id]));
  const steps = new Set([...here.taskAttempt.values(), ...here.selfReport.values()].map(stepKey));

  const added = { participant: 0, sitting: 0, taskAttempt: 0, selfReport: 0 };
  const updated = { sitting: 0, taskAttempt: 0, selfReport: 0 };
  let unchanged = 0;
  const skipped = [];
  const writes = [];
  const accepted = new Map(); // sittingId -> sitting record as it will be stored

  if (!local) { writes.push(['participant', file.participant[0]]); added.participant = 1; }

  for (const s of file.sitting) {
    if (s.participantId !== pid) { skipped.push({ type: 'sitting', id: s.id, reason: 'belongs to another code' }); continue; }
    const mine = here.sitting.get(s.id);
    if (mine) { accepted.set(s.id, mine); continue; }
    const clash = s.mode === 'assessment' ? windows.get(windowKey(s)) : null;
    if (clash) { skipped.push({ type: 'sitting', id: s.id, reason: `this browser already has an assessment of ${s.skillId} for this sitting window (${clash})` }); continue; }
    if (s.mode === 'assessment') windows.set(windowKey(s), s.id);
    accepted.set(s.id, s);
    writes.push(['sitting', s]);
    added.sitting += 1;
  }

  const touched = new Set();
  for (const type of ['selfReport', 'taskAttempt']) {
    for (const r of file[type]) {
      const sitting = accepted.get(r.sittingId);
      if (!sitting) {
        if (!file.sitting.some((s) => s.id === r.sittingId)) rejected.push({ type, id: r.id, reason: 'its sitting is not in the file' });
        else skipped.push({ type, id: r.id, reason: 'its sitting was skipped' });
        continue;
      }
      const mine = here[type].get(r.id);
      if (mine) {
        if (mine.status === 'in-progress' && r.status === 'complete') {
          writes.push([type, r]); updated[type] += 1; touched.add(r.sittingId);
        } else unchanged += 1;
        continue;
      }
      if (steps.has(stepKey(r)) && sitting.mode === 'assessment') {
        skipped.push({ type, id: r.id, reason: 'this browser already has a different record of the same step in this sitting' });
        continue;
      }
      steps.add(stepKey(r));
      writes.push([type, r]); added[type] += 1; touched.add(r.sittingId);
    }
  }
  for (const s of file.sitting) if (here.sitting.has(s.id) && accepted.has(s.id)) unchanged += 1;

  // A stored sitting that the merge completes is marked complete, as the run view would have.
  const byId = (type) => new Map([...here[type].values(), ...writes.filter(([t]) => t === type).map(([, r]) => r)].map((r) => [r.id, r]));
  const allRecords = [...byId('taskAttempt').values(), ...byId('selfReport').values()];
  for (const id of touched) {
    const s = here.sitting.get(id);
    if (!s || s.completedAt) continue;
    const skill = registry.get(s.skillId);
    if (!skill) continue;
    const mine = allRecords.filter((r) => r.sittingId === id && r.status === 'complete');
    const done = stepsFor(skill, s.mode).every((st) => mine.some((r) => (st.kind === 'selfReport' ? r.type === 'selfReport' : r.taskId === st.id)));
    if (!done) continue;
    const completedAt = mine.map((r) => r.completedAt).sort().at(-1);
    writes.push(['sitting', { ...s, completedAt }]);
    updated.sitting += 1;
  }

  // Order: participant, sittings, then their records, so a partial failure never leaves a record
  // without its sitting. Every save validates the record again.
  const rank = { participant: 0, sitting: 1, selfReport: 2, taskAttempt: 3 };
  for (const [type, r] of writes.sort((a, b) => rank[a[0]] - rank[b[0]])) await store.save(type, r);

  return { participantId: pid, added, updated, unchanged, skipped, rejected, migrations: applied, rescored, rescoreFailed: failed };
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** A plain summary of an import report, for the student. */
export function describeImport(report) {
  const a = report.added;
  const parts = [];
  if (a.sitting) parts.push(plural(a.sitting, 'sitting', 'sittings'));
  if (a.selfReport) parts.push(plural(a.selfReport, 'questionnaire', 'questionnaires'));
  if (a.taskAttempt) parts.push(plural(a.taskAttempt, 'task', 'tasks'));
  const u = report.updated.selfReport + report.updated.taskAttempt;
  const lines = [];
  if (parts.length) lines.push(`Imported: ${parts.join(', ')}.`);
  if (u) lines.push(`${plural(u, 'unfinished step was', 'unfinished steps were')} replaced by the finished version in the file.`);
  if (!parts.length && !u) lines.push('Nothing new was imported: everything in this file is already in this browser.');
  if (report.skipped.length) lines.push(`${plural(report.skipped.length, 'item was', 'items were')} not imported because this browser already has a different version of the same sitting or step.`);
  if (report.rejected.length) lines.push(`${plural(report.rejected.length, 'damaged record was', 'damaged records were')} left out.`);
  if (report.rescored.length) lines.push(`${plural(report.rescored.length, 'result was', 'results were')} recalculated with the current scoring rules.`);
  return lines.join(' ');
}
