// Collaboration tasks (S10b): content rules (SJT keys are placeholders, parallel forms, cases are
// hidden profiles), SJT scoring disabled while keys are placeholders and correct once keys exist,
// the scripted teammates (unshared facts only when asked; the team accepts only the best option on
// what has been discussed), the adversarial patterns from the S10b prompt, the runner, and no
// trace of the legacy Public Goods Game (audit A-5, F-1; audit/BUILD-PLAN.md S10b).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { validateContent, validateManifest, stepsFor } from '../src/skills/registry.js';
import { runStep } from '../src/skills/runner.js';
import { createRng } from '../src/core/rng.js';
import { MemoryAdapter } from '../src/core/store.js';
import { validate } from '../src/core/schema.js';
import { SCORING_VERSION } from '../src/core/version.js';
import collaboration from '../src/skills/collaboration/index.js';
import * as sjt from '../src/skills/collaboration/sjt-score.js';
import * as team from '../src/skills/collaboration/team-model.js';
import * as t1 from '../content/collaboration/co-t1.js';
import * as t2 from '../content/collaboration/co-t2.js';
import * as sr from '../content/collaboration/self-report.js';
import * as fx from './fixtures.mjs';

const FORMS = ['formA', 'formB'];
const CASES = [...t2.formA, ...t2.formB, ...t2.practice];
const CURLY = /[‘’“”]/;
const words = (s) => s.trim().split(/\s+/).length;
const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) < tol, `${msg}: ${a.toFixed(4)} not within ${tol} of ${b}`);

/** A copy of a form with numeric keys, for testing the formula (no such keys exist in content). */
const keyed = (form, keys) => form.map((it, i) => ({ ...it, options: it.options.map((o, j) => ({ ...o, key: keys(i, j) })) }));
const rate = (itemId, ratings) => ({ itemId, response: { ratings, order: [0, 1, 2, 3] } });

const act = (item, response) => ({ itemId: item.id, response });
const share = (item, fact) => act(item, { kind: 'share', fact });
const ask = (item, teammate, option) => act(item, { kind: 'ask', teammate, option });
const propose = (item, option) => act(item, { kind: 'propose', option });
const scoreOf = (item, responses) => team.score({ itemResponses: responses }, [item]).score;

/** Share every fact you hold (common ones too), in content order. */
const shareAll = (item) => team.factsOf(item, team.YOU).map((f) => share(item, f.id));
/** Ask every teammate about every option, repeating each pair until they have nothing more. */
function askAll(item) {
  const out = [];
  for (const t of item.teammates) {
    for (const o of item.options) {
      const n = item.facts.filter((f) => f.heldBy === t.id && f.option === o.id).length;
      for (let k = 0; k <= n; k++) out.push(ask(item, t.id, o.id));
    }
  }
  return out;
}
/** Propose options in content order until the team agrees. */
function proposeUntilAgreed(item, before) {
  const out = before.slice();
  for (const o of item.options) {
    out.push(propose(item, o.id));
    if (team.replay(item, out).finished) break;
  }
  return out;
}

// ------------------------------------------------------------------ manifest and pools

test('the collaboration manifest has the self-report and two tasks: CO-T1 on CO1 to CO3, CO-T2 on CO1', () => {
  assert.deepEqual(validateManifest(collaboration), []);
  assert.deepEqual(collaboration.tasks.map((t) => [t.id, t.facets]), [['co-t1', ['CO1', 'CO2', 'CO3']], ['co-t2', ['CO1']]]);
  assert.deepEqual(stepsFor(collaboration, 'assessment').map((s) => s.id), ['self-report', 'co-t1', 'co-t2']);
  assert.deepEqual(stepsFor(collaboration, 'practice').map((s) => s.id), ['co-t1', 'co-t2']);
});

test('every content module is valid, every item is draft, IDs follow the pattern and are not shared', async () => {
  const seen = new Set([...sr.formA, ...sr.formB, ...sr.retrospective].map((it) => it.id));
  for (const task of collaboration.tasks) {
    const content = await task.loadContent();
    assert.deepEqual(validateContent(content), [], task.id);
    for (const pool of ['formA', 'formB', 'practice']) {
      assert.ok(content[pool].length > 0, `${task.id} ${pool}`);
      for (const it of content[pool]) {
        assert.equal(it.status, 'draft', it.id);
        assert.match(it.id, new RegExp(`^CO-${task.id.slice(3).toUpperCase()}-${pool === 'practice' ? 'P' : pool.slice(-1)}\\d\\d$`), it.id);
        assert.ok(!seen.has(it.id), `${it.id} used twice`);
        seen.add(it.id);
        assert.ok(!CURLY.test(JSON.stringify(it)), `${it.id}: straight quotes only`);
      }
    }
  }
});

// ------------------------------------------------------------------ CO-T1 content

test('CO-T1: 10 situations per form and 3 in practice, each with 4 responses; forms parallel in facet and setting', () => {
  assert.equal(t1.formA.length, 10);
  assert.equal(t1.formB.length, 10);
  assert.equal(t1.practice.length, 3);
  for (const it of [...t1.formA, ...t1.formB, ...t1.practice]) {
    assert.equal(it.options.length, 4, it.id);
    assert.ok(['CO1', 'CO2', 'CO3'].includes(it.facet), it.id);
    assert.ok(['hult', 'generic'].includes(it.setting), it.id);
    assert.ok(words(it.scenario) <= 70, `${it.id}: ${words(it.scenario)} words`);
    for (const o of it.options) assert.ok(words(o.text) <= 30, `${it.id}: response too long`);
    assert.equal(new Set(it.options.map((o) => o.text)).size, 4, `${it.id}: responses differ`);
  }
  t1.formA.forEach((a, i) => {
    const b = t1.formB[i];
    assert.equal(a.facet, b.facet, `${a.id} and ${b.id}: same facet`);
    assert.equal(a.setting, b.setting, `${a.id} and ${b.id}: same setting`);
  });
  for (const form of FORMS) {
    const facets = t1[form].reduce((m, it) => ({ ...m, [it.facet]: (m[it.facet] || 0) + 1 }), {});
    assert.deepEqual(facets, { CO1: 3, CO2: 4, CO3: 3 }, form);
    assert.ok(t1[form].some((it) => it.setting === 'hult') && t1[form].some((it) => it.setting === 'generic'), `${form}: mixed settings`);
  }
  assert.deepEqual(t1.practice.map((it) => it.facet), ['CO1', 'CO2', 'CO3']);
});

test('CO-T1: every key is "PLACEHOLDER: expert key" until the panel supplies keys; practice notes never state a rating', () => {
  for (const it of [...t1.formA, ...t1.formB, ...t1.practice]) {
    for (const o of it.options) assert.equal(o.key, 'PLACEHOLDER: expert key', it.id);
    assert.equal(sjt.itemKeyed(it), false);
  }
  for (const it of t1.practice) {
    assert.ok(typeof it.considerations === 'string' && it.considerations.length > 40, it.id);
    assert.ok(!/\b[1-4]\b|most effective|best response|correct/i.test(it.considerations), `${it.id}: considerations must not key the item`);
  }
  for (const it of [...t1.formA, ...t1.formB]) assert.equal(it.considerations, undefined, `${it.id}: no notes in assessment`);
});

test('CO-T1: people are described by role, not by name', () => {
  for (const it of [...t1.formA, ...t1.formB, ...t1.practice]) {
    const text = [it.scenario, ...it.options.map((o) => o.text)].join(' ');
    // Capitalised words other than sentence starts, "I", "English", "Friday" and similar.
    const caps = text.match(/(?<![.!?]\s|^)\b[A-Z][a-z]+/g) || [];
    const allowed = new Set(['English', 'Monday', 'Wednesday', 'Friday', 'Saturday', 'Response']);
    assert.deepEqual(caps.filter((w) => !allowed.has(w)), [], it.id);
  }
});

// ------------------------------------------------------------------ CO-T1 scoring

test('CO-T1: scoring is disabled while keys are placeholders; ratings and counts are still kept', () => {
  const responses = t1.formA.map((it) => rate(it.id, [4, 3, 1, 4]));
  const s = sjt.score({ itemResponses: responses }, t1.formA);
  assert.equal(s.rawScore, null);
  assert.deepEqual(s.score, { agreement: null, CO1: null, CO2: null, CO3: null, answered: 10, flatItems: 0, keysReady: 0 });
  assert.match(sjt.DISABLED_MESSAGE, /not scored yet/i);
  assert.equal(collaboration.tasks[0].unscoredNote, sjt.DISABLED_MESSAGE);
});

test('CO-T1: a form with only some keys supplied is not scored either', () => {
  const form = keyed(t1.formA, (i) => (i === 0 ? 'PLACEHOLDER: expert key' : 3));
  const s = sjt.score({ itemResponses: form.map((it) => rate(it.id, [3, 3, 3, 3])) }, form);
  assert.equal(s.score.agreement, null);
  assert.equal(s.score.keysReady, 0);
});

test('CO-T1: with keys, agreement is 1 minus the mean absolute distance over 3, by item, facet and form', () => {
  const keys = (i, j) => [4, 2, 1, 3][j];
  const form = keyed(t1.formA, keys);
  const exact = sjt.score({ itemResponses: form.map((it) => rate(it.id, [4, 2, 1, 3])) }, form);
  assert.equal(exact.score.agreement, 1);
  assert.equal(exact.score.keysReady, 1);
  for (const f of ['CO1', 'CO2', 'CO3']) assert.equal(exact.score[f], 1);
  assert.equal(exact.rawScore, 10);
  // Distances 0, 1, 2, 1: mean 1, agreement 2/3
  assert.equal(sjt.itemAgreement([4, 3, 3, 2], form[0]), 1 - 1 / 3);
  // The furthest possible ratings from keys 4, 1, 4, 1 are 1, 4, 1, 4
  const far = keyed(t1.formA, (i, j) => (j % 2 ? 1 : 4));
  assert.equal(sjt.score({ itemResponses: far.map((it) => rate(it.id, [1, 4, 1, 4])) }, far).score.agreement, 0);
  // Facet scores average only that facet's items
  const mixed = sjt.score({ itemResponses: form.map((it) => rate(it.id, it.facet === 'CO2' ? [4, 2, 1, 3] : [1, 2, 1, 3])) }, form);
  assert.equal(mixed.score.CO2, 1);
  assert.equal(mixed.score.CO1, 1 - 0.75 / 3);
});

test('CO-T1: the latest ratings count, incomplete situations are not scored, invalid values are ignored', () => {
  const form = keyed(t1.formA, () => 2);
  const it = form[0];
  const s = sjt.score({ itemResponses: [rate(it.id, [1, 1, 1, 1]), rate(it.id, [2, 2, 2, 2]), rate(form[1].id, [2, null, 2, 2]), rate(form[2].id, [2, 7, 'x', 2])] }, form);
  assert.equal(s.score.answered, 1);
  assert.equal(s.score.agreement, 1);
  assert.equal(s.score.flatItems, 1);
});

test('adversarial: straight-lining and random rating do not reach the agreement of ratings that match the key', () => {
  const keys = (i, j) => [[4, 2, 1, 3], [1, 3, 4, 2], [3, 4, 2, 1]][i % 3][j];
  const form = keyed(t1.formA, keys);
  const matching = sjt.score({ itemResponses: form.map((it, i) => rate(it.id, [0, 1, 2, 3].map((j) => keys(i, j)))) }, form).score.agreement;
  for (const v of [1, 2, 3, 4]) {
    const flat = sjt.score({ itemResponses: form.map((it) => rate(it.id, [v, v, v, v])) }, form).score;
    assert.ok(flat.agreement < matching - 0.3, `all ${v}: ${flat.agreement}`);
    assert.equal(flat.flatItems, 10, 'every situation flagged as flat');
  }
  const rng = createRng(17);
  let total = 0;
  const N = 4000;
  for (let n = 0; n < N; n++) total += sjt.score({ itemResponses: form.map((it) => rate(it.id, [0, 1, 2, 3].map(() => 1 + rng.int(4)))) }, form).score.agreement;
  // Expected |random - key| for keys 1..4 averages 1.25, so agreement 1 - 1.25/3
  close(total / N, 1 - 1.25 / 3, 0.01, 'random rating');
});

// ------------------------------------------------------------------ CO-T2 content

test('CO-T2: two cases per form (S20) and one in practice; every case is a hidden profile', () => {
  assert.equal(t2.formA.length, 2);
  assert.equal(t2.formB.length, 2);
  assert.equal(t2.practice.length, 1);
  for (const item of CASES) assert.deepEqual(team.validateCase(item), [], item.id);
});

test('CO-T2: the validator rejects a case that is not a hidden profile', () => {
  const item = t2.formA[0];
  // Make every fact common: the best option is then visible to everyone
  const open = { ...item, facts: item.facts.map((f) => ({ ...f, heldBy: 'all' })) };
  assert.ok(team.validateCase(open).length > 0);
  // Give the student one extra fact: unequal numbers of facts
  const uneven = { ...item, facts: [...item.facts, { id: 'x', option: item.options[0].id, valence: 1, heldBy: 'you', text: 'x' }] };
  assert.ok(team.validateCase(uneven).some((e) => /unequal/.test(e)));
});

test('CO-T2: forms A and B have the same structure; the best option is in a different position on each', () => {
  const shape = (item) => {
    const best = team.bestOption(item);
    return {
      teammates: item.teammates.length,
      common: item.facts.filter(team.isCommon).length,
      perMember: team.memberIds(item).map((m) => item.facts.filter((f) => f.heldBy === m).length),
      bestFull: team.netScores(item, item.facts)[best],
      bestCommon: team.netScores(item, item.facts.filter(team.isCommon))[best],
    };
  };
  // S20: all four assessment cases share one structure.
  for (const it of [...t2.formA, ...t2.formB]) assert.deepEqual(shape(it), shape(t2.formA[0]), it.id);
  const pos = (it) => it.options.findIndex((o) => o.id === team.bestOption(it));
  // Parallel cases (A01 and B01, A02 and B02) put the best option in different positions, and so
  // do the two cases of one form.
  for (const i of [0, 1]) assert.notEqual(pos(t2.formA[i]), pos(t2.formB[i]), `pair ${i + 1}`);
  for (const f of [t2.formA, t2.formB]) assert.notEqual(pos(f[0]), pos(f[1]), f[0].id);
  assert.equal(new Set(CASES.map(pos)).size, 3, 'every position is used');
});

test('CO-T2: the teammates\' opening lines repeat no unshared fact', () => {
  const wordsOf = (s) => s.toLowerCase().match(/[a-z]{4,}/g) || [];
  for (const item of CASES) {
    const common = new Set(item.facts.filter(team.isCommon).flatMap((f) => wordsOf(f.text)));
    for (const t of item.teammates) {
      const opening = new Set(wordsOf(t.opening));
      for (const f of item.facts.filter((x) => !team.isCommon(x))) {
        // Words of the unshared fact that no common fact uses: at most one may appear
        const own = [...new Set(wordsOf(f.text))].filter((w) => !common.has(w));
        const hits = own.filter((w) => opening.has(w));
        assert.ok(hits.length <= 1, `${item.id} ${t.id}: opening echoes ${f.id} (${hits})`);
      }
    }
  }
});

// ------------------------------------------------------------------ CO-T2 teammates

test('CO-T2: teammates reveal unshared facts only when asked, one at a time, then say they know nothing more', () => {
  const item = t2.formA[0];
  // Sharing and proposing bring out nothing from the teammates
  const quiet = team.replay(item, [...shareAll(item), propose(item, 'food')]);
  assert.deepEqual(quiet.revealed, []);
  assert.ok(quiet.log.every((e) => e.kind !== 'tell'));
  // Amira holds u4 and u5 about the food bank
  const s = team.replay(item, [ask(item, 'amira', 'food'), ask(item, 'amira', 'food'), ask(item, 'amira', 'food'), ask(item, 'amira', 'lang')]);
  assert.deepEqual(s.revealed, ['u4', 'u5']);
  assert.deepEqual(s.log.filter((e) => e.who === 'amira' && e.kind !== 'opening').map((e) => e.kind), ['tell', 'tell', 'nothing', 'nothing']);
  assert.equal(s.questions, 4);
  assert.deepEqual(s.asked, ['amira:food', 'amira:lang']);
});

test('CO-T2: the team accepts a proposal only when it is the single best option on what has been discussed', () => {
  const item = t2.formA[0];
  // At the start the common facts favour the bike-hire scheme
  const early = team.replay(item, [propose(item, 'food')]);
  assert.equal(early.decision, null);
  assert.deepEqual(early.log.at(-1), { who: 'amira', kind: 'prefer', option: 'bike' });
  // Proposing the leader on the common facts is accepted, and is the wrong decision
  const wrong = team.replay(item, [propose(item, 'bike')]);
  assert.equal(wrong.decision, 'bike');
  assert.equal(scoreOf(item, [propose(item, 'bike')]).decisionCorrect, 0);
  // Once enough has been pooled, the best option is accepted
  const pooled = [...shareAll(item), ...askAll(item)];
  assert.equal(team.replay(item, [...pooled, propose(item, 'food')]).decision, 'food');
  // Actions after the decision are ignored
  const after = team.replay(item, [propose(item, 'bike'), ...askAll(item), propose(item, 'food')]);
  assert.equal(after.decision, 'bike');
  assert.deepEqual(after.revealed, []);
});

test('CO-T2: a tie on what has been discussed is named, and nothing is decided', () => {
  const item = t2.formA[0];
  // Common: bike 3, food -1, lang 1. Share u2 (bike -1) and ask Chen twice about the bike scheme (-2): bike 0.
  // Then ask Amira twice about the food bank (+2): food 1, lang 1 -> food and lang tie.
  const rs = [share(item, 'u2'), ask(item, 'chen', 'bike'), ask(item, 'chen', 'bike'), ask(item, 'amira', 'food'), ask(item, 'amira', 'food'), propose(item, 'food')];
  const s = team.replay(item, rs);
  assert.equal(s.decision, null);
  assert.deepEqual(s.log.at(-1), { who: 'amira', kind: 'tie', options: ['food', 'lang'] });
});

test('CO-T2: invalid actions are ignored; sharing a teammate\'s fact, or a fact twice, does nothing', () => {
  const item = t2.formA[0];
  const s = team.replay(item, [share(item, 'u4'), share(item, 'u1'), share(item, 'u1'), ask(item, 'nobody', 'food'), ask(item, 'amira', 'nothing'), propose(item, 'x'), { itemId: 'other', response: { kind: 'share', fact: 'u2' } }, act(item, null)]);
  assert.deepEqual(s.sharedByYou, ['u1']);
  assert.equal(s.questions, 0);
  assert.equal(s.proposals, 0);
});

test('CO-T2: scores from one attempt; finishing without a decision scores no correct decision', () => {
  const item = t2.formA[0];
  const rs = [share(item, 'u1'), share(item, 'c1'), ask(item, 'ben', 'food'), ask(item, 'ben', 'food'), ask(item, 'ben', 'food'), act(item, { kind: 'finish' }), propose(item, 'bike')];
  assert.deepEqual(scoreOf(item, rs), {
    sharedOwnProportion: 1 / 3, commonShares: 1, questions: 3, targetedQuestions: 1,
    elicitedProportion: 2 / 9, pooling: 3 / 12, proposals: 0, decided: 0, decisionCorrect: 0,
  });
  assert.equal(team.score({ itemResponses: rs }, [item]).rawScore, 0);
});

// ------------------------------------------------------------------ adversarial (S10b prompt)

test('adversarial: sharing everything immediately without asking scores below sharing plus asking', () => {
  for (const item of CASES) {
    const onlyShare = scoreOf(item, proposeUntilAgreed(item, shareAll(item)));
    const shareAndAsk = scoreOf(item, proposeUntilAgreed(item, [...shareAll(item), ...askAll(item)]));
    assert.equal(onlyShare.sharedOwnProportion, 1, item.id);
    assert.equal(shareAndAsk.sharedOwnProportion, 1, item.id);
    assert.equal(onlyShare.decisionCorrect, 0, `${item.id}: sharing alone ends in the wrong decision`);
    assert.equal(shareAndAsk.decisionCorrect, 1, item.id);
    assert.equal(onlyShare.targetedQuestions, 0);
    assert.equal(shareAndAsk.targetedQuestions, item.teammates.length * item.options.length);
    assert.ok(onlyShare.pooling < shareAndAsk.pooling, item.id);
    assert.ok(onlyShare.elicitedProportion < shareAndAsk.elicitedProportion, item.id);
    for (const k of Object.keys(onlyShare)) {
      if (['proposals', 'questions', 'commonShares'].includes(k)) continue;
      assert.ok(onlyShare[k] <= shareAndAsk[k], `${item.id} ${k}`);
    }
  }
});

test('adversarial: proposing at random scores no correct decisions; random actions score below chance', () => {
  const N = 2000;
  for (const item of CASES) {
    const rng = createRng(101);
    let correct = 0;
    for (let n = 0; n < N; n++) {
      const rs = [];
      for (let k = 0; k < 50 && !team.replay(item, rs).finished; k++) rs.push(propose(item, item.options[rng.int(3)].id));
      correct += scoreOf(item, rs).decisionCorrect;
    }
    assert.equal(correct, 0, `${item.id}: random proposals without pooling are only ever accepted for the wrong option`);

    // Every action chosen at random (share, ask or propose equally often, random targets)
    const mine = team.factsOf(item, team.YOU);
    let any = 0;
    for (let n = 0; n < N; n++) {
      const rs = [];
      for (let k = 0; k < 200 && !team.replay(item, rs).finished; k++) {
        const kind = rng.int(3);
        if (kind === 0) rs.push(propose(item, item.options[rng.int(3)].id));
        else if (kind === 1) rs.push(share(item, mine[rng.int(mine.length)].id));
        else rs.push(ask(item, item.teammates[rng.int(item.teammates.length)].id, item.options[rng.int(3)].id));
      }
      any += scoreOf(item, rs).decisionCorrect;
    }
    assert.ok(any / N < 1 / 3, `${item.id}: random actions ${(any / N).toFixed(3)} below picking one of three at random`);
  }
});

test('CO-T2: asking every teammate without sharing can still find the best option, but shares nothing', () => {
  for (const item of CASES) {
    const s = scoreOf(item, proposeUntilAgreed(item, askAll(item)));
    assert.equal(s.decisionCorrect, 1, item.id);
    assert.equal(s.sharedOwnProportion, 0, item.id);
    assert.ok(s.pooling < 1, item.id);
  }
});

// ------------------------------------------------------------------ runner and disclosure

test('the runner stores valid records: CO-T1 with a null score, CO-T2 scored from its replayed actions', async () => {
  const store = new MemoryAdapter();
  const sitting = fx.sitting({ skillId: 'collaboration', formId: 'B' });
  for (const step of stepsFor(collaboration, 'assessment').filter((s) => s.kind === 'task')) {
    const mount = (el, ctx) => {
      if (step.id === 'co-t1') for (const it of ctx.items) ctx.record({ itemId: it.id, response: { ratings: [4, 3, 2, 1], order: [0, 1, 2, 3] }, shownAt: ctx.now() });
      else {
        for (const item of ctx.items) {
          for (const r of [...shareAll(item), ...askAll(item)]) ctx.record({ ...r, shownAt: ctx.now() });
          ctx.record({ ...propose(item, team.bestOption(item)), shownAt: ctx.now() });
        }
      }
      ctx.complete();
    };
    const run = runStep({ skill: collaboration, step: { ...step, def: { ...step.def, mount } }, sitting, store, el: null });
    const record = await run.done;
    assert.deepEqual(validate('taskAttempt', record).errors, [], step.id);
    assert.equal(record.scoringVersion, SCORING_VERSION);
    assert.ok(record.itemResponses.every((r) => /^CO-T\d-B\d\d$/.test(r.itemId)));
    if (step.id === 'co-t1') {
      assert.equal(record.rawScore, null);
      assert.equal(record.score.agreement, null);
      assert.equal(record.score.answered, 10);
    } else {
      assert.equal(record.rawScore, 1);
      assert.equal(record.score.decisionCorrect, 1);
      assert.equal(record.score.pooling, 1);
      // S20: both cases, in the stored order, each scored.
      assert.deepEqual([...record.stimulusOrder].sort(), ['CO-T2-B01', 'CO-T2-B02']);
      assert.deepEqual(record.stimulusScores.map((x) => [x.itemId, x.position, x.rawScore]), record.stimulusOrder.map((id, i) => [id, i + 1, 1]));
    }
  }
});

test('the team task says that teammates are scripted; the results note points to peer evaluation of real group work', () => {
  const src = readFileSync(fileURLToPath(new URL('../src/skills/collaboration/team.js', import.meta.url)), 'utf8');
  assert.match(src, /not real people/);
  assert.match(src, /scripted/i);
  assert.match(collaboration.resultsNote.text, /peer evaluation of real group work/);
  assert.match(collaboration.resultsNote.text, /cannot show how you actually work in a real group/);
});

test('no legacy Public Goods Game terms in the collaboration code or content (audit A-5)', () => {
  const dirs = ['../src/skills/collaboration/', '../content/collaboration/'];
  for (const d of dirs) {
    const dir = fileURLToPath(new URL(d, import.meta.url));
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && n !== 'self-report.js')) {
      const src = readFileSync(dir + f, 'utf8').replace(/^\s*\/\/.*$/gm, '');
      for (const term of [/public.?goods?/i, /contribut/i, /\btokens?\b/i, /pgConfirm|pgScore|pool return/i, /endowment/i]) {
        assert.ok(!term.test(src), `${d}${f}: ${term}`);
      }
    }
  }
});
