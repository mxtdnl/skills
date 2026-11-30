// Paired comparison for the cohort view (S13): mean change from the start to the end of the
// programme with a t-based confidence interval. Cohort level only: no individual change is
// reported (global rule; audit D-3). A mean change shows change, not that the programme caused
// it (audit D-4).

import { mean, sd } from './descriptive.js';
import { studentTQuantile } from './distributions.js';

/**
 * Mean of the paired differences (end minus start) with a confidence interval
 * mean +/- t(1 - (1 - level) / 2, n - 1) * sd / sqrt(n).
 * Pairs with a missing value on either side are left out.
 * @param {{ start: number | null, end: number | null }[]} pairs
 * @param {{ level?: number }} [opts]
 * @returns {{ n: number, meanStart: number | null, meanEnd: number | null, meanChange: number | null,
 *   sdChange: number | null, se: number | null, df: number | null, lo: number | null, hi: number | null, level: number }}
 *   Every field but n and level is null below the minimum: means need one pair, the interval two.
 */
export function pairedChange(pairs, { level = 0.95 } = {}) {
  const ok = pairs.filter((p) => Number.isFinite(p.start) && Number.isFinite(p.end));
  const n = ok.length;
  const d = ok.map((p) => p.end - p.start);
  const out = {
    n, level,
    meanStart: mean(ok.map((p) => p.start)),
    meanEnd: mean(ok.map((p) => p.end)),
    meanChange: mean(d),
    sdChange: null, se: null, df: null, lo: null, hi: null,
  };
  if (n < 2) return out;
  out.sdChange = sd(d);
  out.se = out.sdChange / Math.sqrt(n);
  out.df = n - 1;
  const t = studentTQuantile(1 - (1 - level) / 2, out.df);
  out.lo = out.meanChange - t * out.se;
  out.hi = out.meanChange + t * out.se;
  return out;
}
