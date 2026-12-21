// Cohort analyses (S13). Pure functions over the participants held by the cohort view
// (src/cohort/load.js), apart from loading item content. Methods and rules: docs/COHORT.md.
//
// Programme analyses use only participants whose latest file carries evaluationConsent: true
// (evaluationSet) and only assessment sittings: practice is never evidence. Every result is
// descriptive and at group level; nothing here describes or compares an individual.

import { matchingSplit } from '../stats/matching.js';
import { SKILL_CATALOGUE, SELF_REPORT_STEP } from '../skills/registry.js';
import { itemsFor } from '../skills/runner.js';
import { scoreRows, responseRows, sittingRows, RESPONSE_COLUMNS, SCORE_COLUMNS, SITTING_COLUMNS } from '../report/export.js';
import { latestResponses, keyed, RESPONSE_SCALES } from '../skills/common/self-report-score.js';
import { toCsv } from '../report/csv.js';
import { finite, mean, sd, median, histogram } from '../stats/descriptive.js';
import { itemAnalysis, bootstrapAlpha } from '../stats/reliability.js';
import { pairedChange } from '../stats/paired.js';
import { difficultyByGroup } from '../stats/dif.js';
import { bundleOf } from './load.js';

/**
 * Thresholds and settings of the analyses. Not derived from data (docs/VALIDATION-PLAN.md,
 * Provisional rules; D-51, D-52).
 */
export const ANALYSIS_CONFIG = Object.freeze({
  /** The sample size needed before item statistics are interpreted: not decided. */
  itemAnalysisMinN: 'PLACEHOLDER: minimum n to be set in docs/VALIDATION-PLAN.md',
  /** PROVISIONAL: respondents needed in each language group before an item's difficulty is shown. */
  difMinGroupN: 10,
  bootstrapReps: 1000,
  bootstrapSeed: 1,
  level: 0.95,
});

export const DESCRIPTIVE_NOTE = `Descriptive, requires n >= ${ANALYSIS_CONFIG.itemAnalysisMinN}`;
export const DIF_NOTE = 'Exploratory. A difference between groups can reflect a real difference in the skill as well as a biased item: respondents are not matched on ability. Use it only to choose items for review.';
export const CHANGE_NOTE = 'Group-level change between the start and the end of the programme. It does not show that the programme caused the change: maturation, practice with the tasks and who took part both times can all produce it (audit D-4). No individual change is reported.';

/** The language groups compared by the DIF screen. */
export const DIF_GROUPS = Object.freeze({ focal: 'no', reference: 'yes', labels: { no: 'English not first language', yes: 'English first language' } });

/** Skills of the registry in the canonical order, then the developer stub if loaded. */
export function skillsOf(registry) {
  const list = SKILL_CATALOGUE.map((c) => registry.get(c.id)).filter(Boolean);
  if (registry.get('_example')) list.push(registry.get('_example'));
  return list;
}

/** The analysis group of a sitting: practice, self-directed, or a programme window. */
export function groupOf(sitting) {
  if (sitting.mode === 'practice') return 'practice';
  if (sitting.programme) return `programme-${sitting.programme.window}`;
  return 'self';
}

export function groupLabel(group) {
  if (group === 'practice') return 'Practice';
  if (group === 'self') return 'Self-directed assessment';
  const w = Number(group.split('-')[1]);
  if (w === 1) return 'Start of programme (window 1)';
  if (w === 2) return 'End of programme (window 2)';
  return `Programme window ${w}`;
}

const isComplete = (r) => r.status === 'complete';

// ---------------------------------------------------------------- completion

/**
 * Completion per skill and mode, with assessment split by window.
 * @returns {{ skillId: string, mode: string, group: string, participants: number, sittings: number, complete: number, stepsComplete: number, stepsStarted: number }[]}
 */
export function completion(participants, skills) {
  const rows = [];
  for (const skill of skills) {
    const cells = new Map();
    for (const p of participants) {
      for (const s of p.records.sitting.filter((x) => x.skillId === skill.id)) {
        const group = groupOf(s);
        const key = `${s.mode}|${group}`;
        if (!cells.has(key)) cells.set(key, { skillId: skill.id, mode: s.mode, group, people: new Set(), sittings: 0, complete: 0, stepsComplete: 0, stepsStarted: 0 });
        const c = cells.get(key);
        c.people.add(p.pid);
        c.sittings += 1;
        if (s.completedAt) c.complete += 1;
        const steps = [...p.records.selfReport, ...p.records.taskAttempt].filter((r) => r.sittingId === s.id);
        c.stepsStarted += steps.length;
        c.stepsComplete += steps.filter(isComplete).length;
      }
    }
    const order = (c) => (c.mode === 'practice' ? '0' : `1${c.group}`);
    for (const c of [...cells.values()].sort((a, b) => order(a).localeCompare(order(b)))) {
      rows.push({ skillId: c.skillId, mode: c.mode, group: c.group, participants: c.people.size, sittings: c.sittings, complete: c.complete, stepsComplete: c.stepsComplete, stepsStarted: c.stepsStarted });
    }
  }
  return rows;
}

// ---------------------------------------------------------------- scores and distributions

/**
 * Every stored score value of every complete assessment record, one row each, with the sitting's
 * analysis group. Built with the export's scoreRows, so measure names match scores.csv.
 */
export function scoreTable(participants, registry) {
  const out = [];
  for (const p of participants) {
    const sittings = new Map(p.records.sitting.map((s) => [s.id, s]));
    for (const row of scoreRows(bundleOf(p), registry)) {
      const s = sittings.get(row.sittingId);
      if (s.mode !== 'assessment') continue;
      out.push({ ...row, group: groupOf(s), startedAt: s.startedAt });
    }
  }
  return out;
}

/** A readable name for a measure (`<step>.<field>`). */
export function measureLabel(skill, measure) {
  const [step, ...rest] = measure.split('.');
  const field = rest.join('.');
  const facet = (code) => ((skill && skill.facets.find((f) => f.code === code)) || {}).label;
  if (step === SELF_REPORT_STEP) {
    if (field === 'skill') return 'Self-report: whole skill';
    if (field.startsWith('retrospective.')) return `Self-report, looking back: ${facet(field.slice(14)) || field.slice(14)}`;
    if (field.startsWith('quality.')) return `Self-report response quality: ${field.slice(8)}`;
    if (field === 'activeMs') return 'Self-report: active time (ms)';
    return `Self-report: ${facet(field) || field}`;
  }
  const task = skill ? skill.tasks.find((t) => t.id === step) : null;
  const name = task ? `${task.label} (${step.toUpperCase()})` : step;
  if (field === 'rawScore') return `${name}: raw score`;
  if (field === 'activeMs') return `${name}: active time (ms)`;
  if (field === 'extendedMs') return `${name}: time added by the student (ms)`;
  if (field === 'unchangedRewrites') return `${name}: rewrites left as the original`;
  // S20: one stimulus of a multi-stimulus task (`<task>.stimulus.<itemId>.<field>`).
  if (field.startsWith('stimulus.')) {
    const [, itemId, ...k] = field.split('.');
    const key = k.join('.');
    if (key === 'position') return `${name}, ${itemId}: position in the order shown`;
    const one = task && task.report ? task.report.indicators.find((i) => i.key === key) : null;
    return `${name}, ${itemId}: ${one ? one.label : key}`;
  }
  const ind = task && task.report ? task.report.indicators.find((i) => i.key === field) : null;
  return `${name}: ${ind ? ind.label : facet(field) || field}`;
}

// Active time (scale 'ms', S14) is listed in the drill-down and the CSV files only: it is a
// pilot measure of duration, not a skill measure, so it gets no distribution or change table.
// Nor do the per-stimulus values of multi-stimulus tasks (scale 'stimulus', S20): the task's
// measure is their mean.
const NOT_DISTRIBUTED = new Set(['indicator', 'flag', 'ms', 'stimulus']);

/** The histogram bins for a measure, from its scale and values. */
export function binsFor(scale, values) {
  if (scale === 'binary') return { min: 0, max: 1, bins: 2, integer: true };
  if (scale === 'proportion') return { min: 0, max: 1, bins: 10, integer: false };
  if (scale === 'signed') return { min: -1, max: 1, bins: 10, integer: false };
  const m = /^mean (-?[\d.]+)-(-?[\d.]+)$/.exec(scale || '');
  if (m) return { min: Number(m[1]), max: Number(m[2]), bins: 8, integer: false };
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  if (values.every(Number.isInteger) && hi - lo <= 20) return { min: lo, max: hi + 1, bins: hi - lo + 1, integer: true };
  const bins = Math.max(1, Math.ceil(Math.log2(values.length) + 1)); // Sturges (1926)
  return { min: lo, max: hi > lo ? hi : lo + 1, bins, integer: false };
}

/**
 * Distribution of every measure of one skill in one analysis group: summary statistics and a
 * histogram. Response-quality indicators and flags are summarised elsewhere.
 */
export function distributions(table, skill, group) {
  const rows = table.filter((r) => r.skillId === skill.id && r.group === group && !NOT_DISTRIBUTED.has(r.scale));
  const measures = [...new Set(rows.map((r) => r.measure))];
  return measures.map((measure) => {
    const of = rows.filter((r) => r.measure === measure);
    const values = finite(of.map((r) => r.value).map((v) => (typeof v === 'boolean' ? Number(v) : v)));
    const scale = of[0].scale;
    const base = { measure, label: measureLabel(skill, measure), scale, n: values.length, missing: of.length - values.length };
    if (!values.length) return { ...base, mean: null, sd: null, median: null, min: null, max: null, hist: null, bins: null };
    const bins = binsFor(scale, values);
    return {
      ...base, mean: mean(values), sd: sd(values), median: median(values), min: Math.min(...values), max: Math.max(...values),
      hist: histogram(values, bins), bins,
    };
  });
}

/** The analysis groups that have assessment data, in order. */
export function groupsIn(table) {
  const order = (g) => (g === 'self' ? 'z' : g);
  return [...new Set(table.map((r) => r.group))].sort((a, b) => order(a).localeCompare(order(b)));
}

// ---------------------------------------------------------------- scales and items

/**
 * The value of one task item in one attempt: 1 when correct, 0 when not, null when unanswered.
 * The latest response for which the task's itemCorrect gives an answer counts; for CT-T3 only the
 * initial answer counts (the revised answer is a second phase, not a second item).
 */
export function taskItemValue(def, item, attempt) {
  let v = null;
  for (const x of attempt.itemResponses) {
    if (x.itemId !== item.id) continue;
    const phase = x.response && typeof x.response === 'object' ? x.response.phase : undefined;
    if (phase !== undefined && phase !== 'initial') continue;
    const c = def.itemCorrect(item, x.response);
    if (typeof c === 'boolean') v = c ? 1 : 0;
  }
  return v;
}

/** The keyed value (1 to 5, 5 = more of the facet) of one self-report item, or null. */
export function selfReportItemValue(item, record, latest = latestResponses(record.responses)) {
  const r = latest.get(item.id);
  const v = r ? r.response : null;
  if (!Number.isInteger(v) || v < 1 || v > 5) return null;
  return keyed(v, item.keying === '-' ? '-' : '+');
}

const languageGroup = (p) => (p.participant && p.participant.consent.languageBackground && p.participant.languageBackground
  ? p.participant.languageBackground.englishFirstLanguage : null);

/**
 * Every scale that item statistics can be computed for, with its score matrix: per form, each
 * self-report facet and the whole self-report (per response-scale arm, S18), and each task with
 * an item-level key. Item statistics use this build's items; answers to retired items (S18) are
 * not counted. One row per
 * participant per form: their earliest complete assessment record of that step on that form.
 * @returns {Promise<object[]>} { skillId, step, formId, facet, label, range, items, matrix, groups, respondents }
 */
export async function buildScales(participants, registry) {
  const scales = [];
  for (const skill of skillsOf(registry)) {
    const defs = [];
    if (skill.selfReport) defs.push({ step: SELF_REPORT_STEP, def: skill.selfReport, type: 'selfReport' });
    for (const t of skill.tasks) if (typeof t.itemCorrect === 'function') defs.push({ step: t.id, def: t, type: 'taskAttempt' });
    for (const { step, def, type } of defs) {
      const content = await def.loadContent();
      for (const formId of ['A', 'B']) {
        const items = itemsFor(content, 'assessment', formId).filter((it) => !it.retrospective);
        if (!items.length) continue;
        // The earliest complete record of this step on this form, per participant.
        const all = [];
        for (const p of participants) {
          const sittings = new Map(p.records.sitting.filter((s) => s.mode === 'assessment' && s.formId === formId && s.skillId === skill.id).map((s) => [s.id, s]));
          const mine = p.records[type].filter((r) => isComplete(r) && sittings.has(r.sittingId) && (type === 'selfReport' || r.taskId === step));
          if (mine.length) all.push({ p, record: mine[0] });
        }
        // Self-reports (S18, D-72): one set of scales per response-scale arm that has records, since
        // item statistics from the two scales are not pooled. Tasks have no arm.
        const arms = type === 'selfReport' ? RESPONSE_SCALES.filter((a) => all.some(({ record }) => armOf(record) === a)) : [null];
        for (const arm of arms) {
        const records = arm ? all.filter(({ record }) => armOf(record) === arm) : all;
        const armLabel = arm ? `, ${arm} scale` : '';
        const add = (facet, list, label) => {
          const isSelf = type === 'selfReport';
          const matrix = records.map(({ record }) => {
            const latest = isSelf ? latestResponses(record.responses) : null;
            return list.map((it) => (isSelf ? selfReportItemValue(it, record, latest) : taskItemValue(def, it, record)));
          });
          scales.push({
            skillId: skill.id, skillLabel: skill.label, step, formId, facet, label: label + armLabel, responseScale: arm,
            range: isSelf ? { min: 1, max: 5 } : { min: 0, max: 1 },
            items: list.map((it) => ({ id: it.id, status: it.status, keying: isSelf ? (it.keying === '-' ? '-' : '+') : null, matching: typeof it.matching === 'boolean' ? it.matching : null })),
            matrix, groups: records.map(({ p }) => languageGroup(p)), respondents: records.length,
          });
        };
        if (type === 'selfReport') {
          const facets = [...new Set(items.map((it) => it.facet).filter(Boolean))];
          for (const f of facets) {
            const fl = (skill.facets.find((x) => x.code === f) || {}).label || f;
            add(f, items.filter((it) => it.facet === f), `Self-report, ${f} ${fl}`);
          }
          add(null, items, 'Self-report, whole skill');
        } else {
          add(def.facets && def.facets.length === 1 ? def.facets[0] : null, items, `${def.label} (${step.toUpperCase()})`);
        }
        }
      }
    }
  }
  return scales;
}

/** A self-report's response-scale arm; records before schema 8 were all on the agreement scale. */
const armOf = (record) => (record.responseScale === 'frequency' ? 'frequency' : 'agreement');

/** Item statistics and alpha with its bootstrap interval for one scale. */
export function analyseScale(scale, config = ANALYSIS_CONFIG) {
  const ia = itemAnalysis(scale.matrix, scale.range);
  const boot = bootstrapAlpha(scale.matrix, { reps: config.bootstrapReps, level: config.level, seed: config.bootstrapSeed });
  const answered = (j) => scale.matrix.filter((row) => row[j] !== null).length;
  return {
    n: ia.n,
    respondents: scale.respondents,
    alpha: boot ? boot.alpha : null,
    ci: boot && boot.lo !== null ? { lo: boot.lo, hi: boot.hi, level: boot.level, reps: boot.reps, used: boot.used } : null,
    items: scale.items.map((it, j) => ({ ...it, answered: answered(j), ...ia.items[j] })),
    // S19 (D-74): proportion correct on matching-consistent and matching-inconsistent items (CT-T1).
    matching: matchingSplit(scale.matrix, scale.items.map((it) => it.matching)),
    note: DESCRIPTIVE_NOTE,
  };
}

/** The DIF screen for one scale. */
export function difScreen(scale, config = ANALYSIS_CONFIG) {
  const r = difficultyByGroup(scale.matrix, scale.groups, { ...scale.range, focal: DIF_GROUPS.focal, reference: DIF_GROUPS.reference, minN: config.difMinGroupN });
  return { ...r, minN: config.difMinGroupN, items: r.items.map((x, j) => ({ ...scale.items[j], ...x })), note: DIF_NOTE };
}

// ---------------------------------------------------------------- start versus end

/**
 * Paired start (programme window 1) and end (programme window 2) values per skill and measure, for
 * participants with both, overall and split by form order. Response-quality indicators and flags
 * are not compared. Where a participant has more than one sitting in a window, the earliest counts.
 * @returns {{ skillId: string, measure: string, label: string, scale: string | null, all: object, AB: object, BA: object, formEffect: number | null, orderAverage: number | null }[]}
 */
export function startEnd(table, registry, config = ANALYSIS_CONFIG) {
  const rows = table.filter((r) => (r.group === 'programme-1' || r.group === 'programme-2') && !NOT_DISTRIBUTED.has(r.scale))
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const pairs = new Map();
  for (const r of rows) {
    const key = `${r.skillId}|${r.measure}`;
    if (!pairs.has(key)) pairs.set(key, { skillId: r.skillId, measure: r.measure, scale: r.scale, people: new Map() });
    const people = pairs.get(key).people;
    if (!people.has(r.participantId)) people.set(r.participantId, {});
    const side = people.get(r.participantId);
    const which = r.group === 'programme-1' ? 'start' : 'end';
    if (side[which] === undefined) side[which] = { value: typeof r.value === 'number' ? r.value : null, formId: r.formId };
  }
  const out = [];
  for (const { skillId, measure, scale, people } of pairs.values()) {
    const both = [...people.values()].filter((x) => x.start && x.end);
    if (!both.length) continue;
    const toPair = (x) => ({ start: x.start.value, end: x.end.value });
    const all = pairedChange(both.map(toPair), { level: config.level });
    const AB = pairedChange(both.filter((x) => x.start.formId === 'A').map(toPair), { level: config.level });
    const BA = pairedChange(both.filter((x) => x.start.formId === 'B').map(toPair), { level: config.level });
    // Counterbalanced design: change(A then B) = growth + (B - A); change(B then A) = growth - (B - A).
    const ok = AB.meanChange !== null && BA.meanChange !== null;
    out.push({
      skillId, measure, scale, label: measureLabel(registry.get(skillId), measure), all, AB, BA,
      formEffect: ok ? (AB.meanChange - BA.meanChange) / 2 : null,
      orderAverage: ok ? (AB.meanChange + BA.meanChange) / 2 : null,
    });
  }
  return out;
}

// ---------------------------------------------------------------- response quality

/**
 * Response-quality flags per skill: self-report indicators (docs/DATA-SCHEMA.md, SelfReport,
 * quality) and the timing of timed tasks. Complete assessment records only. Counts, never names.
 */
export function qualitySummary(participants, skills) {
  return skills.map((skill) => {
    const s = { skillId: skill.id, selfReports: 0, straightLining: 0, fastResponding: 0, longRun: 0, missing: 0, anyFlag: 0, timed: 0, extended: 0, expired: 0, multiplier: 0 };
    for (const p of participants) {
      const assess = new Set(p.records.sitting.filter((x) => x.mode === 'assessment' && x.skillId === skill.id).map((x) => x.id));
      for (const r of p.records.selfReport.filter((x) => isComplete(x) && assess.has(x.sittingId))) {
        s.selfReports += 1;
        const q = r.quality || {};
        if (q.straightLining) s.straightLining += 1;
        if (q.fastResponding) s.fastResponding += 1;
        if (q.longRun) s.longRun += 1;
        if (q.missing > 0) s.missing += 1;
        if (q.straightLining || q.fastResponding || q.longRun || q.missing > 0) s.anyFlag += 1;
      }
      for (const a of p.records.taskAttempt.filter((x) => isComplete(x) && assess.has(x.sittingId) && x.timing)) {
        s.timed += 1;
        if (a.timing.extendedMs > 0) s.extended += 1;
        if (a.timing.expired) s.expired += 1;
        if (a.timing.multiplier > 1) s.multiplier += 1;
      }
    }
    return s;
  });
}

// ---------------------------------------------------------------- cohort CSV files

/**
 * Practice is never evidence (docs/CONSENT.md), so the cohort files carry assessment rows only
 * (D-49, decided 2026-12-17). The student's own Settings export still includes practice.
 */
const assessmentOnly = (rows) => rows.filter((r) => r.mode !== 'practice');

/** responses.csv for the whole cohort: the participants' assessment rows, same columns as the student export. */
export async function cohortResponsesCsv(participants, registry) {
  const rows = [];
  for (const p of participants) rows.push(...await responseRows(bundleOf(p), registry));
  return toCsv(RESPONSE_COLUMNS, assessmentOnly(rows));
}

/** scores.csv for the whole cohort (assessment rows only). */
export function cohortScoresCsv(participants, registry) {
  return toCsv(SCORE_COLUMNS, assessmentOnly(participants.flatMap((p) => scoreRows(bundleOf(p), registry))));
}

/** sittings.csv for the whole cohort (S15): window, form order and language background per sitting. */
export function cohortSittingsCsv(participants) {
  return toCsv(SITTING_COLUMNS, assessmentOnly(participants.flatMap((p) => sittingRows(bundleOf(p)))));
}

/** File name for a cohort CSV: skills5c-cohort-<YYYY-MM-DD>-<kind>.csv (local date). */
export function cohortFilename(date, kind) {
  const pad = (n) => String(n).padStart(2, '0');
  return `skills5c-cohort-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${kind}.csv`;
}
