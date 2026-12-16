// Settings of the pilot analyses (S15). Every cut-off that decides whether an item is flagged is
// a PLACEHOLDER for Hult and the pilot analyst to set (docs/VALIDATION-PLAN.md, Item decision
// rules; D-9). While a value is a placeholder, the rule is reported as "not applied" and the
// statistic is still shown. Values that are not placeholders come from the build plan or from
// the cohort view, as noted.
//
// To use other values without editing this file, pass --config <file.json> to analysis/run.mjs:
// a JSON object whose keys replace those below (cutoffs are merged key by key).

export const PILOT_CONFIG = Object.freeze({
  /**
   * Programme sitting codes of the pilot, without the window digit (the part before "-1" in
   * "PILOT26-1"). Only programme sittings with these codes are analysed. An empty list analyses
   * every programme sitting in the files. Self-directed and practice sittings are never analysed.
   */
  codes: [],
  /** The window of the main pilot sitting. Window 1 gets the participant's first form. */
  mainWindow: 1,
  /**
   * The window of the retest sitting. Window 2 gives the other form (an alternate-form retest),
   * window 3 the same form as window 1 (D-62). Either way the window number decides the form
   * (src/skills/runner.js, assignForm).
   */
  retestWindow: 2,
  /** Retest interval in days, inclusive (2 to 4 weeks: audit section 6; build plan S15). */
  retestDays: Object.freeze({ min: 14, max: 28 }),
  /** Confidence level of every interval (as in the cohort view, D-55). */
  level: 0.95,
  /** Percentile bootstrap for alpha (as in the cohort view, D-55). */
  bootstrapReps: 1000,
  bootstrapSeed: 1,
  /** Language groups for DIF: focal and reference values of englishFirstLanguage (as in the cohort view, D-52). */
  dif: Object.freeze({ focal: 'no', reference: 'yes' }),
  /** |RCI| criterion (Jacobson & Truax, 1991; RCI_CONFIG.criterion in src/report/rci.js). */
  rciCriterion: 1.96,
  /** Cut-offs. Every value is to be set by Hult with the pilot analyst before the pilot data are analysed. */
  cutoffs: Object.freeze({
    /** Smallest n (complete cases) at which a scale's statistics are interpreted and its item rules applied (D-51). */
    itemAnalysisMinN: 'PLACEHOLDER: minimum complete cases per scale and form',
    /** Smallest group size for the DIF statistics of an item (D-52; the cohort view's provisional screen uses 10). */
    difMinGroupN: 'PLACEHOLDER: minimum students per language group',
    /** IR-1: item-rest correlation below this flags the item. */
    minItemRest: 'PLACEHOLDER: minimum item-rest correlation',
    /** IR-2: an item scored 0 or 1 is flagged when its proportion correct is below minDifficulty or above maxDifficulty. */
    minDifficulty: 'PLACEHOLDER: lowest acceptable proportion correct',
    maxDifficulty: 'PLACEHOLDER: highest acceptable proportion correct',
    /** IR-3: a self-report item is flagged when more than this share of answers is in one end category (1 or 5). */
    maxEndCategoryShare: 'PLACEHOLDER: largest acceptable share in one end category',
    /** IR-4: flagged when deleting the item raises the scale's alpha by more than this. */
    maxAlphaGainIfDeleted: 'PLACEHOLDER: largest acceptable rise in alpha when the item is deleted',
    /** IR-5: flagged when more than this share of the scale's respondents left the item unanswered. */
    maxMissingShare: 'PLACEHOLDER: largest acceptable share of missing answers',
    /** IR-6 (items scored 0 or 1): flagged when |MH D-DIF| is at least this and p is below difAlpha. */
    difDeltaFlag: 'PLACEHOLDER: smallest |MH D-DIF| that flags an item',
    difAlpha: 'PLACEHOLDER: significance level of the MH test',
    /** IR-6 (self-report items): flagged when |standardised difference| is at least this, in scale points. */
    difSmdFlag: 'PLACEHOLDER: smallest |standardised difference| that flags a self-report item',
    /** IR-7: a scale is flagged when its alpha or omega is below this. */
    minReliability: 'PLACEHOLDER: lowest acceptable reliability for a scale',
    /** FR-1: a measure is flagged when |Cohen's d| between forms A and B at the main sitting is at least this. */
    maxFormD: 'PLACEHOLDER: largest acceptable standardised difference between forms',
    /** RR-1: a measure is flagged when its retest correlation is below this. */
    minRetest: 'PLACEHOLDER: lowest acceptable retest correlation',
  }),
});

export const isPlaceholder = (v) => typeof v === 'string' && v.startsWith('PLACEHOLDER:');

/** A cut-off as a number, or null while it is a placeholder or not a finite number. */
export const cutoff = (config, key) => {
  const v = config.cutoffs[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
};

/** PILOT_CONFIG with the keys of an override object replaced (cutoffs merged key by key). */
export function withOverrides(override = {}) {
  const known = new Set(Object.keys(PILOT_CONFIG));
  for (const k of Object.keys(override)) if (!known.has(k)) throw new RangeError(`Unknown setting "${k}" in the configuration file.`);
  const cutoffs = { ...PILOT_CONFIG.cutoffs, ...(override.cutoffs || {}) };
  for (const k of Object.keys(override.cutoffs || {})) if (!(k in PILOT_CONFIG.cutoffs)) throw new RangeError(`Unknown cut-off "${k}" in the configuration file.`);
  return { ...PILOT_CONFIG, ...override, cutoffs };
}
