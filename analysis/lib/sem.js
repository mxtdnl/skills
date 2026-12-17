// Standard error of measurement and the Reliable Change Index threshold for the pilot analysis
// (S15; audit D-3). The RCI formula itself is the tool's own, src/report/rci.js (Jacobson & Truax,
// 1991), so the pilot computes exactly what the progress view would show once it is switched on.
//
//   SEM    = SD sqrt(1 - reliability)
//   S_diff = sqrt(2) SEM                     standard error of the difference of two scores
//   change needed for |RCI| > criterion  =  criterion x S_diff  (in score units)
//
// SD is the reference SD (the first sitting of the pilot) and reliability a test-retest or
// internal-consistency coefficient. Which reliability and which reference sample are used is a
// decision for the owner and the pilot analyst (docs/OPEN-DECISIONS.md, D-44); both candidates are
// reported so that the choice can be made on the numbers.
import { reliableChangeIndex } from '../../src/report/rci.js';

const ok = (x) => typeof x === 'number' && Number.isFinite(x);

/** SEM, S_diff and the score change at the criterion; null when the inputs are unusable. */
export function measurementError({ sd, reliability, criterion }) {
  if (!ok(sd) || !ok(reliability) || sd <= 0 || reliability < 0 || reliability >= 1) return null;
  const sem = sd * Math.sqrt(1 - reliability);
  const sdiff = Math.SQRT2 * sem;
  return { sem, sdiff, criterionChange: ok(criterion) ? criterion * sdiff : null };
}

/**
 * The RCI of every pair, and how many exceed the criterion in each direction. In a retest sample
 * with no intervention between the sittings, about (1 - the criterion's coverage) of the pairs are
 * expected beyond it by measurement error alone; many more suggests the reliability or SD is wrong
 * for this measure. Counts only: no individual is named or reported.
 */
export function rciCheck(pairs, { sd, reliability, criterion }) {
  const values = pairs.map((p) => reliableChangeIndex({ x1: p.first, x2: p.second, reliability, sd })).filter(ok);
  return {
    n: values.length,
    above: values.filter((v) => v > criterion).length,
    below: values.filter((v) => v < -criterion).length,
  };
}
