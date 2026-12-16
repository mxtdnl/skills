# Pilot analysis scripts

Session 15. Node scripts that run the pilot analyses of `docs/VALIDATION-PLAN.md` on the CSV files the tool exports. Development only: the tool never loads anything in this directory, and nothing here makes a network call.

**Status.** The scripts have been run only on synthetic data (`synthetic/`). Every cut-off that decides whether an item is flagged is a `PLACEHOLDER:` in `config.mjs` until Hult sets it with the pilot analyst (D-9). The statistics are checked against hand-worked values (`tests/analysis.test.mjs`) and not yet against a statistics package (R-20).

## Run

Requires Node 18 or later; no `npm install`.

1. Read the students' JSON export files into `cohort.html` and download the cohort `responses.csv` and `scores.csv`. The coach view keeps only students who agreed to programme evaluation, removes duplicates and rescores every record to the current scoringVersion (`docs/COHORT.md`). Students' own CSV files can be used too, but are not rescored.
2. Run, writing the output **outside the repository** or to `analysis/out/` (git-ignored). Real student data is never committed.

```bash
npm run analysis -- --out analysis/out skills5c-cohort-2027-02-01-responses.csv skills5c-cohort-2027-02-01-scores.csv
```

Any number of files, in any order, plain or gzip-compressed (`.csv.gz`). Files of several coaches can be given together; rows that are identical are read once.

To set the pilot's codes or cut-offs without editing `config.mjs`, pass a JSON file:

```bash
npm run analysis -- --config pilot-settings.json --out analysis/out responses.csv scores.csv
```

```json
{ "codes": ["PILOT27"], "cutoffs": { "itemAnalysisMinN": 0 } }
```

(The `0` above is not a proposal; every cut-off is Hult's to set.) Unknown keys are refused.

To try the scripts on the synthetic fixture:

```bash
npm run analysis -- --out analysis/out analysis/synthetic/SYNTHETIC-cohort-responses.csv.gz analysis/synthetic/SYNTHETIC-cohort-scores.csv.gz
```

## Input rules

`lib/load.mjs`. The CSV columns are in `docs/DATA-SCHEMA.md`, CSV export.

- Files exported before version 0.14.0 have no `windowId`, `sittingStartedAt` or `englishFirstLanguage` column and are refused with a message saying to download them from `cohort.html` again.
- Rows identical in every column are read once. Two score rows of the same participant, sitting and measure with different values are a clash: the first is kept and the clash listed in the report.
- A participant is left out if any of their rows, in any file, has `evaluationConsent` false (D-64).
- Only assessment sittings of programme windows are analysed; practice and self-directed sittings are left out. With `codes` set, only those programme codes.
- Per participant and skill, the earliest sitting in the main window (`mainWindow`, 1) and in the retest window (`retestWindow`, 2) are used (D-55).
- If the files hold more than one scoringVersion, the report says so: download the cohort files again so that every record is rescored.

## Output

| File | Contents |
|---|---|
| `report.md` | Input summary, form groups by language answer, cut-offs, and every table below in readable form. Labelled SYNTHETIC when the programme code starts with SYNTH |
| `reliability.csv` | Per skill, step, form and facet: respondents, complete cases, items, alpha with its bootstrap interval, omega, rule IR-7 |
| `items.csv` | Per item: answered, missing share, mean, difficulty, item-rest correlation, alpha if deleted, end-category share, loading, DIF statistics, rules IR-1 to IR-6 |
| `forms.csv` | Per measure at the main sitting: forms A and B, difference with Welch's interval, Cohen's d, mean and linear equating, rule FR-1 |
| `retest.csv` | Per measure and pair design (same form, A then B, B then A): r with a Fisher interval, ICC(A,1), mean change with a t interval, rule RR-1 |
| `forms-retest.csv` | Per measure: form difference and occasion effect from the counterbalanced retest pairs |
| `sem.csv` | Per measure and reliability source: SD, SEM, standard error of a difference, smallest reliable change (candidates for `src/report/rci.js`; D-44) |
| `durations.csv` | Active time per step and form (median, quartiles, maximum) beside `estMinutes` (D-58, D-59) |
| `quality.csv` | Self-report response-quality indicators: share flagged, or mean |

Numbers in the CSV files are written in full; an empty cell means not computed. Methods, and what each statistic can and cannot show: `docs/VALIDATION-PLAN.md`, Analyses.

## Files

| File | Purpose |
|---|---|
| `run.mjs` | Command line; `runAnalyses()`, `reportMarkdown()`, `reportCsvs()` |
| `config.mjs` | `PILOT_CONFIG`: codes, windows, retest interval, interval level, bootstrap settings, DIF groups, RCI criterion, and every cut-off (PLACEHOLDER) |
| `lib/load.mjs` | Reading, merging and filtering the CSV files |
| `lib/analyses.mjs` | Item matrices, scale and item statistics, form comparison, retest pairs and reliability, SEM, active time, quality |
| `lib/psychometrics.mjs` | Statistics not in `src/stats/`: normal distribution, omega (one-factor principal axis), Mantel-Haenszel and standardised-difference DIF, ICC(A,1), Fisher and Welch intervals, linear equating, SEM |
| `lib/rules.mjs` | The decision rules IR-1 to IR-7, FR-1 and RR-1 |
| `synthetic/` | SYNTHETIC fixture and its generator (`npm run synthetic`) |

The scripts reuse `src/stats/` (descriptive statistics, t distribution, alpha, item analysis, bootstrap, paired change), `src/report/csv.js`, and the skill registry and content for item keying and forms.

## R instead

The brief allowed R if the owner prefers (D-65). The CSV files are long-format UTF-8 with a byte order mark and can be read with `read.csv(..., fileEncoding = "UTF-8-BOM")`; the `response` column is JSON. These scripts would then serve as the reference for checking an R version (R-20).
