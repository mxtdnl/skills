// Scoring for CO-T1, the collaboration situational judgement test (docs/SCORING.md, Collaboration
// tasks; scoringVersion 1.5.0-draft, standardised scoring since 1.11.0-draft). Pure functions of the
// attempt's raw responses and the form.
//
// The student rates each of four responses to a situation from 1 (not effective) to 4 (very
// effective). The key of each response is an expert panel's effectiveness rating on the same scale
// (docs/OPEN-DECISIONS.md D-4). Agreement with the key for one situation is
//   1 - (mean over the four responses of |rating - key|) / 3
// so 1 is exact agreement and 0 the largest possible distance. Scores are means over situations.
//
// Standardised agreement (S21, D-38, decided by the owner 2026-12-21: standardised ratings). The
// distance above depends on how high (elevation) and how spread out (scatter) a student's ratings
// are, not only on their order (McDaniel, Psotka, Legree, Yost & Weekley, 2011). For one situation,
// the student's four ratings and the four keys are each turned into z-scores within the situation
// (population standard deviation), and the situation's value is the mean product of the two
// z-scores, which is the Pearson correlation of ratings and keys, from -1 to 1. It does not change
// when every rating is shifted up or down (elevation) or spread out or pulled in (scatter). A
// situation rated all the same has no order to compare and scores 0 (PROVISIONAL, D-91); a
// situation whose keys are all the same cannot be standardised and is left out. Random rating
// scores 0 on average (exactly: for any non-constant key, the mean over every rating pattern is 0).
// zAgreement is the headline; the distance agreement is kept beside it.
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

/** Population z-scores of a list of numbers, or null when they are all the same. */
function zScores(xs) {
  const m = mean(xs);
  const sd = Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
  return sd > 0 ? xs.map((x) => (x - m) / sd) : null;
}

/** Value of a situation rated all the same (no order to compare). PROVISIONAL (D-91). */
export const FLAT_STANDARDISED = 0;

/**
 * Standardised agreement of one item's ratings with its keys (S21, D-38): the correlation of the
 * ratings with the keys within the situation, -1 to 1. FLAT_STANDARDISED if every rating is the
 * same; null if a rating or key is missing or every key is the same.
 */
export function itemStandardised(ratings, item) {
  if (!ratings || !itemKeyed(item) || !ratings.every(isRating)) return null;
  const zk = zScores(item.options.map((o) => o.key));
  if (!zk) return null;
  const zr = zScores(ratings);
  if (!zr) return FLAT_STANDARDISED;
  return mean(zr.map((z, i) => z * zk[i]));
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
    return {
      rawScore: null,
      score: { zAgreement: null, zCO1: null, zCO2: null, zCO3: null, agreement: null, CO1: null, CO2: null, CO3: null, ...counts },
    };
  }
  const per = answered.map((it) => ({ facet: it.facet, a: itemAgreement(ratings.get(it.id), it), z: itemStandardised(ratings.get(it.id), it) }));
  const of = (field, code) => {
    const xs = per.filter((p) => (code ? p.facet === code : true) && p[field] !== null).map((p) => p[field]);
    return mean(xs);
  };
  const zs = per.filter((p) => p.z !== null);
  return {
    // Since 1.11.0-draft rawScore is the sum of the standardised situation values (D-38).
    rawScore: zs.length ? zs.reduce((s, p) => s + p.z, 0) : null,
    score: {
      zAgreement: of('z'), zCO1: of('z', 'CO1'), zCO2: of('z', 'CO2'), zCO3: of('z', 'CO3'),
      agreement: of('a'), CO1: of('a', 'CO1'), CO2: of('a', 'CO2'), CO3: of('a', 'CO3'),
      ...counts,
    },
  };
}
