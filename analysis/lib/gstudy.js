// Generalisability-style variance split for the multi-stimulus tasks (S20; audit/PSYCHOMETRIC-
// REVIEW.md P-3): CR-T1, CR-T2, CU-T2 and CO-T2 have two stimuli per form, so for each form and
// each headline indicator the scores form a persons x stimuli table, a crossed one-facet design
// (p x s) in generalisability theory (Cronbach et al., 1972; Brennan, 2001, chapter 2). Group
// statistics only: nothing here is shown to a student.
//
// Two-way analysis of variance without replication, on the complete cases (every stimulus of the
// form has a value):
//   SS_p = n_s sum_p (mean_p - M)^2          df_p = n_p - 1
//   SS_s = n_p sum_s (mean_s - M)^2          df_s = n_s - 1
//   SS_ps,e = SS_total - SS_p - SS_s         df_ps,e = (n_p - 1)(n_s - 1)
// and the expected-mean-square (random effects) estimates
//   var(ps,e) = MS_ps,e
//   var(p)    = (MS_p - MS_ps,e) / n_s
//   var(s)    = (MS_s - MS_ps,e) / n_p
// A negative estimate is set to 0 and reported as truncated (Brennan's convention). With two
// stimuli var(s) rests on one degree of freedom and is very imprecise; the person-by-stimulus
// interaction (confounded with error, e) is what limits individual interpretation (P-3).
//
// Decision study for n' stimuli: the generalisability coefficient (relative)
//   E rho^2 = var(p) / (var(p) + var(ps,e) / n')
// and the dependability index (absolute)
//   Phi = var(p) / (var(p) + (var(s) + var(ps,e)) / n').
//
// Order: the attempt stores the position of each stimulus (S20). The mean difference between the
// value on the stimulus shown second and the one shown first (a within-task practice or fatigue
// effect, balanced over stimuli by the seeded order) is given with a t interval.

import { itemsFor } from '../../src/skills/runner.js';
import { pairedChange } from '../../src/stats/paired.js';

/** The indicators analysed for each multi-stimulus task: the headline counts and proportions. */
export const GSTUDY_INDICATORS = Object.freeze({
  'cr-t1': Object.freeze(['fluency', 'flexibility', 'originality']),
  'cr-t2': Object.freeze(['fluency', 'flexibility', 'originality']),
  'cu-t2': Object.freeze(['questions', 'explanatoryProportion']),
  'co-t2': Object.freeze(['pooling', 'decisionCorrect']),
});
/** Numbers of stimuli for the decision study. */
export const D_STUDY_STIMULI = Object.freeze([1, 2, 3, 4]);

const ok = (x) => typeof x === 'number' && Number.isFinite(x);
const byStart = (a, b) => a.startedAt.localeCompare(b.startedAt) || a.sittingId.localeCompare(b.sittingId);

/**
 * Variance components of a complete persons x stimuli table.
 * @param {number[][]} matrix  one row per person, one column per stimulus, no missing values
 * @returns {null | {
 *   persons: number, stimuli: number, grandMean: number,
 *   ss: { person: number, stimulus: number, residual: number, total: number },
 *   df: { person: number, stimulus: number, residual: number },
 *   ms: { person: number, stimulus: number, residual: number },
 *   estimate: { person: number, stimulus: number, residual: number },
 *   variance: { person: number, stimulus: number, residual: number },
 *   truncated: string[], share: { person: number | null, stimulus: number | null, residual: number | null },
 *   dStudy: { stimuli: number, g: number | null, phi: number | null }[]
 * }}  null with fewer than 2 persons or 2 stimuli
 */
export function personByStimulus(matrix) {
  const np = matrix.length;
  const ns = np ? matrix[0].length : 0;
  if (np < 2 || ns < 2 || matrix.some((row) => row.length !== ns || !row.every(ok))) return null;
  const grand = matrix.flat().reduce((a, b) => a + b, 0) / (np * ns);
  const pMeans = matrix.map((row) => row.reduce((a, b) => a + b, 0) / ns);
  const sMeans = Array.from({ length: ns }, (_, j) => matrix.reduce((a, row) => a + row[j], 0) / np);
  // Sums of squares below rounding error (a constant column of means such as 2/3) count as 0, so
  // a table with no spread reports no variance rather than floating-point dust.
  const eps = 1e-12 * Math.max(1, grand * grand) * np * ns;
  const clean = (x) => (Math.abs(x) < eps ? 0 : x);
  const ssP = clean(ns * pMeans.reduce((a, m) => a + (m - grand) ** 2, 0));
  const ssS = clean(np * sMeans.reduce((a, m) => a + (m - grand) ** 2, 0));
  const ssT = clean(matrix.flat().reduce((a, x) => a + (x - grand) ** 2, 0));
  const ssR = clean(Math.max(0, ssT - ssP - ssS));
  const df = { person: np - 1, stimulus: ns - 1, residual: (np - 1) * (ns - 1) };
  const ms = { person: ssP / df.person, stimulus: ssS / df.stimulus, residual: ssR / df.residual };
  const estimate = {
    person: (ms.person - ms.residual) / ns,
    stimulus: (ms.stimulus - ms.residual) / np,
    residual: ms.residual,
  };
  const truncated = Object.keys(estimate).filter((k) => estimate[k] < 0);
  const variance = Object.fromEntries(Object.entries(estimate).map(([k, v]) => [k, Math.max(0, v)]));
  const total = variance.person + variance.stimulus + variance.residual;
  const share = Object.fromEntries(Object.entries(variance).map(([k, v]) => [k, total > 0 ? v / total : null]));
  const dStudy = D_STUDY_STIMULI.map((n) => {
    const rel = variance.person + variance.residual / n;
    const abs = variance.person + (variance.stimulus + variance.residual) / n;
    return { stimuli: n, g: rel > 0 ? variance.person / rel : null, phi: abs > 0 ? variance.person / abs : null };
  });
  return {
    persons: np, stimuli: ns, grandMean: grand,
    ss: { person: ssP, stimulus: ssS, residual: ssR, total: ssT },
    df, ms, estimate, variance, truncated, share, dStudy,
  };
}

/**
 * The p x s analysis of every multi-stimulus task, form and indicator. One record per participant
 * and form: their earliest sitting of the skill on that form in the first or second pilot window,
 * as for the item analyses. Values come from the per-stimulus rows of scores.csv (scale
 * "stimulus"; src/report/export.js); records from before S20 have none and are not used.
 * @returns {Promise<object[]>} { taskId, formId, indicator, stimuli: string[], respondents,
 *   complete, components (personByStimulus or null), order (pairedChange, second minus first) }
 */
export async function gStudyAnalysis(data, registry, config) {
  const { first, second } = config.windows;
  const out = [];
  for (const skill of registry.list()) {
    for (const task of skill.tasks) {
      if (!task.multiStimulus || !GSTUDY_INDICATORS[task.id]) continue;
      const content = await task.loadContent();
      const rowsBy = new Map();
      const prefix = `${task.id}.stimulus.`;
      for (const r of data.scores) {
        if (r.skillId !== skill.id || !r.measure.startsWith(prefix)) continue;
        if (!rowsBy.has(r.sittingId)) rowsBy.set(r.sittingId, new Map());
        rowsBy.get(r.sittingId).set(r.measure.slice(prefix.length), r.value);
      }
      const sittings = [...data.sittings.values()]
        .filter((s) => s.skillId === skill.id && (s.window === first || s.window === second) && rowsBy.has(s.sittingId))
        .sort(byStart);
      for (const formId of ['A', 'B']) {
        const ids = itemsFor(content, 'assessment', formId).map((it) => it.id);
        const seen = new Set();
        const chosen = [];
        for (const s of sittings) {
          if (s.formId !== formId || seen.has(s.participantId)) continue;
          seen.add(s.participantId);
          chosen.push(rowsBy.get(s.sittingId));
        }
        for (const indicator of GSTUDY_INDICATORS[task.id]) {
          const matrix = [];
          const order = [];
          for (const vals of chosen) {
            const row = ids.map((id) => vals.get(`${id}.${indicator}`));
            if (!row.every(ok)) continue;
            matrix.push(row);
            const pos = ids.map((id) => vals.get(`${id}.position`));
            const at = (p) => pos.indexOf(p);
            if (at(1) !== -1 && at(2) !== -1) order.push({ start: row[at(1)], end: row[at(2)] });
          }
          out.push({
            taskId: task.id, skillId: skill.id, formId, indicator, stimuli: ids,
            respondents: chosen.length, complete: matrix.length,
            components: personByStimulus(matrix),
            order: pairedChange(order, { level: config.level }),
          });
        }
      }
    }
  }
  return out;
}
