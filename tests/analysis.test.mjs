// Pilot analysis scripts (S15, analysis/): the statistics in analysis/lib/psychometrics.mjs
// against values worked out by hand in the comments, reading and merging the CSV files, the
// decision rules, and a full run on the SYNTHETIC fixture, whose planted properties the analyses
// must find. The fixture is invented data for testing the scripts only.

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

import {
  normalCdf, normalQuantile, erfc, chiSquare1Upper, omegaFromCorrelation, omegaTotal, alphaIfDeleted,
  mantelHaenszel, standardisedDifference, iccAgreement, fisherInterval, welchDifference, linearEquating,
  semAndThreshold, cleanVariance, invert,
} from '../analysis/lib/psychometrics.mjs';
import { mergeFiles, kindOf, parseWindowId, InputRefused, pilotData } from '../analysis/lib/load.mjs';
import { itemValue } from '../analysis/lib/analyses.mjs';
import { itemRules, scaleRule, formRule, retestRule } from '../analysis/lib/rules.mjs';
import { PILOT_CONFIG, withOverrides, cutoff, isPlaceholder } from '../analysis/config.mjs';
import { runAnalyses, reportMarkdown, reportCsvs } from '../analysis/run.mjs';
import { syntheticCohort, FILES, NOISE_ITEM, DIF_ITEM, FORM_SHIFT } from '../analysis/synthetic/make-synthetic.mjs';
import { registry as loadRegistry } from './export-fixture.mjs';
import { RESPONSE_COLUMNS, SCORE_COLUMNS } from '../src/report/export.js';
import { toCsv } from '../src/report/csv.js';

const close = (a, b, eps = 1e-9, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg || ''} ${a} vs ${b}`);
const fixture = () => [
  { name: 'SYNTHETIC-cohort-responses.csv.gz', text: gunzipSync(readFileSync(FILES.responses)).toString('utf8') },
  { name: 'SYNTHETIC-cohort-scores.csv.gz', text: gunzipSync(readFileSync(FILES.scores)).toString('utf8') },
];
/** Cut-offs for the tests only: chosen to exercise the rules, not proposed for the pilot. */
const TEST_CUTOFFS = { itemAnalysisMinN: 30, difMinGroupN: 15, minItemRest: 0.2, difDeltaFlag: 1.5, difAlpha: 0.05, difSmdFlag: 0.5, maxFormD: 0.5, minRetest: 0.5, minReliability: 0.6 };

let reg;
let files;
let res;
before(async () => {
  reg = await loadRegistry();
  files = fixture();
  res = await runAnalyses(files, { config: withOverrides({ cutoffs: TEST_CUTOFFS }), registry: reg });
});

// ---------------------------------------------------------------- statistics

test('normal and chi-square distributions match standard table values', () => {
  close(normalCdf(0), 0.5, 1e-15);
  close(normalCdf(1.96), 0.9750021048517795, 1e-12); // table: 0.97500
  close(normalQuantile(0.975), 1.959963984540054, 1e-9); // table: 1.95996
  close(normalQuantile(0.5), 0, 1e-12);
  close(erfc(1), 0.1572992070502851, 1e-13); // erfc(1) = 0.15729920705...
  close(chiSquare1Upper(3.841458820694124), 0.05, 1e-12); // 5% point of chi-square(1): 3.8415
});

test('omega: a one-factor correlation matrix gives back its loadings', () => {
  // R_ij = l_i l_j for l = (0.8, 0.7, 0.6, 0.5). Principal axis recovers l exactly, and
  // omega = (sum l)^2 / ((sum l)^2 + sum(1 - l^2)) = 2.6^2 / (6.76 + 0.36 + 0.51 + 0.64 + 0.75)
  //       = 6.76 / 9.02 = 0.749445676...
  const l = [0.8, 0.7, 0.6, 0.5];
  const r = l.map((a, i) => l.map((b, j) => (i === j ? 1 : a * b)));
  const fit = omegaFromCorrelation(r);
  assert.ok(fit.converged);
  fit.loadings.forEach((x, i) => close(x, l[i], 1e-8, `loading ${i}`));
  close(fit.omega, 6.76 / 9.02, 1e-9);
  assert.equal(omegaFromCorrelation([[1, 0.5], [0.5, 1]]).omega, null, 'two items: not identified');
  // A Heywood case: loadings 0.95 and 0.9 with a third correlation too high for one factor.
  const h = omegaFromCorrelation([[1, 0.95, 0.95], [0.95, 1, 0.2], [0.95, 0.2, 1]]);
  assert.equal(h.heywood, true);
  assert.equal(h.omega, null);
  // Inverse: [[2, 1], [1, 2]]^-1 = [[2, -1], [-1, 2]] / 3.
  invert([[2, 1], [1, 2]]).flat().forEach((x, i) => close(x, [2, -1, -1, 2][i] / 3, 1e-12));
  assert.equal(invert([[1, 1], [1, 1]]), null);
});

test('omega and alpha-if-deleted on a data matrix (complete cases only)', () => {
  const m = [[1, 2, 1], [2, 2, 3], [3, 4, 3], [4, 5, 5], [5, 4, 4], [null, 1, 1]];
  const o = omegaTotal(m);
  assert.equal(o.n, 5, 'the row with a null is left out');
  assert.ok(o.omega > 0 && o.omega < 1);
  // alpha without item 0, for rows 1..5: items (2,1), (2,3), (4,3), (5,5), (4,4).
  //   var(2,2,4,5,4) = 7.2 / 4 = 1.8; var(1,3,3,5,4) = 8.8 / 4 = 2.2; totals 3,5,7,10,8:
  //   var = 29.2 / 4 = 7.3; alpha = 2 x (1 - 4.0 / 7.3) = 0.904109589...
  close(alphaIfDeleted(m)[0], 2 * (1 - 4.0 / 7.3), 1e-12);
});

test('Mantel-Haenszel and the standardised difference on a hand-worked example', () => {
  // Two items; item 0 is studied; matching on the total score (0, 1 or 2).
  //   total 1: reference 3 x (1,0) and 1 x (0,1): A = 3, B = 1; focal 1 x (1,0), 3 x (0,1): C = 1, D = 3; T = 8
  //   total 2: reference 2 x (1,1), focal 2 x (1,1): A = 2, B = 0, C = 2, D = 0; T = 4
  //   total 0: reference 1 x (0,0), focal 1 x (0,0): A = 0, B = 1, C = 0, D = 1; T = 2
  // alpha = sum(AD/T) / sum(BC/T) = (9/8) / (1/8) = 9; D-DIF = -2.35 ln 9 = -5.16347775...
  // E(A): 4 x 4 / 8 = 2, 2 x 4 / 4 = 2, 0; Var(A): 4x4x4x4 / (64 x 7) = 0.571428..., 0, 0.
  // sum A = 5, sum E = 4: chi-square = (|5 - 4| - 0.5)^2 / 0.571428... = 0.4375.
  // Standardised difference: total 1: focal mean 1/4, reference 3/4, weight 4; totals 2 and 0:
  // difference 0, weights 2 and 1. (4 x -0.5) / 7 = -0.285714...
  const rows = [];
  const add = (row, g, k) => { for (let i = 0; i < k; i += 1) rows.push([row, g]); };
  add([1, 0], 'yes', 3); add([0, 1], 'yes', 1); add([1, 0], 'no', 1); add([0, 1], 'no', 3);
  add([1, 1], 'yes', 2); add([1, 1], 'no', 2); add([0, 0], 'yes', 1); add([0, 0], 'no', 1);
  add([1, 0], null, 5); // no group: left out
  const matrix = rows.map((r) => r[0]);
  const groups = rows.map((r) => r[1]);
  const g = { focal: 'no', reference: 'yes' };
  const mh = mantelHaenszel(matrix, groups, 0, g);
  close(mh.alphaMH, 9, 1e-12);
  close(mh.deltaMH, -2.35 * Math.log(9), 1e-12);
  close(mh.chiSquare, 0.4375, 1e-12);
  close(mh.p, 2 * (1 - normalCdf(Math.sqrt(0.4375))), 1e-12);
  assert.equal(mh.nFocal, 7);
  assert.equal(mh.nReference, 7);
  const std = standardisedDifference(matrix, groups, 0, g);
  close(std.smd, -2 / 7, 1e-12);
  assert.equal(std.unmatchedFocal, 0);
});

test('ICC, Fisher interval, Welch difference, equating and SEM on hand-worked examples', () => {
  // ICC(A,1) for [[1,2],[3,3],[5,4]]: grand mean 3; MSR = 2 x (2.25 + 0 + 2.25) / 2 = 4.5;
  // MSC = 0; SSE = 10 - 9 - 0 = 1, MSE = 0.5; ICC = 4 / (4.5 + 0.5 + 2 x (0 - 0.5) / 3) = 6/7.
  close(iccAgreement([[1, 2], [3, 3], [5, 4]]), 6 / 7, 1e-12);
  // Fisher: r = 0.5, n = 28: atanh(0.5) = 0.5493061; SE = 1/5; 1.959964 x 0.2 = 0.3919928;
  // tanh(0.1573133) = 0.1560284, tanh(0.9412989) = 0.7358185.
  const f = fisherInterval(0.5, 28);
  close(f.lo, 0.1560284, 1e-6);
  close(f.hi, 0.7358185, 1e-6);
  assert.equal(fisherInterval(0.5, 3), null);
  // Welch: x = (1,2,3), y = (2,4,6,8): difference 3; vx = 1/3, vy = (20/3)/4 = 5/3; df =
  // 4 / ((1/3)^2/2 + (5/3)^2/3) = 4.0754717; pooled SD = sqrt((2 + 20) / 5) = 2.0976177, d = 1.4301939.
  const w = welchDifference([1, 2, 3], [2, 4, 6, 8]);
  close(w.difference, 3, 1e-12);
  close(w.df, 4 / (1 / 18 + 25 / 27), 1e-9);
  close(w.d, 3 / Math.sqrt(4.4), 1e-12);
  assert.ok(w.lo < 0 && w.hi > 6, 'wide interval with 4 df');
  // Rounding noise is no variance: no interval and no d.
  const flat = welchDifference([2 / 3, 0.6666666666666667, 2 / 3], [0, 0, 0]);
  assert.equal(flat.d, null);
  assert.equal(flat.lo, null);
  assert.equal(cleanVariance([2 / 3, 0.6666666666666667, 0.6666666666666666]), 0);
  // Linear equating of x = (1,2,3) onto y = (2,4,6): slope 2, intercept 0, mean shift 2.
  assert.deepEqual(linearEquating([1, 2, 3], [2, 4, 6]), { meanShift: 2, slope: 2, intercept: 0 });
  // SEM: SD 10, reliability 0.84: SEM = 10 x 0.4 = 4; S_diff = 4 sqrt 2 = 5.656854; threshold = 1.96 x 5.656854 = 11.087434.
  const s = semAndThreshold(10, 0.84);
  close(s.sem, 4, 1e-12);
  close(s.threshold, 1.96 * 4 * Math.SQRT2, 1e-12);
  assert.equal(semAndThreshold(10, 1), null);
  assert.equal(semAndThreshold(10, 'PLACEHOLDER: x'), null);
});

// ---------------------------------------------------------------- reading the files

test('CSV files: kinds, older exports refused, duplicates, clashes and consent', () => {
  assert.equal(kindOf([...RESPONSE_COLUMNS], 'r.csv'), 'responses');
  assert.equal(kindOf([...SCORE_COLUMNS], 's.csv'), 'scores');
  const before15 = SCORE_COLUMNS.filter((c) => !['windowId', 'sittingStartedAt', 'englishFirstLanguage'].includes(c));
  assert.throws(() => kindOf(before15, 'old.csv'), (e) => e instanceof InputRefused && /0\.14\.0/.test(e.message));
  assert.throws(() => kindOf(['a', 'b'], 'x.csv'), InputRefused);
  assert.deepEqual(parseWindowId('programme:PILOT26-2'), { code: 'PILOT26', window: 2 });
  assert.equal(parseWindowId('self'), null);

  const row = (pid, sid, measure, value, consent = 'true') => ({
    participantId: pid, sittingId: sid, mode: 'assessment', formId: 'A', windowId: 'programme:PILOT-1', sittingStartedAt: '2027-01-11T09:00:00.000Z',
    skillId: 'critical', measure, facet: '', value, scale: 'proportion', scoringVersion: '1.6.0-draft', englishFirstLanguage: 'yes', evaluationConsent: consent,
  });
  const a = toCsv(SCORE_COLUMNS, [row('P-1', 'S-1', 'ct-t2.CT2', '0.5'), row('P-2', 'S-2', 'ct-t2.CT2', '0.25')]);
  const b = toCsv(SCORE_COLUMNS, [row('P-1', 'S-1', 'ct-t2.CT2', '0.75'), row('P-3', 'S-3', 'ct-t2.CT2', '1', 'false')]);
  const m = mergeFiles([{ name: 'a.csv', text: a }, { name: 'a-again.csv', text: a }, { name: 'b.csv', text: b }]);
  assert.equal(m.log.duplicateRows, 2, 'the same file twice');
  assert.equal(m.log.clashes.length, 1);
  assert.equal(m.log.clashes[0].kept, '0.5');
  assert.deepEqual(m.log.excludedNoConsent, ['P-3']);
  assert.deepEqual(m.scores.map((r) => r.participantId), ['P-1', 'P-2']);
  // A participant with consent true in one file and false in another is left out entirely (D-64).
  const c = toCsv(SCORE_COLUMNS, [row('P-2', 'S-9', 'ct-t4.CT4', '1', 'false')]);
  assert.deepEqual(mergeFiles([{ name: 'a.csv', text: a }, { name: 'c.csv', text: c }]).log.excludedNoConsent, ['P-2']);
  // Codes: only the configured codes are analysed.
  const other = toCsv(SCORE_COLUMNS, [{ ...row('P-4', 'S-4', 'ct-t2.CT2', '1'), windowId: 'programme:OTHER-1' }]);
  const d = pilotData(mergeFiles([{ name: 'a.csv', text: a }, { name: 'o.csv', text: other }]), { ...PILOT_CONFIG, codes: ['PILOT'] });
  assert.deepEqual(d.codesFound, ['PILOT']);
  assert.equal(d.excluded.otherCode, 1);
});

test('item values: reverse keying, the latest answer, and CT-T3 initial answers only', () => {
  const r = (itemId, response, correct = '') => ({ itemId, response: JSON.stringify(response), correct });
  assert.equal(itemValue([r('X', 2), r('X', 4)], { id: 'X', keying: '+' }, true), 4, 'latest answer');
  assert.equal(itemValue([r('X', 2)], { id: 'X', keying: '-' }, true), 4, 'reversed');
  assert.equal(itemValue([r('X', 7)], { id: 'X', keying: '+' }, true), null);
  assert.equal(itemValue([], { id: 'X', keying: '+' }, true), null);
  const t3 = [r('Q', { phase: 'initial', choice: 0 }, 'false'), r('Q', { phase: 'revised', choice: 1 }, 'true')];
  assert.equal(itemValue(t3, { id: 'Q' }, false), 0, 'the revised answer does not count');
  assert.equal(itemValue([r('Q', { choice: 1 }, 'true'), r('Q', { choice: 2 }, 'false')], { id: 'Q' }, false), 0);
  assert.equal(itemValue([r('Q', { choice: 1 })], { id: 'Q' }, false), null, 'no key: no value');
});

// ---------------------------------------------------------------- rules

test('rules only flag with a cut-off that is set, and never below the minimum n', () => {
  for (const [k, v] of Object.entries(PILOT_CONFIG.cutoffs)) assert.ok(isPlaceholder(v), `${k} is a PLACEHOLDER until Hult sets it`);
  const scale = {
    n: 50, binary: true, alpha: 0.7,
    items: [{ id: 'I1', itemRest: 0.1, difficulty: 0.95, alphaIfDeleted: 0.75, missingShare: 0.2, endCategoryShare: null, dif: { reported: true, mh: { deltaMH: -2, p: 0.01 }, smd: -0.2 } }],
  };
  const none = itemRules(scale, PILOT_CONFIG)[0];
  for (const id of ['IR-1', 'IR-4', 'IR-5', 'IR-6']) assert.equal(none[id], 'n too small', `${id} without a minimum n`);
  assert.equal(none['IR-3'], 'n/a');
  const some = withOverrides({ cutoffs: { itemAnalysisMinN: 30 } });
  assert.equal(itemRules(scale, some)[0]['IR-1'], 'not set');
  const all = withOverrides({ cutoffs: { itemAnalysisMinN: 30, minItemRest: 0.2, minDifficulty: 0.1, maxDifficulty: 0.9, maxAlphaGainIfDeleted: 0.02, maxMissingShare: 0.1, difMinGroupN: 10, difDeltaFlag: 1.5, difAlpha: 0.05 } });
  assert.deepEqual(itemRules(scale, all)[0], { itemId: 'I1', 'IR-1': 'flag', 'IR-2': 'flag', 'IR-3': 'n/a', 'IR-4': 'flag', 'IR-5': 'flag', 'IR-6': 'flag' });
  assert.equal(itemRules({ ...scale, n: 29 }, all)[0]['IR-1'], 'n too small');
  assert.equal(scaleRule({ n: 50, alpha: 0.5, omega: 0.7 }, withOverrides({ cutoffs: { itemAnalysisMinN: 30, minReliability: 0.6 } })), 'flag');
  assert.equal(scaleRule({ n: 50, alpha: 0.5, omega: 0.7 }, some), 'not set');
  assert.equal(formRule({ d: -0.6 }, withOverrides({ cutoffs: { maxFormD: 0.5 } })), 'flag');
  assert.equal(formRule({ d: null }, withOverrides({ cutoffs: { maxFormD: 0.5 } })), 'not computed');
  assert.equal(retestRule({ r: 0.4 }, PILOT_CONFIG), 'not set');
  assert.equal(cutoff(PILOT_CONFIG, 'minRetest'), null);
  assert.throws(() => withOverrides({ cutoffs: { madeUp: 1 } }), RangeError);
  assert.throws(() => withOverrides({ unknown: 1 }), RangeError);
});

// ---------------------------------------------------------------- full run on SYNTHETIC data

test('the SYNTHETIC fixture is the generator\'s output', async () => {
  const fresh = await syntheticCohort({ reg });
  assert.equal(files[0].text, fresh.responses, 'run npm run synthetic');
  assert.equal(files[1].text, fresh.scores, 'run npm run synthetic');
});

test('a run on the SYNTHETIC fixture is labelled synthetic and every default rule is "not set"', async () => {
  const md = reportMarkdown(res);
  assert.match(md, /SYNTHETIC DATA/);
  const plain = await runAnalyses(files, { registry: reg });
  for (const s of plain.scales) {
    assert.ok(['n too small'].includes(s.rule));
    for (const it of s.items) for (const [k, v] of Object.entries(it.rules)) if (k !== 'itemId') assert.ok(['n too small', 'n/a'].includes(v), `${it.id} ${k}: ${v}`);
  }
  assert.ok(plain.forms.every((r) => ['not set', 'not computed'].includes(r.rule)));
  assert.ok(plain.retest.rows.every((r) => ['not set', 'not computed'].includes(r.rule)));
  assert.match(reportMarkdown(plain), /No item has enough students in both groups/);
  const csvs = reportCsvs(res);
  assert.deepEqual(Object.keys(csvs).sort(), ['durations.csv', 'forms-retest.csv', 'forms.csv', 'items.csv', 'quality.csv', 'reliability.csv', 'retest.csv', 'sem.csv']);
});

test('the analyses find the planted noise item, DIF item and form difference', () => {
  // Noise item: lowest item-rest correlation of its whole-skill self-report scale, and flagged.
  const crit = res.scales.find((s) => s.skillId === 'critical' && s.step === 'self-report' && s.formId === 'A' && s.facet === null);
  const worst = [...crit.items].sort((a, b) => a.itemRest - b.itemRest)[0];
  assert.equal(worst.id, NOISE_ITEM);
  assert.equal(worst.rules['IR-1'], 'flag');
  // DIF item: the most negative MH D-DIF on its scale, and flagged.
  const ct2 = res.scales.find((s) => s.step === 'ct-t2' && s.formId === 'A');
  const dif = [...ct2.items].filter((it) => it.dif.reported).sort((a, b) => a.dif.mh.deltaMH - b.dif.mh.deltaMH)[0];
  assert.equal(dif.id, DIF_ITEM);
  assert.equal(dif.rules['IR-6'], 'flag');
  // Form difference: form B of CT-T4 is harder, at the main sitting and from the retest pairs.
  const m = `${FORM_SHIFT.task}.CT4`;
  const f = res.forms.find((r) => r.measure === m);
  assert.ok(f.hi < 0, 'B minus A below zero');
  assert.equal(f.rule, 'flag');
  const cb = res.counterbalanced.find((r) => r.measure === m);
  assert.ok(cb.hi < 0);
  // Retest: the 10-day and 35-day pairs are left out; the rest are within 14 to 28 days.
  assert.ok(res.retest.excluded.tooShort > 0 && res.retest.excluded.tooLong > 0);
  assert.ok(res.retest.intervals.min >= 14 && res.retest.intervals.max <= 28);
  assert.ok(res.retest.rows.every((r) => ['same', 'AB', 'BA'].includes(r.design)));
  assert.ok(!res.retest.rows.some((r) => r.design === 'same'), 'window 2 gives the other form');
  // SEM rows exist for item sums from alpha, omega and the retest.
  const sources = new Set(res.sem.filter((r) => r.measure === 'ct-t2.rawScore').map((r) => r.source));
  for (const s of ['alpha', 'omega', 'retest r (forms A then B)', 'ICC(A,1) (forms B then A)']) assert.ok(sources.has(s), s);
  // Active time and quality are summarised per step and indicator.
  assert.ok(res.durations.some((d) => d.step === 'ct-t2' && d.n > 0 && d.estMinutes > 0));
  assert.ok(res.quality.some((q) => q.measure === 'self-report.quality.straightLining' && q.kind === 'share true'));
});

test('the analysis scripts make no network call and the tool never loads them', () => {
  for (const f of ['analysis/run.mjs', 'analysis/config.mjs', 'analysis/lib/load.mjs', 'analysis/lib/analyses.mjs', 'analysis/lib/rules.mjs', 'analysis/lib/psychometrics.mjs', 'analysis/synthetic/make-synthetic.mjs']) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /https?:\/\/|fetch\(|XMLHttpRequest|node:(http|https|net)\b/, f);
  }
  for (const f of ['index.html', 'cohort.html', 'src/app/main.js', 'src/cohort/main.js']) {
    assert.doesNotMatch(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), /analysis\//, f);
  }
});
