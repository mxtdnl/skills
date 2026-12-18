// S16 (D-69 options a and b, decided by the owner 2026-12-18): explanations that disclose a
// scoring rule are withheld from students in an evaluation cohort, and come back once the end
// sitting is complete. The cohort rule itself is tested in tests/progress.test.mjs; this file
// tests what the results model withholds and that the task components honour the flag.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadSkills, SKILL_MODULES } from '../src/skills/registry.js';
import { skillResults, completedAssessments } from '../src/report/model.js';
import { loadResultsContent } from '../src/report/collect.js';
import { evaluationCohort } from '../src/app/progress.js';
import { WITHHELD, shown } from '../content/common/withheld.js';
import { resultsRecords } from './results-fixture.mjs';

const registry = await loadSkills(SKILL_MODULES);
const skills = registry.list();
const records = resultsRecords();
const all = { participant: records.participant, sittings: records.sittings, attempts: records.attempts, selfReports: records.selfReports };
const startOnly = (() => {
  const keep = new Set(records.sittings.filter((s) => s.programme.window === 1).map((s) => s.id));
  return { participant: records.participant, sittings: records.sittings.filter((s) => keep.has(s.id)), attempts: records.attempts.filter((a) => keep.has(a.sittingId)), selfReports: records.selfReports.filter((r) => keep.has(r.sittingId)) };
})();
const getSkill = (id) => registry.get(id);

/** Every suggestion and measure note withheld, with the reason recorded in the content (S16 audit). */
const WITHHELD_SUGGESTIONS = ['CO-DEV-01', 'CO-DEV-02', 'CU-DEV-04', 'CU-DEV-05', 'CT-DEV-01', 'CT-DEV-02', 'CT-DEV-03', 'CT-DEV-07', 'CT-DEV-08', 'CR-DEV-03', 'CR-DEV-04', 'CR-DEV-05'];
const WITHHELD_MEASURES = ['co-t2', 'cu-t1', 'cu-t2', 'ct-t1', 'ct-t3', 'cr-t1', 'cr-t2'];

/** Text that states a scoring rule, which must never reach a student in an evaluation cohort. */
const RULE_TEXT = [
  /when you asked them/i, /ask each person what they know/i, /counts as one of your gaps/i, /start with "why" or "what if"/i,
  /"if" part holds/i, /kinds the task looks for/i, /rarely given/i, /marker word/i, /towards what the evidence showed/i,
  // S19 (D-73): the kinds of evidence in CT-T3.
  /did not bear on the answer/i, /pointed towards the wrong answer/i, /irrelevant or misleading information/i, /About the new information/i, /irrelevant or misleading\./i,
  /a particular teammate about a particular option/i, /little known to you and interesting to you/i,
];

function texts(model) {
  const out = [];
  if (model.resultsNote) out.push(model.resultsNote.text);
  for (const t of model.tasks) out.push(...t.indicators.map((i) => i.sentence), ...t.indicators.map((i) => i.label), ...t.notes, t.note || '');
  for (const m of Object.values(model.measures)) out.push(m.captures, m.misses);
  for (const f of model.facets) out.push(...f.suggestions.map((s) => s.text));
  return out;
}

test('the fixture: start sitting only is an evaluation cohort; start and complete E sitting is not', () => {
  assert.equal(evaluationCohort(startOnly, getSkill).inCohort, true);
  assert.equal(evaluationCohort(all, getSkill).inCohort, false);
});

test('content: exactly the audited suggestions and measure notes carry a reason for withholding', async () => {
  const marked = [];
  const measures = [];
  for (const s of skills) {
    const c = await loadResultsContent(s);
    for (const x of c.suggestions) if (x.discloses) { marked.push(x.id); assert.ok(x.discloses.length > 20, `${x.id}: a real reason`); }
    for (const [id, m] of Object.entries(c.measures)) if (m.discloses) measures.push(id);
  }
  assert.deepEqual(marked.sort(), WITHHELD_SUGGESTIONS.slice().sort());
  assert.deepEqual(measures.sort(), WITHHELD_MEASURES.slice().sort());
});

test('in an evaluation cohort, no results text states a scoring rule; scores are unchanged', async () => {
  for (const skill of skills) {
    const sitting = completedAssessments(startOnly, skill).at(-1);
    const content = await loadResultsContent(skill);
    const open = skillResults(skill, startOnly, sitting, content);
    const gated = skillResults(skill, startOnly, sitting, content, { withhold: true });
    for (const x of texts(gated)) for (const re of RULE_TEXT) assert.doesNotMatch(x, re, `${skill.id}: ${x}`);
    for (const s of gated.facets.flatMap((f) => f.suggestions)) assert.ok(!WITHHELD_SUGGESTIONS.includes(s.id), s.id);
    assert.deepEqual(gated.tasks.map((t) => t.indicators.map((i) => [i.key, i.value, i.display])), open.tasks.map((t) => t.indicators.map((i) => [i.key, i.value, i.display])), 'values never change');
    assert.deepEqual(gated.selfReport, open.selfReport);
    for (const t of gated.tasks.filter((x) => x.status === 'scored' && x.notes.length)) {
      assert.ok(t.notes.every((n) => !n.startsWith('PLACEHOLDER')), 'the prefix is not shown');
    }
  }
});

test('outside a cohort, every rule note, sentence and suggestion is shown as before', async () => {
  const shownTexts = [];
  for (const skill of skills) {
    const sitting = completedAssessments(all, skill).at(-1);
    const model = skillResults(skill, all, sitting, await loadResultsContent(skill), { withhold: false });
    assert.equal(model.withheld, false);
    shownTexts.push(...texts(model));
    for (const f of model.facets) assert.equal(f.withheld, 0);
  }
  const joined = shownTexts.join('\n');
  for (const re of [/when you asked them/i, /counts as one of your gaps/i, /ask each person what they know/i, /"if" part holds/i]) assert.match(joined, re);
});

test('CO-T2: the teammates rule note is replaced by the neutral note; CO-DEV-01 and 02 are withheld', async () => {
  const co = registry.get('collaboration');
  const sitting = completedAssessments(startOnly, co).at(-1);
  const model = skillResults(co, startOnly, sitting, await loadResultsContent(co), { withhold: true });
  const t2 = model.tasks.find((t) => t.id === 'co-t2');
  assert.ok(t2.notes.includes(shown(WITHHELD.note)));
  assert.equal(t2.gated, true);
  const co1 = model.facets.find((f) => f.code === 'CO1');
  assert.deepEqual(co1.suggestions.map((s) => s.id), ['CO-DEV-03']);
  assert.equal(co1.withheld, 2);
  assert.equal(model.withheld, true);
  assert.equal(model.measures['co-t2'].gated, true);
  assert.doesNotMatch(model.measures['co-t2'].captures, /^PLACEHOLDER/);
});

test('CT-T3 (S19): the labels that name the kinds of evidence give way to neutral labels in an evaluation cohort', async () => {
  const skill = skills.find((x) => x.id === 'critical');
  const sitting = completedAssessments(startOnly, skill).at(-1);
  const content = await loadResultsContent(skill);
  const t3 = (m) => m.tasks.find((t) => t.id === 'ct-t3').indicators;
  const open = t3(skillResults(skill, startOnly, sitting, content));
  const gated = t3(skillResults(skill, startOnly, sitting, content, { withhold: true }));
  const def = skill.tasks.find((t) => t.id === 'ct-t3').report.indicators;
  for (const key of ['revisionGainNonDiagnostic', 'revisionGainMisleading', 'appropriateNonRevision']) {
    const d = def.find((i) => i.key === key);
    assert.match(d.gatedLabel, /^PLACEHOLDER: /, key);
    assert.equal(gated.find((i) => i.key === key).label, shown(d.gatedLabel), key);
    assert.equal(open.find((i) => i.key === key).label, d.label, key);
  }
});

test('every neutral string is marked PLACEHOLDER for Hult review and shown without the prefix', async () => {
  for (const v of Object.values(WITHHELD)) {
    assert.match(v, /^PLACEHOLDER: /);
    assert.doesNotMatch(shown(v), /PLACEHOLDER/);
    for (const re of RULE_TEXT) assert.doesNotMatch(v, re);
  }
  for (const s of skills) {
    const c = await loadResultsContent(s);
    for (const m of Object.values(c.measures)) if (m.neutral) for (const v of Object.values(m.neutral)) assert.match(v, /^PLACEHOLDER: /);
  }
});

test('the practice components check ctx.withholdRules (CT-T1, CT-T3, CR-T1/CR-T2, CU-T2, CO-T2)', () => {
  for (const f of ['critical/selection.js', 'critical/calibration.js', 'creativity/ideas.js', 'curiosity/questions.js', 'collaboration/team.js']) {
    const src = readFileSync(new URL(`../src/skills/${f}`, import.meta.url), 'utf8');
    assert.match(src, /withholdRules/, f);
    assert.match(src, /content\/common\/withheld\.js/, f);
  }
});
