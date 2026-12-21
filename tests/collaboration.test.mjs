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
  assert.deepEqual(s.score, {
    zAgreement: null, zCO1: null, zCO2: null, zCO3: null, agreement: null, CO1: null, CO2: null, CO3: null, answered: 10, flatItems: 0, keysReady: 0,
  });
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

// ------------------------------------------------------------------ CO-T1 standardised scoring (S21, D-38)

test('CO-T1 (S21): standardised agreement is the correlation of ratings and keys within each situation', () => {
  const form = keyed(t1.formA, (i, j) => [4, 2, 1, 3][j]);
  const it = form[0];
  // Ratings in the key's order: 1. Reversed: -1.
  assert.ok(Math.abs(sjt.itemStandardised([4, 2, 1, 3], it) - 1) < 1e-12);
  assert.ok(Math.abs(sjt.itemStandardised([1, 3, 4, 2], it) + 1) < 1e-12);
  // By hand: ratings 3, 3, 1, 2 (mean 2.25, SD sqrt(0.6875)); keys 4, 2, 1, 3 (mean 2.5, SD sqrt(1.25)).
  // Cross-products of deviations: 0.75*1.5 + 0.75*-0.5 + -1.25*-1.5 + -0.25*0.5 = 2.5; mean 0.625;
  // r = 0.625 / sqrt(0.6875 * 1.25) = 0.6742...
  assert.ok(Math.abs(sjt.itemStandardised([3, 3, 1, 2], it) - 0.625 / Math.sqrt(0.6875 * 1.25)) < 1e-12);
  // All the same: no order, FLAT_STANDARDISED (0). Keys all the same: left out (null).
  assert.equal(sjt.itemStandardised([2, 2, 2, 2], it), sjt.FLAT_STANDARDISED);
  assert.equal(sjt.FLAT_STANDARDISED, 0);
  assert.equal(sjt.itemStandardised([1, 2, 3, 4], keyed(t1.formA, () => 3)[0]), null);
  assert.equal(sjt.itemStandardised([1, 2, null, 4], it), null);
  // Whole form: zAgreement the mean, facets the means of their situations, rawScore the sum.
  const s = sjt.score({ itemResponses: form.map((x) => rate(x.id, x.facet === 'CO2' ? [1, 3, 4, 2] : [4, 2, 1, 3])) }, form);
  assert.ok(Math.abs(s.score.zCO1 - 1) < 1e-12 && Math.abs(s.score.zCO3 - 1) < 1e-12 && Math.abs(s.score.zCO2 + 1) < 1e-12);
  assert.ok(Math.abs(s.score.zAgreement - (6 - 4) / 10) < 1e-12);
  assert.ok(Math.abs(s.rawScore - 2) < 1e-12);
  assert.equal(typeof s.score.agreement, 'number', 'the distance agreement is kept beside it');
});

test('CO-T1 (S21): elevation and scatter change the distance agreement but not the standardised agreement', () => {
  // Elevation: the same order given one point higher. Keys 3, 2, 1, 2; ratings 3, 2, 1, 2 and 4, 3, 2, 3.
  const three = keyed(t1.formA, (i, j) => [3, 2, 1, 2][j]);
  const exact = sjt.score({ itemResponses: three.map((x) => rate(x.id, [3, 2, 1, 2])) }, three).score;
  const higher = sjt.score({ itemResponses: three.map((x) => rate(x.id, [4, 3, 2, 3])) }, three).score;
  assert.ok(higher.agreement < exact.agreement, 'elevation lowers the distance agreement');
  assert.ok(Math.abs(higher.zAgreement - exact.zAgreement) < 1e-12, 'elevation leaves the standardised agreement unchanged');
  assert.ok(Math.abs(exact.zAgreement - 1) < 1e-12);
  // Scatter: the same order given over a narrower range. Keys 4, 1, 4, 1; ratings 4, 1, 4, 1 and 3, 2, 3, 2.
  const wide = keyed(t1.formA, (i, j) => (j % 2 ? 1 : 4));
  const full = sjt.score({ itemResponses: wide.map((x) => rate(x.id, [4, 1, 4, 1])) }, wide).score;
  const narrow = sjt.score({ itemResponses: wide.map((x) => rate(x.id, [3, 2, 3, 2])) }, wide).score;
  assert.ok(narrow.agreement < full.agreement, 'narrower ratings lower the distance agreement');
  assert.ok(Math.abs(narrow.zAgreement - full.zAgreement) < 1e-12, 'scatter leaves the standardised agreement unchanged');
  // On every situation of a keyed form: 1, 2, 1, 2 and its shifted and spread versions (each a
  // positive linear change of it) have the same standardised value.
  const form = keyed(t1.formA, (i, j) => [[4, 2, 1, 3], [1, 3, 4, 2], [3, 4, 2, 1]][i % 3][j]);
  for (const it of form) {
    const base = sjt.itemStandardised([1, 2, 1, 2], it);
    for (const variant of [[2, 3, 2, 3], [3, 4, 3, 4], [1, 4, 1, 4], [2, 4, 2, 4]]) {
      assert.ok(Math.abs(sjt.itemStandardised(variant, it) - base) < 1e-12, `${it.id}: ${variant}`);
    }
  }
});

test('CO-T1 (S21): random rating centres on 0 for the standardised agreement (exactly, over every rating pattern)', () => {
  const keySets = [[4, 2, 1, 3], [1, 1, 4, 2], [3, 3, 3, 1], [2, 3, 2, 3]];
  for (const k of keySets) {
    const item = { id: 'X', options: k.map((key) => ({ key })) };
    let total = 0;
    let n = 0;
    for (let p = 0; p < 256; p++) {
      const ratings = [0, 1, 2, 3].map((j) => 1 + ((p >> (2 * j)) & 3));
      total += sjt.itemStandardised(ratings, item);
      n += 1;
    }
    assert.ok(Math.abs(total / n) < 1e-12, `keys ${k}: mean over all 256 patterns ${total / n}`);
  }
  // Simulated random raters on a keyed form: the mean is near 0, and straight-lining scores 0.
  const keys = (i, j) => [[4, 2, 1, 3], [1, 3, 4, 2], [3, 4, 2, 1]][i % 3][j];
  const form = keyed(t1.formA, keys);
  const rng = createRng(23);
  let sum = 0;
  const N = 4000;
  for (let n = 0; n < N; n++) sum += sjt.score({ itemResponses: form.map((it) => rate(it.id, [0, 1, 2, 3].map(() => 1 + rng.int(4)))) }, form).score.zAgreement;
  close(sum / N, 0, 0.01, 'random rating');
  for (const v of [1, 2, 3, 4]) assert.equal(sjt.score({ itemResponses: form.map((it) => rate(it.id, [v, v, v, v])) }, form).score.zAgreement, 0);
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

// ------------------------------------------------------------------ CO-T2 turn limit, repeats, steering (S21)

const start = (item, seed, over = {}) => act(item, { ...team.startResponse(item.id.includes('-P') ? 'practice' : 'assessment', seed), ...over });
const steer = (item, teammate) => act(item, { kind: 'steer', teammate });
/** Every teammate-option pair once, in content order. */
const everyPair = (item) => item.teammates.flatMap((t) => item.options.map((o) => ask(item, t.id, o.id)));

test('CO-T2 (S21): the rules are stored in the start response; TEAM_RULES values are placeholders', () => {
  assert.match(team.TEAM_RULES.status, /^PLACEHOLDER: /);
  assert.deepEqual(team.startResponse('assessment', 7), { kind: 'start', rules: 2, turnLimit: 8, repeatRate: 0.5, seed: 7 });
  assert.equal(team.startResponse('practice', 7).turnLimit, 5);
  const item = t2.formA[0];
  const s = team.replay(item, [start(item, 1)]);
  assert.equal(s.rules, 2);
  assert.equal(s.turnLimit, 8);
  assert.equal(s.turnsLeft, 8);
  assert.equal(s.started, true);
  // A start after another action, an invalid start, or no start: the rules before S21.
  assert.equal(team.replay(item, [share(item, 'u1'), start(item, 1)]).rules, 1);
  assert.equal(team.replay(item, [start(item, 1, { turnLimit: 0 })]).rules, 1);
  assert.equal(team.replay(item, [start(item, 1, { rules: 3 })]).rules, 1);
  assert.equal(team.replay(item, []).turnLimit, null);
});

test('adversarial (S21): asking every teammate about every option is no longer possible within the turn limit', () => {
  for (const item of CASES) {
    const pairs = item.teammates.length * item.options.length;
    const s = team.replay(item, [start(item, 11), ...everyPair(item)]);
    assert.ok(s.turnLimit < pairs, `${item.id}: ${s.turnLimit} turns for ${pairs} pairs`);
    assert.equal(s.questions, s.turnLimit, `${item.id}: questions beyond the limit are ignored`);
    assert.ok(s.asked.length < pairs, `${item.id}: not every pair was asked`);
    assert.equal(s.turnsLeft, 0);
    // Shares and steers use turns too, and are ignored once the turns are used up; proposing still works.
    const t = team.replay(item, [start(item, 11), ...everyPair(item), share(item, team.ownUnshared(item)[0].id), steer(item, item.teammates[0].id), propose(item, item.options[0].id)]);
    assert.deepEqual(t.sharedByYou, []);
    assert.deepEqual(t.steered, []);
    assert.equal(t.proposals, 1);
  }
});

test('CO-T2 (S21): teammates sometimes repeat common facts; the discussion is deterministic from the seed and replays from the actions', () => {
  const item = t2.formA[0];
  const rs = (seed) => [start(item, seed), ask(item, 'amira', 'food'), ask(item, 'ben', 'food'), ask(item, 'chen', 'food'), ask(item, 'amira', 'food')];
  let repeatsSeen = 0;
  let differ = false;
  const first = JSON.stringify(team.replay(item, rs(0)).log);
  for (let seed = 0; seed < 200; seed++) {
    const a = team.replay(item, rs(seed));
    const b = team.replay(item, structuredClone(rs(seed)));
    assert.deepEqual(a.log, b.log, `seed ${seed}: the same actions give the same discussion`);
    // A repeat is a common fact about the option asked about, said aloud once at most.
    for (const id of a.repeated) {
      const f = item.facts.find((x) => x.id === id);
      assert.ok(team.isCommon(f) && f.option === 'food', id);
    }
    assert.equal(new Set(a.repeated).size, a.repeated.length);
    assert.equal(a.revealed.length + a.repeated.length + a.log.filter((e) => e.kind === 'nothing').length, 4);
    repeatsSeen += a.repeated.length;
    if (JSON.stringify(a.log) !== first) differ = true;
  }
  assert.ok(differ, 'different seeds give different discussions');
  // About half of the questions are answered with a repeat while unsaid common facts remain.
  assert.ok(repeatsSeen > 200 && repeatsSeen < 600, `repeats over 800 questions: ${repeatsSeen}`);
  // The draw depends only on the seed, the teammate, the option and how often the pair was asked.
  assert.equal(team.repeatDraw(5, 'amira', 'food', 0, 0.5), team.repeatDraw(5, 'amira', 'food', 0, 0.5));
  assert.equal(team.repeatDraw(5, 'amira', 'food', 0, 0), false);
  assert.equal(team.repeatDraw(5, 'amira', 'food', 0, 1), true);
});

test('CO-T2 (S21): a common fact already said aloud is never repeated; with no common fact left, the teammate answers', () => {
  const item = t2.formA[0];
  const commonFood = item.facts.filter((f) => team.isCommon(f) && f.option === 'food').map((f) => f.id);
  // Repeat rate 1: every question about the food bank is answered with an unsaid common fact first.
  const s = team.replay(item, [start(item, 3, { repeatRate: 1 }), share(item, commonFood[0]), ask(item, 'amira', 'food'), ask(item, 'amira', 'food'), ask(item, 'amira', 'food')]);
  assert.deepEqual(s.repeated, commonFood.slice(1));
  assert.deepEqual(s.revealed, ['u4']);
});

test('CO-T2 (S21): a steered teammate never repeats a common fact; steering uses a turn, once per teammate', () => {
  const item = t2.formA[0];
  const s = team.replay(item, [start(item, 3, { repeatRate: 1 }), steer(item, 'amira'), steer(item, 'amira'), ask(item, 'amira', 'food'), ask(item, 'amira', 'food'), ask(item, 'ben', 'food')]);
  assert.deepEqual(s.steered, ['amira']);
  assert.deepEqual(s.revealed, ['u4', 'u5']);
  assert.equal(s.repeated.length, 1, 'Ben, not steered, repeats');
  assert.equal(s.turnsUsed, 4);
  assert.deepEqual(s.log.filter((e) => e.kind === 'steer' || e.kind === 'steered').map((e) => e.kind), ['steer', 'steered']);
  // Steering before S21 (no start response) is ignored and uses nothing.
  assert.deepEqual(team.replay(item, [steer(item, 'amira')]).steered, []);
});

test('CO-T2 (S21): scores of a case played under the new rules add turns, the limit, steers and repeats', () => {
  const item = t2.formA[0];
  const rs = [start(item, 3, { repeatRate: 1 }), share(item, 'u1'), steer(item, 'ben'), ask(item, 'ben', 'food'), ask(item, 'chen', 'food'), act(item, { kind: 'finish' })];
  assert.deepEqual(scoreOf(item, rs), {
    sharedOwnProportion: 1 / 3, commonShares: 0, questions: 2, targetedQuestions: 2,
    elicitedProportion: 1 / 9, pooling: 2 / 12, proposals: 0, decided: 0, decisionCorrect: 0,
    turns: 4, turnLimit: 8, steers: 1, repeats: 1,
  });
  // A case from before S21 has exactly the fields it had.
  assert.deepEqual(Object.keys(scoreOf(item, rs.slice(1))), ['sharedOwnProportion', 'commonShares', 'questions', 'targetedQuestions', 'elicitedProportion', 'pooling', 'proposals', 'decided', 'decisionCorrect']);
});

test('adversarial (S21): a random policy still scores near zero on decisionCorrect under the new rules', () => {
  const N = 1000;
  for (const item of CASES) {
    const rng = createRng(202);
    const mine = team.factsOf(item, team.YOU);
    let correct = 0;
    for (let n = 0; n < N; n++) {
      const rs = [start(item, rng.nextUint32())];
      for (let k = 0; k < 200 && !team.replay(item, rs).finished; k++) {
        const kind = rng.int(4);
        if (kind === 0) rs.push(propose(item, item.options[rng.int(3)].id));
        else if (kind === 1) rs.push(share(item, mine[rng.int(mine.length)].id));
        else if (kind === 2) rs.push(ask(item, item.teammates[rng.int(item.teammates.length)].id, item.options[rng.int(3)].id));
        else rs.push(steer(item, item.teammates[rng.int(item.teammates.length)].id));
      }
      correct += scoreOf(item, rs).decisionCorrect;
    }
    assert.ok(correct / N < 0.02, `${item.id}: random policy ${(correct / N).toFixed(3)} correct`);
  }
});

test('CO-T2 (S21): a planned discussion can still reach the best option within the turn limit, whatever the seed', () => {
  // Plans written by hand from the case content (test-only: they use who holds what): share the
  // student's facts against the leading options, steer the teammate who holds the most useful
  // facts, then ask that teammate. Every seed reaches the best option, so the limit leaves room
  // for judgement, while exhaustive asking (above) is impossible.
  const plans = {
    'CO-T2-A01': (it) => [share(it, 'u1'), share(it, 'u2'), steer(it, 'amira'), ask(it, 'amira', 'food'), ask(it, 'amira', 'food'), ask(it, 'amira', 'bike')],
    'CO-T2-P01': (it) => [share(it, 'u1'), share(it, 'u2'), steer(it, 'lena'), ask(it, 'lena', 'wed'), ask(it, 'lena', 'mon')],
  };
  for (const [id, plan] of Object.entries(plans)) {
    const item = CASES.find((c) => c.id === id);
    for (let seed = 0; seed < 300; seed++) {
      const rs = proposeUntilAgreed(item, [start(item, seed), ...plan(item)]);
      const s = team.replay(item, rs);
      assert.ok(s.turnsUsed <= s.turnLimit, id);
      assert.equal(s.decision, team.bestOption(item), `${id}, seed ${seed}`);
    }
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
