// Number formatting for results (S11). Pure: no DOM, no storage. Values are stored unrounded
// (docs/SCORING.md); they are rounded only here, for display.

/** 0.625 -> "63%" */
export const pct = (v) => `${Math.round(v * 100)}%`;

/** A difference of two proportions in percentage points: 0.12 -> "12 points". */
export const points = (v) => {
  const n = Math.abs(Math.round(v * 100));
  return `${n} ${n === 1 ? 'point' : 'points'}`;
};

/** One decimal place, without a trailing ".0": 3.666 -> "3.7", 4 -> "4". */
export const dec1 = (v) => {
  const r = Math.round(v * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
};

/** "1 idea", "3 ideas" */
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * The display text of a value of one indicator kind (docs/SCORING.md, Results display).
 * @param {object} ind  indicator definition ({ kind, min, max, ... })
 * @param {number} v
 * @param {object} score  the attempt's score object, for "ratio" indicators
 * @returns {string}
 */
export function displayValue(ind, v, score = {}) {
  switch (ind.kind) {
    case 'proportion': return pct(v);
    case 'signed': return `${v > 0 ? '+' : v < 0 ? '−' : ''}${points(v)}`;
    case 'ratio': return `${dec1(v)} of ${dec1(score[ind.of])}`;
    case 'mean': return `${dec1(v)} of ${ind.max}`;
    case 'binary': return v === 1 ? 'Yes' : 'No';
    // Counts are whole numbers on one stimulus; from S20 a multi-stimulus task stores the mean
    // across its stimuli, so a count can be 4.5.
    case 'count':
    default: return dec1(v);
  }
}

/** The bar scale of an indicator, or null when it has no bar (counts and yes/no). */
export function scaleOf(ind, score = {}) {
  switch (ind.kind) {
    case 'proportion': return { min: 0, max: 1 };
    case 'signed': return { min: ind.min ?? -1, max: ind.max ?? 1 };
    case 'ratio': return typeof score[ind.of] === 'number' && score[ind.of] > 0 ? { min: 0, max: score[ind.of] } : null;
    case 'mean': return { min: ind.min, max: ind.max };
    default: return null;
  }
}
