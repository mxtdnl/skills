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
import { markdown, rciCandidates, SYNTHETIC_BANNER } from '../analysis/lib/report.js';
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
  for (const v of [...Object.values(PILOT_CONFIG.minN), ...Object.values(PILOT_CONFIG.rules)]) {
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
  results = await analysePilot(data, synth.registry, TEST_CONFIG);
});

test('the committed synthetic fixture is up to date (npm run synthetic)', async () => {
  for (const kind of ['responses', 'scores', 'sittings']) {
    const disk = await readFile(join(SYNTHETIC_DIR, `synthetic-${kind}.csv`), 'utf8');
    assert.ok(disk === synth.csv[kind], `synthetic-${kind}.csv differs: run npm run synthetic`);
  }
  const readme = await readFile(join(SYNTHETIC_DIR, 'README.md'), 'utf8');
  assert.match(readme, /SYNTHETIC/);
  assert.ok((await readdir(SYNTHETIC_DIR)).every((f) => f === 'README.md' || f.startsWith('synthetic-')), 'every data file is named synthetic-');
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
  assert.deepEqual(files.map((x) => x.slice(dir.length + 1)), ['report.md', 'scales.csv', 'items.csv', 'measures.csv', 'durations.csv', 'practice.csv', 'rci-candidates.json']);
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
