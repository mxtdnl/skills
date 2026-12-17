// McDonald's omega (total) from a one-factor model, for the pilot analysis (S15; audit C-2).
//
//   omega = (sum of loadings)^2 / ((sum of loadings)^2 + sum of unique variances)
//
// The one-factor model is fitted to the item covariance matrix by iterated principal-axis
// factoring: start from squared multiple correlations as communalities (on the covariance metric,
// h_j = s_jj - 1 / (S^-1)_jj), take the leading eigenvector of the reduced matrix (power
// iteration), set the communalities to the squared loadings, and repeat until the loadings change
// by less than the tolerance. A Heywood case (a communality reaching the item variance) is
// reported, not hidden: the result then carries heywood: true and omega should not be used.
//
// This is a dependency-free approximation for screening. Principal-axis loadings are not maximum
// likelihood loadings, and the one-factor model is not tested here (no fit statistics). The pilot
// analyst should confirm every omega that is reported with a confirmatory factor analysis in
// dedicated software (docs/VALIDATION-PLAN.md, Analyses).
import { completeCases } from '../../src/stats/reliability.js';
import { mean } from '../../src/stats/descriptive.js';

/** Sample covariance matrix (n - 1) of the columns of complete rows. */
export function covarianceMatrix(rows) {
  const n = rows.length;
  const k = n ? rows[0].length : 0;
  const m = Array.from({ length: k }, (_, j) => mean(rows.map((r) => r[j])));
  const S = Array.from({ length: k }, () => new Array(k).fill(0));
  for (const r of rows) for (let i = 0; i < k; i += 1) for (let j = i; j < k; j += 1) S[i][j] += (r[i] - m[i]) * (r[j] - m[j]);
  for (let i = 0; i < k; i += 1) for (let j = i; j < k; j += 1) { S[i][j] /= n - 1; S[j][i] = S[i][j]; }
  return S;
}

/** Inverse of a symmetric positive definite matrix by Gauss-Jordan elimination; null if singular. */
export function invert(A) {
  const k = A.length;
  const M = A.map((row, i) => [...row, ...Array.from({ length: k }, (_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < k; c += 1) {
    let p = c;
    for (let r = c + 1; r < k; r += 1) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    const piv = M[c][c];
    for (let j = 0; j < 2 * k; j += 1) M[c][j] /= piv;
    for (let r = 0; r < k; r += 1) {
      if (r === c) continue;
      const f = M[r][c];
      if (f !== 0) for (let j = 0; j < 2 * k; j += 1) M[r][j] -= f * M[c][j];
    }
  }
  return M.map((row) => row.slice(k));
}

function leadingEigen(A) {
  const k = A.length;
  let v = new Array(k).fill(1 / Math.sqrt(k));
  let value = 0;
  for (let it = 0; it < 5000; it += 1) {
    const w = A.map((row) => row.reduce((s, x, j) => s + x * v[j], 0));
    const norm = Math.sqrt(w.reduce((s, x) => s + x * x, 0));
    if (norm === 0) return { value: 0, vector: v };
    const next = w.map((x) => x / norm);
    const diff = Math.max(...next.map((x, j) => Math.abs(x - v[j])));
    v = next;
    value = norm;
    if (diff < 1e-13) break;
  }
  return { value, vector: v };
}

/**
 * One-factor principal-axis solution of a covariance matrix.
 * @param {number[][]} S  covariance matrix (k >= 3)
 * @param {{ tol?: number, maxIter?: number }} [opts]
 * @returns {{ loadings: number[], uniquenesses: number[], iterations: number, converged: boolean, heywood: boolean } | null}
 */
export function oneFactor(S, { tol = 1e-10, maxIter = 1000 } = {}) {
  const k = S.length;
  if (k < 3) return null;
  if (S.some((row, i) => !(row[i] > 0))) return null;
  const inv = invert(S);
  let h = S.map((row, i) => (inv ? Math.max(0, row[i] - 1 / inv[i][i]) : row[i] / 2));
  let loadings = new Array(k).fill(0);
  let converged = false;
  let iterations = 0;
  let heywood = false;
  for (; iterations < maxIter; iterations += 1) {
    const R = S.map((row, i) => row.map((x, j) => (i === j ? h[i] : x)));
    const { value, vector } = leadingEigen(R);
    const sign = vector.reduce((s, x) => s + x, 0) < 0 ? -1 : 1;
    const next = vector.map((x) => sign * x * Math.sqrt(Math.max(0, value)));
    const change = Math.max(...next.map((x, j) => Math.abs(x - loadings[j])));
    loadings = next;
    h = loadings.map((l, i) => Math.min(l * l, S[i][i]));
    if (loadings.some((l, i) => l * l >= S[i][i])) { heywood = true; }
    if (change < tol) { converged = true; break; }
  }
  return { loadings, uniquenesses: loadings.map((l, i) => S[i][i] - l * l), iterations, converged, heywood };
}

/** Omega total from a covariance matrix, with the one-factor solution behind it. */
export function omegaFromCovariance(S, opts) {
  const f = oneFactor(S, opts);
  if (!f) return null;
  const common = f.loadings.reduce((s, x) => s + x, 0) ** 2;
  const unique = f.uniquenesses.reduce((s, x) => s + x, 0);
  return { omega: common / (common + unique), ...f };
}

/**
 * Omega total of a score matrix (rows = respondents, columns = items; complete cases only).
 * Null below three items or (k + 1) complete cases, or when an item has no variance.
 */
export function omegaTotal(matrix, opts) {
  const rows = completeCases(matrix);
  const k = rows.length ? rows[0].length : 0;
  if (k < 3 || rows.length < k + 1) return null;
  const r = omegaFromCovariance(covarianceMatrix(rows), opts);
  return r ? { n: rows.length, ...r } : null;
}
