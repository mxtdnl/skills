// Differential item functioning screen for the cohort view (S13; audit E-1). EXPLORATORY.
//
// For each item, the difficulty (mean as a proportion of the item's range; proportion correct for
// an item scored 0 or 1) in each language-background group, and the difference between two groups.
// This is a screen, not a DIF test: it does not match respondents on ability, so a difference can
// reflect a real difference between the groups on the skill as well as a biased item. The scale's
// own difference is given beside it so that an item standing out from the rest can be seen.
// A group with fewer respondents than `minN` is not reported.

import { mean } from './descriptive.js';

/**
 * @param {(number | null)[][]} matrix  rows = respondents, columns = items
 * @param {(string | null)[]} groups    the group of each row (null: no group, left out)
 * @param {{ min: number, max: number, focal: string, reference: string, minN: number }} opts
 * @returns {{ n: Record<string, number>, reported: boolean, scaleDifference: number | null,
 *   items: { n: Record<string, number>, focal: number | null, reference: number | null, difference: number | null }[] }}
 *   difference = focal minus reference difficulty. reported is false when either group has fewer
 *   than minN respondents; every value is then null.
 */
export function difficultyByGroup(matrix, groups, { min, max, focal, reference, minN }) {
  if (matrix.length !== groups.length) throw new RangeError('difficultyByGroup: one group per row is needed');
  if (!(max > min)) throw new RangeError('difficultyByGroup: max must be greater than min');
  const k = matrix.length ? matrix[0].length : 0;
  const scaled = (v) => (v === null ? null : (v - min) / (max - min));
  const rowsOf = (g) => matrix.filter((_, i) => groups[i] === g);
  const F = rowsOf(focal);
  const R = rowsOf(reference);
  const n = { [focal]: F.length, [reference]: R.length };
  const reported = F.length >= minN && R.length >= minN;
  const ok = (x) => typeof x === 'number' && Number.isFinite(x);
  const items = Array.from({ length: k }, (_, j) => {
    const f = F.map((r) => r[j]).filter(ok);
    const r = R.map((row) => row[j]).filter(ok);
    const itemN = { [focal]: f.length, [reference]: r.length };
    if (!reported || f.length < minN || r.length < minN) return { n: itemN, focal: null, reference: null, difference: null };
    const pf = scaled(mean(f));
    const pr = scaled(mean(r));
    return { n: itemN, focal: pf, reference: pr, difference: pf - pr };
  });
  const diffs = items.map((it) => it.difference).filter((d) => d !== null);
  return { n, reported, scaleDifference: reported && diffs.length ? mean(diffs) : null, items };
}
