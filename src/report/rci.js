// Reliable Change Index (Jacobson & Truax, 1991), behind a configuration flag (S11; audit D-3).
//
//   S_E    = SD * sqrt(1 - reliability)       standard error of measurement
//   S_diff = sqrt(2 * S_E^2)                  standard error of the difference of two scores
//   RCI    = (x2 - x1) / S_diff
//   reliable when |RCI| > criterion (1.96: a change this large would arise by measurement error
//   alone less than 5% of the time, two-tailed)
//
// SD is the standard deviation of the measure in a reference sample and reliability its
// test-retest (or internal consistency) coefficient. Neither exists before the pilot: every value
// below is a PLACEHOLDER, and a placeholder makes the calculation return null. The progress view
// shows no change information of any kind while `enabled` or `thresholdsRecorded` is false; both
// stay false until docs/VALIDATION-PLAN.md, Change thresholds, records pilot-based values
// (global rule in CLAUDE.md; tests/report.test.mjs checks the two agree).
//
// Measures are named "<skillId>.<stepId>.<scoreKey>", for example "critical.ct-t1.CT1" or
// "curiosity.self-report.CU1".

export const RCI_CONFIG = Object.freeze({
  /** Compute the RCI at all. */
  enabled: false,
  /** docs/VALIDATION-PLAN.md records pilot-based change thresholds. Required to show anything. */
  thresholdsRecorded: false,
  /** |RCI| above this is a reliable change (Jacobson & Truax, 1991). */
  criterion: 1.96,
  /** Used for every measure without its own entry in `parameters`. */
  defaults: Object.freeze({
    reliability: 'PLACEHOLDER: reliability from the pilot',
    sd: 'PLACEHOLDER: standard deviation from the pilot',
  }),
  /** Per-measure values, set from the pilot analysis (docs/VALIDATION-PLAN.md). None yet. */
  parameters: Object.freeze({}),
});

export const measureId = (skillId, stepId, key) => `${skillId}.${stepId}.${key}`;

const usable = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * The RCI of two scores, or null if any input is missing or a placeholder, the reliability is not
 * in [0, 1), or the SD is not positive.
 * @param {{ x1: number, x2: number, reliability: number, sd: number }} args
 * @returns {number | null}
 */
export function reliableChangeIndex({ x1, x2, reliability, sd }) {
  if (![x1, x2, reliability, sd].every(usable)) return null;
  if (reliability < 0 || reliability >= 1 || sd <= 0) return null;
  const se = sd * Math.sqrt(1 - reliability);
  const sdiff = Math.sqrt(2 * se * se);
  return (x2 - x1) / sdiff;
}

/** The parameters of one measure: its own entry, else the defaults. */
export function parametersFor(id, config = RCI_CONFIG) {
  return { ...config.defaults, ...(config.parameters[id] || {}) };
}

/** True only when change information may be shown at all. */
export const changeShown = (config = RCI_CONFIG) => Boolean(config.enabled && config.thresholdsRecorded);

/**
 * Change information for one measure between two sittings, or null when it may not be shown
 * (flag off, thresholds not recorded, a placeholder parameter, or a missing score).
 * @returns {{ rci: number, reliable: boolean } | null}
 */
export function changeFor(id, x1, x2, config = RCI_CONFIG) {
  if (!changeShown(config)) return null;
  const { reliability, sd } = parametersFor(id, config);
  const rci = reliableChangeIndex({ x1, x2, reliability, sd });
  if (rci === null) return null;
  return { rci, reliable: Math.abs(rci) > config.criterion };
}
