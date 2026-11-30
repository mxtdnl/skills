// Cohort import (S13): reads many participants' JSON export files in the coach's browser,
// deduplicates them, rescores them to the current scoringVersion and records each participant's
// consent (b). Rules: docs/COHORT.md, Import. Nothing is stored: the cohort lives in memory only and
// is gone when the page is closed or reloaded; nothing is sent anywhere.
//
// Each file is read with the student import's own checks (readExportFile: format, schema version,
// migration) and every record is validated. A file that fails is refused on its own and reported;
// the other files are still read.

import { RECORD_TYPES, validate } from '../core/schema.js';
import { SCORING_VERSION } from '../core/version.js';
import { readExportFile, ImportRefused } from '../report/merge.js';
import { rescoreRecords } from '../report/rescore.js';

/** An empty cohort. */
export function emptyCohort() {
  return { participants: new Map(), log: [] };
}

const stepKey = (r) => `${r.sittingId}|${r.type}|${r.type === 'selfReport' ? '' : r.taskId}`;
const windowKey = (s) => `${s.skillId}|${s.windowId}`;
const byStart = (a, b) => (a.startedAt === b.startedAt ? a.id.localeCompare(b.id) : a.startedAt.localeCompare(b.startedAt));

/**
 * Read one export file into its participant's parts. Throws ImportRefused with a plain message.
 * @param {string} text
 */
export function readCohortFile(text) {
  const { bundle, migrations } = readExportFile(text);
  const records = Object.fromEntries(RECORD_TYPES.map((t) => [t, bundle.records[t] || []]));
  const rejected = [];
  for (const t of RECORD_TYPES) {
    records[t] = records[t].filter((r) => {
      const v = validate(t, r);
      if (!v.valid) rejected.push({ type: t, id: r.id || null, reason: v.errors.map((e) => `${e.path} ${e.message}`).join('; ') });
      return v.valid;
    });
  }
  const ids = [...new Set(records.participant.map((p) => p.id))];
  if (ids.length !== 1) throw new ImportRefused('This file does not hold exactly one code, so it was not read.');
  const pid = ids[0];
  if (bundle.participantId !== undefined && bundle.participantId !== pid) throw new ImportRefused('This file names one code but holds the records of another, so it was not read.');
  const consent = typeof bundle.evaluationConsent === 'boolean' ? bundle.evaluationConsent : records.participant[0].consent.programmeEvaluation === true;
  return { pid, exportedAt: bundle.exportedAt || null, evaluationConsent: consent, records, rejected, migrations };
}

/**
 * Merge one participant's records from a new file into what is already held for them.
 *   - Records merge by ID. A record held in progress is replaced by a complete copy; otherwise the
 *     copy already held is kept.
 *   - At most one assessment sitting per skill per window, and one record per step in an assessment
 *     sitting (docs/DATA-SCHEMA.md, Windows): a different one is skipped and reported.
 *   - The participant record and the consent come from the file exported last (docs/CONSENT.md,
 *     commitment 4: a change of consent applies to files exported from then on).
 * @returns {{ added: number, replaced: number, duplicate: number, skipped: object[] }}
 */
function mergeInto(entry, file) {
  const out = { added: 0, replaced: 0, duplicate: 0, skipped: [] };
  const later = !entry.exportedAt || (file.exportedAt && file.exportedAt > entry.exportedAt);
  if (later) {
    entry.participant = file.records.participant[0];
    entry.evaluationConsent = file.evaluationConsent;
    entry.exportedAt = file.exportedAt;
  }
  const held = entry.records;
  const sittings = new Map(held.sitting.map((s) => [s.id, s]));
  const windows = new Map(held.sitting.filter((s) => s.mode === 'assessment').map((s) => [windowKey(s), s.id]));
  const accepted = new Set(sittings.keys());
  for (const s of file.records.sitting) {
    if (s.participantId !== entry.pid) { out.skipped.push({ type: 'sitting', id: s.id, reason: 'belongs to another code' }); continue; }
    const mine = sittings.get(s.id);
    if (mine) {
      if (!mine.completedAt && s.completedAt) { held.sitting[held.sitting.indexOf(mine)] = s; sittings.set(s.id, s); out.replaced += 1; } else out.duplicate += 1;
      continue;
    }
    const clash = s.mode === 'assessment' ? windows.get(windowKey(s)) : null;
    if (clash) { out.skipped.push({ type: 'sitting', id: s.id, reason: `another assessment sitting of ${s.skillId} in the same window is already held (${clash})` }); continue; }
    if (s.mode === 'assessment') windows.set(windowKey(s), s.id);
    held.sitting.push(s); sittings.set(s.id, s); accepted.add(s.id); out.added += 1;
  }
  const modeOf = (id) => (sittings.get(id) || {}).mode;
  for (const type of ['selfReport', 'taskAttempt']) {
    const byId = new Map(held[type].map((r) => [r.id, r]));
    const steps = new Set([...held.selfReport, ...held.taskAttempt].map(stepKey));
    for (const r of file.records[type]) {
      if (!accepted.has(r.sittingId)) { out.skipped.push({ type, id: r.id, reason: 'its sitting is not held' }); continue; }
      const mine = byId.get(r.id);
      if (mine) {
        if (mine.status === 'in-progress' && r.status === 'complete') { held[type][held[type].indexOf(mine)] = r; byId.set(r.id, r); out.replaced += 1; } else out.duplicate += 1;
        continue;
      }
      if (modeOf(r.sittingId) === 'assessment' && steps.has(stepKey(r))) { out.skipped.push({ type, id: r.id, reason: 'a different record of the same step in this sitting is already held' }); continue; }
      steps.add(stepKey(r));
      held[type].push(r); byId.set(r.id, r); out.added += 1;
    }
  }
  return out;
}

/**
 * Add files to a cohort. Returns a new cohort; the one passed in is not changed.
 * @param {{ participants: Map, log: object[] }} cohort
 * @param {{ name: string, text: string }[]} files
 * @param {{ registry: { get: Function } }} options
 * @returns {Promise<{ cohort: object, report: object }>}
 *   report: { files: [{ name, status: 'read' | 'refused' | 'duplicate', participantId?, message?, added?, replaced?, skipped?, rejected?, migrations? }],
 *             rescored, rescoreFailed }
 */
export async function addFiles(cohort, files, { registry }) {
  const participants = new Map([...cohort.participants].map(([k, v]) => [k, structuredClone(v)]));
  const report = { files: [], rescored: 0, rescoreFailed: [] };
  const touched = new Set();
  for (const f of files) {
    let file;
    try {
      file = readCohortFile(f.text);
    } catch (e) {
      report.files.push({ name: f.name, status: 'refused', message: e instanceof ImportRefused ? e.message : `This file could not be read: ${e.message}` });
      continue;
    }
    let entry = participants.get(file.pid);
    if (!entry) {
      entry = { pid: file.pid, participant: null, evaluationConsent: false, exportedAt: null, files: [], records: { sitting: [], taskAttempt: [], selfReport: [] } };
      participants.set(file.pid, entry);
    }
    const res = mergeInto(entry, file);
    entry.files.push(f.name);
    touched.add(file.pid);
    const nothingNew = res.added === 0 && res.replaced === 0;
    report.files.push({
      name: f.name, status: nothingNew && entry.files.length > 1 ? 'duplicate' : 'read', participantId: file.pid,
      added: res.added, replaced: res.replaced, skipped: res.skipped, rejected: file.rejected, migrations: file.migrations,
    });
  }
  // Rescore every complete record that is not on the current scoring rules (audit D-6).
  for (const pid of touched) {
    const entry = participants.get(pid);
    const { records, rescored, failed } = await rescoreRecords(entry.records, registry, { scoringVersion: SCORING_VERSION });
    entry.records = records;
    for (const t of ['sitting', 'taskAttempt', 'selfReport']) entry.records[t].sort(byStart);
    report.rescored += rescored.length;
    report.rescoreFailed.push(...failed.map((x) => ({ ...x, participantId: pid })));
  }
  return { cohort: { participants, log: [...cohort.log, report] }, report };
}

/**
 * Remove one participant's records from the cohort, for a student who withdraws (docs/CONSENT.md,
 * commitment 3). Returns a new cohort.
 */
export function removeParticipant(cohort, pid) {
  const participants = new Map(cohort.participants);
  participants.delete(pid);
  return { participants, log: cohort.log };
}

/** Participants with consent (b) in their latest file: the only data used in programme analyses. */
export function evaluationSet(cohort) {
  return [...cohort.participants.values()].filter((p) => p.evaluationConsent === true).sort((a, b) => a.pid.localeCompare(b.pid));
}

/** Every participant the coach imported, consented or not, for individual drill-down. */
export function allParticipants(cohort) {
  return [...cohort.participants.values()].sort((a, b) => a.pid.localeCompare(b.pid));
}

/** A participant's records as an export bundle, so the export's CSV row builders can be reused. */
export function bundleOf(entry) {
  return {
    participantId: entry.pid,
    evaluationConsent: entry.evaluationConsent,
    records: { participant: [entry.participant], sitting: entry.records.sitting, taskAttempt: entry.records.taskAttempt, selfReport: entry.records.selfReport },
  };
}
