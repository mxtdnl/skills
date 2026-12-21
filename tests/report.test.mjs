// Results views (S11): the results model, the indicator definitions of every task, the draft
// results content, the Reliable Change Index and its flag, and the rules against composites,
// ranking and change claims (audit B-6, C-1, D-3, G-1, I-4). DOM rendering is covered by
// tests/e2e/results.e2e.mjs.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadSkills, SKILL_MODULES, EXAMPLE_MODULES, validateManifest, validateResultsContent, SELF_REPORT_STEP } from '../src/skills/registry.js';
import { itemsFor } from '../src/skills/runner.js';
import { loadDictionary } from '../src/skills/creativity/text.js';
import { validate } from '../src/core/schema.js';
import { skillResults, completedAssessments, indicatorValue, progressSkills, describeSitting, CONFIDENCE_FLAG, summaryIndicators } from '../src/report/model.js';
import { displayValue, scaleOf, pct, points, dec1 } from '../src/report/format.js';
import { RCI_CONFIG, reliableChangeIndex, changeFor, changeShown, parametersFor, measureId } from '../src/report/rci.js';
import { loadResultsContent } from '../src/report/collect.js';
import { LIMITATIONS, REFLECTION_PROMPTS, SELF_REPORT_MEASURE } from '../content/common/results.js';
import { DISABLED_MESSAGE } from '../src/skills/collaboration/sjt-score.js';
import { resultsRecords, ORDER } from './results-fixture.mjs';

await loadDictionary();
const registry = await loadSkills([...SKILL_MODULES, ...EXAMPLE_MODULES]);
const skills = registry.list();
const five = ORDER.map((id) => registry.get(id));
const data = (() => { const r = resultsRecords(); return { participant: r.participant, sittings: r.sittings, attempts: r.attempts, selfReports: r.selfReports }; })();

/** Every string reachable in a value (objects, arrays, function results excluded). */
function strings(v, out = []) {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out));
  return out;
}
/** Every key in a value, at any depth. */
function keys(v, out = new Set()) {
  if (Array.isArray(v)) v.forEach((x) => keys(x, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { out.add(k); keys(x, out); }
  return out;
}

// Cross-skill ranking and verdict words that results text must never use (audit B-6).
const RANKING = /\b(highest|lowest|weakest|strongest|best skill|worst|ranked|ranking|top skill|most scope)\b/i;

test('every manifest with results is valid, and every task of the five skills says what its results show', () => {
  for (const s of skills) {
    assert.deepEqual(validateManifest(s), [], s.id);
    assert.equal(typeof s.loadResults, 'function', `${s.id}: loadResults`);
    for (const t of s.tasks) assert.ok(t.report && Array.isArray(t.report.indicators), `${s.id}/${t.id}: report`);
  }
});

test('validateManifest rejects a malformed report', () => {
  const base = registry.get('_example');
  const bad = (ind) => validateManifest({ ...base, tasks: [{ ...base.tasks[0], report: { indicators: [ind] } }] });
  assert.ok(bad({ key: 'EX1', label: 'x', kind: 'radar', describe: () => '' }).some((e) => /kind/.test(e)));
  assert.ok(bad({ key: 'EX1', label: 'x', kind: 'proportion' }).some((e) => /describe/.test(e)));
  assert.ok(bad({ key: 'EX1', label: 'x', kind: 'proportion', facet: 'ZZ9', describe: () => '' }).some((e) => /facet/.test(e)));
  assert.ok(bad({ key: 'x', label: 'x', kind: 'ratio', describe: () => '' }).some((e) => /ratio/.test(e)));
  assert.ok(bad({ key: 'x', label: 'x', kind: 'mean', describe: () => '' }).some((e) => /mean/.test(e)));
});

test('every indicator names a field that the task\'s own score() returns', async () => {
  for (const s of skills) {
    for (const t of s.tasks) {
      const content = await t.loadContent();
      const items = itemsFor(content, 'assessment', 'A');
      const result = t.score({ itemResponses: [] }, items);
      const fields = result.score && typeof result.score === 'object' ? Object.keys(result.score) : [];
      for (const ind of t.report.indicators) {
        assert.ok(fields.includes(ind.key), `${s.id}/${t.id}: ${ind.key} is not a score field (${fields.join(', ')})`);
        if (ind.of) assert.ok(fields.includes(ind.of), `${s.id}/${t.id}: ${ind.of}`);
        if (ind.chanceKey) assert.ok(fields.includes(ind.chanceKey), `${s.id}/${t.id}: ${ind.chanceKey}`);
      }
      if (t.report.indicators.length === 0) assert.equal(result.score, null, `${s.id}/${t.id}: a task with no indicators has no score`);
    }
  }
});

test('results content: what each step captures and misses, two or three draft suggestions per facet, linked to practice tasks', async () => {
  for (const s of skills) {
    const content = await loadResultsContent(s);
    assert.deepEqual(validateResultsContent(content, s), [], s.id);
    if (s.selfReport) assert.ok(content.measures[SELF_REPORT_STEP], `${s.id}: self-report measure`);
    for (const x of content.suggestions) {
      if (s.id !== '_example') assert.equal(x.status, 'draft', x.id);
      if (x.practice) assert.ok(s.tasks.some((t) => t.id === x.practice), x.id);
    }
    for (const m of Object.values(content.measures)) assert.equal(m.status, 'draft');
  }
  // Every facet with a task has at least one suggestion linked to practice
  for (const s of five) {
    const content = await loadResultsContent(s);
    for (const f of s.facets) {
      const hasTask = s.tasks.some((t) => t.facets.includes(f.code));
      if (hasTask) assert.ok(content.suggestions.some((x) => x.facet === f.code && x.practice), `${f.code}: practice link`);
    }
  }
  assert.ok(validateResultsContent({ measures: {}, suggestions: [] }, registry.get('critical')).length > 0);
});

test('results text uses no ranking or verdict language', async () => {
  const texts = [...strings(LIMITATIONS), ...REFLECTION_PROMPTS, ...strings(SELF_REPORT_MEASURE)];
  for (const s of skills) {
    const c = await loadResultsContent(s);
    texts.push(...strings(c.measures), ...c.suggestions.map((x) => x.text));
    for (const t of s.tasks) for (const ind of t.report.indicators) texts.push(ind.label, ind.missing || '');
    if (s.resultsNote) texts.push(s.resultsNote.text);
  }
  for (const m of five.map((sk) => skillResults(sk, data, completedAssessments(data, sk)[0]))) {
    for (const t of m.tasks) texts.push(...t.indicators.map((i) => i.sentence), ...t.notes, t.note || '');
  }
  for (const x of texts) assert.doesNotMatch(x, RANKING, x);
});

test('the fixture records are valid', () => {
  for (const r of [data.participant, ...data.sittings, ...data.attempts, ...data.selfReports]) {
    assert.deepEqual(validate(r.type, r).errors, [], `${r.type} ${r.id}`);
  }
});

test('the results model: every task and facet, nothing combined, every facet flagged provisional', async () => {
  for (const s of five) {
    const sittings = completedAssessments(data, s);
    assert.equal(sittings.length, 2, s.id);
    const m = skillResults(s, data, sittings[1], await loadResultsContent(s));
    assert.deepEqual(m.tasks.map((t) => t.id), s.tasks.map((t) => t.id));
    assert.deepEqual(m.facets.map((f) => f.code), s.facets.map((f) => f.code));
    for (const f of m.facets) {
      assert.equal(f.flag, CONFIDENCE_FLAG);
      assert.equal(f.flag.status, 'provisional');
      assert.ok(f.selfView && f.selfView.value >= 1 && f.selfView.value <= 5, `${f.code}: self view`);
      assert.ok(f.suggestions.length >= 2 && f.suggestions.length <= 3);
    }
    // No composite, overall level or ranking anywhere in the model (audit B-6)
    const k = keys(m);
    for (const banned of ['composite', 'overall', 'rank', 'level']) assert.ok(![...k].some((x) => x.toLowerCase() === banned), `${s.id}: ${banned}`);
    // The model has no single skill performance score
    assert.ok(!('score' in m) && !('performance' in m));
    assert.equal(m.sitting.window, 'Programme sitting SEP26-2E (end of programme)');
  }
});

test('unscored tasks show their note, never a value; missing records are reported as missing', () => {
  const co = registry.get('collaboration');
  const m = skillResults(co, data, completedAssessments(data, co)[0]);
  const sjt = m.tasks.find((t) => t.id === 'co-t1');
  assert.equal(sjt.status, 'unscored');
  assert.equal(sjt.note, DISABLED_MESSAGE);
  assert.deepEqual(sjt.indicators, []);
  const co3 = m.facets.find((f) => f.code === 'CO3');
  assert.deepEqual(co3.performance, [], 'CO3 is measured only by the unscored SJT');
  assert.deepEqual(co3.pending.map((p) => p.id), ['co-t1']);

  const cm = registry.get('communication');
  const rw = skillResults(cm, data, completedAssessments(data, cm)[0]).tasks.find((t) => t.id === 'cm-t3');
  assert.equal(rw.status, 'unscored');
  assert.match(rw.note, /Not scored automatically/);

  // Remove one attempt: that task is missing, the others still show
  const ct = registry.get('critical');
  const sitting = completedAssessments(data, ct)[0];
  const less = { ...data, attempts: data.attempts.filter((a) => !(a.sittingId === sitting.id && a.taskId === 'ct-t2')) };
  const res = skillResults(ct, less, sitting);
  assert.equal(res.tasks.find((t) => t.id === 'ct-t2').status, 'missing');
  assert.equal(res.tasks.find((t) => t.id === 'ct-t1').status, 'scored');

  // CU3 has no task: only the student's own view
  const cu = registry.get('curiosity');
  const cu3 = skillResults(cu, data, completedAssessments(data, cu)[0]).facets.find((f) => f.code === 'CU3');
  assert.equal(cu3.hasTask, false);
  assert.equal(cu3.performance.length, 0);
});

test('a null value is shown as missing, never as a default (audit B-5)', () => {
  const ind = registry.get('critical').tasks[2].report.indicators.find((i) => i.key === 'revisionGain');
  const v = indicatorValue(ind, { revisionGain: null });
  assert.equal(v.value, null);
  assert.equal(v.display, null);
  assert.equal(v.scale, null);
  assert.match(v.sentence, /Not enough answers/);
  assert.equal(indicatorValue(ind, null).value, null);
  assert.equal(indicatorValue(ind, { revisionGain: '0.5' }).value, null, 'a string is not a value');
});

test('indicator values: formatting, scales, chance markers and plain sentences', () => {
  const t = (skill, task, key) => registry.get(skill).tasks.find((x) => x.id === task).report.indicators.find((i) => i.key === key);
  const ct2 = indicatorValue(t('critical', 'ct-t2', 'CT2'), { CT2: 0.625 });
  assert.equal(ct2.display, '63%');
  assert.deepEqual(ct2.scale, { min: 0, max: 1 });
  assert.equal(ct2.chance, 0.25);
  assert.match(ct2.sentence, /63%/);
  const gap = indicatorValue(t('curiosity', 'cu-t1', 'gapTargeting'), { gapTargeting: 0.5, gapBaseRate: 0.25 });
  assert.equal(gap.chance, 0.25, 'the base rate is the comparison marker');
  assert.match(gap.sentence, /at random would give about 25%/);
  const flex = indicatorValue(t('creativity', 'cr-t1', 'flexibility'), { flexibility: 6, categoriesAvailable: 12 });
  assert.equal(flex.display, '6 of 12');
  assert.deepEqual(flex.scale, { min: 0, max: 12 });
  const orig = indicatorValue(t('creativity', 'cr-t1', 'originality'), { originality: 1.18 });
  assert.equal(orig.display, '1.2 of 2');
  const over = indicatorValue(t('critical', 'ct-t3', 'overconfidence'), { overconfidence: 0.18 });
  assert.equal(over.display, '+18 points');
  assert.match(over.sentence, /18 points more sure than your accuracy/);
  assert.match(indicatorValue(t('critical', 'ct-t3', 'overconfidence'), { overconfidence: -0.1 }).sentence, /less sure/);
  assert.match(indicatorValue(t('critical', 'ct-t3', 'overconfidence'), { overconfidence: 0.001 }).sentence, /matched/);
  const dec = indicatorValue(t('collaboration', 'co-t2', 'decisionCorrect'), { decisionCorrect: 0, decided: 0 });
  assert.equal(dec.display, '0%', 'S20: the proportion of cases decided correctly');
  assert.match(dec.sentence, /did not reach a decision/);
  assert.match(indicatorValue(t('collaboration', 'co-t2', 'decisionCorrect'), { decisionCorrect: 0.5, decided: 1 }).sentence, /in 50% of the cases/);
  // S20: means across two stimuli are shown to one decimal place.
  const flu = indicatorValue(t('creativity', 'cr-t1', 'fluency'), { fluency: 4.5 });
  assert.equal(flu.display, '4.5');
  assert.match(flu.sentence, /4\.5 different uses per object/);
  assert.equal(indicatorValue(t('creativity', 'cr-t1', 'flexibility'), { flexibility: 5.5, categoriesAvailable: 12 }).display, '5.5 of 12');
  assert.equal(scaleOf({ kind: 'count' }), null);
  assert.equal(scaleOf({ kind: 'binary' }), null);
  assert.equal(displayValue({ kind: 'signed' }, -0.05), '−5 points');
  assert.equal(pct(0.004), '0%');
  assert.equal(points(0.01), '1 point');
  assert.equal(dec1(4), '4');
  assert.equal(dec1(3.666), '3.7');
});

test('profile summary indicators exist for every scored task, and come from the task itself', () => {
  for (const s of five) {
    for (const t of s.tasks) {
      if (t.report.indicators.length === 0) continue;
      assert.ok(t.report.indicators.some((i) => i.summary), `${s.id}/${t.id}: at least one summary indicator`);
    }
    const m = skillResults(s, data, completedAssessments(data, s)[0]);
    for (const t of m.tasks) assert.ok(summaryIndicators(t).every((i) => i.summary));
  }
});

test('sittings are described by mode, window and form', () => {
  const [s1, s2] = completedAssessments(data, registry.get('critical'));
  assert.deepEqual(describeSitting(s1), { mode: 'Assessment sitting', window: 'Programme sitting SEP26-1 (start of programme)', form: `Form ${s1.formId}`, formId: s1.formId });
  assert.notEqual(s1.formId, s2.formId, 'the two windows use different forms');
  assert.equal(describeSitting({ ...s1, programme: null, windowId: 'self' }).window, 'Self-directed');
});

test('progress is available only for skills with two finished assessment sittings', () => {
  assert.deepEqual(progressSkills(data, five).map((s) => s.id), ORDER);
  const one = { ...data, sittings: data.sittings.filter((s) => s.programme.window === 1) };
  assert.deepEqual(progressSkills(one, five), []);
  const unfinished = { ...data, sittings: data.sittings.map((s) => (s.skillId === 'critical' && s.programme.window === 2 ? { ...s, completedAt: null } : s)), attempts: data.attempts.filter((a) => !(a.taskId === 'ct-t4' && data.sittings.find((s) => s.id === a.sittingId).programme.window === 2)) };
  assert.ok(!progressSkills(unfinished, five).some((s) => s.id === 'critical'));
});

test('RCI: the Jacobson and Truax formula', () => {
  // SD 5, reliability 0.8: S_E = 5 * sqrt(0.2) = 2.2361; S_diff = sqrt(2) * S_E = 3.1623
  const rci = reliableChangeIndex({ x1: 10, x2: 16, reliability: 0.8, sd: 5 });
  assert.ok(Math.abs(rci - 6 / Math.sqrt(2 * 25 * 0.2)) < 1e-12);
  assert.ok(Math.abs(rci - 1.8974) < 1e-4);
  assert.equal(reliableChangeIndex({ x1: 16, x2: 10, reliability: 0.8, sd: 5 }), -rci);
  for (const bad of [{ reliability: 1 }, { reliability: -0.1 }, { sd: 0 }, { sd: -1 }, { reliability: 'PLACEHOLDER: reliability' }, { x2: null }]) {
    assert.equal(reliableChangeIndex({ x1: 10, x2: 16, reliability: 0.8, sd: 5, ...bad }), null, JSON.stringify(bad));
  }
});

test('RCI: off by default, placeholders give nothing, and only enabled real parameters give a value', () => {
  assert.equal(RCI_CONFIG.enabled, false);
  assert.equal(RCI_CONFIG.thresholdsRecorded, false);
  assert.equal(changeShown(), false);
  const id = measureId('critical', 'ct-t1', 'CT1');
  assert.equal(id, 'critical.ct-t1.CT1');
  assert.match(parametersFor(id).reliability, /^PLACEHOLDER:/);
  assert.match(parametersFor(id).sd, /^PLACEHOLDER:/);
  assert.equal(changeFor(id, 0.5, 0.9), null);
  const on = { ...RCI_CONFIG, enabled: true, thresholdsRecorded: true };
  assert.equal(changeFor(id, 0.5, 0.9, on), null, 'placeholders still give nothing when enabled');
  assert.equal(changeFor(id, 0.5, 0.9, { ...on, thresholdsRecorded: false, parameters: { [id]: { reliability: 0.8, sd: 0.2 } } }), null, 'thresholds must be recorded');
  const real = changeFor(id, 0.5, 0.9, { ...on, parameters: { [id]: { reliability: 0.8, sd: 0.2 } } });
  assert.ok(real && Math.abs(real.rci - 0.4 / Math.sqrt(2 * 0.04 * 0.2)) < 1e-12);
  assert.equal(real.reliable, true);
  assert.equal(changeFor(id, 0.5, 0.55, { ...on, parameters: { [id]: { reliability: 0.8, sd: 0.2 } } }).reliable, false);
});

test('the RCI flag stays off until docs/VALIDATION-PLAN.md records change thresholds', () => {
  const plan = readFileSync(new URL('../docs/VALIDATION-PLAN.md', import.meta.url), 'utf8');
  const section = plan.split(/^## Change thresholds$/m)[1].split(/^## /m)[0];
  if (/None set/.test(section)) {
    assert.equal(RCI_CONFIG.enabled, false);
    assert.equal(RCI_CONFIG.thresholdsRecorded, false);
  }
});

test('no individual change claims in the results code', () => {
  for (const f of ['src/app/views/progress.js', 'src/app/views/results.js', 'src/app/views/profile.js', 'src/report/render.js', 'src/report/print.js']) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    // No arrows of any kind, and no improvement or decline wording in strings
    assert.doesNotMatch(src, /[←-⇿▲▼⬆⬇]/, `${f}: arrow character`);
    const literals = src.match(/'[^'\n]*'|`[^`\n]*`/g) || [];
    for (const l of literals) assert.doesNotMatch(l, /\b(improved|improvement|declined|got better|got worse|went up|went down)\b/i, `${f}: ${l}`);
  }
});
