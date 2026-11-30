// Descriptive statistics for the cohort view (S13). Pure functions over arrays of numbers.
// Every function ignores nothing silently: callers remove missing values first (see `finite`),
// and a statistic that cannot be computed returns null, never 0 (audit B-5).

/** The finite numbers in a list: null, undefined, NaN and non-numbers are dropped. */
export const finite = (xs) => (xs || []).filter((x) => typeof x === 'number' && Number.isFinite(x));

export function sum(xs) {
  let s = 0;
  for (const x of xs) s += x;
  return s;
}

/** Arithmetic mean; null for an empty list. */
export function mean(xs) {
  return xs.length ? sum(xs) / xs.length : null;
}

/** Sample variance (denominator n - 1); null below two values. */
export function variance(xs) {
  if (xs.length < 2) return null;
  const m = mean(xs);
  let ss = 0;
  for (const x of xs) ss += (x - m) ** 2;
  return ss / (xs.length - 1);
}

/** Sample standard deviation (denominator n - 1); null below two values. */
export function sd(xs) {
  const v = variance(xs);
  return v === null ? null : Math.sqrt(v);
}

/**
 * Quantile by linear interpolation between order statistics (type 7 in Hyndman and Fan, 1996,
 * the default in R and in spreadsheet PERCENTILE.INC). Null for an empty list.
 * @param {number[]} xs
 * @param {number} p  0 to 1
 */
export function quantile(xs, p) {
  if (!xs.length) return null;
  if (!(p >= 0 && p <= 1)) throw new RangeError('quantile: p must be between 0 and 1');
  const s = [...xs].sort((a, b) => a - b);
  const h = (s.length - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  return s[lo] + (h - lo) * (s[hi] - s[lo]);
}

export const median = (xs) => quantile(xs, 0.5);

/**
 * Pearson correlation of two paired lists of equal length. Null below three pairs or when either
 * list has no variance (the correlation is undefined, not zero).
 */
export function pearson(xs, ys) {
  if (xs.length !== ys.length) throw new RangeError('pearson: the lists must have the same length');
  const n = xs.length;
  if (n < 3) return null;
  const mx = mean(xs);
  const my = mean(ys);
  let sxy = 0; let sxx = 0; let syy = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    sxy += dx * dy; sxx += dx * dx; syy += dy * dy;
  }
  if (sxx === 0 || syy === 0) return null;
  return sxy / Math.sqrt(sxx * syy);
}

/**
 * Counts of values in equal-width bins from min to max. Bin i covers [min + i*w, min + (i+1)*w),
 * except the last, which also includes max. Values outside [min, max] are counted in `outside`.
 * @param {number[]} xs
 * @param {{ min: number, max: number, bins: number }} opts
 * @returns {{ edges: number[], counts: number[], outside: number }}
 */
export function histogram(xs, { min, max, bins }) {
  if (!(max > min)) throw new RangeError('histogram: max must be greater than min');
  if (!Number.isInteger(bins) || bins < 1) throw new RangeError('histogram: bins must be a positive integer');
  const w = (max - min) / bins;
  const edges = Array.from({ length: bins + 1 }, (_, i) => min + i * w);
  const counts = new Array(bins).fill(0);
  let outside = 0;
  for (const x of xs) {
    if (x < min || x > max) { outside += 1; continue; }
    // A small tolerance keeps values that sit on an edge (0.1 + 0.2 and the like) in the upper bin.
    const i = Math.min(bins - 1, Math.floor((x - min) / w + 1e-9));
    counts[i] += 1;
  }
  return { edges, counts, outside };
}
