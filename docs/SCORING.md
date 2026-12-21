# Scoring specification

**Purpose.** Defines exactly how every score in the tool is computed, so that scores can be checked, reproduced and compared across versions. Every change to scoring bumps `scoringVersion` and updates this file in the same commit (global rule in `CLAUDE.md`).

## Versions

| scoringVersion | Section | Status |
|---|---|---|
| 0.1.0 | [Legacy prototype](#legacy-scoringversion-010-known-defects-see-audit) | Legacy, known defects |
| 0.2.0 | [Platform skeleton](#platform-skeleton-scoringversion-020) | Rebuilt platform; no skill measures yet |
| 0.3.0 | [Application shell](#application-shell-scoringversion-030) | Adds the developer stub's self-report score; no skill measures yet |
| 1.0.0-draft | [Self-report](#self-report-scoringversion-100-draft) | Self-reports of the five skills (S6). Draft: items not yet reviewed, no pilot data |
| 1.1.0-draft | [Critical thinking tasks](#critical-thinking-tasks-scoringversion-110-draft) | Adds the four critical thinking tasks (S7). Self-report scoring unchanged. Draft: items not yet reviewed, no pilot data |
| 1.2.0-draft | [Creativity tasks](#creativity-tasks-scoringversion-120-draft) | Adds the two creativity tasks (S8). Self-report and critical thinking scoring unchanged. Draft: items and frequency tables not yet reviewed, frequency bands author-estimated, no pilot data |
| 1.3.0-draft | [Communication tasks](#communication-tasks-scoringversion-130-draft) | Adds the three communication tasks (S9): two selection tasks scored by proportion of points per facet; the rewrite stored with no automated score and a coach-scorable flag. Earlier scoring unchanged. Draft: items not yet reviewed, no pilot data |
| 1.4.0-draft | [Curiosity tasks](#curiosity-tasks-scoringversion-140-draft) | Adds the two curiosity tasks (S10a): information seeking scored against the student's own ratings, and question generation classified by a rule set. Earlier scoring unchanged. Draft: items not yet reviewed, thresholds provisional, no pilot data |
| 1.5.0-draft | [Collaboration tasks](#collaboration-tasks-scoringversion-150-draft) | Adds the two collaboration tasks (S10b): the situational judgement test, whose scoring is disabled until expert keys exist, and the hidden-profile team task with disclosed scripted teammates. Earlier scoring unchanged. Draft: items not yet reviewed, SJT keys not supplied, no pilot data |
| 1.6.0-draft | [Item-level correctness and rescoring](#item-level-correctness-and-rescoring-scoringversion-160-draft) | Adds the item-level `correct` rule used in the responses export (S12) and the rescore utility. No stored score changes: every score computed under 1.5.0-draft is reproduced exactly. Draft, as before |
| 1.7.0-draft | [Owner decisions of 17 December 2026](#owner-decisions-of-17-december-2026-scoringversion-170-draft) | Self-report forms show every item of sets A and B (D-1) with reworded retrospective items (D-57); creativity accepts a single listed word (D-18); CM-T3 has two passages per form and counts unchanged rewrites (D-27, D-29); headline indicators chosen for CU-T1 and CO-T2 (D-31, D-36, D-41). Draft, as before |

| 1.8.0-draft | [Self-report revision](#self-report-revision-scoringversion-180-draft) | Revised self-report items with retired items kept for rescoring (R-24); a frequency scale for behaviour items on one arm of a piloted comparison (D-72). Formulas unchanged. Draft, as before |
| 1.9.0-draft | [Critical thinking task revision](#critical-thinking-task-revision-scoringversion-190-draft) | CT-T3 evidence of three kinds (D-73): `revisionGain` and `revisionAccuracy` on diagnostic evidence only, the change after non-diagnostic and misleading evidence reported separately, and `appropriateNonRevision`; CT-T1 items flagged `matching` (D-74), not scored. Draft, as before |
| 1.10.0-draft | [Multi-stimulus tasks](#multi-stimulus-tasks-scoringversion-1100-draft) | CR-T1, CR-T2, CU-T2 and CO-T2 have two stimuli per form (P-3): each stimulus scored by its task's own rules, the task score the mean across stimuli, per-stimulus scores stored; 2 minutes per stimulus in the timed tasks (D-89). Records from before S20 rescore unchanged. Draft, as before |
| 1.11.0-draft | [Collaboration task revision](#collaboration-task-revision-scoringversion-1110-draft) | CO-T1 standardised agreement (D-38): ratings and keys standardised within each situation, the headline beside the unchanged distance agreement, still disabled while keys are placeholders; CO-T2 turn limit, teammates who sometimes repeat common facts, and steering, for cases started from S21 on; earlier CO-T2 records replay and rescore unchanged. Draft, as before |
The rebuilt measures add their own sections from Session 6 onwards, newest first.

---

## Collaboration task revision, scoringVersion 1.11.0-draft

S21 (`audit/PSYCHOMETRIC-REVIEW.md` section 3.1). Code: `src/skills/collaboration/sjt-score.js`, `team-model.js`, `team.js`, `report.js`. Everything else in 1.10.0-draft is unchanged.

### CO-T1 standardised agreement (D-38, decided by the owner 2026-12-21: standardised ratings)

Distance scoring depends on how high (elevation) and how spread out (scatter) a student's ratings are, not only on their order (McDaniel, Psotka, Legree, Yost & Weekley, 2011). The owner chose to standardise.

- **Per situation.** The student's four ratings and the four keys are each turned into z-scores within the situation, using the population standard deviation (divide by 4). The situation's value is the mean of the products of the two sets of z-scores, which is the Pearson correlation of the ratings with the keys: from -1 (the opposite order) to 1 (the same order). Adding a constant to every rating, or multiplying every rating's distance from the student's mean by a positive constant, leaves it unchanged (`tests/collaboration.test.mjs`).
- **Flat ratings.** A situation rated all the same has no order to compare and scores `FLAT_STANDARDISED` = 0, the value of no information. This is a provisional choice (D-91); `flatItems` still counts such situations.
- **Flat keys.** A situation whose four keys are all the same cannot be standardised and is left out of the standardised scores (it still counts in the distance agreement). Whether such an item should be dropped is for the panel (D-4).
- **Scores.** `zAgreement` is the mean over fully rated situations; `zCO1`, `zCO2`, `zCO3` the means over each facet's situations. `rawScore` is now the sum of the standardised situation values (null when none can be computed). `agreement`, `CO1`, `CO2`, `CO3` (the distance agreement, 1.5.0-draft) are kept beside them, unchanged.
- **Chance.** For any situation whose keys are not all the same, the mean over all 256 rating patterns is exactly 0 (each non-flat pattern and its permutations sum to 0; flat patterns score 0), so random rating centres on 0. Checked by enumeration and by 4,000 simulated random raters (`tests/collaboration.test.mjs`).
- **Still disabled.** While any key on a form is `PLACEHOLDER: expert key`, every agreement field, standardised or not, is null and `rawScore` is null, as before.
- **Results.** `zAgreement` is the summary indicator, labelled "Knowledge of effective team responses", shown on a -1 to 1 scale; the facets follow, then the distance agreement. The wording describes CO-T1 as knowledge of effective team responses, not as how the student behaves: the task asks how effective each response would be, a knowledge instruction (McDaniel et al., 2007, as cited in the review).
- **Pilot analysis.** The validity strand uses `co-t1.zAgreement` (`analysis/lib/measures.js`).

### CO-T2 turn limit, repeats and steering

With teammates that never volunteer, always answer and accept only the best option, and with asking free, the task had a fixed optimal strategy: ask everyone about everything. Three rules (rules 2) change that for every case started from S21 on.

- **Start response.** "Start the discussion" records `{ kind: "start", rules: 2, turnLimit, repeatRate, seed }` as the case's first response. `seed` is a 32-bit number drawn from the sitting's seed (`ctx.rngFor("team:<case ID>")`). The values used are stored with the actions, so a later change to the placeholder values never changes how a stored case replays. A start response after another action, or with invalid values, is ignored.
- **Turn limit.** Sharing a fact, asking a question and asking a teammate for new facts each use one turn; at most `turnLimit` turns per case. Further shares, questions and steers are ignored (the screen disables them). Proposing a decision and finishing use no turn, so the team can always still decide. PLACEHOLDER values (D-92): 8 turns for an assessment case (three teammates and three options make 9 teammate-option pairs, so asking every teammate about every option no longer fits, even without sharing) and 5 for the practice case (6 pairs). The limit is stated before the discussion starts, and "Turns left: n of N" is shown throughout and announced after each action.
- **Repeats.** Asked about an option, a teammate who has not been steered repeats a common fact about that option that nobody has said aloud yet (the first in content order), instead of answering, when a draw falls below `repeatRate`. The draw is `mulberry32(seedFromString("<seed>:<teammate>:<option>:<k>"))`'s first value, where k counts the earlier questions to that teammate about that option, so it is deterministic and the same actions always replay to the same discussion. A common fact already said aloud (shared by the student or repeated) is not repeated again; with no unsaid common fact about the option left, the teammate answers as before. PLACEHOLDER `repeatRate` 0.5 (D-93). The repeated fact is one the student holds, so the student can notice that nothing new was said.
- **Steering.** `{ kind: "steer", teammate }` ("Ask for new facts": "please tell us only what you know that the rest of us may not know yet") uses one turn; from then on that teammate never repeats a common fact in the case. Steering a teammate again does nothing and uses no turn.
- **Unchanged.** The opening lines, what a teammate tells when they answer, the acceptance rule, `validateCase` and every score definition of 1.5.0-draft and 1.10.0-draft.
- **New score fields** (rules 2 only, means across the cases like every other field): `turns` (turns used), `turnLimit`, `steers` (teammates steered), `repeats` (common facts repeated by teammates). No results indicator uses them; they are in the export.
- **Rule note.** After an assessment the results page adds: "When you asked about an option, a teammate sometimes repeated a fact that everyone already knew, instead of telling something new. After you asked a teammate for new facts, that teammate stopped repeating facts." It is a rule note, so it is withheld in an evaluation cohort (S16) and not shown in practice (D-37).
- **Adversarial checks** (`tests/collaboration.test.mjs`). Asking every teammate about every option stops at the limit (fewer pairs asked than exist, for every case). A random policy (propose, share, ask or steer equally often, random targets) decides correctly in under 2% of 1,000 attempts per case (about 0.2% in development runs). A hand-written plan that steers one teammate and asks them reaches the best option for every one of 300 seeds within the limit (CO-T2-A01 in 6 turns, CO-T2-P01 in 5), so the limit leaves room for judgement. In development simulations (not part of the tests), an informed player who steered a teammate after a repeat reached the best option in every assessment case for every seed tried, and about half the time without steering.

### Records from earlier versions

- **CO-T1.** No record has a score (keys are placeholders). A rescore adds the standardised fields, all null.
- **CO-T2.** A case with no start response was played before S21 under rules 1: no turn limit, no repeats, steering ignored. It replays exactly as before and its score has exactly the fields it had, so a rescore under 1.11.0-draft reproduces it (`tests/stimuli.test.mjs`, `tests/collaboration.test.mjs`). A rules-1 score and a rules-2 score are not comparable: under rules 2 asking costs turns and pooling is lower for the same strategy.

---

## Multi-stimulus tasks, scoringVersion 1.10.0-draft

S20 (audit/PSYCHOMETRIC-REVIEW.md P-3). CR-T1 Alternate uses, CR-T2 Problem finding, CU-T2 Asking questions and CO-T2 Team decision rested on one stimulus per form, so stimulus variance could not be separated from person variance, form difference or change. Each now has two stimuli per assessment form; practice still shows one. Code: `src/skills/common/stimuli.js` (shared), the scorers named below, `src/skills/runner.js`.

### Stimuli and order

| Task | Form A | Form B | Time |
|---|---|---|---|
| CR-T1 | `CR-T1-A01` a cardboard box; `-A02` a plastic shopping bag | `CR-T1-B01` an empty glass jar; `-B02` an old newspaper | 2 minutes each |
| CR-T2 | `CR-T2-A01` sharing a flat; `-A02` preparing for the first exams | `CR-T2-B01` a part-time job; `-B02` a term of classes online | 2 minutes each |
| CU-T2 | `CU-T2-A01` two cafes; `-A02` new bike racks | `CU-T2-B01` the late library; `-B02` the bread table | 2 minutes each |
| CO-T2 | `CO-T2-A01` choosing a client; `-A02` choosing a fundraising event | `CO-T2-B01` choosing a venue; `-B02` choosing a way to share the work | untimed |

- **Order.** When an assessment attempt starts, the runner draws the order of the form's two stimuli from the sitting's seed (a stream of its own, `drawStimulusOrder`) and stores it as `stimulusOrder` (schema 9). The component shows them in that order: "Part 1 of 2" then "Part 2 of 2" (timed lists), "Case 1 of 2" then "Case 2 of 2" (CO-T2). Over a cohort about half see each stimulus first (tested over 2,000 seeds). A resumed attempt keeps its order.
- **Time (D-89, confirmed by the owner on 2026-12-21).** Each timed stimulus has its own timer: 2 minutes (`LIMIT_MS`, `src/skills/common/timed-list.js`) times the accommodation multiplier, with "Add 1 minute" in its last 30 seconds (D-21). It was 3 minutes for the single stimulus before S20. The timing log of each stimulus is stored in `timings`; `timing` totals them (base limit per stimulus, extensions and pauses summed, `expired` if any stimulus expired), so the coach view's extended and expired counts work as before.

### Scores

Each stimulus is scored on its own responses by the task's one-stimulus rules, unchanged from earlier versions: CR-T1 and CR-T2 by `scoreStimulus` in `src/skills/creativity/ideas-score.js` (Creativity tasks, 1.2.0-draft and 1.7.0-draft), CU-T2 by `scoreStimulus` in `src/skills/curiosity/questions-score.js` (Curiosity tasks, 1.4.0-draft), CO-T2 by `scoreCase` in `src/skills/collaboration/team-model.js` (Collaboration tasks, 1.5.0-draft).

- **Per stimulus.** `stimulusScores` on the attempt: for each stimulus, in the order shown, `{ itemId, position, rawScore, score }`. A stimulus with no response is scored on nothing (for example fluency 0), as an empty list was before.
- **Task score.** Every field of `score` is the mean of that field across the stimuli, leaving out nulls (null if every value is null); `rawScore` likewise. So CR fluency is ideas per object (or situation) on average, and can be 4.5; originality is the mean of the per-stimulus originality, each needing 3 valid ideas (a stimulus with fewer is left out of the mean); CU-T2 `explanatoryProportion` is the mean of the per-situation proportions, not a pooled proportion; CO-T2 `decisionCorrect` is the proportion of the two cases decided correctly (0, 0.5 or 1) and `decided` the proportion decided. No other combination is made, across stimuli or fields (D-90).
- **Results.** Counts and ratios are shown to one decimal place (`src/report/format.js`); the sentences say "on average" and "per object", "per situation" or "per case"; `decisionCorrect` is shown as a proportion of cases, no longer Yes or No.
- **Export.** `scores.csv` has, besides the task's own rows, one row per stimulus and field, `<task>.stimulus.<itemId>.<field>`, and `<task>.stimulus.<itemId>.position`, with scale `stimulus` (`docs/DATA-SCHEMA.md`). These rows are not measures of their own: the coach view draws no distribution of them and the pilot analysis uses them only for the person-by-stimulus analysis.

### Pilot analysis only

The person, stimulus and person-by-stimulus variance of each indicator per form, with decision-study coefficients for 1 to 4 stimuli and the order difference (`analysis/lib/gstudy.js`, `docs/VALIDATION-PLAN.md` analysis 14). Group statistics only.

### Records from earlier versions

An attempt with no `stimulusOrder` was answered before S20 on a one-stimulus form (or is practice, which shows one stimulus). It is scored on the stimuli it answered (`stimuliScored`): the one it answered, as the S8 to S19 scorers did (the latest response with lines, or the case's own actions). The mean of one value is that value, and no `stimulusScores` is returned, so a rescore under 1.10.0-draft reproduces its stored scores exactly; `tests/stimuli.test.mjs` checks this for both forms of all four tasks. Such a record is still a 3-minute, one-stimulus score: it is not comparable with a two-stimulus score (D-89, D-90). An attempt started before S20 and resumed afterwards gets an order with the stimulus it answered first and continues to the second; its saved timer (with no key) is restored for that first stimulus only, with its own 3-minute limit.

## Critical thinking task revision, scoringVersion 1.9.0-draft

Session S19 (`audit/UPDATE-PLAN.md`), acting on `audit/PSYCHOMETRIC-REVIEW.md` section 3.3. Owner decisions on 2026-12-18: D-73, add non-diagnostic and misleading evidence with appropriate non-revision scored; D-74, report matching-consistent items separately and decide from pilot data (`docs/OPEN-DECISIONS.md`, Resolved). Accuracy, mean confidence, overconfidence, the Brier score and `CT3` are unchanged. No composite is made.

### CT-T3 evidence kinds

Each form has seven revision items (three before S19), with the same ten items: three **diagnostic** (relevant, points to the key, but only through an inference: it never states the answer), two **non-diagnostic** (true, but no bearing on the answer) and two **misleading** (true, but points towards the wrong answer, while the item's facts still decide for the key). The kinds are parallel across forms by item kind and difficulty (`docs/ITEM-BANK.md`). Each piece of evidence has an ID (`revision.id`), recorded with the revised answer (`evidenceId`); the four reworded pieces (CT-T3-A02, A04, B03, B04) take new IDs. The student is never told the kind.

### Indices

With `p` the probability a response gives to the correct answer (`c` if the chosen answer is correct, else `1 - c`), over the revision items with valid initial and revised responses:

```
revisionGain               = mean(p after - p before), diagnostic items           (meaning unchanged: every
revisionAccuracy           = proportion of diagnostic items revised to the key     earlier revision item was diagnostic)
revisionGainNonDiagnostic  = mean(p after - p before), non-diagnostic items       0 is the appropriate value
revisionGainMisleading     = mean(p after - p before), misleading items           negative: moved towards the wrong answer
appropriateNonRevision     = see below
```

Each is null when there is no item of its kind with both answers.

**Appropriate non-revision.** Keeping every answer is the right response to non-diagnostic and misleading evidence, so a non-revision index computed on those items alone would be maximised by never revising. The index therefore compares the movement on each non-diagnostic or misleading item with the movement on each diagnostic item:

```
relativeMove(before, after) = (after - before) / (1 - before)   if after > before   share of the room to move
                            = (after - before) / before         if after < before
                            = 0                                 if equal
g_j = relativeMove(p_j before, p_j after)                        diagnostic item j, towards the key
m_i = relativeMove(1 - p_i before, 1 - p_i after)                misleading item i, towards the option it favours
m_i = |relativeMove(p_i before, p_i after)|                      non-diagnostic item i, any movement
appropriateNonRevision = mean over all pairs (i, j) of [1 if m_i < g_j, 0.5 if equal, 0 if m_i > g_j]
```

It is the probability that the student moved less towards the evidence after an irrelevant or misleading piece than after a relevant one (a Mann-Whitney comparison of the two sets). Ties are one half, with a tolerance of 1e-9. An item where the first answer already gave 100% to the option the evidence favours (the key for diagnostic evidence, the wrong answer for misleading evidence) had no room to move and is left out. The movement is relative so that the comparison does not depend on where the first answer started: without it, a student who starts on the wrong answer has more room on a diagnostic item than on a misleading one, and moving all the way every time would score 1.

Properties (`tests/critical.test.mjs`):

- moving towards the key after diagnostic evidence and keeping after the rest gives 1;
- keeping every answer gives 0.5, and gains nothing on `revisionGain`;
- moving all the way to whatever the evidence favours never gives 1 (tested over confidences 50 to 100 and right, wrong and mixed first answers). Over 1,000 random sets of first answers it averages about 0.77 when the student keeps after non-diagnostic evidence (the right response there, which earns the non-diagnostic half of the pairs), 0.72 when they switch and 0.55 when they raise their confidence to 100%; the misleading pairs alone average 0.5;
- random revising averages about 0.37, below 0.5, because any movement after non-diagnostic evidence counts against.

With two non-diagnostic, two misleading and three diagnostic items there are at most 12 pairs, so the index is coarse for one student; like the other revision indices, it is mainly a group measure until the pilot reports its reliability. Its form and the choice of a contrast index are an owner decision (D-87).

### Pilot analysis only

The Murphy (1973) decomposition of the Brier score of the initial answers, pooled over the group per form (calibration, resolution, uncertainty), and the mean change after each kind of evidence, are computed in `analysis/lib/calibration.js` (`docs/VALIDATION-PLAN.md`, analysis 13). They are not scores and are never shown per student.

### CT-T1 matching (D-74)

Each CT-T1 item has `matching`: true when the key is exactly the cards named in the rule (the pattern "if P then not Q", one item per kind per form). It enters no score: `CT1`, `abstract` and `deontic` are unchanged. The coach view and the pilot analysis report the proportion correct on matching-consistent and matching-inconsistent items (`src/stats/matching.js`).

### Feedback and results

- Practice: after a revision item, the feedback adds "About the new information:" and the item's `rationale`, which says why the evidence was or was not relevant. In an evaluation cohort (S16) this is withheld, since it names the kinds of evidence.
- Results: three new indicators, `revisionGainNonDiagnostic`, `revisionGainMisleading` and `appropriateNonRevision` (marker at 0.5). Their labels and sentences name the kinds of evidence, so in an evaluation cohort they show a neutral label (`gatedLabel`, new in S19 and used by the results, profile, printed report and progress views) and a neutral sentence; the neutral labels are `PLACEHOLDER:` for Hult review (R-26, D-88). The CT-T3 measure note and CT-DEV-08 keep their `discloses` mark with an updated reason.
- `estMinutes` for CT-T3 is 6 (was 4): the modelled assessment time is 5.1 minutes (`docs/TIMING.md`).

### Records from earlier versions

A CT-T3 record answered before S19 rescores to the same values on every field it had: its three revision items are diagnostic in S19 too, so `revisionGain` and `revisionAccuracy` are unchanged, and the new fields are null (tested). Its revised answers were given to the earlier wording of the evidence for CT-T3-A02 and A04 (or B03 and B04 on form B), kept in `docs/ITEM-BANK.md`. A step resumed across the update asks for the new revision steps of the items that gained evidence. No data have been collected with students.

---

## Self-report revision, scoringVersion 1.8.0-draft

Session S18 (`audit/UPDATE-PLAN.md`), acting on `audit/PSYCHOMETRIC-REVIEW.md` P-6 to P-9 and section 2. Owner decisions: D-71 option (c), D-72 option (c), both on 2026-12-18 (`docs/OPEN-DECISIONS.md`, Resolved). The formulas of [Self-report](#self-report-scoringversion-100-draft) are unchanged; what changes is which items a record is scored on and which scale a statement is shown on.

### Revised and retired items (R-24)

24 of the 27 items flagged in R-24 were revised under new IDs; three were kept, with the reason recorded (`docs/ITEM-BANK.md`, S18 revision). A revision takes the place of the item it replaces in its set, with the same facet and keying, so every facet keeps its number of items and its balance of keying. The replaced item moves to the content module's `retired` pool (`retired: true`, `replacedBy`): it is never shown and its ID is never reused.

**Scoring a record on the items it answered.** `itemsAnsweredOn(items, retired, responses)` (`src/skills/common/self-report-score.js`): for each form item that the record did not answer, a retired item that it replaced and that the record did answer is used in its place, with its own facet and keying. The rescore utility (`itemsOfRecord`, `src/report/rescore.js`) applies it to every self-report. So:

- a self-report answered before S18 rescores to the values it already had (tested: `tests/self-report.test.mjs`, "a record answered before the revision");
- a self-report answered after S18 is scored on the revised items;
- the two are **different item sets**. Facet and skill means from before and after S18 are not the same measure, and a start sitting before S18 with an end sitting after it gives no like-for-like change (D-85). No pilot or programme data exist yet.

### Response scales (D-72: pilot both)

**Arms.** Each participant is assigned one arm, `agreement` or `frequency`, by `assignResponseScale(participantId)`: an integer draw of 0 or 1 from the seeded generator (`createRng(seedFromString(participantId + ':responseScale'))`). It depends only on the code, so the arm is the same on every device and in every sitting, start and end alike. It is independent of the form order: `firstForm` uses the parity of the FNV-1a hash of the code, and the parity of FNV-1a depends only on the parity of the bytes, so a second hash parity would have been tied to the first (tested by a chi-square test over 4,000 codes). The arm is recorded on every self-report record (`responseScale`, schema 8; `docs/DATA-SCHEMA.md`). `RESPONSE_SCALE_CONFIG.design` is `"both"`; setting it to one arm after the pilot (D-86) gives every new participant that arm.

**Scale per item.** Every item has `scale`: `"frequency"` for a behaviour statement that reads correctly with Never to Always, `"agreement"` otherwise. `itemScale(item, arm)` is `"frequency"` only for a frequency item on the frequency arm. So on the agreement arm every statement is on the agreement scale, exactly as before S18 (the introduction is unchanged too); on the frequency arm the behaviour items are on the frequency scale and the rest (ten items with a frequency or preference word of their own, D-84, and every retrospective item) stay on the agreement scale.

| Point | Agreement scale | Frequency scale |
|---|---|---|
| 1 | Strongly disagree | Never |
| 2 | Disagree | Rarely |
| 3 | Neither agree nor disagree | Sometimes |
| 4 | Agree | Often |
| 5 | Strongly agree | Always |

**Scoring.** Both scales are scored 1 to 5, reversed (6 minus the answer) for a negatively keyed item, and the facet and skill means and the quality indicators are computed as before; the arm does not enter any formula (tested: the same answers give the same scores on both arms). A 4 on the frequency scale ("Often") and a 4 on the agreement scale ("Agree") are not known to mean the same, so scores from the two arms are not interchangeable until the pilot shows they are (`docs/VALIDATION-PLAN.md`, Response scales). The coach view's item statistics and the pilot analysis's reliability analyses are computed per arm.

### Retrospective items (D-71: keep)

Unchanged. Each retrospective item stays a global judgement ("At the start of the programme, I was good at ...") with no matching "now" item; CO-SR-R04, R05, R06 and CT-SR-R08 stay double-barrelled. As the review notes (P-7), a retrospective mean has a different stem, content and scale meaning from the facet means, so it cannot be compared with them as a then-test. Retrospective means are kept as the student's reflection and are never part of a skill score, as before. Retrospective items are always on the agreement scale.

### Records from earlier versions

Self-reports scored under 1.0.0-draft to 1.7.0-draft rescore unchanged, on the items they answered, and migrate to schema 8 with `responseScale: "agreement"`. Task scores are unchanged.

---

## Feedback withheld in an evaluation cohort (S16; no scoringVersion change)

Decided by the owner on 2026-12-18 (D-69, options a and b; `audit/PSYCHOMETRIC-REVIEW.md` P-1). Between a programme start sitting and the completion of an end sitting (a code ending in E), a student is in an **evaluation cohort** (`evaluationCohort`, `src/app/progress.js`; the rule is in `docs/DATA-SCHEMA.md`, Evaluation cohort). While that holds, every explanation that discloses a scoring rule is withheld and neutral wording is shown in its place. **No score, value or scoring function changes**, so `scoringVersion` stays 1.7.0-draft. Practice stays open, and everything is shown again once the end battery is complete. The neutral wording is in `content/common/withheld.js` and in the `neutral` fields of the results content, every string marked `PLACEHOLDER:` for Hult review (R-26); the prefix is removed for display.

**Test for withholding.** A text is withheld when it states a strategy that, applied mechanically, raises a scored value without the skill changing, or names the principle that keys a whole class of items in a scored task. A text that teaches the construct the items measure, where learning it is the intended effect of the programme, is kept (borderline cases: D-77).

**Practice feedback (task components, `ctx.withholdRules`).**

| Task | Withheld | Shown instead | Reason |
|---|---|---|---|
| CT-T1 | The Turn and Leave marks on each card, the card-by-card reasons, the item's explanation, and "the cards to turn are the ones that could show the rule being broken" | Correct or Not quite, and `WITHHELD.ctT1` | The falsification principle keys every item; the task is known to be trainable once it is explained (P-1) |
| CT-T3 | The advice on confidence after each item ("a lower rating is more accurate"), the note on the new information after a revision item (S19), and the end summary of accuracy against confidence | The answer and its facts after each item, and `WITHHELD.ctT3` at the end | Students learn to lower their confidence; `overconfidence` falls whether or not calibration improves (P-1) |
| CR-T1, CR-T2 | The kind given to each line, the kinds used, the kinds not tried with their hints, the "Few give this" tags, and the count of kinds | Each line and whether it counted (with the reason when not), the number of different ideas, and `WITHHELD.practice` | Flexibility counts the taxonomy's kinds and originality counts rarity; listing them coaches on the metric (P-1) |
| CU-T2 | The kind of each question ("Asks why, how or what if" or "Asks for a fact"), the counts by kind, and the explanation of the two kinds | Each line and whether it counted, the number of questions, and `WITHHELD.practice` | `explanatoryProportion` is decided by the opening words; the labels teach the rule (P-1) |
| CO-T2 | The best option, the facts only the student held (shared or not), the teammates' facts (came out or not), and the explanation of hidden profiles | The team's decision (as in assessment) and `WITHHELD.coT2` | Shows that teammates hold facts that come out only when asked, the strategy that scores `pooling` (P-1, D-37) |

Kept in practice: CU-T1's summary of the student's own choices (it states no rule; the gap rule was already only in the results, D-33), CT-T2 and CT-T4 rationales, CM-T1 and CM-T2 rationales, the CM-T3 example rewrite, and the CO-T1 points to consider (no key is shown, and CO-T1 is not scored). These explain why an answer is right in terms of the construct, item by item.

**Results, profile and printed report (`skillResults(..., { withhold: true })`, `src/report/model.js`).**

- **Rule notes** (`report.ruleNotes`): the CO-T2 note on how the scripted teammates worked (D-37) and the CU-T1 note on how a gap is defined (D-33) give way to `WITHHELD.note`. Other notes (counts of lines not counted, unlocks made) stay.
- **Indicator sentences** (`gatedDescribe`): CO-T2 `elicitedProportion` and `targetedQuestions`, CU-T1 `gapTargeting`, CR-T1 and CR-T2 `flexibility`, `originality` and `uncommon`, CT-T1 `CT1`, and CT-T3 `revisionGain` use a sentence that gives the value without the rule. Labels are unchanged (D-76), except the three CT-T3 indicators added in S19, which have a neutral `gatedLabel` (D-88); since S19 CT-T3 `revisionAccuracy`, `revisionGainNonDiagnostic`, `revisionGainMisleading` and `appropriateNonRevision` also have a neutral sentence.
- **Measure notes** marked `discloses`, with their neutral wording: CO-T2 (names the two behaviours that earn pooling), CU-T1 (says unlocks are compared with the student's own ratings), CU-T2 (says the kind of question is decided by marker words), CT-T1 (states the principle that keys every item), CT-T3 (since S19: says the task uses relevant, irrelevant and misleading information and how each is scored), CR-T1 and CR-T2 (state that kinds and rarity are counted).
- **Development suggestions** marked `discloses` are left out, and a facet with any left out shows `WITHHELD.suggestions`. The audit of every suggestion:

| Suggestion | Decision | Reason |
|---|---|---|
| CO-DEV-01 | Withheld | States the CO-T2 strategy (ask each teammate what only they know) that scores `pooling` and `elicitedProportion` |
| CO-DEV-02 | Withheld | States the CO-T2 strategy (share the facts only you hold) that scores `sharedOwnProportion` and `pooling` |
| CO-DEV-03 to CO-DEV-07 | Kept | Linked to CO-T1, which is unscored and shows no key, or to no task |
| CU-DEV-01 to CU-DEV-03 | Kept | General information-seeking habits; none states the gap rule |
| CU-DEV-04 | Withheld | Teaches the CU-T2 first-word rule (start with why or what if) |
| CU-DEV-05 | Withheld | Teaches rewording factual questions as why questions, which the rule scores as explanatory |
| CU-DEV-06 to CU-DEV-08 | Kept | No CU-T2 rule; CU3 has no task |
| CT-DEV-01, CT-DEV-03 | Withheld | State the falsification principle that keys every CT-T1 item (CT-DEV-03 has no practice link but the same rule) |
| CT-DEV-02 | Withheld | Recasting an abstract rule as an everyday permission is a known route to solving the abstract items |
| CT-DEV-04 to CT-DEV-06 | Kept | Argument evaluation in general; CT-T2 is keyed item by item, not by a learnable rule |
| CT-DEV-07 | Withheld | Comparing sureness with accuracy lowers `overconfidence` whether or not calibration improves |
| CT-DEV-08 | Withheld | Names the strategy of weighing evidence before moving, which CT-T3 scores with `revisionGain` and `appropriateNonRevision` (reason updated in S19) |
| CT-DEV-09 | Kept | No task rule |
| CT-DEV-10 to CT-DEV-12 | Kept (borderline, D-77) | Base rates, natural frequencies and sample size are the statistical reasoning CT-T4 measures; learning them is the intended effect, but each solves a class of items |
| CR-DEV-01 | Kept (borderline, D-77) | Listing without judging is the divergent-thinking practice the construct describes; it may raise fluency |
| CR-DEV-02, CR-DEV-06, CR-DEV-09 | Kept | No practice link and no scoring rule |
| CR-DEV-03 | Withheld | Lists angles that match CR-T1 categories, coaching on the flexibility count |
| CR-DEV-04 | Withheld | Filling empty groups is how the flexibility count rises |
| CR-DEV-05 | Withheld | Looking for ideas others are unlikely to give is how originality is scored |
| CR-DEV-07, CR-DEV-08 | Kept | Problem finding in general; the CR-T2 kinds are topics, not stakeholders |
| CM-DEV-01 to CM-DEV-07 | Kept (CM-DEV-02 borderline, D-77) | Writing advice; CM-T1 and CM-T2 are keyed item by item, and CM-T3 is not scored. CM-DEV-02 names ambiguous reference, one of the CM-T2 problem kinds, which the task already lists as an option |

The results page and the printed report show `WITHHELD.notice` when anything is withheld. Tests: `tests/gating.test.mjs` (the model and content), `tests/progress.test.mjs` (the cohort rule), `tests/e2e/gating.e2e.mjs` (a student between sittings sees no rule-disclosing text anywhere, and sees it again after an E sitting; axe on every screen).

---

## Owner decisions of 17 December 2026, scoringVersion 1.7.0-draft

The owner settled a group of open decisions on 2026-12-17 (`docs/OPEN-DECISIONS.md`, Resolved; decisions log in `audit/BUILD-PLAN.md`). The scoring changes are listed here. The sections below are updated where a rule changed, and a rule that did not change is not repeated. **Scores under 1.7.0-draft are not comparable with 1.6.0-draft scores for the self-reports, CR-T1, CR-T2 and CM-T3.** No data have been collected with students, so no stored record is affected in practice. Rescoring a 1.6.0-draft record gives the new rules (`src/report/rescore.js`).

- **Self-reports, both forms identical (D-1).** Forms A and B now both show all the items of sets A and B (16 statements for Critical thinking and Creativity, 18 for the others), set A then set B, one screen per facet. The content module exports `sameForms: true`, and `validateContent` then requires the two forms to list the same items in the same order. The formulas are unchanged, but facet means now average twice as many items. Any change between the start and the end is therefore not mixed with a difference between forms. Item IDs keep their A and B letters, which now name the set.
- **Retrospective wording (D-57).** The stem is "At the start of the programme, I was good at ...". The items have new IDs (`CO-SR-R04` to `-R06`, `CU-SR-R04` to `-R06`, `CT-SR-R05` to `-R08`, `CR-SR-R05` to `-R08`, `CM-SR-R04` to `-R06`), and the earlier IDs are retired. Retrospective means from the two wordings are not comparable. No end-of-programme sitting has taken place, so no such data exist.
- **End of programme (D-2, D-63).** Retrospective items are asked only when the coach's code ends in E (for example `SEP26-2E`), which sets `programme.end` (schema 6). The window number now sets only the form. Pilot codes have no E, so pilot window 2 asks no retrospective items.
- **Single-word ideas (D-18).** A line with one meaningful word is valid when that word matches a frequency-table entry or a category keyword and the line has no filler words, for example "drum" or "use it as a sled". "Just keep stuff in it lol" is still too short. The on-screen advice ("in at least two words") is unchanged.
- **Table ties (D-20).** No change: the rarer band still wins. The commoner band was considered and rejected, because 20 of the 186 table examples would then fall to a commoner band (for example "keep a small fish" would score as storage, 0 points, not 2).
- **CM-T3 (D-27, D-29).** Two passages per form, one academic and one business. `coachScorable` is true when the attempt holds at least one rewrite and every passage started holds a finished, non-empty rewrite. The new field `unchangedRewrites` counts the finished rewrites that are identical to the original after spaces and line breaks are collapsed. It is shown to coaches (scale `indicator`), and it is not a score.
- **Headlines (D-12, D-31, D-36, D-41).** CU-T1: `gapAdvantage` is the headline and the profile summary; `gapTargeting` is still shown with the base rate as a marker. CO-T2: `pooling` is the headline and the summary, listed first; the other four values are still shown. CT-T3: no headline, and the indices are shown separately, as before (`CT3` stays as stored). No `CU1` or `CO1` field is added to the score objects, because the headline is an existing field.
- **Extended time (D-21).** No scoring change. scores.csv gains `<task>.extendedMs` (scale `ms`) for timed tasks, and the pilot analysis counts extended attempts per step (`durations.csv`, `report.md`).
- **Explanations after the assessment (D-33, D-37).** The CU-T1 gap rule and the CO-T2 rule that teammates tell their facts only when asked are now explained in the results notes after an assessment, not in practice. CO-T2 practice tags read "Came out" or "Never came out". No scoring change.

---

## Item-level correctness and rescoring, scoringVersion 1.6.0-draft

Introduced in Session 12 with the data export. **No formula above changes and no stored score changes**: rescoring a 1.5.0-draft record under 1.6.0-draft gives the same `rawScore`, `score`, `retrospective`, `quality` and `coachScorable` (`tests/export.test.mjs`, rescore stability). The version is bumped because a new item-level scoring rule is written into exports (D-46).

### Item-level correctness (`correct` in responses.csv)

A task may give `itemCorrect(item, response)`, returning `true`, `false` or `null`, applied to each recorded response separately. It is the per-item rule the task's `score()` already applies, so the latest response's `correct` values add up to `rawScore` for the single-answer tasks:

| Task | `correct` is true when | Otherwise |
|---|---|---|
| CT-T1 | The cards selected are exactly the key | false (a malformed selection is incorrect, as in scoring) |
| CT-T2, CT-T4, developer stub | `choice` is the key | false |
| CT-T3 | `choice` is the key, for an initial or a revised answer | false; null for a response that is not a valid answer |
| CM-T1 | Both parts are right: `version` is the key and `reason` is `reasonKey` | false. The parts are in the `response` cell |
| CM-T2 | Both parts are right: `sentence` is the key and `problem` is the item's problem | false. The parts are in the `response` cell |

Every other task, and every self-report, has no `itemCorrect`, and the column is empty: the creativity and question lists (scored per line), CU-T1 (no right answer), CO-T1 (keys are placeholders, D-4), CO-T2 (scored over the whole log) and CM-T3 (not scored).

### Rescoring (`src/report/rescore.js`)

`rescoreRecord()` and `rescoreRecords()` recompute a complete record's scores from its raw responses under the current scoringVersion, exactly as the runner does on completion: they load the step's content, take the items of the sitting's mode and form (with the retrospective items for an end-of-programme self-report) and call the step's own `score(record, items)`. They set `rawScore`, `score`, `retrospective`, `quality`, `coachScorable` and `scoringVersion`, removing any of the optional fields the scorer no longer returns, and change nothing else: raw responses, timings and timestamps are never touched. In-progress records are skipped. A record whose skill or step is not in the build is kept unchanged and reported.

Import rescores every complete record whose `scoringVersion` is not the current one (`docs/DATA-SCHEMA.md`, Import), so records stored together are on the same rules. The scores the record held before are replaced; they can be recomputed from the same raw responses with the build of their version (D-48). The coach view (S13) is to use the same utility.

Rescoring uses the items in the current build's content. A materially changed item gets a new ID (`docs/ITEM-BANK.md`, Stability), so a stored response is always rescored against the item it answered; a response to an item no longer in the build counts as it does in the task's own scoring (usually as unanswered).

---

## Results display (S11; no scoringVersion change)

Session 11 adds the results views. **They compute no stored score**: every value shown is the `score` (or, for counts, a field of it) stored on the record, under the scoringVersion the record carries. No formula above changes, so S11 kept scoringVersion 1.5.0-draft (D-42). The rules below govern how scores are presented. Code: `src/report/`, `src/skills/<skill>/report.js`; views in `src/app/views/results.js`, `profile.js`, `progress.js`.

- **Nothing is combined** (audit B-6). Each task shows its own indicators; the self-report facet means are shown beside the tasks, never blended with them. There is no composite, no overall level, no "strong / developing / emerging" band, no radar chart, and no ranking or "highest / lowest" wording across skills or facets (`tests/report.test.mjs`, `tests/e2e/results.e2e.mjs`). Skills always appear in the canonical order.
- **Indicators.** Each task's `report.indicators` names the score fields it shows. Kinds and display: `proportion` (0 to 1, shown as a whole percentage, bar 0 to 100%); `count` (a number, no bar); `ratio` (value "of" another field, for example flexibility of `categoriesAvailable`); `mean` (one decimal place on a stated range, for example originality 0 to 2, CU-T1 ratings 1 to 5); `signed` (a difference of proportions, shown in percentage points with a sign, bar centred on zero); `binary` (Yes or No). Values are rounded only for display.
- **Comparison marker.** Where `docs/SCORING.md` states a chance level, the bar carries a marker and the text says "Guessing would give about ..." (CT-T2 and CT-T4 25%, CT-T3 accuracy 50%, CM-T1 version 50% and reason 25%, CM-T2 20% for both parts). For CU-T1 the marker is the student's own `gapBaseRate`. Nothing else is compared with anything.
- **Headlines.** CT-T3 has no headline: all indices are shown side by side (D-12, decided 2026-12-17). The CU-T1 headline is `gapAdvantage` (D-31) and the CO-T2 headline is `pooling` (D-36). These are the summary indicators on the profile (D-41); every indicator is still shown on the results page.
- **Missing and unscored.** A null value is shown as "Not shown" with a reason, never as a default (audit B-5). A task with no automated score (CO-T1 while keys are placeholders, CM-T3 always) shows its `unscoredNote` instead of values. A step with no complete record in the sitting is reported as missing.
- **Self-report** facet means are shown on the 1 to 5 agreement scale with every statement turned so that 5 means more of the facet. The response-quality indicators and retrospective means are not shown to the student.
- **Side by side.** Per facet, the student's own view (self-report facet mean) and the task indicators of that facet are shown in two columns, with reflection questions. They are never subtracted or compared numerically: the scales and the kinds of evidence differ.
- **Confidence flag.** Every facet carries `CONFIDENCE_FLAG` ("Provisional": few items, no reliability figures), as decided in `docs/CONSTRUCTS.md` (Decisions across all skills). After the pilot the flag is to be set from the reliability estimates in `docs/VALIDATION-PLAN.md`.
- **Change.** The progress view (shown only when a skill has two finished assessment sittings) puts every value of every sitting side by side with its window and form, under the banner "Change cannot yet be interpreted for individuals", with no arrows, differences or change wording. The Reliable Change Index (Jacobson & Truax, 1991) is implemented in `src/report/rci.js`: `S_E = SD * sqrt(1 - reliability)`, `S_diff = sqrt(2) * S_E`, `RCI = (x2 - x1) / S_diff`, reliable when `|RCI| > 1.96`. It is shown only when `RCI_CONFIG.enabled` and `thresholdsRecorded` are both true and the measure's reliability and SD are numbers; all are off or `PLACEHOLDER:` now (D-44, R-19).

---

## Collaboration tasks, scoringVersion 1.5.0-draft

Introduced in Session 10b for CO-T1 "Team situations" (situational judgement test, facets CO1 to CO3) and CO-T2 "Team decision" (hidden-profile task with disclosed scripted teammates, facet CO1) (`docs/CONSTRUCTS.md` section 1). Everything in 1.4.0-draft is unchanged. Code: `src/skills/collaboration/` (`sjt.js` and `sjt-score.js` for CO-T1; `team.js` and `team-model.js` for CO-T2). Items: `content/collaboration/co-t1.js`, `co-t2.js`, listed in `docs/ITEM-BANK.md`.

This replaces the legacy Public Goods Game (scoringVersion 0.1.0, below). **Nothing of it is used or ported**: no tokens, no contributions, no pool return, no fictitious players (audit A-5, F-1; `tests/collaboration.test.mjs` checks the collaboration code and content for those terms). Neither task shows how a student works in a real group; real collaborative skill is best evidenced by peer evaluation of real group work (CO-T3), planned for the Hult-systems integration (audit section 3, point 3). The results page says so.

### CO-T1 Team situations (situational judgement test, facets CO1 to CO3)

- **Task.** 10 situations per form (3 CO1, 4 CO2, 3 CO3; 3 in practice, one per facet), each with four responses shown in an order shuffled per item and sitting (`ctx.rngFor(itemId)`). The student rates every response on a four-point scale, every point labelled: Not effective (1), Slightly effective (2), Fairly effective (3), Very effective (4). All four ratings are needed before Next; Back keeps ratings. Untimed.
- **Response**, recorded at every change; the latest counts: `{ ratings: [r0, r1, r2, r3], order }`, ratings by option index in content order (each 1 to 4 or null), `order` the screen order.
- **Keys.** Each response's key is an expert panel's effectiveness rating on the same 1 to 4 scale. Who the panel is, how many rate, how the key is set (for example, the panel mean) and when an item is dropped are for Hult to decide (D-4). **Until then every key is the string `PLACEHOLDER: expert key`.**
- **Agreement** (when keyed): for one situation, `1 - (mean over the four responses of |rating - key|) / 3`; 1 is exact agreement, 0 the largest possible distance. `agreement` is the mean over fully rated situations; `CO1`, `CO2`, `CO3` the means over that facet's situations. `rawScore` is the sum of situation agreements.
- **Disabled while keys are placeholders.** A form is scored only if every key of every situation is a number from 1 to 4; a partly keyed form is not scored, so that forms stay comparable. Otherwise `rawScore` is null and `agreement`, `CO1`, `CO2`, `CO3` are null. The results page shows: "Not scored yet. This task is scored by comparing your ratings with the ratings of experienced staff, and those ratings have not been set yet. Your answers are saved, so they can be scored later." The raw ratings are stored, so every attempt can be scored once keys exist (a re-scoring is a new scoring version).
- **Counts**, always filled in: `answered` (fully rated situations), `flatItems` (situations where all four responses got the same rating), `keysReady` (1 if the form is keyed, else 0).
- **Response style.** Distance scoring of rating-format SJTs is affected by how high and how spread out a student's ratings are, not only by their order. Rating every response the same scores well below ratings that match the key, and random rating has an expected agreement of `1 - 1.25/3` for keys spread over 1 to 4 (checked in `tests/collaboration.test.mjs`), but neither is near zero. Since 1.11.0-draft each student's ratings are standardised within each situation and the standardised agreement is the headline (D-38, decided by the owner 2026-12-21): see [Collaboration task revision](#collaboration-task-revision-scoringversion-1110-draft).
- **Practice** shows the item's "points to consider" after each situation and says that the staff ratings have not been set; it never shows a key or marks a response. No feedback in assessment mode.

### CO-T2 Team decision (hidden profile, facet CO1)

- **Task.** One case per form (one in practice); **since 1.10.0-draft** two cases per form, each scored as below and averaged: see [Multi-stimulus tasks](#multi-stimulus-tasks-scoringversion-1100-draft). The student and three scripted teammates (two in practice) must choose one of three options. The task first says plainly that the teammates are not real people and follow fixed rules; a "Scripted, not real people" tag stays beside them. Each member holds the common facts and three facts of their own (two in practice). The student sees their own facts, in an order shuffled per sitting, without being told which ones the teammates also hold. Untimed.
- **Actions** (responses, one per action, in order): `{ kind: "share", fact }`, `{ kind: "ask", teammate, option }`, `{ kind: "propose", option }`, `{ kind: "finish" }` (end without a team decision, after confirmation). The screen and the scores are computed by replaying the actions (`replay` in `team-model.js`), so a reload resumes exactly.
- **Scripted teammates.** Each opens with one line about the common facts and a view in favour of the option the common facts favour. Asked about an option, a teammate tells the next fact only they hold about it (in content order), or says they know nothing more about it. They never volunteer such a fact. When the student proposes an option, the team accepts it only if it is the single best option on the facts discussed so far (the common facts, the facts the student has shared and the facts the teammates have told); otherwise a teammate (in turn) names the option that looks stronger on those facts, or says that two or three look equally strong. These replies reveal nothing unshared. Actions after a decision are ignored.
- **Best option.** Each fact counts +1 (an advantage) or -1 (a disadvantage), with equal weights (D-39); the best option is the one with the highest total over all the facts. Every case is checked by `validateCase` to be a hidden profile: a single best option on all the facts; on the common facts, and on any one member's facts, another option scores strictly higher; the common facts plus the student's own facts point to a single wrong option; every member holds the same number of facts; at least 60% of the decision-critical facts (advantages of the best option, disadvantages of the others) are unshared.
- **Scores** (`score`, nothing combined):

| Field | Definition |
|---|---|
| `sharedOwnProportion` | the student's own unshared facts they shared / their unshared facts |
| `commonShares` | common facts the student repeated (everyone already knew them) |
| `questions` | questions asked |
| `targetedQuestions` | different questions: distinct (teammate, option) pairs asked. Every question names one teammate and one option, so "targeted" means a question to a particular person about a particular option; asking the same pair again does not add to it |
| `elicitedProportion` | teammates' unshared facts brought out by questions / all of them |
| `pooling` | unshared facts discussed (shared by the student or brought out) / all unshared facts |
| `proposals` | decisions proposed |
| `decided` | 1 if the team reached a decision, else 0 |
| `decisionCorrect` | 1 if the team's decision is the best option on all the facts, else 0 (0 when the student finished without a decision) |

`rawScore` is `decisionCorrect`. The headline is `pooling` (D-36, decided 2026-12-17): the profile shows it as the summary, and the results page lists it first. The score object has no separate `CO1` field.

- **Adversarial checks** (`tests/collaboration.test.mjs`). Sharing every fact at once and then proposing, without asking, always ends in the wrong decision (the common facts plus the student's own favour a wrong option), with no targeted questions and a lower `pooling` than sharing and asking every teammate about every option, which always ends in the right decision. Proposing at random without other actions is only ever accepted for a wrong option (0 correct in 2,000 simulated attempts per case). Choosing every action at random (share, ask or propose equally often) gives fewer correct decisions than picking one of the three options at random (below 1/3 per case). Random behaviour with few proposals and many questions does reach the best option more often, because random questions still bring facts out; it shows in `questions` being much larger than `targetedQuestions`.
- **Practice** ends with the best option on all the facts, the student's own unshared facts marked "You shared this" or "Not shared", the teammates' unshared facts marked "Came out" or "Never came out", and a short explanation of hidden profiles. Since 1.7.0-draft it does not say that the teammates tell what only they knew when asked (D-37): that is the scored behaviour, so it is explained in a results note after an assessment instead. In an evaluation cohort (S16) practice shows only the team's decision and neutral wording, and the results note is withheld until the end sitting is complete ([Feedback withheld in an evaluation cohort](#feedback-withheld-in-an-evaluation-cohort-s16-no-scoringversion-change)). No feedback in assessment mode.

### Records from earlier versions

No earlier record contains a collaboration task. Records scored under 1.0.0-draft to 1.4.0-draft are unchanged by this version. The legacy Public Goods Game score (0.1.0) is not comparable with any of these scores.

---

## Curiosity tasks, scoringVersion 1.4.0-draft

Introduced in Session 10a for CU-T1 "Finding out" (information seeking with a cost, facet CU1) and CU-T2 "Asking questions" (question generation, facet CU2) (`docs/CONSTRUCTS.md` section 2). Everything in 1.3.0-draft is unchanged: self-reports and the critical thinking, creativity and communication tasks score exactly as before. Code: `src/skills/curiosity/` (`seek.js` and `seek-score.js` for CU-T1; `questions.js` and `questions-score.js` for CU-T2). Items: `content/curiosity/cu-t1.js`, `cu-t2.js`, listed in `docs/ITEM-BANK.md`.

This replaces the legacy Information Gap score (scoringVersion 0.1.0, below). **None of its formulas is used or ported**: no breadth of clicking, no author "novel" labels, no domain-diversity bonus (audit A-2, B-3; `tests/curiosity.test.mjs` checks the curiosity code for those terms). CU3 (openness to the unfamiliar) has no task; it is measured by the self-report only, as decided in `docs/CONSTRUCTS.md`.

### CU-T1 Finding out (information seeking, facet CU1)

- **Task.** 16 questions per form (6 in practice), across business, psychology, economics, politics, science, history, language and health. Part 1: the student rates every question, before any answer is seen, on two five-point scales, every point labelled: prior knowledge ("Nothing" 1 to "I know the answer" 5) and curiosity ("Not at all curious" 1 to "Extremely curious" 5). Questions are shown four to a screen (three in practice) in an order shuffled per sitting (`ctx.rngFor('order')`), with Back and Next; both ratings are needed for every question before Next. Part 2: the same questions are listed again with **6 tokens** (2 in practice). One token unlocks one answer; an unlocked answer can be read again for free; tokens need not all be used (finishing with tokens left asks for confirmation). Ratings cannot be changed in part 2. Untimed, except that reading is timed.
- **Responses**, one per event, in order: `{ kind: "rating", knowledge, curiosity }` at every change of either rating (a value not yet given is null); `{ kind: "unlock" }` when a token is spent; `{ kind: "read", readMs }` when an open answer is closed, where `readMs` is the time the answer was open and the page visible (time with the page hidden is subtracted). An answer open at the moment of a reload loses that one reading.
- **Reading the responses.** The rating of a question is its latest value of each scale **recorded before the first unlock**: any rating recorded after unlocking has begun is ignored, so a gap can never be redefined after the choice. Unlocks count in order, once per question, only for questions on the form, and at most up to the budget (6 on a form, 2 on the practice pool, recognised by its `-P` item IDs).
- **Knowledge gap** (PROVISIONAL, D-32): a question rated knowledge 1, 2 or 3 (low or moderate) **and** curiosity 4 or 5 (high). Both ratings must be integers from 1 to 5.
- **Scores** (`score`, nothing weighted or combined):

| Field | Definition |
|---|---|
| `gapTargeting` | gap unlocks / unlocks; null if nothing was unlocked |
| `gapBaseRate` | gap questions / questions on the form: the value `gapTargeting` takes on average if unlocks are chosen at random |
| `gapAdvantage` | `gapTargeting` minus `gapBaseRate`. Zero on average for random unlocking, and for any fixed choice of questions; null when `gapTargeting` is null or when no question or every question is a gap, because no choice can then show targeting |
| `meanCuriosity`, `meanKnowledge` | means of the complete ratings; null if none |
| `rated`, `gaps`, `unlocks`, `gapUnlocks`, `tokensUnused` | counts |

`rawScore` is `gapUnlocks`. The proportion of unlocks spent on gaps is the measure the build plan asks for; read alone it rises with the number of questions a student rates as gaps (a student who rates every question as a gap scores 1 whatever they unlock), so `gapBaseRate` and `gapAdvantage` are stored beside it. The headline is `gapAdvantage` (D-31, decided 2026-12-17), which is 0 on average for random unlocking. The score object has no separate `CU1` field.

- **Reading time** is recorded with every `read` response and **not scored** until the pilot. `readingTimes(attempt, form)` sums it per unlocked answer for later analysis; nothing in `score` uses it.
- **Chance.** Random unlocking, always unlocking the same six questions, and always unlocking the first six listed all give a mean `gapAdvantage` of 0 (checked by simulation over 20,000 random rating patterns per form in `tests/curiosity.test.mjs`).
- **Practice** ends with a summary of the student's own choices (the questions unlocked, with their two ratings) and a short explanation that finding out has a cost here. It does not state the scoring rule (D-33). The rule (the knowledge and curiosity thresholds) is explained in a results note after an assessment. No feedback in assessment mode.
- **Answers.** Every answer carries its sources in item metadata and shows them under the answer. Contested questions say so in the answer, cite at least two sources, and show a "Researchers disagree" tag (audit A-3).

### CU-T2 Asking questions (question generation, facet CU2)

- **Task.** One short invented situation per form (a picture described in words is also possible; one practice item is). 3 minutes (times the accommodation multiplier) to write as many questions about it as possible, one per line, in the shared timed list (`src/skills/common/timed-list.js`): pause, "Add 1 minute" in the last 30 seconds, live count, drafts autosaved and resumed, exactly as the creativity idea lists. **Since 1.10.0-draft** two situations per form, 2 minutes each: see [Multi-stimulus tasks](#multi-stimulus-tasks-scoringversion-1100-draft).
- **Response**: `{ lines, final, elapsedMs }`; the latest response counts. At most 100 lines of 200 characters are scored.
- **Rule set.** Every line is normalised as in the creativity tasks (`tokenise` in `src/skills/creativity/text.js`: lower case, accents and apostrophes removed, so "what's" becomes "whats", which is read as "what"). The words of the situation count as English words. Then the first rule that applies decides:

| Order | Status | Rule |
|---|---|---|
| 1 | `non-words` | the line has no letters, or fewer than half of its content words (words that are not function, filler, question words or question verbs) are English words |
| 2 | `repetitive` | one word three or more times in a row ("why why why", "why? why? why?"), or at least four words of which no more than 40% are different |
| 3 | `not-question` | no question word (why, how, what, who, whom, whose, when, where, which) among the first four words, no question verb (is, are, do, does, did, can, could, will, would, should, has, have and their negative forms) as the first word after an opener such as "and", "but" or "so", and no question mark at the end |
| 4 | `too-short` | no content word left once the rules' own marker words (the causal and conditional words, cause verbs and quantity words below, and "happen") are removed: "Why?", "Why is it?", "Why reason cause effect?" |
| 5 | `duplicate` | the same set of content-word stems as an earlier scorable question, or an overlap (Jaccard index) of 0.8 or more |
| 6 | `scorable` | classified as below |

A scorable question is **explanatory** (asks for a cause, reason, mechanism, consequence or alternative) if, checking in this order, it: is led by "why" (rule `why`); is led by "how" not followed by a quantity word (many, much, long, often, old, far, big, large, small, tall, high, low, soon, fast, early, late, frequently) (`how`); is led by "what if" (`what-if`); is led by "what" followed by a cause verb (makes, made, make, causes, caused, cause, leads, led, drives, drove, explains, explained) (`what-cause`); has "would", "will", "could" or "might" followed within three words by "happen" (`what-would-happen`); or contains anywhere a causal or conditional word (because, why, reason, reasons, cause, causes, caused, causing, explain, explains, explained, explanation, effect, effects, affect, affects, affected, influence, influences, influenced, consequence, consequences, if, unless) or phrase (due to, lead to, leads to, led to, result in, results in, resulted in) (`causal-word`). A question led by "how" and a quantity word is explanatory only through a causal word; otherwise it is factual (`how-quantity`). Every other scorable question is **factual**: led by who, whom, whose, when, where, which or what (rule named after the word), or a yes-or-no question with no causal or conditional word (`yes-no`). The "lead" is the first question word among the first four words ("I wonder why..." is led by "why"), or else a question verb as the first word after openers.

- **Scores** (`score`): `questions` (scorable questions), `explanatory`, `factual`, `explanatoryProportion` = explanatory / questions, null below **3** questions (PROVISIONAL), `entered` (lines written), and the count of each unscorable status (`nonWords`, `repetitive`, `notQuestion`, `tooShort`, `duplicates`). `rawScore` is `questions`. Count and proportion are reported separately and never combined.
- **What the rules cannot do.** They read words, not meaning: "How do I get to the cafe?" is counted as explanatory, and a causal question without any marker word ("Do prices matter to students?") as factual. `docs/CONSTRUCTS.md` planned the rule set "plus manual review"; no review step exists yet (D-34). Every rule is applied in the same way to every student, and every line's status and rule are recomputable from the stored text.
- **Practice** lists every line with its kind ("Asks why, how or what if" or "Asks for a fact") or the reason it was not counted, and explains the two kinds with examples. No feedback in assessment mode. In an evaluation cohort (S16) the kinds and their explanation are withheld: practice lists the lines and whether each counted.

### Records from earlier versions

No earlier record contains a curiosity task. Records scored under 1.0.0-draft to 1.3.0-draft are unchanged by this version. The legacy Information Gap score (0.1.0) is not comparable with any of these scores. Moving the timed list from `src/skills/creativity/ideas.js` to `src/skills/common/timed-list.js` changed no creativity screen, response or score.

---

## Communication tasks, scoringVersion 1.3.0-draft

Introduced in Session 9 for CM-T1 "Which is clearer?", CM-T2 "Spot the problem" and CM-T3 Rewrite (`docs/CONSTRUCTS.md` section 5). Everything in 1.2.0-draft is unchanged: self-reports, the critical thinking tasks and the creativity tasks score exactly as before. Code: `src/skills/communication/` (`score.js` scoring; `two-part.js`, `clearer.js`, `spot.js`, `rewrite.js` task screens; `llm-scorer.js` disabled interface). Items: `content/communication/cm-t1.js`, `cm-t2.js`, `cm-t3.js`, listed in `docs/ITEM-BANK.md`.

This replaces the legacy Message Editing score (scoringVersion 0.1.0, below). **None of its formulas is used or ported**: no keyword matching, no "concision", no "specificity", no "novelty" (audit A-7, B-1, E-1; `tests/communication.test.mjs` checks the communication code for them). The two receptive tasks are scored only from which options were chosen, so English spelling, grammar and vocabulary never enter a score; they carry the whole automated communication score, in line with `docs/CONSTRUCTS.md` ("the receptive tasks carry most of the score"). No task is timed.

### Common rules (CM-T1, CM-T2)

- One item per screen; both questions on a screen must be answered before Next. Each answer is recorded at once, so a reload resumes at the first unanswered item. The **latest** response to an item counts; unanswered items count as wrong (the denominator is the number of items on the form). Responses that are not objects, or whose fields are of the wrong type (for example the string `"0"` for an index), score nothing.
- Each item has two parts, each scored right (1 point) or wrong (0), **all or nothing**: no partial credit within a part. The two parts are independent: one can be right when the other is wrong.
- **Facet scores** `CM1`, `CM2`, `CM3`: points gained on that facet's items divided by twice the number of those items, from 0 to 1 (null if the form has no item of that facet). Each part's proportion correct over the whole form is reported beside them. `rawScore` is the total of points. Nothing is weighted.
- Options are stored by their original index (or code), never by screen position; the screen order is stored with the response.
- No feedback in assessment mode. Practice marks the right option in each part and shows the item's stored rationale, which explains the key and why the other options do not apply.

### CM-T1 Which is clearer? (facets CM1, CM2, CM3)

- 10 pairs per form. Each pair shows two versions of one short message (Version 1 and Version 2), which differ on **one** clarity dimension only: ambiguity, buried main point, structure (CM1); jargon, register (CM2); missing reasoning (CM3). Per form: 4 CM1, 3 CM2, 3 CM3 pairs, 5 business and 5 academic.
- **Response**: `{ version, reason, reasonPosition, reasonOrder }`. `version` is 0 or 1; `reason` is an index into the item's four `reasons`.
- Part 1, `version`: right if `version` equals the item's `key`. The versions keep their stored order on screen (D-28); the clearer version is Version 1 on exactly five pairs per form, so always choosing Version 1 scores exactly 0.5.
- Part 2, `reason`: "What mainly makes it clearer?", four reasons, one of which names the dimension on which the versions differ; right if `reason` equals `reasonKey`. Reason order is shuffled per item (`ctx.rngFor`). Where the clearer version is the longer one, one distractor is "It is shorter", so shortening is never rewarded as such (audit A-7).
- **Chance**: version 0.5, reason 0.25, facet scores 0.375. Independent parts are a choice (D-26).
- `score`: `{ CM1, CM2, CM3, version, reason }`.

### CM-T2 Spot the problem (facets CM1, CM2, CM3)

- 6 unmarked passages of five sentences per form, each with exactly one sentence with a problem: ambiguity, buried main point (CM1); jargon, wrong register (CM2); missing reasoning (CM3, two items). Per form: two items per facet, 3 business and 3 academic. Nothing in the passage is underlined or highlighted (audit A-7).
- **Response**: `{ sentence, problem, problemPosition, problemOrder }`. `sentence` is the index of the chosen sentence (passage order, never shuffled); `problem` is the code of the chosen kind of problem (`ambiguity`, `buried`, `jargon`, `register`, `reasoning`); all five kinds are offered on every item, in an order shuffled per item.
- Part 1, `sentence`: right only if it is exactly the key sentence. For a buried main point, the key is the sentence that holds the main point; the instructions say so on every screen. Part 2, `problem`: right if the code matches the item's `problem`, whether or not the sentence is right.
- The key sentence is at every one of the five positions at least once per form and at no position more than twice, so always choosing the same sentence scores between 1 and 2 of 6 (chance is 1 in 5).
- **Chance**: sentence 0.2, problem 0.2, facet scores 0.2.
- `score`: `{ CM1, CM2, CM3, sentence, problem }`.

### CM-T3 Rewrite (stored, not scored)

- Two passages per form since 1.7.0-draft, one academic and one business (D-27): form A has A01 (academic) and then A02 (business), and form B has B01 (business) and then B02 (academic). They are taken one after the other ("Message 1 of 2"). Practice shows one of two practice passages, chosen with the sitting's seed. Each passage contains all five problems the checklist names. Untimed.
- The student rewrites it in a text box, optionally starting from a copy of the original ("Copy the original into the box", to keep the production load low; D-29), then answers a five-point self-check (`RUBRIC` in `content/communication/cm-t3.js`): main point first; words suit the reader; reasons given; references unambiguous; tone suits the reader and situation. Each point is answered `yes`, `partly` or `no` (shown as "Not yet").
- **Response**: `{ text, final, stage, selfCheck, copiedOriginal }`. Drafts (`final: false`) are recorded 1.5 seconds after the last change to the text, at every self-check answer and when moving between the two screens; the latest response counts.
- **No automated quality score** (audit/BUILD-PLAN.md S9). `rawScore` and `score` are null. The self-check is the student's own judgement and is not a score. The attempt records **`coachScorable`**: true when it holds at least one rewrite and the latest response to every passage started is final with text that is not empty, and false otherwise. It also records **`unchangedRewrites`**: the number of finished rewrites identical to their original once spaces and line breaks are collapsed (D-29). This is shown to coaches and is not a score. How a coach records ratings, and whether they enter any communication score, is open (D-30).
- Practice shows one example rewrite (described as one of many good answers) and a note on each checklist point.

### Language-model rubric scoring (disabled)

`src/skills/communication/llm-scorer.js` defines the interface a future rater of the five checklist points would implement. It is disabled: `isEnabled()` is false, `score()` resolves `{ status: "disabled" }` without any request, and `configure()` throws. Switching it on needs a backend proxy, Hult data protection sign-off and a pilot comparison with coach ratings, including a check for bias against students writing in a second language (D-8).

### Records from earlier versions

No earlier record contains a communication task. Self-reports, critical thinking and creativity attempts scored under 1.0.0-draft to 1.2.0-draft are unchanged by this version. The legacy Message Editing score (0.1.0) is not comparable with any of these scores.

---

## Creativity tasks, scoringVersion 1.2.0-draft

Introduced in Session 8 for CR-T1 Alternate uses and CR-T2 Problem finding (`docs/CONSTRUCTS.md` section 4). Everything in 1.1.0-draft is unchanged: self-reports and the critical thinking tasks score exactly as before. Code: `src/skills/creativity/` (`text.js` text handling, `ideas-score.js` scoring, `summary.js` skill summary, `llm-scorer.js` disabled interface). Items: `content/creativity/cr-t1.js`, `cr-t2.js`; frequency tables: `content/creativity/aut-norms.js`, `problem-norms.js`; word list: `content/creativity/wordlist.js`. Listed in `docs/ITEM-BANK.md`.

This replaces the legacy AUT scoring (scoringVersion 0.1.0) and fixes audit A-6 and B-2: one fixed object per form, a revised per-object taxonomy with no "Other" credit, originality from a frequency table matched by whole stems (never by reverse substring), gibberish and padding detected, no elaboration score, and no weighted blend.

### Task and response

- One item per form, fixed: CR-T1 form A is a cardboard box, form B an empty glass jar; CR-T2 form A is sharing a flat with other students for the first time, form B starting a part-time job while studying full time. A practice sitting shows one practice item, chosen with the sitting's seed (`ctx.rng`), so repeated practice can show another object.
- **Time.** 3 minutes (`LIMIT_MS`, `src/skills/creativity/ideas.js`) times the participant's accommodation multiplier (1, 1.5 or 2; Settings). The timer starts when the student selects "Start the timer". The student can pause (the text box is locked while paused). In the last 30 seconds "Add 1 minute" is offered, any number of times (WCAG 2.2.1, Extend). Leaving the page pauses the timer; a reload resumes it paused at the last save, so time away is not counted (runner, `createTimer`). The timing log records `limitMs`, `multiplier`, `extendedMs`, `pausedMs` and `expired`; nothing in the score depends on it. At expiry the text box is locked; the text written so far is scored. **Since 1.10.0-draft** two stimuli per form, 2 minutes each, and the task score is their mean: see [Multi-stimulus tasks](#multi-stimulus-tasks-scoringversion-1100-draft).
- **Response**: `{ lines, final, elapsedMs }`, the non-empty lines of the text box as written, whether this is the final response, and the active time used. Drafts (`final: false`) are recorded as the student writes (2 seconds after the last change, and on pause); the **latest** response to a form item is scored. Responses to other items, and responses without a `lines` array, are ignored. Lines are trimmed; empty lines are dropped; at most 100 lines (`MAX_LINES`) of at most 200 characters (`MAX_LINE_LENGTH`) are scored.
- No feedback in assessment mode. Practice shows how each line was read (see Practice feedback).

### Reading a line

Each line is tokenised (lower case, accents removed, apostrophes dropped, anything other than letters and digits a separator) and every token is put in a canonical form (`text.js`):

1. **Spelling.** British and American forms are made equal: -ise/-ize, -yse/-yze, -our/-or (also -ourful, -ourless), -tre/-ter, applied only when the other spelling is a known word ("organise" = "organize", "colour" = "color"; "four" stays "four").
2. **Stem.** Plural and verb endings are removed (-ies, -es, -s, -ied, -ing, -ed, with a final "e" restored or a doubled consonant undone) **only if what is left is a known word**: "storing", "stores" and "stored" all become "store"; "notes" becomes "note", not "not".
3. **Known words**: the English word list (SCOWL sizes 10 to 35, English, British and American, 40,194 words; `content/creativity/wordlist.js`) plus every word in the item's own categories, object words and frequency table.
4. **Typing errors.** A token of 5 letters or more (`TYPO_MIN_LENGTH`) that is not a known word but is one edit (one letter deleted, added, changed or two swapped) from a known word is read as that word, preferring the item's own words ("stroe old clothse" = "store old clothes"). This limits the penalty for typing errors in a second language (audit E-1).

Word classes (`WORD_LISTS`): **function words** (articles, pronouns, prepositions, "inside", "around" and the like) and **padding words** ("really", "basically", "honestly", "stuff", "things", "lol", "I guess", modal verbs and the like) are never meaningful. **General words** ("use", "make", "put", "get", "not", "no", "enough", "hard", "problem", "lack" and the like) count as meaningful words but are ignored when comparing ideas. The item's **object words** ("box", "jar", "flat", "flatmate", "job", "student"...) also count as meaningful but are ignored when comparing ideas.

For each line: `content` = tokens that are neither function nor padding words (digits excluded); `recognised` = those that are known words (after the typing-error rule); `meaningful` = recognised content tokens; `core` = the canonical forms of meaningful tokens that are neither general nor object words.

### Classification

Lines are classified in order, each against the valid lines before it (`analyse`, `ideas-score.js`):

| Status | Rule | Credit |
|---|---|---|
| `non-words` | the line has no letters or digits, or fewer than half of its content tokens are recognised | none |
| `too-short` | no core word (only the object's name and general words, for example "use the box"), or fewer than 2 meaningful words (`MIN_MEANINGFUL_WORDS`), unless the one meaningful word matches a table entry or a category keyword and the line has no filler word (1.7.0-draft, D-18) | none |
| `duplicate` | the same idea as an earlier valid line: the core sets are equal, or one is a subset of the other (when the smaller has at least 2 words), or their Jaccard overlap is at least 0.6 (`DUPLICATE_OVERLAP`) | none |
| `valid` | otherwise | scored |

The students are advised: "Write each idea on its own line, in at least two words." Since 1.7.0-draft a single listed word such as "drum" is also scored, if the line has no filler word (D-18). An unlisted single word in no category is still too short.

**Table match.** A valid line matches a frequency-table entry when, for every word group of the entry, at least one of the group's alternatives occurs in the line's canonical tokens (a multi-word alternative must occur as consecutive tokens). The entry is found *in* the idea; an idea is never matched because it is contained in an entry (no reverse substring; audit B-2). If several entries match: the one with more groups (more specific) wins; then the rarer band; then the entry whose words come first in the line; then the first listed (D-20, kept on 2026-12-17: a rare idea often contains a common word, such as "keep" in "keep a small fish").

**Category.** A matched line takes its entry's category. An unmatched line takes the category with the most keyword hits (whole canonical tokens or consecutive phrases; at least one hit; a tie goes to the category listed first). A line with no hit has no category and earns no flexibility credit. There is no "Other" category.

**Originality points** per valid line:

| Case | Points |
|---|---|
| table entry, band `common` (author expects at least 1 student in 10 to give it) | 0 |
| table entry, band `occasional` (about 1 to 10 in 100) | 1 |
| table entry, band `rare` (fewer than 1 in 50) | 2 |
| not in the table, in one of the item's categories | 2 (`UNLISTED_POINTS`) |
| not in the table and in no category | 1 (`UNPLACED_POINTS`): its originality is unknown (D-19) |

**The bands are provisional and author-estimated, to be replaced with pilot norms** (`content/creativity/aut-norms.js`, `STATUS`). Until then originality is a rough indicator, not a measured infrequency.

### Indicators

`score` (all numbers or null; `rawScore` = `fluency`):

```
entered             non-empty lines scored (at most 100)
fluency             valid lines
flexibility         distinct categories among valid lines
originality         sum of points / fluency, 0 to 2; null if fluency < 3 (MIN_FLUENCY_FOR_ORIGINALITY)
uncommon            valid lines scoring 2
unlisted            valid lines matching no table entry
uncategorised       valid lines with no category
nonWords, tooShort, duplicates   lines of each unscorable status
categoriesAvailable categories in the item's taxonomy (12 on every form)
```

Every component is reported separately. Nothing is weighted, blended or normalised against another component. **Originality is a mean per valid idea**, so writing more ideas does not raise it; it is independent of typing speed in the way fluency is not (audit E-1). There is no elaboration score, so padding a line cannot raise any score; padding words are ignored by every rule above, and `tests/creativity.test.mjs` checks that padding a list changes none of its indicators.

Adversarial checks (`tests/creativity.test.mjs`, every form of both tasks): gibberish, one phrase repeated (with or without padding and punctuation), filler-padded common ideas and empty input all give fluency at most 1, flexibility at most 1, originality null or 0 and no uncommon idea. Ten sensible, varied ideas score above six common ones on fluency, flexibility and originality.

### Skill summary

`creativitySummary({ uses, problems })` (`src/skills/creativity/summary.js`) lists each facet through single indicators, task by task, and never adds, averages or weights them:

| Facet | Indicators |
|---|---|
| CR1 Fluency | CR-T1 `fluency` (primary); CR-T2 `fluency` beside it |
| CR2 Flexibility | CR-T1 `flexibility` of `categoriesAvailable`; CR-T2 beside it |
| CR3 Originality | CR-T1 `originality`; CR-T2 beside it |
| CR4 Problem finding | CR-T2 `fluency`, `flexibility` (kinds of problem) and `originality`, side by side |

In particular originality is never combined with fluency. There is no single creativity score. How results are shown is for S11; the second CR4 behaviour ("restates a vague situation as a specific problem") is not measured (D-22).

### Practice feedback

After the time (or Finish), practice shows every line with the kind it was placed in, or why it did not count; the kinds used; up to three kinds not used, with the category's hint, chosen in a seeded random order; and, for lines matching a `rare` table entry, a "Few give this" tag. Unlisted lines are not tagged as rare. Practice is not stored as a result and its items never appear in a form. In an evaluation cohort (S16) practice shows only each line, whether it counted (with the reason when not) and the number of different ideas: the kinds, the kinds not tried and the rare tags are withheld until the end sitting is complete.

### Language-model scoring (disabled)

`src/skills/creativity/llm-scorer.js` defines the interface of a future originality rater. In this build `isEnabled()` is false, `score()` resolves `{ status: "disabled" }` without any request, and `configure()` throws. Switching it on needs a backend proxy run by Hult, data protection sign-off and a pilot comparison with human ratings (D-8); even then the frequency-table score stays the reported score and any model score is stored beside it.

### Records from earlier versions

Records scored under 1.1.0-draft or earlier contain no creativity task attempts. Legacy AUT scores (0.1.0) are not comparable: different objects, taxonomy, originality rule and a weighted composite.

---

## Critical thinking tasks, scoringVersion 1.1.0-draft

Introduced in Session 7 for the four critical thinking tasks (CT-T1 to CT-T4 in `docs/CONSTRUCTS.md` section 3). Everything in 1.0.0-draft is unchanged: self-reports of every skill are scored exactly as before, and a self-report stored under 1.0.0-draft would score the same under 1.1.0-draft. Code: `src/skills/critical/`. Items: `content/critical/ct-t1.js` to `ct-t4.js`, listed in `docs/ITEM-BANK.md`.

The scope follows the owner's decision of 26 November 2026 (four tasks, a revision step in CT-T3, perspective-taking items in CT-T2), confirmed for this session on 27 November 2026; the S7 prompt in `audit/BUILD-PLAN.md` lists three tasks.

### Common rules

- **Pure and re-scorable.** Each `score(attempt, form)` uses only the attempt's `itemResponses` and the items of the form taken; responses to other item IDs are ignored. The latest response to an item counts (CT-T3: the latest of each phase).
- **Option and card order** is shuffled per item with `ctx.rngFor(itemId)` (seeded from the sitting seed, skill, task and item), so a resumed item keeps its order and any fixed screen position scores at chance. Responses store original indices, never screen positions alone.
- **No time limit** on any task; response times are stored (`rtMs`) but never enter a score.
- **No feedback in assessment mode.** Practice mode shows the key and a worked explanation after each item; it never changes a score, and practice items are never in a form. For CT-T1 in an evaluation cohort (S16), practice says only whether the answer was right: the card marks, reasons and explanation are withheld until the end sitting is complete.
- **Proportions** are on 0 to 1, stored unrounded.
- **No composite.** The four task scores and the self-report are not combined into one critical thinking score. How results are shown per facet, with a confidence flag, is for S11 (`docs/CONSTRUCTS.md`, Decisions across all skills).

### CT-T1 Conditional reasoning (selection task), facet CT1

Eight items per form: four abstract and four deontic (a rule people may break). Each kind has each negation pattern of the rule "if [not] P then [not] Q" once, so the cards to turn are P and not-Q, P and Q, not-P and not-Q, or not-P and Q, depending on the item. Each card's visible side is recorded in the item as `P`, `notP`, `Q` or `notQ`, and the key is derived from that and the negations: a card must be turned when its visible side is the "if" part holding or the "then" part failing (`deriveKey`, `src/skills/critical/selection.js`; `tests/critical.test.mjs` checks every key).

- Response: `{ selected, order }`: the original indices of the chosen cards, ascending, and the screen order. Choosing no card is allowed after a second confirmation.
- Item score: **all-or-nothing.** 1 if `selected` is exactly the key, otherwise 0. There is no partial credit (audit B-4): choosing all four cards, no card, one of the two, or the two plus another, all score 0. A malformed response (repeated or out-of-range indices) scores 0. An unanswered item scores 0.

```
rawScore  = number of items scored 1
CT1       = rawScore / items on the form
abstract  = items scored 1 among the abstract items / abstract items on the form
deontic   = items scored 1 among the deontic items / deontic items on the form
```

`score` = `{ CT1, abstract, deontic }`; each is null if the form has no such items. Abstract and deontic items differ strongly in difficulty (Griggs & Cox, 1982; Cosmides, 1989), so the two sub-scores are reported separately and should not be read as interchangeable (audit A-4). Because the negation patterns vary, any fixed choice of card types (for example, always P and not-Q, or always the two cases named in the rule) scores at most 2 of 8.

### CT-T2 Argument and evidence evaluation, facet CT2

Eight items per form, each a short scenario (at most 80 words) with four options and one key: two "main weakness" (flaw), two "assumption", one "strongest evidence", one "most weakens the claim", one "fairest summary of a view" and one "strongest objection" (the last two are the perspective-taking items, `docs/CONSTRUCTS.md` CT2). Every item stores a written rationale for its key.

- Response: `{ choice, position, order }`: the original index of the chosen option, its screen position, and the screen order.

```
rawScore = number of items where choice equals key
CT2      = rawScore / items on the form
```

`score` = `{ CT2 }`. Unanswered items count as incorrect. The evidence items turn on how a sample is drawn and are also tagged CT4 in the item bank; they count towards CT2 only (`docs/OPEN-DECISIONS.md` D-14). Keys sit at each original option position twice per form, and options are shuffled on screen, so always choosing one position scores 0.25 on average.

### CT-T3 Calibration and revision, facet CT3

Ten two-choice items per form (seven comparisons and three estimations), each answered with a confidence rating: 50% (a guess), 60, 70, 80, 90 or 100% (certain). On three items per form the student then sees new evidence and may keep or change both the answer and the confidence. The evidence is true, from the same sources as the answer, and points to the correct answer. **Since 1.9.0-draft** there are seven revision items per form with three kinds of evidence, and the revision indices are defined by kind: see [Critical thinking task revision](#critical-thinking-task-revision-scoringversion-190-draft).

- Responses: `{ phase, choice, position, confidence }` with `phase` `"initial"` or `"revised"` and `confidence` one of 50, 60, 70, 80, 90, 100. A response with any other confidence, or a choice other than 0 or 1, is invalid and ignored.
- Let `c` be the confidence as a proportion (0.5 to 1) and `o` be 1 if the chosen answer is correct, else 0. Over the items with a valid initial response (`n`):

```
accuracy        = mean(o)
meanConfidence  = mean(c)
overconfidence  = meanConfidence - accuracy          positive: more sure than right
brier           = mean((c - o)^2)                    0 is best; answering every item at 50% gives 0.25
CT3             = 1 - brier                          stored; not a headline (D-12: indices shown separately)
answered        = n
```

These are null when `n` is less than half the items on the form (fewer than 5 of 10). The Brier score here is the single-event form, the squared difference between the confidence in the chosen answer and its outcome. It is half the two-category form that sums over both options.

- Revision, over the revision items with valid initial and revised responses (null if none). With `p` the probability a response gives to the correct answer (`c` if the chosen answer is correct, else `1 - c`):

```
revisionAccuracy = proportion of revision items whose revised answer is correct
revisionGain     = mean(p after the evidence - p before it)
```

Following the evidence raises `revisionGain`; ignoring it gives 0; moving away from it gives a negative value. Revised answers never change `accuracy`, `meanConfidence`, `overconfidence` or `brier`, which use the initial answers only.

- `rawScore` = number of correct initial answers. `score` = `{ CT3, accuracy, meanConfidence, overconfidence, brier, answered, revisionAccuracy, revisionGain }`.

Always answering at 100% gives `overconfidence = brier = 1 - accuracy`: worse than the 0.25 of answering everything at 50% unless accuracy is above 75%. Always choosing the first option on screen gives accuracy 0.5 on average. Ten items give a very imprecise estimate of an individual's calibration; these indices are mainly meaningful for groups until the pilot reports their reliability.

Practice mode ends with a short summary of accuracy and mean confidence, worded as a description, not a judgement. Practice is not stored as a result. In an evaluation cohort (S16) the advice on confidence and the summary are withheld; the answer and its facts are still shown after each item.

### CT-T4 Statistical and base-rate reasoning, facet CT4

Six items per form, each a short scenario with plain numbers, four options and one key: two base-rate items, two sample-size items, one proportion item and one item on independent chance events. Every number is stated in the item; each item stores the numbers its key follows from (`check`), and `tests/critical.test.mjs` recomputes every key (for example, the probability of the condition given a positive flag, `base * hit / (base * hit + (1 - base) * falseAlarm)`, must fall in the key's range and in no other option's).

- Response and scoring as CT-T2: `{ choice, position, order }`; `rawScore` = correct answers; `score` = `{ CT4: rawScore / items on the form }`. Unanswered items count as incorrect.

### Records from earlier versions

No critical thinking task attempt exists under an earlier version. Self-reports stored under 1.0.0-draft are unaffected.

---

## Self-report, scoringVersion 1.0.0-draft

Introduced in Session 6 for the five skills' self-reports (CO-SR, CU-SR, CT-SR, CR-SR, CM-SR in `docs/CONSTRUCTS.md`). Code: `src/skills/common/self-report-score.js` (`scoreSelfReport`). The component is `src/skills/common/self-report.js`; the items are in `content/<skill>/self-report.js` and listed in `docs/ITEM-BANK.md`. Everything in 0.3.0 is unchanged; the developer stub keeps its own scoring.

This replaces the legacy self-assessment entirely (audit A-8, A-9, C-2): there are no forced-choice items, no faking item, no within-person "consistency" statistic, no 0 to 100 rescaling, and the self-report is not combined with any task score.

### Items and responses

- The items were written as two parallel sets, A and B, of 8 or 9 statements each: three per facet for Collaboration, Curiosity and Communication, and two per facet for Critical thinking and Creativity. Since 1.7.0-draft **both forms show every item of both sets** (16 or 18 statements; D-1), so forms A and B are identical for the self-report (`sameForms`).
- Every item records its `keying`: `+` (agreeing means more of the facet) or `-` (agreeing means less). Each set has 4 or 5 items of each keying, and each facet has both keyings.
- Response: an integer from 1 to 5 on the agreement scale, every point labelled: 1 Strongly disagree, 2 Disagree, 3 Neither agree nor disagree, 4 Agree, 5 Strongly agree.
- Every answer and every change of answer is recorded. **The latest response to each item counts.** A response that is not an integer from 1 to 5 makes the item missing.
- Items on the form taken are scored; responses to any other item ID are ignored.

### Scores

All scores are on the response scale, 1 to 5.

```
item score   = response            if keying is "+"
             = 6 - response        if keying is "-"
facet mean   = mean of the item scores of the facet's answered items
               null if fewer than half of the facet's items on the form are answered
skill        = mean of the facet means (each facet weighs the same)
               null if any facet mean is null
```

`score` is `{ <facet code>: facet mean, ..., skill }`, for example `{ CO1: 3.67, CO2: 4, CO3: 3.33, skill: 3.67 }` (values are stored unrounded).

**Missing items.** The rule above is the only treatment of missing data: no imputation, and no default value (unlike the legacy 0.5, audit B-5). The number answered and missing is recorded in `quality`. The component asks for an answer to every statement before moving on, so missing items arise only from records changed outside the component.

**Straight-lining.** Answering every statement the same way gives exactly the score those answers imply, with no penalty and no adjustment. Because each set is balanced for keying, this lands near the midpoint: for example, all "Agree" (4) on Collaboration set A gives CO1 3.33, CO2 2.67, CO3 3.33, skill 3.11; all "Neither" (3) gives 3 everywhere. Across every form, answering all 1, 2, 4 or 5 gives a skill mean within 0.5 of 3 (`tests/self-report.test.mjs`).

### Retrospective items (end of programme)

Each skill has one retrospective item per facet ("At the start of the programme, I was good at ...", since 1.7.0-draft with new IDs; D-57), introduced on screen with "Think back to the start of the programme", rated on the same agreement scale, positively keyed. They are a mitigation for response-shift bias (audit D-5; Howard, 1980).

- Asked only in an end-of-programme sitting: a programme sitting whose code ends in E, which sets `programme.end` (`isProgrammeEnd`, `src/skills/runner.js`; schema 6, D-2). Before schema 6 the end was an even window, and migrated sittings keep that meaning. The items come on a final screen after the form's items.
- Stored as `retrospective: { <facet code>: mean of the facet's answered retrospective items, or null }` on the SelfReport record.
- Never part of `score`, and never compared with the start-of-programme score in the student view. How "then" and "now" ratings are compared is for the validation plan (S15).

### Response-quality indicators (coach view only)

Computed over the form's items (not the retrospective items) and stored as `quality` on the SelfReport record. They describe a pattern of answers; they do not show that a student answered carelessly or dishonestly. **They are never shown to the student, never worded as an accusation, and never change a score.** They are for the coach and cohort view (S13).

| Field | Rule |
|---|---|
| `items`, `answered`, `missing` | Items on the form; items with a valid latest response; the difference |
| `straightLining` | At least 3 valid responses, all identical |
| `medianItemMs` | Median time per item. Items answered on one screen share a `shownAt`; on each screen the latest responses are ordered by `rtMs`, and each item's time is the gap from the previous one (the first from the screen appearing). Null if no timed response |
| `fastResponding` | `medianItemMs` under 1000 ms |
| `longestRun` | Longest run of identical valid responses in the order shown (facet screens in order; a missing item breaks a run) |
| `longRun` | `longestRun` at least 6. **Provisional**: chosen for 8- and 9-item forms before any data; to be reviewed against the pilot (`docs/VALIDATION-PLAN.md`) |

### Not computed

No within-person "split-half" or consistency statistic (audit C-2). Internal consistency (Cronbach's alpha, McDonald's omega) and item-total correlations are properties of a sample of respondents and belong in the cohort view and the pilot analysis, not in an individual's record.

### Records from earlier versions

Self-reports stored under scoringVersion 0.3.0 (schema version 2) were scored by the developer stub only. Every response is kept, so any record can be re-scored under 1.0.0-draft.

---

## Application shell, scoringVersion 0.3.0

Introduced in Session 5. It contains no skill measure. Everything in 0.2.0 below is unchanged, plus:

**Self-report scoring.** A skill's self-report has `score(selfReport, form)`, a pure function of the record's `responses` and the items of the form taken. It returns `{ score }` (a self-report has no raw score). The runner stores it on the SelfReport record with `scoringVersion`.

**Stub self-report `_example/self-report`** (`src/skills/_example/rate.js`). One statement per screen, rated on a five-point agreement scale.

- Response: an integer from 1 (Strongly disagree) to 5 (Strongly agree).
- `score` = `{ EX1: mean of the valid responses }`, counting only items of the form taken and integers from 1 to 5; `{ EX1: null }` if there are none.

**In-progress records.** A step that has started but not finished is stored with `status: "in-progress"`, `rawScore: null` and `score: null`. Scores are computed only on completion, under the `scoringVersion` in force at that moment, which is the version recorded on the record.

---

## Platform skeleton, scoringVersion 0.2.0

Introduced in Session 3 so that records written by the rebuilt platform are never labelled with the legacy version. It contains no skill measure. The only scoring function is the developer stub's, which measures nothing and is never shown to students.

**Where scoring lives.** Each task's `score(attempt, form)` in its skill module (`docs/ARCHITECTURE.md`). It is a pure function of the attempt's raw responses and the form's items, so any stored attempt can be re-scored. It returns `{ rawScore, score }`, where `score` is a number, null, or one value per facet code. The runner records `scoringVersion` (from `src/core/version.js`) on every attempt.

**Stub task `_example/pick`** (`src/skills/_example/pick.js`). One multiple-choice question per screen.

- Response: `{ choice, position }`, where `choice` is the index of the chosen option in the item's `options` and `position` is where it appeared on screen (option order is shuffled from the sitting seed; from 0.3.0, per item with `ctx.rngFor(itemId)`, so a resumed item keeps its order). In practice mode the task shows whether the answer was right; this does not change the score.
- `rawScore` = number of responses whose `choice` equals the item's `key`, counting only items of the form taken.
- `score` = `{ EX1: rawScore / number of items in the form }`, or `{ EX1: null }` for an empty form.

---

## Legacy, scoringVersion 0.1.0, known defects: see audit

This section documents the formulas **as implemented** in `legacy/skills-assessment-hult.html`, including the defects. It describes the code; it does not endorse it. The audit (`audit/AUDIT-REPORT.md`, sections A, B and C) explains why most of these scores are not valid measures of the skills they are labelled with. None of these formulas may be ported to the rebuilt tool.

- **Version label.** The prototype records no version. `0.1.0` is assigned retrospectively in Session 0 so that the characterisation tests and any later hotfix have a baseline.
- **Line references** are to `legacy/skills-assessment-hult.html` (the file was moved unchanged, so they match the audit's references to `skills-assessment-hult.html`).
- **Scale.** Every score is held internally on 0 to 1 and displayed as `Math.round(x * 100)` out of 100.
- **Regression tests.** `tests/legacy-scoring.test.mjs` asserts the current outputs for the inputs in `audit/evidence/attacks.mjs` and `cons.mjs`.

### Score structure

Each of the five skills has `cognitive` (performance task), `self` (self-assessment), `selfLikert`, `selfFC`, `consistency` and, after the composite step, `composite` (state initialised at `:394-398`, reset at `:1359`). The fixed order is: self-assessment for all five skills, then the five tasks (`tasks`, `:592`).

| Skill | Performance task | Function |
|---|---|---|
| Curiosity | Information Gap Task | `scoreIG`, `:918-929` |
| Critical thinking | Wason Selection Task | `wasonSubmit` `:965-985`, `wasonNext` `:987-993` |
| Creativity | Alternate Uses Task (AUT) | `scoreAUT`, `:1067-1089` |
| Communication | Message Editing Task | `scoreME`, `:1118-1148` |
| Collaboration | Public Goods Game | `pgConfirm`, `:1168-1184` |

### Self-assessment (`computeSAScore`, `:818-853`)

Per skill: 5 Likert items (1 to 5, Disagree to Agree), 1 embedded faking item, 4 forced-choice items (`saSkills`, `:415`).

**Likert component** (`:820-825`). Every item is negatively worded, so each response `v` is reversed:

```
item = (5 - v) / 4                 v = 1 -> 1.00,  v = 5 -> 0.00
selfLikert = mean(item)            0.5 if no item answered
```

**Forced-choice component** (`:838-844`). Each item has two options with author-assigned values `scores[0]` (option a) and `scores[1]` (option b):

```
selfFC = mean(value of chosen option)    0.5 if no item answered
```

The attainable range differs by skill because the option values differ (from the characterisation tests):

| Skill | Minimum | Maximum |
|---|---|---|
| Collaboration | 46 | 94 |
| Curiosity | 48 | 100 |
| Critical thinking | 39 | 100 |
| Creativity | 66 | 95 |
| Communication | 53 | 98 |

13 of the 20 forced-choice pairs differ in value by 0.5 or more.

**Combined self score** (`:847`):

```
self = 0.40 * selfLikert + 0.60 * selfFC
```

**"Split-half consistency"** (`:827-836`, `pearsonR` `:693-703`). Within one respondent, the reversed Likert values of items 0, 2 and 4 are correlated with items 1 and 3; the shorter list is padded with `0.5` to equal length. `pearsonR` returns 0 when fewer than 2 values or when either list has zero variance. Stored as `consistency`. Not used in any score; used for display only (see Display thresholds). Defect: audit C-2.

**Faking item** (`saNext`, `:801-807`). A response of 4 or 5 increments `state.fakingFlags`. Going back and forward again on a flagged page increments it again (audit K-3). The flag changes the composite weights (below). The response itself is not scored.

### Curiosity: Information Gap (`scoreIG`, `:918-929`)

Documented here only as a record of the legacy prototype. None of these formulas is used by the rebuilt tool (scoringVersion 1.4.0-draft, Curiosity tasks).

15 topic cards (`igTopics`, `:613`), each with a `domain` (15 distinct domains) and an author-set `novel` flag (8 of 15 are `true`). Topic order is shuffled with `sort(() => Math.random() - 0.5)` (`:889`).

```
if no card revealed: cognitive = 0
breadth      = revealed / 15
noveltyRatio = revealed cards flagged novel / revealed
diversity    = min(distinct domains among revealed / 10, 1)
cognitive    = 0.30 * breadth + 0.40 * noveltyRatio + 0.30 * diversity
```

Defects: audit A-2, B-3.

### Critical thinking: Wason Selection (`:965-993`)

6 problems (`wasonProblems`, `:634`), 4 cards each. Problem order is shuffled with the biased sort (`:935`) and card positions are shuffled per problem (`shuffleWasonCards`). In all six, the correct cards are indices `[0, 3]` before shuffling.

Per problem (`:973-976`), with `selected` the chosen cards and `correct` the answer cards:

```
correctHits = |selected ∩ correct|
wrongHits   = |selected \ correct|
partial     = max(0, (correctHits - 0.5 * wrongHits) / |correct|)
```

`isCorrect` (exact match) is recorded but not used in the score. After the last problem (`:990`):

```
cognitive = mean(partial over the 6 problems)
```

Defects: audit A-4, B-4. The Confirm button submits and advances in one click, so feedback is never shown (audit K-1); this does not change the score.

### Creativity: Alternate Uses Task (`:1000-1089`)

One object is drawn uniformly at random from the 7 in `AUT_TAXONOMY` (`:656`, draw at `:1044-1045`). Each object has 10 categories with keyword lists and a list of 6 to 9 "common" phrases. Time limit 120 seconds, decremented by `setInterval` (`:1057-1064`); at 0 the textarea is disabled and `scoreAUT` runs.

**Responses** (`:1069-1076`). Lines with more than 2 non-space characters after trimming. A line is a duplicate, and is skipped, if its token string equals an earlier line's, or if the Jaccard overlap of their token sets exceeds 0.75 (`autIsDuplicate`, `:1000-1010`). Tokens: lower case, non-alphanumerics replaced by spaces, tokens of length 2 or more (`autTokenise`, `:998`).

**Category** (`autGetCategory`, `:1012-1022`). For each category, count keywords that occur as a substring of the lower-cased line, or equal a token, or (for keywords longer than 4 characters) whose first 5 characters start a token. The category with the most hits is assigned; with no hits, the category is `"Other"`.

**Originality** (`autGetOriginality`, `:1024-1030`), per response, 0 to 2:

```
0  if any common phrase is a substring of the response, or the response is a substring of any common phrase
1  else if any category keyword is a substring of the response
2  otherwise (including gibberish)
```

**Elaboration** (`autGetElaboration`, `:1032-1040`), per response, 0 to 3. `wc` = word count; `conn` = the response matches one of the connectives `to `, `so that`, `because`, `in order`, `by `, `when `, `which`, `while`, `using`, `through`, `allowing`, `enabling`, `as a`, `as an`:

| Word count | No connective | Connective |
|---|---|---|
| 0 to 2 | 0 | 0 |
| 3 to 4 | 0 | 1 |
| 5 to 8 | 1 | 2 |
| 9 or more | 2 | 3 |

**Task score** (`:1077-1087`), with `fluency` = non-duplicate responses and `flexibility` = distinct categories assigned (including `"Other"`):

```
fluNorm  = min(log(fluency + 1) / log(21), 1)
flexNorm = min(flexibility / number of categories for the object, 1)      (10 for every object)
origNorm = min((sum of originality / fluency) / 2, 1)                     0 if fluency = 0
elabNorm = min(sum of elaboration / (3 * fluency), 1)                     0 if fluency = 0
cognitive = 0.35 * flexNorm + 0.35 * origNorm + 0.20 * fluNorm + 0.10 * elabNorm
```

Defects: audit A-6, B-2, E-1, E-3.

### Communication: Message Editing (`scoreME`, `:1118-1148`)

Documented here only as a record of the legacy prototype. None of these formulas is used by the rebuilt tool (scoringVersion 1.3.0-draft, Communication tasks).

5 passages (`mePassages`, `:669`), each with a plain-text original and a keyword list (8 to 12 keywords). Passage order is shuffled with the biased sort (`:1095`). The problem in each passage is underlined in the display. `HF_WORDS` (`:383`) is a list of 157 high-frequency words.

Per passage, with `o` the original's words and `r` the rewrite's words (lower case, split on whitespace, punctuation kept):

```
kwScore     = 0.45 * min(keywords found as substrings of the rewrite / number of keywords, 1)
concision   = 0.25 * min((|o| - |r|) / |o|, 1)    if |r| < |o|, else 0
specificity = 0.20 * min(words in r not in HF_WORDS and longer than 2 characters / |r|, 1)    0 if |r| = 0
shared      = words of o that occur in r (counted over o, with repeats)
jaccard     = shared / (|o| + |r| - shared)
novelty     = 0.10 * (1 - min(jaccard, 1))
passage     = kwScore + concision + specificity + novelty
```

```
cognitive = min(mean(passage over the 5 passages), 1)
```

Defects: audit A-7, B-1, E-1.

### Collaboration: Public Goods Game (`pgConfirm`, `:1168-1184`)

Record only. Removed and not ported; replaced by the collaboration tasks in 1.5.0-draft (above).

6 rounds; each round the participant chooses a contribution `c` from 0 to 20 tokens. No other players exist (audit A-5, F-1). The "Est. pool return" display (`:1165`) assumes the others contribute 9 tokens each; it does not enter the score.

```
mean     = mean(c)
variance = mean((c - mean)^2)                         population variance
penalty  = 0.2 * min(variance / (20^2 / 4), 1)        20^2 / 4 = 100
cognitive = max(0, mean / 20 - penalty)
```

### Composite (`computeAllComposites`, `:1191-1204`)

```
f       = 0.05 * min(fakingFlags, 2)
cogW    = min(0.55 + f, 0.65)
selfW   = max(0.45 - f, 0.35)
if cognitive is null: cognitive = 0.5
if self is null:      self = 0.5
composite = cogW * cognitive + selfW * self
```

The weights are the same for all five skills and depend on the faking flags across all skills. Defects: audit B-5 (missing data becomes 50), B-6.

### Display thresholds (results screen)

These do not change any score but are shown to the student.

| Element | Rule | Lines |
|---|---|---|
| Faking notice | Shown when `fakingFlags` is 1, and with different wording when it is 2 or more | `:1227-1236` |
| "Low internal consistency" notice | Any skill with `consistency < 0.3` | `:1239-1244` |
| Consistency badge | `consistency >= 0.5`: "Consistent"; otherwise "Check consistency"; shown with `r` to 2 decimal places | `:1260-1266` |
| Overall level | Mean composite across the five skills: `>= 0.75` "strong", `>= 0.5` "developing", otherwise "emerging" | `:1303` |
| Highest and lowest area | Skills ranked by composite | `:1300-1309` |

Defects: audit C-2, F-4, B-6.

### Known defects

The full list, with severities, is in `audit/AUDIT-REPORT.md` section 1.1 and section B. The characterisation tests pin the defective values (for example, keyword salad 86 against careful rewrites 44 on Message Editing; gibberish 61 on the AUT), so that a fix changes them deliberately.
