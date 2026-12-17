// Differential item functioning by language background, matched on the scale score, for the pilot
// analysis (S15; audit E-1). Unlike the coach view's screen (src/stats/dif.js), these methods
// compare the two groups only among respondents with the same total score on the scale, so a real
// difference between the groups on the skill is not by itself read as DIF.
//
// The matching score is the total of every item of the scale, the studied item included (Holland &
// Thayer, 1988). Each distinct total is one stratum. "focal" is the group of interest (English not
// the first language) and "reference" the comparison group.
//
// Items scored 0 or 1 -- Mantel-Haenszel (Mantel & Haenszel, 1959; Holland & Thayer, 1988):
//   per stratum: A, B = reference right, wrong; C, D = focal right, wrong; N = A + B + C + D
//   alphaMH  = sum(A D / N) / sum(B C / N)          common odds ratio, reference over focal
//   deltaMH  = -2.35 ln(alphaMH)                    on the ETS delta scale; negative = the item is
//                                                   harder for the focal group at the same score
//   chi2MH   = (|sum A - sum E(A)| - 0.5)^2 / sum Var(A),   E(A) = nR m1 / N,
//              Var(A) = nR nF m1 m0 / (N^2 (N - 1)); one degree of freedom
// Strata with fewer than two respondents, or with one group only, carry no information and are
// skipped.
//
// Items on a rating scale -- standardised mean difference (Dorans & Kulick, 1986; Zwick,
// Donoghue & Grima, 1993):
//   SMD = sum over strata of wF_k (mean_Fk - mean_Rk), wF_k = focal count in stratum k divided by
//   the focal count in strata where both groups are present. Negative = lower item scores for the
//   focal group at the same total. Reported in item-score units and divided by the item's SD.
//
// No classification is applied here: the cut-offs are decided in docs/VALIDATION-PLAN.md (Item
// decision rules) and applied by analysis/lib/rules.js.
import { mean, sd } from '../../src/stats/descriptive.js';
import { chiSquareUpper } from './distributions.js';

const ok = (x) => typeof x === 'number' && Number.isFinite(x);

/** Complete rows with a group, and their totals. */
function prepare(matrix, groups, focal, reference) {
  const rows = [];
  matrix.forEach((row, i) => {
    const g = groups[i];
    if ((g === focal || g === reference) && row.length && row.every(ok)) rows.push({ row, g, total: row.reduce((s, x) => s + x, 0) });
  });
  return rows;
}

function strata(rows) {
  const by = new Map();
  for (const r of rows) {
    const key = String(r.total);
    if (!by.has(key)) by.set(key, []);
    by.get(key).push(r);
  }
  return [...by.values()];
}

/**
 * Mantel-Haenszel DIF statistics for one 0/1 item matched on the total of the scale.
 * @param {{ j: number, rows: object[], focal: string, reference: string }} args
 */
function mhItem(j, layers, focal, reference) {
  let num = 0; let den = 0; let sumA = 0; let sumE = 0; let sumV = 0; let used = 0;
  for (const layer of layers) {
    const N = layer.length;
    if (N < 2) continue;
    const R = layer.filter((r) => r.g === reference);
    const F = layer.filter((r) => r.g === focal);
    if (!R.length || !F.length) continue;
    const A = R.filter((r) => r.row[j] === 1).length;
    const B = R.length - A;
    const C = F.filter((r) => r.row[j] === 1).length;
    const D = F.length - C;
    const m1 = A + C;
    const m0 = B + D;
    num += (A * D) / N;
    den += (B * C) / N;
    sumA += A;
    sumE += (R.length * m1) / N;
    sumV += (R.length * F.length * m1 * m0) / (N * N * (N - 1));
    used += 1;
  }
  const alphaMH = num > 0 && den > 0 ? num / den : null;
  const chi2 = sumV > 0 ? (Math.max(0, Math.abs(sumA - sumE) - 0.5) ** 2) / sumV : null;
  return {
    strata: used,
    alphaMH,
    deltaMH: alphaMH === null ? null : -2.35 * Math.log(alphaMH),
    chi2MH: chi2,
    p: chi2 === null ? null : chiSquareUpper(chi2, 1),
  };
}

function smdItem(j, layers, focal, reference, nFocalAll, itemSd) {
  let nF = 0;
  let total = 0;
  for (const layer of layers) {
    const F = layer.filter((r) => r.g === focal);
    const R = layer.filter((r) => r.g === reference);
    if (!F.length || !R.length) continue;
    nF += F.length;
    total += F.length * (mean(F.map((r) => r.row[j])) - mean(R.map((r) => r.row[j])));
  }
  const smd = nF > 0 ? total / nF : null;
  return {
    smd,
    smdSd: smd !== null && itemSd > 0 ? smd / itemSd : null,
    focalMatched: nFocalAll > 0 ? nF / nFocalAll : null,
  };
}

/**
 * Matched DIF statistics for every item of a scale.
 * @param {(number | null)[][]} matrix   rows = respondents, columns = items
 * @param {(string | null)[]} groups     group of each row
 * @param {{ focal: string, reference: string, binary: boolean, minN: number | string }} opts
 *   binary: items scored 0 or 1 (Mantel-Haenszel); otherwise rating items (SMD).
 *   minN: minimum respondents per group; a non-number (a PLACEHOLDER) means not set, and then
 *   nothing is computed.
 */
export function matchedDif(matrix, groups, { focal, reference, binary, minN }) {
  if (matrix.length !== groups.length) throw new RangeError('matchedDif: one group per row is needed');
  const rows = prepare(matrix, groups, focal, reference);
  const n = { [focal]: rows.filter((r) => r.g === focal).length, [reference]: rows.filter((r) => r.g === reference).length };
  const minSet = ok(minN);
  const reported = minSet && n[focal] >= minN && n[reference] >= minN;
  const k = matrix.length ? matrix[0].length : 0;
  if (!reported) return { n, minN, reported, reason: minSet ? 'a group is smaller than the minimum' : 'minimum group size not set', items: [] };
  const layers = strata(rows);
  const items = Array.from({ length: k }, (_, j) => (binary
    ? { method: 'MH', ...mhItem(j, layers, focal, reference) }
    : { method: 'SMD', ...smdItem(j, layers, focal, reference, n[focal], sd(rows.map((r) => r.row[j]))) }));
  return { n, minN, reported, reason: null, items };
}
