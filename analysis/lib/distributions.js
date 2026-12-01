// Normal and chi-square distributions for the pilot analysis (S15). Development tool: run in Node
// from analysis/, never loaded by the student tool or the coach view.
//
// The regularised lower incomplete gamma function P(a, x) is computed by its series for
// x < a + 1 and by the continued fraction for Q(a, x) = 1 - P(a, x) otherwise (Press et al., 2007,
// section 6.2), with logGamma from src/stats/distributions.js. From it:
//   standard normal CDF   Phi(z) = (1 + sign(z) P(1/2, z^2 / 2)) / 2
//   chi-square CDF        F(x; k) = P(k / 2, x / 2)
import { logGamma } from '../../src/stats/distributions.js';

const EPS = 1e-15;
const MAX_ITER = 1000;

/** Regularised lower incomplete gamma P(a, x), a > 0, x >= 0. */
export function gammaP(a, x) {
  if (!(a > 0)) throw new RangeError('gammaP: a must be positive');
  if (!(x >= 0)) throw new RangeError('gammaP: x must be non-negative');
  if (x === 0) return 0;
  const front = Math.exp(-x + a * Math.log(x) - logGamma(a));
  if (x < a + 1) {
    let term = 1 / a;
    let total = term;
    for (let n = 1; n < MAX_ITER; n += 1) {
      term *= x / (a + n);
      total += term;
      if (Math.abs(term) < Math.abs(total) * EPS) break;
    }
    return Math.min(1, front * total);
  }
  // Continued fraction for Q(a, x) by the modified Lentz method.
  const tiny = 1e-300;
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < MAX_ITER; i += 1) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < EPS) break;
  }
  return Math.max(0, 1 - front * h);
}

/** Standard normal cumulative distribution function. */
export function normalCdf(z) {
  if (z === 0) return 0.5;
  const p = gammaP(0.5, (z * z) / 2);
  return z > 0 ? (1 + p) / 2 : (1 - p) / 2;
}

/** Standard normal quantile: the z with Phi(z) = p, 0 < p < 1 (bisection to 1e-12). */
export function normalQuantile(p) {
  if (!(p > 0 && p < 1)) throw new RangeError('normalQuantile: p must be strictly between 0 and 1');
  if (p === 0.5) return 0;
  if (p < 0.5) return -normalQuantile(1 - p);
  let lo = 0;
  let hi = 1;
  while (normalCdf(hi) < p) hi *= 2;
  while (hi - lo > 1e-12) {
    const mid = (lo + hi) / 2;
    if (normalCdf(mid) < p) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Upper tail of the chi-square distribution: P(X > x) for k degrees of freedom. */
export function chiSquareUpper(x, k) {
  if (!(k > 0)) throw new RangeError('chiSquareUpper: k must be positive');
  if (!(x > 0)) return 1;
  return 1 - gammaP(k / 2, x / 2);
}
