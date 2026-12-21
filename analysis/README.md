# Pilot analysis scripts

Scripts that run the pilot analyses of `docs/VALIDATION-PLAN.md` (Analyses and Validity) on the merged cohort CSV files. Session 15; the validity strand is Session 17; the CT-T1 matching split and the CT-T3 Brier decomposition are Session 19. Development tools: they run in Node 18 or later, need no installation, reuse the tool's own statistics (`src/stats/`), CSV parser (`src/report/csv.js`), item content and RCI formula (`src/report/rci.js`), and make no network calls. They are never loaded by the student tool or the coach view.

**Status.** Tested on hand-worked examples and on synthetic data only (`tests/analysis.test.mjs`). Every cut-off and minimum sample size is a `PLACEHOLDER:` until Hult confirms it in `docs/VALIDATION-PLAN.md` (D-51, D-62); until then the scripts compute and report every statistic but apply no decision rule. An independent check in R or SPSS is outstanding (R-20). Written in Node; R is an option if the owner prefers (D-66).

## Input

The three files from `cohort.html`, Export the cohort, after importing every pilot student's JSON export:

| File | Rows | Used for |
|---|---|---|
| `responses.csv` | one per recorded item response | item matrices (self-report answers, task `correct`) |
| `scores.csv` | one per stored score value | equating, test-retest, SEM, RCI, active time, response-quality flags; `scaleArm`, the self-report response-scale arm (S18) |
| `sittings.csv` | one per sitting | programme window, form, start time, language background (S15; D-64) |

Files written before S18 lack the `responseScale` and `scaleArm` columns and are refused; import the students' JSON files into the coach view of this build and export the cohort again.

Formats: `docs/DATA-SCHEMA.md`, CSV export. Only rows with `evaluationConsent` true, from assessment sittings in a programme window, are used; practice and self-directed sittings are left out and counted. Item keying and form membership are read from this build's content files, so run the scripts with the build the pilot used (`appVersion` in `sittings.csv`).

### external.csv (optional, S17)

Scores on measures given outside the tool, for the validity strand (`docs/VALIDATION-PLAN.md`, Validity). **No item of any external instrument is in the tool or the repository**; Hult gives the measures under each instrument's own terms (R-25). One row per participant per measure per administration:

| Column | Content |
|---|---|
| `participantId` | the pseudonymous code from the student's export, as in `sittings.csv` |
| `measureId` | one of the identifiers in `lib/measures.js` (`aot`, `nfc-short`, `ec-interest`, `ec-deprivation`, `ibs`, `admc-overconfidence`, `peer-rating`, `coach-writing`, five `ipip-*`, `social-desirability`, `english-reading`, `berlin-numeracy`) |
| `score` | a number; higher is more of the construct |
| `date` | `YYYY-MM-DD` or a full ISO 8601 time |

Rows for students outside the pilot sample, unknown measures, non-numeric scores and unreadable dates are left out and counted; the earliest of repeated rows is kept. The file is written like the other CSV files (header row, RFC 4180 quoting). Without `--external` the analysis computes only the correlations within the tool.

## Running

```sh
node analysis/run.js --responses responses.csv --scores scores.csv --sittings sittings.csv --external external.csv --out analysis/output/pilot
```

Options: `--external` (the file above), `--out` (default `analysis/output/`, git-ignored: never commit real data or output) and `--config settings.json`, a JSON file with the same shape as `PILOT_CONFIG` in `config.js`, merged over it, for example `{ "programmeCodes": ["PILOT"], "minN": { "dif": 50 } }` (the number is an illustration of the format, not a proposal). Set values only once they are recorded in `docs/VALIDATION-PLAN.md`.

On the synthetic fixture:

```sh
npm run analysis:synthetic
```

## Output

| File | Contents |
|---|---|
| `report.md` | Summary: settings, sample, alpha and omega per scale, the wording (method) factor per self-report scale and the self-report response-scale arms (S18), decision-rule status, DIF, equating, test-retest with SEM and the RCI check, practice exposure by task and the change with practice as a covariate (S16), validity (external measures supplied, multitrait-multimethod summary per skill, matrix of the scores within the tool, scores against the external measures, each score's correlation with the reading and reasoning covariates), CT-T1 matching-consistent and matching-inconsistent items and the CT-T3 Brier decomposition with revision by evidence kind (S19), active time per step |
| `scales.csv` | Per skill, step, form, response-scale arm (`responseScale`, self-reports only, S18) and facet: n, alpha with bootstrap interval, omega, the method-factor model (`mfUsable`, `mfOmegaTotal`, `mfOmegaHierarchical`, `mfMethodShare`, `mfSrmrOne`, `mfSrmrMethod`, `mfNegative`, `mfPositive`; S18, `lib/method.js`), mean and SD of item means, alpha without flagged self-reports, DIF group sizes; for CT-T1 (S19, D-74) the number of matching-consistent and matching-inconsistent items, the proportion correct on each and the difference (`matchConsistentItems` to `matchDifference`) |
| `items.csv` | Per item (and arm, `responseScale`): difficulty, item-rest correlation, alpha if deleted, modal share, loading, general and method loadings of the method-factor model (S18), MH or SMD statistics, and the status of rules IR-1 to IR-7 (`review`, `pass` or `not applied`); `matching` for CT-T1 items (S19) |
| `measures.csv` | Per score measure: first-sitting mean and SD, equating (form difference with interval, linear constants, order effects), retest (pairs, exclusions, r with interval, ICCs, mean change), SEM, change at the RCI criterion, RCI check; since S16 the change from window 1 to window 2 with practice as a covariate (`practiceN` to `practiceNote`: n, participants with practice, raw mean change, adjusted change b0 and practice slope b2 with t intervals; `docs/VALIDATION-PLAN.md` analysis 9) |
| `durations.csv` | Active time per step at the first sitting (median, quartiles, 90th percentile) against `estMinutes`, and for timed steps the number of attempts and of attempts the student extended (`timedAttempts`, `extendedAttempts`; D-21) |
| `practice.csv` | S16 (D-69): per practice task, at windows 1 and 2, participants with a practice record and without one, mean and median attempts, share with any practice, median active minutes; and attempts between the windows, with the number of participants whose count fell (browser data lost) |
| `validity.csv` | One row per pair of scores, and per score and external measure: skills and methods, block of the multitrait-multimethod matrix (`same skill, different method`, `different skill, same method` and so on), predicted relation (`convergent`, `criterion`, `discriminant`, `covariate`), n, r with its Fisher interval, the covariates controlled, n and r of the partial correlation with its interval, status (`consistent`, `inconsistent`, `descriptive`, or `not applied` with the reason) |
| `calibration.csv` | S19 (D-73): CT-T3 per form, pooled over the group: respondents, responses, accuracy, Brier score and its Murphy decomposition (`calibration`, `resolution`, `uncertainty`), and for each kind of evidence (diagnostic, non-diagnostic, misleading) the number of revised answers and the mean change in the probability given to the correct answer |
| `gstudy.csv` | S20 (P-3): for CR-T1, CR-T2, CU-T2 and CO-T2, per form and headline indicator, the persons x stimuli analysis of variance on complete cases: respondents, complete cases, grand mean, mean squares, the person, stimulus and person-by-stimulus (with error) variance estimates and their shares, which estimates were truncated at 0, E rho^2 (`g1` to `g4`) and Phi (`phi1` to `phi4`) for 1 to 4 stimuli, and the order difference (second shown minus first) with its interval. Read from the per-stimulus rows of scores.csv (scale `stimulus`) |
| `rci-candidates.json` | Candidate RCI parameters in the shape of `RCI_CONFIG.parameters`, marked "not applied" (D-44) |

No output describes an individual student. The RCI check counts retest pairs beyond the criterion and names no one.

## Files

| File | Contents |
|---|---|
| `run.js` | Command line: reads the files (and `--external`), runs every analysis, writes the output |
| `config.js` | `PILOT_CONFIG`: windows, retest interval, groups, intervals, bootstrap, minimum n and rule cut-offs (placeholders), validity covariates and cut-offs (S17) |
| `lib/read.js` | Parsing and filtering of the three CSV files |
| `lib/data.js` | Item matrices per scale, score tables per measure, equating and retest pairs, active times |
| `lib/analyse.js` | Runs every analysis |
| `lib/omega.js` | One-factor principal-axis model and omega total |
| `lib/method.js` | S18: general factor plus a method factor for negatively keyed items (unweighted least squares), omega total and hierarchical, method share, SRMR of both models |
| `lib/dif.js` | Mantel-Haenszel and standardised mean difference, matched on the scale total |
| `lib/equating.js` | Counterbalanced mean and linear equating with bootstrap intervals |
| `lib/retest.js` | Pearson r with Fisher interval, ICC(A,1) and ICC(C,1) |
| `lib/sem.js` | SEM, change at the RCI criterion, RCI check |
| `lib/practice.js` | Practice exposure by task, ordinary least squares, and the change with practice as a covariate (S16) |
| `lib/calibration.js` | S19: the Murphy decomposition of the Brier score and the CT-T3 revision by evidence kind, as group statistics |
| `lib/gstudy.js` | S20: `personByStimulus` (crossed p x s variance components, truncation, decision study), `gStudyAnalysis` (per multi-stimulus task, form and indicator, with the order difference) |
| `lib/distributions.js` | Incomplete gamma, normal and chi-square distributions |
| `lib/rules.js` | Item decision rules IR-1 to IR-7 |
| `lib/external.js` | Reading and filtering of `external.csv` (S17) |
| `lib/measures.js` | The score units, the external measures and the predicted relation of each pair (S17) |
| `lib/correlate.js` | Pearson and partial correlation with Fisher z intervals, alignment of participants (S17) |
| `lib/validity.js` | Matrix, convergent and discriminant blocks, Campbell and Fiske summary, covariate table (S17) |
| `lib/report.js` | Markdown summary, CSV tables, candidate RCI parameters |
| `fixtures/synthetic/` | SYNTHETIC test data (see its README); `npm run synthetic` regenerates it with `tests/write-synthetic-pilot.mjs` |

Formulas are in the header comment of each file and in `docs/VALIDATION-PLAN.md`, Analyses.
