// What the validity strand correlates (S17; docs/VALIDATION-PLAN.md, Validity).
//
// Two kinds of unit:
//   * score units from the tool: each skill's whole self-report mean (`self-report.skill`) and the
//     headline score of each task (the summary indicator of the task's report definition, or its
//     raw score where there is none). No composite across tasks or facets is made (a global rule).
//   * external measures given outside the tool (external.csv). No external instrument's items are
//     in this repository; only an identifier and the prediction are (R-25: licences unchecked).
//
// The predicted pattern is written here and in docs/VALIDATION-PLAN.md before any data. A unit and
// an external measure are predicted to be one of:
//   convergent     same construct as the external measure (expected positive)
//   criterion      the external measure is an outcome the skill should predict (expected positive)
//   discriminant   a different construct (expected close to zero, and clearly below the convergent values)
//   covariate      reading or reasoning: reported for every task, never a validity anchor
// Which external measures the owner approved: D-70 (validity strand) and D-75 (covariates).

/** Score units: id, skill, method and the measure key in scores.csv. */
export const SCORE_UNITS = Object.freeze([
  ...['collaboration', 'curiosity', 'critical', 'creativity', 'communication'].map((skillId) => ({
    id: `${skillId}:self-report`, skillId, method: 'self-report', step: 'self-report', measure: 'self-report.skill', label: 'self-report (whole skill)',
  })),
  { id: 'collaboration:co-t1', skillId: 'collaboration', method: 'task', step: 'co-t1', measure: 'co-t1.zAgreement', label: 'CO-T1 standardised agreement with experienced staff (D-38)' },
  { id: 'collaboration:co-t2', skillId: 'collaboration', method: 'task', step: 'co-t2', measure: 'co-t2.pooling', label: 'CO-T2 hidden facts pooled' },
  { id: 'curiosity:cu-t1', skillId: 'curiosity', method: 'task', step: 'cu-t1', measure: 'cu-t1.gapAdvantage', label: 'CU-T1 gap advantage' },
  { id: 'curiosity:cu-t2', skillId: 'curiosity', method: 'task', step: 'cu-t2', measure: 'cu-t2.questions', label: 'CU-T2 questions counted' },
  { id: 'critical:ct-t1', skillId: 'critical', method: 'task', step: 'ct-t1', measure: 'ct-t1.CT1', label: 'CT-T1 problems solved' },
  { id: 'critical:ct-t2', skillId: 'critical', method: 'task', step: 'ct-t2', measure: 'ct-t2.CT2', label: 'CT-T2 arguments judged' },
  { id: 'critical:ct-t3', skillId: 'critical', method: 'task', step: 'ct-t3', measure: 'ct-t3.CT3', label: 'CT-T3 calibration (1 minus Brier)' },
  { id: 'critical:ct-t4', skillId: 'critical', method: 'task', step: 'ct-t4', measure: 'ct-t4.CT4', label: 'CT-T4 number questions' },
  { id: 'creativity:cr-t1:fluency', skillId: 'creativity', method: 'task', step: 'cr-t1', measure: 'cr-t1.fluency', label: 'CR-T1 ideas counted' },
  { id: 'creativity:cr-t1:originality', skillId: 'creativity', method: 'task', step: 'cr-t1', measure: 'cr-t1.originality', label: 'CR-T1 originality' },
  { id: 'creativity:cr-t2:fluency', skillId: 'creativity', method: 'task', step: 'cr-t2', measure: 'cr-t2.fluency', label: 'CR-T2 problems counted' },
  { id: 'creativity:cr-t2:originality', skillId: 'creativity', method: 'task', step: 'cr-t2', measure: 'cr-t2.originality', label: 'CR-T2 originality' },
  { id: 'communication:cm-t1', skillId: 'communication', method: 'task', step: 'cm-t1', measure: 'cm-t1.rawScore', label: 'CM-T1 points' },
  { id: 'communication:cm-t2', skillId: 'communication', method: 'task', step: 'cm-t2', measure: 'cm-t2.rawScore', label: 'CM-T2 points' },
]);

const SELF = (skillId) => ({ skillId, method: 'self-report' });
const TASK = (skillId, steps) => ({ skillId, method: 'task', ...(steps ? { steps } : {}) });

/**
 * External measures. `anchors` lists where the measure is predicted convergent or criterion;
 * every other unit is predicted `defaultType`. `instrument` is the review's suggestion
 * (audit/PSYCHOMETRIC-REVIEW.md, section 4); where none is chosen it is a PLACEHOLDER.
 * Scores are given outside the tool; higher is more of the construct, except where `note` says.
 */
export const EXTERNAL_MEASURES = Object.freeze([
  { id: 'aot', label: 'Actively open-minded thinking', instrument: 'Actively Open-minded Thinking scale (Stanovich & West, 1997; Haran et al., 2013)', construct: 'disposition to weigh evidence against one\'s own view', defaultType: 'discriminant', anchors: [{ ...SELF('critical'), type: 'convergent' }] },
  { id: 'nfc-short', label: 'Need for cognition, short form', instrument: 'Need for Cognition, short form (Cacioppo, Petty & Kao, 1984)', construct: 'enjoyment of effortful thinking', defaultType: 'discriminant', anchors: [{ ...SELF('critical'), type: 'convergent' }, { ...SELF('curiosity'), type: 'convergent' }] },
  { id: 'ec-interest', label: 'Epistemic curiosity, interest type', instrument: 'Epistemic Curiosity, I-type (Litman, 2008)', construct: 'interest-based curiosity', defaultType: 'discriminant', anchors: [{ ...SELF('curiosity'), type: 'convergent' }, { ...TASK('curiosity', ['cu-t1']), type: 'convergent' }] },
  { id: 'ec-deprivation', label: 'Epistemic curiosity, deprivation type', instrument: 'Epistemic Curiosity, D-type (Litman, 2008)', construct: 'curiosity from a gap in knowledge', defaultType: 'discriminant', anchors: [{ ...SELF('curiosity'), type: 'convergent' }, { ...TASK('curiosity', ['cu-t1']), type: 'convergent' }] },
  { id: 'ibs', label: 'Ideational behaviour', instrument: 'Runco Ideational Behavior Scale (Runco et al., 2001)', construct: 'self-reported ideation', defaultType: 'discriminant', anchors: [{ ...SELF('creativity'), type: 'convergent' }] },
  { id: 'admc-overconfidence', label: 'Decision-making competence: overconfidence', instrument: 'A-DMC, resistance to overconfidence component (Bruine de Bruin et al., 2007)', construct: 'calibration of confidence', note: 'higher is less overconfident', defaultType: 'discriminant', anchors: [{ ...TASK('critical', ['ct-t3']), type: 'convergent' }] },
  { id: 'peer-rating', label: 'Peer ratings of team behaviour', instrument: 'CATME-style behaviourally anchored peer ratings (Ohland et al., 2012), where Hult can supply them', construct: 'observed contribution to real group work', defaultType: 'discriminant', anchors: [{ ...SELF('collaboration'), type: 'criterion' }, { ...TASK('collaboration'), type: 'criterion' }] },
  { id: 'coach-writing', label: 'Coach-rated writing', instrument: 'PLACEHOLDER: rubric and raters, to be set by Hult', construct: 'clarity of written communication', defaultType: 'discriminant', anchors: [{ ...SELF('communication'), type: 'criterion' }, { ...TASK('communication'), type: 'criterion' }] },
  { id: 'ipip-extraversion', label: 'Extraversion', instrument: 'IPIP Big Five markers (Goldberg et al., 2006)', construct: 'personality: extraversion', defaultType: 'discriminant', anchors: [] },
  { id: 'ipip-agreeableness', label: 'Agreeableness', instrument: 'IPIP Big Five markers (Goldberg et al., 2006)', construct: 'personality: agreeableness', defaultType: 'discriminant', anchors: [] },
  { id: 'ipip-conscientiousness', label: 'Conscientiousness', instrument: 'IPIP Big Five markers (Goldberg et al., 2006)', construct: 'personality: conscientiousness', defaultType: 'discriminant', anchors: [] },
  { id: 'ipip-emotional-stability', label: 'Emotional stability', instrument: 'IPIP Big Five markers (Goldberg et al., 2006)', construct: 'personality: emotional stability', defaultType: 'discriminant', anchors: [] },
  { id: 'ipip-intellect', label: 'Intellect or imagination', instrument: 'IPIP Big Five markers (Goldberg et al., 2006)', construct: 'personality: openness to experience', note: 'overlaps with curiosity and creativity self-reports; expected below the convergent anchors, not zero', defaultType: 'discriminant', anchors: [] },
  { id: 'social-desirability', label: 'Socially desirable responding', instrument: 'PLACEHOLDER: a short measure with checked terms, to be chosen by Hult', construct: 'socially desirable responding', defaultType: 'discriminant', anchors: [] },
  { id: 'english-reading', label: 'English reading or vocabulary', instrument: 'PLACEHOLDER: a brief reading or vocabulary measure, to be chosen by Hult', construct: 'English reading (covariate, D-75)', defaultType: 'covariate', covariate: 'reading', anchors: [] },
  { id: 'berlin-numeracy', label: 'Statistical numeracy', instrument: 'Berlin Numeracy Test (Cokely et al., 2012)', construct: 'reasoning or numeracy (covariate, D-75)', defaultType: 'covariate', covariate: 'reasoning', anchors: [] },
]);

export const EXTERNAL_IDS = Object.freeze(EXTERNAL_MEASURES.map((m) => m.id));
export const externalById = (id) => EXTERNAL_MEASURES.find((m) => m.id === id) || null;

/** The predicted relation of a score unit to an external measure. */
export function predictedType(unit, ext) {
  const hit = ext.anchors.find((a) => a.skillId === unit.skillId && a.method === unit.method && (!a.steps || a.steps.includes(unit.step)));
  return hit ? hit.type : ext.defaultType;
}

export const RELATION_TEXT = Object.freeze({
  convergent: 'positive, clearly above the discriminant correlations',
  criterion: 'positive',
  discriminant: 'close to zero, clearly below the convergent correlations',
  covariate: 'reported, not judged',
});
