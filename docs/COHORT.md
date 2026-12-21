# Coach and programme view

**Purpose.** Specifies `cohort.html` (Session 13): how it reads many students' export files, who is included in which analysis, and the exact method behind every statistic it shows. Code: `src/cohort/` (page, import, analyses, histogram) and `src/stats/` (statistics functions). Tests: `tests/stats.test.mjs` (hand-computed fixtures), `tests/cohort.test.mjs`, `tests/e2e/cohort.e2e.mjs`.

**Status.** Every output is descriptive. No statistic here has been checked against pilot data, and the sample size needed before any of it is interpreted is not decided (D-51). Item content is draft (R-2, R-3). Nothing on this page may be used to describe or judge an individual student.

## What the page does and does not do

- Runs entirely in the coach's browser, like the student tool (CLAUDE.md, Technical conventions 4). Files are read with the File API from a file picker or drag and drop.
- **Stores nothing.** The files are held in memory only: closing or reloading the page clears them, and the page never touches `localStorage` or any other browser storage (`tests/e2e/cohort.e2e.mjs` fails if it does). The coach keeps the files themselves (D-56).
- Sends nothing anywhere. The only output is the three CSV files the coach chooses to download.

## Import

`addFiles()` in `src/cohort/load.js`. Each file is handled on its own; a file that fails is refused with a plain message, and the other files are still read.

1. **Read and check** with the student import's own `readExportFile()` (`src/report/merge.js`): JSON, `format: "skills5c-export"`, a known schema version (a newer one is refused), record lists that are lists of objects; then **migrate** to the current schema version. See `docs/DATA-SCHEMA.md`, Import.
2. **Validate** every record with `validate()`. An invalid record is left out and reported. A file must hold exactly one participant, and its `participantId` must match it.
3. **Deduplicate and merge**, per participant code, across every file read so far:
   - Records merge by ID. A record already held is kept, except that an in-progress record (or an incomplete sitting) is replaced by a complete copy from a later file.
   - At most one assessment sitting per skill per window, and one record per step in an assessment sitting (the same rules as the student import). A different one is skipped and reported.
   - A file that adds nothing is reported as a duplicate.
4. **Consent (b).** The participant record and `evaluationConsent` are taken from the file with the latest `exportedAt`. A student who withdraws consent in Settings and exports again is therefore excluded even if an older file said yes, and an older file read later does not bring consent back (`docs/CONSENT.md`, commitment 4; D-53).
5. **Rescore** every complete record whose `scoringVersion` is not the current one, from its raw responses, with `rescoreRecords()` (`src/report/rescore.js`; `docs/SCORING.md`, Rescoring), so every analysed score is on the same rules. A record that cannot be rescored keeps its stored score and is reported.

**Removing a student** (`removeParticipant()`; "Remove this student's records" under Individual records) takes every record of a code out of the page and the analyses, for a student who withdraws (`docs/CONSENT.md`, commitment 3). The coach must also delete the files from their own storage.

## Who is included

| View | Participants | Sittings |
|---|---|---|
| Completion, Distributions, Item analysis, Start and end, Response quality, Language background, Export | Only those whose latest file has `evaluationConsent: true` (`evaluationSet()`) | Assessment only (Completion also counts practice). Practice is never evidence |
| Individual records | Every participant whose file the coach imported, with their consent status shown | All, including practice and unfinished sittings |

The decision to restrict the completion and quality summaries and the export to consenting students, and to allow drill-down for every imported file, is D-54. Individual records show values side by side only; no change is worked out for an individual (global rule; audit D-3).

**Analysis groups.** A sitting's group is `practice`, `self` (self-directed assessment) or `programme-<window>` (`groupOf()`). Window 1 is labelled the start of the programme and window 2 the end (`docs/DATA-SCHEMA.md`, Windows).

## Views and methods

### Completion

Per skill, mode and group: distinct students with a sitting, sittings, sittings with `completedAt`, and complete step records out of step records started (`completion()`).

### Distributions

Per skill and group, one histogram per stored score measure (`<step>.<field>`, as in `scores.csv`), from `scoreTable()`, which reuses the export's `scoreRows()`. Response-quality indicators, flags, active time (`<step>.activeMs`, scale `ms`, S14) and the per-stimulus values of multi-stimulus tasks (`<task>.stimulus.<itemId>.<field>`, scale `stimulus`, S20; the task's own measure is their mean) are excluded here (see Response quality); active time is a pilot measure of duration, not a skill measure, and appears in the drill-down and the cohort CSV files. Booleans count as 0 and 1. For each measure: n (non-empty values), empty values, mean, SD (n - 1), median (type 7 quantile), minimum and maximum.

Bins (`binsFor()`), from the measure's scale in `scores.csv`:

| Scale | Bins |
|---|---|
| `proportion` | 0 to 1, 10 equal bins |
| `binary` | 0 and 1 |
| `signed` | -1 to 1, 10 equal bins |
| `mean <a>-<b>` | a to b, 8 equal bins |
| anything else (`raw`, `count`, `ratio of ...`, not described) | whole numbers spanning at most 21 values: one bin per value; otherwise Sturges' rule, ceil(log2 n + 1) bins from the minimum to the maximum |

Each bin includes its lower edge and excludes its upper edge, except the last, which includes both. Each histogram is an SVG with `role="img"` whose title gives n and the count in every bin.

### Item analysis

**Scales** (`buildScales()`), per skill and form (A and B separately, since their items differ):

- each self-report facet, and the whole self-report (every non-retrospective item of the form), once for each response-scale arm with records (S18, D-72; labelled "agreement scale" or "frequency scale"), because answers on the two scales are not pooled. Item statistics use this build's items: answers to items retired in S18 (R-24) are not counted, so a self-report answered before S18 has missing values for the revised items. The Start and end and Distributions views use the stored scores, which pool the two arms; each student is on one arm in every sitting;
- each task with an item-level key (`itemCorrect`): CT-T1 to CT-T4, CM-T1, CM-T2 and the developer stub. Tasks without one (idea and question lists, CU-T1, CO-T1 while its keys are placeholders, CO-T2, CM-T3) have no item analysis.

**Rows.** One per student per form: their earliest complete assessment record of that step on that form (D-55).

**Item values.**

- Self-report: the latest answer to the item, reversed (6 minus the answer) for a negatively keyed item, so 5 always means more of the facet; null if not a valid answer.
- Task: 1 if correct and 0 if not, by the task's `itemCorrect` (`docs/SCORING.md`, Item-level correctness), from the latest response that `itemCorrect` can judge; null if none. For CT-T3 only the initial answer counts; the revised answer is a second phase of the same item (D-55).

**Statistics** (`src/stats/reliability.js`), on complete cases only (a student with any null on the scale is left out; n is shown beside the number of respondents):

- **Difficulty**: the item mean as a proportion of the item's range, (mean - min) / (max - min). For an item scored 0 or 1 this is the proportion correct (classical p); for a self-report item it is (mean - 1) / 4.
- **Item-rest correlation**: the Pearson correlation of the item with the sum of the other items of the scale (corrected item-total correlation). Undefined (shown as "not computed") when either has no variance.
- **Cronbach's alpha**: k / (k - 1) x (1 - sum of item variances / variance of the total), sample variances. Undefined below two items or two complete cases, or when the total has no variance.
- **Confidence interval for alpha**: percentile bootstrap. Complete cases are resampled with replacement 1,000 times with the seeded generator of `src/core/rng.js` (seed 1), so the same data always give the same interval; resamples in which alpha is undefined are skipped and counted. The interval is the 2.5th and 97.5th percentiles (type 7) of the resampled alphas.
- **Matching-consistent and matching-inconsistent items** (S19, D-74; `matchingSplit()`, `src/stats/matching.js`), CT-T1 only: the proportion correct over every answered response (not only complete cases) on the items whose key is the cards named in the rule (`matching: true`, two per form) and on the other items, and the difference. Choosing the cards named in the rule (matching bias; Evans & Lynch, 1973) solves the first set without reasoning, so a large difference means the heuristic may account for much of the score. Descriptive, with the same marker as the scale.

Every scale carries the marker **"Descriptive, requires n >= PLACEHOLDER: minimum n to be set in docs/VALIDATION-PLAN.md"** (`DESCRIPTIVE_NOTE`) until D-51 is decided. McDonald's omega (audit C-2) is not computed here: it needs a factor model, which the pilot analysis fits (`analysis/lib/omega.js`, `docs/VALIDATION-PLAN.md`, Analyses).

### Start and end of the programme

`startEnd()` and `pairedChange()` (`src/stats/paired.js`).

- **Pairs.** A student's value at a programme sitting in window 1 (start) and in window 2 (end), per skill and measure. Where a student has more than one sitting in a window, the earliest counts. Pairs with an empty value on either side are left out. Response-quality indicators, flags, active time and per-stimulus values (S20) are not compared; measures recorded only at the end (retrospective means) have no pairs.
- **Mean change** = mean of (end - start), with a t interval: mean ± t(0.975, n - 1) x SD / sqrt(n). The t quantile is computed from the regularised incomplete beta function (`src/stats/distributions.js`). No interval below two pairs.
- **Form order.** Shown for both orders together and separately for students who took form A first ("A then B") and form B first ("B then A"). In a counterbalanced cohort, change(A then B) = growth + (B - A) and change(B then A) = growth - (B - A), so the page shows the **form difference** estimate (change(A then B) - change(B then A)) / 2. A form difference far from zero means the forms are not equally hard and the change in either order alone is misleading (audit D-2). Since 1.7.0-draft both self-report forms show the same statements (D-1), so their form difference should be near zero.
- **Practice.** This view does not adjust for practice between the sittings. Students between a start and an end sitting see no explanation of how the tasks are scored (S16, D-69), but they may practise; the practice each did before each sitting is in `sittings.csv` for the pilot analysis (analysis 9 in `docs/VALIDATION-PLAN.md`). Gating applies to the student tool only; this page shows coaches every rule as before.
- **Attribution.** The section opens with the statement that a group-level change does not show that the programme caused it (audit D-4). No individual change is reported anywhere.

### Response quality

`qualitySummary()`: per skill, counts of complete assessment self-reports with each flag of `quality` (straight-lining, fast responding, long run, any missing answer, any of these), and of complete timed task attempts taken with an extra-time setting (`timing.multiplier` above 1), with time added (`timing.extendedMs` above 0, D-21) or with the time run out (`timing.expired`). Counts only. The flag thresholds are provisional (`docs/VALIDATION-PLAN.md`).

### Language background screen (DIF)

`difScreen()` and `difficultyByGroup()` (`src/stats/dif.js`). **Exploratory.**

- Groups come from the optional question "Is English your first language?" (`languageBackground.englishFirstLanguage`), present only when the student agreed to it. "No" is the focal group and "Yes" the reference group; "I prefer not to say" and no answer are left out.
- For each item of each scale (as in Item analysis): the difficulty in each group (available answers in that group) and the difference, focal minus reference, with the mean difference over the scale's items beside it. An item whose difference stands out from the scale's mean difference is a candidate for review.
- Not shown unless each group has at least 10 students on the scale and on the item (PROVISIONAL, `ANALYSIS_CONFIG.difMinGroupN`; D-52).
- It is a screen, not a DIF test: students are not matched on ability, so a difference may be a real difference between the groups. The matched methods (Mantel-Haenszel and the standardised mean difference) are in the pilot analysis (`analysis/lib/dif.js`).

### Cohort export

Three files for R, SPSS or Excel, `skills5c-cohort-<YYYY-MM-DD>-responses.csv`, `-scores.csv` and `-sittings.csv`: the rows of each consenting student's `responses.csv` and `scores.csv` (`docs/DATA-SCHEMA.md`, CSV export), concatenated, with the same columns, after rescoring; and, since S15, one row per sitting with the programme window, code, form and language background (`docs/DATA-SCHEMA.md`, sittings.csv; D-64), which the pilot analysis scripts (`analysis/`, `docs/VALIDATION-PLAN.md`) need to pair sittings and form language groups. Every row therefore carries `participantId`, `evaluationConsent` (always `true` here) and `scoringVersion` (the current one, except for records that could not be rescored). Practice rows are left out (D-49, decided 2026-12-17): the consent wording says practice is never recorded as evidence. The student's own export still includes them. Two measures added on 2026-12-17 appear in scores.csv and the distributions: `<task>.extendedMs` (time added by the student, D-21) and `cm-t3.unchangedRewrites` (D-29). Since S16 (D-69) `sittings.csv` also carries the practice done before each programme sitting: `practiceRecorded`, `practiceAttempts`, `practiceCompleted`, `practiceActiveMs` and `practiceByTask` (`docs/DATA-SCHEMA.md`, sittings.csv). They are counts taken from the student's own practice records, which are themselves never in the cohort files (D-49); the page shows no practice analysis, which is left to the pilot scripts (`analysis/lib/practice.js`).

## Provisional settings

`ANALYSIS_CONFIG` in `src/cohort/analysis.js`; listed in `docs/VALIDATION-PLAN.md`, Provisional rules.

| Setting | Value |
|---|---|
| `itemAnalysisMinN` | `PLACEHOLDER: minimum n to be set in docs/VALIDATION-PLAN.md` (D-51) |
| `difMinGroupN` | 10 per group (PROVISIONAL, D-52) |
| `bootstrapReps`, `bootstrapSeed` | 1,000 resamples, seed 1 |
| `level` | 0.95 for every interval |

## References

- Cronbach, L. J. (1951). Coefficient alpha and the internal structure of tests. *Psychometrika*, 16, 297–334.
- Hyndman, R. J., & Fan, Y. (1996). Sample quantiles in statistical packages. *The American Statistician*, 50, 361–365.
- Press, W. H., Teukolsky, S. A., Vetterling, W. T., & Flannery, B. P. (2007). *Numerical Recipes* (3rd ed.). Cambridge University Press.
- Sturges, H. A. (1926). The choice of a class interval. *Journal of the American Statistical Association*, 21, 65–66.

Bibliographic details were written from memory and are to be checked with the others under R-4.
