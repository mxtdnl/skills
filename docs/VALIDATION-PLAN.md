# Validation plan

**Purpose.** Sets out how the reliability and validity of the rebuilt measures will be established before any score is used for programme evaluation or any individual change claim is shown. Code alone cannot establish these (audit section 3, point 1, and section 6). Written in Session 15.

**Status.** DRAFT protocol for Hult and the owner. Every sample size, cut-off, interval and process step that Hult must set is marked `PLACEHOLDER:`; none has been chosen by the author. The only numbers stated as fixed come from the audit or the build plan: 5 to 10 cognitive interviews, a retest interval of 2 to 4 weeks, and the RCI criterion of 1.96 already in `src/report/rci.js`. Nothing in this document is a result. The scripts that run the analyses are in `analysis/` (see `analysis/README.md`); they have been tested only on synthetic data.

Until this document records pilot-based thresholds, the tool must not tell any student that they have improved or declined (global rule in `CLAUDE.md`).

Open questions raised here are in `docs/OPEN-DECISIONS.md`: D-9 (sample sizes), D-51 (minimum n), D-62 (rule cut-offs), D-63 (allocation and windows), D-64 (sittings.csv), D-66 (Node or R), D-67 (methods), D-68 (programme evaluation design), D-6 (data protection and ethics), D-7 and D-52 (language groups), D-44 (RCI parameters). Settled for the validity strand on 2026-12-18: D-70 (external validity evidence) and D-75 (reading and reasoning covariates); see Validity.

## Pilot aims

The pilot is a study of the measures, not of the students. Its aims, in the order the later ones depend on the earlier:

1. **Interpretation.** Students, including students with English as a second language, read every instruction and item as intended (cognitive interviews, before the pilot proper).
2. **Item functioning.** Every item's difficulty, discrimination and answer distribution is known, and items that work badly are revised or dropped by the rules below.
3. **Internal consistency.** Alpha and omega per self-report facet, per self-report and per keyed task, per form; for self-reports, per response-scale arm (D-72) and with a method factor for negatively keyed items beside the one-factor model (S18, P-9).
4. **Fairness by language background.** Items that function differently for students whose first language is not English, at the same total score, are identified for review (audit E-1).
5. **Form equivalence.** The difference between forms A and B on every measure is estimated, so that a start-to-end change is not a form difference (audit D-2), and equating constants are available.
6. **Stability.** Test-retest reliability over 2 to 4 weeks, with no intervention between the sittings.
7. **Measurement error and change thresholds.** The standard error of measurement and the Reliable Change Index parameters per measure, so that the owner can decide whether any change message may be shown (audit D-3; `src/report/rci.js`).
8. **Practicalities.** Real durations per step (`activeMs`) to replace the modelled `estMinutes` (D-58), completion and drop-out per step, response-quality flag rates (D-10), and the number of timed attempts extended by the student (D-21).
9. **Task-specific questions** already raised: creativity norms to replace the provisional frequency bands (R-10); the CU-T2 rule set against human coding of the questions (D-34); whether CU-T1 gap targeting is reliable at all with 16 questions and 6 tokens; whether CO-T2 scores vary enough from one case per form (D-36); the SJT's reliability and form equivalence once keyed (D-4, D-38, R-16). See R-6.

10. **Validity (S17; D-70, D-75).** Whether each score measures its skill and not general reasoning, English reading, personality or socially desirable answering: convergent, discriminant and criterion correlations with measures given outside the tool, the multitrait-multimethod pattern across the five skills, and every task's correlation with reading and reasoning (Validity, below).

The pilot does not test whether the programme develops the skills. That is the programme evaluation, below, and it needs measures that have passed the pilot.

## Sample and recruitment

| Group | Purpose | Size |
|---|---|---|
| Cognitive interviews | Aim 1 | 5 to 10 students (audit section 6), of whom `PLACEHOLDER: number` write in English as a second language. Not in the pilot sample afterwards: they have seen the assessment items |
| Pilot sample, first sitting | Aims 2 to 4, 8 | `PLACEHOLDER: N, to be set by Hult`. The audit notes that several hundred students is a common rule of thumb for factor-analytic work; that is a heuristic, not a requirement derived for this tool |
| Equating group (first and second sitting) | Aim 5 | `PLACEHOLDER: n per form order` |
| Retest subsample (first sitting and retest) | Aims 6, 7 | `PLACEHOLDER: n of pairs` |
| Language groups | Aim 4 | `PLACEHOLDER: minimum per group` (`minN.dif`; D-52) |

**Population.** Undergraduate students of the programmes the tool will serve, `PLACEHOLDER: programmes, campuses and years, to be set by Hult`. The pilot sample should include students whose first language is not English in at least the proportion of the target population, so that aim 4 is possible.

**Recruitment.** `PLACEHOLDER: Hult's process` (who invites, through which channel, with what incentive, if any). Participation is voluntary and has no bearing on any grade or programme decision. Students who decline or withdraw lose nothing. The invitation states the duration from the pilot's own estimate (D-58: the modelled `estMinutes` until pilot data exist; `docs/TIMING.md`).

**Exclusions.** Students who took part in the cognitive interviews; `PLACEHOLDER: any other exclusion Hult sets`. Students with an extended-time arrangement take part with the setting in Settings; the setting is recorded (`timing.multiplier`) and reported, never used to exclude.

## Cognitive interviews

Before the pilot sample is invited, and before items are frozen for it.

**Participants.** 5 to 10 students, including second-language writers of English (above), recruited as for the pilot. `PLACEHOLDER: interviewer(s), trained in cognitive interviewing, named by Hult`.

**Material.** Every assessment and practice item of all five skills, the instructions, the consent screens and the results pages. As not every student can see every item in one session, items are split into blocks across interviewees so that each item is seen by `PLACEHOLDER: number` students, at least one of them a second-language writer. The fairness review's flagged sentences (`docs/FAIRNESS-REVIEW.md`, R-21) and the plain-English check of the interface (R-22) supply targeted probes.

**Procedure** (Willis, 2005; the four stages of answering a question, Tourangeau, Rips & Rasinski, 2000):

1. The student works through a block in the tool, in Practice mode where the step has one and otherwise in an assessment sitting with a code reserved for interviews (`PLACEHOLDER: code`), so that interview data never enter the pilot data.
2. Concurrent think-aloud on a first item to show the method, then retrospective verbal probing after each item or screen:
   - comprehension ("What is this question asking? What does *[term]* mean here?");
   - retrieval ("What were you thinking of when you answered?");
   - judgement ("How did you decide between these two?"; "How sure are you?");
   - response ("Was there an answer that fitted what you wanted to say?").
3. Fixed probes for every item: any word not understood; whether a scenario assumes an experience the student does not have; for self-reports, whether "agree" and "disagree" were the right words for their answer, and, for a student on the frequency arm (D-72), whether "never" to "always" fitted the statement and whether they noticed when the scale changed between statements on one screen (R-28); for every negatively keyed self-report item, what a high answer would mean (P-9); for timed tasks, whether the time felt sufficient; for the scripted teammates of CO-T2, whether the disclosure was understood (D-37).
4. Notes only, unless Hult's ethics process allows recording (`PLACEHOLDER`).

**Coding.** For each item and each interviewee, one of: no problem; comprehension problem; retrieval problem; judgement problem; response-option problem; cultural or experiential assumption; language load (would have answered differently in their first language). Two people code independently where possible, and disagreements are discussed.

**Output.** A log per item (`PLACEHOLDER: location under Hult's data process`), summarised in `docs/ITEM-BANK.md` beside the item's review status. Items with problems are revised under rule IR-8 below and, if the change is substantial, interviewed again in a second round before the pilot.

## Design

**Sittings.** The pilot uses programme sitting codes, so that the tool's existing rules assign the forms. A code is a stem, a hyphen and a window digit (`docs/DATA-SCHEMA.md`, Windows); the pilot uses one stem, `PLACEHOLDER: pilot code stem`, with three windows:

| Code | Window | Form (`assignForm`, `src/skills/runner.js`) | Who | When |
|---|---|---|---|---|
| `<stem>-1` | 1 | the student's first form: A or B by the parity of a hash of their code | everyone | first sitting |
| `<stem>-2` | 2 | the other form | equating group | `PLACEHOLDER: days` after the first sitting, as short an interval as the timetable allows |
| `<stem>-3` | 3 | the first form again (odd window) | retest subsample | 14 to 28 days after the first sitting (2 to 4 weeks, audit section 6) |

**Counterbalanced A/B.** Because the first form follows the code, about half the students take A first and half B first, independently of anything else about them. The split is not exactly half and half; the analysis reports it. The equating group's two orders (A then B, B then A) let the form difference be separated from the order (practice) effect, and the combined estimate assumes the order effect is the same for both forms; the analysis estimates the differential order effect to check this (`analysis/lib/equating.js`; Kolen & Brennan, 2014).

**Retest subsample.** Retakes the same form in window 3, without a window 2 sitting in between, so that the retest is not affected by practice on the other form. Pairs outside 14 to 28 days are left out of the retest analysis and counted. A same-form retest after 2 to 4 weeks can be raised by memory of the items (CT-T1 cards, the creativity object); this is a limitation to report.

**Allocation.** Which students form the equating group and which the retest subsample: `PLACEHOLDER: method, to be set by Hult` (random allocation is preferable to self-selection). Alternatively everyone sits all three windows; this is simpler for students but puts the other form between the test and the retest (D-63).

**End of programme (D-63, settled 2026-12-17).** Since schema version 6 the end of a programme is marked by a sitting code ending in E (for example `SEP26-2E`), not by an even window. Pilot codes have no E, so the window 2 and window 3 sittings ask no retrospective self-report items.

**Practice between windows (S16, D-69, decided 2026-12-18).** From the first programme sitting until an end battery (a code ending in E) is complete, the tool withholds every explanation that discloses a scoring rule, in practice and in results (`docs/SCORING.md`, Feedback withheld in an evaluation cohort). Pilot codes have no E, so pilot students stay in this state for the whole pilot. Practice stays open, and every programme sitting records the practice done before it (`practiceExposure`, schema 7; `docs/DATA-SCHEMA.md`, Practice exposure), so practice between the windows can be described and used as a covariate (analysis 9). Students in the retest subsample who practise between window 1 and window 3 can be identified the same way.

**One build.** The pilot runs on one version of the tool. Item content and scoring must not change during the pilot; `appVersion` and `scoringVersion` are recorded on every sitting and record, and the analysis is run with the same build (it reads item keying from the build's content files).

**Data flow.** Each student exports the JSON file from Settings and gives it to the pilot team (`PLACEHOLDER: channel, to be set under Hult's data process`). The pilot team opens `cohort.html`, imports every file, and downloads the three cohort files: `responses.csv`, `scores.csv` and `sittings.csv` (D-64). Only students who agreed to programme evaluation (consent b) are in them. The scripts in `analysis/` run on those three files.

## Analyses

Run with:

```sh
node analysis/run.js --responses <responses.csv> --scores <scores.csv> --sittings <sittings.csv> [--external <external.csv>] --out <folder> [--config <settings.json>]
```

The settings file holds the confirmed cut-offs and minimum n values (same shape as `PILOT_CONFIG` in `analysis/config.js`); without it every rule is reported as not applied. Output: `report.md` (summary), `scales.csv`, `items.csv`, `measures.csv`, `durations.csv`, `practice.csv` (S16), `rci-candidates.json`, `validity.csv` (S17; see Validity), `calibration.csv` (S19) and `gstudy.csv` (S20). Details: `analysis/README.md`. The scripts are in Node and reuse `src/stats/` and the tool's own CSV parser and RCI formula, so that the pilot computes what the tool would show; the owner may prefer R (D-66).

**Data rules** (as in the coach view, D-55, unless stated). Rows with `evaluationConsent` true; assessment sittings in a programme window of the pilot code; practice and self-directed sittings never. Item statistics: one row per student per form, their earliest sitting on that form in window 1 or 2 (the retest is not counted twice); listwise deletion; self-report items reversed for negative keying; CT-T3 initial answers only. Scores: the values in `scores.csv`, booleans as 0 and 1, excluding response-quality indicators, flags, active time and retrospective means.

| # | Analysis | Method | Code | Informs |
|---|---|---|---|---|
| 1 | Sample, completion and duration | Counts per window, form order and language group; sittings left out and why; median, quartiles and 90th percentile of `activeMs` per step at the first sitting against `estMinutes` | `analysis/lib/analyse.js` | Aim 8; D-58, D-59 |
| 2 | Item analysis | Difficulty (proportion correct; for rating items the mean as a proportion of the range), item-rest correlation, alpha if item deleted, share of answers in the most used category (rating items), loading on the one-factor model | `src/stats/reliability.js`, `analysis/lib/analyse.js` | Rules IR-1 to IR-5 |
| 3 | Internal consistency | Cronbach's alpha with a percentile bootstrap interval (seeded); McDonald's omega total from a one-factor model fitted by iterated principal-axis factoring (McDonald, 1999); alpha again without self-reports carrying a response-quality flag | `src/stats/reliability.js`, `analysis/lib/omega.js` | Aim 3; D-10 |
| 4 | DIF by language background | Mantel-Haenszel common odds ratio, delta and chi-square for items scored 0 or 1, and the standardised mean difference for rating items, both matched on the scale total including the studied item (Mantel & Haenszel, 1959; Holland & Thayer, 1988; Dorans & Kulick, 1986; Zwick, Donoghue & Grima, 1993). Focal group: English not the first language | `analysis/lib/dif.js` | Rules IR-6, IR-7; D-7, D-52 |
| 5 | Form equating | Counterbalanced single-group design: form means and SDs per order, combined with equal weight; form difference (B minus A) with a bootstrap interval; mean and linear equating of B to the scale of A; order effect per form and the differential order effect (Kolen & Brennan, 2014) | `analysis/lib/equating.js` | Aim 5; D-1, D-44 |
| 6 | Test-retest | Pearson r with a Fisher z interval; ICC(A,1) absolute agreement and ICC(C,1) consistency for two occasions (McGraw & Wong, 1996; Shrout & Fleiss, 1979); mean change with a t interval | `analysis/lib/retest.js` | Aim 6 |
| 7 | Standard error of measurement | SEM = SD x sqrt(1 - reliability), with the first-sitting SD and either the retest r or the mean alpha of the two forms; both are reported | `analysis/lib/sem.js` | Aim 7; D-44 |
| 8 | RCI parameters | The score change needed for \|RCI\| > 1.96 (1.96 x sqrt 2 x SEM), and how many retest pairs exceed it, as a check (with no intervention, few should); candidate parameters in the shape of `RCI_CONFIG.parameters`, marked as not applied | `analysis/lib/sem.js`, `src/report/rci.js` | Aim 7; Change thresholds; R-19 |
| 9 | Practice exposure and the practice covariate (S16) | Practice attempts per task before window 1, before window 2 and between them (`practice.csv`); for each measure, change from window 1 to window 2 regressed on form order (+0.5 B then A, -0.5 A then B) and practice attempts between the windows on that task (every task of the skill for a self-report), by ordinary least squares with t intervals: the intercept is the change at zero practice with both orders weighted equally, the slope the change associated with each attempt. The slope is an association, not the effect of practice, because students choose how much to practise. Participants with no practice record (schema 6 data) or whose count fell (browser data lost) are left out and counted | `analysis/lib/practice.js` | D-69, D-68 |
| 10 | Wording (method) factor (S18; P-9) | Beside the one-factor omega, for every self-report scale with at least three items of each keying: a general factor on every item and a method factor on the negatively keyed items only, uncorrelated, fitted by unweighted least squares (iterated principal axis). Omega total and omega hierarchical (McDonald, 1999), the method share of total-score variance, and the root mean square residual correlation (SRMR) of the one-factor and the method-factor model; general and method loadings per item in `items.csv` | `analysis/lib/method.js` | Aims 2 and 3; R-6 (negative items probed in the interviews) |
| 11 | Response scales (S18; D-72) | Every self-report scale analysed separately on each arm (agreement or frequency, from `scaleArm`); per skill and form, the whole-skill scale's n, mean and SD of item means, alpha, omega and omega hierarchical on each arm | `analysis/lib/data.js`, `analysis/lib/analyse.js` | D-86 |
| 12 | CT-T1 matching bias (S19; D-74) | Per form, the proportion correct over all answered responses on the matching-consistent items (the key is the cards named in the rule, `matching: true`, two per form) and on the other six, and their difference (Evans & Lynch, 1973); `scales.csv` and `items.csv` carry the split and the flag. The coach view shows the same split | `src/stats/matching.js`, `analysis/lib/analyse.js` | D-74: whether to keep, drop or supplement the matching-consistent items |
| 13 | CT-T3 Brier decomposition and revision by evidence kind (S19; D-73) | Initial answers pooled over the group per form: Brier = calibration - resolution + uncertainty, binned by the six confidence levels (Murphy, 1973); group statistics only, never per student. Mean change in the probability given to the correct answer after diagnostic, non-diagnostic and misleading evidence (`calibration.csv`) | `analysis/lib/calibration.js` | D-73; D-87 (the appropriateNonRevision index); R-31 (whether each piece of evidence behaves as its kind) |
| 14 | Person, stimulus and person-by-stimulus variance (S20; P-3) | For CR-T1, CR-T2, CU-T2 and CO-T2, which have two stimuli per form: per form and headline indicator (CR fluency, flexibility and originality; CU-T2 questions and explanatory proportion; CO-T2 pooling and decisions correct), a crossed persons x stimuli analysis of variance on the complete cases (one record per student per form, as in analysis 2), with random-effects estimates of the person, stimulus and person-by-stimulus (with error) variance, negative estimates set to 0 and reported (Cronbach et al., 1972; Brennan, 2001). Decision study: the generalisability coefficient E rho^2 and the dependability index Phi for 1 to 4 stimuli. Order: mean difference between the stimulus shown second and the one shown first, with a t interval. With two stimuli the stimulus variance has one degree of freedom; it describes these stimuli, not the population of stimuli. Not used for a decision below `minN.gstudy` (`PLACEHOLDER`) | `analysis/lib/gstudy.js` | Aims 3 and 5; R-9, R-10, R-13, R-17, R-32 to R-35 (whether the stimuli are interchangeable); D-89 (time per stimulus) |

**Limits of the scripts.** The omega is an approximation for screening: principal-axis loadings are not maximum-likelihood loadings, and no model fit is tested. Any omega that is reported, and the factor structure of each self-report (one factor per facet or one per skill), should be checked with a confirmatory factor analysis in dedicated software (for example R with lavaan) (D-67). Equipercentile equating, item response theory models, the creativity norms (R-10), human coding of CU-T2 questions (D-34), rater agreement for any coach scoring (D-30) and the SJT keying (D-4) are not scripted here. The scripts have been checked only against hand-worked examples and synthetic data (`tests/analysis.test.mjs`); before real results are reported, R-20 asks for an independent check in R or SPSS.

**Synthetic data.** `analysis/fixtures/synthetic/` holds invented data made by `tests/write-synthetic-pilot.mjs`, labelled SYNTHETIC in every file name, in every sitting code (`SYNTH-<window>`) and in a banner the scripts print. They exist to test the scripts and are never evidence.

## Response scales

The owner chose to pilot both response scales for the self-reports (D-72, option c, 2026-12-18). Each participant is assigned one arm, agreement or frequency, by a draw seeded with their code (`docs/SCORING.md`, Self-report revision), so about half the pilot sample is on each arm, and a student keeps the arm in every window, so retest and form comparisons are within an arm. On the frequency arm, behaviour statements use Never to Always and the others the agreement scale (`docs/ITEM-BANK.md`, Response scale).

**What is compared.** Per skill and facet, on each arm: internal consistency (alpha, omega, omega hierarchical), the method share of the wording factor (analysis 10), item functioning (mean, spread, share in the most used category, item-rest correlation), the response-quality flag rates, and the cognitive-interview findings on the frequency labels and mixed screens (R-28). Once the validity strand has data, the correlation of each arm's self-report means with the task scores and external measures of the same skill (Validity, below).

**Rules for choosing a scale.** `PLACEHOLDER: criteria and thresholds for keeping one arm, written before the pilot data are seen (D-86)`. Until then both arms stay in use, and every reliability analysis is per arm. The measure-level analyses (equating, retest, SEM, validity) pool the two arms, because each student is on one arm throughout; the arm comparison above is to be read beside them.

**Limits.** The arms are a between-person comparison with about half the pilot sample on each, so differences in reliability will be estimated imprecisely. The arms differ only on the items marked `frequency`; ten behaviour items with a frequency word of their own stay on the agreement scale on both arms (D-84).

## Validity

**Why.** Reliable scores that measure the wrong thing would pass every rule IR-1 to IR-10 (`audit/PSYCHOMETRIC-REVIEW.md`, P-2). Every task also needs English reading and verbal reasoning, and DIF cannot detect a whole task that measures English for everyone (P-5). The pilot therefore correlates every score with measures of the same construct, of other constructs and of outcomes, and with reading and reasoning. This section is the plan; the code is `analysis/lib/validity.js`, `analysis/lib/correlate.js` and `analysis/lib/measures.js`. The prediction below was written before any data, as preregistration text, and is not to be edited after the pilot data are seen: changes are dated and added beside it.

**Owner decisions (2026-12-18).** D-70: the pilot has a validity strand. D-75: the pilot collects a brief English reading measure and a reasoning or numeracy measure as covariates. The owner approved them by replying to this session, without naming instruments; this plan takes the approved set to be the one the review recommends under P-2 (the measures in the table below, with peer ratings and coach-rated writing only where Hult can supply them). The owner may add or remove a measure by editing the table and the matching entry in `analysis/lib/measures.js`, before data are collected. Both are recorded in `docs/OPEN-DECISIONS.md` (Resolved).

**No item of any external instrument is in this repository or the tool** (`R-25`: licences and access terms are unchecked). The external measures are given outside the tool, by Hult, under each instrument's own terms. Until R-25 records that an instrument may be used, it is not given. The identifiers in the table are labels the analysis reads, not endorsements.

### external.csv

One row per participant per measure per administration. The scripts read it with `--external` (optional: without it only the correlations within the tool are computed). Columns, in this order:

| Column | Content |
|---|---|
| `participantId` | the pseudonymous code from the student's export (`P-XXXX-XXXXC`), the same as in `sittings.csv`; the pilot team matches the external score to the code under Hult's data process (`PLACEHOLDER: how the code is collected with the external measure`) |
| `measureId` | one of the identifiers below |
| `score` | a number, higher is more of the construct (for `admc-overconfidence`, higher is less overconfident); the instrument's own total or mean, as its authors score it |
| `date` | date of administration, `YYYY-MM-DD` or a full ISO 8601 time |

Rows for students not in the pilot sample (no consent b, no programme sitting) are left out and counted; unknown measure identifiers, non-numeric scores and unreadable dates are left out and counted; if a student has several rows for one measure the earliest is kept and the rest counted. The external measures are given once, within `PLACEHOLDER: number of days` of the first sitting (window 1), so that they describe the same students at the same time. Nothing in the file is shown to a student, and only cohort-level results are reported (Data protection, step 6).

### External measures

The evidence type is the role the measure plays for the scores it anchors; every other score is predicted discriminant for it (a different construct), except for the two covariates. Instruments are the review's suggestions (section 4) and are to be confirmed under R-25. Every sample size and cut-off is a `PLACEHOLDER:`.

| `measureId` | Measure (review suggestion) | Construct | Evidence | Anchors (predicted convergent or criterion) | Access |
|---|---|---|---|---|---|
| `aot` | Actively Open-minded Thinking scale | weighing evidence against one's own view | convergent | critical thinking self-report | published items; R-25 |
| `nfc-short` | Need for Cognition, short form | enjoyment of effortful thinking | convergent | critical thinking and curiosity self-reports | R-25 |
| `ec-interest` | Epistemic Curiosity, interest type | interest-based curiosity | convergent | curiosity self-report; CU-T1 | published items; R-25 |
| `ec-deprivation` | Epistemic Curiosity, deprivation type | curiosity from a knowledge gap | convergent | curiosity self-report; CU-T1 | published items; R-25 |
| `ibs` | Runco Ideational Behavior Scale | self-reported ideation | convergent | creativity self-report | published items; R-25 |
| `admc-overconfidence` | A-DMC, resistance to overconfidence | calibration of confidence | convergent | CT-T3 | research use; R-25 |
| `peer-rating` | CATME-style peer ratings, where Hult can supply them | observed contribution to real group work | criterion | collaboration self-report; CO-T1, CO-T2 | `PLACEHOLDER: platform terms and who rates` |
| `coach-writing` | Coach-rated writing | clarity of written communication | criterion | communication self-report; CM-T1, CM-T2 | `PLACEHOLDER: rubric, raters and agreement check (D-30)` |
| `ipip-extraversion`, `ipip-agreeableness`, `ipip-conscientiousness`, `ipip-emotional-stability`, `ipip-intellect` | IPIP Big Five markers | personality | discriminant, for every score | none | public domain (R-25 to confirm) |
| `social-desirability` | a short social desirability measure | socially desirable responding | discriminant, for every score | none | `PLACEHOLDER: instrument with checked terms` |
| `english-reading` | a brief English reading or vocabulary measure | English reading | covariate (D-75) | none | `PLACEHOLDER: instrument with checked terms` |
| `berlin-numeracy` | Berlin Numeracy Test | statistical numeracy, as the reasoning covariate (D-75) | covariate | none | free for research; R-25 |

`ipip-intellect` overlaps with curiosity and creativity by construction: it is predicted weaker than the convergent anchors, not zero. `berlin-numeracy` is part of what CT-T4 is meant to measure, so a correlation with CT-T4 is expected and is not a failure; for every other score it is a reasoning covariate. A covariate is reported for every score and never judged as an anchor.

### Scores correlated

Per skill, the whole self-report mean (`self-report.skill`) and the headline score of each task: CO-T1 standardised agreement (`zAgreement`, D-38; disabled while its keys are placeholders, so absent), CO-T2 hidden facts pooled, CU-T1 gap advantage, CU-T2 questions counted, CT-T1 to CT-T4 (CT-T3 as 1 minus the Brier score), CR-T1 and CR-T2 fluency and originality (never combined), CM-T1 and CM-T2 points. CM-T3 has no automated score. No composite across tasks or facets is made. Scores are taken at the student's first pilot sitting and standardised within the form taken, so that a form difference is not a correlation. A score with no spread (for example CO-T1 while it is disabled) has no correlation, which is reported as missing, never as zero.

### Predicted pattern (written before data)

1. **Convergent.** Each score is positively correlated with each external measure listed against it as an anchor: critical thinking self-report with `aot` and `nfc-short`; curiosity self-report with `ec-interest`, `ec-deprivation` and `nfc-short`; creativity self-report with `ibs`; CU-T1 with `ec-interest` and `ec-deprivation`; CT-T3 with `admc-overconfidence`. The prediction is a positive r whose interval excludes zero, and a size of at least `validity.convergentMin`.
2. **Criterion.** Collaboration self-report, CO-T1 and CO-T2 are positively correlated with `peer-rating`; communication self-report, CM-T1 and CM-T2 with `coach-writing`. Predicted positive and smaller than the convergent correlations of the self-reports, as outcome ratings carry rater and context variance.
3. **Discriminant.** For every score, the absolute correlation with each IPIP marker and with `social-desirability` is at most `validity.discriminantMax` (`ipip-intellect` excepted for curiosity and creativity, below), and smaller than the same score's convergent or criterion correlations. Self-reports are predicted to correlate more with `social-desirability` than the tasks of the same skill do; this is read from `validity.csv`, not judged by the script.
4. **Multitrait-multimethod (Campbell & Fiske, 1959).** For each skill, the mean correlation of its self-report with its tasks and with its convergent anchors exceeds its mean absolute correlation with the other skills' scores obtained by a different method, and is larger in size than the heterotrait correlations in its row and column; the correlations of different skills within one method (shared method variance) are expected to be positive and are reported separately. Before reading the other skills as discriminant, note that the skills are not independent traits: correlations between skills of about 0.3 are expected and are not a failure; a correlation as large as the convergent ones is.
5. **Reading and reasoning.** Every score's correlation with `english-reading` and `berlin-numeracy` is reported with its interval. Tasks with reading-heavy material (CT-T1 to CT-T3, CM-T1, CM-T2, CU-T1, CO-T1, CO-T2) are expected to correlate positively with reading. The prediction for validity is that each score's correlation with reading is smaller in size than its mean convergent and criterion correlation, and that the partial correlations (controlling for the covariates) stay close to the plain ones. A score whose absolute correlation with reading or with reasoning reaches `validity.covariateMax` is marked for review by a Hult reviewer; it is not dropped by the script.
6. **One fluency construct (P-5).** The correlation between CR-T1 or CR-T2 fluency and CU-T2 questions counted is read against each one's correlation with its own skill's self-report. If the first is larger, the plan treats the two counts as one fluency measure until shown otherwise (the pair is in `validity.csv`).

### Decision settings

All are `PLACEHOLDER:` until Hult records numbers here (`analysis/config.js`). Until then the analysis computes and reports every correlation and gives no verdict ("not applied").

| Setting | Meaning | Value |
|---|---|---|
| `minN.validity` | complete cases needed for a correlation to be judged against its prediction | `PLACEHOLDER` |
| `minN.gstudy` | complete cases (students with every stimulus of a form) needed before a person-by-stimulus variance split (analysis 14, S20) is used for a decision | `PLACEHOLDER` |
| `validity.convergentMin` | smallest r counted as consistent with a convergent or criterion prediction | `PLACEHOLDER` |
| `validity.discriminantMax` | largest absolute r counted as consistent with a discriminant prediction | `PLACEHOLDER` |
| `validity.covariateMax` | absolute correlation with reading or reasoning that marks a score for review | `PLACEHOLDER` |
| Sample size for the validity strand | the external measures need their own n; correlations from small samples are imprecise and their intervals wide | `PLACEHOLDER: N per measure, to be set by Hult` |
| Peer-rating and coach-rating design | who rates, how many raters per student, agreement between raters | `PLACEHOLDER` |

### What the analysis does

- Pearson r between every pair of score units and between every score and every external measure that was supplied, with a Fisher z interval (n - 3).
- Partial r controlling for the two covariates by regression residuals, with the Fisher interval on n - 3 - k; when one of the pair is a covariate the other covariate is controlled; cases lacking any variable used are left out (listwise); a collinear control gives no value.
- A multitrait-multimethod summary per skill (Campbell & Fiske, 1959), and a table of every score's correlations with the two covariates beside its own-skill mean r.
- `validity.csv`: one row per pair, with its block (same skill or not, same method or not), the predicted relation, n, r, the partial r, its intervals, and the status.

**Limits.** Observed correlations are not corrected for unreliability, so a low correlation can come from a low reliability as well as from low validity (the pilot's alpha and retest figures are in the same report). Many correlations are computed; the predictions above are fixed in advance so that they are read as tests of stated expectations, and no unplanned pair is to be reported as a finding without saying so. No factor-analytic model of the multitrait-multimethod matrix, incremental validity regression or prediction of later outcomes (grades, placements) is scripted; if Hult wants them, `PLACEHOLDER: outcome measures and timing`. The analysis scripts have been tested on hand-worked values and on synthetic data only (`tests/analysis.test.mjs`); the independent check in R or SPSS (R-20) applies here too.

**What the tool displays.** Nothing changes in the tool: every facet stays marked "Provisional" until the pilot supports its removal (What the tool displays), and the results views make no claim from validity evidence that does not yet exist.

## Item decision rules

Rules to be applied to every assessment item after the pilot. A rule that fires marks the item for review; it never drops or changes an item by itself. The cut-offs are `PLACEHOLDER:` values for Hult to confirm (D-62), recorded here and in a settings file passed to `analysis/run.js`; the keys are those of `PILOT_CONFIG.rules` in `analysis/config.js`. No statistical rule is applied to a scale with fewer respondents than `minN.itemAnalysis` (`PLACEHOLDER`, D-51) or, for DIF, fewer than `minN.dif` per group (`PLACEHOLDER`, D-52); equating and retest results are not used for decisions below `minN.equating` and `minN.retest` (`PLACEHOLDER`).

| Rule | Applies to | Fires when | Cut-off key | Cut-off |
|---|---|---|---|---|
| IR-1 Too hard | items scored 0 or 1 | proportion correct below the cut-off | `difficultyMin` | `PLACEHOLDER` |
| IR-2 Too easy | items scored 0 or 1 | proportion correct above the cut-off | `difficultyMax` | `PLACEHOLDER` |
| IR-3 Weak discrimination | all items | item-rest correlation below the cut-off (a negative value can mean a keying error: check the key first) | `itemRestMin` | `PLACEHOLDER` |
| IR-4 Scale better without it | all items | alpha if the item is deleted exceeds the scale's alpha by more than the cut-off | `alphaGainMax` | `PLACEHOLDER` |
| IR-5 Answers bunched | rating items | share of answers in the most used category above the cut-off | `modalShareMax` | `PLACEHOLDER` |
| IR-6 DIF, Mantel-Haenszel | items scored 0 or 1 | \|MH delta\| at least the cut-off and the MH chi-square p below the significance level | `mhDeltaMax`, `mhPMax` | `PLACEHOLDER` (Hult may adopt the ETS A/B/C categories instead; their values must then be recorded here with their source) |
| IR-7 DIF, standardised mean difference | rating items | \|SMD\| at least the cut-off, in item SDs | `smdSdMax` | `PLACEHOLDER` |
| IR-8 Misread | all items | in the cognitive interviews, `PLACEHOLDER: number` or more students, or any second-language writer, read the item in a way that would change the answer | (human) | `PLACEHOLDER` |
| IR-9 Expert review | all items | the Hult subject-expert review (R-2 to R-17) finds the content, key or reading level wrong | (human) | none |
| IR-10 Form imbalance | tasks | the form difference of a task (analysis 5) has an interval that excludes zero and its size exceeds `PLACEHOLDER: largest acceptable form difference` | (human, from `measures.csv`) | `PLACEHOLDER` |

**Procedure.**

1. Run the analyses with the confirmed settings. `items.csv` gives every item's statistics and the status of each rule: `review`, `pass` or `not applied` (with the reason).
2. A Hult reviewer looks at every item marked `review`, with its cognitive-interview log and its content. For each: keep (with the reason), revise, or drop.
3. Keep forms A and B parallel: a dropped or revised item on one form is matched on the other (same facet, kind and position), or the form difference is re-estimated. A dropped item lowers the number of items on its facet; a facet left with fewer than `PLACEHOLDER: minimum items per facet` is flagged to the owner.
4. Record each decision in `docs/ITEM-BANK.md` (item status, reason, date, reviewer). An item that is changed is a new item and gets a new ID; the old one keeps its ID and is retired.
5. Any change to the items of a form or to a key is a scoring change: bump `scoringVersion`, update `docs/SCORING.md`, and add a `docs/CHANGELOG.md` entry. Revised items are piloted again before they count as evidence.

## What the tool displays

| Element | Before the pilot (now) | After the pilot, once recorded here |
|---|---|---|
| Per-skill results | Task and self-report scores per facet, every facet marked "Provisional" (`CONFIDENCE_FLAG`, `src/report/model.js`); measure notes say what each step misses | The flag is removed only for facets whose reliability is recorded here as adequate by a threshold Hult sets (`PLACEHOLDER`); others stay provisional |
| Uncertainty | No error band from data | An SEM band per measure, from analysis 7, if the owner decides to show one |
| Progress | Sittings side by side with the form used, and the banner that no change is claimed (`CHANGE_BANNER`); no RCI column | The RCI column only for measures whose parameters are recorded under Change thresholds, with `RCI_CONFIG.enabled` and `thresholdsRecorded` set, and only for sittings on equated forms or the same form (D-44) |
| Change wording | None: no "improved" or "declined" anywhere (tested by `tests/report.test.mjs`) | Only "a change larger than measurement error alone would usually produce" for \|RCI\| > 1.96, never a ranking or a judgement |
| Creativity originality | From provisional, author-estimated frequency bands | From pilot norms (R-10) |
| Collaboration SJT | Not scored (keys are placeholders) | Scored only once expert keys are supplied (D-4, R-16) and the pilot shows adequate reliability |
| Durations ("about N min") | Modelled `estMinutes` (`docs/TIMING.md`, D-58) | Median active time per step from analysis 1 |
| Coach view | Every item statistic marked "Descriptive, requires n >= PLACEHOLDER" | The marker shows the minimum n confirmed under D-51 |
| Explanations of scoring rules | Withheld from a student between a programme start sitting and a completed end sitting, with neutral wording (`PLACEHOLDER`, R-26); shown otherwise (S16, D-69) | Unchanged unless the pilot shows that the withheld explanations make no difference to scores (D-77) |
| Never, before or after | A composite score across skills or facets, a rank, a percentile against other students, a radar chart (D-45), or any individual change claim without the conditions above | |

## Provisional rules to be set from pilot data

Rules fixed before any data exists. Each must be reviewed against the pilot and recorded here with its evidence.

| Rule | Current value | Where |
|---|---|---|
| Self-report `longRun` flag: identical answers in a row | 6 (PROVISIONAL) | `LONG_RUN_MIN`, `src/skills/common/self-report-score.js` |
| Self-report `fastResponding` flag: median time per item | under 1000 ms (build plan S6) | `FAST_MEDIAN_MS`, same file |
| Self-report facet score: minimum answered items | at least half the facet's items | `scoreSelfReport`, same file |
| Self-report time estimate | 2 minutes (PROVISIONAL; modelled in S14, `docs/TIMING.md`, D-58) | `src/skills/common/manifest.js` |
| Critical thinking task time estimates (untimed tasks) | CT-T1 4, CT-T2 6, CT-T3 6 (since S19: seven evidence screens per form, modelled 5.1 minutes), CT-T4 4 minutes (PROVISIONAL; modelled in S14, D-58) | `src/skills/critical/index.js` |
| CT-T3 indices: minimum answered items | at least half the form's items (5 of 10) | `score`, `src/skills/critical/calibration.js` |
| CT-T3 headline `CT3` | 1 minus the Brier score (PROVISIONAL, D-12) | same file |
| CT-T3 intended difficulty tags and form matching | author's judgement (4 easier, 6 harder per form) | `content/critical/ct-t3.js` |
| CT-T3 evidence kinds (S19) | author's judgement: 3 diagnostic, 2 non-diagnostic and 2 misleading per form; whether students treat them as their kind is for the cognitive interviews and analysis 13 (R-31) | `content/critical/ct-t3.js` |
| CT-T3 `appropriateNonRevision` (S19) | pairwise comparison of relative movement, ties one half, items with no room to move left out (D-87) | `src/skills/critical/calibration.js` |
| Creativity time limit | 2 minutes per stimulus x the accommodation multiplier, two stimuli per form, "Add 1 minute" in the last 30 s of each (S20; D-89, confirmed by the owner 2026-12-21; 3 minutes for one stimulus before S20; D-21) | `LIMIT_MS`, `EXTEND_OFFER_MS`, `src/skills/common/timed-list.js` |
| Multi-stimulus tasks (S20) | two stimuli per form for CR-T1, CR-T2, CU-T2 and CO-T2, in an order drawn from the sitting's seed; task score the mean across stimuli; stimuli paired across forms by the author's judgement (R-32 to R-35) | `src/skills/common/stimuli.js`; `content/` |
| Creativity task time estimates | CR-T1 5, CR-T2 5 minutes (PROVISIONAL; modelled in S14, D-58; since S20 two stimuli of 2 minutes each, modelled 4.7 and 4.4) | `src/skills/creativity/index.js` |
| Creativity frequency bands | author-estimated: common at least 1 in 10, occasional 1 to 10 in 100, rare under 1 in 50 (PROVISIONAL; R-10) | `content/creativity/aut-norms.js`, `problem-norms.js` |
| Creativity originality: minimum valid ideas | 3 (PROVISIONAL) | `MIN_FLUENCY_FOR_ORIGINALITY`, `src/skills/creativity/ideas-score.js` |
| Creativity unscorable rules | at least 2 meaningful words; non-words if under half the content words are known; duplicate if core-word overlap at least 0.6 or a subset; typing errors accepted from 5 letters (PROVISIONAL) | same file and `text.js` |
| Creativity form matching (familiarity) | author's judgement | `content/creativity/cr-t1.js`, `cr-t2.js` |
| Communication task time estimates (untimed tasks) | CM-T1 8, CM-T2 7, CM-T3 4 minutes (PROVISIONAL; modelled in S14, D-58) | `src/skills/communication/index.js` |
| Communication CM-T1 and CM-T2 scoring | two independent all-or-nothing parts per item, facet score = proportion of points (D-26) | `src/skills/communication/score.js` |
| Communication form matching (difficulty) | author's judgement: same dimension, facet and genre in the same position | `content/communication/cm-t1.js`, `cm-t2.js` |
| Communication rewrite draft save | 1.5 s after the last change | `DRAFT_DELAY_MS`, `src/skills/communication/rewrite.js` |
| Curiosity task time estimates | CU-T1 6 minutes (untimed), CU-T2 6 minutes (PROVISIONAL; modelled in S14, D-58; since S20 two situations of 2 minutes each, modelled 5.5) | `src/skills/curiosity/index.js` |
| CU-T1 knowledge gap | knowledge 1 to 3 and curiosity 4 or 5 (PROVISIONAL, D-32) | `GAP_MAX_KNOWLEDGE`, `GAP_MIN_CURIOSITY`, `src/skills/curiosity/seek-score.js` |
| CU-T1 budget and length | 6 tokens for 16 questions; 2 for 6 in practice; four questions per rating screen (three in practice) | `BUDGET`, same file; `PER_SCREEN`, `src/skills/curiosity/seek.js` |
| CU-T1 headline score | not set: `gapTargeting` and `gapAdvantage` both stored (D-31) | `src/skills/curiosity/seek-score.js` |
| CU-T1 reading time | recorded (visible time only), not scored | `src/skills/curiosity/seek.js` |
| CU-T2 time limit | 2 minutes per situation x the accommodation multiplier, two situations per form (S20; D-89; 3 minutes for one situation before S20); "Add 1 minute" in the last 30 s (D-21) | `LIMIT_MS`, `src/skills/common/timed-list.js` |
| CU-T2 rule set | explanatory proportion null below 3 questions; duplicate overlap 0.8; non-words if under half the content words are known; repetitive if a word appears three times in a row or at most 40% of at least four words are different; a question word among the first four words (PROVISIONAL; D-34) | `src/skills/curiosity/questions-score.js` |
| Collaboration task time estimates | CO-T1 10 minutes, CO-T2 12 minutes (two cases since S20; turn limit since S21, modelled 10.9), both untimed (PROVISIONAL; modelled in S14, D-58) | `src/skills/collaboration/index.js` |
| Active time on a step (`activeMs`, S14) | Time with the step on screen and the page visible, idle time included; the pilot should set real time estimates from its medians and treat long gaps between responses as idle (D-59) | `src/skills/runner.js`; `docs/DATA-SCHEMA.md` Active time |
| CO-T1 scoring | four-point scale; standardised agreement within each situation the headline since S21 (D-38, decided by the owner 2026-12-21; details D-91), with the distance agreement (1 minus mean absolute distance over 3) beside it; a form scored only when every key is a number; keys not supplied (D-4) | `src/skills/collaboration/sjt-score.js` |
| CO-T2 rules | equal fact weights; the team accepts only the single best option on the facts discussed (D-39); finishing without a decision allowed (D-40); since S21 a turn limit of 8 per case, 5 in practice (D-92), and a repeat rate of 0.5 with steering (D-93), `PLACEHOLDER:` values stored with each case; headline score not set (D-36) | `src/skills/collaboration/team-model.js`, `team.js` |
| Collaboration form matching | author's judgement: CO-T1 situations paired by facet, setting and kind; CO-T2 cases (two per form since S20) of identical structure (R-15, R-17, R-35) | `content/collaboration/co-t1.js`, `co-t2.js` |
| Results: facet confidence flag | every facet "Provisional" until reliability estimates exist | `CONFIDENCE_FLAG`, `src/report/model.js` |
| Results: profile summary indicators | chosen by the author per task (D-41) | `summary`, `src/skills/<skill>/report.js` |
| Curiosity form matching | author's judgement: same domains and contested questions in CU-T1; similar situations in CU-T2 (R-13) | `content/curiosity/cu-t1.js`, `cu-t2.js` |
| Cohort view: minimum n for item statistics | not set: every item analysis is marked "Descriptive, requires n >= PLACEHOLDER" (D-51) | `ANALYSIS_CONFIG.itemAnalysisMinN`, `src/cohort/analysis.js` |
| Cohort view: language-background screen | at least 10 students in each group (PROVISIONAL, D-52); unmatched difficulty differences | `ANALYSIS_CONFIG.difMinGroupN`, same file |
| Pilot analysis: settings (S15) | every minimum n and every rule cut-off `PLACEHOLDER` (D-51, D-62); windows 1, 2, 3; retest 14 to 28 days; 95% intervals; bootstrap 1,000 resamples, seed 1; RCI criterion 1.96 | `PILOT_CONFIG`, `analysis/config.js` |
| Pilot analysis: person-by-stimulus settings (S20) | `minN.gstudy` is `PLACEHOLDER`; complete cases only; random-effects estimates with negative values set to 0; decision study for 1 to 4 stimuli | `PILOT_CONFIG.minN`, `analysis/config.js`; `analysis/lib/gstudy.js` |
| Pilot analysis: validity settings (S17) | `minN.validity` and the cut-offs `validity.convergentMin`, `validity.discriminantMax` and `validity.covariateMax` are `PLACEHOLDER`; covariates `english-reading` and `berlin-numeracy`; scores standardised within form; Fisher z intervals; partial r by regression residuals (D-70, D-75) | `PILOT_CONFIG.validity`, `analysis/config.js`; `analysis/lib/validity.js` |
| Pilot analysis: methods (S15) | omega from a one-factor principal-axis model; DIF matched on the scale total including the studied item; equal weight to the two form orders; SEM from the first-sitting SD (D-67, D-44) | `analysis/lib/` |
| Cohort view: analysis rules | one row per student per form, listwise deletion, CT-T3 initial answers, window 1 against window 2, 95% t interval, percentile bootstrap of 1,000 resamples with seed 1 (D-55) | `src/cohort/analysis.js`; `docs/COHORT.md` |

Since S13 the coach and programme view (`cohort.html`, `docs/COHORT.md`) computes cohort-level item statistics, Cronbach's alpha with a bootstrap interval, start-to-end paired change by form order, response-quality counts and an exploratory language-background screen. These are the tools for the analyses below; none of their output is a validation result until the pilot sample and analysis plan are fixed here.

The response-quality flags are for the coach view only. Before any flag is used to exclude data from a cohort analysis, the pilot should check how flagged response patterns affect the scale's reliability estimates.

## Change thresholds

None set. To be derived from pilot data.

When they are set, record one row per measure here: the measure ID (`<skillId>.<stepId>.<scoreKey>`), the reliability and its source (retest r, ICC or alpha, with n), the reference SD and its sample, the SEM, the score change at the criterion, the forms the threshold applies to, the date and who approved it. Only then copy the values into `RCI_CONFIG.parameters` and set the two flags. The pilot scripts write candidate values to `rci-candidates.json` (analysis 8); a candidate is not a recorded threshold.

The Reliable Change Index is implemented behind a flag (`RCI_CONFIG` in `src/report/rci.js`): `enabled: false`, `thresholdsRecorded: false`, and every reliability and reference SD is a `PLACEHOLDER:` value (D-44, R-19). When thresholds are recorded here, set the per-measure parameters, then the two flags. `tests/report.test.mjs` fails if either flag is on while this section still says "None set".

## Programme evaluation design

The programme evaluation asks whether students' skills change over the programme, and whether the programme contributes to the change. It needs measures that have passed the pilot, frozen at `scoringVersion` 1.0.0 before the first start-of-programme sitting (release checklist in `docs/CHANGELOG.md`; D-65 on the version number). The coach view and the analysis scripts give cohort-level descriptions only. No design below supports a claim about an individual student.

**What a start-to-end comparison alone can show.** A cohort's mean change between window 1 and window 2, with its interval, by form order, with the form difference removed (`docs/COHORT.md`, Start and end). Since S16 the tool withholds rule-disclosing explanations between the start and end sittings and records practice before each programme sitting, so the analysis can report practice by task and adjust the change for it (analysis 9, run with `windows.second` set to the end window; D-69). Tasks whose scoring rule could still be learned (indicator labels, borderline suggestions: D-76, D-77) should be reported separately from tasks whose rule cannot (P-1). It cannot show that the programme caused the change: maturation, practice with the tasks, the season, who took part both times (attrition), and for self-reports a change in how students judge themselves (response shift; Howard, 1980) all produce change without the programme (audit D-4).

**Comparison options**, for the owner and Hult to choose (D-68):

| Option | Design | What it adds | Main weaknesses |
|---|---|---|---|
| 1. Single group, start and end | The programme cohort at window 1 and window 2, forms counterbalanced | Describes change; the counterbalancing separates form from time at cohort level | No counterfactual: change cannot be attributed to the programme |
| 2. Comparison group | Students not taking the programme (`PLACEHOLDER: which group, if any is available`) sit the same two windows over the same period | Change in the comparison group estimates change without the programme; the difference between the groups' changes is the estimate of interest | Groups differ in who chose the programme; needs baseline comparison and, ideally, adjustment for baseline differences; recruiting a group with no stake in the tool |
| 3. Cross-sectional comparison | At one time point, students at the start and students at the end of the programme (different cohorts) | Quick; no attrition between sittings | Cohort differences are confounded with the programme; selection by who stays to the end |
| 4. Staggered start | Where the programme starts at different times for different groups, compare groups that have and have not yet started at the same date | Controls for season and maturation over the same period | Only possible if the timetable allows; groups may differ |
| 5. Retrospective self-report (supplement) | The retrospective items at the end-of-programme sitting (code ending in E; "At the start of the programme, I was good at ...") beside the window 1 self-report | Shows response shift in self-reports | Recall bias; self-report only; never a substitute for 2 to 4 |

Whatever the option, the analysis plan is written and dated before the end-of-programme data are seen (`PLACEHOLDER: where it is registered`); it names the primary measures (no more than `PLACEHOLDER: number`, to limit multiple comparisons), the minimum sample, how attrition is described (students with a start but no end sitting, compared on their start scores), and how the form difference and the equating constants from the pilot are applied. Effects are reported with intervals, per measure, with no composite across skills.

## Data protection and ethics

The tool collects no names or email addresses; students are identified by a random pseudonymous code (`docs/DATA-SCHEMA.md`, Identifiers). The code is pseudonymous, not anonymous: whoever receives a student's export file directly (for example by email) can link the code to the student. Consent (b) for programme evaluation and the optional language question are asked in the tool (`docs/CONSENT.md`).

Steps before any pilot data are collected, in the order Hult's process requires (`PLACEHOLDER: Hult process`, D-6):

1. `PLACEHOLDER: Hult process` Data protection assessment of the pilot and of programme-evaluation use (what is collected, the lawful basis, who receives the files, where they are stored, for how long, who can see them, how they are deleted).
2. `PLACEHOLDER: Hult process` Ethics review of the pilot protocol (this document), the cognitive interviews and the participant information.
3. Participant information sheet and invitation for the pilot and for the cognitive interviews (`PLACEHOLDER: to be written under Hult's process`), consistent with the consent wording in `docs/CONSENT.md`. A change to the wording in the tool is a new consent version (`CONSENT_VERSION`).
4. Collection channel for export files, storage location, access list and retention period (`PLACEHOLDER` each).
5. Withdrawal: a student withdraws consent (b) in Settings and exports again, or asks the pilot team; the team removes the student's records in the coach view ("Remove this student's records") and deletes their files (`docs/CONSENT.md`, commitments 3 and 4). Data already analysed in aggregate: `PLACEHOLDER: Hult's rule`.
6. Reporting: only cohort-level results, with a minimum cell size for any table (`PLACEHOLDER`), never a result that could identify a student, and never the language group of an individual.
7. Synthetic data only in the repository: no real student file, CSV or analysis output is committed (`analysis/output/` is git-ignored).

The outcome of each step is recorded here and in `docs/CONSENT.md`, with the date and who approved it.

## References

- Brennan, R. L. (2001). *Generalizability theory*. Springer.
- Campbell, D. T., & Fiske, D. W. (1959). Convergent and discriminant validation by the multitrait-multimethod matrix. *Psychological Bulletin, 56*(2), 81–105.
- Cronbach, L. J., Gleser, G. C., Nanda, H., & Rajaratnam, N. (1972). *The dependability of behavioral measurements: Theory of generalizability for scores and profiles*. Wiley.
- Dorans, N. J., & Kulick, E. (1986). Demonstrating the utility of the standardization approach to assessing unexpected differential item performance on the Scholastic Aptitude Test. *Journal of Educational Measurement, 23*(4), 355–368.
- Evans, J. St. B. T., & Lynch, J. S. (1973). Matching bias in the selection task. *British Journal of Psychology, 64*(3), 391–397.
- Holland, P. W., & Thayer, D. T. (1988). Differential item performance and the Mantel-Haenszel procedure. In H. Wainer & H. I. Braun (Eds.), *Test validity* (pp. 129–145). Erlbaum.
- Howard, G. S. (1980). Response-shift bias: A problem in evaluating interventions with pre/post self-reports. *Evaluation Review, 4*(1), 93–106.
- Jacobson, N. S., & Truax, P. (1991). Clinical significance: A statistical approach to defining meaningful change. *Journal of Consulting and Clinical Psychology, 59*(1), 12–19.
- Kolen, M. J., & Brennan, R. L. (2014). *Test equating, scaling, and linking* (3rd ed.). Springer.
- Mantel, N., & Haenszel, W. (1959). Statistical aspects of the analysis of data from retrospective studies of disease. *Journal of the National Cancer Institute, 22*, 719–748.
- McDonald, R. P. (1999). *Test theory: A unified treatment*. Erlbaum.
- McGraw, K. O., & Wong, S. P. (1996). Forming inferences about some intraclass correlation coefficients. *Psychological Methods, 1*(1), 30–46.
- Murphy, A. H. (1973). A new vector partition of the probability score. *Journal of Applied Meteorology, 12*(4), 595–600.
- Press, W. H., Teukolsky, S. A., Vetterling, W. T., & Flannery, B. P. (2007). *Numerical Recipes* (3rd ed.). Cambridge University Press.
- Shrout, P. E., & Fleiss, J. L. (1979). Intraclass correlations: Uses in assessing rater reliability. *Psychological Bulletin, 86*(2), 420–428.
- Tourangeau, R., Rips, L. J., & Rasinski, K. (2000). *The psychology of survey response*. Cambridge University Press.
- Willis, G. B. (2005). *Cognitive interviewing: A tool for improving questionnaire design*. Sage.
- Zwick, R., Donoghue, J. R., & Grima, A. (1993). Assessment of differential item functioning for performance tasks. *Journal of Educational Measurement, 30*(3), 233–251.

Bibliographic details were written from memory and are to be checked with the others under R-4.
