// Fairness review (S14): the scanner's rules, every flagged sentence has a suggestion, and
// docs/FAIRNESS-REVIEW.md is up to date (npm run fairness). No content is changed by any of this.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { flagsFor, sentences, wordCount, scanContent } from './fairness-scan.mjs';
import { REWRITES } from './fairness-rewrites.mjs';
import { buildReview } from './write-fairness-review.mjs';

const kinds = (s) => flagsFor(s).map((f) => f.kind);

test('the scanner flags long sentences, idioms, culture-specific references and possible passives', () => {
  assert.deepEqual(kinds('One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty.'), []);
  assert.deepEqual(kinds('One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one.'), ['long']);
  assert.deepEqual(kinds('Can I pick your brain about the plan?'), ['idiom']);
  assert.deepEqual(kinds('The speed limit is 70 mph.'), ['culture']);
  assert.deepEqual(kinds('Only people over 18 may buy it.'), ['culture']);
  assert.deepEqual(kinds('It costs £20.'), ['culture']);
  assert.deepEqual(kinds('The report was written by the team.'), ['passive']);
  assert.deepEqual(kinds('The decision was made quickly.'), ['passive']);
});

test('the scanner does not flag adjectives after "be", body parts or plain words as units', () => {
  assert.deepEqual(kinds('I am interested in the result.'), []);
  assert.deepEqual(kinds('One side shows what they have on their feet.'), []);
  assert.deepEqual(kinds('If the word is not "stone", then the number is 5.'), []);
  assert.deepEqual(kinds('The shop is closed on Sundays.'), []);
});

test('sentences are split at full stops, question marks and exclamation marks; numbers count as words', () => {
  assert.deepEqual(sentences('First one. Second one? Third! "Quoted." Last'), ['First one.', 'Second one?', 'Third!', '"Quoted."', 'Last']);
  assert.equal(wordCount('It costs 2.99, about 10% more (2005).'), 7);
  assert.equal(wordCount('From 9:00 to 12:00, 5,260 km.'), 6);
});

test('every flagged sentence has a suggestion, and no suggestion is left over', async () => {
  const flagged = await scanContent();
  assert.ok(flagged.length > 0);
  const keys = new Set(flagged.map((f) => f.key));
  const missing = [...keys].filter((k) => REWRITES[k] === undefined);
  assert.deepEqual(missing, [], 'add a suggestion to tests/fairness-rewrites.mjs, then run npm run fairness');
  const stale = Object.keys(REWRITES).filter((k) => !keys.has(k));
  assert.deepEqual(stale, [], 'these suggestions match no flagged sentence any more: remove them');
  for (const [k, v] of Object.entries(REWRITES)) assert.ok(typeof v === 'string' && v.trim().length > 0, k);
});

test('communication stimuli are never given a plain rewrite', async () => {
  for (const f of (await scanContent()).filter((x) => x.stimulus)) {
    assert.match(REWRITES[f.key], /^(KEEP|STIM):/, `${f.key}: a stimulus needs the item's author`);
  }
});

test('docs/FAIRNESS-REVIEW.md is up to date (npm run fairness)', async () => {
  const { text } = await buildReview();
  const onDisk = readFileSync(fileURLToPath(new URL('../docs/FAIRNESS-REVIEW.md', import.meta.url)), 'utf8');
  assert.equal(onDisk, text);
});
