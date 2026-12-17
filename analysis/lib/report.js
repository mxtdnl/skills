// Output of the pilot analysis (S15): a Markdown summary for the analyst, CSV tables for R, SPSS
// or Excel, and the candidate RCI parameters. Nothing here is applied to the tool: the owner records
// confirmed values in docs/VALIDATION-PLAN.md and only then in src/report/rci.js (D-44, R-19).
import { toCsv } from '../../src/report/csv.js';
import { SCORING_VERSION, APP_VERSION } from '../../src/core/version.js';
import { isSet } from '../config.js';
import { RULES } from './rules.js';

const ok = (x) => typeof x === 'number' && Number.isFinite(x);
const f3 = (x) => (ok(x) ? x.toFixed(3) : '');
const f1 = (x) => (ok(x) ? x.toFixed(1) : '');
const cell = (x) => (x === null || x === undefined ? '' : x);

export const SYNTHETIC_BANNER = 'SYNTHETIC DATA. These figures come from invented responses generated to test the analysis scripts (analysis/fixtures/synthetic/). They are not evidence about any item, measure or student and must not be quoted as results.';
export const STATUS_NOTE = 'Descriptive output for the pilot analyst. No minimum sample size or cut-off has been confirmed until docs/VALIDATION-PLAN.md records it; rules whose cut-off is a placeholder are listed as not applied. Nothing in this output describes an individual student.';

function mdTable(head, rows) {
  if (!rows.length) return '_None._\n';
  const esc = (v) => String(v).replace(/\|/g, '\\|');
  return [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(esc).join(' | ')} |`)].join('\n') + '\n';
}

// ------------------------------------------------------------------ CSV tables

export function scalesCsv(results) {
  const cols = ['skillId', 'step', 'formId', 'facet', 'binary', 'respondents', 'n', 'alpha', 'alphaLo', 'alphaHi', 'bootstrapUsed', 'omega', 'omegaHeywood', 'flaggedRecords', 'alphaUnflagged', 'nUnflagged', 'difFocalN', 'difReferenceN', 'difReported'];
  return toCsv(cols, results.scales.map((s) => {
    const [focalN, refN] = Object.values(s.dif.n);
    return {
      skillId: s.skillId, step: s.step, formId: s.formId, facet: s.facet, binary: s.binary, respondents: s.respondents, n: s.n,
      alpha: s.alpha, alphaLo: s.alphaCi && s.alphaCi.lo, alphaHi: s.alphaCi && s.alphaCi.hi, bootstrapUsed: s.alphaCi && s.alphaCi.used,
      omega: s.omega && s.omega.value, omegaHeywood: s.omega && s.omega.heywood,
      flaggedRecords: s.flaggedRecords, alphaUnflagged: s.alphaUnflagged, nUnflagged: s.nUnflagged,
      difFocalN: focalN, difReferenceN: refN, difReported: s.dif.reported,
    };
  }));
}

export function itemsCsv(results) {
  const cols = ['skillId', 'step', 'formId', 'facet', 'itemId', 'itemStatus', 'keying', 'answered', 'mean', 'difficulty', 'itemRest', 'alphaIfDeleted', 'modalShare', 'loading',
    'difMethod', 'difStrata', 'alphaMH', 'deltaMH', 'chi2MH', 'pMH', 'smd', 'smdSd', 'focalMatched', ...RULES.map((r) => r.id)];
  const rows = [];
  for (const s of results.scales) {
    for (const it of s.items) {
      const d = it.dif || {};
      const row = {
        skillId: s.skillId, step: s.step, formId: s.formId, facet: s.facet, itemId: it.id, itemStatus: it.status, keying: it.keying,
        answered: it.answered, mean: it.mean, difficulty: it.difficulty, itemRest: it.itemRest, alphaIfDeleted: it.alphaIfDeleted, modalShare: it.modalShare, loading: it.loading,
        difMethod: d.method, difStrata: d.strata, alphaMH: d.alphaMH, deltaMH: d.deltaMH, chi2MH: d.chi2MH, pMH: d.p, smd: d.smd, smdSd: d.smdSd, focalMatched: d.focalMatched,
      };
      for (const r of RULES) {
        const dec = s.decisions.find((x) => x.itemId === it.id && x.rule === r.id);
        row[r.id] = dec ? dec.status : '';
      }
      rows.push(row);
    }
  }
  return toCsv(cols, rows);
}

export function measuresCsv(results) {
  const cols = ['skillId', 'measure', 'scale', 'rciId', 'refN', 'refMean', 'refSd', 'refSdA', 'refSdB',
    'equatingN', 'orderAB', 'orderBA', 'meanA', 'meanB', 'formDifference', 'formDifferenceLo', 'formDifferenceHi', 'linearSlope', 'linearIntercept', 'orderEffectA', 'orderEffectB', 'differentialOrder', 'differentialOrderLo', 'differentialOrderHi',
    'retestPairs', 'retestExcludedForm', 'retestExcludedInterval', 'retestDaysMin', 'retestDaysMax', 'retestR', 'retestRLo', 'retestRHi', 'iccAgreement', 'iccConsistency', 'retestMeanChange', 'retestChangeLo', 'retestChangeHi',
    'alphaMean', 'semRetest', 'sdiffRetest', 'criterionChangeRetest', 'semAlpha', 'criterionChangeAlpha', 'rciCheckN', 'rciAbove', 'rciBelow'];
  return toCsv(cols, results.measures.map((m) => {
    const e = m.equating.result;
    const t = m.retest.result;
    return {
      skillId: m.skillId, measure: m.measure, scale: m.scale, rciId: m.rciId,
      refN: m.reference.n, refMean: m.reference.mean, refSd: m.reference.sd, refSdA: m.reference.byForm.A.sd, refSdB: m.reference.byForm.B.sd,
      equatingN: m.equating.pairs, orderAB: m.equating.byOrder.AB, orderBA: m.equating.byOrder.BA,
      meanA: e && e.meanA, meanB: e && e.meanB, formDifference: e && e.formDifference,
      formDifferenceLo: e && e.ci.formDifference && e.ci.formDifference.lo, formDifferenceHi: e && e.ci.formDifference && e.ci.formDifference.hi,
      linearSlope: e && e.linear && e.linear.slope, linearIntercept: e && e.linear && e.linear.intercept,
      orderEffectA: e && e.orderEffectA, orderEffectB: e && e.orderEffectB, differentialOrder: e && e.differentialOrder,
      differentialOrderLo: e && e.ci.differentialOrder && e.ci.differentialOrder.lo, differentialOrderHi: e && e.ci.differentialOrder && e.ci.differentialOrder.hi,
      retestPairs: m.retest.pairs, retestExcludedForm: m.retest.excluded.differentForm, retestExcludedInterval: m.retest.excluded.interval,
      retestDaysMin: m.retest.days && m.retest.days.min, retestDaysMax: m.retest.days && m.retest.days.max,
      retestR: t && t.correlation.r, retestRLo: t && t.correlation.lo, retestRHi: t && t.correlation.hi,
      iccAgreement: t && t.icc && t.icc.agreement, iccConsistency: t && t.icc && t.icc.consistency,
      retestMeanChange: t && t.change.meanChange, retestChangeLo: t && t.change.lo, retestChangeHi: t && t.change.hi,
      alphaMean: m.reliability.alphaMean,
      semRetest: m.sem.retest && m.sem.retest.sem, sdiffRetest: m.sem.retest && m.sem.retest.sdiff, criterionChangeRetest: m.sem.retest && m.sem.retest.criterionChange,
      semAlpha: m.sem.alpha && m.sem.alpha.sem, criterionChangeAlpha: m.sem.alpha && m.sem.alpha.criterionChange,
      rciCheckN: m.rciCheck && m.rciCheck.n, rciAbove: m.rciCheck && m.rciCheck.above, rciBelow: m.rciCheck && m.rciCheck.below,
    };
  }));
}

export function durationsCsv(results) {
  return toCsv(['skillId', 'step', 'n', 'medianMinutes', 'q1Minutes', 'q3Minutes', 'p90Minutes', 'estMinutes', 'timedAttempts', 'extendedAttempts'],
    results.durations.map((d) => ({ skillId: d.skillId, step: d.step, n: d.n, medianMinutes: d.median, q1Minutes: d.q1, q3Minutes: d.q3, p90Minutes: d.p90, estMinutes: d.estMinutes, timedAttempts: d.timed, extendedAttempts: d.extended })));
}

/**
 * Candidate RCI parameters in the shape of RCI_CONFIG.parameters (src/report/rci.js): the
 * test-retest correlation and the first-sitting SD of every measure that has both. A candidate
 * only: not applied, and not to be copied into the tool before the owner records the thresholds in
 * docs/VALIDATION-PLAN.md (D-44).
 */
export function rciCandidates(results) {
  const parameters = {};
  for (const m of results.measures) {
    if (!m.sem.retest) continue;
    parameters[m.rciId] = { reliability: m.reliability.retest, sd: m.reference.sd, retestPairs: m.retest.pairs, referenceN: m.reference.n };
  }
  return {
    status: 'CANDIDATE: not applied. Record confirmed values in docs/VALIDATION-PLAN.md before any change to src/report/rci.js (D-44, R-19).',
    synthetic: results.synthetic,
    scoringVersion: SCORING_VERSION,
    reliabilitySource: 'test-retest Pearson r (D-44 decides the source)',
    sdSource: 'SD at the first pilot sitting, both forms together (D-44 decides the reference sample)',
    parameters,
  };
}

// ------------------------------------------------------------------ Markdown summary

export function markdown(results, config, { generatedAt } = {}) {
  const L = [];
  L.push('# Pilot analysis', '');
  if (results.synthetic) L.push(`> **${SYNTHETIC_BANNER}**`, '');
  L.push(STATUS_NOTE, '');
  L.push(`Generated ${generatedAt || ''} by analysis/run.js with appVersion ${APP_VERSION} and scoringVersion ${SCORING_VERSION}. Methods: docs/VALIDATION-PLAN.md, Analyses.`, '');

  L.push('## Settings', '');
  const setting = (k, v) => [k, isSet(v) ? String(v) : 'not set (placeholder)'];
  L.push(mdTable(['Setting', 'Value'], [
    ...Object.entries(config.minN).map(([k, v]) => setting(`minN.${k}`, v)),
    ...Object.entries(config.rules).map(([k, v]) => setting(`rules.${k}`, v)),
    ['windows (first, second, retest)', `${config.windows.first}, ${config.windows.second}, ${config.windows.retest}`],
    ['retest interval (days)', `${config.retestDays.min} to ${config.retestDays.max}`],
    ['interval level, bootstrap', `${config.level}, ${config.bootstrapReps} resamples, seed ${config.seed}`],
    ['RCI criterion', String(config.rciCriterion)],
  ]));

  const s = results.sample;
  L.push('## Sample', '');
  L.push(mdTable(['Count', 'Value'], [
    ['Participants (consenting, programme sittings)', s.participants],
    ...Object.entries(s.byWindow).map(([w, n]) => [`With a sitting in window ${w}`, n]),
    ['First form A / B', `${s.firstForm.A} / ${s.firstForm.B}`],
    ['Equating sample (first and second window)', s.equatingSample],
    ['Retest sample (first and retest window)', s.retestSample],
    ...Object.entries(s.language).map(([g, n]) => [g === 'notAnswered' ? 'English first language: not answered or prefer not to say' : `English first language: ${g}`, n]),
  ]));
  L.push('Sittings left out: ' + Object.entries(results.excluded).map(([k, v]) => `${k} ${v}`).join(', ') + '.', '');

  L.push('## Scales: internal consistency', '');
  L.push('Alpha with a percentile bootstrap interval; omega total from a one-factor principal-axis model (confirm with a CFA before reporting; blank when the model did not converge or had a Heywood case). "Alpha unflagged" leaves out self-reports with any response-quality flag.', '');
  L.push(mdTable(['Scale', 'Form', 'n', 'Alpha', '95% interval', 'Omega', 'Alpha unflagged (n)'],
    results.scales.map((x) => [x.label, x.formId, `${x.n} of ${x.respondents}`, f3(x.alpha), x.alphaCi ? `${f3(x.alphaCi.lo)} to ${f3(x.alphaCi.hi)}` : '', x.omega ? f3(x.omega.value) : '',
      x.binary ? '' : `${f3(x.alphaUnflagged)} (${cell(x.nUnflagged)})`])));

  L.push('## Item decision rules', '');
  const decisions = results.scales.flatMap((x) => x.decisions.map((d) => ({ ...d, scale: x })));
  const notApplied = new Map();
  for (const d of decisions.filter((x) => x.status === 'not applied')) notApplied.set(d.reason, (notApplied.get(d.reason) || 0) + 1);
  const review = decisions.filter((d) => d.status === 'review');
  L.push(`${decisions.filter((d) => d.status === 'pass').length} checks passed, ${review.length} marked for review, ${decisions.length - review.length - decisions.filter((d) => d.status === 'pass').length} not applied.`, '');
  if (notApplied.size) L.push(mdTable(['Not applied because', 'Checks'], [...notApplied.entries()]));
  L.push(mdTable(['Item', 'Scale', 'Form', 'Rule'], review.map((d) => [d.itemId, d.scale.label, d.scale.formId, `${d.rule} ${RULES.find((r) => r.id === d.rule).name}`])));
  L.push('A rule marks an item for review by a Hult reviewer; it never drops an item. Item statistics are in items.csv.', '');

  L.push('## DIF by language background (matched on the scale total)', '');
  const difScales = results.scales.filter((x) => x.dif.reported);
  if (!difScales.length) {
    const reasons = [...new Set(results.scales.map((x) => x.dif.reason))].join('; ');
    L.push(`Not computed for any scale: ${reasons}.`, '');
  } else {
    L.push(`Focal group: English first language "${config.groups.focal}"; reference: "${config.groups.reference}". The three items per scale with the largest absolute MH delta (0/1 items) or SMD in item SDs (rating items); every item is in items.csv.`, '');
    const size = (it) => Math.abs(it.dif.method === 'MH' ? it.dif.deltaMH || 0 : it.dif.smdSd || 0);
    L.push(mdTable(['Scale', 'Form', 'n (focal / reference)', 'Item', 'Statistic'], difScales.flatMap((x) => {
      const [nf, nr] = Object.values(x.dif.n);
      return [...x.items].filter((it) => it.dif).sort((a, b) => size(b) - size(a)).slice(0, 3)
        .map((it) => [x.label, x.formId, `${nf} / ${nr}`, it.id, it.dif.method === 'MH' ? `MH delta ${f3(it.dif.deltaMH)}, p ${f3(it.dif.p)}` : `SMD ${f3(it.dif.smd)} (${f3(it.dif.smdSd)} SD)`]);
    })));
  }

  L.push('## Form equating (counterbalanced)', '');
  L.push('Form difference = mean B - mean A, both orders weighted equally, with a bootstrap interval. Differential order effect far from zero means the counterbalanced estimate is biased.', '');
  L.push(mdTable(['Measure', 'n (AB / BA)', 'Mean A', 'Mean B', 'Form difference (95%)', 'Linear slope', 'Differential order (95%)'],
    results.measures.filter((m) => m.equating.result).map((m) => {
      const e = m.equating.result;
      const ci = (c) => (c ? ` (${f3(c.lo)} to ${f3(c.hi)})` : '');
      return [`${m.skillId} ${m.measure}`, `${m.equating.byOrder.AB} / ${m.equating.byOrder.BA}`, f3(e.meanA), f3(e.meanB), f3(e.formDifference) + ci(e.ci.formDifference), e.linear ? f3(e.linear.slope) : '', f3(e.differentialOrder) + ci(e.ci.differentialOrder)];
    })));

  L.push('## Test-retest, SEM and RCI', '');
  L.push(`Same form, ${config.retestDays.min} to ${config.retestDays.max} days apart. SEM = SD x sqrt(1 - r), SD from the first sitting. "Change at criterion" is the score change for |RCI| > ${config.rciCriterion}. "Beyond criterion" counts retest pairs (no intervention between sittings) beyond it in either direction.`, '');
  L.push(mdTable(['Measure', 'Pairs', 'r (95%)', 'ICC(A,1)', 'Mean change', 'Ref SD', 'SEM', 'Change at criterion', 'Beyond criterion'],
    results.measures.filter((m) => m.retest.result).map((m) => {
      const t = m.retest.result;
      return [`${m.skillId} ${m.measure}`, m.retest.pairs, `${f3(t.correlation.r)}${t.correlation.lo !== null ? ` (${f3(t.correlation.lo)} to ${f3(t.correlation.hi)})` : ''}`,
        f3(t.icc && t.icc.agreement), f3(t.change.meanChange), f3(m.reference.sd), f3(m.sem.retest && m.sem.retest.sem), f3(m.sem.retest && m.sem.retest.criterionChange),
        m.rciCheck ? `${m.rciCheck.above + m.rciCheck.below} of ${m.rciCheck.n}` : ''];
    })));

  L.push('## Active time per step (first sitting)', '');
  L.push('Minutes with the step on screen and the page visible, idle time included (D-59). Compare with estMinutes before the invitation states a duration (D-58). Extended: timed attempts where the student added time; they are scored like the others (D-21), so check whether the results change without them.', '');
  L.push(mdTable(['Skill', 'Step', 'n', 'Median', 'Q1 to Q3', '90th percentile', 'estMinutes', 'Extended'],
    results.durations.map((d) => [d.skillId, d.step, d.n, f1(d.median), `${f1(d.q1)} to ${f1(d.q3)}`, f1(d.p90), cell(d.estMinutes), d.timed ? `${d.extended} of ${d.timed}` : ''])));
  return L.join('\n');
}
