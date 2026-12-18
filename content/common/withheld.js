// Neutral wording shown in place of explanations that disclose a scoring rule, while a student
// is in an evaluation cohort (S16, D-69 options a and b, decided by the owner 2026-12-18):
// between a programme start sitting and the completion of an end sitting (code ending in E).
// The rule is evaluationCohort() in src/app/progress.js; what is withheld, and why, is listed in
// docs/SCORING.md (Feedback withheld in an evaluation cohort).
//
// Every string here is PLACEHOLDER wording for Hult review (docs/OPEN-DECISIONS.md R-26). The
// prefix is removed for display by shown(); it stays in the source so that lint counts it.

export const WITHHELD = Object.freeze({
  /** Practice feedback, in place of the explanation of how a task is scored. */
  practice: 'PLACEHOLDER: During your programme, practice shows your answers but does not explain how the tool scores this task. This keeps your start and end sittings comparable. You will see the full explanation after your end-of-programme sitting. You can practise as often as you like.',
  /** CT-T1 practice: in place of the card-by-card explanation. */
  ctT1: 'PLACEHOLDER: Think about which cards you chose and why. You will see the full explanation after your end-of-programme sitting.',
  /** CT-T3 practice: in place of the summary of accuracy and confidence. */
  ctT3: 'PLACEHOLDER: Practice is finished. A summary of how sure you were and how often you were right appears after your end-of-programme sitting.',
  /** CO-T2 practice: in place of the review of the facts and the explanation of hidden profiles. */
  coT2: 'PLACEHOLDER: Think about how the discussion went and how the team reached its decision. A review of the discussion appears after your end-of-programme sitting.',
  /** Results: in place of a note that explains how a task's scores were worked out. */
  note: 'PLACEHOLDER: After your end-of-programme sitting, this page will explain how the tool scores this task.',
  /** Results: in place of development suggestions that would teach how a task is scored. */
  suggestions: 'PLACEHOLDER: More ideas for this area appear after your end-of-programme sitting.',
  /** Results: the notice at the top of the results page while anything is withheld. */
  notice: 'PLACEHOLDER: You are between the start and the end of your programme. Until your end-of-programme sitting, this page does not explain how the tool scores the tasks. It also leaves out some ideas to work on. This keeps your start and end sittings comparable. Your results stay the same.',
});

/** Display text: the PLACEHOLDER: prefix removed. */
export const shown = (text) => String(text).replace(/^PLACEHOLDER:\s*/, '');
