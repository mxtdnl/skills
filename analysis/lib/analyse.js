// The pilot analyses (S15; docs/VALIDATION-PLAN.md, Analyses), on data read by lib/read.js.
// Pure apart from loading item content through the registry. Every result is for the group; no
// individual is described, and no output may be shown to a student.
import { mean, sd, median, quantile } from '../../src/stats/descriptive.js';
import { cronbachAlpha, itemAnalysis, bootstrapAlpha, completeCases } from '../../src/stats/reliability.js';
import { matchingSplit } from '../../src/stats/matching.js';
import { measureId } from '../../src/report/rci.js';
import { SKILL_CATALOGUE, stepsFor } from '../../src/skills/registry.js';
import { omegaTotal } from './omega.js';
import { methodFactorOmega } from './method.js';
import { matchedDif } from './dif.js';
import { counterbalancedEquating } from './equating.js';
import { testRetest } from './retest.js';
import { measurementError, rciCheck } from './sem.js';
import { applyRules } from './rules.js';
import { analyseValidity } from './validity.js';
import { buildScales, scaleMeasure, measureTable, equatingPeople, retestPairs, firstValues, activeTimes, extendedAttempts, practicePeople } from './data.js';
import { practiceAdjustedChange, practiceByTask } from './practice.js';
import { ctT3Analysis } from './calibration.js';
import { gStudyAnalysis } from './gstudy.js';

const ok = (x) => typeof x === 'number' && Number.isFinite(x);

/** Alpha of the complete cases with column j removed (n kept the same as the full scale). */
function alphaIfDeleted(rows, j) {
  if (!rows.length || rows[0].length < 3) return null;
  return cronbachAlpha(rows.map((r) => r.filter((_, i) => i !== j)));
}

function modalShare(values) {
  const v = values.filter(ok);
  if (!v.length) return null;
  const counts = new Map();
  for (const x of v) counts.set(x, (counts.get(x) || 0) + 1);
  return Math.max(...counts.values()) / v.length;
}

/** Item analysis, alpha with its bootstrap interval, omega, alpha without flagged records, DIF, rules. */
export function analyseScale(scale, config) {
  const rows = completeCases(scale.matrix);
  const ia = itemAnalysis(scale.matrix, scale.range);
  const boot = bootstrapAlpha(scale.matrix, { reps: config.bootstrapReps, level: config.level, seed: config.seed });
  const om = omegaTotal(scale.matrix);
  // S18 (P-9): the method-factor model, for self-report scales with both keyings.
  const mf = scale.binary ? null : methodFactorOmega(scale.matrix, scale.items.map((it) => it.keying));
  const unflagged = scale.matrix.filter((_, i) => !scale.flagged[i]);
  const dif = matchedDif(scale.matrix, scale.groups, { ...config.groups, binary: scale.binary, minN: config.minN.dif });
  const difMinGroup = Math.min(...Object.values(dif.n));
  const out = {
    skillId: scale.skillId, step: scale.step, formId: scale.formId, facet: scale.facet, label: scale.label, responseScale: scale.responseScale || null,
    binary: scale.binary, respondents: scale.respondents, n: ia.n,
    alpha: boot ? boot.alpha : null,
    alphaCi: boot && boot.lo !== null ? { lo: boot.lo, hi: boot.hi, used: boot.used, reps: boot.reps, level: boot.level } : null,
    omega: om ? { value: om.heywood || !om.converged ? null : om.omega, raw: om.omega, heywood: om.heywood, converged: om.converged, n: om.n } : null,
    methodFactor: mf ? {
      usable: mf.converged && !mf.heywood, n: mf.n, nNegative: mf.nNegative, nPositive: mf.nPositive,
      omegaTotal: mf.omegaTotal, omegaHierarchical: mf.omegaHierarchical, methodShare: mf.methodShare,
      srmrOne: mf.srmrOne, srmrMethod: mf.srmrMethod, heywood: mf.heywood, converged: mf.converged,
    } : null,
    // Mean and SD of the respondents' mean item value (complete cases), for the arm comparison (S18).
    scoreMean: rows.length ? mean(rows.map((r) => mean(r))) : null,
    scoreSd: rows.length > 1 ? sd(rows.map((r) => mean(r))) : null,
    flaggedRecords: scale.flagged.filter(Boolean).length,
    alphaUnflagged: scale.binary ? null : cronbachAlpha(unflagged),
    nUnflagged: scale.binary ? null : completeCases(unflagged).length,
    dif: { n: dif.n, reported: dif.reported, reason: dif.reason },
    // S19 (D-74): CT-T1 matching-consistent and matching-inconsistent items, null for other scales.
    matching: matchingSplit(scale.matrix, scale.items.map((it) => it.matching)),
    difMinGroup: Number.isFinite(difMinGroup) ? difMinGroup : 0,
    items: scale.items.map((it, j) => ({
      ...it,
      answered: scale.matrix.filter((r) => ok(r[j])).length,
      ...ia.items[j],
      alphaIfDeleted: alphaIfDeleted(rows, j),
      modalShare: scale.binary ? null : modalShare(scale.matrix.map((r) => r[j])),
      loading: om ? om.loadings[j] : null,
      generalLoading: mf ? mf.general[j] : null,
      methodLoading: mf ? mf.method[j] : null,
      dif: dif.reported ? dif.items[j] : null,
    })),
  };
  out.decisions = applyRules(out, config);
  return out;
}

const describe = (xs) => {
  const v = xs.filter(ok);
  return { n: v.length, mean: v.length ? mean(v) : null, sd: v.length > 1 ? sd(v) : null, median: v.length ? median(v) : null };
};

/** Equating, test-retest, SEM and the RCI check per measure. */
export function analyseMeasures(data, scaleResults, config) {
  const table = measureTable(data);
  const alphaOf = new Map();
  for (const s of scaleResults) {
    const m = scaleMeasure(s);
    if (!m) continue;
    alphaOf.set(`${s.skillId}|${m}|${s.formId}`, s.alpha);
  }
  const out = [];
  for (const entry of table.values()) {
    const first = firstValues(entry, config);
    const ref = describe(first.map((x) => x.value));
    const byForm = { A: describe(first.filter((x) => x.formId === 'A').map((x) => x.value)), B: describe(first.filter((x) => x.formId === 'B').map((x) => x.value)) };
    const eqPeople = equatingPeople(entry, config);
    const equating = counterbalancedEquating(eqPeople, { reps: config.bootstrapReps, level: config.level, seed: config.seed });
    const { pairs, excluded } = retestPairs(entry, config);
    const retest = pairs.length ? testRetest(pairs, { level: config.level }) : null;
    const rRetest = retest && retest.correlation ? retest.correlation.r : null;
    const alphas = ['A', 'B'].map((f) => alphaOf.get(`${entry.skillId}|${entry.measure}|${f}`)).filter(ok);
    const semRetest = measurementError({ sd: ref.sd, reliability: rRetest, criterion: config.rciCriterion });
    const alphaMean = alphas.length ? mean(alphas) : null;
    const semAlpha = measurementError({ sd: ref.sd, reliability: alphaMean, criterion: config.rciCriterion });
    const step = entry.measure.slice(0, entry.measure.indexOf('.'));
    const key = entry.measure.slice(entry.measure.indexOf('.') + 1);
    out.push({
      skillId: entry.skillId, measure: entry.measure, scale: entry.scale, rciId: measureId(entry.skillId, step, key),
      reference: { ...ref, byForm },
      equating: { pairs: eqPeople.length, byOrder: { AB: eqPeople.filter((p) => p.order === 'AB').length, BA: eqPeople.filter((p) => p.order === 'BA').length }, result: equating },
      retest: { pairs: pairs.length, excluded, days: pairs.length ? { min: Math.min(...pairs.map((p) => p.days)), max: Math.max(...pairs.map((p) => p.days)) } : null, result: retest },
      reliability: { retest: rRetest, alphaMean, alphaForms: alphas.length },
      sem: { retest: semRetest, alpha: semAlpha },
      rciCheck: semRetest ? rciCheck(pairs, { sd: ref.sd, reliability: rRetest, criterion: config.rciCriterion }) : null,
      // S16 (D-69): change from the first to the second window with practice as a covariate.
      practice: practiceAdjustedChange(practicePeople(entry, config), { level: config.level }),
    });
  }
  return out.sort((a, b) => SKILL_CATALOGUE.findIndex((c) => c.id === a.skillId) - SKILL_CATALOGUE.findIndex((c) => c.id === b.skillId) || a.measure.localeCompare(b.measure));
}

/** Sample description: participants, form order and language group, per window. */
export function describeSample(data, config) {
  const people = new Map();
  for (const s of data.sittings.values()) {
    if (!people.has(s.participantId)) people.set(s.participantId, { windows: new Set(), first: null, language: s.englishFirstLanguage });
    const p = people.get(s.participantId);
    p.windows.add(s.window);
    if (s.window === config.windows.first) p.first = s.formId;
  }
  const count = (f) => [...people.values()].filter(f).length;
  const { first, second, retest } = config.windows;
  return {
    participants: people.size,
    byWindow: Object.fromEntries([first, second, retest].map((w) => [w, count((p) => p.windows.has(w))])),
    firstForm: { A: count((p) => p.first === 'A'), B: count((p) => p.first === 'B') },
    language: { [config.groups.focal]: count((p) => p.language === config.groups.focal), [config.groups.reference]: count((p) => p.language === config.groups.reference), notAnswered: count((p) => p.language !== config.groups.focal && p.language !== config.groups.reference) },
    equatingSample: count((p) => p.windows.has(first) && p.windows.has(second)),
    retestSample: count((p) => p.windows.has(first) && p.windows.has(retest)),
  };
}

/** Active time per step at the first sitting, against the step's estMinutes (D-58, D-59). */
export function durations(data, registry, config) {
  const ext = extendedAttempts(data, config);
  return activeTimes(data, config).map(({ skillId, step, minutes }) => {
    const e = ext.get(`${skillId}|${step}`) || null;
    const skill = registry.get(skillId);
    const s = skill ? stepsFor(skill, 'assessment').find((x) => x.id === step) : null;
    return {
      skillId, step, n: minutes.length,
      median: minutes.length ? median(minutes) : null,
      q1: minutes.length ? quantile(minutes, 0.25) : null,
      q3: minutes.length ? quantile(minutes, 0.75) : null,
      p90: minutes.length ? quantile(minutes, 0.9) : null,
      estMinutes: s ? s.estMinutes : null,
      timed: e ? e.timed : null,
      extended: e ? e.extended : null,
    };
  });
}

/** Every analysis. */
/** `external` is the result of loadExternal (lib/external.js) or null when there is no external.csv. */
export async function analysePilot(data, registry, config, external = null) {
  const scales = await buildScales(data, registry, config);
  const scaleResults = scales.map((s) => analyseScale(s, config));
  return {
    sample: describeSample(data, config),
    excluded: data.excluded,
    synthetic: data.synthetic,
    scales: scaleResults,
    measures: analyseMeasures(data, scaleResults, config),
    durations: durations(data, registry, config),
    validity: analyseValidity(data, external, config),
    practice: practiceByTask(data, config),
    // S19 (D-73): CT-T3 Brier decomposition and revision by evidence kind, group statistics only.
    calibration: await ctT3Analysis(data, registry, config),
    // S20 (P-3): person, stimulus and person-by-stimulus variance for the multi-stimulus tasks.
    gstudy: await gStudyAnalysis(data, registry, config),
  };
}
