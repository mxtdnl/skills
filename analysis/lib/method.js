// A one-factor model with a method factor for negatively keyed items, for the pilot analysis (S18;
// audit/PSYCHOMETRIC-REVIEW.md P-9).
//
// Reverse-worded items often share variance of their own (a wording or method factor), more so for
// people answering in a second language. A one-factor omega then understates or misstates
// reliability. This module fits, beside the one-factor model of omega.js, the model
//
//   covariance = g g' + m m' + diag(psi)
//
// where g holds every item's loading on the general factor, m holds the loadings on a method factor
// that only the negatively keyed items load on (m_j = 0 for positively keyed items), the two factors
// are uncorrelated, and psi holds the unique variances. Item values are on the keyed metric (a "-"
// item reversed, 6 - answer), as everywhere in the analysis.
//
// Fitting: unweighted least squares on the reduced covariance matrix, by the same iterated
// principal-axis idea as omega.js. Given communalities h (start: squared multiple correlations),
// alternate two rank-one fits until the loadings settle: g as the leading eigenvector of
// (S with diagonal h) - m m', and m as the leading eigenvector of the negatively keyed block of
// (S with diagonal h) - g g'; then set h = g^2 + m^2 and repeat. The leading eigenvector is the one
// with the largest eigenvalue (power iteration on a shifted matrix), and a negative leading
// eigenvalue gives zero loadings, so a scale with no method effect gets method loadings near zero.
// The model is identified with at least three items of each keying.
//
// Reported per scale:
//   omegaTotal         ((sum g)^2 + (sum m)^2) / total, total = (sum g)^2 + (sum m)^2 + sum psi
//   omegaHierarchical  (sum g)^2 / total: the share of total-score variance due to the general factor
//   methodShare        (sum m)^2 / total: the share due to the wording factor
//   srmrOne, srmrMethod  root mean square of the off-diagonal residual correlations of the one-factor
//                      and the method-factor model; a much smaller srmrMethod is a sign of a wording
//                      factor
//
// As with omega.js this is a dependency-free screen: no standard errors, no fit test, and ULS
// loadings are not maximum likelihood loadings. Every value that is reported should be confirmed
// with a confirmatory bifactor model in dedicated software (docs/VALIDATION-PLAN.md, Analyses).
import { completeCases } from '../../src/stats/reliability.js';
import { covarianceMatrix, invert, oneFactor } from './omega.js';

/** Largest-eigenvalue eigenpair of a symmetric matrix (power iteration on A + cI, c a Gershgorin bound). */
export function topEigen(A) {
  const k = A.length;
  const c = Math.max(...A.map((row) => row.reduce((s, x) => s + Math.abs(x), 0))) + 1e-9;
  let v = Array.from({ length: k }, (_, j) => 1 / Math.sqrt(k) * (1 + j * 1e-3));
  let mu = 0;
  for (let it = 0; it < 20000; it += 1) {
    const w = A.map((row, i) => row.reduce((s, x, j) => s + x * v[j], 0) + c * v[i]);
    const norm = Math.sqrt(w.reduce((s, x) => s + x * x, 0));
    if (norm === 0) return { value: -c, vector: v };
    const next = w.map((x) => x / norm);
    const diff = Math.max(...next.map((x, j) => Math.abs(x - v[j])));
    v = next;
    mu = norm;
    if (diff < 1e-14) break;
  }
  return { value: mu - c, vector: v };
}

/** Loadings of the best rank-one fit of A: sqrt(max(0, eigenvalue)) times the eigenvector, signed to sum >= 0. */
function rankOne(A) {
  const { value, vector } = topEigen(A);
  const sign = vector.reduce((s, x) => s + x, 0) < 0 ? -1 : 1;
  const scale = Math.sqrt(Math.max(0, value));
  return vector.map((x) => sign * x * scale);
}

/** Root mean square of the off-diagonal residual correlations of S against a model-implied covariance. */
export function srmr(S, implied) {
  const k = S.length;
  let sum = 0;
  let n = 0;
  for (let i = 0; i < k; i += 1) {
    for (let j = i + 1; j < k; j += 1) {
      sum += ((S[i][j] - implied[i][j]) / Math.sqrt(S[i][i] * S[j][j])) ** 2;
      n += 1;
    }
  }
  return n ? Math.sqrt(sum / n) : null;
}

/**
 * Fit the method-factor model to a covariance matrix.
 * @param {number[][]} S  covariance matrix, items on the keyed metric
 * @param {('+' | '-')[]} keying  one per item
 * @param {{ tol?: number, maxIter?: number }} [opts]
 * @returns {object | null}  null with fewer than three items of either keying, or an item with no variance
 */
export function methodFactor(S, keying, { tol = 1e-10, maxIter = 5000 } = {}) {
  const k = S.length;
  const neg = keying.map((x) => x === '-');
  const nNeg = neg.filter(Boolean).length;
  const nPos = k - nNeg;
  if (keying.length !== k || nNeg < 3 || nPos < 3) return null;
  if (S.some((row, i) => !(row[i] > 0))) return null;
  const inv = invert(S);
  let h = S.map((row, i) => (inv ? Math.max(0, row[i] - 1 / inv[i][i]) : row[i] / 2));
  let g = new Array(k).fill(0);
  let m = new Array(k).fill(0);
  const negIdx = neg.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
  let converged = false;
  let iterations = 0;
  for (; iterations < maxIter; iterations += 1) {
    const R = S.map((row, i) => row.map((x, j) => (i === j ? h[i] : x)));
    const nextG = rankOne(R.map((row, i) => row.map((x, j) => x - m[i] * m[j])));
    const block = negIdx.map((i) => negIdx.map((j) => R[i][j] - nextG[i] * nextG[j]));
    const mNeg = rankOne(block);
    const nextM = new Array(k).fill(0);
    negIdx.forEach((i, a) => { nextM[i] = mNeg[a]; });
    const change = Math.max(...nextG.map((x, j) => Math.abs(x - g[j])), ...nextM.map((x, j) => Math.abs(x - m[j])));
    g = nextG;
    m = nextM;
    h = g.map((x, i) => Math.min(x * x + m[i] * m[i], S[i][i]));
    if (change < tol) { converged = true; break; }
  }
  const heywood = g.some((x, i) => x * x + m[i] * m[i] >= S[i][i]);
  const uniquenesses = g.map((x, i) => S[i][i] - x * x - m[i] * m[i]);
  const sg = g.reduce((s, x) => s + x, 0) ** 2;
  const sm = m.reduce((s, x) => s + x, 0) ** 2;
  const total = sg + sm + uniquenesses.reduce((s, x) => s + x, 0);
  const implied = S.map((row, i) => row.map((_, j) => g[i] * g[j] + m[i] * m[j]));
  const one = oneFactor(S);
  const impliedOne = one ? S.map((row, i) => row.map((_, j) => one.loadings[i] * one.loadings[j])) : null;
  return {
    general: g,
    method: m,
    uniquenesses,
    omegaTotal: (sg + sm) / total,
    omegaHierarchical: sg / total,
    methodShare: sm / total,
    srmrMethod: srmr(S, implied),
    srmrOne: impliedOne ? srmr(S, impliedOne) : null,
    nNegative: nNeg,
    nPositive: nPos,
    iterations,
    converged,
    heywood,
  };
}

/**
 * The method-factor model of a score matrix (rows = respondents, columns = items; complete cases
 * only). Null below (k + 1) complete cases or when methodFactor returns null.
 * @param {(number | null)[][]} matrix
 * @param {('+' | '-')[]} keying
 */
export function methodFactorOmega(matrix, keying, opts) {
  const rows = completeCases(matrix);
  const k = rows.length ? rows[0].length : 0;
  if (k < 6 || rows.length < k + 1) return null;
  const r = methodFactor(covarianceMatrix(rows), keying, opts);
  return r ? { n: rows.length, ...r } : null;
}
