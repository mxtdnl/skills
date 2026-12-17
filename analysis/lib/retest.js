// Test-retest reliability for the pilot subsample (S15; audit section 6, step 4).
//
// Pairs are one respondent's scores on the same measure and the same form at the first sitting and
// at the retest. Statistics (pairs with a missing value on either side are left out):
//   r        Pearson correlation, with a confidence interval from Fisher's z:
//            tanh(atanh(r) +/- z(1 - (1 - level) / 2) / sqrt(n - 3)); no interval below n = 4
//   ICC      two-way intraclass correlations of a single measurement, k = 2 occasions
//            (McGraw & Wong, 1996; Shrout & Fleiss, 1979, ICC(2,1) and ICC(3,1)):
//              MSR = k sum (row mean - grand mean)^2 / (n - 1)
//              MSC = n sum (occasion mean - grand mean)^2 / (k - 1)
//              MSE = (SST - SSR - SSC) / ((n - 1)(k - 1))
//              ICC(C,1) consistency  = (MSR - MSE) / (MSR + (k - 1) MSE)
//              ICC(A,1) agreement    = (MSR - MSE) / (MSR + (k - 1) MSE + k (MSC - MSE) / n)
//            Agreement counts a shift in the mean between the occasions (for example practice) as
//            error; consistency does not.
//   change   mean retest minus first, with its t interval (src/stats/paired.js)
import { mean, pearson } from '../../src/stats/descriptive.js';
import { pairedChange } from '../../src/stats/paired.js';
import { normalQuantile } from './distributions.js';

const ok = (x) => typeof x === 'number' && Number.isFinite(x);

/** ICC(C,1) and ICC(A,1) for two occasions. Null below two pairs or with no variance. */
export function icc2(pairs) {
  const rows = pairs.filter((p) => ok(p.first) && ok(p.second)).map((p) => [p.first, p.second]);
  const n = rows.length;
  const k = 2;
  if (n < 2) return null;
  const all = rows.flat();
  const g = mean(all);
  const rowMeans = rows.map((r) => (r[0] + r[1]) / 2);
  const colMeans = [mean(rows.map((r) => r[0])), mean(rows.map((r) => r[1]))];
  const sst = all.reduce((s, x) => s + (x - g) ** 2, 0);
  const ssr = k * rowMeans.reduce((s, x) => s + (x - g) ** 2, 0);
  const ssc = n * colMeans.reduce((s, x) => s + (x - g) ** 2, 0);
  const sse = sst - ssr - ssc;
  const msr = ssr / (n - 1);
  const msc = ssc / (k - 1);
  const mse = sse / ((n - 1) * (k - 1));
  const dc = msr + (k - 1) * mse;
  const da = dc + (k * (msc - mse)) / n;
  return {
    n, msr, msc, mse,
    consistency: dc > 0 ? (msr - mse) / dc : null,
    agreement: da > 0 ? (msr - mse) / da : null,
  };
}

/** Pearson r with a Fisher z interval. */
export function correlationWithCi(pairs, { level = 0.95 } = {}) {
  const rows = pairs.filter((p) => ok(p.first) && ok(p.second));
  const n = rows.length;
  const r = pearson(rows.map((p) => p.first), rows.map((p) => p.second));
  if (r === null || n < 4 || Math.abs(r) >= 1) return { n, r, lo: null, hi: null, level };
  const z = Math.atanh(r);
  const half = normalQuantile(1 - (1 - level) / 2) / Math.sqrt(n - 3);
  return { n, r, lo: Math.tanh(z - half), hi: Math.tanh(z + half), level };
}

/** Every test-retest statistic of one measure. */
export function testRetest(pairs, { level = 0.95 } = {}) {
  const change = pairedChange(pairs.map((p) => ({ start: p.first, end: p.second })), { level });
  return { correlation: correlationWithCi(pairs, { level }), icc: icc2(pairs), change };
}
