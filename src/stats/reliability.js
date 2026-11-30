// Item analysis and internal consistency for the cohort view (S13; audit C-2: reliability is a
// property of a sample of respondents, so it is computed here and never for one student).
//
// A score matrix has one row per respondent and one column per item; a cell is a number or null
// (not answered). Every statistic uses complete cases only (listwise deletion): a respondent with
// any null on the scale is left out, and the number used is reported as n. Output is descriptive.
// What n is needed before any of it is interpreted is not decided (docs/VALIDATION-PLAN.md).

import { mean, variance, pearson, quantile, sum } from './descriptive.js';
import { createRng } from '../core/rng.js';

/** Rows with a finite number in every column. */
export function completeCases(matrix) {
  return matrix.filter((row) => row.length > 0 && row.every((x) => typeof x === 'number' && Number.isFinite(x)));
}

const column = (rows, j) => rows.map((r) => r[j]);

/**
 * Cronbach's alpha: k / (k - 1) * (1 - sum of item variances / variance of the total), with
 * sample variances (n - 1). Null below two items or two complete cases, or when the total has no
 * variance (alpha is undefined, not zero).
 * @param {(number | null)[][]} matrix
 * @returns {number | null}
 */
export function cronbachAlpha(matrix) {
  const rows = completeCases(matrix);
  const k = rows.length ? rows[0].length : 0;
  if (k < 2 || rows.length < 2) return null;
  const itemVar = sum(Array.from({ length: k }, (_, j) => variance(column(rows, j))));
  const totalVar = variance(rows.map(sum));
  if (!(totalVar > 0)) return null;
  return (k / (k - 1)) * (1 - itemVar / totalVar);
}

/**
 * Per-item statistics on the complete cases.
 *   mean        item mean
 *   difficulty  the mean as a proportion of the item's range: (mean - min) / (max - min). For an
 *               item scored 0 or 1 this is the proportion correct (classical item difficulty, p)
 *   itemRest    corrected item-total correlation: the item against the sum of the other items.
 *               Null when either has no variance or there are fewer than three cases
 * @param {(number | null)[][]} matrix
 * @param {{ min: number, max: number }} range  the scale of one item, for example 0 to 1 or 1 to 5
 * @returns {{ n: number, items: { mean: number | null, difficulty: number | null, itemRest: number | null }[] }}
 */
export function itemAnalysis(matrix, { min, max }) {
  if (!(max > min)) throw new RangeError('itemAnalysis: max must be greater than min');
  const rows = completeCases(matrix);
  const k = matrix.length ? matrix[0].length : 0;
  const totals = rows.map(sum);
  const items = Array.from({ length: k }, (_, j) => {
    const x = column(rows, j);
    const m = mean(x);
    const rest = rows.map((r, i) => totals[i] - r[j]);
    return {
      mean: m,
      difficulty: m === null ? null : (m - min) / (max - min),
      itemRest: k >= 2 ? pearson(x, rest) : null,
    };
  });
  return { n: rows.length, items };
}

/**
 * Percentile bootstrap confidence interval for Cronbach's alpha: respondents (complete cases) are
 * resampled with replacement `reps` times with a seeded generator, so the same data and seed always
 * give the same interval. Resamples in which alpha is undefined are skipped and counted.
 * Null when alpha itself is undefined.
 * @param {(number | null)[][]} matrix
 * @param {{ reps?: number, level?: number, seed?: number }} [opts]
 * @returns {{ alpha: number, lo: number, hi: number, level: number, reps: number, used: number } | null}
 */
export function bootstrapAlpha(matrix, { reps = 1000, level = 0.95, seed = 1 } = {}) {
  const rows = completeCases(matrix);
  const alpha = cronbachAlpha(rows);
  if (alpha === null) return null;
  const rng = createRng(seed);
  const values = [];
  for (let b = 0; b < reps; b += 1) {
    const sample = Array.from({ length: rows.length }, () => rows[rng.int(rows.length)]);
    const a = cronbachAlpha(sample);
    if (a !== null) values.push(a);
  }
  if (!values.length) return { alpha, lo: null, hi: null, level, reps, used: 0 };
  const tail = (1 - level) / 2;
  return { alpha, lo: quantile(values, tail), hi: quantile(values, 1 - tail), level, reps, used: values.length };
}
