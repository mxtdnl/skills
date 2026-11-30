// Statistics functions (S13), checked against values computed by hand. The working is written out
// beside each fixture so that a reader can check it with a calculator.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finite, mean, variance, sd, quantile, median, pearson, histogram } from '../src/stats/descriptive.js';
import { logGamma, incompleteBeta, studentTCdf, studentTQuantile } from '../src/stats/distributions.js';
import { cronbachAlpha, itemAnalysis, bootstrapAlpha, completeCases } from '../src/stats/reliability.js';
import { pairedChange } from '../src/stats/paired.js';
import { difficultyByGroup } from '../src/stats/dif.js';

const close = (a, b, tol = 1e-6, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} expected ${b}, got ${a}`);

test('descriptive statistics', () => {
  assert.deepEqual(finite([1, null, undefined, NaN, '2', 3, Infinity]), [1, 3]);
  assert.equal(mean([]), null);
  assert.equal(mean([1, 2, 3, 6]), 3);
  // [1, 2, 3, 4]: mean 2.5, squared deviations 2.25 + 0.25 + 0.25 + 2.25 = 5, variance 5 / 3.
  close(variance([1, 2, 3, 4]), 5 / 3);
  close(sd([1, 2, 3, 4]), Math.sqrt(5 / 3));
  assert.equal(variance([7]), null);
  assert.equal(sd([]), null);
  // Type 7: h = (4 - 1) * 0.25 = 0.75, so 1 + 0.75 * (2 - 1) = 1.75.
  assert.equal(quantile([4, 1, 3, 2], 0.25), 1.75);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([1, 2, 3, 4]), 2.5);
  assert.equal(quantile([], 0.5), null);
  assert.throws(() => quantile([1], 2), RangeError);
});

test('pearson correlation', () => {
  // x = 1,2,3,4 (deviations -1.5,-0.5,0.5,1.5); y = 5,6,7,9 (mean 6.75; deviations -1.75,-0.75,0.25,2.25).
  // Sxy = 2.625 + 0.375 + 0.125 + 3.375 = 6.5; Sxx = 5; Syy = 3.0625 + 0.5625 + 0.0625 + 5.0625 = 8.75.
  // r = 6.5 / sqrt(5 * 8.75) = 6.5 / 6.614378 = 0.982708.
  close(pearson([1, 2, 3, 4], [5, 6, 7, 9]), 0.982708);
  close(pearson([1, 2, 3], [3, 2, 1]), -1, 1e-12);
  assert.equal(pearson([1, 1, 1], [1, 2, 3]), null, 'no variance: undefined, not zero');
  assert.equal(pearson([1, 2], [1, 2]), null, 'below three pairs');
  assert.throws(() => pearson([1, 2, 3], [1, 2]), RangeError);
});

test('histogram', () => {
  // Bins [0, 0.5) and [0.5, 1]; 1.2 is outside.
  const h = histogram([0, 0.1, 0.5, 0.95, 1, 1.2], { min: 0, max: 1, bins: 2 });
  assert.deepEqual(h.edges, [0, 0.5, 1]);
  assert.deepEqual(h.counts, [2, 3]);
  assert.equal(h.outside, 1);
  // 0.1 + 0.2 = 0.30000000000000004 sits on the edge 0.3 and belongs to the upper bin.
  assert.deepEqual(histogram([0.1 + 0.2], { min: 0, max: 1, bins: 10 }).counts, [0, 0, 0, 1, 0, 0, 0, 0, 0, 0]);
  assert.throws(() => histogram([1], { min: 1, max: 1, bins: 2 }), RangeError);
});

test('gamma, incomplete beta and Student t', () => {
  close(logGamma(1), 0, 1e-12);
  close(logGamma(5), Math.log(24), 1e-12); // Gamma(5) = 4! = 24
  close(logGamma(0.5), Math.log(Math.sqrt(Math.PI)), 1e-12);
  // I_x(1, 1) = x; I_x(2, 1) = x^2.
  close(incompleteBeta(0.3, 1, 1), 0.3, 1e-12);
  close(incompleteBeta(0.3, 2, 1), 0.09, 1e-12);
  assert.equal(studentTCdf(0, 5), 0.5);
  // df = 1 is the Cauchy distribution: F(1) = 1/2 + atan(1) / pi = 0.75.
  close(studentTCdf(1, 1), 0.75, 1e-10);
  // df = 2: F(t) = 1/2 + t / (2 sqrt(2 + t^2)); t = 2 gives 0.5 + 2 / (2 sqrt 6) = 0.908248.
  close(studentTCdf(2, 2), 0.5 + 1 / Math.sqrt(6), 1e-10);
  close(studentTCdf(-2, 2), 0.5 - 1 / Math.sqrt(6), 1e-10);
  // Two-sided 95% critical values from standard t tables.
  close(studentTQuantile(0.975, 1), 12.7062, 1e-4);
  close(studentTQuantile(0.975, 3), 3.1824, 1e-4);
  close(studentTQuantile(0.975, 4), 2.7764, 1e-4);
  close(studentTQuantile(0.975, 10), 2.2281, 1e-4);
  close(studentTQuantile(0.975, 30), 2.0423, 1e-4);
  close(studentTQuantile(0.025, 10), -2.2281, 1e-4);
  assert.equal(studentTQuantile(0.5, 7), 0);
});

// Four respondents, three items on a 1 to 5 scale.
const M = [
  [1, 2, 3],
  [2, 3, 3],
  [3, 3, 4],
  [4, 4, 5],
];

test("Cronbach's alpha by hand", () => {
  // Item variances: item 1 (1,2,3,4) 5/3; item 2 (2,3,3,4) 2/3; item 3 (3,3,4,5) 2.75/3. Sum 9.75/3 = 3.25.
  // Totals 6, 8, 10, 13: mean 9.25, squared deviations 10.5625 + 1.5625 + 0.5625 + 14.0625 = 26.75, variance 26.75/3.
  // alpha = 3/2 * (1 - 3.25 / (26.75/3)) = 1.5 * (1 - 9.75/26.75) = 1.5 * 17/26.75 = 25.5/26.75 = 102/107 = 0.953271.
  close(cronbachAlpha(M), 102 / 107, 1e-12);
  // A respondent with a missing answer is left out (listwise), so alpha is unchanged.
  close(cronbachAlpha([...M, [5, null, 1]]), 102 / 107, 1e-12);
  assert.equal(completeCases([...M, [5, null, 1]]).length, 4);
  assert.equal(cronbachAlpha([[1, 2], [1, 2], [1, 2]]), null, 'no total variance: undefined');
  assert.equal(cronbachAlpha([[1], [2], [3]]), null, 'one item');
  assert.equal(cronbachAlpha([[1, 2]]), null, 'one respondent');
  // Two items scored 0/1: (1,1), (0,0), (1,0), (0,1). Item variances 1/3 each; totals 2,0,1,1 have
  // variance 2/3; alpha = 2 * (1 - (2/3) / (2/3)) = 0.
  close(cronbachAlpha([[1, 1], [0, 0], [1, 0], [0, 1]]), 0, 1e-12);
});

test('item analysis by hand', () => {
  const { n, items } = itemAnalysis(M, { min: 1, max: 5 });
  assert.equal(n, 4);
  // Means 2.5, 3, 3.75; difficulty (mean - 1) / 4 = 0.375, 0.5, 0.6875.
  close(items[0].mean, 2.5); close(items[1].mean, 3); close(items[2].mean, 3.75);
  close(items[0].difficulty, 0.375); close(items[1].difficulty, 0.5); close(items[2].difficulty, 0.6875);
  // Item 1 against the rest (items 2 + 3 = 5, 6, 7, 9): r = 0.982708 (see the pearson test).
  close(items[0].itemRest, 0.982708);
  // Item 2 (2,3,3,4; deviations -1,0,0,1) against items 1 + 3 = 4, 5, 7, 9 (mean 6.25; deviations
  // -2.25,-1.25,0.75,2.75): Sxy = 2.25 + 0 + 0 + 2.75 = 5; Sxx = 2; Syy = 5.0625 + 1.5625 + 0.5625 + 7.5625 = 14.75.
  // r = 5 / sqrt(29.5) = 0.920575.
  close(items[1].itemRest, 5 / Math.sqrt(29.5));
  // Binary items: proportion correct.
  const b = itemAnalysis([[1, 0], [1, 1], [0, 0], [1, 1]], { min: 0, max: 1 });
  close(b.items[0].difficulty, 0.75); close(b.items[1].difficulty, 0.5);
  assert.throws(() => itemAnalysis(M, { min: 1, max: 1 }), RangeError);
});

test('bootstrap interval for alpha is seeded and brackets plausible values', () => {
  const rows = [];
  for (let i = 0; i < 30; i += 1) { const t = i % 5; rows.push([1 + t, 1 + ((t + (i % 2)) % 5), 1 + ((t + (i % 3 === 0 ? 1 : 0)) % 5)]); }
  const a = bootstrapAlpha(rows, { reps: 500, seed: 42 });
  const b = bootstrapAlpha(rows, { reps: 500, seed: 42 });
  assert.deepEqual(a, b, 'the same seed gives the same interval');
  close(a.alpha, cronbachAlpha(rows), 1e-12);
  assert.ok(a.lo <= a.hi);
  assert.ok(a.lo <= a.alpha + 0.2 && a.hi >= a.alpha - 0.2);
  assert.ok(a.used > 0 && a.used <= 500);
  assert.equal(a.level, 0.95);
  assert.notDeepEqual(bootstrapAlpha(rows, { reps: 500, seed: 7 }), a, 'another seed gives another interval');
  assert.equal(bootstrapAlpha([[1, 2], [1, 2], [1, 2]]), null);
});

test('paired change by hand', () => {
  // Differences 1, 2, 0, 3: mean 1.5; squared deviations 0.25 + 0.25 + 2.25 + 2.25 = 5; sd = sqrt(5/3) = 1.290994;
  // se = 1.290994 / 2 = 0.645497; t(0.975, 3) = 3.182446; half-width 2.054261; CI [-0.554261, 3.554261].
  const r = pairedChange([{ start: 2, end: 3 }, { start: 3, end: 5 }, { start: 4, end: 4 }, { start: 1, end: 4 }, { start: 2, end: null }]);
  assert.equal(r.n, 4, 'the pair with a missing end is left out');
  close(r.meanStart, 2.5); close(r.meanEnd, 4); close(r.meanChange, 1.5);
  close(r.sdChange, Math.sqrt(5 / 3));
  close(r.se, Math.sqrt(5 / 3) / 2);
  assert.equal(r.df, 3);
  close(r.lo, -0.554261, 1e-5); close(r.hi, 3.554261, 1e-5);
  const one = pairedChange([{ start: 1, end: 2 }]);
  assert.equal(one.meanChange, 1);
  assert.equal(one.lo, null, 'no interval from one pair');
  assert.equal(pairedChange([]).meanChange, null);
});

test('DIF screen by hand', () => {
  const m = [[1, 0], [1, 1], [0, 0], [1, 1], [1, 0], [1, 1], [0, 1]];
  const g = ['no', 'no', 'no', 'yes', 'yes', 'yes', null];
  // Group "no": item 1 2/3, item 2 1/3. Group "yes": item 1 3/3, item 2 2/3. Differences -1/3 and -1/3.
  const r = difficultyByGroup(m, g, { min: 0, max: 1, focal: 'no', reference: 'yes', minN: 3 });
  assert.equal(r.reported, true);
  assert.deepEqual(r.n, { no: 3, yes: 3 });
  close(r.items[0].focal, 2 / 3); close(r.items[0].reference, 1); close(r.items[0].difference, -1 / 3);
  close(r.items[1].difference, -1 / 3);
  close(r.scaleDifference, -1 / 3);
  const small = difficultyByGroup(m, g, { min: 0, max: 1, focal: 'no', reference: 'yes', minN: 4 });
  assert.equal(small.reported, false);
  assert.equal(small.items[0].difference, null);
  assert.equal(small.scaleDifference, null);
  assert.throws(() => difficultyByGroup(m, ['no'], { min: 0, max: 1, focal: 'no', reference: 'yes', minN: 1 }), RangeError);
});
