// Item, scale and measure decision rules (S15): docs/VALIDATION-PLAN.md, Item decision rules.
// A rule only flags. Each outcome is one of:
//   flag          the statistic crosses the cut-off: the item goes to the review panel with the
//                 action the rule names
//   pass          it does not
//   not set       the cut-off is still a PLACEHOLDER (analysis/config.mjs)
//   n too small   the scale has fewer complete cases than itemAnalysisMinN, or that minimum is not set
//   not computed  the statistic does not exist (no variance, too few cases, no group data)
//   n/a           the rule does not apply to this kind of item
// No item is removed or changed by these scripts: the panel decides, and any change to an item
// follows docs/ITEM-BANK.md (a materially changed item gets a new ID).

import { cutoff } from '../config.mjs';

export const RULES = Object.freeze([
  { id: 'IR-1', level: 'item', action: 'drop or revise', text: 'Item-rest correlation below minItemRest.' },
  { id: 'IR-2', level: 'item', action: 'revise', text: 'Item scored 0 or 1 with a proportion correct below minDifficulty or above maxDifficulty.' },
  { id: 'IR-3', level: 'item', action: 'revise', text: 'Self-report item with more than maxEndCategoryShare of answers in one end category (1 or 5, after reverse keying).' },
  { id: 'IR-4', level: 'item', action: 'drop', text: 'Deleting the item raises the scale\'s alpha by more than maxAlphaGainIfDeleted.' },
  { id: 'IR-5', level: 'item', action: 'revise', text: 'More than maxMissingShare of the scale\'s respondents left the item unanswered.' },
  { id: 'IR-6', level: 'item', action: 'panel review for bias', text: 'Language-background DIF: for an item scored 0 or 1, |MH D-DIF| at least difDeltaFlag with MH p below difAlpha; for a self-report item, |standardised difference| at least difSmdFlag. Both groups need difMinGroupN students.' },
  { id: 'IR-7', level: 'scale', action: 'revise the scale', text: 'Alpha or omega of the scale (per form) below minReliability.' },
  { id: 'FR-1', level: 'measure', action: 'equate or rebalance the forms', text: '|Cohen\'s d| between forms A and B at the main sitting at least maxFormD.' },
  { id: 'RR-1', level: 'measure', action: 'no RCI for this measure; review the measure', text: 'Retest correlation below minRetest.' },
]);

const outcome = (value, limit, crosses) => {
  if (limit === null) return 'not set';
  if (value === null || value === undefined || !Number.isFinite(value)) return 'not computed';
  return crosses(value, limit) ? 'flag' : 'pass';
};

/** Outcomes of IR-1 to IR-6 for every item of an analysed scale. */
export function itemRules(scale, config) {
  const c = (k) => cutoff(config, k);
  const minN = c('itemAnalysisMinN');
  const enough = minN !== null && scale.n >= minN;
  return scale.items.map((it) => {
    const gate = (fn) => (enough ? fn() : 'n too small');
    const lo = c('minDifficulty');
    const hi = c('maxDifficulty');
    const ir2 = !scale.binary ? 'n/a' : gate(() => {
      if (lo === null || hi === null) return 'not set';
      return outcome(it.difficulty, 0, (v) => v < lo || v > hi);
    });
    const gain = c('maxAlphaGainIfDeleted');
    const ir6 = gate(() => {
      if (c('difMinGroupN') === null) return 'not set';
      if (!it.dif.reported) return 'not computed';
      if (scale.binary) {
        const d = c('difDeltaFlag');
        const a = c('difAlpha');
        if (d === null || a === null) return 'not set';
        const mh = it.dif.mh;
        if (!mh || mh.deltaMH === null || mh.p === null) return 'not computed';
        return Math.abs(mh.deltaMH) >= d && mh.p < a ? 'flag' : 'pass';
      }
      return outcome(it.dif.smd, c('difSmdFlag'), (v, l) => Math.abs(v) >= l);
    });
    return {
      itemId: it.id,
      'IR-1': gate(() => outcome(it.itemRest, c('minItemRest'), (v, l) => v < l)),
      'IR-2': ir2,
      'IR-3': scale.binary ? 'n/a' : gate(() => outcome(it.endCategoryShare, c('maxEndCategoryShare'), (v, l) => v > l)),
      'IR-4': gate(() => outcome(it.alphaIfDeleted === null || scale.alpha === null ? null : it.alphaIfDeleted - scale.alpha, gain, (v, l) => v > l)),
      'IR-5': gate(() => outcome(it.missingShare, c('maxMissingShare'), (v, l) => v > l)),
      'IR-6': ir6,
    };
  });
}

/** IR-7 for an analysed scale. */
export function scaleRule(scale, config) {
  const minN = cutoff(config, 'itemAnalysisMinN');
  if (minN === null || scale.n < minN) return 'n too small';
  const low = cutoff(config, 'minReliability');
  if (low === null) return 'not set';
  const vals = [scale.alpha, scale.omega].filter(Number.isFinite);
  if (!vals.length) return 'not computed';
  return Math.min(...vals) < low ? 'flag' : 'pass';
}

/** FR-1 for one row of formComparison(). */
export const formRule = (row, config) => outcome(row.d, cutoff(config, 'maxFormD'), (v, l) => Math.abs(v) >= l);

/** RR-1 for one row of retestReliability(). */
export const retestRule = (row, config) => outcome(row.r, cutoff(config, 'minRetest'), (v, l) => v < l);
