// Results model (S11): turns the stored records of one assessment sitting into what the results
// views show. Pure functions over records and manifests: no DOM, no storage, so they are
// unit-tested in tests/report.test.mjs. docs/SCORING.md, Results display.
//
// Rules (audit B-6, C-1, D-3, G-1):
//   - Nothing is combined. Each task shows its own indicators; the self-report is shown beside
//     the tasks, never blended with them. There is no composite, no overall level and no
//     ranking of skills or facets.
//   - Every value is the stored score of the record, under the scoringVersion it records.
//   - Every facet carries the confidence flag decided in docs/CONSTRUCTS.md (Decisions across all
//     skills): before the pilot, every facet result is provisional and based on few items.
//   - A value that is null is shown as missing, never as a default (audit B-5).

import { stepsFor } from '../skills/registry.js';
import { sittingsOf, sittingState, recordFor } from '../app/progress.js';
import { displayValue, scaleOf } from './format.js';
import { WITHHELD, shown } from '../../content/common/withheld.js';

/** The confidence flag on every facet result until the pilot reports reliability. */
export const CONFIDENCE_FLAG = Object.freeze({
  status: 'provisional',
  label: 'Provisional',
  text: 'Based on few questions, and no reliability figures exist yet. Treat it as a starting point for reflection, not as a measurement.',
});

/** The self-report agreement scale (docs/SCORING.md, Self-report). */
export const SELF_REPORT_SCALE = Object.freeze({ min: 1, max: 5, low: 'Strongly disagree', high: 'Strongly agree' });

/** Complete assessment sittings of a skill, oldest first. */
export function completedAssessments(data, skill) {
  const steps = stepsFor(skill, 'assessment');
  return sittingsOf(data, skill.id, 'assessment').filter((s) => sittingState(data, s, steps) === 'complete');
}

/** When a sitting was finished: its completedAt, or else the latest completed record in it. */
export function finishedAt(data, sitting) {
  if (sitting.completedAt) return sitting.completedAt;
  const times = [...data.attempts, ...data.selfReports].filter((r) => r.sittingId === sitting.id).map((r) => r.completedAt).filter(Boolean).sort();
  return times.at(-1) || sitting.startedAt;
}

/**
 * Plain description of a sitting: mode, window and form.
 * @returns {{ mode: string, window: string, form: string, formId: string }}
 */
export function describeSitting(sitting) {
  const mode = sitting.mode === 'assessment' ? 'Assessment sitting' : 'Practice';
  let window = 'Self-directed';
  if (sitting.programme) {
    const p = sitting.programme;
    const when = p.end === true ? 'end of programme' : p.window === 1 ? 'start of programme' : `window ${p.window}`;
    window = `Programme sitting ${p.code} (${when})`;
  }
  return { mode, window, form: `Form ${sitting.formId}`, formId: sitting.formId };
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * One indicator of one attempt.
 * @param {object} ind    definition from the task's `report.indicators`
 * @param {object | null} score  the attempt's score object
 * @returns {{ key, label, kind, facet, summary, value, display, scale, chance, chanceLabel, sentence }}
 */
export function indicatorValue(ind, score, { withhold = false } = {}) {
  const s = score && typeof score === 'object' ? score : {};
  const value = isNum(s[ind.key]) ? s[ind.key] : null;
  const chance = isNum(ind.chance) ? ind.chance : (ind.chanceKey && isNum(s[ind.chanceKey]) ? s[ind.chanceKey] : null);
  return {
    key: ind.key,
    // S19: a label that names a scoring rule has a neutral one for an evaluation cohort.
    label: withhold && typeof ind.gatedLabel === 'string' ? shown(ind.gatedLabel) : ind.label,
    kind: ind.kind,
    facet: ind.facet || null,
    summary: Boolean(ind.summary),
    value,
    display: value === null ? null : displayValue(ind, value, s),
    scale: value === null ? null : scaleOf(ind, s),
    chance,
    chanceLabel: chance === null ? null : (ind.chanceLabel || 'Guessing would give about'),
    // In an evaluation cohort, a sentence that states the scoring rule gives way to a neutral one (S16).
    sentence: value === null ? (ind.missing || 'Not enough answers to show this.')
      : (withhold && typeof ind.gatedDescribe === 'function' ? ind.gatedDescribe(value, s) : ind.describe(value, s)),
  };
}

/**
 * Results of one task in one sitting.
 * status: 'scored' (at least one indicator has a value), 'unscored' (complete, no automated
 * score: CO-T1 until keys exist, CM-T3 always), or 'missing' (no complete record in the sitting).
 */
export function taskResult(task, record, { withhold = false } = {}) {
  const report = task.report || { indicators: [] };
  if (!record || record.status !== 'complete') {
    return { id: task.id, label: task.label, facets: task.facets.slice(), status: 'missing', indicators: [], notes: [], note: 'There is no finished record of this task in this sitting.' };
  }
  const indicators = report.indicators.map((ind) => indicatorValue(ind, record.score, { withhold }));
  const scored = indicators.some((i) => i.value !== null);
  const notes = scored && typeof report.notes === 'function' ? report.notes(record.score || {}) : [];
  // Notes that explain how the task is scored (S16, D-69): withheld in an evaluation cohort.
  if (scored && typeof report.ruleNotes === 'function') notes.push(...(withhold ? [shown(WITHHELD.note)] : report.ruleNotes(record.score || {})));
  return {
    id: task.id,
    label: task.label,
    facets: task.facets.slice(),
    status: scored ? 'scored' : 'unscored',
    indicators: scored ? indicators : [],
    notes,
    /** True when a rule note or an indicator sentence was withheld (S16). */
    gated: Boolean(withhold && scored && (typeof report.ruleNotes === 'function' || report.indicators.some((ind) => typeof ind.gatedDescribe === 'function'))),
    note: scored ? null : (task.unscoredNote || 'This task has no score to show.'),
    scoringVersion: record.scoringVersion,
  };
}

/** Self-report facet means (1 to 5), in the skill's facet order. */
export function selfReportResult(skill, record) {
  if (!skill.selfReport) return null;
  if (!record || record.status !== 'complete') return { status: 'missing', facets: [], skill: null };
  const s = record.score && typeof record.score === 'object' ? record.score : {};
  const mean = (v) => (isNum(v) ? { value: v, display: displayValue({ kind: 'mean', max: SELF_REPORT_SCALE.max }, v), scale: { min: SELF_REPORT_SCALE.min, max: SELF_REPORT_SCALE.max } } : { value: null, display: null, scale: null });
  return {
    status: 'scored',
    facets: skill.facets.map((f) => ({ code: f.code, label: f.label, ...mean(s[f.code]) })),
    skill: mean(s.skill).value === null ? null : mean(s.skill),
    scoringVersion: record.scoringVersion,
  };
}

/**
 * Everything the results page shows for one sitting of one skill.
 * @param {object} skill    manifest
 * @param {object} data     loadData() result
 * @param {object} sitting  a complete assessment sitting of the skill
 * @param {{ measures?: object, suggestions?: object[] } | null} content  the skill's results content
 * @param {{ withhold?: boolean }} [options]  withhold: the student is in an evaluation cohort
 *   (evaluationCohort() in src/app/progress.js; S16, D-69). Rule notes, indicator sentences with a
 *   `gatedDescribe`, measure notes marked `discloses` and suggestions marked `discloses` give way
 *   to neutral wording. Scores and values are never changed.
 */
export function skillResults(skill, data, sitting, content = null, { withhold = false } = {}) {
  const steps = stepsFor(skill, 'assessment');
  const tasks = steps.filter((s) => s.kind === 'task').map((step) => taskResult(step.def, recordFor(data, sitting, step), { withhold }));
  const srStep = steps.find((s) => s.kind === 'selfReport');
  const selfReport = srStep ? selfReportResult(skill, recordFor(data, sitting, srStep)) : null;
  const allSuggestions = (content && Array.isArray(content.suggestions)) ? content.suggestions : [];
  const suggestions = withhold ? allSuggestions.filter((x) => !x.discloses) : allSuggestions;
  const measures = gateMeasures((content && content.measures) || {}, withhold);

  const facets = skill.facets.map((f) => {
    const performance = [];
    for (const t of tasks) {
      for (const i of t.indicators) if (i.facet === f.code) performance.push({ task: t.label, taskId: t.id, ...i });
    }
    const measuredBy = tasks.filter((t) => t.facets.includes(f.code));
    const sr = selfReport && selfReport.facets.find((x) => x.code === f.code);
    return {
      code: f.code,
      label: f.label,
      flag: CONFIDENCE_FLAG,
      selfView: sr && sr.value !== null ? sr : null,
      performance,
      /** Tasks that bear on this facet but have no score to show (unscored or missing). */
      pending: measuredBy.filter((t) => t.status !== 'scored').map((t) => ({ id: t.id, label: t.label, status: t.status })),
      hasTask: measuredBy.length > 0,
      suggestions: suggestions.filter((x) => x.facet === f.code),
      /** Suggestions withheld in an evaluation cohort (S16). */
      withheld: allSuggestions.filter((x) => x.facet === f.code).length - suggestions.filter((x) => x.facet === f.code).length,
    };
  });

  return {
    skill: { id: skill.id, label: skill.label },
    sitting: { id: sitting.id, ...describeSitting(sitting), finishedAt: finishedAt(data, sitting) },
    tasks,
    selfReport,
    facets,
    measures,
    resultsNote: skill.resultsNote || null,
    /** True when anything on the page was withheld (S16). */
    withheld: withhold && (tasks.some((t) => t.gated) || allSuggestions.length !== suggestions.length
      || Object.values(measures).some((m) => m && m.gated)),
  };
}

/** Measure notes in an evaluation cohort: a note marked `discloses` takes its `neutral` wording. */
function gateMeasures(measures, withhold) {
  if (!withhold) return measures;
  return Object.fromEntries(Object.entries(measures).map(([id, m]) => [id, m && m.discloses
    ? { ...m, ...Object.fromEntries(Object.entries(m.neutral || {}).map(([k, v]) => [k, shown(v)])), gated: true }
    : m]));
}

/** The indicators a task shows on the profile and in the printed summary (`summary: true`). */
export const summaryIndicators = (taskRes) => taskRes.indicators.filter((i) => i.summary);

/** Skills with at least two complete assessment sittings: the only ones the progress view shows. */
export const progressSkills = (data, skills) => skills.filter((s) => completedAssessments(data, s).length >= 2);
