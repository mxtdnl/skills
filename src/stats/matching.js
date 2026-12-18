// Matching-consistent and matching-inconsistent items (S19, D-74; audit/PSYCHOMETRIC-REVIEW.md
// section 3.3). On a CT-T1 item whose key is the cards named in the rule, the matching-bias
// heuristic (choosing the named cards) gives the right answer without reasoning; on the other
// items it gives a wrong one. The proportion correct on each set, for the group, shows how much
// of the score the heuristic could account for. Descriptive only; no individual is described.

/**
 * @param {(number | null)[][]} matrix  one row per respondent, 1 correct, 0 not, null unanswered
 * @param {(boolean | null | undefined)[]} flags  item.matching for each column
 * @returns {null | { consistent: Part, inconsistent: Part, difference: number | null }}
 *   Part = { items, responses, correct, proportion }; null when no column has a boolean flag.
 *   difference = consistent minus inconsistent proportion, null when either is null.
 */
export function matchingSplit(matrix, flags) {
  if (!flags.some((f) => typeof f === 'boolean')) return null;
  const part = (want) => {
    const cols = flags.map((f, j) => (f === want ? j : -1)).filter((j) => j >= 0);
    let responses = 0; let correct = 0;
    for (const row of matrix) {
      for (const j of cols) {
        const v = row[j];
        if (v === 0 || v === 1) { responses += 1; correct += v; }
      }
    }
    return { items: cols.length, responses, correct, proportion: responses ? correct / responses : null };
  };
  const consistent = part(true);
  const inconsistent = part(false);
  const difference = consistent.proportion === null || inconsistent.proportion === null ? null : consistent.proportion - inconsistent.proportion;
  return { consistent, inconsistent, difference };
}
