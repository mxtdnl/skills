// Two stimuli per form (S20; audit/PSYCHOMETRIC-REVIEW.md P-3). CR-T1, CR-T2, CU-T2 and CO-T2 each
// have two stimuli (objects, situations or cases) per assessment form, so that stimulus variance
// can be separated from person variance (analysis/lib/gstudy.js). These helpers are shared by the
// runner, the four scorers and the rescore utility (docs/SCORING.md, Multi-stimulus tasks).
//
//   - Order. The order of a form's stimuli is drawn once, when the attempt starts, from the
//     sitting's seed (a stream of its own, so no other draw moves), and stored on the attempt as
//     `stimulusOrder` (schema 9). Over a cohort, about half see each stimulus first.
//   - Scoring. Each stimulus is scored on its own, by the task's own rules; the task's score is the
//     mean across the stimuli of every score field (nulls left out; null if every value is null).
//     The per-stimulus scores are stored in `stimulusScores`.
//   - Earlier records. An attempt with no `stimulusOrder` was answered before S20 on a
//     one-stimulus form (or is practice, which shows one stimulus). It is scored on the stimuli it
//     answered, exactly as before: the mean of one value is that value, and no `stimulusScores` is
//     returned, so a rescore leaves the record unchanged.

import { createRng, seedFromString } from '../../core/rng.js';

/** The stream name mixed into the task seed for the stimulus order. */
export const ORDER_STREAM = 'stimulus-order';

/**
 * The order of a form's stimuli for one attempt: a seeded shuffle of their IDs.
 * @param {object[]} items      the form's items
 * @param {number} taskSeed     the runner's task seed (sitting seed, skill and step)
 * @returns {string[]}
 */
export function drawStimulusOrder(items, taskSeed) {
  return createRng(seedFromString(`${taskSeed}:${ORDER_STREAM}`)).shuffle(items.map((it) => it.id));
}

/**
 * The order of an attempt resumed from before S20 (no stored order): stimuli already answered
 * first, in the order answered, then the rest in a seeded order.
 */
export function resumeOrder(items, responses, taskSeed) {
  const answered = [];
  for (const r of responses || []) if (items.some((it) => it.id === r.itemId) && !answered.includes(r.itemId)) answered.push(r.itemId);
  return [...answered, ...drawStimulusOrder(items, taskSeed).filter((id) => !answered.includes(id))];
}

/** The form's items in a stored order (IDs not in the form are skipped; items not in the order follow). */
export function orderItems(items, order) {
  if (!Array.isArray(order)) return items.slice();
  const byId = new Map(items.map((it) => [it.id, it]));
  const out = order.map((id) => byId.get(id)).filter(Boolean);
  for (const it of items) if (!out.includes(it)) out.push(it);
  return out;
}

/**
 * The stimuli an attempt is scored on, in the order shown.
 *   - With `stimulusOrder` (an assessment attempt from S20): every stimulus in it.
 *   - Without (earlier records and practice): the stimuli that have a response, in form order; if
 *     none has, the first item, as the one-stimulus scorers did.
 * @param {{ itemResponses?: { itemId: string }[], stimulusOrder?: string[] }} attempt
 * @param {object[]} form
 * @param {(response: any) => boolean} [counts]  which responses count as answering (default: any)
 * @returns {object[]}
 */
export function stimuliScored(attempt, form, counts = () => true) {
  if (Array.isArray(attempt.stimulusOrder)) {
    const byId = new Map(form.map((it) => [it.id, it]));
    return attempt.stimulusOrder.map((id) => byId.get(id)).filter(Boolean);
  }
  const answered = new Set((attempt.itemResponses || []).filter((r) => r && counts(r.response)).map((r) => r.itemId));
  const items = form.filter((it) => answered.has(it.id));
  return items.length ? items : form.slice(0, 1);
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Mean of the numbers in a list, nulls left out; null if there is none. */
export function meanOf(values) {
  const nums = values.filter(isNum);
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}

/**
 * The mean of several score objects, field by field, in the field order of the first.
 * @param {(Object<string, number | null> | null)[]} scores
 * @returns {Object<string, number | null> | null}
 */
export function meanScores(scores) {
  const objs = scores.filter((s) => s && typeof s === 'object');
  if (!objs.length) return null;
  const keys = [];
  for (const s of objs) for (const k of Object.keys(s)) if (!keys.includes(k)) keys.push(k);
  return Object.fromEntries(keys.map((k) => [k, meanOf(objs.map((s) => s[k]))]));
}

/**
 * Turn a one-stimulus scorer into a multi-stimulus one.
 * @param {(item: object, responses: object[]) => { rawScore: number | null, score: object | null }} scoreOne
 *   scores one stimulus from the responses to it (in the order recorded)
 * @param {{ counts?: (response: any) => boolean }} [options]
 * @returns {(attempt: object, form: object[]) => { rawScore: number | null, score: object | null, stimulusScores?: object[] }}
 */
export function multiStimulusScore(scoreOne, { counts } = {}) {
  return (attempt, form) => {
    const items = stimuliScored(attempt, form, counts);
    if (!items.length) return { rawScore: null, score: null };
    const per = items.map((item, i) => {
      const responses = (attempt.itemResponses || []).filter((r) => r && r.itemId === item.id);
      const r = scoreOne(item, responses);
      return { itemId: item.id, position: i + 1, rawScore: isNum(r.rawScore) ? r.rawScore : null, score: r.score === undefined ? null : r.score };
    });
    const out = { rawScore: meanOf(per.map((p) => p.rawScore)), score: meanScores(per.map((p) => p.score)) };
    if (Array.isArray(attempt.stimulusOrder)) out.stimulusScores = per;
    return out;
  };
}
