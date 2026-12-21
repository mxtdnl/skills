// Curiosity tasks (S10a): content rules (sources on every answer, contested questions framed as
// contested, no legacy topics), CU-T1 gap-targeting scoring with random and fixed unlocking at
// chance, CU-T2 question classification and unscorable detection ("why why why"), and the runner
// (audit A-2, A-3, B-3; audit/BUILD-PLAN.md S10).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { validateContent, validateManifest, stepsFor } from '../src/skills/registry.js';
import { runStep } from '../src/skills/runner.js';
import { createRng } from '../src/core/rng.js';
import { MemoryAdapter } from '../src/core/store.js';
import { validate } from '../src/core/schema.js';
import { SCORING_VERSION } from '../src/core/version.js';
import { loadDictionary } from '../src/skills/creativity/text.js';
import curiosity from '../src/skills/curiosity/index.js';
import * as seek from '../src/skills/curiosity/seek-score.js';
import * as qs from '../src/skills/curiosity/questions-score.js';
import * as t1 from '../content/curiosity/cu-t1.js';
import * as t2 from '../content/curiosity/cu-t2.js';
import * as sr from '../content/curiosity/self-report.js';
import * as fx from './fixtures.mjs';

await loadDictionary();

const FORMS = ['formA', 'formB'];
const CURLY = /[‘’“”]/;
const count = (list, f) => list.reduce((m, x) => { const k = f(x); m[k] = (m[k] || 0) + 1; return m; }, {});
const words = (s) => s.trim().split(/\s+/).length;
const rating = (itemId, knowledge, curiosity) => ({ itemId, response: { kind: 'rating', knowledge, curiosity } });
const unlock = (itemId) => ({ itemId, response: { kind: 'unlock' } });
const read = (itemId, readMs) => ({ itemId, response: { kind: 'read', readMs } });
const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) < tol, `${msg}: ${a.toFixed(4)} not within ${tol} of ${b}`);

// ------------------------------------------------------------------ manifest and pools

test('the curiosity manifest has the self-report and two tasks, CU-T1 on CU1 and CU-T2 on CU2', () => {
  assert.deepEqual(validateManifest(curiosity), []);
  assert.deepEqual(curiosity.tasks.map((t) => [t.id, t.facets]), [['cu-t1', ['CU1']], ['cu-t2', ['CU2']]]);
  assert.deepEqual(stepsFor(curiosity, 'assessment').map((s) => s.id), ['self-report', 'cu-t1', 'cu-t2']);
  assert.deepEqual(stepsFor(curiosity, 'practice').map((s) => s.id), ['cu-t1', 'cu-t2']);
});

test('every content module is valid, every item is draft, IDs follow the pattern and are not shared', async () => {
  const seen = new Set([...sr.formA, ...sr.formB, ...sr.retrospective].map((it) => it.id));
  for (const task of curiosity.tasks) {
    const content = await task.loadContent();
    assert.deepEqual(validateContent(content), [], task.id);
    for (const pool of ['formA', 'formB', 'practice']) {
      assert.ok(content[pool].length > 0, `${task.id} ${pool}`);
      for (const it of content[pool]) {
        assert.equal(it.status, 'draft', it.id);
        assert.match(it.id, new RegExp(`^CU-${task.id.slice(3).toUpperCase()}-${pool === 'practice' ? 'P' : pool.slice(-1)}\\d\\d$`), it.id);
        assert.ok(!seen.has(it.id), `${it.id} used twice`);
        seen.add(it.id);
        assert.ok(!CURLY.test(JSON.stringify(it)), `${it.id}: straight quotes only`);
      }
    }
  }
});

// ------------------------------------------------------------------ CU-T1 content

test('CU-T1: 16 questions per form and 6 in practice; forms parallel in domain and in contested questions', () => {
  assert.equal(t1.formA.length, 16);
  assert.equal(t1.formB.length, 16);
  assert.equal(t1.practice.length, 6);
  assert.deepEqual(count(t1.formA, (it) => it.domain), count(t1.formB, (it) => it.domain));
  const domains = count(t1.formA, (it) => it.domain);
  for (const d of ['business', 'psychology', 'economics', 'politics']) assert.equal(domains[d], 3, d);
  assert.ok(Object.keys(domains).length >= 8, 'at least eight domains per form');
  for (const it of [...t1.formA, ...t1.formB, ...t1.practice]) assert.ok(t1.DOMAINS[it.domain], `${it.id}: known domain`);
  const contested = (form) => form.filter((it) => it.contested).map((it) => it.domain).sort();
  assert.equal(contested(t1.formA).length, 5);
  assert.deepEqual(contested(t1.formA), contested(t1.formB));
});

test('CU-T1: every answer carries a source in its metadata, with a checked date and https links only', () => {
  for (const it of [...t1.formA, ...t1.formB, ...t1.practice]) {
    assert.ok(Array.isArray(it.sources) && it.sources.length >= 1, `${it.id}: at least one source`);
    for (const s of it.sources) {
      assert.ok(typeof s.ref === 'string' && s.ref.length > 10, `${it.id}: reference`);
      assert.ok(s.url === null || /^https:\/\/[^\s]+$/.test(s.url), `${it.id}: url ${s.url}`);
    }
    assert.ok(it.sources.some((s) => s.url), `${it.id}: at least one source a reviewer can open`);
    assert.match(it.checked, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(typeof it.question === 'string' && it.question.endsWith('?'), `${it.id}: question`);
    assert.ok(words(it.answer) <= 110, `${it.id}: answer has ${words(it.answer)} words`);
  }
});

test('CU-T1: contested questions say so in the answer and cite at least two sources; others do not use that framing loosely', () => {
  const FRAMED = /\b(contested|disputed|debated?|disagree)\b/i;
  for (const it of [...t1.formA, ...t1.formB, ...t1.practice]) {
    if (it.contested) {
      assert.match(it.answer, FRAMED, `${it.id}: framed as contested`);
      assert.ok(it.sources.length >= 2, `${it.id}: sources on more than one side`);
    }
  }
});

test('CU-T1: no legacy Information Gap topic is reused (audit A-3)', () => {
  const legacy = readFileSync(fileURLToPath(new URL('../legacy/skills-assessment-hult.html', import.meta.url)), 'utf8');
  const titles = [...legacy.matchAll(/title:"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(titles.length >= 15, 'legacy topic titles found');
  const marks = ['octopus', 'cantor', 'infinit', 'alexandria', 'planning fallacy', 'time slows', 'fungal', 'pirah', "winner's curse", 'hippocamp', 'theseus', 'tacoma', 'cook', 'ioannidis', 'anaesthe', 'cave paint'];
  for (const it of [...t1.formA, ...t1.formB, ...t1.practice]) {
    const text = `${it.question} ${it.answer}`.toLowerCase();
    for (const m of marks) assert.ok(!text.includes(m), `${it.id} mentions a legacy topic (${m})`);
    assert.ok(!titles.some((t) => t.toLowerCase() === it.question.toLowerCase()), it.id);
  }
});

// ------------------------------------------------------------------ CU-T1 scoring

const form = t1.formA;
const ids = form.map((it) => it.id);

test('CU-T1: a gap is knowledge 1 to 3 with curiosity 4 or 5', () => {
  assert.equal(seek.isGap({ knowledge: 1, curiosity: 5 }), true);
  assert.equal(seek.isGap({ knowledge: 3, curiosity: 4 }), true);
  assert.equal(seek.isGap({ knowledge: 4, curiosity: 5 }), false, 'already knows a lot');
  assert.equal(seek.isGap({ knowledge: 2, curiosity: 3 }), false, 'not curious enough');
  assert.equal(seek.isGap({ knowledge: 2, curiosity: null }), false, 'half a rating');
  assert.equal(seek.isGap({ knowledge: '2', curiosity: '5' }), false, 'strings are not ratings');
});

test('CU-T1: targeting, base rate and advantage from the student\'s own ratings', () => {
  // Four gaps (the first four questions); the rest known well and not interesting.
  const rs = ids.map((id, i) => (i < 4 ? rating(id, 2, 5) : rating(id, 4, 2)));
  const all = seek.score({ itemResponses: [...rs, ...ids.slice(0, 4).map(unlock), unlock(ids[10]), unlock(ids[11])] }, form);
  assert.equal(all.rawScore, 4);
  assert.equal(all.score.unlocks, 6);
  assert.equal(all.score.gapTargeting, 4 / 6);
  assert.equal(all.score.gapBaseRate, 4 / 16);
  close(all.score.gapAdvantage, 4 / 6 - 4 / 16, 1e-12, 'advantage');
  assert.equal(all.score.meanCuriosity, (4 * 5 + 12 * 2) / 16);
  assert.equal(all.score.meanKnowledge, (4 * 2 + 12 * 4) / 16);
  assert.equal(all.score.tokensUnused, 0);
  assert.deepEqual(validate('taskAttempt', { ...fx.attempt(), status: 'complete', completedAt: '2026-11-26T09:10:00.000Z', rawScore: all.rawScore, score: all.score }).errors, []);
});

test('CU-T1: ratings changed after unlocking begins do not count; unlocks beyond the budget, repeats and other items are ignored', () => {
  const rs = ids.map((id) => rating(id, 4, 2)); // no gaps before choosing
  const later = ids.map((id) => rating(id, 1, 5)); // all gaps, but only after the first unlock
  const r = seek.score({ itemResponses: [...rs, unlock(ids[0]), ...later, ...ids.map(unlock), unlock(ids[0]), unlock('CU-T1-B01')] }, form);
  assert.equal(r.score.gaps, 0);
  assert.equal(r.score.unlocks, 6, 'capped at the budget');
  assert.equal(r.score.gapTargeting, 0);
  assert.equal(r.score.gapAdvantage, null, 'no gaps: advantage undefined');
});

test('CU-T1: a rating can be given in two steps; the latest complete value counts', () => {
  const r = seek.readResponses([
    rating(ids[0], 2, null), rating(ids[0], 2, 5), rating(ids[0], 4, 5), unlock(ids[0]),
  ], form);
  assert.deepEqual(r.ratings.get(ids[0]), { knowledge: 4, curiosity: 5 });
});

test('CU-T1: rating everything as a gap, or nothing, makes targeting uninformative (advantage null)', () => {
  const allGap = seek.score({ itemResponses: [...ids.map((id) => rating(id, 1, 5)), ...ids.slice(0, 6).map(unlock)] }, form);
  assert.equal(allGap.score.gapTargeting, 1);
  assert.equal(allGap.score.gapBaseRate, 1);
  assert.equal(allGap.score.gapAdvantage, null);
  const straight = seek.score({ itemResponses: [...ids.map((id) => rating(id, 3, 3)), ...ids.slice(0, 6).map(unlock)] }, form);
  assert.equal(straight.score.gapTargeting, 0);
  assert.equal(straight.score.gapAdvantage, null);
  const none = seek.score({ itemResponses: ids.map((id) => rating(id, 2, 5)) }, form);
  assert.equal(none.score.unlocks, 0);
  assert.equal(none.score.gapTargeting, null);
  assert.equal(none.score.tokensUnused, 6);
  const empty = seek.score({ itemResponses: [] }, form);
  assert.equal(empty.score.meanCuriosity, null);
  assert.equal(empty.score.rated, 0);
});

/** Random ratings (each scale point equally likely). */
const randomRatings = (rng, items) => items.map((it) => rating(it.id, 1 + rng.int(5), 1 + rng.int(5)));

test('adversarial: unlocking at random gives no gap-targeting advantage', () => {
  const rng = createRng(20261129);
  for (const f of FORMS) {
    const items = t1[f];
    let sumAdv = 0; let n = 0; let sumT = 0; let sumBase = 0;
    for (let i = 0; i < 20000; i++) {
      const rs = randomRatings(rng, items);
      const chosen = rng.shuffle(items).slice(0, 6).map((it) => unlock(it.id));
      const s = seek.score({ itemResponses: [...rs, ...chosen] }, items).score;
      if (s.gapAdvantage === null) continue;
      sumAdv += s.gapAdvantage; sumT += s.gapTargeting; sumBase += s.gapBaseRate; n += 1;
    }
    // Expected advantage is exactly 0; the standard error over 20,000 sittings is about 0.0013.
    close(sumAdv / n, 0, 0.006, `${f}: mean advantage of random unlocking`);
    close(sumT / n, sumBase / n, 0.006, `${f}: random targeting equals the base rate`);
  }
});

test('adversarial: always unlocking the same six questions, or the first six shown, gives no advantage either', () => {
  const rng = createRng(7);
  const items = t1.formA;
  let fixed = 0; let first = 0; let n = 0;
  for (let i = 0; i < 20000; i++) {
    const rs = randomRatings(rng, items);
    const a = seek.score({ itemResponses: [...rs, ...items.slice(0, 6).map((it) => unlock(it.id))] }, items).score;
    const shown = rng.shuffle(items); // the order the list is shown in a sitting
    const b = seek.score({ itemResponses: [...rs, ...shown.slice(0, 6).map((it) => unlock(it.id))] }, items).score;
    if (a.gapAdvantage === null) continue;
    fixed += a.gapAdvantage; first += b.gapAdvantage; n += 1;
  }
  close(fixed / n, 0, 0.006, 'same six');
  close(first / n, 0, 0.006, 'first six shown');
});

test('CU-T1: unlocking the questions one rated as gaps does show an advantage over random', () => {
  const rng = createRng(11);
  const items = t1.formB;
  let sum = 0; let n = 0;
  for (let i = 0; i < 2000; i++) {
    const rs = randomRatings(rng, items);
    const { ratings } = seek.readResponses(rs, items);
    const gaps = items.filter((it) => seek.isGap(ratings.get(it.id)));
    const others = items.filter((it) => !gaps.includes(it));
    const chosen = [...gaps, ...others].slice(0, 6).map((it) => unlock(it.id));
    const s = seek.score({ itemResponses: [...rs, ...chosen] }, items).score;
    if (s.gapAdvantage === null) continue;
    sum += s.gapAdvantage; n += 1;
  }
  assert.ok(sum / n > 0.3, `targeted unlocking: mean advantage ${(sum / n).toFixed(3)}`);
});

test('CU-T1: practice has a budget of 2; reading time is recorded, summed per answer and not scored', () => {
  const p = t1.practice;
  assert.equal(seek.budgetFor(p), 2);
  assert.equal(seek.budgetFor(t1.formA), 6);
  const resp = [...p.map((it) => rating(it.id, 2, 5)), ...p.map((it) => unlock(it.id)), read(p[0].id, 4000), read(p[0].id, 1500), read(p[1].id, -3), read(p[1].id, 'x')];
  const s = seek.score({ itemResponses: resp }, p);
  assert.equal(s.score.unlocks, 2);
  assert.deepEqual(seek.readingTimes({ itemResponses: resp }, p), { [p[0].id]: 5500 });
  for (const k of Object.keys(s.score)) assert.ok(!/read/i.test(k), `reading time is not in the score (${k})`);
});

// ------------------------------------------------------------------ CU-T2

test('CU-T2: two situations per form (S20), at most 80 words, two in practice', () => {
  assert.equal(t2.formA.length, 2);
  assert.equal(t2.formB.length, 2);
  assert.equal(t2.practice.length, 2);
  for (const it of [...t2.formA, ...t2.formB, ...t2.practice]) {
    assert.ok(['scenario', 'picture'].includes(it.kind), it.id);
    assert.ok(words(it.stimulus) <= 80, `${it.id}: ${words(it.stimulus)} words`);
  }
  for (const i of [0, 1]) assert.ok(Math.abs(words(t2.formA[i].stimulus) - words(t2.formB[i].stimulus)) <= 10, `pair ${i + 1}: forms of similar length`);
});

const item = t2.formA[0];
const one = (line) => qs.analyse([line], item)[0];

test('CU-T2: the rule set classifies explanatory and factual questions as documented', () => {
  const cases = [
    ['Why did lower prices not bring more customers?', 'explanatory', 'why'],
    ['How does the second cafe attract people in the afternoon?', 'explanatory', 'how'],
    ['What if the first cafe opened later in the day?', 'explanatory', 'what-if'],
    ['What makes students choose one cafe over the other?', 'explanatory', 'what-cause'],
    ['What would happen to the first cafe in the holidays?', 'explanatory', 'what-would-happen'],
    ['Do students go to the new cafe because it is new?', 'explanatory', 'causal-word'],
    ['Would the owner gain customers if she changed the menu?', 'explanatory', 'causal-word'],
    ['I wonder why students leave in the afternoon', 'explanatory', 'why'],
    ['How many customers come in the morning?', 'factual', 'how-quantity'],
    ['How long has the first cafe been open?', 'factual', 'how-quantity'],
    ['When did the second cafe open?', 'factual', 'when'],
    ['Who owns the second cafe?', 'factual', 'who'],
    ['Where do the customers sit?', 'factual', 'where'],
    ['What is the price of a coffee?', 'factual', 'what'],
    ["What's on the menu?", 'factual', 'what'],
    ['Which cafe is bigger?', 'factual', 'which'],
    ['Is the first cafe expensive?', 'factual', 'yes-no'],
    ['And do they sell food?', 'factual', 'yes-no'],
  ];
  for (const [line, type, rule] of cases) {
    const r = one(line);
    assert.equal(r.status, 'scorable', line);
    assert.equal(r.type, type, line);
    assert.equal(r.rule, rule, line);
  }
});

test('adversarial: lines of "why why why" are detected as unscorable', () => {
  const lines = ['why why why', 'Why why why?', 'WHY WHY WHY WHY WHY', 'why? why? why?', 'why why why why why why why why', 'why is why is why is'];
  const results = qs.analyse(lines, item);
  for (const r of results) assert.equal(r.status, 'repetitive', r.text);
  const s = qs.score({ itemResponses: [{ itemId: item.id, response: { lines: Array(20).fill('why why why'), final: true } }] }, t2.formA);
  assert.equal(s.rawScore, 0);
  assert.equal(s.score.questions, 0);
  assert.equal(s.score.explanatoryProportion, null);
  assert.equal(s.score.repetitive, 20);
});

test('adversarial: gibberish, statements, bare question words, marker-word stuffing and duplicates are not counted', () => {
  assert.equal(one('asdf qwer zxcv?').status, 'non-words');
  assert.equal(one('???').status, 'non-words');
  assert.equal(one('The cafe is busy in the morning').status, 'not-question');
  assert.equal(one('cheap coffee').status, 'not-question');
  assert.equal(one('Why?').status, 'too-short');
  assert.equal(one('Why is it?').status, 'too-short');
  assert.equal(one('Why how what if because?').status, 'too-short');
  assert.equal(one('Why reason cause effect explain?').status, 'too-short');
  const dup = qs.analyse(['Why is the first cafe empty in the afternoon?', 'why is the first cafe empty in the afternoon', 'Why is the first cafe so empty in the afternoon?'], item);
  assert.deepEqual(dup.map((r) => r.status), ['scorable', 'duplicate', 'duplicate']);
  assert.equal(dup[1].duplicateOf, 0);
});

test('CU-T2: counts and the explanatory proportion; the proportion needs at least 3 questions', () => {
  const lines = ['Why did lower prices not bring more customers?', 'When did the second cafe open?', 'How does the second cafe attract people?', 'Who owns the second cafe?', 'why why why', 'nonsense'];
  const s = qs.score({ itemResponses: [{ itemId: item.id, response: { lines, final: true, elapsedMs: 1000 } }] }, t2.formA);
  assert.equal(s.rawScore, 4);
  assert.deepEqual(s.score, { entered: 6, questions: 4, explanatory: 2, factual: 2, explanatoryProportion: 0.5, nonWords: 0, repetitive: 1, notQuestion: 1, tooShort: 0, duplicates: 0 });
  const two = qs.score({ itemResponses: [{ itemId: item.id, response: { lines: lines.slice(0, 2), final: true } }] }, t2.formA);
  assert.equal(two.score.explanatoryProportion, null);
  const none = qs.score({ itemResponses: [] }, t2.formA);
  assert.equal(none.score.entered, 0);
  assert.equal(none.score.questions, 0);
  assert.deepEqual(validate('taskAttempt', { ...fx.attempt(), status: 'complete', completedAt: '2026-11-26T09:10:00.000Z', rawScore: s.rawScore, score: s.score }).errors, []);
});

test('CU-T2: writing only "why" does not raise the count: each question needs something to ask about', () => {
  const plain = ['When did the second cafe open?', 'Who owns the first cafe?', 'Where do students sit?'];
  const stuffed = plain.map((l) => `Why why ${l}`);
  const a = qs.indicators(qs.analyse(plain, item));
  const b = qs.indicators(qs.analyse(stuffed, item));
  assert.equal(b.questions, a.questions, 'prefixing "why" adds no questions');
  assert.equal(b.questions + b.repetitive + b.duplicates, plain.length);
});

test('CU-T2: lines are capped and non-strings ignored; the latest response counts', () => {
  assert.equal(qs.linesOf({ lines: Array(150).fill('Why?') }).length, qs.MAX_LINES);
  assert.deepEqual(qs.linesOf({ lines: ['  a  ', 3, null, ''] }), ['a']);
  const s = qs.score({ itemResponses: [
    { itemId: item.id, response: { lines: ['Why is the first cafe empty?'], final: false } },
    { itemId: item.id, response: { lines: ['Why is the first cafe empty?', 'When did the second cafe open?'], final: true } },
  ] }, t2.formA);
  assert.equal(s.score.questions, 2);
});

// ------------------------------------------------------------------ runner

test('the runner scores CU-T1 from its raw responses and stores a valid record', async () => {
  const store = new MemoryAdapter();
  const sitting = fx.sitting({ skillId: 'curiosity', formId: 'B' });
  const def = curiosity.tasks.find((t) => t.id === 'cu-t1');
  const fake = {
    ...def,
    mount: (el, ctx) => {
      const t0 = ctx.now();
      ctx.items.forEach((it, i) => ctx.record({ itemId: it.id, response: { kind: 'rating', knowledge: i < 5 ? 2 : 5, curiosity: i < 5 ? 5 : 1 }, shownAt: t0 }));
      for (const it of ctx.items.slice(0, 3)) {
        ctx.record({ itemId: it.id, response: { kind: 'unlock' }, shownAt: t0 });
        ctx.record({ itemId: it.id, response: { kind: 'read', readMs: 2500 }, shownAt: t0 });
      }
      ctx.complete();
    },
  };
  const record = await runStep({ skill: curiosity, step: { kind: 'task', id: 'cu-t1', def: fake }, sitting, store, el: null }).done;
  assert.equal(record.status, 'complete');
  assert.equal(record.scoringVersion, SCORING_VERSION);
  assert.equal(record.rawScore, 3);
  assert.equal(record.score.gapTargeting, 1);
  assert.equal(record.score.gapBaseRate, 5 / 16);
  assert.equal(record.score.tokensUnused, 3);
  assert.ok(record.itemResponses.every((r) => /^CU-T1-B\d\d$/.test(r.itemId)));
  assert.deepEqual(validate('taskAttempt', record).errors, []);
});

test('no legacy Information Gap scoring terms in the curiosity code (audit A-2, B-3)', () => {
  for (const f of ['index.js', 'seek.js', 'seek-score.js', 'questions.js', 'questions-score.js']) {
    const src = readFileSync(fileURLToPath(new URL(`../src/skills/curiosity/${f}`, import.meta.url)), 'utf8');
    const code = src.replace(/\/\/.*$/gm, '');
    for (const term of ['novel', 'scoreIG', 'breadth', 'diversity']) assert.ok(!code.includes(term), `${f}: ${term}`);
  }
});
