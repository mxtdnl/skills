// CT-T3 group statistics (S19, D-73; docs/VALIDATION-PLAN.md, Analyses). Pilot analysis only:
// nothing here is shown to a student or stored as a score.
//
//   murphy(pairs)          the Murphy (1973) decomposition of the Brier score of the initial
//                          answers, pooled over the group: Brier = calibration - resolution +
//                          uncertainty, binned by the six confidence levels
//   ctT3Analysis(...)      per form, the decomposition and the mean change in the probability
//                          given to the correct answer after each kind of evidence
//
// The Brier score is the tool's single-event form (docs/SCORING.md, CT-T3): c is the confidence in
// the chosen answer (0.5 to 1) and o is 1 when that answer is right. With k the confidence bins,
// n_k responses, c_k the bin's confidence and o_k its proportion correct, o the overall proportion
// correct and N the number of responses:
//   calibration  = sum n_k (c_k - o_k)^2 / N     0 is perfect; the reliability term
//   resolution   = sum n_k (o_k - o)^2 / N       higher is better: confidence separates right from wrong
//   uncertainty  = o (1 - o)
// The identity is exact because every response in a bin has the same confidence.
import { itemsFor } from '../../src/skills/runner.js';
import { evidenceKind, EVIDENCE_KINDS, CONFIDENCE } from '../../src/skills/critical/calibration.js';

const TASK = 'ct-t3';
const byStart = (a, b) => a.startedAt.localeCompare(b.startedAt) || a.sittingId.localeCompare(b.sittingId);

/**
 * @param {{ c: number, o: 0 | 1 }[]} pairs
 * @returns {null | { n, brier, calibration, resolution, uncertainty, accuracy, bins: { confidence, n, accuracy }[] }}
 */
export function murphy(pairs) {
  const N = pairs.length;
  if (!N) return null;
  const obar = pairs.reduce((a, p) => a + p.o, 0) / N;
  const bins = new Map();
  for (const p of pairs) {
    const key = Math.round(p.c * 100);
    const b = bins.get(key) || { n: 0, correct: 0 };
    b.n += 1; b.correct += p.o;
    bins.set(key, b);
  }
  let calibration = 0; let resolution = 0;
  const out = [];
  for (const [key, b] of [...bins.entries()].sort((x, y) => x[0] - y[0])) {
    const ok = b.correct / b.n;
    calibration += b.n * (key / 100 - ok) ** 2;
    resolution += b.n * (ok - obar) ** 2;
    out.push({ confidence: key / 100, n: b.n, accuracy: ok });
  }
  const brier = pairs.reduce((a, p) => a + (p.c - p.o) ** 2, 0) / N;
  return { n: N, brier, calibration: calibration / N, resolution: resolution / N, uncertainty: obar * (1 - obar), accuracy: obar, bins: out };
}

const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };
const valid = (r) => r && (r.choice === 0 || r.choice === 1) && CONFIDENCE.includes(r.confidence);

/**
 * Per CT-T3 form: one record per participant (their earliest sitting of the skill on that form in
 * the first or second pilot window, as for the item analyses), the Murphy decomposition of the
 * initial answers, and the change in the probability given to the correct answer by evidence kind.
 * @returns {Promise<object[]>} { formId, respondents, murphy, revision: { [kind]: { n, meanChange } } }
 */
export async function ctT3Analysis(data, registry, config) {
  const skill = registry.get('critical');
  const task = skill && skill.tasks.find((t) => t.id === TASK);
  if (!task) return [];
  const content = await task.loadContent();
  const { first, second } = config.windows;
  const sittings = [...data.sittings.values()].filter((s) => s.skillId === 'critical' && (s.window === first || s.window === second)).sort(byStart);
  const rowsBy = new Map();
  for (const r of data.responses) {
    if (r.taskId !== TASK) continue;
    if (!rowsBy.has(r.sittingId)) rowsBy.set(r.sittingId, []);
    rowsBy.get(r.sittingId).push(r);
  }
  const out = [];
  for (const formId of ['A', 'B']) {
    const items = itemsFor(content, 'assessment', formId);
    const byId = new Map(items.map((it) => [it.id, it]));
    const seen = new Set();
    const pairs = [];
    const change = Object.fromEntries(EVIDENCE_KINDS.map((k) => [k, []]));
    let respondents = 0;
    for (const s of sittings) {
      if (s.formId !== formId || seen.has(s.participantId)) continue;
      const rows = rowsBy.get(s.sittingId);
      if (!rows) continue;
      seen.add(s.participantId);
      respondents += 1;
      const latest = new Map();
      for (const r of rows) {
        const v = parse(r.response);
        if (!byId.has(r.itemId) || !valid(v) || (v.phase !== 'initial' && v.phase !== 'revised')) continue;
        const e = latest.get(r.itemId) || {};
        e[v.phase] = v;
        latest.set(r.itemId, e);
      }
      for (const [id, e] of latest) {
        const item = byId.get(id);
        if (!e.initial) continue;
        const p = (r) => (r.choice === item.key ? r.confidence / 100 : 1 - r.confidence / 100);
        pairs.push({ c: e.initial.confidence / 100, o: e.initial.choice === item.key ? 1 : 0 });
        if (item.revision && e.revised) change[evidenceKind(item)].push(p(e.revised) - p(e.initial));
      }
    }
    const revision = {};
    for (const k of EVIDENCE_KINDS) revision[k] = { n: change[k].length, meanChange: change[k].length ? change[k].reduce((a, x) => a + x, 0) / change[k].length : null };
    out.push({ formId, respondents, murphy: murphy(pairs), revision });
  }
  return out;
}
