// Self-report content and scoring (S6, scoringVersion 1.0.0-draft; docs/SCORING.md, Self-report).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SKILL_CATALOGUE, validateContent, loadSkills, SKILL_MODULES, stepsFor } from '../src/skills/registry.js';
import { runStep, isProgrammeEnd } from '../src/skills/runner.js';
import {
  keyed, scoreSelfReport, screensOf, qualityIndicators, latestResponses, AGREEMENT_SCALE,
  FAST_MEDIAN_MS, LONG_RUN_MIN,
} from '../src/skills/common/self-report-score.js';
import { MemoryAdapter } from '../src/core/store.js';
import { validate } from '../src/core/schema.js';
import { SCORING_VERSION } from '../src/core/version.js';
import * as fx from './fixtures.mjs';

const content = Object.fromEntries(await Promise.all(SKILL_CATALOGUE.map(async (s) => [s.id, await import(`../content/${s.id}/self-report.js`)])));
const facetsOf = (skillId) => SKILL_CATALOGUE.find((s) => s.id === skillId).facets.map((f) => f.code);
const T0 = Date.parse('2026-11-27T09:00:00.000Z');
const iso = (ms) => new Date(ms).toISOString();

/** Responses to `items`, one screen per facet, each item answered `gapMs` after the previous one. */
function answers(items, value, { gapMs = 3000 } = {}) {
  const out = [];
  let t = T0;
  for (const screen of screensOf(items)) {
    const shown = t;
    let rt = 0;
    for (const it of screen.items) {
      rt += gapMs;
      out.push({ itemId: it.id, response: typeof value === 'function' ? value(it) : value, rtMs: rt, shownAt: iso(shown) });
    }
    t = shown + rt + 1000;
  }
  return out;
}

// ---------------------------------------------------------------------------- content

test('every skill has a valid self-report content module with no practice pool', () => {
  for (const s of SKILL_CATALOGUE) {
    const c = content[s.id];
    assert.deepEqual(validateContent(c), [], s.id);
    assert.deepEqual(c.practice, [], `${s.id}: a self-report has no practice pool`);
  }
});

test('both forms show the same items, every item of sets A and B (D-1)', () => {
  for (const s of SKILL_CATALOGUE) {
    const c = content[s.id];
    assert.equal(c.sameForms, true, s.id);
    assert.deepEqual(c.formA.map((it) => it.id), [...c.setA, ...c.setB].map((it) => it.id), `${s.id}: form A is set A then set B`);
    assert.deepEqual(c.formB.map((it) => it.id), c.formA.map((it) => it.id), `${s.id}: form B is form A`);
    assert.ok(c.formA.length >= 16 && c.formA.length <= 20, `${s.id}: ${c.formA.length} items`);
  }
  // validateContent refuses forms that differ when sameForms is set.
  const c = content.critical;
  assert.deepEqual(validateContent({ ...c, formB: c.setB }), ['formB: must list the same items as formA, in the same order (sameForms)']);
  assert.deepEqual(validateContent({ ...c, formB: [...c.formA].reverse() }), ['formB: must list the same items as formA, in the same order (sameForms)']);
});

test('each set has 8 to 10 items, covers every facet, and sets A and B are parallel', () => {
  for (const s of SKILL_CATALOGUE) {
    const codes = facetsOf(s.id);
    for (const form of ['setA', 'setB']) {
      const items = content[s.id][form];
      assert.ok(items.length >= 8 && items.length <= 10, `${s.id} ${form}: ${items.length} items`);
      for (const it of items) assert.ok(codes.includes(it.facet), `${it.id}: facet ${it.facet} is not a facet of ${s.id}`);
      for (const code of codes) assert.ok(items.filter((it) => it.facet === code).length >= 2, `${s.id} ${form}: ${code} needs at least 2 items`);
    }
    for (const code of codes) {
      const n = (form) => content[s.id][form].filter((it) => it.facet === code).length;
      assert.equal(n('setA'), n('setB'), `${s.id} ${code}: same number of items in both sets`);
    }
  }
});

test('keying is recorded per item and balanced: about half positive, half negative', () => {
  for (const s of SKILL_CATALOGUE) {
    for (const form of ['setA', 'setB', 'formA']) {
      const items = content[s.id][form];
      for (const it of items) assert.ok(it.keying === '+' || it.keying === '-', `${it.id}: keying`);
      const pos = items.filter((it) => it.keying === '+').length;
      assert.ok(Math.abs(pos - (items.length - pos)) <= 1, `${s.id} ${form}: ${pos} positive of ${items.length}`);
    }
    for (const code of facetsOf(s.id)) {
      const both = [...content[s.id].setA, ...content[s.id].setB].filter((it) => it.facet === code);
      assert.ok(both.some((it) => it.keying === '+') && both.some((it) => it.keying === '-'), `${s.id} ${code}: both keyings`);
    }
  }
});

test('items are drafts with a recorded source; IPIP items cite their code, scale and original wording', () => {
  for (const s of SKILL_CATALOGUE) {
    const c = content[s.id];
    for (const it of [...c.setA, ...c.setB, ...c.retrospective]) {
      assert.equal(it.status, 'draft', it.id);
      assert.match(it.id, new RegExp(`^${it.facet.slice(0, 2)}-SR-[ABR]\\d{2}$`), it.id);
      assert.ok(it.source && (it.source.type === 'new' || it.source.type === 'ipip'), `${it.id}: source`);
      if (it.source.type === 'ipip') {
        assert.match(it.source.code, /^[A-Z]\d+$/, `${it.id}: IPIP item code`);
        assert.ok(it.source.scale.startsWith('IPIP '), `${it.id}: IPIP scale`);
        assert.equal(it.source.key, it.keying, `${it.id}: keyed as on the IPIP scale`);
        assert.equal(it.text, `I ${it.source.original.replace(/^Am /, 'am ').replace(/^([A-Z])/, (m) => m.toLowerCase())}`, `${it.id}: IPIP wording kept`);
      }
    }
  }
});

test('statements are plain: one sentence, straight quotes, no double negatives, no duplicates', () => {
  const seen = new Set();
  for (const s of SKILL_CATALOGUE) {
    const c = content[s.id];
    for (const it of [...c.setA, ...c.setB, ...c.retrospective]) {
      assert.match(it.text, /^[A-Z][^.!?]*\.$/, `${it.id}: one sentence ending in a full stop`);
      assert.doesNotMatch(it.text, /[‘’“”]/, `${it.id}: straight quotes`);
      const negations = (it.text.match(/\b(not|never|no|nobody|nothing|without|n't)\b|n't\b/gi) || []).length;
      assert.ok(negations <= 1, `${it.id}: at most one negation (no double negatives)`);
      // The retrospective stem alone is 17 words (build plan S6), so those items may be longer.
      const max = it.retrospective ? 26 : 20;
      assert.ok(it.text.split(' ').length <= max, `${it.id}: at most ${max} words`);
      assert.ok(!seen.has(it.text), `${it.id}: duplicate statement`);
      seen.add(it.text);
    }
  }
});

test('no forced-choice or faking items exist', () => {
  for (const s of SKILL_CATALOGUE) {
    for (const it of [...content[s.id].setA, ...content[s.id].setB, ...content[s.id].retrospective]) {
      assert.ok(!('options' in it) && !('scores' in it), `${it.id}: no forced-choice fields`);
      assert.doesNotMatch(it.text, /^I have never\b/i, `${it.id}: no lie-scale item`);
      assert.deepEqual(Object.keys(it).filter((k) => !['id', 'status', 'facet', 'keying', 'scale', 'text', 'source', 'retrospective'].includes(k)), [], it.id);
    }
  }
});

test('one retrospective item per facet, positively keyed, with the D-57 stem', () => {
  for (const s of SKILL_CATALOGUE) {
    const r = content[s.id].retrospective;
    assert.deepEqual(r.map((it) => it.facet), facetsOf(s.id), s.id);
    for (const it of r) {
      assert.equal(it.retrospective, true);
      assert.equal(it.keying, '+');
      assert.ok(it.text.startsWith('At the start of the programme, I was good at '), it.id);
    }
  }
});

test('the agreement scale has five labelled points', () => {
  assert.deepEqual(AGREEMENT_SCALE, ['Strongly disagree', 'Disagree', 'Neither agree nor disagree', 'Agree', 'Strongly agree']);
});

// ---------------------------------------------------------------------------- reverse keying

test('keyed() reverses negatively keyed items and leaves positive items as answered', () => {
  for (let v = 1; v <= 5; v++) {
    assert.equal(keyed(v, '+'), v);
    assert.equal(keyed(v, '-'), 6 - v);
  }
  assert.throws(() => keyed(0, '+'), RangeError);
  assert.throws(() => keyed(3, '?'), RangeError);
});

test('facet means use reversed scores for negative items; the skill mean is the mean of facet means', () => {
  const items = [
    { id: 'X1', facet: 'F1', keying: '+' },
    { id: 'X2', facet: 'F1', keying: '-' },
    { id: 'X3', facet: 'F2', keying: '+' },
    { id: 'X4', facet: 'F2', keying: '+' },
    { id: 'X5', facet: 'F2', keying: '-' },
  ];
  const r = (itemId, response) => ({ itemId, response, rtMs: 2000, shownAt: iso(T0) });
  // Strong on both facets: agree with positives, disagree with negatives.
  const strong = scoreSelfReport({ responses: [r('X1', 5), r('X2', 1), r('X3', 4), r('X4', 5), r('X5', 2)] }, items, ['F1', 'F2']);
  assert.deepEqual(strong.score, { F1: 5, F2: 13 / 3, skill: (5 + 13 / 3) / 2 });
  // The mirror pattern scores at the other end: agreement alone never raises the score.
  const weak = scoreSelfReport({ responses: [r('X1', 1), r('X2', 5), r('X3', 2), r('X4', 1), r('X5', 4)] }, items, ['F1', 'F2']);
  assert.deepEqual(weak.score, { F1: 1, F2: 5 / 3, skill: (1 + 5 / 3) / 2 });
});

test('real content: answering in the direction of the facet gives 5, the opposite gives 1', () => {
  for (const s of SKILL_CATALOGUE) {
    for (const form of ['formA', 'formB']) {
      const items = content[s.id][form];
      const high = scoreSelfReport({ responses: answers(items, (it) => (it.keying === '+' ? 5 : 1)) }, items, facetsOf(s.id)).score;
      const low = scoreSelfReport({ responses: answers(items, (it) => (it.keying === '+' ? 1 : 5)) }, items, facetsOf(s.id)).score;
      for (const k of [...facetsOf(s.id), 'skill']) {
        assert.equal(high[k], 5, `${s.id} ${form} ${k}`);
        assert.equal(low[k], 1, `${s.id} ${form} ${k}`);
      }
    }
  }
});

test('the score is on the 1 to 5 scale and has only facet codes and "skill": no consistency statistic', () => {
  const items = content.critical.setA;
  const out = scoreSelfReport({ responses: answers(items, 3) }, items, facetsOf('critical'));
  assert.deepEqual(Object.keys(out.score), ['CT1', 'CT2', 'CT3', 'CT4', 'skill']);
  for (const v of Object.values(out.score)) assert.ok(v >= 1 && v <= 5);
  assert.deepEqual(Object.keys(out).sort(), ['quality', 'score']);
  assert.ok(!JSON.stringify(out).match(/consisten|faking|split/i));
});

// ---------------------------------------------------------------------------- straight-lining

test('straight-liners get the score their answers imply, with no penalty, and the quality flag set', () => {
  const items = content.collaboration.setA;
  const codes = facetsOf('collaboration');
  for (let v = 1; v <= 5; v++) {
    const out = scoreSelfReport({ responses: answers(items, v) }, items, codes);
    // Expected score computed independently from the keying: no adjustment of any kind.
    const expected = {};
    for (const c of codes) {
      const f = items.filter((it) => it.facet === c);
      expected[c] = f.reduce((n, it) => n + (it.keying === '+' ? v : 6 - v), 0) / f.length;
    }
    expected.skill = codes.reduce((n, c) => n + expected[c], 0) / codes.length;
    assert.deepEqual(out.score, expected, `all ${v}`);
    assert.equal(out.quality.straightLining, true, `all ${v}`);
    assert.equal(out.quality.longestRun, items.length);
    assert.equal(out.quality.longRun, true);
    assert.equal(out.quality.missing, 0);
  }
  // Balanced keying keeps a straight-liner near the midpoint: all "Agree" on form A.
  const agree = scoreSelfReport({ responses: answers(items, 4) }, items, codes).score;
  assert.deepEqual(agree, { CO1: 10 / 3, CO2: 8 / 3, CO3: 10 / 3, skill: 28 / 9 });
  assert.ok(Math.abs(agree.skill - 3) < 0.5, 'midpoint-adjacent');
  // All "Neither agree nor disagree" is exactly the midpoint.
  assert.equal(scoreSelfReport({ responses: answers(items, 3) }, items, codes).score.skill, 3);
});

test('straight-lining on every form of every skill stays within half a point of the midpoint', () => {
  for (const s of SKILL_CATALOGUE) {
    for (const form of ['formA', 'formB']) {
      const items = content[s.id][form];
      for (const v of [1, 2, 4, 5]) {
        const skill = scoreSelfReport({ responses: answers(items, v) }, items, facetsOf(s.id)).score.skill;
        assert.ok(Math.abs(skill - 3) <= 0.5, `${s.id} ${form} all ${v}: ${skill}`);
      }
    }
  }
});

test('varied answers are not flagged; long identical runs and fast responding are', () => {
  const items = content.communication.setB;
  const codes = facetsOf('communication');
  const varied = scoreSelfReport({ responses: answers(items, (it) => (it.keying === '+' ? 4 : 2)) }, items, codes).quality;
  assert.equal(varied.straightLining, false);
  assert.equal(varied.fastResponding, false);
  assert.equal(varied.medianItemMs, 3000);
  assert.ok(varied.longestRun < LONG_RUN_MIN);
  assert.equal(varied.longRun, false);

  // A run of LONG_RUN_MIN identical answers, then different ones: longRun but not straight-lining.
  let i = 0;
  const run = scoreSelfReport({ responses: answers(items, () => (i++ < LONG_RUN_MIN ? 4 : 1)) }, items, codes).quality;
  assert.equal(run.longestRun, LONG_RUN_MIN);
  assert.equal(run.longRun, true);
  assert.equal(run.straightLining, false);

  // Fast: 400 ms per item.
  const fast = scoreSelfReport({ responses: answers(items, (it) => (it.keying === '+' ? 4 : 2), { gapMs: 400 }) }, items, codes);
  assert.equal(fast.quality.medianItemMs, 400);
  assert.ok(fast.quality.medianItemMs < FAST_MEDIAN_MS);
  assert.equal(fast.quality.fastResponding, true);
  // Quality indicators never change the score.
  const slow = scoreSelfReport({ responses: answers(items, (it) => (it.keying === '+' ? 4 : 2), { gapMs: 5000 }) }, items, codes);
  assert.deepEqual(fast.score, slow.score);
});

test('time per item is the gap between answers on the same screen', () => {
  const items = [
    { id: 'X1', facet: 'F1', keying: '+' }, { id: 'X2', facet: 'F1', keying: '+' }, { id: 'X3', facet: 'F1', keying: '-' },
  ];
  const r = (itemId, response, rtMs) => ({ itemId, response, rtMs, shownAt: iso(T0) });
  const q = qualityIndicators(items, latestResponses([r('X1', 4, 2000), r('X2', 3, 2500), r('X3', 2, 6500)]));
  assert.equal(q.medianItemMs, 2000); // gaps 2000, 500, 4000
});

// ---------------------------------------------------------------------------- missing items

test('missing items are handled explicitly: a facet needs at least half its items answered', () => {
  const items = content.collaboration.setA; // three items per facet
  const codes = facetsOf('collaboration');
  const all = answers(items, (it) => (it.keying === '+' ? 5 : 1));
  const without = (ids) => all.filter((r) => !ids.includes(r.itemId));

  // One of three CO1 items missing: 2 of 3 answered, facet scored from the two.
  const one = scoreSelfReport({ responses: without(['CO-SR-A01']) }, items, codes);
  assert.equal(one.score.CO1, 5);
  assert.equal(one.score.skill, 5);
  assert.equal(one.quality.missing, 1);
  assert.equal(one.quality.answered, items.length - 1);

  // Two of three CO1 items missing: fewer than half answered, so CO1 and the skill mean are null.
  const two = scoreSelfReport({ responses: without(['CO-SR-A01', 'CO-SR-A02']) }, items, codes);
  assert.equal(two.score.CO1, null);
  assert.equal(two.score.CO2, 5);
  assert.equal(two.score.skill, null);
  assert.equal(two.quality.missing, 2);

  // Two items per facet (critical thinking): one answered is half, which is enough.
  const ct = content.critical.setA;
  const ctAll = answers(ct, (it) => (it.keying === '+' ? 4 : 2));
  const half = scoreSelfReport({ responses: ctAll.filter((r) => r.itemId !== 'CT-SR-A01') }, ct, facetsOf('critical'));
  assert.equal(half.score.CT1, 4);
  const none = scoreSelfReport({ responses: ctAll.filter((r) => !['CT-SR-A01', 'CT-SR-A09'].includes(r.itemId)) }, ct, facetsOf('critical'));
  assert.equal(none.score.CT1, null);
  assert.equal(none.score.skill, null);
});

test('no responses: every score null, quality says nothing was answered and flags nothing', () => {
  const items = content.curiosity.setB;
  const out = scoreSelfReport({ responses: [] }, items, facetsOf('curiosity'));
  assert.deepEqual(out.score, { CU1: null, CU2: null, CU3: null, skill: null });
  assert.deepEqual(out.quality, { items: 9, answered: 0, missing: 9, straightLining: false, medianItemMs: null, fastResponding: false, longestRun: 0, longRun: false });
});

test('invalid values count as missing; other forms\' items are ignored; the latest answer counts', () => {
  const items = [{ id: 'X1', facet: 'F1', keying: '+' }, { id: 'X2', facet: 'F1', keying: '-' }];
  const r = (itemId, response) => ({ itemId, response, rtMs: 2000, shownAt: iso(T0) });
  for (const bad of [0, 6, 2.5, '4', null, { v: 4 }]) {
    const out = scoreSelfReport({ responses: [r('X1', bad), r('X2', 2)] }, items, ['F1']);
    assert.equal(out.score.F1, 4, `bad value ${JSON.stringify(bad)} ignored`);
    assert.equal(out.quality.missing, 1);
  }
  const other = scoreSelfReport({ responses: [r('X1', 5), r('X2', 1), r('Y9', 1)] }, items, ['F1']);
  assert.equal(other.score.F1, 5);
  const changed = scoreSelfReport({ responses: [r('X1', 1), r('X2', 1), r('X1', 5)] }, items, ['F1']);
  assert.equal(changed.score.F1, 5, 'the changed answer counts, not the first');
  // A later invalid entry replaces an earlier valid one: the item is then missing, explicitly.
  const cleared = scoreSelfReport({ responses: [r('X1', 5), r('X2', 1), r('X1', null)] }, items, ['F1']);
  assert.equal(cleared.score.F1, 5);
  assert.equal(cleared.quality.missing, 1);
});

// ---------------------------------------------------------------------------- retrospective

test('isProgrammeEnd is true only for assessment sittings whose code ends in E (D-2)', () => {
  const prog = (window, end = false) => {
    const code = `SEP26-${window}${end ? 'E' : ''}`;
    return fx.sitting({ windowId: `programme:${code}`, programme: { code, window, end, skillOrder: ['_example'], position: 0 } });
  };
  assert.equal(isProgrammeEnd(prog(1)), false);
  assert.equal(isProgrammeEnd(prog(2)), false, 'an even window is not the end without E (pilot window 2, D-63)');
  assert.equal(isProgrammeEnd(prog(2, true)), true);
  assert.equal(isProgrammeEnd(prog(3, true)), true, 'a programme with three windows ends at 3');
  assert.equal(isProgrammeEnd(fx.sitting()), false);
  assert.equal(isProgrammeEnd(fx.sitting({ mode: 'practice', formId: 'practice', windowId: null })), false);
});

async function runSelfReport(skillId, sitting, respond) {
  const reg = await loadSkills(SKILL_MODULES);
  const skill = reg.get(skillId);
  const step = stepsFor(skill, 'assessment')[0];
  const shown = [];
  const def = { ...step.def, mount: (el, ctx) => { shown.push(...ctx.items); for (const it of ctx.items) ctx.record({ itemId: it.id, response: respond(it), shownAt: T0, answeredAt: T0 + 2000 }); ctx.complete(); } };
  const record = await runStep({ skill, step: { ...step, def }, sitting, store: new MemoryAdapter(), el: null, now: () => T0 + 5000 }).done;
  return { record, shown };
}

test('retrospective items are shown and scored only in an end-of-programme sitting, apart from the skill score', async () => {
  const base = { skillId: 'creativity', formId: 'B' };
  const start = await runSelfReport('creativity', fx.sitting({ ...base, windowId: 'programme:SEP26-1', programme: { code: 'SEP26-1', window: 1, end: false, skillOrder: ['creativity'], position: 0 } }), (it) => (it.keying === '+' ? 4 : 2));
  assert.equal(start.shown.some((it) => it.retrospective), false);
  assert.equal(start.record.retrospective, undefined);

  const endSitting = fx.sitting({ ...base, windowId: 'programme:SEP26-2E', programme: { code: 'SEP26-2E', window: 2, end: true, skillOrder: ['creativity'], position: 0 } });
  const end = await runSelfReport('creativity', endSitting, (it) => (it.retrospective ? 2 : it.keying === '+' ? 4 : 2));
  assert.deepEqual(end.shown.filter((it) => it.retrospective).map((it) => it.id), ['CR-SR-R05', 'CR-SR-R06', 'CR-SR-R07', 'CR-SR-R08']);
  assert.deepEqual(end.record.retrospective, { CR1: 2, CR2: 2, CR3: 2, CR4: 2 });
  assert.deepEqual(end.record.score, start.record.score, 'retrospective answers never change the skill score');
  assert.equal(end.record.quality.items, 16, 'quality is computed over the form\'s items only (sets A and B, D-1)');
  assert.deepEqual(validate('selfReport', end.record).errors, []);

  const self = await runSelfReport('creativity', fx.sitting(base), () => 3);
  assert.equal(self.shown.some((it) => it.retrospective), false, 'self-directed sittings have no retrospective items');
});

test('a completed self-report stores score, quality and the current scoringVersion, and validates', async () => {
  const { record } = await runSelfReport('collaboration', fx.sitting({ skillId: 'collaboration' }), () => 4);
  assert.equal(record.scoringVersion, SCORING_VERSION);
  assert.equal(record.quality.straightLining, true);
  const items = content.collaboration.formA;
  const codes = facetsOf('collaboration');
  const facet = (c) => { const f = items.filter((it) => it.facet === c); return f.reduce((n, it) => n + (it.keying === '+' ? 4 : 2), 0) / f.length; };
  assert.equal(record.score.skill, codes.reduce((n, c) => n + facet(c), 0) / codes.length);
  assert.deepEqual(validate('selfReport', record).errors, []);
});

test('quality and retrospective may not be stored on an in-progress self-report', () => {
  const r = fx.selfReport({ status: 'in-progress', score: null, completedAt: null, quality: { items: 1, answered: 0, missing: 1, straightLining: false, medianItemMs: null, fastResponding: false, longestRun: 0, longRun: false } });
  assert.ok(validate('selfReport', r).errors.some((e) => e.path === '$.quality'));
});

// ---------------------------------------------------------------------------- S18: revision (R-24)

// The items the psychometric review flagged (docs/OPEN-DECISIONS.md R-24), and the three kept.
const R24 = [
  'CO-SR-A07', 'CO-SR-A08', 'CO-SR-B02', 'CO-SR-B05', 'CO-SR-B06', 'CO-SR-B07',
  'CU-SR-A05', 'CU-SR-A09', 'CU-SR-B03', 'CU-SR-B08', 'CU-SR-B09',
  'CT-SR-A02', 'CT-SR-A04', 'CT-SR-A06', 'CT-SR-B03', 'CT-SR-B04',
  'CR-SR-A02', 'CR-SR-A06', 'CR-SR-A08', 'CR-SR-B01', 'CR-SR-B02', 'CR-SR-B06', 'CR-SR-B07',
  'CM-SR-A02', 'CM-SR-A06', 'CM-SR-B02', 'CM-SR-B05',
];
const KEPT = ['CO-SR-A08', 'CO-SR-B02', 'CO-SR-B07'];
const allRetired = () => SKILL_CATALOGUE.flatMap((s) => content[s.id].retired);
const sourceOf = await Promise.all(SKILL_CATALOGUE.map(async (s) => {
  const { readFile } = await import('node:fs/promises');
  return readFile(new URL(`../content/${s.id}/self-report.js`, import.meta.url), 'utf8');
}));

test('every R-24 item is either retired with a replacement or kept with a KEEP note (S18)', () => {
  const retired = new Map(allRetired().map((it) => [it.id, it]));
  const live = new Map(SKILL_CATALOGUE.flatMap((s) => content[s.id].formA).map((it) => [it.id, it]));
  for (const id of R24) {
    if (KEPT.includes(id)) {
      assert.ok(live.has(id), `${id}: kept, so still on the form`);
      assert.ok(!retired.has(id), id);
      const src = sourceOf.find((t) => t.includes(`'${id}'`));
      const before = src.slice(0, src.indexOf(`item('${id}'`));
      assert.match(before.slice(before.lastIndexOf('item(')), /KEEP \(S18, R-24\): /, `${id}: a KEEP note with the reason`);
      continue;
    }
    assert.ok(retired.has(id), `${id}: retired`);
    assert.ok(!live.has(id), `${id}: no longer shown`);
    const old = retired.get(id);
    const next = live.get(old.replacedBy);
    assert.ok(next, `${id}: its replacement ${old.replacedBy} is on the form`);
    assert.equal(next.status, 'draft', `${next.id}: a revision is draft`);
    assert.equal(next.keying, old.keying, `${next.id}: keeps the keying, so each facet stays balanced`);
    assert.equal(next.facet, old.facet, `${next.id}: keeps the facet`);
    assert.equal(next.id.slice(0, 7), id.slice(0, 7), `${next.id}: stays in the same set`);
  }
  assert.deepEqual([...retired.keys()].sort(), R24.filter((id) => !KEPT.includes(id)).sort(), 'nothing else is retired');
});

test('a retired ID is never reused and the replacement takes the old item\'s place (S18)', () => {
  for (const s of SKILL_CATALOGUE) {
    const c = content[s.id];
    const live = new Set([...c.formA, ...c.retrospective].map((it) => it.id));
    for (const it of c.retired) {
      assert.equal(it.retired, true);
      assert.equal(it.scale, 'agreement', `${it.id}: retired items were only ever shown on the agreement scale`);
      assert.ok(!live.has(it.id), `${it.id}: retired IDs are not live`);
      const n = (id) => Number(id.slice(-2));
      const set = it.id[6] === 'A' ? c.setA : c.setB;
      assert.ok(n(it.replacedBy) > Math.max(...set.filter((x) => !c.retired.some((r) => r.replacedBy === x.id)).map((x) => n(x.id))), `${it.replacedBy}: a new number, after every original item of the set`);
    }
  }
  // validateContent refuses a retired item without a replacement, or one that reuses a live ID.
  const c = content.critical;
  assert.ok(validateContent({ ...c, retired: [{ ...c.retired[0], replacedBy: 'CT-SR-Z99' }] }).some((e) => /replacedBy CT-SR-Z99/.test(e)));
  assert.ok(validateContent({ ...c, retired: [{ ...c.retired[0], id: 'CT-SR-A01' }] }).some((e) => /also used/.test(e)));
  assert.ok(validateContent({ ...c, retired: [{ ...c.retired[0], retired: undefined }] }).some((e) => /retired: true/.test(e)));
  assert.ok(validateContent({ ...c, formA: [{ ...c.formA[0], scale: 'likert' }, ...c.formA.slice(1)], formB: [{ ...c.formA[0], scale: 'likert' }, ...c.formA.slice(1)] }).some((e) => /scale must be/.test(e)));
});

test('revised items follow the S18 writing rules', () => {
  const revised = new Set(allRetired().map((it) => it.replacedBy));
  for (const s of SKILL_CATALOGUE) {
    for (const it of content[s.id].formA.filter((x) => revised.has(x.id))) {
      const words = it.text.split(/\s+/).length;
      assert.ok(words <= 20, `${it.id}: ${words} words`);
      assert.doesNotMatch(it.text, /^If\b/, `${it.id}: no conditional premise`);
      // "Two or three" ideas and an example list ("u" or "thx") join no second behaviour.
      assert.doesNotMatch(it.text.replace(/two or three|"u" or "thx"/g, ''), /\b(and|or)\b/, `${it.id}: one behaviour (no "and" or "or")`);
      if (it.keying === '-') assert.doesNotMatch(it.text, /\b(not|rarely|without|never)\b/i, `${it.id}: low pole without a negation word`);
      assert.doesNotMatch(it.text, /\b(bias|overconfident|more confident than)\b/i, `${it.id}: no report of an unobservable bias`);
      assert.equal(it.source.type, 'new');
    }
  }
});

// ---------------------------------------------------------------------------- S18: response scale (D-72)

test('the frequency scale has five labelled points from Never to Always', async () => {
  const { FREQUENCY_SCALE, scaleLabels } = await import('../src/skills/common/self-report-score.js');
  assert.deepEqual([...FREQUENCY_SCALE], ['Never', 'Rarely', 'Sometimes', 'Often', 'Always']);
  assert.equal(scaleLabels('frequency'), FREQUENCY_SCALE);
  assert.equal(scaleLabels('agreement'), AGREEMENT_SCALE);
});

test('every item names a scale; frequency items read as behaviours with no frequency word of their own', () => {
  for (const s of SKILL_CATALOGUE) {
    const c = content[s.id];
    for (const it of [...c.formA, ...c.retrospective, ...c.retired]) assert.ok(['agreement', 'frequency'].includes(it.scale), `${it.id}: scale`);
    for (const it of c.retrospective) assert.equal(it.scale, 'agreement', `${it.id}: a judgement of skill, not a behaviour`);
    for (const it of c.formA.filter((x) => x.scale === 'frequency')) {
      assert.doesNotMatch(it.text, /\b(rarely|usually|often|always|never|sometimes|mostly|prefer|am an?)\b/i, `${it.id}: would clash with the frequency labels`);
    }
  }
});

test('the arm is assigned per participant, stable, about half each way and independent of the form order', async () => {
  const { assignResponseScale } = await import('../src/skills/common/self-report-score.js');
  const { firstForm } = await import('../src/skills/runner.js');
  const { newParticipantId } = await import('../src/core/ids.js');
  const { createRng } = await import('../src/core/rng.js');
  const rng = createRng(18);
  const random = (b) => { for (let i = 0; i < b.length; i += 1) b[i] = rng.int(256); };
  const n = 4000;
  const cells = { 'A|agreement': 0, 'A|frequency': 0, 'B|agreement': 0, 'B|frequency': 0 };
  for (let i = 0; i < n; i += 1) {
    const id = newParticipantId(random);
    const arm = assignResponseScale(id);
    assert.equal(assignResponseScale(id), arm, 'the same code always gets the same arm');
    cells[`${firstForm(id)}|${arm}`] += 1;
  }
  // Chi-square test of independence on the 2 x 2 table (1 df; 10.83 is the 0.001 critical value).
  const row = (f) => cells[`${f}|agreement`] + cells[`${f}|frequency`];
  const col = (a) => cells[`A|${a}`] + cells[`B|${a}`];
  let chi = 0;
  for (const f of ['A', 'B']) for (const a of ['agreement', 'frequency']) { const e = (row(f) * col(a)) / n; chi += (cells[`${f}|${a}`] - e) ** 2 / e; }
  assert.ok(chi < 10.83, `arm independent of form order (chi-square ${chi.toFixed(2)})`);
  assert.ok(Math.abs(col('frequency') / n - 0.5) < 0.03, `about half on each arm (${col('frequency')} of ${n})`);
  assert.equal(assignResponseScale('P-ANY', { design: 'agreement' }), 'agreement', 'a fixed design overrides the draw');
  assert.equal(assignResponseScale('P-ANY', { design: 'frequency' }), 'frequency');
  assert.throws(() => assignResponseScale('P-ANY', { design: 'random' }), RangeError);
});

test('itemScale: frequency only for a frequency item on the frequency arm', async () => {
  const { itemScale } = await import('../src/skills/common/self-report-score.js');
  assert.equal(itemScale({ scale: 'frequency' }, 'frequency'), 'frequency');
  assert.equal(itemScale({ scale: 'agreement' }, 'frequency'), 'agreement');
  assert.equal(itemScale({ scale: 'frequency' }, 'agreement'), 'agreement');
  assert.equal(itemScale({}, 'frequency'), 'agreement');
});

test('a new self-report records the participant\'s arm, and validates', async () => {
  const { assignResponseScale } = await import('../src/skills/common/self-report-score.js');
  const sitting = fx.sitting({ skillId: 'critical' });
  const { record } = await runSelfReport('critical', sitting, () => 3);
  assert.equal(record.responseScale, assignResponseScale(sitting.participantId));
  assert.deepEqual(validate('selfReport', record).errors, []);
});

test('scores are the same on both arms for the same answers: the formula does not depend on the scale', () => {
  const items = content.communication.formA;
  const codes = facetsOf('communication');
  const r = answers(items, (it) => (it.keying === '+' ? 4 : 2));
  assert.deepEqual(scoreSelfReport({ responses: r, responseScale: 'frequency' }, items, codes), scoreSelfReport({ responses: r, responseScale: 'agreement' }, items, codes));
});

// ---------------------------------------------------------------------------- S18: rescoring old records

test('a record answered before the revision is rescored on the retired items it answered, as before', async () => {
  const { itemsAnsweredOn } = await import('../src/skills/common/self-report-score.js');
  const { rescoreRecord } = await import('../src/report/rescore.js');
  const c = content.creativity;
  const codes = facetsOf('creativity');
  // The form as it stood before S18: each replacement swapped back to the item it replaced.
  const oldForm = c.formA.map((it) => c.retired.find((r) => r.replacedBy === it.id) || it);
  const value = (it) => (Number(it.id.slice(-2)) % 5) + 1;
  const responses = answers(oldForm, value);
  const before = scoreSelfReport({ responses }, oldForm, codes);

  const used = itemsAnsweredOn(c.formA, c.retired, responses);
  assert.deepEqual(used.map((it) => it.id), oldForm.map((it) => it.id), 'the retired items stand in for their replacements');
  assert.deepEqual(itemsAnsweredOn(c.formA, c.retired, answers(c.formA, 3)).map((it) => it.id), c.formA.map((it) => it.id), 'a new record uses the current items');

  const reg = await loadSkills(SKILL_MODULES);
  const sitting = fx.sitting({ skillId: 'creativity', formId: 'A' });
  const record = fx.selfReport({ skillId: 'creativity', sittingId: sitting.id, responses, score: before.score, quality: before.quality, scoringVersion: '1.7.0-draft' });
  const res = await rescoreRecord(record, { sitting, skill: reg.get('creativity') });
  assert.deepEqual(res.record.score, before.score, 'the same scores as under the old items');
  assert.equal(res.changed, false);
  // Without the retired items the old record would lose seven answers.
  const lost = scoreSelfReport({ responses }, c.formA, codes);
  assert.equal(lost.quality.missing, c.retired.length);
});
