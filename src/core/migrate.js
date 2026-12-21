// Versioned migrations for stored and exported data.
//
// Data moves between schema versions as a bundle: { schemaVersion, records: { <type>: [...] } },
// the same shape exportAll() produces (store.js). A migration takes a bundle at version `from`
// and returns a new bundle at `from + 1`. Migrations never mutate their input and never drop raw
// responses, so scores can always be recomputed (audit D-6).
//
// Adding schema version N + 1:
//   1. Bump SCHEMA_VERSION in version.js (this also moves the storage prefix to skills5c:v<N+1>:).
//   2. Append { from: N, to: N + 1, describe, migrate } to MIGRATIONS below.
//   3. Add a test with a real version-N bundle in tests/migrate.test.mjs.
//   4. Document the change in docs/DATA-SCHEMA.md (Migrations) and docs/CHANGELOG.md.
//
// On start-up the local adapter calls migrateStoredNamespaces() to bring older namespaces forward.

import { SCHEMA_VERSION } from './version.js';

/**
 * @typedef {object} Bundle
 * @property {number} schemaVersion
 * @property {Object<string, object[]>} records
 */

/**
 * @typedef {object} Migration
 * @property {number} from
 * @property {number} to
 * @property {string} describe
 * @property {(bundle: Bundle) => Bundle} migrate
 */

const EPOCH = '1970-01-01T00:00:00.000Z';

/**
 * Version 1 to 2 (S5): consent.toolUse; sitting.skillId, windowId and programme; status and
 * timestamps on task attempts and self-reports. Version 1 data could be made only by the S3
 * developer harness, so the defaults below describe what that harness did:
 *   - consent.toolUse is true: a v1 participant record existed only once the tool was in use;
 *   - sitting.skillId is taken from the sitting's attempts or self-reports, or "_unknown";
 *   - sitting.windowId is "self" for assessment sittings and null for practice; programme null;
 *   - v1 attempts and self-reports were saved only on completion, so status is "complete";
 *     startedAt and completedAt are the first item's shownAt (else the sitting's startedAt,
 *     else the Unix epoch, marking an unknown time), and updatedAt equals completedAt.
 * @param {Bundle} b
 * @returns {Bundle}
 */
function v1to2(b) {
  const r = b.records || {};
  const sittings = r.sitting || [];
  const attempts = r.taskAttempt || [];
  const selfReports = r.selfReport || [];
  const skillOf = new Map();
  for (const a of [...attempts, ...selfReports]) if (a && !skillOf.has(a.sittingId)) skillOf.set(a.sittingId, a.skillId);
  const sittingStart = new Map(sittings.map((s) => [s.id, s.startedAt]));
  const progress = (rec, responses) => {
    const first = (responses || []).map((x) => x && x.shownAt).filter(Boolean).sort()[0];
    const t = first || sittingStart.get(rec.sittingId) || EPOCH;
    return { ...rec, status: 'complete', startedAt: t, updatedAt: t, completedAt: t };
  };
  const records = { ...r };
  if (r.participant) records.participant = r.participant.map((p) => ({ ...p, consent: { ...p.consent, toolUse: true } }));
  if (r.sitting) {
    records.sitting = sittings.map((s) => ({
      ...s,
      skillId: skillOf.get(s.id) || '_unknown',
      windowId: s.mode === 'assessment' ? 'self' : null,
      programme: null,
    }));
  }
  if (r.taskAttempt) records.taskAttempt = attempts.map((a) => progress(a, a.itemResponses));
  if (r.selfReport) records.selfReport = selfReports.map((a) => progress(a, a.responses));
  return { ...b, schemaVersion: 2, records };
}

/**
 * Version 2 to 3 (S6): self-reports may carry `retrospective` and `quality`, both optional and
 * set only by the self-report scoring introduced with scoringVersion 1.0.0-draft. Version 2
 * records have neither and need no change; their scores (stub scoring, 0.3.0) are kept as they
 * are and can be re-scored from their raw responses.
 * @param {Bundle} b
 * @returns {Bundle}
 */
function v2to3(b) {
  return { ...b, schemaVersion: 3, records: { ...(b.records || {}) } };
}

/**
 * Version 3 to 4 (S9): task attempts may carry `coachScorable`, optional and set only on
 * completion of a task with no automated score (the communication rewrite, scoringVersion
 * 1.3.0-draft). Version 3 records have no such task and need no change.
 * @param {Bundle} b
 * @returns {Bundle}
 */
function v3to4(b) {
  return { ...b, schemaVersion: 4, records: { ...(b.records || {}) } };
}

/**
 * Version 4 to 5 (S14): task attempts and self-reports may carry `activeMs`, optional, the
 * active time on the step recorded by the runner from schema 5 on. Version 4 records have no
 * such field and are not given one: their active time is unknown, not zero.
 * @param {Bundle} b
 * @returns {Bundle}
 */
function v4to5(b) {
  return { ...b, schemaVersion: 5, records: { ...(b.records || {}) } };
}

/**
 * Version 5 to 6 (D-2, decided 2026-12-17): a programme sitting records `programme.end`, true
 * when the sitting is at the end of the programme (a coach's code ending in E, for example
 * SEP26-2E). Before version 6 the end was inferred from an even window, so version 5 programme
 * sittings get `end: true` at an even window and `false` otherwise, which keeps every stored
 * sitting's meaning; the code itself is not changed.
 * @param {Bundle} b
 * @returns {Bundle}
 */
function v5to6(b) {
  const r = b.records || {};
  const records = { ...r };
  if (r.sitting) {
    records.sitting = r.sitting.map((s) => (s && s.programme && typeof s.programme === 'object' && s.programme.end === undefined
      ? { ...s, programme: { ...s.programme, end: s.programme.window % 2 === 0 } }
      : s));
  }
  return { ...b, schemaVersion: 6, records };
}

/**
 * Version 6 to 7 (S16, D-69): a programme sitting records `practiceExposure`, the practice task
 * attempts made before it. Version 6 programme sittings get `practiceExposure: null`: not
 * recorded, which is not the same as no practice. It is not reconstructed from the stored
 * practice records, because a migrated bundle cannot tell which practice tasks the skill had at
 * the time, and a reconstruction would be mistaken for a snapshot. Other sittings are unchanged.
 * @param {Bundle} b
 * @returns {Bundle}
 */
function v6to7(b) {
  const r = b.records || {};
  const records = { ...r };
  if (r.sitting) {
    records.sitting = r.sitting.map((s) => (s && s.programme && typeof s.programme === 'object' && s.practiceExposure === undefined
      ? { ...s, practiceExposure: null }
      : s));
  }
  return { ...b, schemaVersion: 7, records };
}

/**
 * Version 7 to 8 (S18, D-72): every self-report records its response-scale arm, `responseScale`.
 * Every self-report before version 8 was shown on the agreement scale alone, so each gets
 * `responseScale: "agreement"`: a fact about what was shown, not a reconstruction. In-progress
 * self-reports resume on the agreement scale. Other records are unchanged.
 * @param {Bundle} b
 * @returns {Bundle}
 */
function v7to8(b) {
  const r = b.records || {};
  const records = { ...r };
  if (r.selfReport) {
    records.selfReport = r.selfReport.map((x) => (x && x.responseScale === undefined ? { ...x, responseScale: 'agreement' } : x));
  }
  return { ...b, schemaVersion: 8, records };
}

/**
 * Version 8 to 9 (S20): optional stimulusOrder, timings and stimulusScores on task attempts, and
 * an optional key on a timer snapshot. Existing records were answered on one-stimulus forms and
 * keep no such fields: nothing changes but the version.
 * @param {Bundle} b
 * @returns {Bundle}
 */
function v8to9(b) {
  return { ...b, schemaVersion: 9, records: { ...(b.records || {}) } };
}

/**
 * The real migration chain.
 * @type {Migration[]}
 */
export const MIGRATIONS = [
  { from: 1, to: 2, describe: 'consent.toolUse; sitting skillId, windowId, programme; attempt status and timestamps', migrate: v1to2 },
  { from: 2, to: 3, describe: 'optional retrospective and quality on self-reports; no change to existing records', migrate: v2to3 },
  { from: 3, to: 4, describe: 'optional coachScorable on task attempts; no change to existing records', migrate: v3to4 },
  { from: 4, to: 5, describe: 'optional activeMs on task attempts and self-reports; no change to existing records', migrate: v4to5 },
  { from: 5, to: 6, describe: 'programme.end on programme sittings, true at an even window as before', migrate: v5to6 },
  { from: 6, to: 7, describe: 'practiceExposure on programme sittings, null (not recorded) for existing ones', migrate: v6to7 },
  { from: 7, to: 8, describe: 'responseScale on self-reports, "agreement" for existing ones', migrate: v7to8 },
  { from: 8, to: 9, describe: 'optional stimulusOrder, timings and stimulusScores on task attempts; no change to existing records', migrate: v8to9 },
];

/**
 * Bring a bundle up to `target` by applying migrations in order.
 * @param {Bundle} bundle
 * @param {{ migrations?: Migration[], target?: number }} [options]
 * @returns {{ bundle: Bundle, applied: string[] }}
 */
export function migrate(bundle, { migrations = MIGRATIONS, target = SCHEMA_VERSION } = {}) {
  if (!bundle || typeof bundle !== 'object' || !Number.isInteger(bundle.schemaVersion)) {
    throw new TypeError('migrate: bundle must have an integer schemaVersion');
  }
  if (bundle.schemaVersion > target) {
    throw new RangeError(`migrate: data is schema version ${bundle.schemaVersion}, newer than this build (${target}). Update the tool before importing it.`);
  }
  let current = structuredClone(bundle);
  const applied = [];
  while (current.schemaVersion < target) {
    const step = migrations.find((m) => m.from === current.schemaVersion);
    if (!step) throw new RangeError(`migrate: no migration from schema version ${current.schemaVersion}`);
    if (step.to !== step.from + 1) throw new RangeError(`migrate: migration ${step.from} to ${step.to} must advance by one version`);
    const next = step.migrate(structuredClone(current));
    if (!next || next.schemaVersion !== step.to) {
      throw new Error(`migrate: migration ${step.from} to ${step.to} did not set schemaVersion ${step.to}`);
    }
    for (const list of Object.values(next.records || {})) {
      for (const r of list) r.schemaVersion = step.to;
    }
    applied.push(`${step.from}->${step.to}: ${step.describe}`);
    current = next;
  }
  return { bundle: current, applied };
}
