// Correlations for the validity strand (S17): Pearson r and partial r with Fisher z intervals.
//
//   r interval          tanh(atanh(r) +/- z(1 - (1 - level) / 2) / sqrt(n - 3)); none below n = 4
//   partial r           the correlation of the residuals of x and of y after each is regressed (with
//                       an intercept) on the k control variables, by the normal equations.
//                       For one control z: r_xy.z = (r_xy - r_xz r_yz) / sqrt((1 - r_xz^2)(1 - r_yz^2))
//   partial interval    the same Fisher form with n - 3 - k in place of n - 3 (Fisher, 1924); none
//                       when n - 3 - k < 1
//
// Cases with a missing value on any of the variables used are left out (listwise). Nothing here
// corrects for unreliability: the correlations are observed, not disattenuated.
import { pearson } from '../../src/stats/descriptive.js';
import { normalQuantile } from './distributions.js';
import { invert } from './omega.js';

const ok = (x) => typeof x === 'number' && Number.isFinite(x);

/** Fisher z interval for a correlation r from n cases and k controlled variables. */
export function fisherInterval(r, n, { level = 0.95, controls = 0 } = {}) {
  const df = n - 3 - controls;
  if (!ok(r) || Math.abs(r) >= 1 - 1e-12 || df < 1) return { lo: null, hi: null };
  const half = normalQuantile(1 - (1 - level) / 2) / Math.sqrt(df);
  const z = Math.atanh(r);
  return { lo: Math.tanh(z - half), hi: Math.tanh(z + half) };
}

/** Residuals of y after regression on the columns of Z (an n x k array) with an intercept; null if singular. */
export function residuals(y, Z) {
  const n = y.length;
  const X = y.map((_, i) => [1, ...Z[i]]);
  const p = X[0].length;
  const XtX = Array.from({ length: p }, (_, a) => Array.from({ length: p }, (_, b) => X.reduce((s, row) => s + row[a] * row[b], 0)));
  const inv = invert(XtX);
  if (!inv) return null;
  const Xty = Array.from({ length: p }, (_, a) => X.reduce((s, row, i) => s + row[a] * y[i], 0));
  const beta = inv.map((row) => row.reduce((s, v, j) => s + v * Xty[j], 0));
  return y.map((v, i) => v - X[i].reduce((s, x, j) => s + x * beta[j], 0)).slice(0, n);
}

/** Partial correlation of x and y given the columns of Z; with no columns it is the plain r. */
export function partialCorrelation(x, y, Z) {
  if (!Z.length || !Z[0].length) return pearson(x, y);
  const rx = residuals(x, Z);
  const ry = residuals(y, Z);
  if (!rx || !ry) return null;
  return pearson(rx, ry);
}

/**
 * Align maps (participant to value) on the participants present in all of them.
 * @returns {{ ids: string[], columns: number[][] }} columns in the order given
 */
export function align(...maps) {
  const ids = [...maps[0].keys()].filter((id) => maps.every((m) => ok(m.get(id)))).sort();
  return { ids, columns: maps.map((m) => ids.map((id) => m.get(id))) };
}

/**
 * Correlation of two maps, and the partial correlation controlling for the covariate maps, each
 * with its Fisher interval. The partial uses the cases that have every covariate as well.
 * @param {Map<string, number>} x
 * @param {Map<string, number>} y
 * @param {Map<string, number>[]} controls
 */
export function pairCorrelation(x, y, controls = [], { level = 0.95 } = {}) {
  const a = align(x, y);
  const r = a.ids.length >= 2 ? pearson(a.columns[0], a.columns[1]) : null;
  const out = { n: a.ids.length, r, ...(() => { const c = fisherInterval(r, a.ids.length, { level }); return { lo: c.lo, hi: c.hi }; })(), partial: null };
  if (controls.length) {
    const b = align(x, y, ...controls);
    const Z = b.ids.map((_, i) => controls.map((__, c) => b.columns[2 + c][i]));
    const k = controls.length;
    const pr = b.ids.length > k + 2 ? partialCorrelation(b.columns[0], b.columns[1], Z) : null;
    const ci = fisherInterval(pr, b.ids.length, { level, controls: k });
    out.partial = { n: b.ids.length, r: pr, lo: ci.lo, hi: ci.hi, controls: k };
  }
  return out;
}

/** Mean of correlations through Fisher z (values at or beyond 1 in size are left out); null if none. */
export function meanCorrelation(rs) {
  const v = rs.filter((r) => ok(r) && Math.abs(r) < 1);
  if (!v.length) return null;
  return Math.tanh(v.reduce((s, r) => s + Math.atanh(r), 0) / v.length);
}
