// Scoring for CU-T1 information seeking (docs/SCORING.md, Curiosity tasks; scoringVersion
// 1.4.0-draft). Pure functions of the attempt's raw responses and the form's items.
//
// The legacy Information Gap score (breadth, the author's "novel" labels and domain diversity;
// audit A-2, B-3) is not used and nothing is ported from it. Here an answer costs a token, the
// budget is small, and every choice is judged against the student's own ratings of what they know
// and what they want to know, made before any answer is seen (information-gap account,
// Loewenstein, 1994; Kang and others, 2009).
//
// Responses (src/skills/curiosity/seek.js), one per event, in order:
//   { kind: 'rating', knowledge, curiosity }  each 1 to 5 or null (a rating may be half done)
//   { kind: 'unlock' }                         one token spent on this item's answer
//   { kind: 'read', readMs }                   the answer was open for readMs (visible time only)
//
// Scores:
//   gapTargeting   proportion of unlocks spent on the student's own knowledge gaps: questions
//                  rated knowledge 1 to 3 (low or moderate) and curiosity 4 or 5 (high)
//   gapBaseRate    proportion of the form's questions that are gaps by the same ratings: what
//                  gapTargeting is expected to be if unlocks are chosen at random
//   gapAdvantage   gapTargeting minus gapBaseRate: 0 on average for random unlocking; null when
//                  every question or no question is a gap (no choice can show targeting then)
//   meanCuriosity, meanKnowledge   means of the ratings
// Reading time is recorded with every 'read' response and is not scored until the pilot
// (readingTimes() collects it for later analysis).

/** Tokens per sitting (audit/BUILD-PLAN.md S10): 6 for a form of 16, 2 for practice. */
export const BUDGET = Object.freeze({ assessment: 6, practice: 2 });
/** A knowledge gap: knowledge at most this (1 to 3, low or moderate) ... PROVISIONAL. */
export const GAP_MAX_KNOWLEDGE = 3;
/** ... and curiosity at least this (4 or 5, high). PROVISIONAL. */
export const GAP_MIN_CURIOSITY = 4;
export const SCALE = Object.freeze({ min: 1, max: 5 });

const isRating = (v) => Number.isInteger(v) && v >= SCALE.min && v <= SCALE.max;

/** Practice items have pool letter P in their ID (docs/ITEM-BANK.md, ID pattern). */
export const isPracticeForm = (form) => form.length > 0 && form.every((it) => /-P\d\d$/.test(it.id));
export const budgetFor = (form) => (isPracticeForm(form) ? BUDGET.practice : BUDGET.assessment);

/** True if a complete rating marks a knowledge gap. */
export const isGap = (r) => Boolean(r) && isRating(r.knowledge) && isRating(r.curiosity)
  && r.knowledge <= GAP_MAX_KNOWLEDGE && r.curiosity >= GAP_MIN_CURIOSITY;

/**
 * Read the responses: the ratings as they stood before the first unlock (a rating changed after
 * unlocking has begun is ignored, so a gap can never be redefined after the choice), and the
 * unlocked items in order, unique, on this form, at most the budget.
 * @param {{ itemId: string, response: any }[]} itemResponses
 * @param {object[]} form
 */
export function readResponses(itemResponses, form) {
  const ids = new Set(form.map((it) => it.id));
  const ratings = new Map();
  const unlocked = [];
  const budget = budgetFor(form);
  let choosing = false;
  for (const r of itemResponses || []) {
    if (!r || !ids.has(r.itemId) || !r.response || typeof r.response !== 'object') continue;
    const x = r.response;
    if (x.kind === 'rating' && !choosing) {
      const prev = ratings.get(r.itemId) || { knowledge: null, curiosity: null };
      ratings.set(r.itemId, {
        knowledge: isRating(x.knowledge) ? x.knowledge : prev.knowledge,
        curiosity: isRating(x.curiosity) ? x.curiosity : prev.curiosity,
      });
    } else if (x.kind === 'unlock') {
      choosing = true;
      if (!unlocked.includes(r.itemId) && unlocked.length < budget) unlocked.push(r.itemId);
    }
  }
  return { ratings, unlocked, budget };
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/**
 * Pure: depends only on the attempt's responses and the form's items.
 * @param {{ itemResponses: { itemId: string, response: any }[] }} attempt
 * @param {object[]} form
 * @returns {{ rawScore: number, score: Object<string, number | null> }}
 */
export function score(attempt, form) {
  const { ratings, unlocked, budget } = readResponses(attempt.itemResponses, form);
  const complete = form.map((it) => ratings.get(it.id)).filter((r) => r && isRating(r.knowledge) && isRating(r.curiosity));
  const gaps = form.filter((it) => isGap(ratings.get(it.id)));
  const gapUnlocks = unlocked.filter((id) => isGap(ratings.get(id))).length;
  const gapTargeting = unlocked.length ? gapUnlocks / unlocked.length : null;
  const gapBaseRate = form.length ? gaps.length / form.length : null;
  const informative = gapBaseRate !== null && gapBaseRate > 0 && gapBaseRate < 1;
  return {
    rawScore: gapUnlocks,
    score: {
      gapTargeting,
      gapBaseRate,
      gapAdvantage: gapTargeting !== null && informative ? gapTargeting - gapBaseRate : null,
      meanCuriosity: mean(complete.map((r) => r.curiosity)),
      meanKnowledge: mean(complete.map((r) => r.knowledge)),
      rated: complete.length,
      gaps: gaps.length,
      unlocks: unlocked.length,
      gapUnlocks,
      tokensUnused: budget - unlocked.length,
    },
  };
}

/**
 * Reading time per unlocked answer, summed over every time it was opened. Recorded, not scored,
 * until the pilot (docs/VALIDATION-PLAN.md).
 * @returns {Object<string, number>} item ID to milliseconds
 */
export function readingTimes(attempt, form) {
  const ids = new Set(form.map((it) => it.id));
  const out = {};
  for (const r of attempt.itemResponses || []) {
    const x = r && r.response;
    if (!ids.has(r.itemId) || !x || x.kind !== 'read' || !(Number.isFinite(x.readMs) && x.readMs >= 0)) continue;
    out[r.itemId] = (out[r.itemId] || 0) + x.readMs;
  }
  return out;
}
