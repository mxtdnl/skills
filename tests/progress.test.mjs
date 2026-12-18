import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSittingCode, checkProgrammeCode, newProgrammeSittings, activeProgramme, nextProgrammeStep,
  modeStatus, stepState, nextStep, stepAllowed, lastActivity, newSitting, canStartSelfAssessment,
  formForSelfAssessment, programmeWindowId, evaluationCohort, withholdRules, practiceExposure,
} from '../src/app/progress.js';
import { stepsFor } from '../src/skills/registry.js';
import { firstForm } from '../src/skills/runner.js';
import { validate } from '../src/core/schema.js';
import example from '../src/skills/_example/index.js';
import * as fx from './fixtures.mjs';

const participant = fx.participant();
const empty = () => ({ participant, sittings: [], attempts: [], selfReports: [] });
const getSkill = (id) => (id === '_example' ? example : undefined);
let clock = Date.parse('2026-11-27T09:00:00.000Z');
const now = () => (clock += 1000);

function attempt(sitting, taskId, status = 'complete') {
  return fx.attempt({ id: `A-${String(Math.random()).slice(2, 18).padEnd(16, '0')}`, sittingId: sitting.id, taskId, status, ...(status === 'complete' ? {} : { rawScore: null, score: null, completedAt: null }) });
}
function selfReport(sitting, status = 'complete') {
  return fx.selfReport({ id: `R-${String(Math.random()).slice(2, 18).padEnd(16, '0')}`, sittingId: sitting.id, status, ...(status === 'complete' ? {} : { score: null, completedAt: null }) });
}

test('sitting codes: letters or digits, a hyphen and a window digit; normalised to upper case', () => {
  assert.deepEqual(parseSittingCode(' sep26-1 '), { code: 'SEP26-1', window: 1, end: false });
  assert.deepEqual(parseSittingCode('HULT 2027-2'), { code: 'HULT2027-2', window: 2, end: false });
  assert.deepEqual(parseSittingCode('sep26-2e'), { code: 'SEP26-2E', window: 2, end: true }, 'E marks the end of the programme (D-2)');
  assert.deepEqual(parseSittingCode('SEP26-3E'), { code: 'SEP26-3E', window: 3, end: true }, 'any window can be the end');
  for (const bad of ['', 'SEP26', 'SEP26-0', 'S-1', 'SEP26-12', 'SEP_26-1', 'ABCDEFGHIJKLM-1', 'SEP26-E', 'SEP26-2EE', 'SEP26-2X', null]) assert.equal(parseSittingCode(bad), null, String(bad));
});

test('new sittings are valid records', () => {
  const p = newSitting({ participant, skillId: '_example', mode: 'practice', now });
  assert.deepEqual(validate('sitting', p).errors, []);
  assert.equal(p.formId, 'practice');
  const a = newSitting({ participant, skillId: '_example', mode: 'assessment', windowId: 'self', formId: 'B', now });
  assert.deepEqual(validate('sitting', a).errors, []);
});

test('a programme battery has one sitting per skill, in the fixed order, with the window form', () => {
  const order = ['collaboration', 'curiosity', '_example'];
  const start = newProgrammeSittings({ participant, code: 'SEP26-1', window: 1, skillOrder: order, now });
  assert.deepEqual(start.map((s) => [s.skillId, s.programme.position]), [['collaboration', 0], ['curiosity', 1], ['_example', 2]]);
  for (const s of start) {
    assert.deepEqual(validate('sitting', s).errors, []);
    assert.deepEqual(s.programme.skillOrder, order);
    assert.equal(s.windowId, programmeWindowId('SEP26-1'));
    assert.equal(s.formId, firstForm(participant.id));
  }
  assert.ok(start.every((s) => s.programme.end === false));
  const end = newProgrammeSittings({ participant, code: 'SEP26-2E', window: 2, end: true, skillOrder: order, now });
  assert.ok(end.every((s) => s.formId !== firstForm(participant.id)), 'the end-of-programme window takes the other form');
  assert.ok(end.every((s) => s.programme.end === true && validate('sitting', s).errors.length === 0));
});

test('checkProgrammeCode refuses malformed, used and overlapping codes', () => {
  const data = empty();
  assert.deepEqual(checkProgrammeCode(data, 'nope', ['_example']), { ok: false, reason: 'format' });
  assert.deepEqual(checkProgrammeCode(data, 'sep26-1', []), { ok: false, reason: 'empty' });
  assert.deepEqual(checkProgrammeCode(data, 'sep26-1', ['_example']), { ok: true, code: 'SEP26-1', window: 1, end: false });
  data.sittings.push(...newProgrammeSittings({ participant, code: 'SEP26-1', window: 1, skillOrder: ['_example'], now }));
  assert.deepEqual(checkProgrammeCode(data, 'SEP26-1', ['_example']), { ok: false, reason: 'used' });
  assert.deepEqual(checkProgrammeCode(data, 'SEP26-2', ['_example']), { ok: false, reason: 'active' });
});

test('the active programme advances step by step and ends when every skill is complete', () => {
  const data = empty();
  const [s] = newProgrammeSittings({ participant, code: 'SEP26-1', window: 1, skillOrder: ['_example'], now });
  data.sittings.push(s);
  let prog = activeProgramme(data, getSkill);
  assert.equal(prog.code, 'SEP26-1');
  assert.equal(nextProgrammeStep(data, prog, getSkill).step.id, 'self-report');
  data.selfReports.push(selfReport(s));
  assert.equal(nextProgrammeStep(data, prog, getSkill).step.id, 'pick');
  data.attempts.push(attempt(s, 'pick'));
  assert.equal(activeProgramme(data, getSkill), null);
});

test('step states and order: assessment steps in order, practice steps in any order', () => {
  const data = empty();
  const s = newSitting({ participant, skillId: '_example', mode: 'assessment', windowId: 'self', formId: 'A', now });
  data.sittings.push(s);
  const steps = stepsFor(example, 'assessment');
  assert.equal(stepState(data, s, steps[0]), 'not-started');
  assert.equal(stepAllowed(data, s, steps[1], steps, getSkill), false, 'the task waits for the self-report');
  data.selfReports.push(selfReport(s, 'in-progress'));
  assert.equal(stepState(data, s, steps[0]), 'in-progress');
  assert.equal(nextStep(data, s, steps).id, 'self-report');
  assert.equal(modeStatus(data, example, 'assessment'), 'in-progress');
  assert.equal(modeStatus(data, example, 'practice'), 'not-started');
  data.selfReports.push(selfReport(s));
  assert.equal(stepState(data, s, steps[0]), 'complete', 'a complete record wins over an in-progress one');
  assert.equal(stepAllowed(data, s, steps[1], steps, getSkill), true);
  const p = newSitting({ participant, skillId: '_example', mode: 'practice', now });
  assert.equal(stepAllowed(data, p, stepsFor(example, 'practice')[0], stepsFor(example, 'practice'), getSkill), true);
});

test('one self-directed assessment per skill; the form alternates from the previous sitting', () => {
  const data = empty();
  assert.deepEqual(canStartSelfAssessment(data, '_example'), { ok: true });
  assert.equal(formForSelfAssessment(data, '_example'), firstForm(participant.id));
  const s = newSitting({ participant, skillId: '_example', mode: 'assessment', windowId: 'self', formId: 'A', now });
  data.sittings.push(s);
  assert.equal(canStartSelfAssessment(data, '_example').reason, 'exists');
  assert.equal(formForSelfAssessment(data, '_example'), 'B');
});

test('practice and assessment are tracked separately', () => {
  const data = empty();
  const p = newSitting({ participant, skillId: '_example', mode: 'practice', now });
  data.sittings.push(p);
  data.attempts.push(attempt(p, 'pick'));
  assert.equal(modeStatus(data, example, 'practice'), 'complete');
  assert.equal(modeStatus(data, example, 'assessment'), 'not-started');
});

test('lastActivity is the latest timestamp across records', () => {
  const data = empty();
  assert.equal(lastActivity(data), participant.createdAt);
  const s = newSitting({ participant, skillId: '_example', mode: 'practice', now });
  data.sittings.push(s);
  data.attempts.push(attempt(s, 'pick', 'in-progress'));
  assert.equal(lastActivity(data), s.startedAt > '2026-11-26T09:00:02.200Z' ? s.startedAt : '2026-11-26T09:00:02.200Z');
});

// ------------------------------------------------------------------ S16: evaluation cohort (D-69)

/** Complete every step of each sitting of a battery. */
function finish(data, sittings) {
  for (const s of sittings) { data.selfReports.push(selfReport(s)); data.attempts.push(attempt(s, 'pick')); }
}
const battery = (code, window, end = false) => newProgrammeSittings({ participant, code, window, end, skillOrder: ['_example'], now });

test('evaluation cohort: no programme sitting, or only self-directed and practice sittings, is not a cohort', () => {
  const data = empty();
  assert.deepEqual(evaluationCohort(data, getSkill), { inCohort: false, startCode: null, endCode: null });
  data.sittings.push(newSitting({ participant, skillId: '_example', mode: 'assessment', windowId: 'self', formId: 'A', now }));
  data.sittings.push(newSitting({ participant, skillId: '_example', mode: 'practice', now }));
  assert.equal(withholdRules(data, getSkill), false);
});

test('evaluation cohort: from the start sitting (even unfinished) until an E battery is complete', () => {
  const data = empty();
  const start = battery('SEP26-1', 1);
  data.sittings.push(...start);
  assert.deepEqual(evaluationCohort(data, getSkill), { inCohort: true, startCode: 'SEP26-1', endCode: null }, 'a start sitting in progress counts');
  finish(data, start);
  assert.equal(withholdRules(data, getSkill), true, 'still in the cohort between the sittings');
  const middle = battery('SEP26-2', 2);
  data.sittings.push(...middle);
  finish(data, middle);
  assert.equal(withholdRules(data, getSkill), true, 'a second window without E is not the end (pilot window 2)');
  const end = battery('SEP26-3E', 3, true);
  data.sittings.push(...end);
  assert.equal(withholdRules(data, getSkill), true, 'an end battery in progress does not end the cohort');
  data.selfReports.push(selfReport(end[0]));
  assert.equal(withholdRules(data, getSkill), true, 'half an end battery is not complete');
  data.attempts.push(attempt(end[0], 'pick'));
  assert.deepEqual(evaluationCohort(data, getSkill), { inCohort: false, startCode: 'SEP26-2', endCode: 'SEP26-3E' });
});

test('evaluation cohort: completedAt marks a sitting complete without a registry; unknown steps without it do not', () => {
  const data = empty();
  data.sittings.push(...battery('SEP26-1', 1));
  const end = battery('SEP26-2E', 2, true);
  data.sittings.push(...end);
  finish(data, end);
  assert.equal(withholdRules(data), true, 'without a registry, a sitting needs completedAt');
  assert.equal(withholdRules(data, getSkill), false, 'with the registry, complete steps count');
  data.sittings[1] = { ...end[0], completedAt: new Date(now()).toISOString() };
  assert.equal(withholdRules(data), false);
});

test('evaluation cohort: an end battery before a later start does not close the new cohort', () => {
  const data = empty();
  data.sittings.push(...battery('SEP26-1', 1));
  const end = battery('SEP26-2E', 2, true);
  data.sittings.push(...end);
  finish(data, end);
  assert.equal(withholdRules(data, getSkill), false);
  data.sittings.push(...battery('JAN27-1', 1));
  assert.deepEqual(evaluationCohort(data, getSkill), { inCohort: true, startCode: 'JAN27-1', endCode: null }, 'a new start after an end is a new cohort');
});

test('evaluation cohort: an E sitting with no start sitting does not gate', () => {
  const data = empty();
  data.sittings.push(...battery('SEP26-2E', 2, true));
  assert.equal(withholdRules(data, getSkill), false);
});

test('practice exposure: attempts, completions and active time per practice task, before the sitting only', () => {
  const data = empty();
  const p1 = newSitting({ participant, skillId: '_example', mode: 'practice', now });
  const p2 = newSitting({ participant, skillId: '_example', mode: 'practice', now });
  const self = newSitting({ participant, skillId: '_example', mode: 'assessment', windowId: 'self', formId: 'A', now });
  data.sittings.push(p1, p2, self);
  data.attempts.push(
    attempt(p1, 'pick'),
    { ...attempt(p2, 'pick', 'in-progress'), startedAt: '2026-11-27T10:00:00.000Z', activeMs: 5000 },
    { ...attempt(self, 'pick'), activeMs: 99999 },
  );
  data.attempts[0] = { ...data.attempts[0], startedAt: '2026-11-27T09:30:00.000Z', activeMs: 60000 };
  const exposure = practiceExposure(data, example, '2026-11-27T11:00:00.000Z');
  assert.deepEqual(exposure, { recordedAt: '2026-11-27T11:00:00.000Z', tasks: [{ taskId: 'pick', attempts: 2, completed: 1, activeMs: 65000 }] }, 'assessment attempts are not practice');
  assert.deepEqual(practiceExposure(data, example, '2026-11-27T09:45:00.000Z').tasks, [{ taskId: 'pick', attempts: 1, completed: 1, activeMs: 60000 }], 'later practice is not counted');
  assert.deepEqual(practiceExposure(data, example, '2026-11-27T09:00:00.000Z').tasks, [{ taskId: 'pick', attempts: 0, completed: 0, activeMs: 0 }], 'no practice is zero, not missing');
  delete data.attempts[0].activeMs;
  assert.equal(practiceExposure(data, example, '2026-11-27T11:00:00.000Z').tasks[0].activeMs, null, 'unknown active time makes the total unknown');
});

test('a programme battery records practice exposure when given the data and the registry', () => {
  const data = empty();
  const p = newSitting({ participant, skillId: '_example', mode: 'practice', now });
  data.sittings.push(p);
  data.attempts.push({ ...attempt(p, 'pick'), startedAt: new Date(now()).toISOString(), activeMs: 1234 });
  const [s] = newProgrammeSittings({ participant, code: 'SEP26-1', window: 1, skillOrder: ['_example'], now, data, getSkill });
  assert.deepEqual(s.practiceExposure, { recordedAt: s.startedAt, tasks: [{ taskId: 'pick', attempts: 1, completed: 1, activeMs: 1234 }] });
  assert.deepEqual(validate('sitting', s).errors, []);
  const [bare] = battery('SEP26-2', 2);
  assert.equal(bare.practiceExposure, null, 'without the data, exposure is not recorded');
});
