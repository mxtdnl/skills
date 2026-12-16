# Validation plan

**Purpose.** Sets out how the reliability and validity of the rebuilt measures will be established before any score is used for programme evaluation or any individual change claim is shown. Code alone cannot establish these (audit section 3, point 1, and section 6).

Until this document records pilot-based thresholds, the tool must not tell any student that they have improved or declined (global rule in `CLAUDE.md`).

**Status.** Written in Session 15 as a draft for Hult and the owner. Nothing in it has been approved by Hult. It contains no statistic and no threshold: every number the pilot must decide is a `PLACEHOLDER:` for Hult to set, listed in `docs/OPEN-DECISIONS.md` (D-9 and the rows named below). The numbers that do appear come from the audit or the build plan (the 5 to 10 cognitive interviews and the 2 to 4 week retest interval) or describe the tool as built. The analysis scripts are in `analysis/` and have been run only on synthetic data.

**Order of work.** (1) Hult review of the constructs and every item (R-1 to R-3 and the item reviews); (2) ethics and data protection approval (below); (3) cognitive interviews and the revisions they lead to; (4) the pilot with its retest subsample; (5) item decisions, form equating, thresholds; (6) the release checklist and the freeze of the scoring version (`docs/CHANGELOG.md`); (7) the first programme sitting. Audit section 6 sets out the same sequence.

## Pilot aims

The pilot is a trial of the measures, not of the programme. Its aims, each tied to the analysis that answers it:

1. **Interpretation.** Students, including students whose first language is not English, understand each item, instruction and feedback screen as intended (cognitive interviews).
2. **Internal consistency.** Estimate alpha and omega for every scale on each form, and the item statistics needed to revise or drop items (Analyses 1 and 2).
3. **Fairness by language background.** Find items that are harder for students whose first language is not English than their overall score predicts (Analysis 3).
4. **Form equivalence.** Estimate how far forms A and B differ, and the equating needed if they do (Analysis 4).
5. **Stability.** Estimate retest reliability over 2 to 4 weeks, when no real change is expected (Analysis 5).
6. **Measurement error.** Estimate each measure's standard error of measurement and the candidate Reliable Change Index parameters (Analysis 6), from which change thresholds are set.
7. **Time.** Replace the modelled time estimates (`docs/TIMING.md`, D-58) with active time measured in the pilot (Analysis 7, D-59).
8. **Provisional rules.** Check each provisional rule below against real responses (D-10).
9. **Procedures.** Try the whole chain: sitting codes, consent, export, coach import, cohort files and analysis.

What the pilot cannot show: that the measures capture the 5Cs as Hult teaches them (that needs the expert review and, ideally, other evidence such as coach ratings; see Analysis 8), or that the programme changes anything (Programme evaluation design).

## Sample and recruitment

| Question | Value | Who decides |
|---|---|---|
| Number of students in the pilot | PLACEHOLDER: pilot sample size | Hult, with the pilot analyst (D-9) |
| Number in the retest subsample | PLACEHOLDER: retest subsample size | Hult, with the pilot analyst (D-9) |
| Smallest number per language group for the DIF analysis | PLACEHOLDER: minimum per language group (`difMinGroupN`) | Pilot analyst (D-52) |
| Smallest number of complete cases per scale and form before item rules are applied | PLACEHOLDER: minimum n (`itemAnalysisMinN`) | Pilot analyst (D-51) |
| Who is invited, and from which programmes and years | PLACEHOLDER: pilot population | Hult |
| Whether pilot students may later be in an evaluated cohort | PLACEHOLDER: overlap rule | Hult (D-9) |
| Incentive, if any | PLACEHOLDER: incentive | Hult (ethics) |
| Supervised sittings or students' own time | PLACEHOLDER: sitting conditions | Hult (D-9) |

No sample size is proposed here. The audit notes that "several hundred students is a common rule of thumb for factor-analytic work; this is a heuristic, not a requirement derived for this tool" (audit section 6, item 4). The numbers above should be set from the precision Hult needs for the estimates that matter most (the reliabilities that feed the change thresholds, and the DIF screen), and from the number of students who can realistically take part.

Recruitment principles, to be confirmed with the ethics process:

- **Voluntary.** Students are invited by their coach or programme team. Taking part or not has no effect on their studies.
- **Like the programme population.** The pilot should include students like those who will be assessed in the programme, and enough students whose first language is not English for the language-background analysis.
- **Consent through the tool.** Pilot students set up the tool as any student does (consent (a), the optional consent (b) and the optional language question; `docs/CONSENT.md`). Whether the existing wording covers pilot analysis is an open question under Data protection and ethics.
- **Pilot codes.** The coach gives pilot students a programme sitting code used for nothing else (for example `PILOT27-1` for the main sitting and `PILOT27-2` for the retest; the code itself is for Hult to choose). The analysis scripts select sittings by code (`codes` in `analysis/config.mjs`).
- **The full battery.** Each pilot student takes the programme battery: all five skills, self-report and tasks, in the tool's fixed order. The battery is long: the `estMinutes` of its steps add up to 82 minutes, a figure modelled from assumed pace values, not measured (`docs/TIMING.md`, D-58). Whether to split it over more than one session is D-70.

## Cognitive interviews

Before the pilot, on the items as revised after Hult's expert review. Purpose: to find items, instructions and feedback that students read differently from what was intended, before any statistics are collected.

**Participants.** 5 to 10 students (audit section 6, item 3), including students whose first language is not English (PLACEHOLDER: how many of each, set by Hult). Not students who will take part in the pilot itself, so that the pilot sees the items fresh.

**Coverage.** No student can be interviewed on every item. Items are shared out so that every item is seen by at least PLACEHOLDER: number of interviews per item, and every task's instructions, practice feedback and results page by at least one student. Priority for:

- every sentence flagged in `docs/FAIRNESS-REVIEW.md`, tried in its current wording and, where one is suggested, in the suggested rewrite (R-21);
- the retrospective self-report items, in both wordings of D-57;
- the general-knowledge content of CT-T3 (D-17) and the situations of CO-T1 and CR-T2, which assume experiences some students may not share (`docs/FAIRNESS-REVIEW.md`, What was scanned);
- the consent and language screens.

**Procedure.** One student and one interviewer, using the tool served locally (`README.md`) in a browser profile kept for interviews and cleared after each one, so that no interview data are kept in the tool.

1. Explain that the interview tests the questions, not the student, and that there are no right answers about the questions.
2. **Think-aloud** on the first block: the student says what they are thinking while they read and answer. The interviewer only prompts "Please keep talking".
3. **Probing** after each block, with standard probes (adapted from Willis, 2005):
   - Comprehension: "What is this question asking you, in your own words?" "What does [word or phrase] mean here?"
   - Retrieval: "What were you thinking about when you answered?"
   - Judgement: "How sure are you of your answer?" (tasks) "Would most students answer this honestly?" (self-report)
   - Response: "Why did you choose [this point] and not the one next to it?" "Was the answer you wanted there?"
   - Familiarity: "Is this situation like anything you have experienced?" "Would it be familiar to students from your country?"
   - Instructions and feedback: "What did this screen tell you to do?" "What did you learn from this feedback?"
   - Timed tasks: "Did the time limit change how you answered?"
4. Note, for each problem: the item ID, the kind of problem (comprehension, vocabulary, cultural familiarity, response options, instructions, feedback, technical), what the student said (paraphrased, no names), whether it changed their answer, and a suggested fix.

Session length, audio recording and any thanks payment are for Hult's ethics process (PLACEHOLDER: interview arrangements). Notes are kept by item ID with no names.

**Decision rule CI-1.** An item goes to revision if, for at least one student, the interpretation differed from the intended one in a way that changed the answer; a problem raised by more than one student and judged minor goes to the review panel. A revised item gets a new ID and `status: "draft"` (`docs/ITEM-BANK.md`) and, where the change is material, is tried again with at least one further student before the pilot. The outcome for every interviewed item is recorded with the item review (R-6).

## Design

### Forms A and B, counterbalanced

Each skill has two forms with different items (audit D-2). The tool assigns the form by the participant code (`firstForm()` in `src/skills/runner.js`): a hash of the code decides whether a student takes form A or form B first, so about half the students take each, and because codes are random the two groups differ only by chance. At programme window 1 a student takes their first form; at window 2, the other.

This gives two designs at once:

- **At the main sitting (window 1), randomly equivalent groups.** Half the students take A and half B, at the same time and under the same conditions. A difference between the forms' means is a difference between the forms (plus chance), which is what form equating needs (Analysis 4).
- **At the retest (window 2), a counterbalanced single group.** Retest students take the other form: some A then B, some B then A. The difference between the two orders separates the form difference from the effect of taking the tasks a second time (`docs/COHORT.md`, Start and end), as the programme's start-to-end comparison will need.

The report checks the balance of the two form groups by language answer (`report.md`, Form groups). The order of the skills is fixed (collaboration, curiosity, critical thinking, creativity, communication), so fatigue falls on the later skills for every student; this is not counterbalanced (D-70).

### Retest subsample

- **Who.** A subsample of pilot students (size: PLACEHOLDER, above), chosen before anyone's first scores are seen, so that selection cannot depend on them. How students are chosen (for example by a random draw among volunteers) is for Hult (D-9).
- **When.** 2 to 4 weeks after the main sitting (audit section 6). The analysis keeps pairs whose sitting start times are 14 to 28 days apart, inclusive (`retestDays` in `analysis/config.mjs`) and reports how many were left out.
- **Which form.** A retest at window 2 gives the other form: an **alternate-form retest**, which matches the programme's comparison of form A at the start with form B at the end (or the reverse). A retest at window 3 would give the same form as window 1, a same-form retest. The tool needs no change for either; the choice is D-62 (current default: window 2, alternate form).
- **What window 2 also does.** The tool treats window 2 as the end of a programme: the self-report adds its retrospective items (D-2), and the student's Progress page shows the two sittings side by side (with no change claims). Pilot students should be told this in their instructions, and the retrospective answers from the pilot are not used.
- **Nothing between.** No teaching of the 5Cs should be planned for the retest group between the two sittings, so that differences reflect measurement error, the form and taking the tasks again, not development.

### Time

Every step records its active time (`activeMs`, schemaVersion 5). The pilot's medians replace the modelled `estMinutes` (D-58), and the way idle time is treated is decided from the pilot's response timings (D-59).

## Analyses

The scripts in `analysis/` run every analysis below on the cohort CSV files downloaded from `cohort.html` (`analysis/README.md`). The coach view first keeps only students who agreed to programme evaluation, removes duplicates and rescores every record to the current scoringVersion. The scripts then keep only programme assessment sittings with the pilot codes, and the earliest sitting per participant, skill and window (the cohort view's rules, D-55). Every analysis is per skill and per form, because the forms have different items.

The scripts are checked against hand-worked values (`tests/analysis.test.mjs`) and on a synthetic data set with planted properties (`analysis/synthetic/`). Before the pilot results are used, a person should reproduce the main results in a statistics package (R-20).

**1. Internal consistency** (`reliability.csv`). For each scale (each self-report facet, the whole self-report, and each task with an item-level key) on each form, from complete cases:

- **Cronbach's alpha** with a 95% percentile bootstrap interval (1,000 resamples, seed 1), as in the cohort view (`docs/COHORT.md`, Item analysis).
- **McDonald's omega total** from a one-factor model fitted by iterated principal axis factoring to the Pearson correlations of the items (omega for the sum of standardised items; not computed for fewer than three items, and reported as a Heywood case if a communality exceeds 1). For items scored 0 or 1 and for five-point items, a model on tetrachoric or polychoric correlations, and a check that one factor is adequate (a confirmatory factor analysis), are better and need a statistics package; they belong to the analyst's check (R-20).
- Self-report facets have two or three items per form. Alpha for two or three items is imprecise, and omega cannot be computed for two; the whole-skill scale is reported beside them.

**2. Item analysis** (`items.csv`). Per item: number answered and share missing; mean; difficulty (proportion correct, or the mean as a proportion of the 1 to 5 range); the item-rest correlation; alpha if the item is deleted; for self-report items, the share of answers in the more frequent end category (1 or 5, after reverse keying); the item's loading in the one-factor model. Tasks with no item-level key (the idea and question lists, CU-T1, CO-T1 until its keys exist, CO-T2, CM-T3) have no item analysis; their stored scores are covered by Analyses 4 to 6.

**3. Differential item functioning by language background** (`items.csv`, `report.md`). Groups from the optional question "Is English your first language?": "No" is the focal group, "Yes" the reference group; "I prefer not to say" and unanswered are left out (D-52; categories D-7). Students are matched on the scale's total score, the studied item included (Holland & Thayer, 1988).

- Items scored 0 or 1: the **Mantel-Haenszel** common odds ratio, its delta-scale value MH D-DIF = -2.35 ln(alpha_MH) (negative: harder for the focal group) and the MH chi-square test with continuity correction.
- Every item, including self-report items: the **standardised difference** (Dorans & Kulick, 1986), the focal-weighted mean difference between the groups at the same total score, in the item's own units (for items scored 0 or 1, the proportion correct).
- Shown only when both groups reach `difMinGroupN` (PLACEHOLDER).
- A flagged item is evidence for the review panel, not proof of bias: the matching score contains the other items, which may share the problem. Ordinal methods for five-point items (for example the Mantel test or Liu-Agresti statistics) are stronger and belong to the analyst's check. No other group comparison is possible, because the tool collects no other background data (`docs/CONSENT.md`).

**4. Form comparison and equating** (`forms.csv`, `forms-retest.csv`). For every stored skill measure in `scores.csv`:

- At the main sitting (randomly equivalent groups): mean and SD of each form, the difference B minus A with Welch's 95% interval, Cohen's d on the pooled SD, **mean equating** (the difference of means) and **linear equating** of A onto B's scale (slope SD_B / SD_A and intercept; Kolen & Brennan, 2014).
- From the alternate-form retest pairs (counterbalanced): the form difference (change A then B minus change B then A) / 2, with Welch's interval halved, and the occasion effect (the average of the two changes).
- Equipercentile equating needs larger samples than a pilot is likely to have and is not implemented. Whether non-equivalent forms are handled by equating the scores, by revising the items or both is D-68.

**5. Retest reliability** (`retest.csv`). Per measure and pair design (same form; A then B; B then A, kept apart because pooling the orders would mix the form difference into the correlation): Pearson r with a Fisher z interval, the **intraclass correlation for absolute agreement** ICC(A,1) (McGraw & Wong, 1996), and the mean change with a t interval. The report gives the interval in days of the pairs kept and how many were left out.

**6. SEM and the Reliable Change Index** (`sem.csv`). For each measure, the SD at the main sitting (both forms together and each form) and every available reliability (retest r and ICC by design; alpha and omega of each form where the score is a sum of item-level keys): the standard error of measurement SEM = SD x sqrt(1 - reliability), the standard error of a difference sqrt(2) x SEM, and the smallest change with |RCI| above 1.96 (Jacobson & Truax, 1991; the formula in `src/report/rci.js`). These are candidates. Which reliability and which SD apply, whether the RCI can be used between forms before they are equated, and which measures get one at all are D-44. An alternate-form retest correlation is the reliability that matches a comparison of form A with form B.

**7. Active time and response quality** (`durations.csv`, `quality.csv`). Median and quartiles of active time per step and form, beside `estMinutes`; the self-report quality indicators (share flagged, or mean). Before any quality flag is used to exclude data, the analyst should compare the reliability estimates with and without the flagged response patterns; this comparison is not automated.

**8. Other validity evidence (not automated).** Where the pilot allows: correlations between the self-report and the task scores of the same facet and of different skills, read as a multitrait-multimethod matrix (Campbell & Fiske, 1959); comparison with coach ratings, if Hult collects them under the same ethics approval. These need the analyst's own scripts on `scores.csv` and are optional for the freeze.

**Records.** Each analysis run is kept with the git commit of the scripts, the configuration file, the scoringVersion of the data and the date. The outputs contain no names; they contain participant codes in no file except the inputs.

## Item decision rules

Rules applied after the pilot, in this order, to every item. A rule only flags. The review panel (a Hult subject expert for the skill and the pilot analyst; PLACEHOLDER: panel membership) decides for each flagged item: keep, revise or drop, with the reason recorded in `docs/ITEM-BANK.md`. The scripts never change an item.

| Rule | Applies to | Statistic | Flags when | Cut-off | Action on a flag |
|---|---|---|---|---|---|
| CI-1 | Every interviewed item | Cognitive interview notes | An interpretation differs from the intended one and changes the answer | Qualitative (above) | Revise before the pilot |
| IR-1 | Every item with item statistics | Item-rest correlation | below the cut-off | PLACEHOLDER: `minItemRest` | Drop or revise |
| IR-2 | Items scored 0 or 1 | Proportion correct | below the lower or above the upper cut-off | PLACEHOLDER: `minDifficulty`, `maxDifficulty` | Revise |
| IR-3 | Self-report items | Share of answers in one end category | above the cut-off | PLACEHOLDER: `maxEndCategoryShare` | Revise |
| IR-4 | Every item with item statistics | Alpha if deleted minus scale alpha | above the cut-off | PLACEHOLDER: `maxAlphaGainIfDeleted` | Drop |
| IR-5 | Every item with item statistics | Share of respondents with no answer | above the cut-off | PLACEHOLDER: `maxMissingShare` | Revise |
| IR-6 | Every item, both groups at least `difMinGroupN` | MH D-DIF and its p value (items scored 0 or 1); standardised difference (self-report) | at or above the size cut-off (and, for MH, p below `difAlpha`) | PLACEHOLDER: `difDeltaFlag`, `difAlpha`, `difSmdFlag`, `difMinGroupN` | Panel review for bias; revise or drop |
| IR-7 | Every scale, per form | Lower of alpha and omega | below the cut-off | PLACEHOLDER: `minReliability` | Revise the scale; no RCI for its measures |
| FR-1 | Every measure | Cohen's d, form B minus form A, at the main sitting | at or above the cut-off in absolute value | PLACEHOLDER: `maxFormD` | Equate, or rebalance the forms (D-68) |
| RR-1 | Every measure | Retest correlation | below the cut-off | PLACEHOLDER: `minRetest` | No RCI for this measure; review the measure |

Rules IR-1 to IR-7 are applied only to scales with at least `itemAnalysisMinN` complete cases (PLACEHOLDER); below it, or while a cut-off is a placeholder, the scripts report "n too small" or "not set" and still give the statistic.

For setting the DIF cut-offs, the Educational Testing Service classification is one established option (negligible, moderate and large DIF by the size and significance of MH D-DIF; summarised in Zwick, 2012). The scripts test whether MH D-DIF differs from zero, not from 1, so adopting that classification would need the test changed; this is for the analyst (D-9).

Further rules for the panel:

- **Keep the forms parallel.** Forms A and B have the same facets and the same number of items per facet, written in parallel (`docs/ITEM-BANK.md`, Pools and forms, and each task's writing rules). Dropping an item from one form is matched by dropping or replacing its parallel item on the other form, unless equating is chosen instead (D-68).
- **Minimum items.** No facet may be left with fewer than PLACEHOLDER: minimum items per facet and form after dropping.
- **Revised items are new items.** A materially revised item gets a new ID, starts as `status: "draft"`, and has no pilot data: it needs new data before its scale is used for evaluation.
- **Every change to the forms is a scoring change**: it bumps `scoringVersion` and updates `docs/SCORING.md`, `docs/ITEM-BANK.md` and `docs/CHANGELOG.md` (global rule).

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
| Pilot analysis: windows and retest interval | main sitting window 1, retest window 2 (alternate form, D-62), pairs 14 to 28 days apart inclusive | `PILOT_CONFIG`, `analysis/config.mjs` |
| Pilot analysis: consent | a participant is left out if any of their rows says `evaluationConsent` false (D-64) | `mergeFiles`, `analysis/lib/load.mjs` |
| Pilot analysis: cut-offs of the item decision rules | every one `PLACEHOLDER:` (D-9) | `PILOT_CONFIG.cutoffs`, `analysis/config.mjs` |

Since S13 the coach and programme view (`cohort.html`, `docs/COHORT.md`) computes cohort-level item statistics, Cronbach's alpha with a bootstrap interval, start-to-end paired change by form order, response-quality counts and an exploratory language-background screen. These, and the pilot scripts in `analysis/` (S15), are the tools for the analyses above; none of their output is a validation result until the pilot sample and analysis plan are fixed here.

The response-quality flags are for the coach view only. Before any flag is used to exclude data from a cohort analysis, the pilot should check how flagged response patterns affect the scale's reliability estimates.

## Change thresholds

None set. To be derived from pilot data.

The Reliable Change Index is implemented behind a flag (`RCI_CONFIG` in `src/report/rci.js`): `enabled: false`, `thresholdsRecorded: false`, and every reliability and reference SD is a `PLACEHOLDER:` value (D-44, R-19). When thresholds are recorded here, set the per-measure parameters, then the two flags. `tests/report.test.mjs` fails if either flag is on while this section still says "None set".

How they will be recorded, once D-44 is decided: a table here with, for each measure that gets an RCI, the measure ID (`<skill>.<step>.<score>`), the reliability source and value, the SD and its sample, the smallest reliable change, and the pilot report it comes from (`sem.csv` of a recorded analysis run). Measures that fail IR-7 or RR-1 get none.

## What the tool displays

| Element | Now and during the pilot | After the pilot, and only if the condition is met |
|---|---|---|
| Facet and task results | Shown, each facet marked "Provisional" (`CONFIDENCE_FLAG`, `src/report/model.js`) | The flag is removed for a facet only when its scales pass IR-7 on both forms and the item decisions are made (D-69) |
| Two sittings of one student | Side by side only, under "Change cannot yet be interpreted for individuals" (`CHANGE_BANNER`); no arrows, no change words (`tests/report.test.mjs`) | Unchanged unless thresholds are recorded in Change thresholds |
| Reliable change for a student | Not computed (`RCI_CONFIG.enabled` and `thresholdsRecorded` false) | Only for measures with a recorded threshold, and only "a difference larger than measurement error would usually produce" or "within measurement error", never a claim that the programme caused it. Wording to be agreed (D-69) |
| Comparison with other students (norms, bands) | None | None unless Hult decides to add them and the pilot sample supports them (D-69) |
| Item content and results texts | Draft, unreviewed | Reviewed items only; the freeze requires it (`docs/CHANGELOG.md`, Release checklist) |
| CO-T1 (situational judgement) | "Not scored yet" | Scored once the expert keys exist (D-4, R-16) |
| Coach view (`cohort.html`) | Every statistic "Descriptive, requires n >= PLACEHOLDER" | The minimum n from D-51; statistics below it stay marked descriptive |
| Time estimates | Modelled (`docs/TIMING.md`) | From the pilot medians (D-58) |

Programme-level claims are never made by the tool's student views. They come only from the evaluation below.

## Programme evaluation design

**What the data can show by themselves.** The programme sittings give, for students who consent, a score at the start and at the end of the programme on counterbalanced forms. The cohort view already reports the mean change with its interval, by form order (`docs/COHORT.md`). That describes change in the cohort. It does not show that the programme caused it (audit D-4): students mature over a year; they have taken the tasks before; the forms may differ; the students who sit both times may differ from those who do not; self-report answers can shift because students understand the skill differently after the programme (response shift; Howard, 1980); and everything else that happens in a year happens too.

**Comparison options.** Hult chooses the design (D-67). They can be combined.

| Option | What it adds | What it needs | What it still cannot rule out |
|---|---|---|---|
| A. Start and end of one cohort, counterbalanced forms (built) | Cohort change with an interval; the form difference separated by order | Consent (b) from enough students at both sittings | Maturation, practice, selection by who takes part, response shift |
| B. Retrospective self-report at the end (built: retrospective items at even windows) | "Then" ratings made with the same understanding as "now" ratings, against response shift (Howard, 1980) | Nothing more | Recall bias and the wish to show progress; it is self-report only |
| C. Comparison group sitting at the same times | Change in students not taking the programme (or not yet), so that maturation and practice can be subtracted (a difference in differences) | A comparable group willing to sit twice, with its own consent; checks that the groups start alike | Differences between the groups other than the programme |
| D. Cross-sectional comparison (audit section 6, item 8) | Entering and finishing students measured in the same weeks, with no year's wait | Both groups sit in the same window | Cohort differences and drop-out: finishing students are those who stayed |
| E. Practice estimate from the pilot retest | The effect of taking the tasks a second time with no programme in between (over weeks, not a year) | The pilot retest (planned) | Practice effects over a year may differ |

A randomised design (for example a wait-list) is the strongest option but is usually not possible for a core programme; it is listed for completeness.

**Recommendation (for D-67).** At least A with B and E, reported with the attribution statement the cohort view already shows; and C or D where Hult can arrange a comparison group, because without one no change can be credited to the programme.

**Before the end-of-programme data are analysed**, the evaluation plan should be fixed in writing: the primary measures for each skill (which needs the open headline decisions D-12, D-31 and D-36), the comparison, how missing data and students who sit only once are handled (PLACEHOLDER: missing-data rule), how many tests are made and how the error rate is controlled across them (PLACEHOLDER: multiplicity rule), and the smallest change Hult would regard as meaningful, from which the sample size is worked out (PLACEHOLDER: smallest change of interest). Results are reported as group means with intervals; no report describes a student (`docs/CONSENT.md`, commitment 2), and no group smaller than PLACEHOLDER: minimum reported group size is shown.

## Data protection and ethics

The tool keeps data in the student's browser and sends nothing (`docs/CONSENT.md`). The pilot and the evaluation still handle personal data once students share export files: codes are pseudonymous, not anonymous, because a coach knows which student gave which file. Steps, each to be completed through Hult's own processes before the step it serves:

| Step | Before | Status |
|---|---|---|
| Ethics review of the pilot, the cognitive interviews and programme evaluation | Cognitive interviews | PLACEHOLDER: Hult process (ethics body, reference, date) |
| Data protection review: lawful basis, data protection impact assessment if required, who may hold the files and where, retention period, deletion | Pilot | PLACEHOLDER: Hult process (data protection officer, reference) |
| Whether the consent wording covers the pilot. Consent (b) covers "programme evaluation" and the language question "fairness checks"; analysing items in a pilot may need its own information sheet and consent, or a new consent version (`docs/CONSENT.md`) | Pilot | Open (D-6) |
| Participants under 18, if any | Pilot | PLACEHOLDER: Hult process |
| Cognitive interviews: information sheet, consent, recording and storage of notes | Cognitive interviews | PLACEHOLDER: Hult process |
| Withdrawal: a student's files are deleted on request and their records removed from the cohort view (consent commitment 3); the analysis scripts read only the files they are given | Pilot | Built (cohort view); the file handling is Hult's |
| Storage of analysis outputs: outside this repository; `analysis/out/` is git-ignored; real exports are never committed | Pilot | Built (`.gitignore`); policy for Hult |
| Reporting: group level only, with small groups suppressed | Evaluation | PLACEHOLDER: minimum reported group size |
| Language-model scoring stays disabled (D-8) | Always, unless approved | Built (disabled) |

When the processes are complete, record the outcome and references here and in `docs/CONSENT.md`, and move D-6 to Resolved.

## References

- Campbell, D. T., & Fiske, D. W. (1959). Convergent and discriminant validation by the multitrait-multimethod matrix. *Psychological Bulletin, 56*(2), 81–105.
- Dorans, N. J., & Kulick, E. (1986). Demonstrating the utility of the standardization approach to assessing unexpected differential item performance on the Scholastic Aptitude Test. *Journal of Educational Measurement, 23*(4), 355–368.
- Holland, P. W., & Thayer, D. T. (1988). Differential item performance and the Mantel-Haenszel procedure. In H. Wainer & H. I. Braun (Eds.), *Test validity* (pp. 129–145). Erlbaum.
- Howard, G. S. (1980). Response-shift bias: A problem in evaluating interventions with pre/post self-reports. *Evaluation Review, 4*(1), 93–106.
- Jacobson, N. S., & Truax, P. (1991). Clinical significance: A statistical approach to defining meaningful change. *Journal of Consulting and Clinical Psychology, 59*(1), 12–19.
- Kolen, M. J., & Brennan, R. L. (2014). *Test equating, scaling, and linking* (3rd ed.). Springer.
- McDonald, R. P. (1999). *Test theory: A unified treatment*. Erlbaum.
- McGraw, K. O., & Wong, S. P. (1996). Forming inferences about some intraclass correlation coefficients. *Psychological Methods, 1*(1), 30–46.
- Shrout, P. E., & Fleiss, J. L. (1979). Intraclass correlations: Uses in assessing rater reliability. *Psychological Bulletin, 86*(2), 420–428.
- Willis, G. B. (2005). *Cognitive interviewing: A tool for improving questionnaire design*. Sage.
- Zwick, R. (2012). *A review of ETS differential item functioning assessment procedures* (ETS Research Report RR-12-08). Educational Testing Service.

Bibliographic details were written from memory and are to be checked with the others under R-4.
