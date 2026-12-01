// Item decision rules (S15; docs/VALIDATION-PLAN.md, Item decision rules). A rule is applied only
// when its cut-off is a number and the scale has at least the minimum number of respondents; until
// then the item's statistics are reported and the rule is listed as not applied, with the reason.
//
// A rule that fires marks the item "review". It never drops or changes an item: a Hult reviewer
// decides, using the statistics together with the cognitive interviews, and the decision is
// recorded in docs/ITEM-BANK.md (a dropped or changed item is a scoring change and bumps
// scoringVersion).
import { isSet } from '../config.js';

/** The rules, in the order reported. `binary`: applies to 0/1 items; `rating`: to rating items. */
export const RULES = Object.freeze([
  { id: 'IR-1', name: 'Too hard', applies: 'binary', cutoff: 'difficultyMin', minN: 'itemAnalysis',
    test: (it, c) => it.difficulty !== null && it.difficulty < c.difficultyMin, text: 'proportion correct below difficultyMin' },
  { id: 'IR-2', name: 'Too easy', applies: 'binary', cutoff: 'difficultyMax', minN: 'itemAnalysis',
    test: (it, c) => it.difficulty !== null && it.difficulty > c.difficultyMax, text: 'proportion correct above difficultyMax' },
  { id: 'IR-3', name: 'Weak discrimination', applies: 'all', cutoff: 'itemRestMin', minN: 'itemAnalysis',
    test: (it, c) => it.itemRest !== null && it.itemRest < c.itemRestMin, text: 'item-rest correlation below itemRestMin (a negative value can mean a keying error)' },
  { id: 'IR-4', name: 'Scale better without it', applies: 'all', cutoff: 'alphaGainMax', minN: 'itemAnalysis',
    test: (it, c, scale) => it.alphaIfDeleted !== null && scale.alpha !== null && it.alphaIfDeleted - scale.alpha > c.alphaGainMax, text: 'alpha if deleted exceeds alpha by more than alphaGainMax' },
  { id: 'IR-5', name: 'Answers bunched', applies: 'rating', cutoff: 'modalShareMax', minN: 'itemAnalysis',
    test: (it, c) => it.modalShare !== null && it.modalShare > c.modalShareMax, text: 'share of answers in the most used category above modalShareMax' },
  { id: 'IR-6', name: 'DIF (MH)', applies: 'binary', cutoff: ['mhDeltaMax', 'mhPMax'], minN: 'dif',
    test: (it, c) => it.dif && it.dif.deltaMH !== null && it.dif.p !== null && Math.abs(it.dif.deltaMH) >= c.mhDeltaMax && it.dif.p < c.mhPMax, text: '|MH delta| at least mhDeltaMax and MH p below mhPMax' },
  { id: 'IR-7', name: 'DIF (SMD)', applies: 'rating', cutoff: 'smdSdMax', minN: 'dif',
    test: (it, c) => it.dif && it.dif.smdSd !== null && Math.abs(it.dif.smdSd) >= c.smdSdMax, text: '|SMD| at least smdSdMax item SDs' },
]);

const cutoffs = (rule) => (Array.isArray(rule.cutoff) ? rule.cutoff : [rule.cutoff]);

/**
 * Apply every rule to every item of an analysed scale.
 * @param {object} scale  an analysed scale (analysis/lib/analyse.js): { binary, n, alpha, difN, items }
 * @param {object} config PILOT_CONFIG or a merged override
 * @returns {{ itemId: string, rule: string, status: 'review' | 'pass' | 'not applied', reason: string | null }[]}
 */
export function applyRules(scale, config) {
  const out = [];
  for (const it of scale.items) {
    for (const rule of RULES) {
      if (rule.applies === 'binary' && !scale.binary) continue;
      if (rule.applies === 'rating' && scale.binary) continue;
      const unset = cutoffs(rule).filter((k) => !isSet(config.rules[k]));
      const min = config.minN[rule.minN];
      const n = rule.minN === 'dif' ? scale.difMinGroup : scale.n;
      let status;
      let reason = null;
      if (unset.length) { status = 'not applied'; reason = `cut-off not set: ${unset.join(', ')}`; }
      else if (!isSet(min)) { status = 'not applied'; reason = `minimum n not set: minN.${rule.minN}`; }
      else if (!(n >= min)) { status = 'not applied'; reason = `n ${n === null || n === undefined ? 0 : n} below minN.${rule.minN} (${min})`; }
      else status = rule.test(it, config.rules, scale) ? 'review' : 'pass';
      out.push({ itemId: it.id, rule: rule.id, status, reason });
    }
  }
  return out;
}
