// Pilot analysis scripts (S15): analysis/. Every statistic is checked against a value worked out by
// hand in the comments, or against standard table values; then the whole pipeline is run on the
// SYNTHETIC fixture (analysis/fixtures/synthetic/), which must be up to date (npm run synthetic).
// The cut-offs used in the rule tests are arbitrary values chosen only to exercise the code; they
// are not proposals for Hult.

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gammaP, normalCdf, normalQuantile, chiSquareUpper } from '../analysis/lib/distributions.js';
import { omegaFromCovariance, omegaTotal, covarianceMatrix } from '../analysis/lib/omega.js';
import { matchedDif } from '../analysis/lib/dif.js';
import { counterbalancedEquating } from '../analysis/lib/equating.js';
import { icc2, correlationWithCi, testRetest } from '../analysis/lib/retest.js';
import { measurementError, rciCheck } from '../analysis/lib/sem.js';
import { applyRules, RULES } from '../analysis/lib/rules.js';
import { loadPilot, cellValue } from '../analysis/lib/read.js';
import { itemValues, extendedAttempts } from '../analysis/lib/data.js';
import { analysePilot } from '../analysis/lib/analyse.js';
import { fisherInterval, residuals, partialCorrelation, pairCorrelation, meanCorrelation, align } from '../analysis/lib/correlate.js';
import { loadExternal, EXTERNAL_COLUMNS } from '../analysis/lib/external.js';
import { analyseValidity, unitValues } from '../analysis/lib/validity.js';
import { SCORE_UNITS, EXTERNAL_MEASURES, predictedType, externalById } from '../analysis/lib/measures.js';
import { markdown, rciCandidates, validityCsv, VALIDITY_COLUMNS, SYNTHETIC_BANNER, calibrationCsv, CALIBRATION_COLUMNS } from '../analysis/lib/report.js';
import { murphy } from '../analysis/lib/calibration.js';
import { personByStimulus, GSTUDY_INDICATORS } from '../analysis/lib/gstudy.js';
import { gstudyCsv, GSTUDY_COLUMNS } from '../analysis/lib/report.js';
import { PILOT_CONFIG, mergeConfig, isSet } from '../analysis/config.js';
import { runPilotAnalysis, parseArgs } from '../analysis/run.js';
import { sd } from '../src/stats/descriptive.js';
import { toCsv } from '../src/report/csv.js';
import { SITTING_COLUMNS, RESPONSE_COLUMNS, SCORE_COLUMNS, practiceColumns, parsePracticeByTask } from '../src/report/export.js';
import { ols, practiceAdjustedChange, exposureOf } from '../analysis/lib/practice.js';
import { RCI_CONFIG } from '../src/report/rci.js';
import { syntheticPilot, SYNTHETIC_DIR, PLANTED } from './write-synthetic-pilot.mjs';

const close = (a, b, tol = 1e-9, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} expected ${b}, got ${a}`);

// ------------------------------------------------------------------ distributions

test('distributions: gamma, normal and chi-square against exact and table values', () => {
  close(gammaP(1, 2), 1 - Math.exp(-2), 1e-12, 'P(1, x) = 1 - e^-x');
  close(gammaP(1, 30), 1 - Math.exp(-30), 1e-12, 'continued-fraction branch');
  close(normalCdf(0), 0.5, 0);
  close(normalCdf(1.959964), 0.975, 1e-6);
  close(normalCdf(-1.644854), 0.05, 1e-6);
  close(normalQuantile(0.975), 1.959964, 1e-6);
  close(normalQuantile(0.025), -1.959964, 1e-6);
  close(chiSquareUpper(3.841459, 1), 0.05, 1e-6, 'chi-square(1) 95th percentile');
  close(chiSquareUpper(5.991465, 2), 0.05, 1e-6, 'chi-square(2): Q = exp(-x / 2)');
  close(chiSquareUpper(6.634897, 1), 0.01, 1e-6);
  assert.equal(chiSquareUpper(0, 1), 1);
  assert.throws(() => normalQuantile(1), RangeError);
});

// ------------------------------------------------------------------ omega

test('omega: a covariance matrix made exactly by one factor gives back its loadings', () => {
  // Loadings 0.8, 0.7, 0.6, 0.5 on standardised items: S_ij = l_i l_j, S_ii = 1.
  // Sum of loadings 2.6, squared 6.76; unique variances 1 - l^2 sum to 4 - 1.74 = 2.26.
  // omega = 6.76 / (6.76 + 2.26) = 6.76 / 9.02.
  const l = [0.8, 0.7, 0.6, 0.5];
  const S = l.map((a, i) => l.map((b, j) => (i === j ? 1 : a * b)));
  const r = omegaFromCovariance(S);
  assert.ok(r.converged);
  assert.equal(r.heywood, false);
  r.loadings.forEach((x, i) => close(x, l[i], 1e-6, `loading ${i}`));
  close(r.omega, 6.76 / 9.02, 1e-6);
});

test('omega: a Heywood case is reported, and too few items or cases give null', () => {
  // r12 = r13 = 0.9, r23 = 0.5: one factor implies l1^2 = r12 r13 / r23 = 1.62 > 1.
  const S = [[1, 0.9, 0.9], [0.9, 1, 0.5], [0.9, 0.5, 1]];
  assert.equal(omegaFromCovariance(S).heywood, true);
  assert.equal(omegaFromCovariance([[1, 0.5], [0.5, 1]]), null);
  assert.equal(omegaTotal([[1, 2, 3], [2, 3, 4]]), null, 'fewer than k + 1 complete cases');
});

test('covariance matrix: sample covariances', () => {
  // x = 1, 2, 3; y = 2, 4, 7: var x = 1, var y = (9 + 1 + 16 ... ) worked: mean y 13/3;
  // deviations -7/3, -1/3, 8/3; var y = (49 + 1 + 64) / 9 / 2 = 114 / 18; cov = (7/3 + 0 + 8/3) / 2 = 2.5.
  const C = covarianceMatrix([[1, 2], [2, 4], [3, 7]]);
  close(C[0][0], 1);
  close(C[1][1], 114 / 18);
  close(C[0][1], 2.5);
  close(C[1][0], 2.5);
});

// ------------------------------------------------------------------ DIF

test('Mantel-Haenszel: two strata worked by hand', () => {
  // Three 0/1 items; item 0 is studied; strata by total (item 0 included).
  //   total 1: right = [1,0,0], wrong = [0,1,0]. Reference A = 6, B = 4; focal C = 3, D = 7; N = 20
  //   total 2: right = [1,1,0], wrong = [0,1,1]. Reference A = 8, B = 2; focal C = 6, D = 4; N = 20
  // sum AD/N = 42/20 + 32/20 = 3.7; sum BC/N = 12/20 + 12/20 = 1.2; alphaMH = 37/12
  // deltaMH = -2.35 ln(37/12)
  // E(A) = 10 x 9 / 20 + 10 x 14 / 20 = 4.5 + 7 = 11.5; sum A = 14; (|14 - 11.5| - 0.5)^2 = 4
  // Var(A) = 10 x 10 x 9 x 11 / (400 x 19) + 10 x 10 x 14 x 6 / (400 x 19) = 18300 / 7600
  // chi2 = 4 x 7600 / 18300
  const rows = [];
  const groups = [];
  const add = (row, g, times) => { for (let i = 0; i < times; i += 1) { rows.push(row); groups.push(g); } };
  add([1, 0, 0], 'yes', 6); add([0, 1, 0], 'yes', 4); add([1, 0, 0], 'no', 3); add([0, 1, 0], 'no', 7);
  add([1, 1, 0], 'yes', 8); add([0, 1, 1], 'yes', 2); add([1, 1, 0], 'no', 6); add([0, 1, 1], 'no', 4);
  const r = matchedDif(rows, groups, { focal: 'no', reference: 'yes', binary: true, minN: 5 });
  assert.ok(r.reported);
  const it = r.items[0];
  assert.equal(it.strata, 2);
  close(it.alphaMH, 37 / 12);
  close(it.deltaMH, -2.35 * Math.log(37 / 12));
  close(it.chi2MH, (4 * 7600) / 18300);
  close(it.p, chiSquareUpper((4 * 7600) / 18300, 1));
  assert.ok(it.deltaMH < 0, 'harder for the focal group at the same total');
});

test('standardised mean difference: strata worked by hand', () => {
  // Two rating items; item 0 studied.
  //   total 6: focal item0 = 2, 4 (mean 3); reference 3, 5 (mean 4): difference -1, focal n 2
  //   total 8: focal 4; reference 4, 5, 3 (mean 4): difference 0, focal n 1
  //   total 3: focal 1 only, no reference: left out
  // SMD = (2 x -1 + 1 x 0) / 3 = -2/3; focal matched = 3 / 4
  const rows = [[2, 4], [4, 2], [4, 4], [1, 2], [3, 3], [5, 1], [4, 4], [5, 3], [3, 5]];
  const groups = ['no', 'no', 'no', 'no', 'yes', 'yes', 'yes', 'yes', 'yes'];
  const r = matchedDif(rows, groups, { focal: 'no', reference: 'yes', binary: false, minN: 3 });
  const it = r.items[0];
  close(it.smd, -2 / 3);
  close(it.focalMatched, 0.75);
  close(it.smdSd, (-2 / 3) / sd(rows.map((x) => x[0])));
});

test('DIF is not computed while the minimum group size is a placeholder or not met', () => {
  const rows = [[1, 0, 1], [0, 1, 1], [1, 1, 0], [0, 0, 1]];
  const g = ['no', 'yes', 'no', 'yes'];
  const a = matchedDif(rows, g, { focal: 'no', reference: 'yes', binary: true, minN: PILOT_CONFIG.minN.dif });
  assert.equal(a.reported, false);
  assert.match(a.reason, /not set/);
  const b = matchedDif(rows, g, { focal: 'no', reference: 'yes', binary: true, minN: 3 });
  assert.equal(b.reported, false);
  assert.match(b.reason, /smaller/);
  assert.deepEqual(b.n, { no: 2, yes: 2 });
});

// ------------------------------------------------------------------ equating

test('counterbalanced equating: worked by hand', () => {
  // AB: (A, B) = (10, 8), (12, 10): mean A 11, mean B 9, var A 2, var B 2
  // BA: (A, B) = (14, 9), (16, 13): mean A 15, mean B 11, var A 2, var B 8
  // mean A = 13, mean B = 10: form difference -3, mean constant +3
  // sd A = sqrt((2 + 2) / 2) = sqrt 2; sd B = sqrt((2 + 8) / 2) = sqrt 5; slope sqrt(2 / 5); intercept 13 - 10 sqrt(2 / 5)
  // order effect A = 15 - 11 = 4 (A second minus A first); B = 9 - 11 = -2; differential 6
  // Check with the coach view: change(A then B) = 9 - 11 = -2; change(B then A) = 15 - 11 = 4; (-2 - 4) / 2 = -3
  const people = [{ order: 'AB', A: 10, B: 8 }, { order: 'AB', A: 12, B: 10 }, { order: 'BA', A: 14, B: 9 }, { order: 'BA', A: 16, B: 13 }, { order: 'BA', A: null, B: 3 }];
  const e = counterbalancedEquating(people, { reps: 200 });
  assert.equal(e.n, 4, 'incomplete respondent left out');
  close(e.meanA, 13);
  close(e.meanB, 10);
  close(e.formDifference, -3);
  close(e.meanConstant, 3);
  close(e.linear.slope, Math.sqrt(2 / 5));
  close(e.linear.intercept, 13 - 10 * Math.sqrt(2 / 5));
  close(e.orderEffectA, 4);
  close(e.orderEffectB, -2);
  close(e.differentialOrder, 6);
  assert.ok(e.ci.formDifference.lo <= e.ci.formDifference.hi);
  assert.deepEqual(counterbalancedEquating(people, { reps: 200 }).ci, e.ci, 'seeded: same interval every time');
  assert.equal(counterbalancedEquating(people.slice(0, 3)), null, 'below two in an order');
});

test('equating: no linear slope when a form has no variance', () => {
  const e = counterbalancedEquating([{ order: 'AB', A: 1, B: 0.5 }, { order: 'AB', A: 2, B: 0.5 }, { order: 'BA', A: 3, B: 0.5 }, { order: 'BA', A: 1, B: 0.5 }], { reps: 10 });
  assert.equal(e.linear, null);
});

// ------------------------------------------------------------------ test-retest, SEM, RCI

test('ICC and r: worked by hand', () => {
  // (first, second) = (1, 2), (2, 3), (3, 5), (4, 4); grand mean 3
  // row means 1.5, 2.5, 4, 4: SSR = 2 x (2.25 + 0.25 + 1 + 1) = 9, MSR = 3
  // occasion means 2.5, 3.5: SSC = 4 x (0.25 + 0.25) = 2, MSC = 2
  // SST = 4 + 1 + 1 + 0 + 0 + 4 + 1 + 1 = 12; SSE = 1, MSE = 1/3
  // ICC(C,1) = (3 - 1/3) / (3 + 1/3) = 0.8
  // ICC(A,1) = (8/3) / (10/3 + 2 (2 - 1/3) / 4) = (8/3) / (50/12) = 0.64
  // r: deviations x -1.5, -0.5, 0.5, 1.5; y -1.5, -0.5, 1.5, 0.5; sum xy 4, sum xx 5, sum yy 5: r = 0.8
  const pairs = [{ first: 1, second: 2 }, { first: 2, second: 3 }, { first: 3, second: 5 }, { first: 4, second: 4 }, { first: 2, second: null }];
  const i = icc2(pairs);
  assert.equal(i.n, 4);
  close(i.msr, 3); close(i.msc, 2); close(i.mse, 1 / 3);
  close(i.consistency, 0.8);
  close(i.agreement, 0.64);
  const c = correlationWithCi(pairs);
  close(c.r, 0.8);
  // Fisher z: tanh(atanh(0.8) -/+ 1.959964 / sqrt(4 - 3))
  close(c.lo, Math.tanh(Math.atanh(0.8) - 1.959964), 1e-6);
  close(c.hi, Math.tanh(Math.atanh(0.8) + 1.959964), 1e-6);
  const t = testRetest(pairs);
  close(t.change.meanChange, 1, 1e-12, 'mean of 1, 1, 2, 0');
  assert.equal(correlationWithCi(pairs.slice(0, 3)).lo, null, 'no interval below n = 4');
});

test('SEM, criterion change and the RCI check: worked by hand', () => {
  // SD 10, reliability 0.84: SEM = 10 x sqrt(0.16) = 4; S_diff = 4 sqrt 2; at 1.96: 1.96 x 4 sqrt 2
  const m = measurementError({ sd: 10, reliability: 0.84, criterion: 1.96 });
  close(m.sem, 4);
  close(m.sdiff, 4 * Math.SQRT2);
  close(m.criterionChange, 1.96 * 4 * Math.SQRT2);
  assert.equal(measurementError({ sd: 10, reliability: 'PLACEHOLDER: x', criterion: 1.96 }), null);
  assert.equal(measurementError({ sd: 10, reliability: 1, criterion: 1.96 }), null);
  // RCI = change / 5.657: +12 -> 2.12 (above), -10 -> -1.77 (inside), -12 -> -2.12 (below)
  const r = rciCheck([{ first: 50, second: 62 }, { first: 50, second: 40 }, { first: 50, second: 38 }], { sd: 10, reliability: 0.84, criterion: 1.96 });
  assert.deepEqual(r, { n: 3, above: 1, below: 1 });
});

// ------------------------------------------------------------------ rules and configuration

test('every cut-off and minimum is a placeholder by default, and rules are then not applied', () => {
  const { covariates, ...cutoffs } = PILOT_CONFIG.validity;
  for (const v of [...Object.values(PILOT_CONFIG.minN), ...Object.values(PILOT_CONFIG.rules), ...Object.values(cutoffs)]) {
    assert.equal(isSet(v), false);
    assert.match(v, /^PLACEHOLDER: /);
  }
  assert.equal(PILOT_CONFIG.rciCriterion, RCI_CONFIG.criterion);
  assert.deepEqual(PILOT_CONFIG.retestDays, { min: 14, max: 28 }, '2 to 4 weeks (audit section 6)');
  const scale = { binary: true, n: 100, alpha: 0.7, difMinGroup: 50, items: [{ id: 'X', difficulty: 0.99, itemRest: -0.2, alphaIfDeleted: 0.8, dif: null }] };
  const d = applyRules(scale, PILOT_CONFIG);
  assert.ok(d.length > 0 && d.every((x) => x.status === 'not applied'));
});

test('rules fire on the statistics once cut-offs and minimum n are set (test-only values)', () => {
  const config = mergeConfig(PILOT_CONFIG, {
    minN: { itemAnalysis: 10, dif: 10 },
    rules: { difficultyMin: 0.1, difficultyMax: 0.9, itemRestMin: 0.1, alphaGainMax: 0.02, modalShareMax: 0.8, mhDeltaMax: 1, mhPMax: 0.05, smdSdMax: 0.3 },
  });
  const binary = { binary: true, n: 50, alpha: 0.7, difMinGroup: 20, items: [
    { id: 'EASY', difficulty: 0.95, itemRest: 0.3, alphaIfDeleted: 0.69, dif: { deltaMH: -0.2, p: 0.5 } },
    { id: 'BAD', difficulty: 0.5, itemRest: -0.1, alphaIfDeleted: 0.75, dif: { deltaMH: -1.6, p: 0.01 } },
    { id: 'OK', difficulty: 0.5, itemRest: 0.4, alphaIfDeleted: 0.65, dif: { deltaMH: 1.2, p: 0.2 } },
  ] };
  const d = applyRules(binary, config);
  const status = (id, rule) => d.find((x) => x.itemId === id && x.rule === rule).status;
  assert.equal(status('EASY', 'IR-2'), 'review');
  assert.equal(status('EASY', 'IR-1'), 'pass');
  assert.equal(status('BAD', 'IR-3'), 'review');
  assert.equal(status('BAD', 'IR-4'), 'review');
  assert.equal(status('BAD', 'IR-6'), 'review');
  assert.equal(status('OK', 'IR-6'), 'pass', 'large delta but not significant');
  assert.ok(d.filter((x) => x.itemId === 'OK').every((x) => x.status === 'pass'));
  assert.ok(!d.some((x) => x.rule === 'IR-5' || x.rule === 'IR-7'), 'rating rules do not apply to 0/1 items');
  const rating = { binary: false, n: 5, alpha: 0.7, difMinGroup: 2, items: [{ id: 'R', itemRest: 0.5, alphaIfDeleted: 0.6, modalShare: 0.9, dif: { smdSd: 0.5 } }] };
  const r = applyRules(rating, config);
  assert.ok(r.every((x) => x.status === 'not applied' && /below minN/.test(x.reason)), 'n below the minimum');
  assert.deepEqual(RULES.map((x) => x.id), ['IR-1', 'IR-2', 'IR-3', 'IR-4', 'IR-5', 'IR-6', 'IR-7']);
});

test('docs/VALIDATION-PLAN.md lists every rule and every cut-off key', async () => {
  const plan = await readFile('docs/VALIDATION-PLAN.md', 'utf8');
  for (const r of RULES) assert.ok(plan.includes(r.id), `${r.id} in the plan`);
  for (const k of Object.keys(PILOT_CONFIG.rules)) assert.ok(plan.includes(`\`${k}\``), `${k} in the plan`);
  for (const k of Object.keys(PILOT_CONFIG.minN)) assert.ok(plan.includes(`\`minN.${k}\``), `minN.${k} in the plan`);
  for (const k of Object.keys(PILOT_CONFIG.validity).filter((x) => x !== 'covariates')) assert.ok(plan.includes(`\`validity.${k}\``), `validity.${k} in the plan`);
});

// ------------------------------------------------------------------ reading and item values

test('reading: consent, practice, self-directed and other codes are left out and counted', () => {
  const base = { participantId: 'P1', skillId: 'critical', formId: 'A', seed: 1, startedAt: '2027-01-01T00:00:00.000Z', completedAt: '2027-01-01T00:10:00.000Z', appVersion: 'x', scoringVersion: 'y', englishFirstLanguage: 'no', evaluationConsent: true };
  const sittings = [
    { ...base, sittingId: 'S1', mode: 'assessment', windowId: 'programme:PILOT-1', programmeCode: 'PILOT-1', window: 1 },
    { ...base, sittingId: 'S2', mode: 'assessment', windowId: 'programme:PILOT-1', programmeCode: 'PILOT-1', window: 1, evaluationConsent: false },
    { ...base, sittingId: 'S3', mode: 'practice', windowId: null, programmeCode: null, window: null, formId: 'practice' },
    { ...base, sittingId: 'S4', mode: 'assessment', windowId: 'self', programmeCode: null, window: null },
    { ...base, sittingId: 'S5', mode: 'assessment', windowId: 'programme:OTHER-1', programmeCode: 'OTHER-1', window: 1 },
  ];
  const score = (sittingId) => ({ participantId: 'P1', sittingId, mode: 'assessment', formId: 'A', skillId: 'critical', measure: 'ct-t2.CT2', facet: null, value: 0.5, scale: 'proportion', scoringVersion: 'y', evaluationConsent: true });
  const d = loadPilot({
    sittings: toCsv(SITTING_COLUMNS, sittings),
    scores: toCsv(SCORE_COLUMNS, ['S1', 'S2', 'S3', 'S4', 'S5', 'S9'].map(score)),
    responses: toCsv(RESPONSE_COLUMNS, []),
  }, { programmeCodes: ['PILOT'] });
  assert.deepEqual([...d.sittings.keys()], ['S1']);
  assert.deepEqual(d.excluded, { noConsent: 1, practice: 1, selfDirected: 1, otherCode: 1, incomplete: 0, unknownSitting: 1 });
  assert.equal(d.scores.length, 1);
  assert.equal(d.scores[0].value, 0.5);
  assert.equal(d.sittings.get('S1').window, 1);
  assert.equal(d.synthetic, false);
  assert.throws(() => loadPilot({ sittings: 'a,b\r\n1,2\r\n', scores: '', responses: '' }, { programmeCodes: null }), /sittings.csv: missing column/);
  assert.deepEqual([cellValue(''), cellValue('true'), cellValue('false'), cellValue('0.25'), cellValue('A')], [null, true, false, 0.25, 'A']);
});

test('item values: latest answer, reverse keying, CT-T3 initial answer only', () => {
  const items = [{ id: 'P', keying: '+' }, { id: 'N', keying: '-' }, { id: 'M', keying: '+' }];
  const rows = [{ itemId: 'P', response: '2' }, { itemId: 'P', response: '4' }, { itemId: 'N', response: '5' }];
  assert.deepEqual(itemValues(items, rows, true), [4, 1, null]);
  const task = [{ id: 'T1' }, { id: 'T2' }];
  const trows = [
    { itemId: 'T1', response: '{"phase":"initial","choice":1}', correct: false },
    { itemId: 'T1', response: '{"phase":"revised","choice":2}', correct: true },
    { itemId: 'T2', response: '{"choice":0}', correct: true },
    { itemId: 'T2', response: '{"choice":3}', correct: null },
  ];
  assert.deepEqual(itemValues(task, trows, false), [0, 1]);
});

// ------------------------------------------------------------------ the synthetic fixture and the whole pipeline

let synth;
let results;
const TEST_CONFIG = mergeConfig(PILOT_CONFIG, { minN: { dif: 10 }, bootstrapReps: 200 });

before(async () => {
  synth = await syntheticPilot();
  const data = loadPilot(synth.csv, TEST_CONFIG);
  results = await analysePilot(data, synth.registry, TEST_CONFIG, loadExternal(synth.csv.external, data));
});

test('the committed synthetic fixture is up to date (npm run synthetic)', async () => {
  for (const kind of ['responses', 'scores', 'sittings', 'external']) {
    const disk = await readFile(join(SYNTHETIC_DIR, `synthetic-${kind}.csv`), 'utf8');
    assert.ok(disk === synth.csv[kind], `synthetic-${kind}.csv differs: run npm run synthetic`);
  }
  const readme = await readFile(join(SYNTHETIC_DIR, 'README.md'), 'utf8');
  assert.match(readme, /SYNTHETIC/);
  assert.ok((await readdir(SYNTHETIC_DIR)).every((f) => f === 'README.md' || f.startsWith('synthetic-')), 'every data file is named synthetic-');
});

test('Murphy decomposition of the Brier score (S19, D-73), by hand', () => {
  // Six answers: three at 60% (right, right, wrong), three at 90% (right, right, right).
  // o = 5/6. Bins: 0.6 with accuracy 2/3, 0.9 with accuracy 1.
  // calibration = [3 (0.6 - 2/3)^2 + 3 (0.9 - 1)^2] / 6 = [3 x 1/225 + 3 x 0.01] / 6 = (1/75 + 0.03) / 6
  // resolution  = [3 (2/3 - 5/6)^2 + 3 (1 - 5/6)^2] / 6 = [3/36 + 3/36] / 6 = 1/36
  // uncertainty = 5/6 x 1/6 = 5/36
  // Brier       = [2 (0.4)^2 + (0.6)^2 + 3 (0.1)^2] / 6 = (0.32 + 0.36 + 0.03) / 6 = 0.71 / 6
  const pairs = [{ c: 0.6, o: 1 }, { c: 0.6, o: 1 }, { c: 0.6, o: 0 }, { c: 0.9, o: 1 }, { c: 0.9, o: 1 }, { c: 0.9, o: 1 }];
  const m = murphy(pairs);
  const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-12, `${msg}: ${a} is not ${b}`);
  near(m.calibration, (1 / 75 + 0.03) / 6, 'calibration');
  near(m.resolution, 1 / 36, 'resolution');
  near(m.uncertainty, 5 / 36, 'uncertainty');
  near(m.brier, 0.71 / 6, 'brier');
  near(m.brier, m.calibration - m.resolution + m.uncertainty, 'the identity holds');
  assert.deepEqual(m.bins.map((b) => [b.confidence, b.n]), [[0.6, 3], [0.9, 3]]);
  assert.equal(murphy([]), null);
});

test('pipeline (S19): CT-T1 matching split and CT-T3 calibration on the synthetic fixture', () => {
  const ct1 = results.scales.filter((x) => x.step === 'ct-t1');
  assert.ok(ct1.length === 2, 'one CT-T1 scale per form');
  for (const x of ct1) {
    assert.equal(x.matching.consistent.items, 2, 'two matching-consistent items per form');
    assert.equal(x.matching.inconsistent.items, 6);
    assert.ok(x.matching.consistent.responses > 0 && x.matching.inconsistent.responses > 0);
  }
  for (const x of results.scales.filter((y) => y.step !== 'ct-t1')) assert.equal(x.matching, null, `${x.label}: no matching split`);
  assert.deepEqual(results.calibration.map((c) => c.formId), ['A', 'B']);
  for (const c of results.calibration) {
    assert.ok(c.murphy && c.murphy.n > 0, c.formId);
    assert.ok(Math.abs(c.murphy.brier - (c.murphy.calibration - c.murphy.resolution + c.murphy.uncertainty)) < 1e-9, `${c.formId}: identity`);
    for (const k of ['diagnostic', 'nonDiagnostic', 'misleading']) assert.ok(c.revision[k].n > 0, `${c.formId} ${k}`);
  }
  const csv = calibrationCsv(results).replace(/^\uFEFF/, '').split('\r\n')[0].split(',');
  assert.deepEqual(csv, CALIBRATION_COLUMNS);
  const md = markdown(results, PILOT_CONFIG);
  assert.ok(md.includes('## CT-T1: matching-consistent and matching-inconsistent items (D-74)'));
  assert.ok(md.includes('## CT-T3: Brier decomposition and revision by kind of evidence (D-73)'));
});

test('person x stimulus variance split (S20, P-3), worked by hand', () => {
  // Persons x stimuli:   s1  s2   person mean
  //                p1     2   4   3
  //                p2     3   5   4
  //                p3     5   5   5
  //                p4     6  10   8
  // stimulus means 4 and 6; grand mean M = 40 / 8 = 5.
  // SS_p = 2 [(3-5)^2 + (4-5)^2 + 0 + (8-5)^2] = 2 x 14 = 28, df 3, MS_p = 28/3
  // SS_s = 4 [(4-5)^2 + (6-5)^2] = 8, df 1, MS_s = 8
  // SS_total = 9+1+4+0+0+0+1+25 = 40; SS_res = 40 - 28 - 8 = 4, df 3, MS_res = 4/3
  // var(ps,e) = 4/3; var(p) = (28/3 - 4/3) / 2 = 4; var(s) = (8 - 4/3) / 4 = 5/3; total 7
  // E rho^2(2) = 4 / (4 + (4/3)/2) = 6/7; Phi(2) = 4 / (4 + (5/3 + 4/3)/2) = 8/11
  // E rho^2(1) = 4 / (4 + 4/3) = 3/4;    Phi(1) = 4 / (4 + 3) = 4/7
  const near = (a, b, msg) => close(a, b, 1e-12, msg);
  const g = personByStimulus([[2, 4], [3, 5], [5, 5], [6, 10]]);
  near(g.grandMean, 5, 'M');
  near(g.ss.person, 28, 'SS_p');
  near(g.ss.stimulus, 8, 'SS_s');
  near(g.ss.residual, 4, 'SS_res');
  assert.deepEqual(g.df, { person: 3, stimulus: 1, residual: 3 });
  near(g.variance.person, 4, 'var p');
  near(g.variance.stimulus, 5 / 3, 'var s');
  near(g.variance.residual, 4 / 3, 'var ps,e');
  near(g.share.person, 4 / 7, 'share p');
  assert.deepEqual(g.truncated, []);
  const d = (n) => g.dStudy.find((x) => x.stimuli === n);
  near(d(2).g, 6 / 7, 'G(2)');
  near(d(2).phi, 8 / 11, 'Phi(2)');
  near(d(1).g, 3 / 4, 'G(1)');
  near(d(1).phi, 4 / 7, 'Phi(1)');
  near(d(4).g, 4 / (4 + 1 / 3), 'G(4)');
  // A negative estimate is set to 0 and reported. [[1,2],[2,1]]: M 1.5, SS_p = SS_s = 0,
  // SS_res = 1, MS_res = 1; var(p) = (0 - 1)/2 = -0.5 and var(s) = -0.5, both truncated.
  const neg = personByStimulus([[1, 2], [2, 1]]);
  assert.deepEqual(neg.truncated, ['person', 'stimulus']);
  near(neg.estimate.person, -0.5, 'raw estimate kept');
  assert.equal(neg.variance.person, 0);
  assert.equal(neg.dStudy[0].g, 0);
  // No spread at all: no variance, no coefficient, and no floating-point dust.
  const flat = personByStimulus([[2 / 3, 2 / 3], [2 / 3, 2 / 3], [2 / 3, 2 / 3]]);
  assert.deepEqual(flat.variance, { person: 0, stimulus: 0, residual: 0 });
  assert.equal(flat.share.person, null);
  assert.equal(flat.dStudy[1].g, null);
  // Too small, or missing values: null.
  assert.equal(personByStimulus([[1, 2]]), null);
  assert.equal(personByStimulus([[1, null], [2, 3]]), null);
});

test('synthetic fixture: the planted CR-T1 stimulus effect is found, and every multi-stimulus task is analysed', () => {
  const rows = results.gstudy;
  for (const [task, inds] of Object.entries(GSTUDY_INDICATORS)) {
    for (const formId of ['A', 'B']) for (const ind of inds) assert.ok(rows.some((r) => r.taskId === task && r.formId === formId && r.indicator === ind), `${task} ${formId} ${ind}`);
  }
  for (const formId of ['A', 'B']) {
    const r = rows.find((x) => x.taskId === PLANTED.stimulusTask && x.formId === formId && x.indicator === 'fluency');
    assert.equal(r.complete, r.respondents);
    assert.ok(r.complete >= 30, `${formId}: ${r.complete} complete`);
    // Planted: means 2 ideas apart, so var(s) near 2 (the variance of the two means, divisor 1),
    // and a person variance from the creativity level (1.5^2 x var(level), before clamping).
    assert.ok(r.components.variance.stimulus > 1 && r.components.variance.stimulus < 3, `${formId}: var(s) ${r.components.variance.stimulus}`);
    assert.ok(r.components.variance.person > 0.5, `${formId}: var(p) ${r.components.variance.person}`);
    // The order is seeded, so the planted stimulus effect does not show as an order effect.
    assert.ok(r.order.lo < 0 && r.order.hi > 0, `${formId}: order interval ${r.order.lo} to ${r.order.hi}`);
  }
  // A scripted task has no person variance to find.
  const flat = rows.find((x) => x.taskId === 'cr-t2' && x.formId === 'A' && x.indicator === 'fluency');
  assert.equal(flat.components.variance.person, 0);
  const head = gstudyCsv(results).replace(/^\uFEFF/, '').split('\r\n')[0].split(',');
  assert.deepEqual(head, GSTUDY_COLUMNS);
  const md = markdown(results, TEST_CONFIG, { generatedAt: 'x' });
  assert.match(md, /## Multi-stimulus tasks: person, stimulus and person-by-stimulus variance \(S20\)/);
  assert.match(md, /\| CR-T1 \| A \| fluency \|/);
});

test('pipeline on the synthetic fixture: labelled synthetic, design recovered', () => {
  assert.equal(results.synthetic, true);
  const s = results.sample;
  assert.ok(s.equatingSample > 0 && s.retestSample > 0);
  assert.equal(s.byWindow[1], s.participants, 'everyone sits window 1');
  assert.ok(s.firstForm.A > 0 && s.firstForm.B > 0, 'both form orders');
  // The two retest participants outside 14 to 28 days are left out (if they consented).
  const ct2 = results.measures.find((m) => m.measure === 'ct-t2.CT2');
  assert.ok(ct2.retest.excluded.interval >= 1);
  assert.ok(ct2.retest.days.min >= 14 && ct2.retest.days.max <= 28);
  // Planted: form B items harder for CT-T2 and CT-T4.
  for (const m of ['ct-t2.CT2', 'ct-t4.CT4']) assert.ok(results.measures.find((x) => x.measure === m).equating.result.formDifference < 0, `${m}: form B lower`);
  // Self-report items share one latent level, so every whole-skill scale is internally consistent.
  for (const x of results.scales.filter((y) => y.step === 'self-report' && y.facet === null)) assert.ok(x.alpha > 0.7 && x.omega.value > 0.7, x.label);
  // Planted DIF: the item made harder for the focal group has the most negative MH delta on its scale.
  const ct2a = results.scales.find((x) => x.step === PLANTED.difTask && x.formId === 'A');
  assert.ok(ct2a.dif.reported);
  const worst = [...ct2a.items].filter((it) => it.dif.deltaMH !== null).sort((a, b) => a.dif.deltaMH - b.dif.deltaMH)[0];
  assert.equal(worst.id, synth.difItem);
  const largest = [...ct2a.items].filter((it) => it.dif.chi2MH !== null).sort((a, b) => b.dif.chi2MH - a.dif.chi2MH)[0];
  assert.equal(largest.id, synth.difItem, 'and the largest MH chi-square');
  // The retest correlation of a self-report measure is positive and gives a usable SEM.
  const sk = results.measures.find((m) => m.skillId === 'critical' && m.measure === 'self-report.skill');
  assert.ok(sk.retest.result.correlation.r > 0.5 && sk.sem.retest.sem > 0);
  // The synthetic runner records no timer, so no step has extended-attempt counts (D-21).
  assert.ok(results.durations.every((d) => d.timed === null && d.extended === null));
  // No pilot code ends in E, so no retrospective item is asked or scored (D-63).
  assert.ok(!results.measures.some((m) => m.measure.includes('retrospective')));
});

test('pipeline: default settings apply no rule, and the candidate RCI file is marked as not applied', () => {
  const all = results.scales.flatMap((x) => x.decisions);
  assert.ok(all.length > 0 && all.every((d) => d.status === 'not applied'));
  const c = rciCandidates(results);
  assert.match(c.status, /^CANDIDATE: not applied/);
  assert.equal(c.synthetic, true);
  assert.ok(Object.keys(c.parameters).length > 0);
  for (const [id, p] of Object.entries(c.parameters)) {
    assert.match(id, /^[a-z]+\.[a-z0-9-]+\.[A-Za-z0-9.]+$/);
    assert.ok(p.reliability < 1 && p.sd > 0);
  }
  assert.equal(RCI_CONFIG.enabled, false, 'the tool is unchanged');
  assert.deepEqual(RCI_CONFIG.parameters, {});
  const md = markdown(results, TEST_CONFIG, { generatedAt: 'now' });
  assert.ok(md.includes(SYNTHETIC_BANNER));
  assert.ok(!/improv|declin/i.test(md), 'no individual change wording');
});

test('run.js writes every output file and refuses missing inputs', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pilot-'));
  const f = (k) => join(SYNTHETIC_DIR, `synthetic-${k}.csv`);
  const { files } = await runPilotAnalysis({ responses: f('responses'), scores: f('scores'), sittings: f('sittings'), out: dir });
  assert.deepEqual(files.map((x) => x.slice(dir.length + 1)), ['report.md', 'scales.csv', 'items.csv', 'measures.csv', 'durations.csv', 'practice.csv', 'rci-candidates.json', 'validity.csv', 'calibration.csv', 'gstudy.csv']);
  const noExternal = (await readFile(join(dir, 'validity.csv'), 'utf8')).split('\n').filter(Boolean);
  assert.ok(noExternal.length > 1 && noExternal.every((l, i) => i === 0 || !l.includes(',unit-ext,')), 'without external.csv only the pairs within the tool');
  const withExternal = await runPilotAnalysis({ responses: f('responses'), scores: f('scores'), sittings: f('sittings'), external: f('external'), out: dir });
  assert.ok(withExternal.results.validity.provided);
  assert.ok((await readFile(join(dir, 'validity.csv'), 'utf8')).includes(',unit-ext,'));
  assert.ok((await readFile(join(dir, 'report.md'), 'utf8')).includes('### Score units against the external measures'));
  assert.ok((await readFile(join(dir, 'report.md'), 'utf8')).startsWith('# Pilot analysis\n\n> **SYNTHETIC DATA.'));
  await assert.rejects(runPilotAnalysis({ responses: f('responses'), out: dir }), /--responses, --scores and --sittings/);
  assert.deepEqual(parseArgs(['--out', 'x', '--scores', 'y']), { out: 'x', scores: 'y' });
  assert.throws(() => parseArgs(['oops']), /Unexpected argument/);
});

test('the analysis scripts make no network calls', async () => {
  const files = ['config.js', 'run.js', ...(await readdir('analysis/lib')).map((x) => `lib/${x}`)];
  for (const f of files) {
    const src = await readFile(join('analysis', f), 'utf8');
    assert.ok(!/node:(https?|net|dgram|tls)|\bfetch\(|XMLHttpRequest/.test(src), f);
  }
});

test('extended attempts (D-21): timed attempts per step in the first window, and how many added time', () => {
  const sittings = new Map([['S1', { window: 1 }], ['S2', { window: 1 }], ['S3', { window: 2 }]]);
  const row = (sittingId, measure, value) => ({ sittingId, skillId: 'creativity', measure, value });
  const data = { sittings, scores: [
    row('S1', 'cr-t1.extendedMs', 0), row('S2', 'cr-t1.extendedMs', 60000), row('S3', 'cr-t1.extendedMs', 60000),
    row('S1', 'cr-t1.activeMs', 200000), row('S1', 'cr-t1.fluency', 6),
  ] };
  const out = extendedAttempts(data, { windows: { first: 1 } });
  assert.deepEqual([...out.entries()], [['creativity|cr-t1', { timed: 2, extended: 1 }]], 'window 2 is not counted');
});

// ------------------------------------------------------------------ S16: practice exposure (D-69)

test('ols against a hand-worked simple regression', () => {
  // x = 0, 1, 2, 3; y = 1, 3, 2, 5. xbar 1.5, ybar 2.75, Sxx 5, Sxy 5.5: slope 1.1, intercept 1.1.
  // Fitted 1.1, 2.2, 3.3, 4.4; residuals -0.1, 0.8, -1.3, 0.6; RSS 2.70; df 2; sigma^2 1.35.
  // SE(slope) = sqrt(1.35 / 5) = 0.519615; SE(intercept) = sqrt(1.35 (1/4 + 2.25/5)) = 0.972111.
  // t(0.975, 2) = 4.302653 (table), so the slope interval is 1.1 +- 2.235720.
  const fit = ols([[1, 0], [1, 1], [1, 2], [1, 3]], [1, 3, 2, 5]);
  close(fit.coef[0], 1.1, 1e-9); close(fit.coef[1], 1.1, 1e-9);
  close(fit.se[1], 0.519615, 1e-6); close(fit.se[0], 0.972111, 1e-6);
  assert.equal(fit.df, 2);
  close(fit.ci[1].lo, 1.1 - 2.235720, 1e-4); close(fit.ci[1].hi, 1.1 + 2.235720, 1e-4);
  assert.equal(ols([[1, 1], [1, 1], [1, 1]], [1, 2, 3]), null, 'singular');
  assert.equal(ols([[1, 0], [1, 1]], [1, 2]), null, 'no residual degrees of freedom');
});

test('practiceAdjustedChange recovers an exact model, and says when practice or order cannot be estimated', () => {
  // change = 0.2 + 0.1 order + 0.05 practice, exactly, order +-0.5.
  const people = [['AB', 0], ['AB', 2], ['AB', 4], ['BA', 0], ['BA', 1], ['BA', 3]].map(([order, practice]) => ({ order, practice, change: 0.2 + 0.1 * (order === 'BA' ? 0.5 : -0.5) + 0.05 * practice }));
  const r = practiceAdjustedChange(people);
  assert.equal(r.n, 6); assert.equal(r.anyPractice, 4);
  close(r.model.intercept.estimate, 0.2); close(r.model.order.estimate, 0.1); close(r.model.practice.estimate, 0.05);
  close(r.model.practice.se, 0, 1e-9);
  assert.equal(r.reason, null);
  const flat = practiceAdjustedChange(people.map((p) => ({ ...p, practice: 2 })));
  assert.equal(flat.model.practice, null);
  assert.match(flat.reason, /does not vary/);
  const oneOrder = practiceAdjustedChange(people.map((p) => ({ ...p, order: 'AB' })));
  assert.equal(oneOrder.model.order, null);
  assert.match(oneOrder.reason, /one form order/);
  assert.equal(practiceAdjustedChange(people.slice(0, 3)).model, null, 'fewer than 4');
});

test('practice columns: empty off programme sittings, not recorded for migrated ones, round trip of practiceByTask', () => {
  const tasks = [{ taskId: 'ct-t1', attempts: 3, completed: 2, activeMs: 4000 }, { taskId: 'ct-t2', attempts: 0, completed: 0, activeMs: 0 }];
  const prog = { programme: { code: 'X1-1' }, practiceExposure: { recordedAt: '2027-01-01T00:00:00.000Z', tasks } };
  const c = practiceColumns(prog);
  assert.deepEqual(c, { practiceRecorded: true, practiceAttempts: 3, practiceCompleted: 2, practiceActiveMs: 4000, practiceByTask: 'ct-t1:3:2:4000;ct-t2:0:0:0' });
  assert.deepEqual(parsePracticeByTask(c.practiceByTask), tasks);
  const unknown = practiceColumns({ ...prog, practiceExposure: { ...prog.practiceExposure, tasks: [{ ...tasks[0], activeMs: null }] } });
  assert.equal(unknown.practiceActiveMs, null);
  assert.deepEqual(parsePracticeByTask(unknown.practiceByTask), [{ ...tasks[0], activeMs: null }]);
  assert.equal(practiceColumns({ programme: { code: 'X1-1' }, practiceExposure: null }).practiceRecorded, false);
  assert.equal(practiceColumns({ programme: null }).practiceRecorded, null);
  assert.deepEqual(parsePracticeByTask(''), []);
  assert.deepEqual(exposureOf({ recorded: true, tasks }, null), { attempts: 3, activeMs: 4000 }, 'all tasks for a self-report measure');
  assert.equal(exposureOf(null, 'ct-t1'), null);
});

test('synthetic fixture: practice exposure by task is reported, and the planted CT-T4 practice effect is found', () => {
  const t = results.practice.find((x) => x.taskId === PLANTED.practiceTask);
  assert.ok(t.first.n > 0 && t.between.n > 0);
  assert.equal(t.first.notRecorded, 0);
  assert.ok(t.between.meanAttempts > 0);
  const ct4 = results.measures.find((m) => m.measure === 'ct-t4.CT4').practice;
  const ct2 = results.measures.find((m) => m.measure === 'ct-t2.CT2').practice;
  assert.ok(ct4.model.practice.estimate > 0 && ct4.model.practice.ci.lo > 0, 'the planted effect: positive, interval above zero');
  assert.ok(ct2.model.practice.ci.lo < 0 && ct2.model.practice.ci.hi > 0, 'no planted effect on CT-T2: the interval includes zero');
  const md = markdown(results, TEST_CONFIG, {});
  assert.match(md, /## Practice exposure by task/);
  assert.match(md, /with practice as a covariate/);
});

// ------------------------------------------------------------------ validity strand (S17)

test('Fisher interval: worked by hand', () => {
  // r = 0.5, n = 28: atanh(0.5) = 0.549306; se = 1 / sqrt(25) = 0.2; half = 1.959964 x 0.2 = 0.391993.
  // Interval: tanh(0.157313) = 0.156040 to tanh(0.941299) = 0.735.
  const c = fisherInterval(0.5, 28);
  close(c.lo, Math.tanh(0.549306 - 0.391993), 1e-5);
  close(c.hi, Math.tanh(0.549306 + 0.391993), 1e-5);
  close(c.lo, 0.15604, 1e-4);
  // One control uses n - 4: n = 29 gives the same interval as n = 28 with no control.
  close(fisherInterval(0.5, 29, { controls: 1 }).lo, c.lo, 1e-12);
  assert.deepEqual(fisherInterval(0.5, 5, { controls: 2 }), { lo: null, hi: null }, 'n - 3 - k below 1');
  assert.deepEqual(fisherInterval(1, 30), { lo: null, hi: null });
  assert.deepEqual(fisherInterval(null, 30), { lo: null, hi: null });
});

test('partial correlation: one control worked by hand, two controls against the recursion', () => {
  // x = 1 3 2 5 4, y = 2 1 4 3 5, z = 1 2 3 4 5, all with mean 3.
  // Sxx = Syy = Szz = 10; Sxy = 3, Sxz = 8, Syz = 8, so r_xy = 0.3, r_xz = r_yz = 0.8.
  // r_xy.z = (0.3 - 0.8 x 0.8) / sqrt((1 - 0.64)(1 - 0.64)) = -0.34 / 0.36 = -17/18.
  const x = [1, 3, 2, 5, 4];
  const y = [2, 1, 4, 3, 5];
  const z = [1, 2, 3, 4, 5];
  close(partialCorrelation(x, y, z.map((v) => [v])), -17 / 18, 1e-12);
  assert.ok(Math.abs(partialCorrelation(x, y, []) - 0.3) < 1e-12, 'no controls is the plain r');
  // Residuals of x on z: slope Sxz / Szz = 0.8, so residuals x - 3 - 0.8 (z - 3) = 0.6, 0.6 -> check the first.
  close(residuals(x, z.map((v) => [v]))[0], 1 - 3 - 0.8 * (1 - 3), 1e-12);
  // Two controls: r_xy.z1z2 = (r_xy.z1 - r_xz2.z1 r_yz2.z1) / sqrt((1 - r_xz2.z1^2)(1 - r_yz2.z1^2)).
  const w = [3, 1, 4, 1, 5];
  const rec = (a, b, c) => partialCorrelation(a, b, c.map((v) => [v]));
  const rxy = rec(x, y, z);
  const rxw = rec(x, w, z);
  const ryw = rec(y, w, z);
  const expected = (rxy - rxw * ryw) / Math.sqrt((1 - rxw ** 2) * (1 - ryw ** 2));
  close(partialCorrelation(x, y, z.map((v, i) => [v, w[i]])), expected, 1e-10);
  assert.equal(partialCorrelation(x, y, z.map((v) => [v, 2 * v])), null, 'collinear controls: no answer, not a wrong one');
});

test('pair correlation aligns participants, uses listwise cases, and averages through Fisher z', () => {
  const m = (o) => new Map(Object.entries(o));
  const a = align(m({ p: 1, q: 2, r: 3 }), m({ q: 5, r: 6, s: 7 }));
  assert.deepEqual(a.ids, ['q', 'r']);
  const x = m({ a: 1, b: 3, c: 2, d: 5, e: 4, f: 9 });
  const y = m({ a: 2, b: 1, c: 4, d: 3, e: 5 });
  const z = m({ a: 1, b: 2, c: 3, d: 4, e: 5, f: 6 });
  const r = pairCorrelation(x, y, [z]);
  assert.equal(r.n, 5, 'f has no y');
  close(r.r, 0.3, 1e-12);
  close(r.partial.r, -17 / 18, 1e-12);
  assert.equal(r.partial.controls, 1);
  // n 5 with one control leaves 1 degree of freedom: half-width 1.959964, so lo = tanh(atanh(-17/18) - 1.959964).
  close(r.partial.lo, Math.tanh(Math.atanh(-17 / 18) - 1.959964), 1e-5);
  assert.equal(pairCorrelation(x, y, [z, z]).partial.r, null, 'identical controls are collinear');
  assert.equal(pairCorrelation(m({ a: 1, b: 2, c: 4, d: 3 }), m({ a: 2, b: 1, c: 3, d: 5 }), [m({ a: 1, b: 2, c: 3, d: 4 })]).partial.lo, null, 'n - 3 - k below 1');
  close(meanCorrelation([0.5, 0.5]), 0.5, 1e-12);
  close(meanCorrelation([0.6, null, 1]), 0.6, 1e-12, 'a correlation of 1 and a null are left out');
  assert.equal(meanCorrelation([]), null);
});

test('external.csv: columns, exclusions, earliest date kept', () => {
  assert.deepEqual(EXTERNAL_COLUMNS, ['participantId', 'measureId', 'score', 'date']);
  const data = { sittings: new Map([['S1', { participantId: 'P-A' }], ['S2', { participantId: 'P-B' }]]) };
  const text = toCsv(EXTERNAL_COLUMNS, [
    { participantId: 'P-A', measureId: 'aot', score: 3.5, date: '2027-02-02' },
    { participantId: 'P-A', measureId: 'aot', score: 4, date: '2027-02-01' }, // earlier: kept
    { participantId: 'P-B', measureId: 'aot', score: 2, date: '2027-02-01T10:00:00Z' },
    { participantId: 'P-C', measureId: 'aot', score: 2, date: '2027-02-01' }, // not in the sample
    { participantId: 'P-A', measureId: 'made-up', score: 2, date: '2027-02-01' },
    { participantId: 'P-A', measureId: 'ibs', score: 'high', date: '2027-02-01' },
    { participantId: 'P-A', measureId: 'ibs', score: '', date: '2027-02-01' },
    { participantId: 'P-A', measureId: 'ibs', score: 3, date: 'yesterday' },
  ]);
  const e = loadExternal(text, data);
  assert.deepEqual(e.excluded, { unknownMeasure: 1, badScore: 2, badDate: 1, notInSample: 1, repeated: 1 });
  assert.equal(e.values.get('aot').get('P-A'), 4);
  assert.equal(e.values.get('aot').get('P-B'), 2);
  assert.equal(e.values.has('ibs'), false);
  assert.deepEqual(e.dates, { min: '2027-02-01', max: '2027-02-01' });
  assert.throws(() => loadExternal('participantId,score\nP-A,1\n', data), /missing column\(s\) measureId, date/);
  assert.equal(loadExternal(toCsv(EXTERNAL_COLUMNS, []), data).rows, 0);
});

test('measures: every external identifier is unique, every anchor names a score unit, placeholders are marked', () => {
  const ids = EXTERNAL_MEASURES.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(SCORE_UNITS.map((u) => u.id)).size, SCORE_UNITS.length);
  for (const m of EXTERNAL_MEASURES) {
    for (const a of m.anchors) assert.ok(SCORE_UNITS.some((u) => u.skillId === a.skillId && u.method === a.method && (!a.steps || a.steps.includes(u.step))), `${m.id} anchor`);
    if (/^PLACEHOLDER/.test(m.instrument)) assert.ok(['english-reading', 'social-desirability', 'coach-writing'].includes(m.id), `${m.id}: a placeholder instrument is expected only where Hult chooses`);
  }
  for (const id of Object.values(PILOT_CONFIG.validity.covariates)) assert.equal(externalById(id).defaultType, 'covariate');
  const unit = (id) => SCORE_UNITS.find((u) => u.id === id);
  assert.equal(predictedType(unit('critical:self-report'), externalById('aot')), 'convergent');
  assert.equal(predictedType(unit('curiosity:self-report'), externalById('aot')), 'discriminant');
  assert.equal(predictedType(unit('curiosity:cu-t1'), externalById('ec-interest')), 'convergent');
  assert.equal(predictedType(unit('curiosity:cu-t2'), externalById('ec-interest')), 'discriminant', 'CU-T2 is a fluency count, not interest curiosity');
  assert.equal(predictedType(unit('communication:cm-t1'), externalById('coach-writing')), 'criterion');
  assert.equal(predictedType(unit('critical:ct-t1'), externalById('english-reading')), 'covariate');
  assert.ok(!SCORE_UNITS.some((u) => /composite|total/i.test(u.label)), 'no composite across tasks (global rule)');
});

// A hand-built cohort: six participants on form A. Self-report 1 to 6, CT-T2 2 1 4 3 6 5, aot equal
// to the self-report. r(self-report, CT-T2) = 14.5 / 17.5: dx = -2.5 -1.5 -0.5 0.5 1.5 2.5,
// dy = -1.5 -2.5 0.5 -0.5 2.5 1.5, sum of dx dy = 3.75 + 3.75 - 0.25 - 0.25 + 3.75 + 3.75 = 14.5, Sxx = 17.5.
function handData() {
  const people = ['P-1', 'P-2', 'P-3', 'P-4', 'P-5', 'P-6'];
  const sittings = new Map(people.map((p, i) => [`S${i}`, { sittingId: `S${i}`, participantId: p, window: 1, formId: 'A', startedAt: `2027-01-0${i + 1}T09:00:00Z`, skillId: 'critical' }]));
  const sr = [1, 2, 3, 4, 5, 6];
  const t2 = [2, 1, 4, 3, 6, 5];
  const scores = people.flatMap((p, i) => [
    { sittingId: `S${i}`, participantId: p, skillId: 'critical', measure: 'self-report.skill', scale: 'mean 1-5', value: sr[i] },
    { sittingId: `S${i}`, participantId: p, skillId: 'critical', measure: 'ct-t2.CT2', scale: 'proportion', value: t2[i] },
  ]);
  return { data: { sittings, scores }, people, sr };
}

test('validity: a hand-built cohort gives the hand-worked correlation, and no verdict while cut-offs are placeholders', () => {
  const { data, people, sr } = handData();
  const aot = new Map(people.map((p, i) => [p, sr[i]]));
  const v = analyseValidity(data, { values: new Map([['aot', aot]]), excluded: {}, rows: 6, dates: {} }, PILOT_CONFIG);
  const pair = v.pairs.find((p) => p.a === 'critical:self-report' && p.b === 'critical:ct-t2');
  close(pair.r, 14.5 / 17.5, 1e-12);
  assert.equal(pair.block, 'same skill, different method');
  assert.equal(pair.predicted, 'convergent');
  assert.equal(pair.status, 'not applied');
  const own = v.pairs.find((p) => p.kind === 'unit-ext' && p.a === 'critical:self-report');
  assert.equal(own.predicted, 'convergent');
  close(own.r, 1, 1e-9);
  assert.equal(own.lo, null, 'no interval at r = 1');
  assert.equal(v.pairs.find((p) => p.a === 'critical:ct-t2' && p.b === 'aot').predicted, 'discriminant', 'CT-T2 is not an anchor of aot');
  // Units with no data have no pairs with a correlation.
  assert.ok(v.pairs.filter((p) => p.skillA === 'curiosity').every((p) => p.r === null && p.n === 0));
  // Test-only cut-offs (not proposals): the verdicts follow the prediction.
  const cfg = mergeConfig(PILOT_CONFIG, { minN: { validity: 5 }, validity: { convergentMin: 0.5, discriminantMax: 0.3, covariateMax: 0.5 } });
  const w = analyseValidity(data, { values: new Map([['aot', aot]]), excluded: {}, rows: 6, dates: {} }, cfg);
  assert.equal(w.pairs.find((p) => p.a === 'critical:self-report' && p.b === 'critical:ct-t2').status, 'consistent');
  assert.equal(w.pairs.find((p) => p.a === 'critical:ct-t2' && p.b === 'aot').status, 'inconsistent', 'r about 0.83 is not near zero');
  const strict = analyseValidity(data, { values: new Map([['aot', aot]]), excluded: {}, rows: 6, dates: {} }, mergeConfig(cfg, { minN: { validity: 7 } }));
  assert.match(strict.pairs.find((p) => p.a === 'critical:ct-t2' && p.b === 'aot').reason, /below minN/);
  // Without external.csv: no external pairs, and the report says so.
  const none = analyseValidity(data, null, PILOT_CONFIG);
  assert.equal(none.provided, false);
  assert.ok(none.pairs.every((p) => p.kind === 'unit-unit'));
});

test('validity: scores are standardised within form, so a form difference is not a correlation', () => {
  const { data } = handData();
  // Move the last three participants to form B and add 100 to their scores: r must not change.
  for (const s of ['S3', 'S4', 'S5']) data.sittings.get(s).formId = 'B';
  const before = unitValues(data, PILOT_CONFIG);
  assert.equal(before.get('critical:ct-t2').size, 6);
  for (const r of data.scores) if (['S3', 'S4', 'S5'].includes(r.sittingId)) r.value += 100;
  const after = unitValues(data, PILOT_CONFIG);
  for (const [k, x] of before.get('critical:ct-t2')) close(after.get('critical:ct-t2').get(k), x, 1e-9);
  // A form with fewer than three people drops out: five on form A and one on form B leaves five.
  for (const k of ['S0', 'S1', 'S2', 'S3', 'S4']) data.sittings.get(k).formId = 'A';
  assert.equal(unitValues(data, PILOT_CONFIG).get('critical:ct-t2').size, 5);
  // A form with no spread drops out too (also float noise).
  for (const r of data.scores) if (r.measure === 'ct-t2.CT2' && ['S0', 'S1', 'S2', 'S3', 'S4'].includes(r.sittingId)) r.value = 0.1 + 1e-14 * Number(r.sittingId.slice(1));
  assert.equal(unitValues(data, PILOT_CONFIG).get('critical:ct-t2').size, 0);
});

test('validity on the synthetic fixture: the planted reading-loaded task is recovered', () => {
  const v = results.validity;
  assert.ok(v.provided);
  // Participants who did not agree to evaluation have external rows that are left out.
  assert.ok(v.external.excluded.notInSample > 0);
  assert.equal(v.external.excluded.unknownMeasure, 0);
  const n = results.sample.participants;
  assert.ok(v.external.measures.every((m) => m.n <= n && m.n > 0.9 * n));
  const row = (id) => v.covariateTable.find((r) => r.unit === id);
  const t4 = row(`critical:${PLANTED.readingTask}`);
  const t2 = row(`critical:${PLANTED.difTask}`);
  assert.ok(t4.reading.r > 0.6, `CT-T4 loads on reading: ${t4.reading.r}`);
  assert.ok(t4.reading.lo > 0.4, 'and the interval is well above zero');
  assert.equal(t4.readingExceedsOwn, true);
  assert.ok(Math.abs(t2.reading.r) < 0.5, `CT-T2 does not: ${t2.reading.r}`);
  assert.equal(t2.readingExceedsOwn, false);
  assert.ok(t4.reading.r - t2.reading.r > 0.3);
  // The self-report scores of the skills are not reading-loaded to the same degree.
  for (const r of v.covariateTable.filter((x) => x.method === 'self-report')) assert.ok(r.reading.r < t4.reading.r, r.unit);
  // Controlling for reading lowers the task's correlation with a critical-thinking anchor less for CT-T2 than the reading-loaded CT-T4's link to the self-report.
  const sr4 = v.pairs.find((p) => p.a === 'critical:self-report' && p.b === `critical:${PLANTED.readingTask}`);
  assert.ok(sr4.partial.r < sr4.r, 'the self-report link of the reading-loaded task falls when reading and numeracy are controlled');
  // Multitrait-multimethod: same skill across methods exceeds other skills across methods, and the
  // discriminant anchors (personality, social desirability) sit near zero.
  for (const s of v.skillSummary.filter((x) => x.convergent.pairs > 0)) {
    assert.ok(s.convergent.mean > s.differentSkillDifferentMethod.meanAbs, `${s.skillId}: convergent above other skills across methods`);
    assert.ok(s.exceedsHeterotrait.compared > 0);
  }
  const disc = v.pairs.filter((p) => p.kind === 'unit-ext' && /^(ipip-|social-)/.test(p.b) && p.n > 0).map((p) => Math.abs(p.r));
  assert.ok(disc.length > 20);
  assert.ok(disc.reduce((a, b) => a + b, 0) / disc.length < 0.2, 'mean |r| with personality and social desirability is small');
  // Tasks with scripted answers have no spread: no correlation, not a zero.
  const cu = v.pairs.filter((p) => p.a === 'curiosity:cu-t1' || p.b === 'curiosity:cu-t1');
  assert.ok(cu.length > 0 && cu.every((p) => p.r === null && p.n === 0));
  // Default settings give no verdict.
  assert.ok(v.pairs.every((p) => ['descriptive', 'not applied'].includes(p.status)));
  assert.ok(v.covariateTable.every((r) => r.status === 'not applied'));
});

test('validity.csv and the report section', () => {
  const csv = validityCsv(results);
  const [head, ...lines] = csv.replace(/^\uFEFF/, '').split('\r\n').filter(Boolean);
  assert.deepEqual(head.split(','), VALIDITY_COLUMNS);
  assert.equal(lines.length, results.validity.pairs.length);
  assert.ok(lines.some((l) => l.includes(',unit-ext,')));
  const md = markdown(results, TEST_CONFIG, { generatedAt: 'now' });
  for (const h of ['## Validity: convergent, discriminant and criterion evidence', '### Multitrait-multimethod summary per skill', '### Score units: correlations within the tool', '### Score units against the external measures', '### Correlation of each score with the reading and reasoning covariates']) assert.ok(md.includes(h), h);
  assert.ok(!/improv|declin/i.test(md));
  const bare = markdown({ ...results, validity: { ...results.validity, provided: false, external: null, pairs: results.validity.pairs.filter((p) => p.kind === 'unit-unit') } }, TEST_CONFIG, {});
  assert.ok(bare.includes('No external.csv was given'));
});

test('docs name every external measure and the analysis README documents external.csv', async () => {
  const plan = await readFile('docs/VALIDATION-PLAN.md', 'utf8');
  const readme = await readFile('analysis/README.md', 'utf8');
  for (const m of EXTERNAL_MEASURES) assert.ok(plan.includes(`\`${m.id}\``), `${m.id} in the plan`);
  for (const c of EXTERNAL_COLUMNS) assert.ok(plan.includes(`\`${c}\``) && readme.includes(`\`${c}\``), `${c} documented`);
  assert.ok(readme.includes('validity.csv') && plan.includes('validity.csv'));
});

// ------------------------------------------------------------------ S18: method factor and response-scale arms

test('method factor: a covariance matrix made exactly by the model gives back its loadings and omegas', async () => {
  const { methodFactor } = await import('../analysis/lib/method.js');
  // Six items; the last three negatively keyed. General loadings g, method loadings m (zero for
  // the "+" items), unique variance 0.4 each:
  //   sum g = 0.8 + 0.7 + 0.6 + 0.5 + 0.7 + 0.6 = 3.9, (sum g)^2 = 15.21
  //   sum m = 0.5 + 0.4 + 0.3 = 1.2, (sum m)^2 = 1.44; sum psi = 2.4; total = 19.05
  //   omega total = 16.65 / 19.05 = 0.874016; omega hierarchical = 15.21 / 19.05 = 0.798425
  //   method share = 1.44 / 19.05 = 0.075591
  const g = [0.8, 0.7, 0.6, 0.5, 0.7, 0.6];
  const m = [0, 0, 0, 0.5, 0.4, 0.3];
  const keying = ['+', '+', '+', '-', '-', '-'];
  const S = g.map((_, i) => g.map((_, j) => g[i] * g[j] + m[i] * m[j] + (i === j ? 0.4 : 0)));
  const r = methodFactor(S, keying);
  assert.ok(r.converged && !r.heywood);
  r.general.forEach((x, i) => close(x, g[i], 1e-6, `g${i}`));
  r.method.forEach((x, i) => close(x, m[i], 1e-6, `m${i}`));
  close(r.omegaTotal, 16.65 / 19.05, 1e-6);
  close(r.omegaHierarchical, 15.21 / 19.05, 1e-6);
  close(r.methodShare, 1.44 / 19.05, 1e-6);
  close(r.srmrMethod, 0, 1e-6, 'the model reproduces the matrix');
  assert.ok(r.srmrOne > 0.02, 'the one-factor model leaves the wording covariance unexplained');
  // With no method effect, the method share is nil and omega hierarchical equals one-factor omega:
  // (3.9)^2 / (15.21 + 2.4) = 0.863714.
  const S0 = g.map((_, i) => g.map((_, j) => g[i] * g[j] + (i === j ? 0.4 : 0)));
  const r0 = methodFactor(S0, keying);
  assert.ok(r0.methodShare < 1e-3, `method share ${r0.methodShare}`);
  close(r0.omegaHierarchical, 15.21 / 17.61, 1e-3);
  close(omegaFromCovariance(S0).omega, 15.21 / 17.61, 1e-6);
  // Fewer than three items of a keying: not fitted.
  assert.equal(methodFactor(S, ['+', '+', '+', '+', '-', '-']), null);
  assert.equal(methodFactor(S, ['-', '-', '-', '-', '-', '+']), null);
});

test('response-scale arms: self-report scales are split by arm, tasks are not', () => {
  const sr = results.scales.filter((s) => s.step === 'self-report');
  assert.ok(sr.length > 0 && sr.every((s) => s.responseScale === 'agreement' || s.responseScale === 'frequency'));
  assert.ok(sr.some((s) => s.responseScale === 'frequency') && sr.some((s) => s.responseScale === 'agreement'), 'both arms in the synthetic cohort');
  assert.ok(results.scales.filter((s) => s.step !== 'self-report').every((s) => s.responseScale === null));
  for (const s of sr) assert.match(s.label, new RegExp(`, ${s.responseScale} scale$`));
  // Each participant is on one arm: the two arms of a scale together hold each respondent once.
  const per = new Map();
  for (const s of sr.filter((x) => x.facet === null)) per.set(`${s.skillId}|${s.formId}`, (per.get(`${s.skillId}|${s.formId}`) || 0) + s.respondents);
  const comm = results.scales.filter((s) => s.skillId === 'communication' && s.step === 'cm-t1');
  for (const f of ['A', 'B']) {
    const t = comm.find((s) => s.formId === f);
    if (t) assert.equal(per.get(`communication|${f}`), t.respondents, `form ${f}: arms add up to the respondents`);
  }
});

test('synthetic fixture: the planted wording factor is found on the communication self-report only', () => {
  const whole = results.scales.filter((s) => s.step === 'self-report' && s.facet === null && s.methodFactor && s.methodFactor.usable);
  const planted = whole.filter((s) => s.skillId === PLANTED.methodSkill);
  const other = whole.filter((s) => s.skillId !== PLANTED.methodSkill);
  assert.ok(planted.length >= 2 && other.length >= 4);
  const minPlanted = Math.min(...planted.map((s) => s.methodFactor.methodShare));
  const maxOther = Math.max(...other.map((s) => s.methodFactor.methodShare));
  assert.ok(minPlanted > 2 * maxOther, `method share ${minPlanted.toFixed(3)} planted vs ${maxOther.toFixed(3)} elsewhere`);
  for (const s of planted) assert.ok(s.methodFactor.srmrMethod < s.methodFactor.srmrOne, 'the method model fits better where planted');
  // Positively keyed items have no method loading.
  for (const s of planted) for (const it of s.items) if (it.keying === '+') assert.equal(it.methodLoading, 0);
  const md = markdown(results, TEST_CONFIG);
  assert.match(md, /## Self-report scales: wording \(method\) factor/);
  assert.match(md, /## Self-report response scales \(D-72\)/);
});
