# SYNTHETIC data

**Everything in this directory is invented.** It exists only to test the analysis scripts. It describes no student, and no number computed from it says anything about any item, form or skill. Never quote it, and never mix it with real exports.

- `SYNTHETIC-cohort-responses.csv.gz` and `SYNTHETIC-cohort-scores.csv.gz`: the cohort CSV files that `cohort.html` would download for 120 invented participants (114 with programme-evaluation consent), gzip-compressed. Programme code `SYNTH`, so `analysis/run.mjs` labels its report SYNTHETIC DATA.
- `make-synthetic.mjs`: the generator (`npm run synthetic`). Seeded, so it writes the same files every time; `tests/analysis.test.mjs` fails if the files differ from its output.

The participants are run through the tool's real runner, scorers, export and cohort import, so the files have the tool's exact format. Their answers come from an invented model, described at the top of `make-synthetic.mjs`, with three planted properties that the tests check the analyses find:

| Planted | Where | What the analyses should show |
|---|---|---|
| An item unrelated to the others | `CT-SR-A03` (self-report) | Lowest item-rest correlation of its scale |
| An item harder for one language group | `CT-T2-A03` | Most negative Mantel-Haenszel D-DIF of its scale |
| A harder form | CT-T4, form B | B minus A below zero, at the main sitting and from the retest pairs |

Retest pairs are 14 to 28 days apart, except one pair at 10 days and one at 35, which the analysis must leave out. Only critical thinking tasks CT-T2 and CT-T4 and the self-reports vary between participants; the other tasks keep the test fixture's fixed answers, so their statistics are mostly "not computed".
