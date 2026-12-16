// The pilot analyses (S15) on the data set built by load.mjs: item matrices, reliability (alpha
// with a bootstrap interval, omega), item statistics, DIF by language background, form
// comparison and equating, retest reliability, SEM and RCI candidates, active time and response
// quality. Methods: docs/VALIDATION-PLAN.md, Analyses. Nothing here decides anything: the item
// decision rules (rules.mjs) only flag, and only with cut-offs that Hult has set.

import { SKILL_CATALOGUE, SELF_REPORT_STEP, stepsFor } from '../../src/skills/registry.js';
import { itemsFor } from '../../src/skills/runner.js';
import { mean, median, quantile, pearson, finite } from '../../src/stats/descriptive.js';
import { itemAnalysis, cronbachAlpha, bootstrapAlpha, completeCases } from '../../src/stats/reliability.js';
import { pairedChange } from '../../src/stats/paired.js';
import {
  omegaTotal, alphaIfDeleted, mantelHaenszel, standardisedDifference, fisherInterval, iccAgreement,
  welchDifference, linearEquating, semAndThreshold, cleanSd,
} from './psychometrics.mjs';
import { sittingsIn } from './load.mjs';

const DAY = 86400000;

/** Score scales of scores.csv that are skill measures (not quality indicators, flags or active time). */
const MEASURE_SCALES = /^(raw|proportion|count|signed|binary|mean \d+-\d+|ratio of .+)$/;
export const isSkillMeasure = (measure, scale) => !/\.(retrospective|quality)\./.test(measure) && !measure.endsWith('.activeMs')
  && !measure.endsWith('.coachScorable') && (scale === null || MEASURE_SCALES.test(scale));

/**
 * Scores whose internal consistency is that of an item scale: the self-report facet and skill
 * means, and the critical thinking tasks whose rawScore is the number of items correct (and
 * whose facet score is rawScore divided by the number of items; docs/SCORING.md). CT-T3's other
 * indices, and CM-T1 and CM-T2 (two parts per item), are not sums of the item-level key.
 */
const ITEM_SUM_MEASURES = Object.freeze({
  'ct-t1': ['ct-t1.rawScore', 'ct-t1.CT1'],
  'ct-t2': ['ct-t2.rawScore', 'ct-t2.CT2'],
  'ct-t3': ['ct-t3.rawScore'],
  'ct-t4': ['ct-t4.rawScore', 'ct-t4.CT4'],
});
export function measuresOfScale(scale) {
  if (scale.step === SELF_REPORT_STEP) return [scale.facet ? `self-report.${scale.facet}` : 'self-report.skill'];
  return ITEM_SUM_MEASURES[scale.step] || [];
}

const parse = (s) => {
  try { return JSON.parse(s); } catch { return undefined; }
};

/**
 * Item value from the responses.csv rows of one step in one sitting (rows in recorded order).
 *   - Self-report: the latest answer, 1 to 5, reversed (6 minus the answer) for an item keyed "-".
 *   - Task: 1 or 0 from the `correct` column of the latest row that has one; for CT-T3 only rows
 *     of the initial phase count (as in the cohort view, D-55).
 */
export function itemValue(rows, item, isSelfReport) {
  let v = null;
  for (const r of rows) {
    if (r.itemId !== item.id) continue;
    if (isSelfReport) {
      const x = parse(r.response);
      v = Number.isInteger(x) && x >= 1 && x <= 5 ? (item.keying === '-' ? 6 - x : x) : null;
      continue;
    }
    if (r.correct !== 'true' && r.correct !== 'false') continue;
    const x = parse(r.response);
    if (x && typeof x === 'object' && x.phase !== undefined && x.phase !== 'initial') continue;
    v = r.correct === 'true' ? 1 : 0;
  }
  return v;
}

/**
 * Item scales at one window: per skill and form, each self-report facet, the whole self-report,
 * and each task with an item-level key. One row per participant who completed the step.
 */
export async function buildScales(data, registry, window) {
  const scales = [];
  const sittings = sittingsIn(data, window);
  for (const { id: skillId } of SKILL_CATALOGUE) {
    const skill = registry.get(skillId);
    if (!skill) continue;
    const defs = [{ step: SELF_REPORT_STEP, def: skill.selfReport, self: true }];
    for (const t of skill.tasks) if (typeof t.itemCorrect === 'function') defs.push({ step: t.id, def: t, self: false });
    for (const { step, def, self } of defs) {
      if (!def) continue;
      const content = await def.loadContent();
      for (const formId of ['A', 'B']) {
        const items = itemsFor(content, 'assessment', formId).filter((it) => !it.retrospective);
        if (!items.length) continue;
        const rowsOf = sittings.filter((s) => s.skillId === skillId && s.formId === formId)
          .map((s) => ({ s, rows: data.responses.get(`${s.sittingId}|${step}`) }))
          .filter((x) => x.rows && x.rows.length);
        const add = (facet, list) => scales.push({
          skillId, step, formId, facet,
          label: `${skill.label}, ${self ? `self-report ${facet || 'whole skill'}` : step.toUpperCase()}, form ${formId}`,
          range: self ? { min: 1, max: 5 } : { min: 0, max: 1 },
          binary: !self,
          items: list.map((it) => ({ id: it.id, status: it.status, keying: self ? (it.keying === '-' ? '-' : '+') : null, facet: it.facet || null })),
          participants: rowsOf.map((x) => x.s.participantId),
          matrix: rowsOf.map(({ rows }) => list.map((it) => itemValue(rows, it, self))),
          groups: rowsOf.map((x) => x.s.language),
        });
        if (self) {
          for (const f of [...new Set(items.map((it) => it.facet).filter(Boolean))]) add(f, items.filter((it) => it.facet === f));
          add(null, items);
        } else add(def.facets && def.facets.length === 1 ? def.facets[0] : null, items);
      }
    }
  }
  return scales;
}

/** Reliability and item statistics of one scale, with DIF by language group. */
export function analyseScale(scale, config, minDifN) {
  const complete = completeCases(scale.matrix);
  const ia = itemAnalysis(scale.matrix, scale.range);
  const boot = bootstrapAlpha(scale.matrix, { reps: config.bootstrapReps, level: config.level, seed: config.bootstrapSeed });
  const om = omegaTotal(scale.matrix);
  const aid = alphaIfDeleted(scale.matrix);
  const alpha = cronbachAlpha(scale.matrix);
  const g = { focal: config.dif.focal, reference: config.dif.reference };
  const items = scale.items.map((it, j) => {
    const col = scale.matrix.map((row) => row[j]);
    const answered = col.filter((x) => x !== null);
    const end = scale.binary || !answered.length ? null : Math.max(answered.filter((x) => x === 1).length, answered.filter((x) => x === 5).length) / answered.length;
    const mh = scale.binary ? mantelHaenszel(scale.matrix, scale.groups, j, g) : null;
    const std = standardisedDifference(scale.matrix, scale.groups, j, g);
    const nF = complete.length ? scale.matrix.filter((row, i) => row.every((x) => x !== null) && scale.groups[i] === g.focal).length : 0;
    const nR = complete.length ? scale.matrix.filter((row, i) => row.every((x) => x !== null) && scale.groups[i] === g.reference).length : 0;
    const difShown = minDifN !== null && nF >= minDifN && nR >= minDifN;
    return {
      ...it,
      respondents: col.length,
      answered: answered.length,
      missingShare: col.length ? (col.length - answered.length) / col.length : null,
      mean: ia.items[j] ? ia.items[j].mean : null,
      difficulty: ia.items[j] ? ia.items[j].difficulty : null,
      itemRest: ia.items[j] ? ia.items[j].itemRest : null,
      alphaIfDeleted: aid[j] ?? null,
      endCategoryShare: end,
      loading: om.loadings ? om.loadings[j] : null,
      dif: { nFocal: nF, nReference: nR, reported: difShown, mh, smd: std.smd, unmatchedFocal: std.unmatchedFocal },
    };
  });
  return {
    ...scale, respondents: scale.matrix.length, n: complete.length, k: scale.items.length,
    alpha, alphaLo: boot ? boot.lo : null, alphaHi: boot ? boot.hi : null, bootstrapUsed: boot ? boot.used : null,
    omega: om.omega, omegaHeywood: om.heywood, omegaConverged: om.converged,
    items,
  };
}

/** Numeric value of a stored score (booleans as 0 and 1), or null. */
const num = (v) => (typeof v === 'boolean' ? (v ? 1 : 0) : Number.isFinite(v) ? v : null);

/** Skill measures present at one window, with their scale, per skill. */
function measuresAt(data, sittings) {
  const m = new Map();
  for (const s of sittings) {
    for (const [measure, x] of data.scores.get(s.sittingId) || []) {
      if (!isSkillMeasure(measure, x.scale)) continue;
      const k = `${s.skillId}|${measure}`;
      if (!m.has(k)) m.set(k, { skillId: s.skillId, measure, scale: x.scale, facet: x.facet });
    }
  }
  return [...m.values()].sort((a, b) => (a.skillId + a.measure).localeCompare(b.skillId + b.measure));
}

const valueOf = (data, s, measure) => {
  const x = (data.scores.get(s.sittingId) || new Map()).get(measure);
  return x ? num(x.value) : null;
};

/**
 * Forms A and B at the main sitting (randomly equivalent groups, assigned by the participant
 * code; runner.js firstForm): per measure, means and SDs, B minus A with Welch's interval and
 * Cohen's d, and mean and linear equating of A onto the scale of B.
 */
export function formComparison(data, config) {
  const sittings = sittingsIn(data, config.mainWindow);
  return measuresAt(data, sittings).map((m) => {
    const of = (f) => sittings.filter((s) => s.skillId === m.skillId && s.formId === f).map((s) => valueOf(data, s, m.measure)).filter((v) => v !== null);
    const a = of('A');
    const b = of('B');
    return { ...m, ...welchDifference(a, b, config.level), equating: linearEquating(a, b) };
  }).filter((r) => r.nX + r.nY > 0);
}

/**
 * Retest pairs: per participant and skill, the main sitting and the retest sitting, kept when the
 * interval between their start times is within config.retestDays. The pair is "same form" or an
 * alternate-form pair, A then B ("AB") or B then A ("BA").
 */
export function retestPairs(data, config) {
  const main = new Map(sittingsIn(data, config.mainWindow).map((s) => [`${s.participantId}|${s.skillId}`, s]));
  const pairs = [];
  const excluded = { tooShort: 0, tooLong: 0, noMain: 0 };
  const intervals = [];
  for (const r of sittingsIn(data, config.retestWindow)) {
    const m = main.get(`${r.participantId}|${r.skillId}`);
    if (!m) { excluded.noMain += 1; continue; }
    const days = (Date.parse(r.startedAt) - Date.parse(m.startedAt)) / DAY;
    if (days < config.retestDays.min) { excluded.tooShort += 1; continue; }
    if (days > config.retestDays.max) { excluded.tooLong += 1; continue; }
    intervals.push(days);
    pairs.push({ skillId: r.skillId, participantId: r.participantId, main: m, retest: r, days, order: m.formId === r.formId ? 'same' : `${m.formId}${r.formId}` });
  }
  const summary = intervals.length
    ? { n: intervals.length, min: Math.min(...intervals), median: median(intervals), max: Math.max(...intervals) }
    : { n: 0, min: null, median: null, max: null };
  return { pairs, excluded, intervals: summary };
}

/**
 * Retest reliability per measure and design: same-form pairs, and alternate-form pairs in each
 * order (A then B, B then A) separately, because pooling the two orders would mix the difference
 * between the forms into the correlation. Pearson r with a Fisher interval, ICC(A,1), and mean
 * change (retest minus main) with a t interval.
 */
export function retestReliability(data, config, { pairs }) {
  const out = [];
  const ms = measuresAt(data, [...pairs.map((p) => p.main), ...pairs.map((p) => p.retest)]);
  for (const m of ms) {
    for (const design of ['same', 'AB', 'BA']) {
      const ps = pairs.filter((p) => p.skillId === m.skillId && p.order === design)
        .map((p) => ({ start: valueOf(data, p.main, m.measure), end: valueOf(data, p.retest, m.measure) }))
        .filter((p) => p.start !== null && p.end !== null);
      if (!ps.length) continue;
      const varies = cleanSd(ps.map((p) => p.start)) > 0 && cleanSd(ps.map((p) => p.end)) > 0;
      const r = ps.length >= 3 && varies ? pearson(ps.map((p) => p.start), ps.map((p) => p.end)) : null;
      const ci = r === null ? null : fisherInterval(r, ps.length, config.level);
      out.push({
        ...m, design, n: ps.length, r, rLo: ci ? ci.lo : null, rHi: ci ? ci.hi : null,
        icc: varies ? iccAgreement(ps.map((p) => [p.start, p.end])) : null,
        change: pairedChange(ps, { level: config.level }),
      });
    }
  }
  return out;
}

/**
 * Form difference from the alternate-form retest pairs (a counterbalanced single-group design,
 * as in the cohort view, docs/COHORT.md): with d_AB and d_BA the mean changes (retest minus main)
 * in each order, the form difference B minus A is (d_AB - d_BA) / 2, with Welch's interval
 * halved, and the occasion effect is (d_AB + d_BA) / 2.
 */
export function counterbalancedForms(data, config, { pairs }) {
  const out = [];
  const alt = pairs.filter((p) => p.order !== 'same');
  for (const m of measuresAt(data, [...alt.map((p) => p.main), ...alt.map((p) => p.retest)])) {
    const d = (o) => alt.filter((p) => p.skillId === m.skillId && p.order === o)
      .map((p) => [valueOf(data, p.main, m.measure), valueOf(data, p.retest, m.measure)])
      .filter(([a, b]) => a !== null && b !== null).map(([a, b]) => b - a);
    const ab = d('AB');
    const ba = d('BA');
    if (!ab.length && !ba.length) continue;
    const w = welchDifference(ba, ab, config.level);
    out.push({
      ...m, nAB: ab.length, nBA: ba.length,
      formDifference: w.difference === null ? null : w.difference / 2,
      lo: w.lo === null ? null : w.lo / 2,
      hi: w.hi === null ? null : w.hi / 2,
      occasionEffect: ab.length && ba.length ? (mean(ab) + mean(ba)) / 2 : null,
    });
  }
  return out;
}

/**
 * SEM and the smallest reliable change per measure and reliability source (Jacobson & Truax,
 * 1991): the SD is that of the main sitting, both forms together and each form; the sources are
 * the retest correlation, the ICC and, for scores that are item sums, alpha and omega of each form.
 * These are candidates for RCI_CONFIG (src/report/rci.js); which source applies is D-44.
 */
export function semTable(data, config, scales, retest) {
  const sittings = sittingsIn(data, config.mainWindow);
  const rows = [];
  for (const m of measuresAt(data, sittings)) {
    const vals = (f) => sittings.filter((s) => s.skillId === m.skillId && (!f || s.formId === f)).map((s) => valueOf(data, s, m.measure)).filter((v) => v !== null);
    const sds = { both: cleanSd(vals(null)), A: cleanSd(vals('A')), B: cleanSd(vals('B')) };
    const sources = [];
    for (const r of retest.filter((x) => x.skillId === m.skillId && x.measure === m.measure)) {
      const label = r.design === 'same' ? 'same form' : `forms ${r.design[0]} then ${r.design[1]}`;
      sources.push({ source: `retest r (${label})`, reliability: r.r, n: r.n, form: 'both' });
      sources.push({ source: `ICC(A,1) (${label})`, reliability: r.icc, n: r.n, form: 'both' });
    }
    for (const s of scales.filter((x) => x.skillId === m.skillId && measuresOfScale(x).includes(m.measure))) {
      sources.push({ source: 'alpha', reliability: s.alpha, n: s.n, form: s.formId });
      sources.push({ source: 'omega', reliability: s.omega, n: s.n, form: s.formId });
    }
    for (const src of sources) {
      const sdValue = src.form === 'both' ? sds.both : sds[src.form];
      rows.push({ ...m, ...src, sd: sdValue, ...(semAndThreshold(sdValue, src.reliability, config.rciCriterion) || { sem: null, sdiff: null, threshold: null }) });
    }
  }
  return rows;
}

/** Active time per step and form at the main sitting, in minutes, beside the tool's estimate (D-58, D-59). */
export function durations(data, config, registry) {
  const sittings = sittingsIn(data, config.mainWindow);
  const out = [];
  for (const { id: skillId } of SKILL_CATALOGUE) {
    const skill = registry.get(skillId);
    if (!skill) continue;
    for (const step of stepsFor(skill, 'assessment')) {
      for (const formId of ['A', 'B']) {
        const mins = sittings.filter((s) => s.skillId === skillId && s.formId === formId)
          .map((s) => valueOf(data, s, `${step.id}.activeMs`)).filter((v) => v !== null).map((v) => v / 60000);
        if (!mins.length) continue;
        out.push({ skillId, step: step.id, formId, n: mins.length, median: median(mins), q1: quantile(mins, 0.25), q3: quantile(mins, 0.75), max: Math.max(...mins), estMinutes: step.estMinutes });
      }
    }
  }
  return out;
}

/** Self-report response-quality indicators at the main sitting: share true (flags) or mean (counts). */
export function quality(data, config) {
  const sittings = sittingsIn(data, config.mainWindow);
  const m = new Map();
  for (const s of sittings) {
    for (const [measure, x] of data.scores.get(s.sittingId) || []) {
      if (!measure.startsWith('self-report.quality.')) continue;
      const k = `${s.skillId}|${measure}`;
      if (!m.has(k)) m.set(k, { skillId: s.skillId, measure, values: [] });
      m.get(k).values.push(x.value);
    }
  }
  return [...m.values()].map(({ skillId, measure, values }) => {
    const flags = values.every((v) => typeof v === 'boolean' || v === null);
    const f = finite(values.map(num));
    return { skillId, measure, n: f.length, kind: flags ? 'share true' : 'mean', value: mean(f) };
  }).sort((a, b) => (a.skillId + a.measure).localeCompare(b.skillId + b.measure));
}
