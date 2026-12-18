// Coach and programme view (S13): import of many files, deduplication, consent filter, rescoring,
// and the analyses, on files made by the real runner and scorers (tests/cohort-fixture.mjs).

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { cohortFiles } from './cohort-fixture.mjs';
import { emptyCohort, addFiles, removeParticipant, evaluationSet, allParticipants, bundleOf } from '../src/cohort/load.js';
import * as A from '../src/cohort/analysis.js';
import { scoreRows, responseRows, RESPONSE_COLUMNS, SCORE_COLUMNS, SITTING_COLUMNS } from '../src/report/export.js';
import { parseCsvObjects } from '../src/report/csv.js';
import { cronbachAlpha } from '../src/stats/reliability.js';
import { SCORING_VERSION } from '../src/core/version.js';
import { histogram } from '../src/stats/descriptive.js';

let fx;
let cohort;
let report;

before(async () => {
  fx = await cohortFiles({ n: 12 });
  ({ cohort, report } = await addFiles(emptyCohort(), fx.files.map(({ name, text }) => ({ name, text })), { registry: fx.registry }));
});

const consented = () => fx.files.filter((f) => f.consent).map((f) => f.bundle.participantId).sort();

test('many files are read, one participant each, nothing rescored when already current', () => {
  assert.equal(report.files.length, 12);
  assert.ok(report.files.every((f) => f.status === 'read'));
  assert.equal(cohort.participants.size, 12);
  assert.equal(report.rescored, 0);
  const forms = new Set(fx.files.map((f) => f.bundle.records.sitting.find((s) => s.programme.window === 1).formId));
  assert.deepEqual([...forms].sort(), ['A', 'B'], 'the fixture has both form orders');
});

test('a file read twice adds nothing and is reported as a duplicate', async () => {
  const again = await addFiles(cohort, [{ name: 'copy.json', text: fx.files[0].text }], { registry: fx.registry });
  assert.equal(again.report.files[0].status, 'duplicate');
  const p = again.cohort.participants.get(fx.files[0].bundle.participantId);
  const before = cohort.participants.get(fx.files[0].bundle.participantId);
  for (const t of ['sitting', 'taskAttempt', 'selfReport']) assert.equal(p.records[t].length, before.records[t].length);
  assert.equal(cohort.participants.get(fx.files[0].bundle.participantId).files.length, 1, 'the cohort passed in is not changed');
});

test('files that are not exports are refused one by one; the others are read', async () => {
  const res = await addFiles(emptyCohort(), [
    { name: 'notes.txt', text: 'not json' },
    { name: 'other.json', text: JSON.stringify({ format: 'something-else' }) },
    { name: 'newer.json', text: JSON.stringify({ ...fx.files[1].bundle, schemaVersion: 99 }) },
    { name: fx.files[1].name, text: fx.files[1].text },
  ], { registry: fx.registry });
  assert.deepEqual(res.report.files.map((f) => f.status), ['refused', 'refused', 'refused', 'read']);
  assert.match(res.report.files[2].message, /newer/);
  assert.equal(res.cohort.participants.size, 1);
});

test('programme analyses use only participants whose latest file agrees to programme evaluation', async () => {
  assert.deepEqual(evaluationSet(cohort).map((p) => p.pid), consented());
  assert.equal(allParticipants(cohort).length, 12, 'drill-down covers every imported file');
  // A later file from a consenting participant that withdraws consent removes them from analyses.
  const f = fx.files.find((x) => x.consent);
  const later = structuredClone(f.bundle);
  later.exportedAt = '2027-07-01T10:00:00.000Z';
  later.evaluationConsent = false;
  later.records.participant[0].consent.programmeEvaluation = false;
  const res = await addFiles(cohort, [{ name: 'later.json', text: JSON.stringify(later) }], { registry: fx.registry });
  assert.ok(!evaluationSet(res.cohort).some((p) => p.pid === f.bundle.participantId));
  // An older file read afterwards does not bring consent back.
  const res2 = await addFiles(res.cohort, [{ name: 'older.json', text: f.text }], { registry: fx.registry });
  assert.ok(!evaluationSet(res2.cohort).some((p) => p.pid === f.bundle.participantId));
});

test('records of one participant from two files merge by ID; a finished copy replaces an unfinished one', async () => {
  const f = fx.files[0];
  const early = structuredClone(f.bundle);
  early.exportedAt = '2027-06-01T10:00:00.000Z';
  const last = early.records.taskAttempt.at(-1);
  Object.assign(last, { status: 'in-progress', rawScore: null, score: null, completedAt: null, itemResponses: last.itemResponses.slice(0, 1) });
  delete last.coachScorable;
  delete last.unchangedRewrites;
  const s = early.records.sitting.find((x) => x.id === last.sittingId);
  s.completedAt = null;
  const res = await addFiles(emptyCohort(), [{ name: 'early.json', text: JSON.stringify(early) }, { name: 'late.json', text: f.text }], { registry: fx.registry });
  const p = res.cohort.participants.get(f.bundle.participantId);
  assert.equal(res.report.files[1].replaced, 2, 'the attempt and its sitting');
  assert.equal(p.records.taskAttempt.length, f.bundle.records.taskAttempt.length);
  assert.equal(p.records.taskAttempt.find((x) => x.id === last.id).status, 'complete');
  assert.ok(p.records.sitting.find((x) => x.id === s.id).completedAt);
});

test('a different assessment sitting of the same skill in the same window is skipped', async () => {
  const f = fx.files[0];
  const other = structuredClone(f.bundle);
  other.exportedAt = '2027-06-09T10:00:00.000Z';
  const s = other.records.sitting[0];
  const newId = 'S-ZZZZZZZZZZZZZZZZ';
  for (const t of ['taskAttempt', 'selfReport']) for (const r of other.records[t]) if (r.sittingId === s.id) r.sittingId = newId;
  s.id = newId;
  const res = await addFiles(emptyCohort(), [{ name: 'a.json', text: f.text }, { name: 'b.json', text: JSON.stringify(other) }], { registry: fx.registry });
  const skipped = res.report.files[1].skipped;
  assert.ok(skipped.some((x) => x.type === 'sitting' && x.id === newId));
  assert.ok(!res.cohort.participants.get(f.bundle.participantId).records.sitting.some((x) => x.id === newId));
});

test('records from an older scoring version are rescored to the current one, from their raw responses', async () => {
  const old = structuredClone(fx.files[2].bundle);
  for (const t of ['taskAttempt', 'selfReport']) for (const r of old.records[t]) if (r.status === 'complete') { r.scoringVersion = '1.5.0-draft'; if (r.type === 'selfReport') r.score = { skill: 1 }; }
  const res = await addFiles(emptyCohort(), [{ name: 'old.json', text: JSON.stringify(old) }], { registry: fx.registry });
  const p = res.cohort.participants.get(old.participantId);
  assert.ok(res.report.rescored > 0);
  assert.ok([...p.records.taskAttempt, ...p.records.selfReport].every((r) => r.status !== 'complete' || r.scoringVersion === SCORING_VERSION));
  const want = fx.files[2].bundle.records.selfReport.map((r) => r.score);
  assert.deepEqual(p.records.selfReport.map((r) => r.score), want, 'the same scores as the tool stored');
});

test('removing a participant takes them out of every analysis', () => {
  const pid = consented()[0];
  const next = removeParticipant(cohort, pid);
  assert.ok(!next.participants.has(pid));
  assert.ok(cohort.participants.has(pid));
  assert.ok(!A.scoreTable(evaluationSet(next), fx.registry).some((r) => r.participantId === pid));
});

test('completion per skill and mode', () => {
  const ps = evaluationSet(cohort);
  const rows = A.completion(ps, A.skillsOf(fx.registry));
  for (const c of fx.registry.get('critical') ? ['collaboration', 'curiosity', 'critical', 'creativity', 'communication'] : []) {
    const mine = rows.filter((r) => r.skillId === c);
    assert.deepEqual(mine.map((r) => r.group), ['programme-1', 'programme-2']);
    for (const r of mine) {
      assert.equal(r.participants, ps.length);
      assert.equal(r.sittings, ps.length);
      assert.equal(r.complete, ps.length);
      assert.equal(r.stepsComplete, r.stepsStarted);
    }
  }
});

test('the score table holds assessment values of consenting participants only', () => {
  const ps = evaluationSet(cohort);
  const table = A.scoreTable(ps, fx.registry);
  const want = ps.flatMap((p) => scoreRows(bundleOf(p), fx.registry).filter((r) => r.mode === 'assessment'));
  assert.equal(table.length, want.length);
  assert.ok(table.every((r) => consented().includes(r.participantId) && r.evaluationConsent === true));
  assert.deepEqual(A.groupsIn(table), ['programme-1', 'programme-2']);
});

test('distributions: one histogram per measure, counts add up to n', () => {
  const ps = evaluationSet(cohort);
  const table = A.scoreTable(ps, fx.registry);
  const skill = fx.registry.get('critical');
  const ds = A.distributions(table, skill, 'programme-1');
  assert.ok(ds.length > 5);
  assert.ok(!ds.some((d) => /quality/.test(d.measure)), 'quality indicators are summarised elsewhere');
  for (const d of ds.filter((x) => x.hist)) {
    assert.equal(d.hist.counts.reduce((a, b) => a + b, 0) + d.hist.outside, d.n, d.measure);
    assert.equal(d.hist.outside, 0, `${d.measure}: every value within the scale`);
  }
  const sr = ds.find((d) => d.measure === 'self-report.CT1');
  assert.equal(sr.label, 'Self-report: Logical reasoning');
  assert.deepEqual([sr.bins.min, sr.bins.max, sr.bins.bins], [1, 5, 8]);
  assert.equal(sr.n, ps.length);
});

test('bins follow the scale', () => {
  assert.deepEqual(A.binsFor('proportion', [0.2]), { min: 0, max: 1, bins: 10, integer: false });
  assert.deepEqual(A.binsFor('binary', [1]), { min: 0, max: 1, bins: 2, integer: true });
  assert.deepEqual(A.binsFor('mean 0-2', [1]), { min: 0, max: 2, bins: 8, integer: false });
  assert.deepEqual(A.binsFor('count', [2, 5, 3]), { min: 2, max: 6, bins: 4, integer: true });
  assert.deepEqual(histogram([2, 5, 3, 3], A.binsFor('count', [2, 5, 3, 3])).counts, [1, 2, 0, 1]);
  assert.equal(A.binsFor(null, [0.1, 0.5, 0.9, 0.7]).bins, 3); // Sturges: ceil(log2 4 + 1) = 3
});

test('item analysis (S19, D-74): CT-T1 matching-consistent and matching-inconsistent items, other scales none', async () => {
  const ps = evaluationSet(cohort);
  const scales = await A.buildScales(ps, fx.registry);
  const t1 = scales.filter((s) => s.step === 'ct-t1');
  assert.ok(t1.length >= 1);
  for (const s of t1) {
    const a = A.analyseScale(s);
    const flags = s.items.map((it) => it.matching);
    assert.deepEqual(flags.filter((f) => f === true).length, 2, 'two matching-consistent items per form');
    // Recompute the consistent proportion from the matrix.
    let n = 0; let right = 0;
    for (const row of s.matrix) flags.forEach((f, j) => { if (f && (row[j] === 0 || row[j] === 1)) { n += 1; right += row[j]; } });
    assert.equal(a.matching.consistent.responses, n);
    assert.equal(a.matching.consistent.proportion, n ? right / n : null);
  }
  for (const s of scales.filter((x) => x.step !== 'ct-t1')) assert.equal(A.analyseScale(s).matching, null, s.label);
});

test('item analysis: keyed self-report matrices and task correctness, one row per participant per form', async () => {
  const ps = evaluationSet(cohort);
  const scales = await A.buildScales(ps, fx.registry);
  // Self-report scales come one per response-scale arm (S18, D-72); the fixture has both arms.
  const srs = scales.filter((s) => s.skillId === 'critical' && s.step === 'self-report' && s.formId === 'A' && s.facet === 'CT1');
  assert.deepEqual(srs.map((s) => s.responseScale), ['agreement', 'frequency']);
  assert.match(srs[1].label, /, frequency scale$/);
  const takingA = ps.filter((p) => p.records.sitting.some((s) => s.skillId === 'critical' && s.formId === 'A'));
  assert.equal(srs[0].respondents + srs[1].respondents, takingA.length, 'every respondent in exactly one arm');
  const sr = srs.find((s) => s.respondents > 0);
  const armOf = (p) => p.records.selfReport.find((r) => r.skillId === 'critical' && p.records.sitting.some((s) => s.id === r.sittingId && s.formId === 'A')).responseScale;
  const inArm = takingA.filter((p) => armOf(p) === sr.responseScale);
  assert.equal(sr.respondents, inArm.length);
  assert.deepEqual(sr.items.map((i) => i.keying), ['+', '-', '+', '-'], 'set A then set B (D-1)');
  // The matrix is the keyed latest answer: check one cell against the raw response.
  const q0 = inArm[0];
  const qs = q0.records.sitting.find((s) => s.skillId === 'critical' && s.formId === 'A');
  const rec = q0.records.selfReport.find((r) => r.sittingId === qs.id);
  const last = rec.responses.filter((x) => x.itemId === sr.items[1].id).at(-1).response;
  assert.equal(sr.matrix[0][1], 6 - last, 'negatively keyed item reversed');
  const p0 = takingA[0];
  const sitting = p0.records.sitting.find((s) => s.skillId === 'critical' && s.formId === 'A');
  const a = A.analyseScale(sr);
  assert.equal(a.alpha, cronbachAlpha(sr.matrix));
  assert.equal(a.note, A.DESCRIPTIVE_NOTE);
  assert.match(a.note, /^Descriptive, requires n >= PLACEHOLDER/);
  assert.ok(a.ci === null || a.ci.lo <= a.ci.hi);
  assert.deepEqual(A.analyseScale(sr), a, 'seeded bootstrap: the same result every time');
  // Task items: 1 or 0 from itemCorrect, matching rawScore.
  const t2 = scales.find((s) => s.step === 'ct-t2' && s.formId === 'A');
  const att = p0.records.taskAttempt.find((r) => r.sittingId === sitting.id && r.taskId === 'ct-t2');
  assert.equal(t2.matrix[0].reduce((x, y) => x + y, 0), att.rawScore);
  assert.ok(t2.matrix.every((row) => row.every((v) => v === 0 || v === 1)));
  // CT-T3 counts the initial answer only.
  const t3 = scales.find((s) => s.step === 'ct-t3' && s.formId === 'A');
  assert.equal(t3.items.length, 10);
  // Tasks without an item key have no scale.
  assert.ok(!scales.some((s) => ['cr-t1', 'cu-t1', 'cu-t2', 'co-t1', 'co-t2', 'cm-t3'].includes(s.step)));
  // Whole-skill self-report scale.
  assert.ok(scales.some((s) => s.skillId === 'critical' && s.step === 'self-report' && s.facet === null && s.items.length === 16));
});

test('start versus end: paired by participant, split by form order', () => {
  const ps = evaluationSet(cohort);
  const table = A.scoreTable(ps, fx.registry);
  const rows = A.startEnd(table, fx.registry);
  const sr = rows.find((r) => r.skillId === 'critical' && r.measure === 'self-report.skill');
  assert.equal(sr.all.n, ps.length);
  assert.equal(sr.AB.n + sr.BA.n, sr.all.n);
  assert.ok(sr.AB.n > 0 && sr.BA.n > 0);
  // By hand from the table: mean of end minus start.
  const v = (pid, g) => table.find((r) => r.participantId === pid && r.group === g && r.measure === 'self-report.skill' && r.skillId === 'critical').value;
  const d = ps.map((p) => v(p.pid, 'programme-2') - v(p.pid, 'programme-1'));
  assert.ok(Math.abs(sr.all.meanChange - d.reduce((a, b) => a + b, 0) / d.length) < 1e-12);
  assert.ok(sr.all.lo < sr.all.meanChange && sr.all.meanChange < sr.all.hi);
  assert.ok(Math.abs(sr.formEffect - (sr.AB.meanChange - sr.BA.meanChange) / 2) < 1e-12);
  assert.ok(Math.abs(sr.orderAverage - (sr.AB.meanChange + sr.BA.meanChange) / 2) < 1e-12);
  assert.ok(!rows.some((r) => /quality|coachScorable/.test(r.measure)), 'quality indicators and flags are not compared');
  assert.ok(!rows.some((r) => /retrospective/.test(r.measure)), 'end-only measures have no pairs');
});

test('response-quality summary counts flags of complete assessment questionnaires', () => {
  const ps = evaluationSet(cohort);
  const q = A.qualitySummary(ps, A.skillsOf(fx.registry));
  const crit = q.find((x) => x.skillId === 'critical');
  assert.equal(crit.selfReports, ps.length * 2);
  let straight = 0;
  for (const p of ps) for (const r of p.records.selfReport) if (r.skillId === 'critical' && r.quality.straightLining) straight += 1;
  assert.equal(crit.straightLining, straight);
  assert.ok(crit.anyFlag >= crit.straightLining);
});

test('DIF screen: groups from the language question, not shown below the minimum group size', async () => {
  const ps = evaluationSet(cohort);
  const scales = await A.buildScales(ps, fx.registry);
  // Both arms' whole-skill rows together (the same items): the fixture's codes are not seeded, so
  // one arm alone can lack a language group (a test made flaky by the S18 arm split; fixed in S19).
  const arms = scales.filter((s) => s.skillId === 'critical' && s.step === 'self-report' && s.formId === 'A' && s.facet === null);
  const sr = { ...arms[0], matrix: arms.flatMap((s) => s.matrix), groups: arms.flatMap((s) => s.groups) };
  assert.ok(sr.groups.includes('yes') && sr.groups.includes('no'), 'the fixture has both language groups');
  const dif = A.difScreen(sr);
  assert.equal(dif.minN, A.ANALYSIS_CONFIG.difMinGroupN);
  assert.equal(dif.reported, false, 'the fixture is too small');
  assert.ok(dif.items.every((it) => it.difference === null));
  const low = A.difScreen(sr, { ...A.ANALYSIS_CONFIG, difMinGroupN: 1 });
  assert.equal(low.n.no + low.n.yes, sr.groups.filter((g) => g === 'no' || g === 'yes').length);
  assert.ok(low.reported);
  assert.ok(low.items.some((it) => typeof it.difference === 'number'));
  assert.match(dif.note, /^Exploratory/);
});

test('cohort CSV files: the participants\' rows, consenting participants only, the export columns', async () => {
  const ps = evaluationSet(cohort);
  const scores = parseCsvObjects(A.cohortScoresCsv(ps, fx.registry));
  const want = ps.reduce((n, p) => n + scoreRows(bundleOf(p), fx.registry).length, 0);
  assert.equal(scores.length, want);
  assert.deepEqual(Object.keys(scores[0]), [...SCORE_COLUMNS]);
  assert.ok(scores.every((r) => r.evaluationConsent === 'true'));
  assert.deepEqual([...new Set(scores.map((r) => r.participantId))].sort(), consented());
  const responses = parseCsvObjects(await A.cohortResponsesCsv(ps, fx.registry));
  let n = 0;
  for (const p of ps) n += (await responseRows(bundleOf(p), fx.registry)).length;
  assert.equal(responses.length, n);
  assert.deepEqual(Object.keys(responses[0]), [...RESPONSE_COLUMNS]);
  assert.equal(A.cohortFilename(new Date(2027, 5, 8), 'scores'), 'skills5c-cohort-2027-06-08-scores.csv');
});

test('cohort CSV files carry no practice rows (D-49): practice is never evidence', async () => {
  const [p] = evaluationSet(cohort);
  const s = p.records.sitting.find((x) => x.mode === 'assessment');
  const practice = { ...s, id: 'S-PRACTICE-D49', mode: 'practice', windowId: null, programme: null };
  const copy = (list) => list.filter((r) => r.sittingId === s.id).map((r) => ({ ...r, id: `${r.id}-D49`, sittingId: practice.id }));
  const withPractice = {
    ...p,
    records: {
      sitting: [...p.records.sitting, practice],
      taskAttempt: [...p.records.taskAttempt, ...copy(p.records.taskAttempt)],
      selfReport: [...p.records.selfReport, ...copy(p.records.selfReport)],
    },
  };
  const own = await responseRows(bundleOf(withPractice), fx.registry);
  assert.ok(own.some((r) => r.mode === 'practice'), 'the student export keeps practice rows');
  const responses = parseCsvObjects(await A.cohortResponsesCsv([withPractice], fx.registry));
  const scores = parseCsvObjects(A.cohortScoresCsv([withPractice], fx.registry));
  const sittings = parseCsvObjects(A.cohortSittingsCsv([withPractice]));
  for (const rows of [responses, scores, sittings]) {
    assert.ok(rows.length > 0);
    assert.ok(rows.every((r) => r.mode !== 'practice' && r.sittingId !== practice.id));
  }
});

test('cohort sittings.csv (S15): one row per sitting with window, form and language background', () => {
  const ps = evaluationSet(cohort);
  const rows = parseCsvObjects(A.cohortSittingsCsv(ps));
  assert.deepEqual(Object.keys(rows[0]), [...SITTING_COLUMNS]);
  assert.equal(rows.length, ps.reduce((n, p) => n + p.records.sitting.length, 0));
  assert.deepEqual([...new Set(rows.map((r) => r.participantId))].sort(), consented());
  assert.deepEqual([...new Set(rows.map((r) => r.window))].sort(), ['1', '2']);
  for (const f of fx.files.filter((x) => x.consent)) {
    const mine = rows.filter((r) => r.participantId === f.bundle.participantId);
    assert.ok(mine.every((r) => r.englishFirstLanguage === (f.language || '')), 'language only when answered');
    for (const r of mine) {
      const s = f.bundle.records.sitting.find((x) => x.id === r.sittingId);
      assert.equal(r.formId, s.formId);
      assert.equal(r.programmeCode, s.programme.code);
    }
  }
});

test('labels and groups', () => {
  const skill = fx.registry.get('critical');
  assert.equal(A.measureLabel(skill, 'ct-t3.brier'), 'How sure are you? (CT-T3): brier');
  assert.equal(A.measureLabel(skill, 'ct-t2.CT2'), 'Arguments and evidence (CT-T2): Arguments judged correctly');
  assert.equal(A.measureLabel(skill, 'self-report.retrospective.CT3'), 'Self-report, looking back: Calibration and self-correction');
  assert.equal(A.groupLabel('programme-1'), 'Start of programme (window 1)');
  assert.equal(A.groupLabel('programme-3'), 'Programme window 3');
  assert.equal(A.groupOf({ mode: 'practice' }), 'practice');
});

test('the cohort page makes no network calls and stores nothing', async () => {
  for (const f of ['src/cohort/main.js', 'src/cohort/load.js', 'src/cohort/analysis.js']) {
    const src = await readFile(new URL(`../${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB/, f);
  }
  const page = await readFile(new URL('../cohort.html', import.meta.url), 'utf8');
  assert.match(page, /^<!DOCTYPE html>\n<html lang="en-GB">\n<head>\n<meta charset="utf-8">/);
});
