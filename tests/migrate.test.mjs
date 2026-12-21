import { test } from 'node:test';
import * as fx from './fixtures.mjs';
import assert from 'node:assert/strict';
import { migrate, MIGRATIONS } from '../src/core/migrate.js';
import { SCHEMA_VERSION } from '../src/core/version.js';
import { validate } from '../src/core/schema.js';

// Test-only chain 1 -> 2 -> 3, separate from the real chain (MIGRATIONS).
const chain = [
  {
    from: 1, to: 2, describe: 'rename sitting.form to formId',
    migrate: (b) => ({ ...b, schemaVersion: 2, records: { ...b.records, sitting: b.records.sitting.map(({ form, ...r }) => ({ ...r, formId: form })) } }),
  },
  {
    from: 2, to: 3, describe: 'add sitting.locale',
    migrate: (b) => ({ ...b, schemaVersion: 3, records: { ...b.records, sitting: b.records.sitting.map((r) => ({ ...r, locale: 'en-GB' })) } }),
  },
];

const v1 = () => ({ schemaVersion: 1, records: { sitting: [{ id: 'S-1', schemaVersion: 1, form: 'A', raw: [1, 2, 3] }] } });

test('applies migrations in order up to the target', () => {
  const { bundle, applied } = migrate(v1(), { migrations: chain, target: 3 });
  assert.equal(bundle.schemaVersion, 3);
  assert.deepEqual(bundle.records.sitting[0], { id: 'S-1', schemaVersion: 3, formId: 'A', raw: [1, 2, 3], locale: 'en-GB' });
  assert.deepEqual(applied, ['1->2: rename sitting.form to formId', '2->3: add sitting.locale']);
});

test('stops at an intermediate target', () => {
  const { bundle } = migrate(v1(), { migrations: chain, target: 2 });
  assert.equal(bundle.schemaVersion, 2);
  assert.equal(bundle.records.sitting[0].formId, 'A');
  assert.equal(bundle.records.sitting[0].locale, undefined);
});

test('does not mutate its input', () => {
  const input = v1();
  const before = JSON.stringify(input);
  migrate(input, { migrations: chain, target: 3 });
  assert.equal(JSON.stringify(input), before);
});

test('a bundle at the target is returned unchanged', () => {
  const b = { schemaVersion: 3, records: { sitting: [] } };
  assert.deepEqual(migrate(b, { migrations: chain, target: 3 }), { bundle: b, applied: [] });
});

test('refuses data newer than the build, gaps in the chain and bad steps', () => {
  assert.throws(() => migrate({ schemaVersion: 4, records: {} }, { migrations: chain, target: 3 }), /newer than this build/);
  assert.throws(() => migrate(v1(), { migrations: [chain[1]], target: 3 }), /no migration from schema version 1/);
  assert.throws(() => migrate(v1(), { migrations: [{ from: 1, to: 3, describe: 'skip', migrate: (b) => b }], target: 3 }), /advance by one version/);
  assert.throws(() => migrate(v1(), { migrations: [{ from: 1, to: 2, describe: 'forgot', migrate: (b) => b }], target: 2 }), /did not set schemaVersion 2/);
  assert.throws(() => migrate({}, { migrations: chain }), /integer schemaVersion/);
});

test('the real chain reaches the current schema version from every earlier version', () => {
  for (let v = 1; v < SCHEMA_VERSION; v++) {
    assert.equal(migrate({ schemaVersion: v, records: {} }).bundle.schemaVersion, SCHEMA_VERSION);
  }
  assert.equal(MIGRATIONS.length, SCHEMA_VERSION - 1);
});

// A bundle exactly as the S3 developer harness (schema version 1) stored it.
const realV1 = () => ({
  schemaVersion: 1,
  records: {
    participant: [{ type: 'participant', schemaVersion: 1, id: 'P-0000-00000', createdAt: '2026-11-26T09:00:00.000Z', consent: { noticeVersion: 'dev-harness', givenAt: '2026-11-26T09:00:00.000Z', programmeEvaluation: false, languageBackground: false } }],
    sitting: [
      { type: 'sitting', schemaVersion: 1, id: 'S-0123456789ABCDEF', participantId: 'P-0000-00000', mode: 'assessment', formId: 'B', seed: 7, appVersion: '0.2.0', scoringVersion: '0.2.0', startedAt: '2026-11-26T09:00:00.000Z', completedAt: null },
      { type: 'sitting', schemaVersion: 1, id: 'S-1111111111111111', participantId: 'P-0000-00000', mode: 'practice', formId: 'practice', seed: 8, appVersion: '0.2.0', scoringVersion: '0.2.0', startedAt: '2026-11-26T10:00:00.000Z', completedAt: null },
    ],
    taskAttempt: [{ type: 'taskAttempt', schemaVersion: 1, id: 'A-0123456789ABCDEF', sittingId: 'S-0123456789ABCDEF', skillId: '_example', taskId: 'pick', itemResponses: [{ itemId: 'EX-PICK-B01', response: { choice: 2, position: 0 }, rtMs: 900, shownAt: '2026-11-26T09:00:05.000Z' }], rawScore: 1, score: { EX1: 0.5 }, scoringVersion: '0.2.0' }],
    selfReport: [],
  },
});

test('the real 1 -> 2 migration (then 2 -> 3) produces valid current records and keeps every raw response', () => {
  const { bundle, applied } = migrate(realV1());
  assert.equal(applied.length, SCHEMA_VERSION - 1);
  for (const [type, list] of Object.entries(bundle.records)) {
    for (const r of list) assert.deepEqual(validate(type, r).errors, [], `${type} ${r.id}`);
  }
  const [assessment, practice] = bundle.records.sitting;
  assert.equal(assessment.skillId, '_example');
  assert.equal(assessment.windowId, 'self');
  assert.equal(practice.skillId, '_unknown', 'a sitting with no attempts has no known skill');
  assert.equal(practice.windowId, null);
  assert.equal(bundle.records.participant[0].consent.toolUse, true);
  const a = bundle.records.taskAttempt[0];
  assert.equal(a.status, 'complete');
  assert.equal(a.startedAt, '2026-11-26T09:00:05.000Z');
  assert.deepEqual(a.itemResponses, realV1().records.taskAttempt[0].itemResponses);
});

test('the real 2 -> 3 migration leaves version 2 records unchanged apart from schemaVersion', () => {
  const v2 = migrate(realV1(), { target: 2 }).bundle;
  const { bundle, applied } = migrate(v2, { target: 3 });
  assert.deepEqual(applied, ['2->3: optional retrospective and quality on self-reports; no change to existing records']);
  for (const [type, list] of Object.entries(bundle.records)) {
    list.forEach((r, i) => {
      assert.deepEqual({ ...r, schemaVersion: 2 }, v2.records[type][i], `${type} ${r.id}`);
      // Shape check against the current schema (later migrations change no field of these records).
      assert.deepEqual(validate(type, { ...r, schemaVersion: SCHEMA_VERSION }).errors, [], `${type} ${r.id}`);
    });
  }
});

test('the real 3 -> 4 migration leaves version 3 records unchanged apart from schemaVersion', () => {
  const v3 = migrate(realV1(), { target: 3 }).bundle;
  const { bundle, applied } = migrate(v3, { target: 4 });
  assert.deepEqual(applied, ['3->4: optional coachScorable on task attempts; no change to existing records']);
  for (const [type, list] of Object.entries(bundle.records)) {
    list.forEach((r, i) => {
      assert.deepEqual({ ...r, schemaVersion: 3 }, v3.records[type][i], `${type} ${r.id}`);
      assert.equal(r.coachScorable, undefined, `${type} ${r.id}: no flag added`);
      // Shape check against the current schema (later migrations change no field of these records).
      assert.deepEqual(validate(type, { ...r, schemaVersion: SCHEMA_VERSION }).errors, [], `${type} ${r.id}`);
    });
  }
});

test('the real 4 -> 5 migration (S14) leaves version 4 records unchanged apart from schemaVersion and adds no active time', () => {
  const v4 = migrate(realV1(), { target: 4 }).bundle;
  const { bundle, applied } = migrate(v4, { target: 5 });
  assert.deepEqual(applied, ['4->5: optional activeMs on task attempts and self-reports; no change to existing records']);
  for (const [type, list] of Object.entries(bundle.records)) {
    list.forEach((r, i) => {
      assert.deepEqual({ ...r, schemaVersion: 4 }, v4.records[type][i], `${type} ${r.id}`);
      assert.equal(r.activeMs, undefined, `${type} ${r.id}: unknown active time is not set to zero`);
      assert.deepEqual(validate(type, { ...r, schemaVersion: SCHEMA_VERSION }).errors, [], `${type} ${r.id}`);
    });
  }
});

test('the real 5 -> 6 migration (D-2) records programme.end, true at an even window as before', () => {
  const v5 = migrate(realV1(), { target: 5 }).bundle;
  const assessment = v5.records.sitting.find((s) => s.mode === 'assessment');
  const prog = (code, window, position) => ({ ...assessment, id: window === 1 ? 'S-AAAAAAAAAAAAAAAA' : 'S-BBBBBBBBBBBBBBBB', windowId: `programme:${code}`, programme: { code, window, skillOrder: [assessment.skillId], position } });
  const withProgramme = { ...v5, records: { ...v5.records, sitting: [...v5.records.sitting, prog('SEP26-1', 1, 0), prog('SEP26-2', 2, 0)] } };
  const { bundle, applied } = migrate(withProgramme, { target: 6 });
  assert.deepEqual(applied, ['5->6: programme.end on programme sittings, true at an even window as before']);
  const byId = new Map(bundle.records.sitting.map((s) => [s.id, s]));
  assert.equal(byId.get('S-AAAAAAAAAAAAAAAA').programme.end, false);
  assert.equal(byId.get('S-BBBBBBBBBBBBBBBB').programme.end, true, 'a version 5 sitting at window 2 stays an end-of-programme sitting');
  assert.equal(byId.get('S-BBBBBBBBBBBBBBBB').programme.code, 'SEP26-2', 'the code is not changed');
  for (const s of withProgramme.records.sitting.filter((x) => !x.programme)) assert.deepEqual({ ...byId.get(s.id), schemaVersion: 5 }, s);
  assert.equal(withProgramme.records.sitting.at(-1).programme.end, undefined, 'the input is not mutated');
  for (const s of migrate(bundle).bundle.records.sitting) assert.deepEqual(validate('sitting', s).errors, [], 'valid once brought to the current version');
});

test('the real 6 -> 7 migration (S16, D-69) gives programme sittings practiceExposure null and changes nothing else', () => {
  const v6 = migrate(realV1(), { target: 6 }).bundle;
  const assessment = v6.records.sitting.find((s) => s.mode === 'assessment');
  const prog = { ...assessment, id: 'S-AAAAAAAAAAAAAAAA', windowId: 'programme:SEP26-1', programme: { code: 'SEP26-1', window: 1, end: false, skillOrder: [assessment.skillId], position: 0 } };
  const input = { ...v6, records: { ...v6.records, sitting: [...v6.records.sitting, prog] } };
  const { bundle, applied } = migrate(input, { target: 7 });
  assert.deepEqual(applied, ['6->7: practiceExposure on programme sittings, null (not recorded) for existing ones']);
  const byId = new Map(bundle.records.sitting.map((s) => [s.id, s]));
  assert.equal(byId.get('S-AAAAAAAAAAAAAAAA').practiceExposure, null, 'not recorded, which is not zero practice');
  for (const s of input.records.sitting.filter((x) => !x.programme)) {
    assert.deepEqual({ ...byId.get(s.id), schemaVersion: 6 }, s, 'non-programme sittings are unchanged');
    assert.equal('practiceExposure' in byId.get(s.id), false);
  }
  for (const type of ['taskAttempt', 'selfReport']) {
    assert.deepEqual(bundle.records[type].map((r) => ({ ...r, schemaVersion: 6 })), input.records[type], `${type} records are unchanged`);
  }
  assert.equal(input.records.sitting.at(-1).practiceExposure, undefined, 'the input is not mutated');
  // Sittings have the same shape in schemas 8 and 9 (S18 changed self-reports, S20 task attempts).
  for (const s of bundle.records.sitting) assert.deepEqual(validate('sitting', { ...s, schemaVersion: 9 }).errors, []);
});

test('the real 7 -> 8 migration (S18, D-72) gives every self-report responseScale "agreement" and changes nothing else', () => {
  const base = migrate(realV1(), { target: 7 }).bundle;
  // The version 1 fixture has no self-report: add schema 7 ones (complete and in progress).
  const { responseScale: drop, ...sr } = fx.selfReport({ schemaVersion: 7, sittingId: base.records.sitting[0].id });
  const v7 = { ...base, records: { ...base.records, selfReport: [sr] } };
  const inProgress = { ...sr, id: 'R-AAAAAAAAAAAAAAAA', status: 'in-progress', score: null, completedAt: null };
  const input = { ...v7, records: { ...v7.records, selfReport: [...v7.records.selfReport, inProgress] } };
  const { bundle, applied } = migrate(input, { target: 8 });
  assert.deepEqual(applied, ['7->8: responseScale on self-reports, "agreement" for existing ones']);
  assert.equal(bundle.records.selfReport.length, input.records.selfReport.length);
  for (const [i, r] of bundle.records.selfReport.entries()) {
    assert.equal(r.responseScale, 'agreement', 'every earlier self-report was shown on the agreement scale');
    const { responseScale, ...rest } = r;
    assert.deepEqual({ ...rest, schemaVersion: 7 }, input.records.selfReport[i], 'nothing else changes');
    assert.deepEqual(validate('selfReport', { ...r, schemaVersion: 9 }).errors, [], 'the same shape in schema 9');
  }
  for (const type of ['sitting', 'taskAttempt', 'participant']) {
    assert.deepEqual((bundle.records[type] || []).map((r) => ({ ...r, schemaVersion: 7 })), input.records[type] || [], `${type} records are unchanged`);
  }
  assert.equal('responseScale' in input.records.selfReport[0], false, 'the input is not mutated');
  // A version 8 self-report must carry a known arm.
  assert.ok(validate('selfReport', { ...bundle.records.selfReport[0], responseScale: 'likert' }).errors.some((e) => e.path === '$.responseScale'));
  const { responseScale, ...none } = bundle.records.selfReport[0];
  assert.ok(validate('selfReport', none).errors.some((e) => e.path === '$.responseScale'));
});

test('the real 8 -> 9 migration (S20) changes nothing but the version; the new task-attempt fields validate', () => {
  const v8 = migrate(realV1(), { target: 8 }).bundle;
  const { bundle, applied } = migrate(v8, { target: 9 });
  assert.deepEqual(applied, ['8->9: optional stimulusOrder, timings and stimulusScores on task attempts; no change to existing records']);
  for (const type of Object.keys(v8.records)) {
    assert.deepEqual(bundle.records[type].map((r) => ({ ...r, schemaVersion: 8 })), v8.records[type], `${type} records are unchanged`);
  }
  for (const a of bundle.records.taskAttempt) {
    assert.equal('stimulusOrder' in a, false, 'an earlier attempt was answered on a one-stimulus form');
    assert.deepEqual(validate('taskAttempt', a).errors, []);
  }
  // The S20 fields on a complete attempt, and a keyed timer snapshot on one in progress.
  const a = bundle.records.taskAttempt[0];
  const log = { limitMs: 120000, multiplier: 1, extendedMs: 0, pausedMs: 0, expired: true };
  const multi = { ...a, stimulusOrder: ['X-02', 'X-01'], timings: [{ itemId: 'X-02', ...log }, { itemId: 'X-01', ...log }], timing: log,
    stimulusScores: [{ itemId: 'X-02', position: 1, rawScore: 3, score: { fluency: 3 } }, { itemId: 'X-01', position: 2, rawScore: null, score: null }] };
  assert.deepEqual(validate('taskAttempt', multi).errors, []);
  assert.ok(validate('taskAttempt', { ...multi, stimulusScores: [{ itemId: 'X-02', position: 0, rawScore: 1, score: null }] }).errors.some((e) => e.path.endsWith('.position')));
  const open = { ...a, status: 'in-progress', score: null, rawScore: null, completedAt: null, stimulusScores: multi.stimulusScores };
  assert.ok(validate('taskAttempt', open).errors.some((e) => e.path === '$.stimulusScores'), 'stimulusScores is set only on completion');
  const snap = { limitMs: 120000, multiplier: 1, state: 'paused', endAt: null, remainingMs: 1000, extendedMs: 0, pausedMs: 0, pausedAt: 1, startedAt: 0, key: 'X-01' };
  const { stimulusScores: _s, ...openOk } = open;
  assert.deepEqual(validate('taskAttempt', { ...openOk, timerSnapshot: snap }).errors, []);
});

test('practiceExposure is valid only on programme sittings, with completed never above attempts', () => {
  const v7 = migrate(realV1()).bundle;
  const assessment = v7.records.sitting.find((s) => s.mode === 'assessment');
  const exposure = { recordedAt: assessment.startedAt, tasks: [{ taskId: 'pick', attempts: 2, completed: 1, activeMs: 61000 }] };
  assert.ok(validate('sitting', { ...assessment, practiceExposure: exposure }).errors.some((e) => e.path === '$.practiceExposure'), 'refused on a self-directed sitting');
  const prog = { ...assessment, windowId: 'programme:SEP26-1', programme: { code: 'SEP26-1', window: 1, end: false, skillOrder: [assessment.skillId], position: 0 } };
  assert.deepEqual(validate('sitting', { ...prog, practiceExposure: exposure }).errors, []);
  assert.deepEqual(validate('sitting', { ...prog, practiceExposure: null }).errors, []);
  assert.deepEqual(validate('sitting', { ...prog, practiceExposure: { ...exposure, tasks: [{ taskId: 'pick', attempts: 0, completed: 0, activeMs: null }] } }).errors, []);
  assert.ok(validate('sitting', { ...prog, practiceExposure: { ...exposure, tasks: [{ taskId: 'pick', attempts: 1, completed: 2, activeMs: 0 }] } }).errors.some((e) => /completed/.test(e.path)));
  assert.ok(validate('sitting', { ...prog, practiceExposure: { ...exposure, tasks: [{ taskId: 'pick', attempts: -1, completed: 0, activeMs: 0 }] } }).errors.length > 0);
});
