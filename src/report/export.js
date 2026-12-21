// Data export (S12): the JSON file of one participant's complete record, and the two long-format
// CSV files, responses.csv and scores.csv. Formats: docs/DATA-SCHEMA.md, Export formats.
//
// The JSON file is validated before it is offered for download, twice: against the JSON Schema
// document (docs/data-schema.json, as toJsonSchema() generates it; tests/schema.test.mjs keeps
// the two identical) and record by record with validate(), which adds the cross-field rules.
//
// evaluationConsent (CONSENT.md, commitment 4): every file carries the participant's consent (b)
// as it stands at export, at the top of the JSON file and on every CSV row. The coach view (S13)
// uses only data where it is true.

import { SCHEMA_VERSION, APP_VERSION, SCORING_VERSION } from '../core/version.js';
import { RECORD_TYPES, EXPORT_FORMAT, validate, toJsonSchema } from '../core/schema.js';
import { validateJson } from '../core/json-schema.js';
import { SELF_REPORT_STEP } from '../skills/registry.js';
import { stepDef } from './rescore.js';
import { toCsv } from './csv.js';
import { itemScale } from '../skills/common/self-report-score.js';

export const RESPONSE_COLUMNS = Object.freeze(['participantId', 'sittingId', 'mode', 'formId', 'seed', 'skillId', 'taskId', 'itemId', 'itemStatus',
  'response', 'correct', 'rtMs', 'shownAt', 'scoringVersion', 'appVersion', 'evaluationConsent',
  // S18 (D-72): the scale the item was shown on, self-report rows only.
  'responseScale']);
export const SCORE_COLUMNS = Object.freeze(['participantId', 'sittingId', 'mode', 'formId', 'skillId', 'measure', 'facet', 'value', 'scale',
  'scoringVersion', 'evaluationConsent',
  // S18 (D-72): the participant's response-scale arm, self-report rows only.
  'scaleArm']);
export const SITTING_COLUMNS = Object.freeze(['participantId', 'sittingId', 'skillId', 'mode', 'windowId', 'programmeCode', 'window', 'formId', 'seed',
  'startedAt', 'completedAt', 'appVersion', 'scoringVersion', 'englishFirstLanguage', 'evaluationConsent',
  // S16 (D-69): practice before a programme sitting; docs/DATA-SCHEMA.md, sittings.csv.
  'practiceRecorded', 'practiceAttempts', 'practiceCompleted', 'practiceActiveMs', 'practiceByTask']);

/**
 * The practice exposure columns of one sitting (S16). Empty for sittings that are not programme
 * sittings; practiceRecorded false (and the rest empty) for a programme sitting with no record
 * (migrated from schema 6). practiceByTask lists every practice task of the skill as
 * taskId:attempts:completed:activeMs, separated by semicolons, with activeMs empty when unknown;
 * practiceActiveMs is empty when any task's is.
 */
export function practiceColumns(s) {
  const none = { practiceRecorded: null, practiceAttempts: null, practiceCompleted: null, practiceActiveMs: null, practiceByTask: null };
  if (!s.programme) return none;
  const x = s.practiceExposure;
  if (!x || !Array.isArray(x.tasks)) return { ...none, practiceRecorded: false };
  const total = (k) => x.tasks.reduce((t, e) => t + e[k], 0);
  return {
    practiceRecorded: true,
    practiceAttempts: total('attempts'),
    practiceCompleted: total('completed'),
    practiceActiveMs: x.tasks.every((e) => typeof e.activeMs === 'number') ? total('activeMs') : null,
    practiceByTask: x.tasks.map((e) => `${e.taskId}:${e.attempts}:${e.completed}:${typeof e.activeMs === 'number' ? e.activeMs : ''}`).join(';'),
  };
}

/**
 * Parse a practiceByTask cell back into entries (the pilot analysis, analysis/lib/data.js).
 * @param {string | null} cell
 * @returns {{ taskId: string, attempts: number, completed: number, activeMs: number | null }[]}
 */
export function parsePracticeByTask(cell) {
  if (cell === null || cell === undefined || cell === '') return [];
  return String(cell).split(';').map((part) => {
    const [taskId, attempts, completed, activeMs] = part.split(':');
    return { taskId, attempts: Number(attempts), completed: Number(completed), activeMs: activeMs === '' || activeMs === undefined ? null : Number(activeMs) };
  });
}

const byStart = (a, b) => (a.startedAt === b.startedAt ? a.id.localeCompare(b.id) : a.startedAt.localeCompare(b.startedAt));

/**
 * The export file for the participant stored in this browser: their participant record and every
 * sitting, task attempt and self-report that belongs to them (in progress or complete), in the
 * order they were started.
 * @param {object} store  storage adapter
 * @param {{ now?: () => number }} [options]
 * @returns {Promise<object>} export bundle
 */
export async function buildExport(store, { now = () => Date.now() } = {}) {
  const [participants, sittings, attempts, selfReports] = await Promise.all(RECORD_TYPES.map((t) => store.list(t)));
  const participant = participants[0];
  if (!participant) throw new RangeError('There is nothing to export yet: this browser has no code set up.');
  const mine = sittings.filter((s) => s.participantId === participant.id).sort(byStart);
  const ids = new Set(mine.map((s) => s.id));
  return {
    format: EXPORT_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    appVersion: APP_VERSION,
    scoringVersion: SCORING_VERSION,
    exportedAt: new Date(now()).toISOString(),
    participantId: participant.id,
    evaluationConsent: participant.consent.programmeEvaluation === true,
    records: {
      participant: [participant],
      sitting: mine,
      taskAttempt: attempts.filter((a) => ids.has(a.sittingId)).sort(byStart),
      selfReport: selfReports.filter((r) => ids.has(r.sittingId)).sort(byStart),
    },
  };
}

/**
 * Check an export file before download. Empty means valid.
 * @param {object} bundle
 * @param {object} [jsonSchema]  the schema document; defaults to toJsonSchema() (= docs/data-schema.json)
 * @returns {string[]}
 */
export function validateExport(bundle, jsonSchema = toJsonSchema()) {
  const errs = validateJson(jsonSchema, bundle, '#/$defs/exportBundle').errors.map((e) => `${e.path} ${e.message}`);
  if (errs.length) return errs;
  for (const type of RECORD_TYPES) {
    for (const r of bundle.records[type]) {
      const v = validate(type, r);
      if (!v.valid) errs.push(...v.errors.map((e) => `${type} ${r.id}: ${e.path} ${e.message}`));
    }
  }
  const [p, ...more] = bundle.records.participant;
  if (!p || more.length) errs.push('records.participant: must hold exactly one participant');
  else {
    if (p.id !== bundle.participantId) errs.push('participantId: does not match the participant record');
    if (bundle.evaluationConsent !== (p.consent.programmeEvaluation === true)) errs.push('evaluationConsent: does not match consent.programmeEvaluation');
  }
  const ids = new Set();
  for (const s of bundle.records.sitting) {
    if (s.participantId !== bundle.participantId) errs.push(`sitting ${s.id}: belongs to another participant`);
    ids.add(s.id);
  }
  for (const type of ['taskAttempt', 'selfReport']) {
    for (const r of bundle.records[type]) if (!ids.has(r.sittingId)) errs.push(`${type} ${r.id}: its sitting is not in the file`);
  }
  for (const type of RECORD_TYPES) {
    const seen = new Set();
    for (const r of bundle.records[type]) {
      if (seen.has(r.id)) errs.push(`${type} ${r.id}: appears twice`);
      seen.add(r.id);
    }
  }
  return errs;
}

/**
 * skills5c-<participantId>-<YYYY-MM-DD>.json, or -responses.csv / -scores.csv. The date is the
 * local calendar date of the export.
 * @param {string} participantId
 * @param {Date} date
 * @param {'json' | 'responses' | 'scores'} [kind]
 */
export function exportFilename(participantId, date, kind = 'json') {
  const pad = (n) => String(n).padStart(2, '0');
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const base = `skills5c-${participantId}-${day}`;
  return kind === 'json' ? `${base}.json` : `${base}-${kind}.csv`;
}

/** Every item of a content module by ID, from every pool, for item status. */
function itemIndex(content) {
  const map = new Map();
  for (const pool of ['formA', 'formB', 'practice', 'retrospective', 'retired']) for (const it of content[pool] || []) map.set(it.id, it);
  return map;
}

async function contentIndex(def, cache) {
  if (!cache.has(def)) {
    try {
      cache.set(def, itemIndex(await def.loadContent()));
    } catch {
      cache.set(def, new Map());
    }
  }
  return cache.get(def);
}

const completeRecords = (bundle) => [
  ...bundle.records.selfReport.filter((r) => r.status === 'complete'),
  ...bundle.records.taskAttempt.filter((r) => r.status === 'complete'),
];

function ordered(bundle) {
  const order = new Map(bundle.records.sitting.map((s, i) => [s.id, i]));
  return completeRecords(bundle).sort((a, b) => (order.get(a.sittingId) - order.get(b.sittingId)) || byStart(a, b));
}

/**
 * responses.csv rows: one per recorded item response of every complete task attempt and
 * self-report, in the order recorded. In-progress records are in the JSON file only.
 * @param {object} bundle   export bundle
 * @param {{ get: (id: string) => object | undefined }} registry
 */
export async function responseRows(bundle, registry) {
  const sittings = new Map(bundle.records.sitting.map((s) => [s.id, s]));
  const cache = new Map();
  const rows = [];
  for (const r of ordered(bundle)) {
    const s = sittings.get(r.sittingId);
    const def = stepDef(registry.get(r.skillId), r);
    const items = def ? await contentIndex(def, cache) : new Map();
    const list = r.type === 'selfReport' ? r.responses : r.itemResponses;
    for (const x of list) {
      const item = items.get(x.itemId);
      const correct = item && def && typeof def.itemCorrect === 'function' ? def.itemCorrect(item, x.response) : null;
      rows.push({
        participantId: bundle.participantId,
        sittingId: s.id,
        mode: s.mode,
        formId: s.formId,
        seed: s.seed,
        skillId: r.skillId,
        taskId: r.type === 'selfReport' ? SELF_REPORT_STEP : r.taskId,
        itemId: x.itemId,
        itemStatus: item ? item.status : 'unknown',
        response: x.response === null ? null : JSON.stringify(x.response),
        correct: typeof correct === 'boolean' ? correct : null,
        rtMs: x.rtMs,
        shownAt: x.shownAt,
        scoringVersion: r.scoringVersion,
        appVersion: s.appVersion,
        evaluationConsent: bundle.evaluationConsent,
        responseScale: r.type === 'selfReport' ? itemScale(item, r.responseScale) : null,
      });
    }
  }
  return rows;
}

/** The scale of a task's score field, from its results definition (src/skills/<skill>/report.js). */
function scaleOf(ind) {
  if (!ind) return null;
  if (ind.kind === 'mean') return `mean ${ind.min}-${ind.max}`;
  if (ind.kind === 'ratio') return `ratio of ${ind.of}`;
  return ind.kind;
}

/**
 * scores.csv rows: one per stored score value of every complete task attempt and self-report.
 * A value that is null (not computed, or not enough answers) is written as an empty cell, never
 * as zero. See docs/DATA-SCHEMA.md for measure names and scales.
 */
export function scoreRows(bundle, registry) {
  const sittings = new Map(bundle.records.sitting.map((s) => [s.id, s]));
  const rows = [];
  for (const r of ordered(bundle)) {
    const s = sittings.get(r.sittingId);
    const skill = registry.get(r.skillId);
    const facets = new Set((skill ? skill.facets : []).map((f) => f.code));
    const row = (measure, facet, value, scale) => rows.push({
      participantId: bundle.participantId, sittingId: s.id, mode: s.mode, formId: s.formId, skillId: r.skillId,
      measure, facet: facet || null, value: value === undefined ? null : value, scale: scale || null,
      scoringVersion: r.scoringVersion, evaluationConsent: bundle.evaluationConsent,
      scaleArm: r.type === 'selfReport' ? r.responseScale : null,
    });
    if (r.type === 'selfReport') {
      const step = SELF_REPORT_STEP;
      const entries = r.score && typeof r.score === 'object' ? Object.entries(r.score) : [['score', r.score]];
      for (const [k, v] of entries) row(`${step}.${k}`, facets.has(k) ? k : null, v, 'mean 1-5');
      for (const [k, v] of Object.entries(r.retrospective || {})) row(`${step}.retrospective.${k}`, facets.has(k) ? k : null, v, 'mean 1-5');
      for (const [k, v] of Object.entries(r.quality || {})) row(`${step}.quality.${k}`, null, v, 'indicator');
      if (typeof r.activeMs === 'number') row(`${step}.activeMs`, null, r.activeMs, 'ms');
      continue;
    }
    const task = skill ? skill.tasks.find((t) => t.id === r.taskId) : null;
    const inds = new Map(((task && task.report && task.report.indicators) || []).map((i) => [i.key, i]));
    row(`${r.taskId}.rawScore`, null, r.rawScore, 'raw');
    const entries = r.score && typeof r.score === 'object' ? Object.entries(r.score) : [['score', r.score]];
    for (const [k, v] of entries) {
      const ind = inds.get(k);
      row(`${r.taskId}.${k}`, facets.has(k) ? k : ind && ind.facet, v, scaleOf(ind));
    }
    // Multi-stimulus tasks (S20): each stimulus's score and its position in the order shown, for the
    // generalisability analysis (analysis/lib/gstudy.js). Scale "stimulus": not a measure of its own.
    for (const st of Array.isArray(r.stimulusScores) ? r.stimulusScores : []) {
      const base = `${r.taskId}.stimulus.${st.itemId}`;
      row(`${base}.position`, null, st.position, 'stimulus');
      const per = st.score && typeof st.score === 'object' ? Object.entries(st.score) : [['score', st.score]];
      for (const [k, v] of per) {
        const ind = inds.get(k);
        row(`${base}.${k}`, facets.has(k) ? k : ind && ind.facet, v, 'stimulus');
      }
    }
    if (typeof r.coachScorable === 'boolean') row(`${r.taskId}.coachScorable`, null, r.coachScorable, 'flag');
    if (Number.isInteger(r.unchangedRewrites)) row(`${r.taskId}.unchangedRewrites`, null, r.unchangedRewrites, 'indicator');
    if (typeof r.activeMs === 'number') row(`${r.taskId}.activeMs`, null, r.activeMs, 'ms');
    // Timed tasks: time added with "Add 1 minute", so analyses can flag extended attempts (D-21).
    if (r.timing && typeof r.timing.extendedMs === 'number') row(`${r.taskId}.extendedMs`, null, r.timing.extendedMs, 'ms');
  }
  return rows;
}

/**
 * sittings.csv rows (S15): one per sitting, in the order started, with the programme window and
 * the participant's language background, which the other two files do not carry. The pilot
 * analysis (analysis/) joins them to responses.csv and scores.csv by sittingId. The language
 * answer is written only when the participant agreed to the language question; otherwise empty.
 */
export function sittingRows(bundle) {
  const p = bundle.records.participant[0];
  const language = p && p.consent && p.consent.languageBackground && p.languageBackground ? p.languageBackground.englishFirstLanguage : null;
  return bundle.records.sitting.map((s) => ({
    participantId: bundle.participantId,
    sittingId: s.id,
    skillId: s.skillId,
    mode: s.mode,
    windowId: s.windowId,
    programmeCode: s.programme ? s.programme.code : null,
    window: s.programme ? s.programme.window : null,
    formId: s.formId,
    seed: s.seed,
    startedAt: s.startedAt,
    completedAt: s.completedAt,
    appVersion: s.appVersion,
    scoringVersion: s.scoringVersion,
    englishFirstLanguage: language,
    evaluationConsent: bundle.evaluationConsent,
    ...practiceColumns(s),
  }));
}

/** sittings.csv as text (UTF-8 with BOM, RFC 4180). */
export function sittingsCsv(bundle) {
  return toCsv(SITTING_COLUMNS, sittingRows(bundle));
}

/** responses.csv as text (UTF-8 with BOM, RFC 4180). */
export async function responsesCsv(bundle, registry) {
  return toCsv(RESPONSE_COLUMNS, await responseRows(bundle, registry));
}

/** scores.csv as text (UTF-8 with BOM, RFC 4180). */
export function scoresCsv(bundle, registry) {
  return toCsv(SCORE_COLUMNS, scoreRows(bundle, registry));
}
