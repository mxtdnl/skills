# Update plan: sessions S16 to S23

**Purpose.** Session prompts for Claude Code to act on the adversarial psychometric review (`audit/PSYCHOMETRIC-REVIEW.md`). Written 18 December 2026. This plan extends `audit/BUILD-PLAN.md` (S0 to S15); its global rules and the workflow in `CLAUDE.md` apply to every session here.

**Order.** Run the sessions in order. S16 to S22 change what the pilot collects, so they come before the pilot. Each depends on an owner decision in `docs/OPEN-DECISIONS.md`: record the choice there before pasting the prompt; otherwise the prompt tells Claude to stop and ask.

**Not a session.** Checking the review's citations and the comparator instruments' licences (R-25) needs a person with library access.

| Session | Topic | Needs | Before |
|---|---|---|---|
| S16 | Stop feedback teaching scored strategies to evaluation cohorts | D-69 | First evaluation sitting |
| S17 | Validity strand and covariates in the pilot | D-70, D-75 | Pilot |
| S18 | Self-report revision | D-71, D-72, R-24 | Pilot |
| S19 | Critical thinking task fixes | D-73, D-74 | Pilot |
| S20 | Second stimulus per form | none (draft items) | Pilot |
| S21 | Collaboration task fixes | D-38 | Pilot |
| S22 | Curiosity CU-T1 cost | D-32 | Pilot |
| S23 | Rater studies for production tasks | none | Pilot analysis |

---

## S16. Evaluation-cohort feedback gating

```text
Session S16: evaluation-cohort feedback gating. Branch: build/s16-feedback-gating.

Read CLAUDE.md, then audit/PSYCHOMETRIC-REVIEW.md (P-1), docs/OPEN-DECISIONS.md D-69, docs/DATA-SCHEMA.md (programme sittings, sitting codes), docs/SCORING.md and src/app/practice.js. If D-69 is not in Resolved with the owner's chosen option, stop and ask me which option to build.

Goal: stop the tool teaching scored strategies to students in an evaluation cohort between the start and end sittings, and record how much practice each student did so it can be modelled.

Build:
1. A clear, testable definition of "in an evaluation cohort": a student who has an assessment programme sitting whose code does not end in E and who has no end sitting (code ending in E) yet. Put the rule in src/app/progress.js as a pure function with unit tests.
2. While that rule holds, withhold every explanation that discloses a scoring rule: the CO-T2 results note on teammates revealing facts when asked; development suggestions linked to scored strategies (start with CO-DEV-01; audit every suggestion in content/*/results.js and list each one you withhold, with the reason); CU-T2 practice line labels; creativity "kinds not tried" feedback; CT-T1 worked explanations; the CT-T3 practice summary. Practice stays available; in their place show neutral wording, marked PLACEHOLDER: for Hult review. Everything is shown again once the end sitting is complete.
3. Practice exposure: for each task, store the number of practice attempts and the time spent before each programme sitting. Add it to the export and to sittings.csv (new columns). Bump schemaVersion, write the migration and regenerate docs/data-schema.json.
4. The pilot analysis (analysis/) reports practice exposure by task and includes it as a covariate in the start-to-end comparison.

Rules: no scoring change, so no scoringVersion bump unless a score changes. Unit tests for the gating rule and the migration; e2e test that a student between sittings sees no rule-disclosing text and sees it again after an E sitting; axe passes on every changed screen. Update docs/SCORING.md (practice sections), DATA-SCHEMA.md, COHORT.md, VALIDATION-PLAN.md, CHANGELOG.md, CLAUDE.md Files and the OPEN-DECISIONS rows. Report as in CLAUDE.md Workflow step 7.
```

## S17. Pilot validity strand and covariates

```text
Session S17: convergent, discriminant and criterion validity in the pilot. Branch: build/s17-validity-strand.

Read CLAUDE.md, audit/PSYCHOMETRIC-REVIEW.md (P-2, P-5, section 4), docs/VALIDATION-PLAN.md, analysis/README.md and analysis/config.js, then D-70 and D-75 in docs/OPEN-DECISIONS.md. If either is unresolved, stop and ask.

Goal: the pilot can show whether each score measures its skill and not general reasoning, English reading, personality or socially desirable answering.

Build:
1. Do NOT add any external instrument's items to the tool or the repository: licences are unchecked (R-25). External measures are given outside the tool. Define an input file, external.csv (participant code, measure ID, score, date), with its columns documented in analysis/README.md and docs/VALIDATION-PLAN.md.
2. docs/VALIDATION-PLAN.md: a new "Validity" section listing each external measure from the review's section 4 that the owner approved under D-70, the construct it anchors, whether it is convergent, discriminant or criterion evidence, and the predicted pattern (written before data, as preregistration text). Every cut-off and sample size is PLACEHOLDER:.
3. analysis/: a multitrait-multimethod matrix across the five skills × methods (self-report, task, external), convergent and discriminant correlations with Fisher-z intervals, partial correlations controlling for the reading and reasoning covariates, and a per-task table of correlations with the covariates. New module(s) under analysis/lib/ with hand-worked test fixtures in tests/analysis.test.mjs.
4. Extend tests/write-synthetic-pilot.mjs to write a SYNTHETIC external.csv with a planted pattern (one task loading mainly on the reading covariate), and test that the analysis recovers it.
5. Report output: new sections in report.md and a validity.csv.

Rules: no network calls; no scoring change. Update VALIDATION-PLAN.md, analysis/README.md, CHANGELOG.md, CLAUDE.md Files and OPEN-DECISIONS (move D-70 and D-75 to Resolved only if the owner has settled them; add rows for every new PLACEHOLDER). Report as in Workflow step 7.
```

## S18. Self-report revision

```text
Session S18: self-report revision. Branch: build/s18-self-report-revision.

Read CLAUDE.md, audit/PSYCHOMETRIC-REVIEW.md (P-6 to P-9, section 2), docs/ITEM-BANK.md, docs/SCORING.md (self-report), content/*/self-report.js, src/skills/common/self-report*.js, and D-71, D-72 and R-24 in docs/OPEN-DECISIONS.md. If D-71 or D-72 is unresolved, stop and ask.

Goal: fix the flagged self-report items and retrospective design without losing comparability with existing records.

Build:
1. For every item listed in R-24, write either a revision or a KEEP note with the reason. A revision gets a new ID (retired IDs are never reused), status "draft", and the old item stays in the file marked retired so old records can still be rescored. Rules: one behaviour per item; no conditional premise that some students cannot answer; no item asking the student to report a bias they cannot observe in themselves (replace it with an observable behaviour); low-pole items without "not", "rarely" or "without" where possible; at most 20 words; plain English.
2. D-72: if the owner chose a frequency scale, add a labelled five-point frequency scale (Never, Rarely, Sometimes, Often, Always) as a per-item scale field, used for behaviour items; if they chose to pilot both, randomise the scale per participant by seeded assignment and record it.
3. D-71: as decided, either add a matched "now" item with identical wording beside each retrospective item and split the double-barrelled retrospective items (CO-SR-R04, R05, R06, CT-SR-R08), or present the retrospective items as reflection only and remove them from cohort analyses.
4. Pilot analysis: a model with a method factor for negatively keyed items beside the one-factor omega, reported per scale.

Rules: bump scoringVersion; update docs/SCORING.md, ITEM-BANK.md, CHANGELOG.md; schema and migration if records change; regenerate data-schema.json, FAIRNESS-REVIEW.md, TIMING.md and the synthetic fixture. List every new draft item and PLACEHOLDER. Move R-24 to Resolved only for my own items once I approve them; the items still need Hult review. Report as in Workflow step 7.
```

## S19. Critical thinking task fixes

```text
Session S19: CT-T3 revision evidence and CT-T1 matching bias. Branch: build/s19-ct-fixes.

Read CLAUDE.md, audit/PSYCHOMETRIC-REVIEW.md section 3.3, docs/SCORING.md (critical thinking), content/critical/ct-t1.js and ct-t3.js, src/skills/critical/, and D-73 and D-74 in docs/OPEN-DECISIONS.md. If either is unresolved, stop and ask.

CT-T3 (D-73):
1. Rewrite the evidence on the existing revision items so that none states the answer outright (CT-T3-A04 does); the evidence must be relevant but require an inference.
2. Add revision items of two new kinds per form, parallel across forms: "non-diagnostic" (true but irrelevant to the answer) and "misleading" (true, but pointing towards the wrong answer, with the correct answer still supported by the facts). Every fact must come from a source recorded in the item, with source.checked left as PLACEHOLDER: until a person confirms it (no answers from memory). Keep the 10-item length per form, or state the new length and update estMinutes.
3. Scoring: revisionGain reported separately by evidence kind; a new index for appropriate non-revision on non-diagnostic and misleading items. No composite. Add calibration and resolution parts of the Brier score (Murphy decomposition) to the pilot analysis only, as group statistics.

CT-T1 (D-74):
4. Add a matching field to each item (true when the cards named in the rule are the key). Report matching-consistent and matching-inconsistent proportions correct in the pilot analysis and the coach view's item analysis. If the owner chose new item types, draft conditional-inference or belief-bias syllogism items as a separate task proposal in docs/CONSTRUCTS.md first and stop for sign-off; do not build them in this session.

Rules: bump scoringVersion; update SCORING.md, ITEM-BANK.md, CHANGELOG.md, CLAUDE.md Files, OPEN-DECISIONS (add R- rows for source checks of new items); adversarial tests: always revising towards the evidence must not maximise the new index; always keeping must not either. Regenerate the derived documents and the synthetic fixture. Report as in Workflow step 7.
```

## S20. Second stimulus per form

```text
Session S20: two stimuli per form for single-stimulus tasks. Branch: build/s20-second-stimulus.

Read CLAUDE.md, audit/PSYCHOMETRIC-REVIEW.md P-3, docs/SCORING.md (creativity, curiosity CU-T2, collaboration CO-T2), docs/TIMING.md, and the content files content/creativity/cr-t1.js, cr-t2.js, aut-norms.js, problem-norms.js, content/curiosity/cu-t2.js, content/collaboration/co-t2.js.

Goal: CR-T1, CR-T2, CU-T2 and CO-T2 each have two stimuli per form, so stimulus variance can be estimated.

Build:
1. Draft one new stimulus per form for each task, parallel to the existing one by the task's own rules (CR-T1: a common household object of similar familiarity, its 12-category taxonomy and a provisional frequency table marked author-estimated; CO-T2: a case that passes validateCase). All status "draft".
2. Timed tasks: propose the time per stimulus (for example 2 minutes each instead of 3) and state the choice and the effect on estMinutes before building; add a D- row for the owner to confirm.
3. Scoring: per-stimulus scores stored, and the task score as the mean across stimuli. Record stimulus order (counterbalanced by seed).
4. Pilot analysis: a generalisability-style variance split (person, stimulus, person by stimulus) for each of these tasks, with hand-worked tests.

Rules: bump scoringVersion; old records still rescore under their own one-stimulus forms (test this); update SCORING.md, ITEM-BANK.md, CHANGELOG.md, OPEN-DECISIONS (new R- rows for the new items, frequency tables and the CO-T2 case's equal-weight check), CLAUDE.md Files; regenerate the derived documents. Report as in Workflow step 7.
```

## S21. Collaboration task fixes

```text
Session S21: CO-T1 response style and CO-T2 realism. Branch: build/s21-collaboration-fixes.

Read CLAUDE.md, audit/PSYCHOMETRIC-REVIEW.md section 3.1, docs/SCORING.md (collaboration), src/skills/collaboration/, content/collaboration/, and D-38 in docs/OPEN-DECISIONS.md. If D-38 is unresolved, stop and ask.

CO-T1:
1. Implement the scoring the owner chose under D-38: within-person standardised ratings compared with the standardised key, or rank-order agreement per situation, stored beside the current distance score (still disabled while keys are placeholders). Test on test-only keys: elevation and scatter no longer change the score; random rating centres on the documented chance value.
2. Change the results wording so CO-T1 is described as knowledge of effective team responses, not how the student behaves.

CO-T2:
3. Make asking costly: a turn limit per case (value PLACEHOLDER:, with a D- row), shown to the student.
4. Teammates sometimes repeat common facts unless the student steers them, so information pooling is no longer a fixed exhaustive search. The behaviour must be deterministic from the seed and replayable from the stored actions.
5. Keep validateCase passing; add adversarial tests: asking every teammate about every option must no longer be possible within the turn limit; a random policy must still score near zero on decisionCorrect.

Rules: bump scoringVersion; update SCORING.md, CHANGELOG.md, OPEN-DECISIONS, CLAUDE.md Files; e2e test the new CO-T2 flow by keyboard with axe; regenerate derived documents and the synthetic fixture. Report as in Workflow step 7.
```

## S22. Curiosity CU-T1 cost

```text
Session S22: real cost in CU-T1. Branch: build/s22-cu-t1-cost.

Read CLAUDE.md, audit/PSYCHOMETRIC-REVIEW.md section 3.2, docs/SCORING.md (CU-T1), src/skills/curiosity/seek*.js, content/curiosity/cu-t1.js, and D-32 in docs/OPEN-DECISIONS.md.

Goal: following Kang et al. (2009), finding out costs something real, and the score includes a level measure, not only consistency between ratings and choices.

Build:
1. Replace or supplement the fixed budget with a waiting cost: each unlock requires waiting a visible number of seconds (value PLACEHOLDER:, with a D- row) that the student can skip by declining. Respect the accommodation multiplier and reduced motion; the wait must be pausable and resume after reload.
2. New scores: unlocks bought (level measure), and time willingly spent waiting; keep gapTargeting, gapBaseRate and gapAdvantage unchanged.
3. Pilot analysis: report gapAdvantage with knowledge rating 1 counted as a gap and without it (D-32 sensitivity), and the curiosity-by-knowledge curve as a group statistic.

Rules: bump scoringVersion; tests that random and fixed unlock policies still give gapAdvantage 0 on average; update SCORING.md, CHANGELOG.md, docs/TIMING.md (regenerate), OPEN-DECISIONS, CLAUDE.md Files; e2e and axe on the changed screens. Report as in Workflow step 7.
```

## S23. Rater studies for production tasks

```text
Session S23: rater workflow for CM-T3, CR-T1/CR-T2 and CU-T2. Branch: build/s23-rater-studies.

Read CLAUDE.md, audit/PSYCHOMETRIC-REVIEW.md sections 3.2, 3.4 and 3.5, docs/COHORT.md, docs/SCORING.md, content/communication/cm-t3.js (RUBRIC), and the cohort view in src/cohort/.

Goal: human ratings can be collected and compared with the automated scores before any automated production score is used for evaluation.

Build:
1. In cohort.html, a rater mode (nothing stored in the browser and nothing sent, as in the rest of the cohort view): load cohort export files, draw a seeded random sample of responses, and show them blind to participant, sitting and other raters. Ratings: CM-T3 per checklist point (yes, partly, no); CR lines for originality (1 to 5, subjective scoring as in Silvia et al., 2008) and category; CU-T2 lines as deep or shallow, using a definition written as PLACEHOLDER: for Hult to approve. The rater downloads ratings.csv.
2. analysis/: read several raters' ratings.csv files; report inter-rater agreement (weighted kappa for categories, ICC for ratings) and the agreement of each automated score with the rater mean. Hand-worked test fixtures.
3. Document the rater protocol (training, sample size PLACEHOLDER:, two raters per response) in docs/VALIDATION-PLAN.md.

Rules: no scoring change in the student tool; keyboard and axe e2e tests for the rater mode; update COHORT.md, VALIDATION-PLAN.md, analysis/README.md, CHANGELOG.md, OPEN-DECISIONS (D-34 manual review: record that the workflow now exists; it is resolved only when the owner says so), CLAUDE.md Files. Report as in Workflow step 7.
```
