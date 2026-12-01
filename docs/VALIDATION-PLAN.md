# Validation plan

**Purpose.** Sets out how the reliability and validity of the rebuilt measures will be established before any score is used for programme evaluation or any individual change claim is shown. Code alone cannot establish these (audit section 3, point 1, and section 6).

Until this document records pilot-based thresholds, the tool must not tell any student that they have improved or declined (global rule in `CLAUDE.md`).

Nothing below has been specified yet. Session 15 writes it. The roadmap it will follow is in `audit/AUDIT-REPORT.md` section 6.

## Pilot aims

To be written in Session 15.

## Sample and recruitment

To be written in Session 15.

## Cognitive interviews

To be written in Session 15.

## Design

To be written in Session 15.

## Analyses

To be written in Session 15.

## Item decision rules

To be written in Session 15.

## Provisional rules to be set from pilot data

Rules fixed before any data exists. Each must be reviewed against the pilot and recorded here with its evidence.

| Rule | Current value | Where |
|---|---|---|
| Self-report `longRun` flag: identical answers in a row | 6 (PROVISIONAL) | `LONG_RUN_MIN`, `src/skills/common/self-report-score.js` |
| Self-report `fastResponding` flag: median time per item | under 1000 ms (build plan S6) | `FAST_MEDIAN_MS`, same file |
| Self-report facet score: minimum answered items | at least half the facet's items | `scoreSelfReport`, same file |
| Self-report time estimate | 2 minutes (PROVISIONAL; modelled in S14, `docs/TIMING.md`, D-58) | `src/skills/common/manifest.js` |
| Critical thinking task time estimates (untimed tasks) | CT-T1 4, CT-T2 6, CT-T3 4, CT-T4 4 minutes (PROVISIONAL; modelled in S14, D-58) | `src/skills/critical/index.js` |
| CT-T3 indices: minimum answered items | at least half the form's items (5 of 10) | `score`, `src/skills/critical/calibration.js` |
| CT-T3 headline `CT3` | 1 minus the Brier score (PROVISIONAL, D-12) | same file |
| CT-T3 intended difficulty tags and form matching | author's judgement (4 easier, 6 harder per form) | `content/critical/ct-t3.js` |
| Creativity time limit | 3 minutes x the accommodation multiplier; "Add 1 minute" in the last 30 s (D-21) | `LIMIT_MS`, `EXTEND_OFFER_MS`, `src/skills/creativity/ideas.js` |
| Creativity task time estimates | CR-T1 4, CR-T2 4 minutes (PROVISIONAL; modelled in S14, D-58) | `src/skills/creativity/index.js` |
| Creativity frequency bands | author-estimated: common at least 1 in 10, occasional 1 to 10 in 100, rare under 1 in 50 (PROVISIONAL; R-10) | `content/creativity/aut-norms.js`, `problem-norms.js` |
| Creativity originality: minimum valid ideas | 3 (PROVISIONAL) | `MIN_FLUENCY_FOR_ORIGINALITY`, `src/skills/creativity/ideas-score.js` |
| Creativity unscorable rules | at least 2 meaningful words; non-words if under half the content words are known; duplicate if core-word overlap at least 0.6 or a subset; typing errors accepted from 5 letters (PROVISIONAL) | same file and `text.js` |
| Creativity form matching (familiarity) | author's judgement | `content/creativity/cr-t1.js`, `cr-t2.js` |
| Communication task time estimates (untimed tasks) | CM-T1 8, CM-T2 7, CM-T3 4 minutes (PROVISIONAL; modelled in S14, D-58) | `src/skills/communication/index.js` |
| Communication CM-T1 and CM-T2 scoring | two independent all-or-nothing parts per item, facet score = proportion of points (D-26) | `src/skills/communication/score.js` |
| Communication form matching (difficulty) | author's judgement: same dimension, facet and genre in the same position | `content/communication/cm-t1.js`, `cm-t2.js` |
| Communication rewrite draft save | 1.5 s after the last change | `DRAFT_DELAY_MS`, `src/skills/communication/rewrite.js` |
| Curiosity task time estimates | CU-T1 6 minutes (untimed), CU-T2 4 minutes (PROVISIONAL; modelled in S14, D-58) | `src/skills/curiosity/index.js` |
| CU-T1 knowledge gap | knowledge 1 to 3 and curiosity 4 or 5 (PROVISIONAL, D-32) | `GAP_MAX_KNOWLEDGE`, `GAP_MIN_CURIOSITY`, `src/skills/curiosity/seek-score.js` |
| CU-T1 budget and length | 6 tokens for 16 questions; 2 for 6 in practice; four questions per rating screen (three in practice) | `BUDGET`, same file; `PER_SCREEN`, `src/skills/curiosity/seek.js` |
| CU-T1 headline score | not set: `gapTargeting` and `gapAdvantage` both stored (D-31) | `src/skills/curiosity/seek-score.js` |
| CU-T1 reading time | recorded (visible time only), not scored | `src/skills/curiosity/seek.js` |
| CU-T2 time limit | 3 minutes x the accommodation multiplier; "Add 1 minute" in the last 30 s (D-21) | `LIMIT_MS`, `src/skills/common/timed-list.js` |
| CU-T2 rule set | explanatory proportion null below 3 questions; duplicate overlap 0.8; non-words if under half the content words are known; repetitive if a word appears three times in a row or at most 40% of at least four words are different; a question word among the first four words (PROVISIONAL; D-34) | `src/skills/curiosity/questions-score.js` |
| Collaboration task time estimates | CO-T1 10 minutes, CO-T2 7 minutes, both untimed (PROVISIONAL; modelled in S14, D-58) | `src/skills/collaboration/index.js` |
| Active time on a step (`activeMs`, S14) | Time with the step on screen and the page visible, idle time included; the pilot should set real time estimates from its medians and treat long gaps between responses as idle (D-59) | `src/skills/runner.js`; `docs/DATA-SCHEMA.md` Active time |
| CO-T1 scoring | four-point scale; agreement 1 minus mean absolute distance over 3; a form scored only when every key is a number (D-38); keys not supplied (D-4) | `src/skills/collaboration/sjt-score.js` |
| CO-T2 rules | equal fact weights; the team accepts only the single best option on the facts discussed (D-39); finishing without a decision allowed (D-40); headline score not set (D-36) | `src/skills/collaboration/team-model.js`, `team.js` |
| Collaboration form matching | author's judgement: CO-T1 situations paired by facet, setting and kind; CO-T2 cases of identical structure (R-15, R-17) | `content/collaboration/co-t1.js`, `co-t2.js` |
| Results: facet confidence flag | every facet "Provisional" until reliability estimates exist | `CONFIDENCE_FLAG`, `src/report/model.js` |
| Results: profile summary indicators | chosen by the author per task (D-41) | `summary`, `src/skills/<skill>/report.js` |
| Curiosity form matching | author's judgement: same domains and contested questions in CU-T1; similar situations in CU-T2 (R-13) | `content/curiosity/cu-t1.js`, `cu-t2.js` |
| Cohort view: minimum n for item statistics | not set: every item analysis is marked "Descriptive, requires n >= PLACEHOLDER" (D-51) | `ANALYSIS_CONFIG.itemAnalysisMinN`, `src/cohort/analysis.js` |
| Cohort view: language-background screen | at least 10 students in each group (PROVISIONAL, D-52); unmatched difficulty differences | `ANALYSIS_CONFIG.difMinGroupN`, same file |
| Cohort view: analysis rules | one row per student per form, listwise deletion, CT-T3 initial answers, window 1 against window 2, 95% t interval, percentile bootstrap of 1,000 resamples with seed 1 (D-55) | `src/cohort/analysis.js`; `docs/COHORT.md` |

Since S13 the coach and programme view (`cohort.html`, `docs/COHORT.md`) computes cohort-level item statistics, Cronbach's alpha with a bootstrap interval, start-to-end paired change by form order, response-quality counts and an exploratory language-background screen. These are the tools for the analyses below; none of their output is a validation result until the pilot sample and analysis plan are fixed here.

The response-quality flags are for the coach view only. Before any flag is used to exclude data from a cohort analysis, the pilot should check how flagged response patterns affect the scale's reliability estimates.

## Change thresholds

None set. To be derived from pilot data.

The Reliable Change Index is implemented behind a flag (`RCI_CONFIG` in `src/report/rci.js`): `enabled: false`, `thresholdsRecorded: false`, and every reliability and reference SD is a `PLACEHOLDER:` value (D-44, R-19). When thresholds are recorded here, set the per-measure parameters, then the two flags. `tests/report.test.mjs` fails if either flag is on while this section still says "None set".

## Programme evaluation design

To be written in Session 15.

## Data protection and ethics

To be written in Session 15.
