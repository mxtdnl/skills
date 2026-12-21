// Settings of the pilot analysis (S15). Every cut-off and minimum sample size is a PLACEHOLDER
// until Hult and the owner confirm it in docs/VALIDATION-PLAN.md (D-9, D-51, D-62). A placeholder
// is a string, and a rule or minimum whose value is not a number is not applied: the statistics
// are still computed and reported, marked "rule not applied" or "minimum not set".
//
// To run with confirmed values, pass a JSON file with the same shape to run.js (--config); it is
// merged over these defaults. The values below must not be edited to numbers until they are
// recorded in docs/VALIDATION-PLAN.md.
import { RCI_CONFIG } from '../src/report/rci.js';

export const PLACEHOLDER = (what) => `PLACEHOLDER: ${what}, to be set by Hult in docs/VALIDATION-PLAN.md`;

export const PILOT_CONFIG = Object.freeze({
  /** Programme windows of the pilot design (docs/VALIDATION-PLAN.md, Design). */
  windows: Object.freeze({ first: 1, second: 2, retest: 3 }),
  /** Sitting codes that belong to the pilot (the code without the window digit); null = every code. */
  programmeCodes: null,
  /** Retest interval in days, first sitting to retest, inclusive (2 to 4 weeks, audit section 6). */
  retestDays: Object.freeze({ min: 14, max: 28 }),
  /** Language groups for DIF (languageBackground.englishFirstLanguage). */
  groups: Object.freeze({ focal: 'no', reference: 'yes' }),
  level: 0.95,
  bootstrapReps: 1000,
  seed: 1,
  /** The tool's own RCI criterion (src/report/rci.js). */
  rciCriterion: RCI_CONFIG.criterion,
  /** Minimum respondents before a statistic is used for a decision (D-51). */
  minN: Object.freeze({
    itemAnalysis: PLACEHOLDER('minimum n for item analysis'),
    dif: PLACEHOLDER('minimum n per language group for DIF'),
    equating: PLACEHOLDER('minimum n per form order for equating'),
    retest: PLACEHOLDER('minimum n of retest pairs'),
    validity: PLACEHOLDER('minimum n of complete cases for a validity correlation'),
    gstudy: PLACEHOLDER('minimum n of complete cases for a person-by-stimulus variance split'),
  }),
  /** Cut-offs of the item decision rules (docs/VALIDATION-PLAN.md, Item decision rules; D-62). */
  rules: Object.freeze({
    difficultyMin: PLACEHOLDER('lowest acceptable proportion correct'),
    difficultyMax: PLACEHOLDER('highest acceptable proportion correct'),
    itemRestMin: PLACEHOLDER('lowest acceptable item-rest correlation'),
    alphaGainMax: PLACEHOLDER('largest acceptable rise in alpha when the item is deleted'),
    modalShareMax: PLACEHOLDER('largest acceptable share of answers in one rating category'),
    mhDeltaMax: PLACEHOLDER('largest acceptable absolute MH delta'),
    mhPMax: PLACEHOLDER('significance level for the MH test'),
    smdSdMax: PLACEHOLDER('largest acceptable absolute SMD in item SDs'),
  }),
  /**
   * Validity strand (S17; docs/VALIDATION-PLAN.md, Validity). `covariates` names the external
   * measures used as the reading and reasoning covariates (D-75); the cut-offs are placeholders
   * and, until they are numbers, no correlation is judged against its prediction.
   */
  validity: Object.freeze({
    covariates: Object.freeze({ reading: 'english-reading', reasoning: 'berlin-numeracy' }),
    convergentMin: PLACEHOLDER('smallest correlation counted as consistent with a convergent or criterion prediction'),
    discriminantMax: PLACEHOLDER('largest absolute correlation counted as consistent with a discriminant prediction'),
    covariateMax: PLACEHOLDER('absolute correlation of a task with reading or reasoning that marks the task for review'),
  }),
});

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

/** Deep merge of a configuration override over the defaults. */
export function mergeConfig(base, override) {
  if (!isObj(override)) return base;
  const out = { ...base };
  for (const [k, v] of Object.entries(override)) out[k] = isObj(v) && isObj(base[k]) ? mergeConfig(base[k], v) : v;
  return out;
}

export const isSet = (x) => typeof x === 'number' && Number.isFinite(x);
