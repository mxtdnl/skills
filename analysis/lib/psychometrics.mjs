// Statistics for the pilot analyses (S15) that src/stats/ does not provide: the normal
// distribution, McDonald's omega from a one-factor model, Mantel-Haenszel and standardisation DIF
// statistics, the intraclass correlation for agreement, the Fisher interval for a correlation,
// Welch's interval for a difference of means, and linear equating. Development only: the tool
// never loads this file. Every function is checked in tests/analysis.test.mjs against values
// worked out by hand in that file's comments.

import { mean, variance, pearson, finite, sum } from '../../src/stats/descriptive.js';
import { logGamma, studentTQuantile } from '../../src/stats/distributions.js';
import { completeCases, cronbachAlpha } from '../../src/stats/reliability.js';

// ---------------------------------------------------------------- normal and chi-square

/**
 * Upper regularised incomplete gamma function Q(a, x), by the series for x < a + 1 and by the
 * continued fraction otherwise (Press et al., 2007, section 6.2).
 */
export function gammaQ(a, x) {
  if (!(x >= 0) || !(a > 0)) return NaN;
  if (x === 0) return 1;
  const gln = logGamma(a);
  if (x < a + 1) {
    let ap = a;
    let del = 1 / a;
    let s = del;
    for (let n = 0; n < 1000; n += 1) {
      ap += 1;
      del *= x / ap;
      s += del;
      if (Math.abs(del) < Math.abs(s) * 1e-15) break;
    }
    return 1 - s * Math.exp(-x + a * Math.log(x) - gln);
  }
  const FPMIN = 1e-300;
  let b = x + 1 - a;
  let c = 1 / FPMIN;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 1000; i += 1) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = b + an / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return Math.exp(-x + a * Math.log(x) - gln) * h;
}

/** Complementary error function: erfc(x) = Q(1/2, x^2) for x >= 0. */
export function erfc(x) {
  return x >= 0 ? gammaQ(0.5, x * x) : 2 - gammaQ(0.5, x * x);
}

/** Standard normal distribution function. */
export const normalCdf = (z) => 0.5 * erfc(-z / Math.SQRT2);

/** Standard normal quantile, by bisection on normalCdf (to about 1e-12). */
export function normalQuantile(p) {
  if (!(p > 0 && p < 1)) return NaN;
  let lo = -40;
  let hi = 40;
  for (let i = 0; i < 200; i += 1) {
    const mid = (lo + hi) / 2;
    if (normalCdf(mid) < p) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/** P(X > x) for X chi-square with 1 degree of freedom. */
export const chiSquare1Upper = (x) => (x >= 0 ? gammaQ(0.5, x / 2) : 1);

// ---------------------------------------------------------------- correlation and omega

/** Pearson correlation matrix of the columns of a complete matrix; null where a column has no variance. */
export function correlationMatrix(rows) {
  const k = rows.length ? rows[0].length : 0;
  const cols = Array.from({ length: k }, (_, j) => rows.map((r) => r[j]));
  return cols.map((x, i) => cols.map((y, j) => (i === j ? 1 : pearson(x, y))));
}

/** Inverse of a symmetric matrix by Gauss-Jordan elimination with partial pivoting; null if singular. */
export function invert(m) {
  const n = m.length;
  const a = m.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c += 1) {
    let p = c;
    for (let r = c + 1; r < n; r += 1) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    if (Math.abs(a[p][c]) < 1e-12) return null;
    [a[c], a[p]] = [a[p], a[c]];
    const piv = a[c][c];
    for (let j = 0; j < 2 * n; j += 1) a[c][j] /= piv;
    for (let r = 0; r < n; r += 1) {
      if (r === c) continue;
      const f = a[r][c];
      if (f !== 0) for (let j = 0; j < 2 * n; j += 1) a[r][j] -= f * a[c][j];
    }
  }
  return a.map((row) => row.slice(n));
}

/** Largest eigenvalue and its unit eigenvector of a symmetric matrix, by power iteration on a shifted matrix. */
export function leadingEigen(m) {
  const n = m.length;
  const shift = Math.max(...m.map((row) => sum(row.map(Math.abs)))); // Gershgorin bound: m + shift*I is positive semi-definite
  let v = Array.from({ length: n }, () => 1 / Math.sqrt(n));
  let value = 0;
  for (let it = 0; it < 10000; it += 1) {
    const w = m.map((row, i) => sum(row.map((x, j) => x * v[j])) + shift * v[i]);
    const norm = Math.sqrt(sum(w.map((x) => x * x)));
    if (norm === 0) return { value: -shift, vector: v };
    const next = w.map((x) => x / norm);
    const change = Math.max(...next.map((x, i) => Math.abs(x - v[i])));
    v = next;
    value = norm - shift;
    if (change < 1e-13) break;
  }
  return { value, vector: v };
}

/**
 * One-factor model fitted by iterated principal axis factoring to a correlation matrix, and
 * McDonald's omega total for the unit-weighted sum of the standardised items:
 *   omega = (sum of loadings)^2 / ((sum of loadings)^2 + sum of (1 - loading^2)).
 * Communalities start at the squared multiple correlations (1 - 1 / diag(R^-1)), or at each
 * item's largest absolute correlation if R is singular, and are iterated until they change by
 * less than 1e-10. A communality above 1 (a Heywood case) stops the fit and is reported.
 * Needs at least 3 items: with 2 a one-factor model is not identified.
 * @param {number[][]} r  correlation matrix
 * @returns {{ omega: number | null, loadings: number[] | null, iterations: number, heywood: boolean, converged: boolean }}
 */
export function omegaFromCorrelation(r) {
  const k = r.length;
  const none = { omega: null, loadings: null, iterations: 0, heywood: false, converged: false };
  if (k < 3 || r.some((row) => row.some((x) => !Number.isFinite(x)))) return none;
  const inv = invert(r);
  let h = inv && inv.every((row, i) => row[i] > 0)
    ? inv.map((row, i) => 1 - 1 / row[i])
    : r.map((row, i) => Math.max(...row.filter((_, j) => j !== i).map(Math.abs)));
  let loadings = null;
  let converged = false;
  let heywood = false;
  let it = 0;
  for (; it < 1000; it += 1) {
    const reduced = r.map((row, i) => row.map((x, j) => (i === j ? h[i] : x)));
    const { value, vector } = leadingEigen(reduced);
    if (!(value > 0)) return { ...none, iterations: it };
    const s = sum(vector) < 0 ? -1 : 1;
    loadings = vector.map((x) => s * x * Math.sqrt(value));
    const next = loadings.map((l) => l * l);
    if (next.some((x) => x > 1)) { heywood = true; break; }
    const change = Math.max(...next.map((x, i) => Math.abs(x - h[i])));
    h = next;
    if (change < 1e-10) { converged = true; break; }
  }
  if (heywood) return { omega: null, loadings, iterations: it, heywood, converged: false };
  const t = sum(loadings) ** 2;
  return { omega: t / (t + sum(loadings.map((l) => 1 - l * l))), loadings, iterations: it, heywood, converged };
}

/**
 * Omega of a respondents-by-items matrix (nulls allowed; complete cases only). The correlations
 * are Pearson correlations of the item scores, also for items scored 0 or 1 (see
 * docs/VALIDATION-PLAN.md, Analyses: a factor model on tetrachoric or polychoric correlations is
 * the stronger method and is left to a statistics package).
 */
export function omegaTotal(matrix) {
  const rows = completeCases(matrix);
  if (rows.length < 3) return { n: rows.length, omega: null, loadings: null, heywood: false, converged: false };
  const r = correlationMatrix(rows);
  return { n: rows.length, ...omegaFromCorrelation(r) };
}

/** Cronbach's alpha of the scale without each item in turn (complete cases of the whole scale). */
export function alphaIfDeleted(matrix) {
  const rows = completeCases(matrix);
  const k = rows.length ? rows[0].length : 0;
  return Array.from({ length: k }, (_, j) => (k < 3 ? null : cronbachAlpha(rows.map((row) => row.filter((_, c) => c !== j)))));
}

// ---------------------------------------------------------------- DIF

/**
 * Strata of a matching score for one item: complete cases only; the matching score is the total
 * of the scale's items, the studied item included (Holland & Thayer, 1988).
 * @returns {Map<number, { ref: number[], foc: number[] }>}
 */
function strata(matrix, groups, item, { focal, reference }) {
  const map = new Map();
  matrix.forEach((row, i) => {
    if (row.some((x) => x === null || x === undefined) || (groups[i] !== focal && groups[i] !== reference)) return;
    const score = sum(row);
    if (!map.has(score)) map.set(score, { ref: [], foc: [] });
    map.get(score)[groups[i] === focal ? 'foc' : 'ref'].push(row[item]);
  });
  return map;
}

/**
 * Mantel-Haenszel DIF statistics for one item scored 0 or 1, matched on the total score.
 * In each stratum A and B are the reference group's correct and incorrect counts, C and D the
 * focal group's, T their total:
 *   alpha_MH = sum(A D / T) / sum(B C / T)
 *   MH D-DIF = -2.35 ln(alpha_MH)                 (negative: the item is harder for the focal group)
 *   MH chi-square = (|sum A - sum E(A)| - 0.5)^2 / sum Var(A), with E(A) = nR m1 / T and
 *   Var(A) = nR nF m1 m0 / (T^2 (T - 1)), over strata with T >= 2.
 * @returns {{ nFocal: number, nReference: number, alphaMH: number | null, deltaMH: number | null, chiSquare: number | null, p: number | null }}
 */
export function mantelHaenszel(matrix, groups, item, groupsDef) {
  let num = 0;
  let den = 0;
  let a = 0;
  let ea = 0;
  let va = 0;
  let nF = 0;
  let nR = 0;
  for (const { ref, foc } of strata(matrix, groups, item, groupsDef).values()) {
    const A = sum(ref);
    const B = ref.length - A;
    const C = sum(foc);
    const D = foc.length - C;
    const T = ref.length + foc.length;
    nF += foc.length;
    nR += ref.length;
    num += (A * D) / T;
    den += (B * C) / T;
    if (T >= 2) {
      const m1 = A + C;
      const m0 = B + D;
      a += A;
      ea += (ref.length * m1) / T;
      va += (ref.length * foc.length * m1 * m0) / (T * T * (T - 1));
    }
  }
  const alphaMH = den > 0 && num > 0 ? num / den : null;
  const chiSquare = va > 0 ? Math.max(0, Math.abs(a - ea) - 0.5) ** 2 / va : null;
  return {
    nFocal: nF,
    nReference: nR,
    alphaMH,
    deltaMH: alphaMH === null ? null : -2.35 * Math.log(alphaMH),
    chiSquare,
    p: chiSquare === null ? null : chiSquare1Upper(chiSquare),
  };
}

/**
 * Standardised mean difference for one item (Dorans & Kulick, 1986; for an item scored 0 or 1 it
 * is STD P-DIF), matched on the total score: the focal-weighted mean, over strata holding both
 * groups, of (focal item mean - reference item mean). In the item's own units; negative means
 * lower item scores for the focal group at the same total score. Focal respondents in strata
 * without a reference respondent cannot be matched; their number is reported.
 * @returns {{ smd: number | null, matchedFocal: number, unmatchedFocal: number }}
 */
export function standardisedDifference(matrix, groups, item, groupsDef) {
  let w = 0;
  let s = 0;
  let unmatched = 0;
  for (const { ref, foc } of strata(matrix, groups, item, groupsDef).values()) {
    if (!foc.length) continue;
    if (!ref.length) { unmatched += foc.length; continue; }
    w += foc.length;
    s += foc.length * (mean(foc) - mean(ref));
  }
  return { smd: w ? s / w : null, matchedFocal: w, unmatchedFocal: unmatched };
}

// ---------------------------------------------------------------- agreement and intervals

/** Fisher z interval for a Pearson correlation from n pairs; null below 4 pairs or for |r| = 1. */
export function fisherInterval(r, n, level = 0.95) {
  if (!Number.isFinite(r) || n < 4 || Math.abs(r) >= 1) return null;
  const z = Math.atanh(r);
  const q = normalQuantile(1 - (1 - level) / 2) / Math.sqrt(n - 3);
  return { lo: Math.tanh(z - q), hi: Math.tanh(z + q), level };
}

/**
 * Intraclass correlation for absolute agreement of single measurements, two-way model:
 * ICC(A,1) of McGraw and Wong (1996), ICC(2,1) of Shrout and Fleiss (1979):
 *   (MSR - MSE) / (MSR + (k - 1) MSE + k (MSC - MSE) / n)
 * with MSR, MSC and MSE the mean squares for subjects, occasions and error of the two-way ANOVA.
 * @param {number[][]} rows  one row per subject, one column per occasion; complete rows only
 * @returns {number | null}
 */
export function iccAgreement(rows) {
  const ok = rows.filter((r) => r.every(Number.isFinite));
  const n = ok.length;
  const k = n ? ok[0].length : 0;
  if (n < 2 || k < 2) return null;
  const grand = mean(ok.flat());
  const rowMeans = ok.map(mean);
  const colMeans = Array.from({ length: k }, (_, j) => mean(ok.map((r) => r[j])));
  const ssr = k * sum(rowMeans.map((m) => (m - grand) ** 2));
  const ssc = n * sum(colMeans.map((m) => (m - grand) ** 2));
  const sst = sum(ok.flat().map((x) => (x - grand) ** 2));
  const sse = sst - ssr - ssc;
  const msr = ssr / (n - 1);
  const msc = ssc / (k - 1);
  const mse = sse / ((n - 1) * (k - 1));
  const den = msr + (k - 1) * mse + (k * (msc - mse)) / n;
  return den > 0 ? (msr - mse) / den : null;
}

/**
 * Sample variance, with a value that is zero but for rounding in the last digits (for example
 * 2/3 stored as 0.6666666666666666 and as 0.6666666666666667) set to exactly 0.
 */
export function cleanVariance(xs) {
  const v = variance(xs);
  if (v === null) return null;
  const m = mean(xs);
  return v <= 1e-20 * Math.max(1, m * m) ? 0 : v;
}

/** Sample SD with rounding noise removed (cleanVariance). */
export const cleanSd = (xs) => {
  const v = cleanVariance(finite(xs));
  return v === null ? null : Math.sqrt(v);
};

/**
 * Difference of two independent means (y minus x) with Welch's t interval and Cohen's d on the
 * pooled SD. Null fields below two values in either group, and no interval or d when neither
 * group varies.
 */
export function welchDifference(x, y, level = 0.95) {
  const a = finite(x);
  const b = finite(y);
  const out = { nX: a.length, nY: b.length, meanX: mean(a), meanY: mean(b), sdX: cleanSd(a), sdY: cleanSd(b), difference: null, lo: null, hi: null, df: null, d: null, level };
  if (a.length < 2 || b.length < 2) return out;
  out.difference = out.meanY - out.meanX;
  const vx = cleanVariance(a) / a.length;
  const vy = cleanVariance(b) / b.length;
  const se = Math.sqrt(vx + vy);
  const pooled = Math.sqrt(((a.length - 1) * cleanVariance(a) + (b.length - 1) * cleanVariance(b)) / (a.length + b.length - 2));
  out.d = pooled > 0 ? out.difference / pooled : null;
  if (se === 0) return out;
  out.df = (vx + vy) ** 2 / (vx ** 2 / (a.length - 1) + vy ** 2 / (b.length - 1));
  const t = studentTQuantile(1 - (1 - level) / 2, out.df);
  out.lo = out.difference - t * se;
  out.hi = out.difference + t * se;
  return out;
}

/**
 * Mean and linear equating of form X to the scale of form Y from randomly equivalent groups
 * (Kolen & Brennan, 2014): mean equating e(x) = x - mean(X) + mean(Y); linear equating
 * e(x) = sd(Y) / sd(X) * (x - mean(X)) + mean(Y), written as slope and intercept.
 */
export function linearEquating(x, y) {
  const a = finite(x);
  const b = finite(y);
  if (a.length < 2 || b.length < 2) return null;
  const sx = cleanSd(a);
  const sy = cleanSd(b);
  const meanShift = mean(b) - mean(a);
  if (!(sx > 0)) return { meanShift, slope: null, intercept: null };
  const slope = sy / sx;
  return { meanShift, slope, intercept: mean(b) - slope * mean(a) };
}

/**
 * Standard error of measurement, standard error of a difference and the smallest change the
 * Reliable Change Index would call reliable (Jacobson & Truax, 1991), in the measure's units:
 *   SEM = SD sqrt(1 - r); S_diff = sqrt(2) SEM; threshold = criterion x S_diff.
 */
export function semAndThreshold(sdValue, reliability, criterion = 1.96) {
  if (!Number.isFinite(sdValue) || !Number.isFinite(reliability) || reliability < 0 || reliability >= 1 || sdValue <= 0) return null;
  const sem = sdValue * Math.sqrt(1 - reliability);
  const sdiff = Math.SQRT2 * sem;
  return { sem, sdiff, threshold: criterion * sdiff };
}
