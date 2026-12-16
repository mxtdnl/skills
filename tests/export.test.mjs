// Export, import and rescore (S12): JSON export validated against docs/data-schema.json, the
// round trip, merging without duplicates, refusals, migration from the oldest schema version,
// CSV quoting and columns, evaluationConsent, and rescore stability.

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { MemoryAdapter } from '../src/core/store.js';
import { SCHEMA_VERSION, SCORING_VERSION } from '../src/core/version.js';
import { toJsonSchema, validate } from '../src/core/schema.js';
import { validateJson } from '../src/core/json-schema.js';
import { buildExport, validateExport, exportFilename, responseRows, scoreRows, responsesCsv, scoresCsv, RESPONSE_COLUMNS, SCORE_COLUMNS } from '../src/report/export.js';
import { mergeImport, readExportFile, describeImport, ImportRefused, MESSAGES, knownSchemaVersions } from '../src/report/merge.js';
import { rescoreRecords, rescoreRecord } from '../src/report/rescore.js';
import { csvCell, toCsv, parseCsv, parseCsvObjects, BOM } from '../src/report/csv.js';
import { buildStore, snapshot, registry as loadRegistry, participant, PID, OTHER_PID, REWRITE_TEXT } from './export-fixture.mjs';

const root = new URL('../', import.meta.url);
const SCHEMA_DOC = JSON.parse(readFileSync(fileURLToPath(new URL('docs/data-schema.json', root)), 'utf8'));
const NOW = () => Date.parse('2027-06-08T10:00:00.000Z');

let reg;
let fx;
before(async () => {
  reg = await loadRegistry();
  fx = await buildStore({ reg });
});

const fileOf = async (store) => JSON.stringify(await buildExport(store, { now: NOW }));
const empty = async () => new MemoryAdapter();

// ---------------------------------------------------------------------------
// JSON export

test('the export holds the complete participant record and passes docs/data-schema.json', async () => {
  const b = await buildExport(fx.store, { now: NOW });
  assert.equal(b.format, 'skills5c-export');
  assert.equal(b.schemaVersion, SCHEMA_VERSION);
  assert.equal(b.scoringVersion, SCORING_VERSION);
  assert.equal(b.participantId, PID);
  assert.equal(b.evaluationConsent, true);
  const all = await snapshot(fx.store);
  for (const t of ['participant', 'sitting', 'taskAttempt', 'selfReport']) assert.equal(b.records[t].length, all[t].length, t);
  // Item-level responses and timings are kept, raw.
  const a = b.records.taskAttempt.find((r) => r.taskId === 'cr-t1');
  assert.ok(a.itemResponses.length >= 2 && a.itemResponses.every((x) => typeof x.rtMs === 'number' && x.shownAt));
  // Against the schema document on disk, not only the in-memory one.
  assert.deepEqual(validateJson(SCHEMA_DOC, b, '#/$defs/exportBundle').errors, []);
  assert.deepEqual(validateExport(b, SCHEMA_DOC), []);
  assert.deepEqual(validateExport(b), []);
});

test('docs/data-schema.json describes the export file', () => {
  assert.deepEqual(SCHEMA_DOC.$defs.exportBundle, toJsonSchema().$defs.exportBundle);
  assert.deepEqual(SCHEMA_DOC.$defs.exportBundle.required, ['format', 'schemaVersion', 'appVersion', 'scoringVersion', 'exportedAt', 'participantId', 'evaluationConsent', 'records']);
});

test('validateExport catches a broken file before download', async () => {
  const b = await buildExport(fx.store, { now: NOW });
  const bad = (f) => { const c = structuredClone(b); f(c); return validateExport(c, SCHEMA_DOC); };
  assert.match(bad((c) => { delete c.evaluationConsent; }).join(), /evaluationConsent is required/);
  assert.match(bad((c) => { c.name = 'Ann'; }).join(), /name is not an allowed field/);
  assert.match(bad((c) => { c.records.taskAttempt[0].itemResponses[0].shownAt = 'yesterday'; }).join(), /date-time/);
  assert.match(bad((c) => { c.evaluationConsent = !c.evaluationConsent; }).join(), /does not match consent.programmeEvaluation/);
  assert.match(bad((c) => { c.records.taskAttempt[0].sittingId = 'S-0000000000000000'; }).join(), /its sitting is not in the file/);
  assert.match(bad((c) => { c.records.sitting[0].completedAt = '2000-01-01T00:00:00.000Z'; }).join(), /before startedAt/); // cross-field rule
  assert.match(bad((c) => { c.records.selfReport.push(c.records.selfReport[0]); }).join(), /appears twice/);
});

test('the JSON Schema validator fails loudly on keywords it does not support', () => {
  assert.throws(() => validateJson({ type: 'string', minLength: 1 }, 'x'), /unsupported keyword "minLength"/);
  assert.equal(validateJson({ oneOf: [{ type: 'string' }, { type: 'integer' }] }, 3).valid, true);
  assert.equal(validateJson({ oneOf: [{ type: 'number' }, { type: 'integer' }] }, 3).valid, false);
});

test('filenames are skills5c-<participantId>-<YYYY-MM-DD>', () => {
  const d = new Date(2027, 5, 8, 23, 30);
  assert.equal(exportFilename(PID, d), `skills5c-${PID}-2027-06-08.json`);
  assert.equal(exportFilename(PID, d, 'responses'), `skills5c-${PID}-2027-06-08-responses.csv`);
  assert.equal(exportFilename(PID, d, 'scores'), `skills5c-${PID}-2027-06-08-scores.csv`);
});

test('nothing to export without a participant', async () => {
  await assert.rejects(buildExport(await empty()), /nothing to export/);
});

// ---------------------------------------------------------------------------
// Import: round trip and merge

test('round trip: export, import into an empty browser, identical state', async () => {
  const text = await fileOf(fx.store);
  const target = await empty();
  const report = await mergeImport(target, text, { registry: reg });
  const a = await snapshot(fx.store);
  assert.deepEqual(await snapshot(target), a);
  assert.deepEqual(report.added, { participant: 1, sitting: a.sitting.length, taskAttempt: a.taskAttempt.length, selfReport: a.selfReport.length });
  assert.deepEqual(report.skipped, []);
  assert.deepEqual(report.rejected, []);
  assert.deepEqual(report.rescored, []); // same scoring version: nothing to rescore
  // And the re-exported file is the same file.
  assert.equal(await fileOf(target), text);
});

test('importing a file twice adds nothing and changes nothing', async () => {
  const text = await fileOf(fx.store);
  const target = await empty();
  await mergeImport(target, text, { registry: reg });
  const before1 = await snapshot(target);
  const r = await mergeImport(target, text, { registry: reg });
  assert.deepEqual(r.added, { participant: 0, sitting: 0, taskAttempt: 0, selfReport: 0 });
  assert.equal(r.unchanged, before1.sitting.length + before1.taskAttempt.length + before1.selfReport.length);
  assert.deepEqual(await snapshot(target), before1);
  assert.match(describeImport(r), /Nothing new was imported/);
});

test('merge by sitting ID: only what is missing is added, and the report says what', async () => {
  const full = await buildExport(fx.store, { now: NOW });
  // A browser holding the participant and the first battery only.
  const target = await empty();
  await target.save('participant', participant({ programmeEvaluation: false }));
  const first = full.records.sitting.filter((s) => s.windowId === 'programme:SEP26-1');
  const ids = new Set(first.map((s) => s.id));
  for (const s of first) await target.save('sitting', s);
  for (const t of ['taskAttempt', 'selfReport']) for (const r of full.records[t]) if (ids.has(r.sittingId)) await target.save(t, r);
  const r = await mergeImport(target, JSON.stringify(full), { registry: reg });
  assert.equal(r.added.participant, 0);
  assert.equal(r.added.sitting, full.records.sitting.length - first.length);
  assert.equal(r.added.taskAttempt, full.records.taskAttempt.filter((x) => !ids.has(x.sittingId)).length);
  assert.equal(r.added.selfReport, full.records.selfReport.filter((x) => !ids.has(x.sittingId)).length);
  // The local participant is kept: consent stays as set in this browser.
  assert.equal((await target.load('participant', PID)).consent.programmeEvaluation, false);
  const after = await snapshot(target);
  for (const t of ['sitting', 'taskAttempt', 'selfReport']) assert.equal(new Set(after[t].map((x) => x.id)).size, after[t].length, `${t} has no duplicates`);
  assert.match(describeImport(r), /^Imported: \d+ sittings, \d+ questionnaires, \d+ tasks\./);
});

test('a finished copy replaces an unfinished one, and completes its sitting', async () => {
  const full = await buildExport(fx.store, { now: NOW });
  const sitting = full.records.sitting.find((s) => s.skillId === 'critical' && s.windowId === 'programme:SEP26-2');
  const target = await empty();
  await mergeImport(target, JSON.stringify(full), { registry: reg });
  // Make this browser's copy of one task unfinished, and the sitting incomplete.
  const att = full.records.taskAttempt.find((a) => a.sittingId === sitting.id && a.taskId === 'ct-t4');
  await target.save('taskAttempt', { ...att, status: 'in-progress', rawScore: null, score: null, completedAt: null, itemResponses: att.itemResponses.slice(0, 1) });
  await target.save('sitting', { ...sitting, completedAt: null });
  const r = await mergeImport(target, JSON.stringify(full), { registry: reg });
  assert.equal(r.updated.taskAttempt, 1);
  assert.equal(r.updated.sitting, 1);
  assert.deepEqual(await target.load('taskAttempt', att.id), att);
  const last = [...full.records.taskAttempt, ...full.records.selfReport].filter((x) => x.sittingId === sitting.id).map((x) => x.completedAt).sort().at(-1);
  assert.equal((await target.load('sitting', sitting.id)).completedAt, last);
  // A finished copy here is never replaced by an unfinished one from a file.
  const older = structuredClone(full);
  const o = older.records.taskAttempt.find((a) => a.id === att.id);
  Object.assign(o, { status: 'in-progress', rawScore: null, score: null, completedAt: null });
  const r2 = await mergeImport(target, JSON.stringify(older), { registry: reg });
  assert.equal(r2.updated.taskAttempt, 0);
  assert.deepEqual(await target.load('taskAttempt', att.id), att);
});

test('one assessment per skill per window: a clashing sitting from another device is skipped', async () => {
  const full = await buildExport(fx.store, { now: NOW });
  const target = await empty();
  await mergeImport(target, JSON.stringify(full), { registry: reg });
  const other = structuredClone(full);
  const s = other.records.sitting.find((x) => x.skillId === 'curiosity' && x.windowId === 'programme:SEP26-1');
  const oldId = s.id;
  s.id = 'S-ZZZZZZZZZZZZZZZZ';
  for (const t of ['taskAttempt', 'selfReport']) for (const r of other.records[t]) if (r.sittingId === oldId) { r.sittingId = s.id; r.id = `${r.id.slice(0, 2)}ZZ${r.id.slice(4)}`; }
  const before1 = await snapshot(target);
  const r = await mergeImport(target, JSON.stringify(other), { registry: reg });
  assert.deepEqual(r.added, { participant: 0, sitting: 0, taskAttempt: 0, selfReport: 0 });
  assert.ok(r.skipped.some((x) => x.id === s.id && /already has an assessment of curiosity/.test(x.reason)));
  assert.deepEqual(await snapshot(target), before1);
  assert.match(describeImport(r), /not imported/);
});

// ---------------------------------------------------------------------------
// Import: refusals

test('refuses, with a clear message and no change, an unknown schemaVersion', async () => {
  const b = await buildExport(fx.store, { now: NOW });
  const target = await empty();
  for (const [v, msg] of [[0, MESSAGES.unknown(0)], [-1, MESSAGES.unknown(-1)], [1.5, MESSAGES.unknown(1.5)], ['4', MESSAGES.unknown('"4"')], [null, MESSAGES.unknown('null')], [SCHEMA_VERSION + 1, MESSAGES.newer(SCHEMA_VERSION + 1)]]) {
    await assert.rejects(mergeImport(target, JSON.stringify({ ...b, schemaVersion: v }), { registry: reg }), (e) => e instanceof ImportRefused && e.message === msg, `schemaVersion ${v}`);
  }
  const noVersion = { ...b };
  delete noVersion.schemaVersion;
  await assert.rejects(mergeImport(target, JSON.stringify(noVersion), { registry: reg }), { message: MESSAGES.unknown('none') });
  assert.match(MESSAGES.newer(9), /newer than this version of the tool/);
  assert.match(MESSAGES.unknown(0), /does not recognise\. Nothing was imported\./);
  assert.deepEqual(await snapshot(target), { participant: [], sitting: [], taskAttempt: [], selfReport: [] });
  assert.deepEqual(knownSchemaVersions(), Array.from({ length: SCHEMA_VERSION }, (_, i) => i + 1));
});

test('refuses files that are not exports, are damaged, or belong to another code', async () => {
  const b = await buildExport(fx.store, { now: NOW });
  const target = await empty();
  await target.save('participant', participant({ id: OTHER_PID }));
  const refuse = (input, message) => assert.rejects(mergeImport(target, input, { registry: reg }), (e) => e instanceof ImportRefused && (message instanceof RegExp ? message.test(e.message) : e.message === message));
  await refuse('{ not json', MESSAGES.notJson);
  await refuse('Your 5C results\nCollaboration 72', MESSAGES.notJson); // the legacy text export
  await refuse(JSON.stringify({ ...b, format: 'other' }), MESSAGES.notExport);
  await refuse(JSON.stringify({ ...b, records: { ...b.records, extra: [] } }), MESSAGES.broken);
  await refuse(JSON.stringify({ ...b, records: { ...b.records, participant: [] } }), MESSAGES.noParticipant);
  await refuse(JSON.stringify(b), MESSAGES.otherParticipant(PID, OTHER_PID));
  assert.equal((await target.list('sitting')).length, 0);
});

test('a damaged record is left out and reported; the rest is imported', async () => {
  const b = await buildExport(fx.store, { now: NOW });
  const bad = b.records.taskAttempt[0];
  bad.itemResponses[0].shownAt = 'not a time';
  const target = await empty();
  const r = await mergeImport(target, JSON.stringify(b), { registry: reg });
  assert.equal(r.rejected.length, 1);
  assert.equal(r.rejected[0].id, bad.id);
  assert.equal(await target.load('taskAttempt', bad.id), null);
  assert.equal(r.added.taskAttempt, b.records.taskAttempt.length - 1);
  assert.match(describeImport(r), /1 damaged record was left out/);
});

// ---------------------------------------------------------------------------
// Migration from the oldest schema version

// There has never been a schema version 0: version 1 is the first (docs/DATA-SCHEMA.md,
// Migrations), and the legacy prototype stores nothing and exports only text (audit L-1). The
// oldest data the tool can meet is therefore a version 1 file, as the S3 developer harness wrote
// it. A file claiming version 0 is refused (test above).
function v1File() {
  const at = '2026-11-20T10:00:00.000Z';
  return {
    format: 'skills5c-export', schemaVersion: 1, appVersion: '0.2.0', exportedAt: at,
    records: {
      participant: [{ type: 'participant', schemaVersion: 1, id: PID, createdAt: at,
        consent: { noticeVersion: 'dev-harness', givenAt: at, programmeEvaluation: true, languageBackground: false } }],
      sitting: [{ type: 'sitting', schemaVersion: 1, id: 'S-0000000000000001', participantId: PID, mode: 'assessment', formId: 'A', seed: 7,
        appVersion: '0.2.0', scoringVersion: '0.2.0', startedAt: at, completedAt: '2026-11-20T10:05:00.000Z' }],
      taskAttempt: [{ type: 'taskAttempt', schemaVersion: 1, id: 'A-0000000000000001', sittingId: 'S-0000000000000001', skillId: '_example', taskId: 'pick',
        itemResponses: [
          { itemId: 'EX-PICK-A01', response: { choice: 1 }, rtMs: 2100, shownAt: '2026-11-20T10:01:00.000Z' },
          { itemId: 'EX-PICK-A02', response: { choice: 0 }, rtMs: 1900, shownAt: '2026-11-20T10:01:03.000Z' },
        ],
        rawScore: 2, score: 1, scoringVersion: '0.2.0' }],
      selfReport: [],
    },
  };
}

test('migration: a version 1 file is migrated, rescored and imported', async () => {
  const target = await empty();
  const r = await mergeImport(target, JSON.stringify(v1File()), { registry: reg });
  assert.equal(r.migrations.length, SCHEMA_VERSION - 1);
  assert.match(r.migrations[0], /^1->2/);
  assert.deepEqual(r.added, { participant: 1, sitting: 1, taskAttempt: 1, selfReport: 0 });
  const s = await target.load('sitting', 'S-0000000000000001');
  assert.equal(s.schemaVersion, SCHEMA_VERSION);
  assert.equal(s.skillId, '_example');
  assert.equal(s.windowId, 'self');
  const a = await target.load('taskAttempt', 'A-0000000000000001');
  assert.equal(a.status, 'complete');
  assert.deepEqual(a.itemResponses, v1File().records.taskAttempt[0].itemResponses); // raw responses kept
  // Rescored under the current rules from the raw responses.
  assert.deepEqual(r.rescored, [{ type: 'taskAttempt', id: a.id, from: '0.2.0', changed: true }]);
  assert.equal(a.scoringVersion, SCORING_VERSION);
  const items = (await import('../content/_example/pick.js')).formA;
  const expected = reg.get('_example').tasks[0].score(a, items);
  assert.deepEqual({ rawScore: a.rawScore, score: a.score }, expected);
  assert.equal((await target.load('participant', PID)).consent.toolUse, true);
  assert.deepEqual(validate('taskAttempt', a).errors, []);
});

test('migration: readExportFile reports each step and leaves the input untouched', () => {
  const f = v1File();
  const text = JSON.stringify(f);
  const { bundle, migrations } = readExportFile(f);
  assert.equal(bundle.schemaVersion, SCHEMA_VERSION);
  assert.equal(migrations.length, SCHEMA_VERSION - 1);
  assert.equal(JSON.stringify(f), text);
  assert.equal(readExportFile(`﻿${text}`).bundle.schemaVersion, SCHEMA_VERSION); // a BOM is tolerated
});

// ---------------------------------------------------------------------------
// CSV

test('csvCell follows RFC 4180', () => {
  assert.equal(csvCell('plain'), 'plain');
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('line 1\nline 2'), '"line 1\nline 2"');
  assert.equal(csvCell('line 1\r\nline 2'), '"line 1\r\nline 2"');
  assert.equal(csvCell(null), '');
  assert.equal(csvCell(undefined), '');
  assert.equal(csvCell(0), '0');
  assert.equal(csvCell(0.1 + 0.2), '0.30000000000000004'); // never rounded
  assert.equal(csvCell(false), 'false');
  const rows = [{ a: 'x,"y"\r\nz', b: null }, { a: '', b: 'é ü 中' }];
  const text = toCsv(['a', 'b'], rows);
  assert.ok(text.startsWith(BOM));
  assert.ok(text.endsWith('\r\n'));
  assert.deepEqual(parseCsv(text), [['a', 'b'], ['x,"y"\r\nz', ''], ['', 'é ü 中']]);
});

test('responses.csv: rewrite text with commas, quotes and newlines survives exactly', async () => {
  const b = await buildExport(fx.store, { now: NOW });
  const text = await responsesCsv(b, reg);
  assert.ok(text.startsWith(BOM), 'UTF-8 byte order mark for Excel');
  assert.equal(parseCsv(text)[0].join(','), RESPONSE_COLUMNS.join(','));
  const rows = parseCsvObjects(text);
  const rewrites = rows.filter((r) => r.taskId === 'cm-t3');
  assert.ok(rewrites.length >= 2);
  const finals = rewrites.map((r) => JSON.parse(r.response)).filter((x) => x.final);
  assert.ok(finals.length >= 1);
  for (const f of finals) assert.equal(f.text, REWRITE_TEXT);
  // Every row has every column: no field broke out of its quotes.
  for (const r of parseCsv(text).slice(1)) assert.equal(r.length, RESPONSE_COLUMNS.length);
  // And a cell that holds raw newlines (not JSON) is quoted too.
  const raw = toCsv(['response'], [{ response: REWRITE_TEXT }]);
  assert.equal(parseCsv(raw)[1][0], REWRITE_TEXT);
  assert.ok(raw.includes(`"${REWRITE_TEXT.replace(/"/g, '""')}"`));
});

test('responses.csv: one row per recorded response of every complete step, with item status and correctness', async () => {
  const b = await buildExport(fx.store, { now: NOW });
  const rows = await responseRows(b, reg);
  const complete = [...b.records.taskAttempt, ...b.records.selfReport].filter((r) => r.status === 'complete');
  assert.equal(rows.length, complete.reduce((n, r) => n + (r.itemResponses || r.responses).length, 0));
  assert.ok(rows.every((r) => r.participantId === PID && r.evaluationConsent === true));
  assert.ok(rows.every((r) => r.itemStatus === 'draft' || r.itemStatus === 'reviewed'), 'every item found in the content');
  assert.ok(rows.filter((r) => r.taskId === 'self-report').every((r) => r.correct === null));
  // `correct` agrees with the stored scores: for single-answer tasks the latest correct answers
  // add up to rawScore.
  for (const a of complete.filter((x) => ['ct-t1', 'ct-t2', 'ct-t4', 'pick'].includes(x.taskId))) {
    const latest = new Map();
    for (const r of rows.filter((x) => x.sittingId === a.sittingId && x.taskId === a.taskId)) latest.set(r.itemId, r.correct);
    assert.equal([...latest.values()].filter(Boolean).length, a.rawScore, `${a.taskId} in ${a.sittingId}`);
  }
  for (const id of ['cm-t1', 'cm-t2', 'ct-t3']) assert.ok(rows.some((r) => r.taskId === id && typeof r.correct === 'boolean'), id);
  for (const id of ['cr-t1', 'cu-t1', 'co-t1', 'co-t2', 'cm-t3']) assert.ok(rows.filter((r) => r.taskId === id).every((r) => r.correct === null), `${id} has no item key`);
  // In-progress attempts are not in the CSV (they are in the JSON file).
  const open = b.records.taskAttempt.find((a) => a.status === 'in-progress');
  assert.ok(open);
  assert.ok(!rows.some((r) => r.sittingId === open.sittingId && r.taskId === open.taskId));
});

test('both CSV files carry the sitting window, the sitting start and the language answer (S15)', async () => {
  const b = await buildExport(fx.store, { now: NOW });
  const sittings = new Map(b.records.sitting.map((s) => [s.id, s]));
  for (const rows of [await responseRows(b, reg), scoreRows(b, reg)]) {
    assert.ok(rows.length);
    for (const r of rows) {
      assert.equal(r.windowId, sittings.get(r.sittingId).windowId);
      assert.equal(r.sittingStartedAt, sittings.get(r.sittingId).startedAt);
      assert.equal(r.englishFirstLanguage, null, 'the fixture participant skipped the language question');
    }
    assert.ok(rows.some((r) => r.windowId === 'programme:SEP26-1') && rows.some((r) => r.windowId === 'programme:SEP26-2'));
    assert.ok(rows.filter((r) => r.mode === 'practice').every((r) => r.windowId === null));
  }
  // A participant who answered the question: their answer on every row.
  const answered = structuredClone(b);
  answered.records.participant[0].consent.languageBackground = true;
  answered.records.participant[0].languageBackground = { englishFirstLanguage: 'no' };
  assert.ok(scoreRows(answered, reg).every((r) => r.englishFirstLanguage === 'no'));
  assert.ok((await responseRows(answered, reg)).every((r) => r.englishFirstLanguage === 'no'));
  // The answer is not written if consent to the question is false, even if a value is present.
  answered.records.participant[0].consent.languageBackground = false;
  assert.ok(scoreRows(answered, reg).every((r) => r.englishFirstLanguage === null));
});

test('scores.csv: one row per stored score value, null left empty, with facet and scale', async () => {
  const b = await buildExport(fx.store, { now: NOW });
  const text = scoresCsv(b, reg);
  assert.ok(text.startsWith(BOM));
  assert.equal(parseCsv(text)[0].join(','), SCORE_COLUMNS.join(','));
  const rows = parseCsvObjects(text);
  const ct1 = rows.find((r) => r.measure === 'ct-t1.CT1');
  assert.equal(ct1.facet, 'CT1');
  assert.equal(ct1.scale, 'proportion');
  assert.equal(rows.find((r) => r.measure === 'ct-t1.abstract').facet, 'CT1'); // from the results definition
  assert.ok(rows.some((r) => r.measure === 'self-report.CT1' && r.scale === 'mean 1-5'));
  assert.ok(rows.some((r) => r.measure.startsWith('self-report.retrospective.') && r.facet));
  assert.ok(rows.some((r) => r.measure === 'self-report.quality.straightLining' && /^(true|false)$/.test(r.value)));
  assert.ok(rows.some((r) => r.measure === 'cm-t3.coachScorable' && r.value === 'true'));
  // The SJT is not scored while its keys are placeholders: its scores are empty, never 0.
  const sjt = rows.filter((r) => r.measure === 'co-t1.agreement');
  assert.ok(sjt.length && sjt.every((r) => r.value === ''));
  assert.ok(rows.every((r) => r.scoringVersion === SCORING_VERSION && r.evaluationConsent === 'true'));
  // Values are written in full and parse back to the stored numbers.
  const stored = b.records.taskAttempt.find((a) => a.taskId === 'ct-t3' && a.status === 'complete');
  const row = rows.find((r) => r.sittingId === stored.sittingId && r.measure === 'ct-t3.brier');
  assert.equal(Number(row.value), stored.score.brier);
  assert.equal(scoreRows(b, reg).length, rows.length);
  // Active time (S14, schema 5): one row per complete record that has it, scale "ms", no facet.
  const timed = [...b.records.taskAttempt, ...b.records.selfReport].filter((r) => r.status === 'complete' && typeof r.activeMs === 'number');
  assert.ok(timed.length > 0, 'the fixture records active time');
  const active = rows.filter((r) => r.measure.endsWith('.activeMs'));
  assert.equal(active.length, timed.length);
  assert.ok(active.every((r) => r.scale === 'ms' && r.facet === '' && Number(r.value) >= 0));
});

test('evaluationConsent follows consent (b) at the time of export', async () => {
  const target = await empty();
  await mergeImport(target, await fileOf(fx.store), { registry: reg });
  const p = await target.load('participant', PID);
  await target.save('participant', { ...p, consent: { ...p.consent, programmeEvaluation: false } });
  const b = await buildExport(target, { now: NOW });
  assert.equal(b.evaluationConsent, false);
  assert.deepEqual(validateExport(b), []);
  assert.ok((await responseRows(b, reg)).every((r) => r.evaluationConsent === false));
  assert.ok(scoreRows(b, reg).every((r) => r.evaluationConsent === false));
  assert.ok(parseCsvObjects(scoresCsv(b, reg)).every((r) => r.evaluationConsent === 'false'));
});

// ---------------------------------------------------------------------------
// Rescore

test('rescore stability: rescoring under the same version changes nothing, and is idempotent', async () => {
  const b = await buildExport(fx.store, { now: NOW });
  const first = await rescoreRecords(b.records, reg, { onlyOutdated: false });
  assert.deepEqual(first.failed, []);
  const complete = [...b.records.taskAttempt, ...b.records.selfReport].filter((r) => r.status === 'complete').length;
  assert.equal(first.rescored.length, complete);
  assert.ok(first.rescored.every((r) => r.changed === false), 'every stored score is reproduced exactly');
  assert.deepEqual(first.records, b.records);
  const second = await rescoreRecords(first.records, reg, { onlyOutdated: false });
  assert.deepEqual(second.records, first.records);
  // Nothing to do when every record is on the current version.
  assert.deepEqual((await rescoreRecords(b.records, reg)).rescored, []);
});

test('rescore: an outdated record is recomputed from its raw responses only', async () => {
  const b = await buildExport(fx.store, { now: NOW });
  const recs = structuredClone(b.records);
  const sr = recs.selfReport.find((r) => r.retrospective);
  const ct = recs.taskAttempt.find((r) => r.taskId === 'ct-t3' && r.status === 'complete');
  const cm = recs.taskAttempt.find((r) => r.taskId === 'cm-t3');
  const originals = structuredClone([sr, ct, cm]);
  for (const r of [sr, ct, cm]) r.scoringVersion = '1.0.0-draft';
  sr.score = { CO1: 1 }; delete sr.quality; delete sr.retrospective;
  ct.score = { CT3: 0 }; ct.rawScore = 99;
  delete cm.coachScorable;
  const open = recs.taskAttempt.find((r) => r.status === 'in-progress');
  open.scoringVersion = '1.0.0-draft';
  const out = await rescoreRecords(recs, reg);
  assert.equal(out.rescored.length, 3);
  assert.ok(out.rescored.every((r) => r.from === '1.0.0-draft' && r.changed));
  for (const o of originals) {
    const type = o.type;
    assert.deepEqual(out.records[type].find((r) => r.id === o.id), o, `${o.id} restored exactly`);
  }
  assert.equal(out.records.taskAttempt.find((r) => r.id === open.id).scoringVersion, '1.0.0-draft', 'in-progress records are left alone');
});

test('rescore: a record whose skill or step is not in this build is kept and reported', async () => {
  const b = await buildExport(fx.store, { now: NOW });
  const recs = structuredClone(b.records);
  const a = recs.taskAttempt.find((r) => r.status === 'complete');
  a.scoringVersion = '0.9.0';
  a.taskId = 'retired-task';
  const out = await rescoreRecords(recs, reg);
  assert.deepEqual(out.failed.map((f) => f.id), [a.id]);
  assert.match(out.failed[0].reason, /no step retired-task/);
  assert.deepEqual(out.records.taskAttempt.find((r) => r.id === a.id), a);
  // Without its sitting it cannot be rescored either.
  const lone = structuredClone(b.records.taskAttempt.find((r) => r.status === 'complete'));
  await assert.rejects(rescoreRecord(lone, { sitting: null, skill: reg.get(lone.skillId) }), /sitting is needed/);
});

test('import rescores files from an older scoring version', async () => {
  const b = await buildExport(fx.store, { now: NOW });
  const old = structuredClone(b);
  old.scoringVersion = '1.5.0-draft';
  for (const t of ['taskAttempt', 'selfReport']) for (const r of old.records[t]) if (r.status === 'complete') r.scoringVersion = '1.5.0-draft';
  const target = await empty();
  const r = await mergeImport(target, JSON.stringify(old), { registry: reg });
  assert.ok(r.rescored.length > 0 && r.rescored.every((x) => !x.changed), 'same raw responses, same scores');
  assert.deepEqual(await snapshot(target), await snapshot(fx.store));
  assert.match(describeImport(r), /recalculated with the current scoring rules/);
});
