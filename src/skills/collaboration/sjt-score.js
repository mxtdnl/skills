// Scoring for CO-T1, the collaboration situational judgement test (docs/SCORING.md, Collaboration
// tasks; scoringVersion 1.5.0-draft). Pure functions of the attempt's raw responses and the form.
//
// The student rates each of four responses to a situation from 1 (not effective) to 4 (very
// effective). The key of each response is an expert panel's effectiveness rating on the same scale
// (docs/OPEN-DECISIONS.md D-4). Agreement with the key for one situation is
//   1 - (mean over the four responses of |rating - key|) / 3
// so 1 is exact agreement and 0 the largest possible distance. Scores are means over situations.
//
// Until every key on a form is a number from 1 to 4, scoring is disabled: the agreement fields are
// null and rawScore is null. Only the counts are filled in. The raw ratings are stored, so the
// attempt can be scored once the keys are supplied. Nothing is scored against placeholder keys.
//
// Response (src/skills/collaboration/sjt.js), recorded at every change; the latest counts:
//   { ratings: [r0, r1, r2, r3], order }  ratings by option index in content order, each 1 to 4
//                                         or null; order is the screen order of the options

export const SCALE = Object.freeze({ min: 1, max: 4 });
export const SCALE_LABELS = Object.freeze(['Not effective', 'Slightly effective', 'Fairly effective', 'Very effective']);
export const PLACEHOLDER_KEY = 'PLACEHOLDER: expert key';
export const FACETS = Object.freeze(['CO1', 'CO2', 'CO3']);

/** Shown on the results page while the task cannot be scored. */
export const DISABLED_MESSAGE = 'Not scored yet. This task is scored by comparing your ratings with the ratings of experienced staff, and those ratings have not been set yet. Your answers are saved, so they can be scored later.';

const isRating = (v) => Number.isInteger(v) && v >= SCALE.min && v <= SCALE.max;
const isKey = (v) => typeof v === 'number' && Number.isFinite(v) && v >= SCALE.min && v <= SCALE.max;
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** True if every option of the item has a numeric key from 1 to 4. */
export const itemKeyed = (item) => Array.isArray(item.options) && item.options.length > 0 && item.options.every((o) => isKey(o.key));
/** True if the whole form can be scored. A partly keyed form is not scored, so forms stay comparable. */
export const formKeyed = (form) => form.length > 0 && form.every(itemKeyed);

/**
 * The latest complete or partial ratings per item, by option index in content order.
 * @param {{ itemId: string, response: any }[]} itemResponses
 * @param {object[]} form
 * @returns {Map<string, (number | null)[]>}
 */
export function latestRatings(itemResponses, form) {
  const byId = new Map(form.map((it) => [it.id, it]));
  const out = new Map();
  for (const r of itemResponses || []) {
    const item = byId.get(r && r.itemId);
    const x = r && r.response;
    if (!item || !x || !Array.isArray(x.ratings)) continue;
    out.set(item.id, item.options.map((_, i) => (isRating(x.ratings[i]) ? x.ratings[i] : null)));
  }
  return out;
}

/** Agreement of one item's ratings with its keys, or null if a rating or key is missing. */
export function itemAgreement(ratings, item) {
  if (!ratings || !itemKeyed(item) || !ratings.every(isRating)) return null;
  const d = mean(item.options.map((o, i) => Math.abs(ratings[i] - o.key)));
  return 1 - d / (SCALE.max - SCALE.min);
}

/**
 * Pure: depends only on the attempt's responses and the form's items.
 * @param {{ itemResponses: { itemId: string, response: any }[] }} attempt
 * @param {object[]} form
 * @returns {{ rawScore: number | null, score: Object<string, number | null> }}
 */
export function score(attempt, form) {
  const ratings = latestRatings(attempt.itemResponses, form);
  const answered = form.filter((it) => { const r = ratings.get(it.id); return r && r.every(isRating); });
  // Response pattern indicator, recorded whether or not keys exist: situations where all four
  // responses got the same rating (no distinction made between them).
  const flatItems = answered.filter((it) => new Set(ratings.get(it.id)).size === 1).length;
  const counts = { answered: answered.length, flatItems, keysReady: formKeyed(form) ? 1 : 0 };
  if (!counts.keysReady) {
    return { rawScore: null, score: { agreement: null, CO1: null, CO2: null, CO3: null, ...counts } };
  }
  const per = answered.map((it) => ({ facet: it.facet, a: itemAgreement(ratings.get(it.id), it) }));
  const facet = (code) => mean(per.filter((p) => p.facet === code).map((p) => p.a));
  return {
    rawScore: per.reduce((s, p) => s + p.a, 0),
    score: { agreement: mean(per.map((p) => p.a)), CO1: facet('CO1'), CO2: facet('CO2'), CO3: facet('CO3'), ...counts },
  };
}
