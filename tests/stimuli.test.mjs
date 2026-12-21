// Two stimuli per form (S20; audit/PSYCHOMETRIC-REVIEW.md P-3): the shared helpers
// (src/skills/common/stimuli.js), the runner's stimulus order and per-stimulus timers, the four
// scorers (each stimulus scored on its own, the task score the mean), and records from before S20,
// which must rescore unchanged on their own one-stimulus forms.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryAdapter } from '../src/core/store.js';
import { validate } from '../src/core/schema.js';
import { SCORING_VERSION } from '../src/core/version.js';
import { loadSkills, SKILL_MODULES, stepsFor } from '../src/skills/registry.js';
import { runStep, totalTiming } from '../src/skills/runner.js';
import { rescoreRecord } from '../src/report/rescore.js';
import { loadDictionary } from '../src/skills/creativity/text.js';
import { drawStimulusOrder, resumeOrder, orderItems, stimuliScored, meanOf, meanScores, multiStimulusScore } from '../src/skills/common/stimuli.js';
import * as ideas from '../src/skills/creativity/ideas-score.js';
import * as questions from '../src/skills/curiosity/questions-score.js';
import * as team from '../src/skills/collaboration/team-model.js';
import * as fx from './fixtures.mjs';

await loadDictionary();
const registry = await loadSkills(SKILL_MODULES);
const tick = () => new Promise((r) => setTimeout(r, 0));
const MULTI = [['creativity', 'cr-t1'], ['creativity', 'cr-t2'], ['curiosity', 'cu-t2'], ['collaboration', 'co-t2']];
const taskOf = (skillId, taskId) => registry.get(skillId).tasks.find((t) => t.id === taskId);

// ------------------------------------------------------------------ helpers

test('the stimulus order is a seeded shuffle: the same for a seed, about half each way over seeds', () => {
  const items = [{ id: 'X-01' }, { id: 'X-02' }];
  assert.deepEqual(drawStimulusOrder(items, 1234), drawStimulusOrder(items, 1234));
  let first = 0;
  const N = 2000;
  for (let s = 0; s < N; s += 1) if (drawStimulusOrder(items, s)[0] === 'X-01') first += 1;
  // Binomial(2000, 0.5): sd 22.4; 4 sd either side.
  assert.ok(Math.abs(first - N / 2) < 90, `X-01 first in ${first} of ${N}`);
  assert.deepEqual([...drawStimulusOrder(items, 7)].sort(), ['X-01', 'X-02']);
});

test('a resumed attempt from before S20 keeps the stimulus it answered first', () => {
  const items = [{ id: 'X-01' }, { id: 'X-02' }];
  for (let s = 0; s < 20; s += 1) {
    assert.deepEqual(resumeOrder(items, [{ itemId: 'X-02' }, { itemId: 'X-02' }], s), ['X-02', 'X-01']);
    assert.deepEqual(resumeOrder(items, [{ itemId: 'X-01' }], s), ['X-01', 'X-02']);
  }
  assert.deepEqual(resumeOrder(items, [], 3), drawStimulusOrder(items, 3));
});

test('orderItems, stimuliScored, meanOf and meanScores', () => {
  const form = [{ id: 'X-01' }, { id: 'X-02' }];
  assert.deepEqual(orderItems(form, ['X-02', 'X-01']).map((i) => i.id), ['X-02', 'X-01']);
  assert.deepEqual(orderItems(form, ['X-02', 'Y-99']).map((i) => i.id), ['X-02', 'X-01'], 'unknown IDs skipped, missing items follow');
  assert.deepEqual(orderItems(form, undefined).map((i) => i.id), ['X-01', 'X-02']);
  // With an order: every stimulus in it, answered or not.
  assert.deepEqual(stimuliScored({ stimulusOrder: ['X-02', 'X-01'], itemResponses: [] }, form).map((i) => i.id), ['X-02', 'X-01']);
  // Without (before S20, and practice): the answered stimuli, else the first item.
  assert.deepEqual(stimuliScored({ itemResponses: [{ itemId: 'X-02', response: 1 }] }, form).map((i) => i.id), ['X-02']);
  assert.deepEqual(stimuliScored({ itemResponses: [] }, form).map((i) => i.id), ['X-01']);
  assert.deepEqual(stimuliScored({ itemResponses: [{ itemId: 'X-02', response: 'bad' }] }, form, (r) => typeof r === 'number').map((i) => i.id), ['X-01']);
  assert.equal(meanOf([1, null, 4]), 2.5);
  assert.equal(meanOf([null, undefined]), null);
  assert.deepEqual(meanScores([{ a: 1, b: null, c: 3 }, { a: 2, b: null, d: 5 }]), { a: 1.5, b: null, c: 3, d: 5 });
  assert.equal(meanScores([null, null]), null);
  // The mean of one value is that value, exactly.
  const one = { fluency: 7, originality: 1.2857142857142858, ratio: 1 / 3 };
  assert.deepEqual(meanScores([one]), one);
});

test('multiStimulusScore: per-stimulus scores in the order shown, the task score their mean', () => {
  const scoreOne = (item, responses) => ({ rawScore: responses.length, score: { n: responses.length, half: responses.length ? 0.5 : null } });
  const f = multiStimulusScore(scoreOne);
  const form = [{ id: 'X-01' }, { id: 'X-02' }];
  const r = (itemId) => ({ itemId, response: 1 });
  const out = f({ stimulusOrder: ['X-02', 'X-01'], itemResponses: [r('X-01'), r('X-01'), r('X-01'), r('X-02')] }, form);
  assert.deepEqual(out.stimulusScores, [
    { itemId: 'X-02', position: 1, rawScore: 1, score: { n: 1, half: 0.5 } },
    { itemId: 'X-01', position: 2, rawScore: 3, score: { n: 3, half: 0.5 } },
  ]);
  assert.equal(out.rawScore, 2);
  assert.deepEqual(out.score, { n: 2, half: 0.5 });
  // A stimulus with no response is still scored (on nothing), so the mean is over both.
  const empty = f({ stimulusOrder: ['X-01', 'X-02'], itemResponses: [r('X-01'), r('X-01')] }, form);
  assert.deepEqual(empty.score, { n: 1, half: 0.5 }, 'half: null on X-02 is left out of the mean');
  // No order: no stimulusScores, and the one answered stimulus scores as itself.
  const old = f({ itemResponses: [r('X-01'), r('X-01')] }, form);
  assert.equal('stimulusScores' in old, false);
  assert.deepEqual(old, { rawScore: 2, score: { n: 2, half: 0.5 } });
});

test('totalTiming sums the per-stimulus logs', () => {
  const a = { limitMs: 120000, multiplier: 1.5, extendedMs: 60000, pausedMs: 1000, expired: false };
  const b = { limitMs: 120000, multiplier: 1.5, extendedMs: 0, pausedMs: 500, expired: true };
  assert.deepEqual(totalTiming([a, b]), { limitMs: 120000, multiplier: 1.5, extendedMs: 60000, pausedMs: 1500, expired: true });
});

// ------------------------------------------------------------------ the four tasks

test('the four tasks are multi-stimulus; every other task is not', () => {
  for (const skill of registry.list()) {
    for (const t of skill.tasks) assert.equal(Boolean(t.multiStimulus), MULTI.some(([s, id]) => s === skill.id && id === t.id), `${skill.id}/${t.id}`);
  }
});

/** Scripted responses for one stimulus of each task. */
function scriptFor(taskId, item, k) {
  const r = (response) => ({ itemId: item.id, response });
  if (taskId === 'co-t2') {
    const own = item.facts.filter((f) => f.heldBy === team.YOU);
    return [
      ...own.slice(0, k + 1).map((f) => r({ kind: 'share', fact: f.id })),
      ...item.teammates.slice(0, k + 1).map((t) => r({ kind: 'ask', teammate: t.id, option: item.options[k % 3].id })),
      r({ kind: 'propose', option: k ? team.bestOption(item) : item.options.find((o) => o.id !== team.bestOption(item)).id }),
      r({ kind: 'finish' }),
    ];
  }
  const lines = item.norms ? item.norms.slice(0, 3 + 2 * k).map((e) => e.example)
    : ['Why did it change?', 'When did it start?', 'How do people decide?', 'What would happen if it stopped?', 'Who noticed first?'].slice(0, 3 + k);
  return [r({ lines: lines.slice(0, 1), final: false, elapsedMs: 1000 }), r({ lines, final: true, elapsedMs: 120000 })];
}

const scoreOneOf = { 'cr-t1': ideas.scoreStimulus, 'cr-t2': ideas.scoreStimulus, 'cu-t2': questions.scoreStimulus, 'co-t2': team.scoreCase };

for (const [skillId, taskId] of MULTI) {
  test(`${taskId}: the runner stores the order, a score per stimulus, and the mean as the task score`, async () => {
    const skill = registry.get(skillId);
    const step = stepsFor(skill, 'assessment').find((s) => s.id === taskId);
    const content = await step.def.loadContent();
    for (const formId of ['A', 'B']) {
      for (const seed of [1, 2, 3, 4]) {
        let shown = null;
        const mount = (el, ctx) => {
          shown = ctx.items.map((it) => it.id);
          ctx.items.forEach((item, k) => { for (const x of scriptFor(taskId, item, k)) ctx.record({ ...x, shownAt: ctx.now() }); });
          ctx.complete();
        };
        const store = new MemoryAdapter();
        const sitting = fx.sitting({ skillId, formId, seed });
        const rec = await runStep({ skill, step: { ...step, def: { ...step.def, mount } }, sitting, store, el: null }).done;
        assert.deepEqual(validate('taskAttempt', rec).errors, [], `${taskId} ${formId} ${seed}`);
        const form = formId === 'A' ? content.formA : content.formB;
        assert.deepEqual(rec.stimulusOrder, shown, 'ctx.items are in the stored order');
        assert.deepEqual([...shown].sort(), form.map((i) => i.id).sort(), 'both stimuli of the form');
        // Each stimulus scored on its own responses, by the one-stimulus rules.
        const per = shown.map((id, i) => {
          const item = form.find((it) => it.id === id);
          const r = scoreOneOf[taskId](item, rec.itemResponses.filter((x) => x.itemId === id));
          return { itemId: id, position: i + 1, rawScore: r.rawScore, score: r.score };
        });
        assert.deepEqual(rec.stimulusScores, per);
        for (const key of Object.keys(rec.score)) {
          const vals = per.map((p) => p.score[key]).filter((v) => typeof v === 'number');
          assert.equal(rec.score[key], vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null, `${taskId} ${key}`);
        }
        assert.equal(rec.rawScore, (per[0].rawScore + per[1].rawScore) / 2);
        // A rescore of a new record changes nothing.
        const again = await rescoreRecord(rec, { sitting, skill });
        assert.equal(again.changed, false);
      }
    }
  });

  test(`${taskId}: a record from before S20 (one stimulus) rescores unchanged under the two-stimulus form`, async () => {
    const skill = registry.get(skillId);
    const step = stepsFor(skill, 'assessment').find((s) => s.id === taskId);
    const content = await step.def.loadContent();
    for (const formId of ['A', 'B']) {
      const form = formId === 'A' ? content.formA : content.formB;
      // The S19 runner: a one-stimulus form and no stimulus order.
      const oldContent = { ...content, formA: content.formA.slice(0, 1), formB: content.formB.slice(0, 1) };
      const mount = (el, ctx) => {
        assert.equal(ctx.items.length, 1);
        for (const x of scriptFor(taskId, ctx.items[0], 1)) ctx.record({ ...x, shownAt: ctx.now() });
        ctx.complete();
      };
      const def = { ...step.def, multiStimulus: false, loadContent: async () => oldContent, mount };
      const sitting = fx.sitting({ skillId, formId, seed: 11 });
      const old = await runStep({ skill, step: { ...step, def }, sitting, store: new MemoryAdapter(), el: null }).done;
      assert.equal('stimulusOrder' in old, false);
      assert.equal('stimulusScores' in old, false);
      // The S8 to S19 rules, from the functions this build keeps: the answered stimulus alone.
      const legacy = taskId === 'co-t2'
        ? team.scoreCase(form[0], old.itemResponses)
        : (() => {
          const lib = taskId === 'cu-t2' ? questions : ideas;
          const { item, lines } = lib.latestFor(old.itemResponses, form);
          const s = taskId === 'cu-t2' ? lib.indicators(lib.analyse(lines, item)) : lib.indicators(lib.analyse(lines, item), item);
          return { rawScore: taskId === 'cu-t2' ? s.questions : s.fluency, score: s };
        })();
      assert.deepEqual({ rawScore: old.rawScore, score: old.score }, legacy);
      const pre = { ...old, scoringVersion: '1.9.0-draft' };
      const res = await rescoreRecord(pre, { sitting, skill });
      assert.equal(res.changed, false, `${taskId} ${formId}: same scores under ${SCORING_VERSION}`);
      assert.deepEqual({ ...res.record, scoringVersion: pre.scoringVersion }, pre, 'nothing else changes');
      assert.equal(res.record.scoringVersion, SCORING_VERSION);
    }
  });
}

// ------------------------------------------------------------------ per-stimulus timers

/** A timed two-stimulus task driven step by step, as the timed list drives it. */
function timedSkill() {
  const handle = {};
  const skill = {
    id: 'fake', label: 'Fake', accentToken: '--accent-8', facets: [{ code: 'FK1', label: 'F' }], selfReport: null,
    tasks: [{
      id: 't1', label: 'Task', type: 'idea-list', estMinutes: 1, facets: ['FK1'], multiStimulus: true,
      loadContent: async () => ({ formA: [{ id: 'FA1', status: 'draft' }, { id: 'FA2', status: 'draft' }], formB: [{ id: 'FB1', status: 'draft' }, { id: 'FB2', status: 'draft' }], practice: [{ id: 'FP1', status: 'draft' }] }),
      mount: (el, ctx) => { handle.ctx = ctx; },
      score: multiStimulusScore((item, rs) => ({ rawScore: rs.length, score: { n: rs.length } })),
    }],
  };
  return { skill, step: { kind: 'task', id: 't1', def: skill.tasks[0] }, handle };
}

test('a timer per stimulus: each log kept in timings, timing totals them, and a resume restores the right timer', async () => {
  const store = new MemoryAdapter();
  let t = 1_700_000_000_000;
  const now = () => t;
  const sitting = fx.sitting({ skillId: 'fake' });
  const a = timedSkill();
  const run = runStep({ skill: a.skill, step: a.step, sitting, store, el: null, now, multiplier: 1.5 });
  await tick();
  await tick();
  const ctx = a.handle.ctx;
  const [first, second] = ctx.items.map((i) => i.id);
  // Stimulus 1: start, 1 minute added, expires.
  const t1 = ctx.createTimer(120_000, { key: first });
  t1.start();
  t += 30_000;
  t1.extend(60_000);
  await ctx.record({ itemId: first, response: 'line', shownAt: t });
  let [saved] = await store.list('taskAttempt');
  assert.equal(saved.timerSnapshot.key, first);
  t += 300_000;
  t1.tick();
  assert.equal(t1.state, 'expired');
  ctx.endTimer();
  await ctx.record({ itemId: first, response: 'final', shownAt: t });
  [saved] = await store.list('taskAttempt');
  assert.equal(saved.timerSnapshot, undefined, 'no timer between stimuli');
  assert.deepEqual(saved.timings, [{ itemId: first, limitMs: 120_000, multiplier: 1.5, extendedMs: 60_000, pausedMs: 0, expired: true }]);
  // Stimulus 2: start, 20 s, leave.
  const t2 = ctx.createTimer(120_000, { key: second });
  assert.equal(t2.state, 'idle', 'the first stimulus\'s timer is not restored for the second');
  t2.start();
  t += 20_000;
  await ctx.record({ itemId: second, response: 'line', shownAt: t });
  await run.cancel();
  [saved] = await store.list('taskAttempt');
  assert.equal(saved.timerSnapshot.key, second);
  assert.deepEqual(validate('taskAttempt', saved).errors, []);

  // Resume: the second stimulus's timer comes back paused, with its time left.
  t += 60_000;
  const b = timedSkill();
  const resumed = runStep({ skill: b.skill, step: b.step, sitting, store, el: null, now, existing: saved });
  await tick();
  await tick();
  const c2 = b.handle.ctx;
  assert.deepEqual(c2.items.map((i) => i.id), [first, second], 'the stored order is kept');
  const t2b = c2.createTimer(120_000, { key: second });
  assert.equal(t2b.state, 'paused');
  assert.equal(t2b.remainingMs(), 180_000 - 20_000);
  t2b.resume();
  t += 10_000;
  c2.endTimer();
  await c2.record({ itemId: second, response: 'final', shownAt: t });
  c2.complete();
  const done = await resumed.done;
  assert.equal(done.timerSnapshot, undefined);
  assert.equal(done.timings.length, 2);
  assert.deepEqual(done.timings.map((x) => x.itemId), [first, second]);
  assert.deepEqual(done.timing, totalTiming(done.timings));
  assert.equal(done.timing.expired, true);
  assert.equal(done.timing.extendedMs, 60_000);
  assert.equal(done.timing.pausedMs, 60_000, 'the time away from the second stimulus');
  assert.deepEqual(done.stimulusScores.map((x) => [x.itemId, x.rawScore]), [[first, 2], [second, 2]]);
  assert.deepEqual(validate('taskAttempt', done).errors, []);
});

test('a snapshot saved before S20 (no key) is restored for the first stimulus only', async () => {
  const store = new MemoryAdapter();
  let t = 1_700_000_000_000;
  const now = () => t;
  const sitting = fx.sitting({ skillId: 'fake' });
  // An in-progress record from before S20: one response, an unkeyed paused timer, no order.
  const existing = {
    ...fx.attempt({ skillId: 'fake', taskId: 't1', sittingId: sitting.id }),
    status: 'in-progress', rawScore: null, score: null, completedAt: null,
    itemResponses: [{ itemId: 'FA2', response: 'line', rtMs: 1, shownAt: new Date(t).toISOString() }],
    timerSnapshot: { limitMs: 180_000, multiplier: 1, state: 'paused', endAt: null, remainingMs: 50_000, extendedMs: 0, pausedMs: 0, pausedAt: t, startedAt: t - 130_000 },
    startedAt: new Date(t - 130_000).toISOString(), updatedAt: new Date(t).toISOString(),
  };
  delete existing.timing;
  delete existing.activeMs;
  const a = timedSkill();
  runStep({ skill: a.skill, step: a.step, sitting, store, el: null, now, existing });
  await tick();
  await tick();
  const ctx = a.handle.ctx;
  assert.deepEqual(ctx.items.map((i) => i.id), ['FA2', 'FA1'], 'the stimulus already answered comes first');
  assert.equal(ctx.createTimer(120_000, { key: 'FA2' }).remainingMs(), 50_000, 'its saved timer, with its own 3-minute limit');
  ctx.endTimer();
  assert.equal(ctx.createTimer(120_000, { key: 'FA1' }).state, 'idle');
});
