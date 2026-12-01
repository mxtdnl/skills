// Form equating for the counterbalanced pilot design (S15; audit D-2 and section 6, step 5).
//
// Each respondent takes both forms, in the order their code sets: "AB" (form A first) or "BA".
// For a score measure, with A and B the respondent's scores on the two forms:
//   per order group g:   muA_g, muB_g, varA_g, varB_g (sample variances)
//   combined (equal weight to the two orders, so that the order effect cancels when it is the
//   same for both forms):
//     muA = (muA_AB + muA_BA) / 2,  varA = (varA_AB + varA_BA) / 2,  and the same for B
//   form difference       muB - muA            (the same estimate as the coach view's
//                                               (change(A then B) - change(B then A)) / 2)
//   mean equating of B to the scale of A:      eA(y) = y + (muA - muB)
//   linear equating of B to the scale of A:    eA(y) = muA + (sdA / sdB) (y - muB)
//   order effect of a form  = its mean when taken second minus its mean when taken first
//   differential order effect = order effect of A minus order effect of B. Combining the two
//   orders assumes it is zero; a value far from zero means the counterbalanced estimate is biased
//   (Kolen & Brennan, 2014, single group design with counterbalancing).
// Percentile bootstrap intervals resample respondents within each order group with the seeded
// generator of src/core/rng.js.
//
// Equipercentile equating needs larger samples than a pilot is likely to have and is left to the
// analyst (docs/VALIDATION-PLAN.md, Analyses).
import { mean, variance, quantile } from '../../src/stats/descriptive.js';
import { createRng } from '../../src/core/rng.js';

const ok = (x) => typeof x === 'number' && Number.isFinite(x);

function estimate(ab, ba) {
  if (ab.length < 2 || ba.length < 2) return null;
  const g = (rows, f) => ({ mean: mean(rows.map((r) => r[f])), variance: variance(rows.map((r) => r[f])) });
  const A = { AB: g(ab, 'A'), BA: g(ba, 'A') };
  const B = { AB: g(ab, 'B'), BA: g(ba, 'B') };
  const muA = (A.AB.mean + A.BA.mean) / 2;
  const muB = (B.AB.mean + B.BA.mean) / 2;
  const sdA = Math.sqrt((A.AB.variance + A.BA.variance) / 2);
  const sdB = Math.sqrt((B.AB.variance + B.BA.variance) / 2);
  const orderA = A.BA.mean - A.AB.mean;
  const orderB = B.AB.mean - B.BA.mean;
  return {
    byOrder: { AB: { n: ab.length, meanA: A.AB.mean, meanB: B.AB.mean }, BA: { n: ba.length, meanA: A.BA.mean, meanB: B.BA.mean } },
    meanA: muA, meanB: muB, sdA, sdB,
    formDifference: muB - muA,
    meanConstant: muA - muB,
    linear: sdB > 1e-12 && sdA > 1e-12 ? { slope: sdA / sdB, intercept: muA - (sdA / sdB) * muB } : null,
    orderEffectA: orderA,
    orderEffectB: orderB,
    differentialOrder: orderA - orderB,
  };
}

/**
 * @param {{ order: 'AB' | 'BA', A: number | null, B: number | null }[]} people
 * @param {{ reps?: number, level?: number, seed?: number }} [opts]
 * @returns {object | null}  null below two complete respondents in either order
 */
export function counterbalancedEquating(people, { reps = 1000, level = 0.95, seed = 1 } = {}) {
  const full = people.filter((p) => ok(p.A) && ok(p.B));
  const ab = full.filter((p) => p.order === 'AB');
  const ba = full.filter((p) => p.order === 'BA');
  const est = estimate(ab, ba);
  if (!est) return null;
  const rng = createRng(seed);
  const draws = { formDifference: [], slope: [], differentialOrder: [] };
  const resample = (rows) => Array.from({ length: rows.length }, () => rows[rng.int(rows.length)]);
  for (let b = 0; b < reps; b += 1) {
    const e = estimate(resample(ab), resample(ba));
    if (!e) continue;
    draws.formDifference.push(e.formDifference);
    draws.differentialOrder.push(e.differentialOrder);
    if (e.linear) draws.slope.push(e.linear.slope);
  }
  const tail = (1 - level) / 2;
  const ci = (xs) => (xs.length ? { lo: quantile(xs, tail), hi: quantile(xs, 1 - tail), used: xs.length } : null);
  return {
    ...est,
    n: full.length,
    ci: { level, reps, formDifference: ci(draws.formDifference), slope: ci(draws.slope), differentialOrder: ci(draws.differentialOrder) },
  };
}
