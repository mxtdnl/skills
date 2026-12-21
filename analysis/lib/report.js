// Output of the pilot analysis (S15): a Markdown summary for the analyst, CSV tables for R, SPSS
// or Excel, and the candidate RCI parameters. Nothing here is applied to the tool: the owner records
// confirmed values in docs/VALIDATION-PLAN.md and only then in src/report/rci.js (D-44, R-19).
import { toCsv } from '../../src/report/csv.js';
import { SCORING_VERSION, APP_VERSION } from '../../src/core/version.js';
import { isSet } from '../config.js';
import { RULES } from './rules.js';
import { SCORE_UNITS, EXTERNAL_MEASURES, RELATION_TEXT } from './measures.js';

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
  const cols = ['skillId', 'step', 'formId', 'responseScale', 'facet', 'binary', 'respondents', 'n', 'alpha', 'alphaLo', 'alphaHi', 'bootstrapUsed', 'omega', 'omegaHeywood',
    // S18 (P-9): the method-factor model for negatively keyed items (lib/method.js).
    'mfUsable', 'mfOmegaTotal', 'mfOmegaHierarchical', 'mfMethodShare', 'mfSrmrOne', 'mfSrmrMethod', 'mfNegative', 'mfPositive',
    'scoreMean', 'scoreSd', 'flaggedRecords', 'alphaUnflagged', 'nUnflagged', 'difFocalN', 'difReferenceN', 'difReported',
    // S19 (D-74): proportion correct on matching-consistent and matching-inconsistent items (CT-T1 only).
    'matchConsistentItems', 'matchConsistentP', 'matchInconsistentItems', 'matchInconsistentP', 'matchDifference'];
  return toCsv(cols, results.scales.map((s) => {
    const [focalN, refN] = Object.values(s.dif.n);
    return {
      skillId: s.skillId, step: s.step, formId: s.formId, responseScale: s.responseScale, facet: s.facet, binary: s.binary, respondents: s.respondents, n: s.n,
      alpha: s.alpha, alphaLo: s.alphaCi && s.alphaCi.lo, alphaHi: s.alphaCi && s.alphaCi.hi, bootstrapUsed: s.alphaCi && s.alphaCi.used,
      omega: s.omega && s.omega.value, omegaHeywood: s.omega && s.omega.heywood,
      ...methodCells(s.methodFactor),
      scoreMean: s.scoreMean, scoreSd: s.scoreSd,
      flaggedRecords: s.flaggedRecords, alphaUnflagged: s.alphaUnflagged, nUnflagged: s.nUnflagged,
      difFocalN: focalN, difReferenceN: refN, difReported: s.dif.reported,
      matchConsistentItems: s.matching && s.matching.consistent.items, matchConsistentP: s.matching && s.matching.consistent.proportion,
      matchInconsistentItems: s.matching && s.matching.inconsistent.items, matchInconsistentP: s.matching && s.matching.inconsistent.proportion,
      matchDifference: s.matching && s.matching.difference,
    };
  }));
}

/** The method-factor cells of a scale: blank when the model was not fitted; values blank when not usable. */
function methodCells(mf) {
  if (!mf) return { mfUsable: null, mfOmegaTotal: null, mfOmegaHierarchical: null, mfMethodShare: null, mfSrmrOne: null, mfSrmrMethod: null, mfNegative: null, mfPositive: null };
  const v = (x) => (mf.usable ? x : null);
  return {
    mfUsable: mf.usable, mfOmegaTotal: v(mf.omegaTotal), mfOmegaHierarchical: v(mf.omegaHierarchical), mfMethodShare: v(mf.methodShare),
    mfSrmrOne: v(mf.srmrOne), mfSrmrMethod: v(mf.srmrMethod), mfNegative: mf.nNegative, mfPositive: mf.nPositive,
  };
}

export function itemsCsv(results) {
  const cols = ['skillId', 'step', 'formId', 'responseScale', 'facet', 'itemId', 'itemStatus', 'keying', 'answered', 'mean', 'difficulty', 'itemRest', 'alphaIfDeleted', 'modalShare', 'loading',
    'generalLoading', 'methodLoading',
    'difMethod', 'difStrata', 'alphaMH', 'deltaMH', 'chi2MH', 'pMH', 'smd', 'smdSd', 'focalMatched', ...RULES.map((r) => r.id),
    // S19 (D-74): CT-T1 items whose key is the cards named in the rule; blank for other items.
    'matching'];
  const rows = [];
  for (const s of results.scales) {
    for (const it of s.items) {
      const d = it.dif || {};
      const row = {
        skillId: s.skillId, step: s.step, formId: s.formId, responseScale: s.responseScale, facet: s.facet, itemId: it.id, itemStatus: it.status, keying: it.keying,
        answered: it.answered, mean: it.mean, difficulty: it.difficulty, itemRest: it.itemRest, alphaIfDeleted: it.alphaIfDeleted, modalShare: it.modalShare, loading: it.loading,
        generalLoading: s.methodFactor && s.methodFactor.usable ? it.generalLoading : null, methodLoading: s.methodFactor && s.methodFactor.usable ? it.methodLoading : null,
        difMethod: d.method, difStrata: d.strata, alphaMH: d.alphaMH, deltaMH: d.deltaMH, chi2MH: d.chi2MH, pMH: d.p, smd: d.smd, smdSd: d.smdSd, focalMatched: d.focalMatched,
        matching: typeof it.matching === 'boolean' ? it.matching : null,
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
    'alphaMean', 'semRetest', 'sdiffRetest', 'criterionChangeRetest', 'semAlpha', 'criterionChangeAlpha', 'rciCheckN', 'rciAbove', 'rciBelow',
    // S16 (D-69): change from the first to the second window with practice as a covariate.
    'practiceN', 'practiceAny', 'practiceMean', 'rawMeanChange', 'adjustedChange', 'adjustedChangeLo', 'adjustedChangeHi', 'practiceSlope', 'practiceSlopeLo', 'practiceSlopeHi', 'practiceNote'];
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
      ...practiceCells(m.practice),
    };
  }));
}

function practiceCells(p) {
  const model = p && p.model;
  return {
    practiceN: p ? p.n : null, practiceAny: p ? p.anyPractice : null, practiceMean: p ? p.meanPractice : null, rawMeanChange: p ? p.rawMeanChange : null,
    adjustedChange: model && model.intercept.estimate, adjustedChangeLo: model && model.intercept.ci.lo, adjustedChangeHi: model && model.intercept.ci.hi,
    practiceSlope: model && model.practice && model.practice.estimate, practiceSlopeLo: model && model.practice && model.practice.ci.lo, practiceSlopeHi: model && model.practice && model.practice.ci.hi,
    practiceNote: p ? p.reason : null,
  };
}

/** practice.csv (S16): practice exposure by task at the first and second windows and between them. */
export function practiceCsv(results) {
  const cols = ['skillId', 'taskId', 'firstN', 'firstNotRecorded', 'firstMeanAttempts', 'firstMedianAttempts', 'firstAnyShare', 'firstMedianMinutes',
    'secondN', 'secondNotRecorded', 'secondMeanAttempts', 'secondMedianAttempts', 'secondAnyShare', 'secondMedianMinutes', 'betweenN', 'betweenMeanAttempts', 'betweenAnyShare', 'betweenLost'];
  return toCsv(cols, results.practice.map((t) => ({
    skillId: t.skillId, taskId: t.taskId,
    firstN: t.first.n, firstNotRecorded: t.first.notRecorded, firstMeanAttempts: t.first.meanAttempts, firstMedianAttempts: t.first.medianAttempts, firstAnyShare: t.first.anyShare, firstMedianMinutes: t.first.medianMinutes,
    secondN: t.second.n, secondNotRecorded: t.second.notRecorded, secondMeanAttempts: t.second.meanAttempts, secondMedianAttempts: t.second.medianAttempts, secondAnyShare: t.second.anyShare, secondMedianMinutes: t.second.medianMinutes,
    betweenN: t.between.n, betweenMeanAttempts: t.between.meanAttempts, betweenAnyShare: t.between.anyShare, betweenLost: t.between.lost,
  })));
}

/** gstudy.csv (S20, P-3): the p x s variance split per multi-stimulus task, form and indicator. */
export const GSTUDY_COLUMNS = ['taskId', 'formId', 'indicator', 'stimuli', 'respondents', 'complete', 'grandMean',
  'msPerson', 'msStimulus', 'msResidual', 'varPerson', 'varStimulus', 'varResidual', 'sharePerson', 'shareStimulus', 'shareResidual', 'truncated',
  'g1', 'phi1', 'g2', 'phi2', 'g3', 'phi3', 'g4', 'phi4', 'orderN', 'orderMeanDiff', 'orderLo', 'orderHi'];
export function gstudyCsv(results) {
  return toCsv(GSTUDY_COLUMNS, (results.gstudy || []).map((x) => {
    const c = x.components;
    const d = (n, k) => (c ? c.dStudy.find((y) => y.stimuli === n)[k] : null);
    return {
      taskId: x.taskId, formId: x.formId, indicator: x.indicator, stimuli: x.stimuli.join(' '), respondents: x.respondents, complete: x.complete,
      grandMean: c && c.grandMean, msPerson: c && c.ms.person, msStimulus: c && c.ms.stimulus, msResidual: c && c.ms.residual,
      varPerson: c && c.variance.person, varStimulus: c && c.variance.stimulus, varResidual: c && c.variance.residual,
      sharePerson: c && c.share.person, shareStimulus: c && c.share.stimulus, shareResidual: c && c.share.residual,
      truncated: c ? c.truncated.join(' ') : null,
      g1: d(1, 'g'), phi1: d(1, 'phi'), g2: d(2, 'g'), phi2: d(2, 'phi'), g3: d(3, 'g'), phi3: d(3, 'phi'), g4: d(4, 'g'), phi4: d(4, 'phi'),
      orderN: x.order.n, orderMeanDiff: x.order.meanChange, orderLo: x.order.lo, orderHi: x.order.hi,
    };
  }));
}

/** calibration.csv (S19, D-73): CT-T3 per form, the Brier decomposition and the revision by evidence kind. */
export const CALIBRATION_COLUMNS = ['formId', 'respondents', 'responses', 'accuracy', 'brier', 'calibration', 'resolution', 'uncertainty',
  'diagnosticN', 'diagnosticMeanChange', 'nonDiagnosticN', 'nonDiagnosticMeanChange', 'misleadingN', 'misleadingMeanChange'];
export function calibrationCsv(results) {
  return toCsv(CALIBRATION_COLUMNS, (results.calibration || []).map((c) => ({
    formId: c.formId, respondents: c.respondents, responses: c.murphy && c.murphy.n, accuracy: c.murphy && c.murphy.accuracy, brier: c.murphy && c.murphy.brier,
    calibration: c.murphy && c.murphy.calibration, resolution: c.murphy && c.murphy.resolution, uncertainty: c.murphy && c.murphy.uncertainty,
    diagnosticN: c.revision.diagnostic.n, diagnosticMeanChange: c.revision.diagnostic.meanChange,
    nonDiagnosticN: c.revision.nonDiagnostic.n, nonDiagnosticMeanChange: c.revision.nonDiagnostic.meanChange,
    misleadingN: c.revision.misleading.n, misleadingMeanChange: c.revision.misleading.meanChange,
  })));
}

export function durationsCsv(results) {
  return toCsv(['skillId', 'step', 'n', 'medianMinutes', 'q1Minutes', 'q3Minutes', 'p90Minutes', 'estMinutes', 'timedAttempts', 'extendedAttempts'],
    results.durations.map((d) => ({ skillId: d.skillId, step: d.step, n: d.n, medianMinutes: d.median, q1Minutes: d.q1, q3Minutes: d.q3, p90Minutes: d.p90, estMinutes: d.estMinutes, timedAttempts: d.timed, extendedAttempts: d.extended })));
}

export const VALIDITY_COLUMNS = ['unitA', 'unitB', 'kind', 'skillA', 'methodA', 'skillB', 'methodB', 'block', 'predicted', 'n', 'r', 'rLo', 'rHi', 'controlledFor', 'nPartial', 'partialR', 'partialLo', 'partialHi', 'status', 'reason'];

/** One row per pair of units (the multitrait-multimethod matrix in long form, with the external measures). */
export function validityCsv(results) {
  const v = results.validity;
  return toCsv(VALIDITY_COLUMNS, (v ? v.pairs : []).map((p) => ({
    unitA: p.a, unitB: p.b, kind: p.kind, skillA: p.skillA, methodA: p.methodA, skillB: p.skillB, methodB: p.methodB, block: p.block, predicted: p.predicted,
    n: p.n, r: p.r, rLo: p.lo, rHi: p.hi, controlledFor: p.controlledFor.join(' '),
    nPartial: p.partial && p.partial.n, partialR: p.partial && p.partial.r, partialLo: p.partial && p.partial.lo, partialHi: p.partial && p.partial.hi,
    status: p.status, reason: p.reason,
  })));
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

  L.push('## Self-report scales: wording (method) factor', '');
  L.push('Beside the one-factor omega, a model with a general factor and a method factor that only the negatively keyed items load on (lib/method.js; audit/PSYCHOMETRIC-REVIEW.md P-9), fitted by unweighted least squares on each self-report scale with at least three items of each keying. Omega hierarchical is the share of total-score variance due to the general factor, the method share the part due to the wording factor; SRMR is the root mean square residual correlation of each model. A method share well above zero, with a much smaller SRMR than the one-factor model, is a sign of a wording factor. A screen, not a test: confirm with a confirmatory bifactor model before reporting. Blank when the model did not converge or had a Heywood case; not fitted for facets with fewer than three items of a keying.', '');
  const mfRows = results.scales.filter((x) => !x.binary);
  L.push(mdTable(['Scale', 'Form', 'n', 'Omega (one factor)', 'Omega total (method model)', 'Omega hierarchical', 'Method share', 'SRMR one factor', 'SRMR method model'],
    mfRows.map((x) => {
      const m = x.methodFactor;
      if (!m) return [x.label, x.formId, `${x.n} of ${x.respondents}`, x.omega ? f3(x.omega.value) : '', 'not fitted', '', '', '', ''];
      const v = (y) => (m.usable ? f3(y) : '');
      return [x.label, x.formId, `${m.n} of ${x.respondents}`, x.omega ? f3(x.omega.value) : '', m.usable ? f3(m.omegaTotal) : 'not usable', v(m.omegaHierarchical), v(m.methodShare), v(m.srmrOne), v(m.srmrMethod)];
    })));

  L.push('## Self-report response scales (D-72)', '');
  L.push('Each participant answered the self-reports on one arm, the agreement scale or the frequency scale for behaviour items (assigned from their code; docs/SCORING.md, Self-report). Whole-skill scales by arm, first or second pilot window, form as shown. Descriptive only: the comparison of arms is set out in docs/VALIDATION-PLAN.md; scores from the two arms are not pooled in any reliability analysis, but the measure-level analyses below (equating, retest, validity) pool them, so read them with this table.', '');
  const armRows = results.scales.filter((x) => x.responseScale && x.facet === null);
  L.push(mdTable(['Skill', 'Form', 'Arm', 'n', 'Mean (SD) of item means', 'Alpha', 'Omega (one factor)', 'Omega hierarchical'],
    armRows.map((x) => [x.skillId, x.formId, x.responseScale, `${x.n} of ${x.respondents}`, x.scoreMean === null ? '' : `${f3(x.scoreMean)} (${f3(x.scoreSd)})`, f3(x.alpha),
      x.omega ? f3(x.omega.value) : '', x.methodFactor && x.methodFactor.usable ? f3(x.methodFactor.omegaHierarchical) : ''])));

  L.push('## Item decision rules', '');
  const decisions = results.scales.flatMap((x) => x.decisions.map((d) => ({ ...d, scale: x })));
  const notApplied = new Map();
  for (const d of decisions.filter((x) => x.status === 'not applied')) notApplied.set(d.reason, (notApplied.get(d.reason) || 0) + 1);
  const review = decisions.filter((d) => d.status === 'review');
  L.push(`${decisions.filter((d) => d.status === 'pass').length} checks passed, ${review.length} marked for review, ${decisions.length - review.length - decisions.filter((d) => d.status === 'pass').length} not applied.`, '');
  if (notApplied.size) L.push(mdTable(['Not applied because', 'Checks'], [...notApplied.entries()]));
  L.push(mdTable(['Item', 'Scale', 'Form', 'Rule'], review.map((d) => [d.itemId, d.scale.label, d.scale.formId, `${d.rule} ${RULES.find((r) => r.id === d.rule).name}`])));
  L.push('A rule marks an item for review by a Hult reviewer; it never drops an item. Item statistics are in items.csv.', '');

  L.push('## CT-T1: matching-consistent and matching-inconsistent items (D-74)', '');
  L.push('A matching-consistent item is one whose key is the cards named in the rule (the "if P then not Q" pattern), which choosing the named cards gets right without reasoning (Evans & Lynch, 1973). Proportion correct over all answered responses in each set. A large difference means much of the CT-T1 score can come from the heuristic; the owner decides from these figures whether to keep, drop or supplement those items (D-74).', '');
  L.push(mdTable(['Scale', 'Form', 'Respondents', 'Consistent: items, proportion correct', 'Inconsistent: items, proportion correct', 'Difference'],
    results.scales.filter((x) => x.matching).map((x) => [x.label, x.formId, x.respondents, `${x.matching.consistent.items}, ${f3(x.matching.consistent.proportion)}`,
      `${x.matching.inconsistent.items}, ${f3(x.matching.inconsistent.proportion)}`, f3(x.matching.difference)])));

  L.push('## CT-T3: Brier decomposition and revision by kind of evidence (D-73)', '');
  L.push('Initial answers pooled over the group, per form (one record per participant: their earliest sitting on that form in the first or second window). Brier = calibration - resolution + uncertainty (Murphy, 1973), binned by the six confidence levels: calibration 0 is perfect, higher resolution means confidence separates right answers from wrong ones, and uncertainty depends only on the proportion correct. Group statistics only; with ten items per form they describe the cohort, not a student. Revision: mean change in the probability given to the correct answer after each kind of evidence; diagnostic evidence should raise it, non-diagnostic evidence should leave it, and misleading evidence should not lower it.', '');
  const cal = results.calibration || [];
  L.push(mdTable(['Form', 'Respondents', 'Responses', 'Accuracy', 'Brier', 'Calibration', 'Resolution', 'Uncertainty'],
    cal.filter((c) => c.murphy).map((c) => [c.formId, c.respondents, c.murphy.n, f3(c.murphy.accuracy), f3(c.murphy.brier), f3(c.murphy.calibration), f3(c.murphy.resolution), f3(c.murphy.uncertainty)])));
  L.push(mdTable(['Form', 'Diagnostic: n, mean change', 'Non-diagnostic: n, mean change', 'Misleading: n, mean change'],
    cal.map((c) => [c.formId, ...['diagnostic', 'nonDiagnostic', 'misleading'].map((k) => `${c.revision[k].n}, ${f3(c.revision[k].meanChange)}`)])));

  L.push('## Multi-stimulus tasks: person, stimulus and person-by-stimulus variance (S20)', '');
  L.push(`CR-T1, CR-T2, CU-T2 and CO-T2 have two stimuli per form (audit/PSYCHOMETRIC-REVIEW.md P-3). Per form and indicator, a crossed persons x stimuli analysis of variance on the complete cases (one record per participant: their earliest sitting on that form in the first or second window), with random-effects variance estimates; a negative estimate is set to 0 and listed as truncated. With two stimuli the stimulus variance rests on one degree of freedom. E rho^2 (relative) and Phi (absolute) are given for 2 stimuli, the form as given; gstudy.csv also has 1, 3 and 4. Order: mean of (second shown - first shown). Minimum n: ${isSet(config.minN.gstudy) ? config.minN.gstudy : 'not set (placeholder); every estimate is shown but none is used for a decision'}.`, '');
  const gs = (results.gstudy || []);
  const vshare = (c, k) => (c && c.share[k] !== null ? `${f3(c.variance[k])} (${Math.round(c.share[k] * 100)}%)` : '');
  const two = (c, k) => (c ? f3(c.dStudy.find((y) => y.stimuli === 2)[k]) : '');
  L.push(mdTable(['Task', 'Form', 'Indicator', 'Complete', 'Person', 'Stimulus', 'Person x stimulus, error', 'E rho^2 (2)', 'Phi (2)', 'Order: n, mean difference [interval]'],
    gs.map((x) => [x.taskId.toUpperCase(), x.formId, x.indicator, `${x.complete} of ${x.respondents}`,
      vshare(x.components, 'person'), vshare(x.components, 'stimulus'), vshare(x.components, 'residual'), two(x.components, 'g'), two(x.components, 'phi'),
      x.order.n ? `${x.order.n}, ${f3(x.order.meanChange)} [${f3(x.order.lo)}, ${f3(x.order.hi)}]` : '0'])));
  if (gs.some((x) => x.components && x.components.truncated.length)) L.push('Truncated at 0: ' + gs.filter((x) => x.components && x.components.truncated.length).map((x) => `${x.taskId.toUpperCase()} ${x.formId} ${x.indicator} (${x.components.truncated.join(', ')})`).join('; ') + '.', '');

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

  L.push('## Practice exposure by task', '');
  L.push(`Practice task attempts made in the student's browser before each programme sitting, recorded when the sitting was created (sittings.csv, D-69). "Between" is the attempts made between window ${config.windows.first} and window ${config.windows.second}. "Not recorded": sittings from before schema 7. "Lost": the count fell between the windows (browser data cleared); those participants are left out of the practice covariate.`, '');
  const share = (x) => (ok(x) ? `${Math.round(x * 100)}%` : '');
  L.push(mdTable(['Skill', 'Task', `Window ${config.windows.first}: n (not recorded)`, 'Mean attempts', 'Any practice', 'Median minutes', `Window ${config.windows.second}: n (not recorded)`, 'Mean attempts', 'Between: n', 'Mean attempts', 'Any practice', 'Lost'],
    results.practice.map((t) => [t.skillId, t.taskId, `${t.first.n} (${t.first.notRecorded})`, f1(t.first.meanAttempts), share(t.first.anyShare), f1(t.first.medianMinutes),
      `${t.second.n} (${t.second.notRecorded})`, f1(t.second.meanAttempts), t.between.n, f1(t.between.meanAttempts), share(t.between.anyShare), t.between.lost])));

  L.push(`## Change from window ${config.windows.first} to window ${config.windows.second}, with practice as a covariate`, '');
  L.push(`Ordinary least squares: change = b0 + b1 x order + b2 x practice, with order +0.5 for B then A and -0.5 for A then B, and practice the attempts between the windows on the measure's task (every task of the skill for a self-report measure). b0 is the mean change at zero practice with both form orders weighted equally; it still contains the form difference when the orders are unbalanced, and any testing effect. b2 is an association, not the effect of practice: students choose how much to practise. Intervals: t distribution, ${config.level} level. For a programme start-to-end comparison, run with windows.second set to the end window.`, '');
  const ci = (t) => (t ? `${f3(t.estimate)} (${f3(t.ci.lo)} to ${f3(t.ci.hi)})` : '');
  L.push(mdTable(['Measure', 'n', 'With practice', 'Raw mean change', 'Adjusted change b0 (95%)', 'Per practice attempt b2 (95%)', 'Note'],
    results.measures.filter((m) => m.practice && m.practice.n).map((m) => [`${m.skillId} ${m.measure}`, m.practice.n, m.practice.anyPractice, f3(m.practice.rawMeanChange),
      m.practice.model ? ci(m.practice.model.intercept) : '', m.practice.model ? ci(m.practice.model.practice) : '', m.practice.reason || ''])));

  L.push(...validityMarkdown(results, config));

  L.push('## Active time per step (first sitting)', '');
  L.push('Minutes with the step on screen and the page visible, idle time included (D-59). Compare with estMinutes before the invitation states a duration (D-58). Extended: timed attempts where the student added time; they are scored like the others (D-21), so check whether the results change without them.', '');
  L.push(mdTable(['Skill', 'Step', 'n', 'Median', 'Q1 to Q3', '90th percentile', 'estMinutes', 'Extended'],
    results.durations.map((d) => [d.skillId, d.step, d.n, f1(d.median), `${f1(d.q1)} to ${f1(d.q3)}`, f1(d.p90), cell(d.estMinutes), d.timed ? `${d.extended} of ${d.timed}` : ''])));
  return L.join('\n');
}

// ------------------------------------------------------------------ validity (S17)

const f2 = (x) => (ok(x) ? x.toFixed(2) : '');
const withCi = (r, lo, hi) => (ok(r) ? `${f2(r)}${ok(lo) ? ` (${f2(lo)} to ${f2(hi)})` : ''}` : '');
const unitLabel = (id) => { const u = SCORE_UNITS.find((x) => x.id === id); return u ? `${u.skillId} ${u.label}` : id; };

export function validityMarkdown(results, config) {
  const v = results.validity;
  const L = [];
  L.push('## Validity: convergent, discriminant and criterion evidence', '');
  if (!v) return [...L, '_Not run._', ''];
  L.push('Observed correlations of first-window scores, standardised within form, with a Fisher z interval; "partial" controls for the reading and reasoning covariates (D-75). Correlations are not corrected for unreliability. A verdict appears only when the minimum n and the cut-offs are set in config (placeholders until Hult records them in docs/VALIDATION-PLAN.md); the predicted pattern was written there before data.', '');
  if (!v.provided) {
    L.push('No external.csv was given: only the self-report by task blocks of the matrix are computed. The external anchors, the covariates and the discriminant checks need external.csv (analysis/README.md).', '');
  } else {
    const x = v.external;
    L.push(`external.csv: ${x.rows} rows; left out: ${Object.entries(x.excluded).map(([k, n]) => `${k} ${n}`).join(', ')}. Dates ${x.dates.min || 'none'} to ${x.dates.max || 'none'}.`, '');
    L.push(mdTable(['External measure', 'Participants'], x.measures.map((m) => [`${m.id} (${m.label})`, m.n])));
    const missing = EXTERNAL_MEASURES.filter((m) => !x.measures.some((y) => y.id === m.id)).map((m) => m.id);
    if (missing.length) L.push(`Not supplied: ${missing.join(', ')}.`, '');
    const absent = Object.entries(v.covariates).filter(([k, id]) => k !== 'available' && !v.covariates.available.includes(id)).map(([k, id]) => `${k} (${id})`);
    if (absent.length) L.push(`Covariate missing, so partial correlations do not control for it: ${absent.join(', ')}.`, '');
  }

  L.push('### Multitrait-multimethod summary per skill', '');
  L.push('Convergent: the same skill across methods (self-report with task) and the external anchors predicted convergent or criterion. "Other skills, other method" and "other skills, same method" are the heterotrait blocks. "Exceeds" counts convergent correlations larger in size than every heterotrait correlation in their row and column (Campbell & Fiske, 1959).', '');
  L.push(mdTable(['Skill', 'Units with data', 'Convergent: pairs, mean r', 'Other skills, other method: pairs, mean |r|', 'Other skills, same method: pairs, mean |r|', 'Exceeds heterotrait values'],
    v.skillSummary.map((s) => [s.skillId, s.unitCount, `${s.convergent.pairs}, ${f2(s.convergent.mean)}`, `${s.differentSkillDifferentMethod.pairs}, ${f2(s.differentSkillDifferentMethod.meanAbs)}`, `${s.differentSkillSameMethod.pairs}, ${f2(s.differentSkillSameMethod.meanAbs)}`, `${s.exceedsHeterotrait.exceeded} of ${s.exceedsHeterotrait.compared}`])));

  L.push('### Score units: correlations within the tool', '');
  const units = v.units.filter((u) => u.n > 0);
  L.push(`Lower triangle, r to two decimals; units with no spread are left out (${v.units.length - units.length}). Self-report is the whole-skill mean; tasks are the headline score of each task. Blocks are in validity.csv.`, '');
  const cell = (a, b) => { const p = v.pairs.find((q) => q.kind === 'unit-unit' && ((q.a === a && q.b === b) || (q.a === b && q.b === a))); return p ? f2(p.r) : ''; };
  L.push(mdTable(['', ...units.map((_, i) => String(i + 1))], units.map((a, i) => [`${i + 1} ${unitLabel(a.id)}`, ...units.map((b, j) => (j < i ? cell(a.id, b.id) : ''))])));

  if (v.provided) {
    L.push('### Score units against the external measures', '');
    L.push(`Every convergent and criterion pair, and each score's three largest discriminant correlations by size; the rest are in validity.csv. Predicted relation: ${Object.entries(RELATION_TEXT).map(([k, t]) => `${k}: ${t}`).join('; ')}.`, '');
    // Every convergent and criterion pair, and for each score its three largest discriminant correlations (all pairs are in validity.csv).
    const withData = v.pairs.filter((p) => p.kind === 'unit-ext' && p.n > 0 && p.predicted !== 'covariate');
    const rows = [...withData.filter((p) => p.predicted !== 'discriminant'),
      ...v.units.flatMap((u) => withData.filter((p) => p.a === u.id && p.predicted === 'discriminant' && ok(p.r)).sort((a, b) => Math.abs(b.r) - Math.abs(a.r)).slice(0, 3))];
    rows.sort((a, b) => v.units.findIndex((u) => u.id === a.a) - v.units.findIndex((u) => u.id === b.a) || (a.predicted === 'discriminant') - (b.predicted === 'discriminant'));
    L.push(mdTable(['Score', 'External measure', 'Predicted', 'n', 'r (95%)', 'Partial r (95%)', 'Status'],
      rows.map((p) => [unitLabel(p.a), p.b, p.predicted, p.n, withCi(p.r, p.lo, p.hi), p.partial ? withCi(p.partial.r, p.partial.lo, p.partial.hi) : '', p.status === 'not applied' ? `not applied (${p.reason})` : p.status])));
  }

  L.push('### Correlation of each score with the reading and reasoning covariates', '');
  L.push('"Own-skill mean r" is the mean of the unit\'s convergent and criterion correlations (self-report with task, and external anchors). A score whose correlation with reading is larger in size than its own-skill mean may be measuring English reading as much as the skill; read it with the confidence intervals. The correlations here are plain; the partial correlations are in validity.csv.', '');
  const covRows = v.covariateTable.filter((r) => r.n > 0);
  L.push(mdTable(['Score', 'Method', 'n', `With reading (${v.covariates.reading})`, `With reasoning (${v.covariates.reasoning})`, 'Own-skill mean r', 'Reading larger than own', 'Status'],
    covRows.map((r) => [unitLabel(r.unit), r.method, r.n, r.reading ? `${withCi(r.reading.r, r.reading.lo, r.reading.hi)} n ${r.reading.n}` : '', r.reasoning ? `${withCi(r.reasoning.r, r.reasoning.lo, r.reasoning.hi)} n ${r.reasoning.n}` : '', f2(r.ownMean), r.readingExceedsOwn === null ? '' : (r.readingExceedsOwn ? 'yes' : 'no'), r.status])));
  return L;
}
