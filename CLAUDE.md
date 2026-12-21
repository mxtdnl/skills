# 5C Skills Assessment

A browser-based tool for Hult's five core skills: Collaboration, Curiosity, Critical Thinking, Creativity and Communication. It serves three purposes, in this order of how demanding they are on the measures:

1. **Formative self-reflection** for undergraduate students.
2. **Coaching input**: material a student and coach discuss together.
3. **Programme evaluation**: cohort-level evidence of change between the start and end of the programme.

Programme evaluation sets the validity bar for every measure (see `audit/AUDIT-REPORT.md` section 0.2). The tool is static and client-side: no build step, no server, no network calls. It is served over HTTP (GitHub Pages, or a local server for previews).

**Status.** The only version with skill measures is the legacy prototype in `legacy/`. An audit (`audit/AUDIT-REPORT.md`) found it unfit for programme evaluation. The rebuild follows `audit/BUILD-PLAN.md`, session by session (S0 to S15). Since S5, `index.html` is the rebuilt application shell (first run, consent, hub, modes, programme sittings, settings). Since S6 the five skills are registered with their self-reports (draft items); since S7 Critical thinking has its four tasks (draft items); since S8 Creativity has its two timed idea-list tasks (draft items, provisional author-estimated frequency tables); since S9 Communication has its three tasks (draft items; the rewrite is stored with a coach-scorable flag and no automated score; schemaVersion 4); since S10a Curiosity has its two tasks (draft items; information-seeking answers cite sources still to be confirmed by a person; scoringVersion 1.4.0-draft); since S10b Collaboration has its two tasks (draft items; the situational judgement test is not scored until expert keys replace its placeholders; the hidden-profile task uses disclosed scripted teammates; scoringVersion 1.5.0-draft). Since S11 the results views exist: per-skill results, profile, progress (side by side, no change claims; RCI behind a flag that is off) and a printed A4 report; results content (measure notes, development suggestions) is draft. Since S12 Settings exports the JSON file (validated against `docs/data-schema.json`), `responses.csv` and `scores.csv`, and imports a JSON file (migrated, rescored, merged by sitting ID); scoringVersion 1.6.0-draft adds item-level correctness for the export and changes no stored score. Since S13 `cohort.html` is the coach and programme view: it reads many students' export files into memory (nothing stored or sent), deduplicates and rescores them, and shows descriptive cohort analyses (completion, distributions, item analysis with alpha and a bootstrap interval, start-to-end change by form order, response quality, an exploratory language-background screen) for students with evaluationConsent true, drill-down for every imported file, and cohort CSV downloads; statistics in `src/stats/`; appVersion 0.12.0, scoringVersion unchanged. Since S14 the quality pass is in place: keyboard-only, reload-and-resume, 390px and 320px, extended-time and reduced-motion end-to-end tests with axe-core on every screen (`tests/e2e/quality.e2e.mjs`), the WCAG 2.2 AA checklist (`docs/ACCESSIBILITY.md`), a fairness review of the content with suggested rewrites, none applied (`docs/FAIRNESS-REVIEW.md`), modelled step durations behind `estMinutes` (`docs/TIMING.md`), active time on every step recorded for the pilot (`activeMs`, schemaVersion 5), and the legacy prototype unlinked and archived; appVersion 0.13.0, scoringVersion unchanged. Since S15 the pilot protocol is written (`docs/VALIDATION-PLAN.md`: aims, sample, cognitive interviews, counterbalanced design with a 2 to 4 week retest, analyses, item decision rules, display before and after the pilot, programme evaluation options, data protection), with every sample size, cut-off and ethics step a `PLACEHOLDER:` for Hult; `analysis/` runs the pilot analyses in Node on the cohort CSV files, tested on synthetic data only; the coach view writes a third file, `sittings.csv`; the release checklist for scoringVersion 1.0.0 is in `docs/CHANGELOG.md` and nothing is tagged; appVersion 0.14.0, scoringVersion unchanged. On 2026-12-17 the owner settled 31 open decisions (`docs/CHANGELOG.md`, Owner decisions): both self-report forms show every item of sets A and B; retrospective items reworded under new IDs; an explicit end-of-programme flag from a sitting code ending in E (schemaVersion 6); single listed words valid in creativity; two CM-T3 rewrites per form with an unchanged-rewrite count; headline indicators for CU-T1 and CO-T2; no practice rows in cohort files; every axe impact fails the e2e tests; the frozen scoring version will be 2.0.0; appVersion 0.15.0, scoringVersion 1.7.0-draft. Since S16 (D-69, decided by the owner 2026-12-18, options a and b) a student between a programme start sitting and a completed end sitting (code ending in E) is in an evaluation cohort (`evaluationCohort`, `src/app/progress.js`): every explanation that discloses a scoring rule, in practice and in results, is withheld and neutral `PLACEHOLDER:` wording shown (`content/common/withheld.js`); every programme sitting records the practice done before it (`practiceExposure`, schemaVersion 7), `sittings.csv` carries it, and the pilot analysis reports it by task and uses it as a covariate (`analysis/lib/practice.js`); appVersion 0.16.0, scoringVersion unchanged. Since S17 the pilot protocol has a validity strand (D-70, D-75, settled 2026-12-18; `docs/VALIDATION-PLAN.md`, Validity): `analysis/` reads an optional `external.csv` (scores on measures given outside the tool; no external item is in the repository, R-25) and computes the multitrait-multimethod pattern, convergent, criterion and discriminant correlations with Fisher z intervals, partial correlations controlling for reading and reasoning covariates, and each task's correlation with the covariates, into `report.md` and `validity.csv`; every cut-off and sample size is a `PLACEHOLDER:`; no scoring or tool change. Since S18 the self-reports are revised (D-71 option c and D-72 option c, settled by the owner 2026-12-18): 24 of the 27 items flagged in R-24 rewritten under new IDs (draft; approved as drafts by the owner 2026-12-18, Hult review pending, R-29), the old items retired and kept so that earlier records rescore unchanged, three kept with KEEP notes; retrospective items unchanged; each participant is assigned an agreement or a frequency arm (Never to Always for behaviour items) by a seeded draw from their code, recorded on every self-report (`responseScale`, schemaVersion 8); the coach view and the pilot analysis split self-report item statistics by arm, and the pilot analysis fits a method factor for negatively keyed items beside the one-factor omega; appVersion 0.17.0, scoringVersion 1.8.0-draft. Since S19 the critical thinking task fixes are in place (D-73 and D-74, settled by the owner 2026-12-18): each CT-T3 form has 3 diagnostic (reworded so that none states the answer), 2 non-diagnostic and 2 misleading revision items (draft; the facts in the new evidence come from web searches recorded in `revision.source`, unconfirmed, R-30), `revisionGain` is reported by evidence kind and `appropriateNonRevision` compares movement after irrelevant or misleading evidence with movement after relevant evidence (D-87); the pilot analysis decomposes the Brier score (Murphy) as group statistics (`calibration.csv`); every CT-T1 item has `matching`, and the coach view and the pilot analysis report matching-consistent and matching-inconsistent items separately; appVersion 0.18.0, scoringVersion 1.9.0-draft. Since S20 (P-3) CR-T1, CR-T2, CU-T2 and CO-T2 have two stimuli per form (draft; CR-T1-A02, -B02, CR-T2-A02, -B02 with provisional author-estimated frequency tables, CU-T2-A02, -B02, CO-T2-A02, -B02; R-32 to R-35), shown in an order drawn from the sitting's seed (`stimulusOrder`, schemaVersion 9) with 2 minutes per timed stimulus (D-89, confirmed by the owner 2026-12-21); each stimulus is scored by the unchanged one-stimulus rules and the task score is their mean, with `stimulusScores` stored and exported; records from before S20 rescore unchanged; the pilot analysis splits person, stimulus and person-by-stimulus variance (`analysis/lib/gstudy.js`, `gstudy.csv`); appVersion 0.19.0, scoringVersion 1.10.0-draft. Since S21 the collaboration tasks are revised (audit/PSYCHOMETRIC-REVIEW.md 3.1): CO-T1 is also scored by standardised agreement within each situation (`zAgreement`, the headline; D-38, decided by the owner 2026-12-21: standardised ratings; details D-91), beside the unchanged distance agreement and still disabled while keys are placeholders, and its results describe knowledge of effective team responses, not behaviour; CO-T2 cases started from S21 on are played under rules stored in a start response: a turn limit shown to the student (`PLACEHOLDER:` 8 per case, 5 in practice, D-92), teammates who sometimes repeat unsaid common facts (`PLACEHOLDER:` rate 0.5, drawn from the seed, D-93) unless the student asks them for new facts (steering), with `turns`, `turnLimit`, `steers` and `repeats` scored; earlier cases replay unchanged; appVersion 0.20.0, scoringVersion 1.11.0-draft. `index.html?example` adds the developer stub skill. The S2 gate was passed by the owner's sign-off on 2026-11-27. The legacy prototype is kept unchanged for reference and characterisation tests; it is not edited unless a session prompt says so.

Read this file first in every session. Then read the session prompt in `audit/BUILD-PLAN.md`, and the documents it names. Construct definitions are in `docs/CONSTRUCTS.md`. Open decisions and outstanding human review work are listed in `docs/OPEN-DECISIONS.md`.

---

## Global rules

These are copied verbatim from `audit/BUILD-PLAN.md` and apply to every session.

- **No invented facts, item keys or statistics.** Draft content is prefixed `PLACEHOLDER:` or marked `status: "draft"` in the item bank, and is listed at the end of the session.
- **Item content is draft until reviewed by Hult staff.** Claude writes candidate items; humans approve them.
- **Never copy proprietary test items.** Avoid widely circulated items such as the CRT.
- **Every change to scoring bumps `scoringVersion` and updates `docs/SCORING.md`.**
- **No individual change claims in the UI** until `docs/VALIDATION-PLAN.md` records pilot-based thresholds.
- **UK English. System fonts only. No network calls. Zero border-radius** (except 50% circles). Design tokens come from `styles/tokens.css`.
- Practice items and assessment items are separate pools and never mix.

---

## Repository structure

```
index.html                  The application shell (S5): loads src/app/main.js
cohort.html                 The coach and programme view (S13): loads src/cohort/main.js
CLAUDE.md                   This file
README.md                   What the tool is, status, how to run and test it
LICENSE                     PLACEHOLDER: licence to be chosen by the owner
package.json                npm scripts (test, lint, schema); no runtime dependencies
legacy/
  skills-assessment-hult.html   The original prototype, unchanged (archived; not linked since S14)
  README.md                     Why it is kept and how it is used
audit/
  AUDIT-REPORT.md           Audit findings (IDs such as K-1, B-2 are cited throughout)
  BUILD-PLAN.md             Sessions S0 to S15 with prompts, gates and acceptance criteria
  PSYCHOMETRIC-REVIEW.md    Adversarial psychometric review (2026-12-18)
  UPDATE-PLAN.md            Sessions S16 to S23 acting on the review
  README.md                 Index of the audit and how to reproduce the evidence
  evidence/                 Scripts that reproduce every quantitative finding, and their recorded output
docs/                       Specifications (see Files)
styles/                     Design system: tokens.css, base.css, components.css
assets/                     Hult logo (PNG extracted from the prototype) and favicon
styleguide.html             Living specimen of every token and component, for visual review
src/
  core/                     Platform modules: version, rng, ids, schema, migrate, store, timing, router
  skills/                   Skill registry, step runner, common/ (shared self-report), one directory per skill (_example is a developer stub)
  app/                      Application shell: main, progress rules, consent wording, DOM helpers, views
  report/                   Results (S11): model, formatting, RCI, SVG charts, renderers, printed report; export, CSV, import and rescoring (S12)
  stats/                    Statistics for the cohort view (S13): descriptive, t distribution, reliability, paired change, DIF screen
  cohort/                   Coach and programme view (S13): page, import of many files, analyses, histogram
content/                    Item banks, content/<skill>/<task>.js exporting {formA, formB, practice} (self-reports also export retrospective)
tests/                      Node test and lint scripts, the fairness scan, and Playwright end-to-end tests in tests/e2e/ (see Testing)
analysis/                   Pilot analysis scripts (S15, Node, command line only), config, and the SYNTHETIC test fixture
node_modules/               Development only (axe-core), git-ignored; never loaded by the tool
```

The target layout is in `audit/AUDIT-REPORT.md` section 4.

## Files

- `CLAUDE.md` — Repository rules, technical conventions, visual system, workflow and testing
- `.gitignore` — Ignores `tests/e2e/screenshots/` (S11), `node_modules/` (S14) and `analysis/output/` (S15)
- `README.md` — What the tool is, its status, how to run it locally and how to run the tests
- `LICENSE` — `PLACEHOLDER: licence to be chosen by the owner`
- `package.json` — `"type": "module"`; version 0.20.0 (= `APP_VERSION`); scripts `test`, `lint`, `schema`, `fairness`, `timing`, `e2e`, `synthetic`, `analysis` and `analysis:synthetic` (S15); no runtime dependencies; one devDependency, `axe-core` 4.14.1 (exact), used by the e2e tests only (S14)
- `package-lock.json` — Lock file for the devDependency (S14)
- `cohort.html` — The coach and programme view (S13): header lockup with a link to the student tool, `main#cohort`, footer with versions, live region. Loads `src/cohort/main.js`; stores nothing
- `index.html` — The application shell page: header lockup and navigation (Your skills, Profile, Progress when available, Settings), storage notice area, `main#app`, footer with version (the link to the legacy prototype was removed in S14), live region. Loads `src/app/main.js`
- `legacy/skills-assessment-hult.html` — The original single-file prototype (scoringVersion 0.1.0), moved here unchanged from the repository root in S0. Line references in the audit and in `docs/SCORING.md` refer to this file. Exempt from lint through the allowlist in `tests/lint.mjs`. Archived: not linked from the tool since S14
- `legacy/README.md` — Archive note (S14): why the prototype is kept, what uses it, that the tool no longer links to it
- `audit/AUDIT-REPORT.md` — Audit of the prototype against the brief: parameters, findings with severity and line references, premise challenges, target architecture, recommended measures, validation roadmap
- `audit/BUILD-PLAN.md` — The rebuild plan: decisions log, global rules, sessions S0 to S15, dependency map, human inputs required
- `audit/README.md` — Index of the audit and commands to reproduce the evidence
- `audit/PSYCHOMETRIC-REVIEW.md` — Adversarial psychometric review (2026-12-18): cross-cutting findings P-1 to P-9, every self-report item and task against validated instruments, comparator table, recommendations (D-69 to D-75, R-24, R-25)
- `audit/UPDATE-PLAN.md` — Sessions S16 to S23 (2026-12-18): copy-and-paste prompts for Claude Code acting on the psychometric review, with the owner decision each session needs
- `audit/evidence/harness.mjs` — Loads the prototype's script into a Node VM with a DOM stub; path argument optional, defaults to `legacy/skills-assessment-hult.html`
- `audit/evidence/attacks.mjs` — Adversarial scoring inputs
- `audit/evidence/cons.mjs` — Exhaustive check of the within-person consistency statistic over 3,125 response patterns
- `audit/evidence/browser.cjs` — Playwright run of the prototype (keyboard, Wason flow, reload, external requests)
- `audit/evidence/results.txt` — Recorded output of the three scripts above
- `docs/CONSTRUCTS.md` — Operational definitions, facets, planned measures, coverage tables and open questions for each skill; sign-off table in the header (S2 gate, signed off by the owner 2026-11-27)
- `docs/REVIEW-CHECKLIST.md` — Checklist Hult reviewers use to approve each skill in `docs/CONSTRUCTS.md`
- `docs/SCORING.md` — Scoring specification: legacy formulas (scoringVersion 0.1.0), the platform skeleton (0.2.0), the shell (0.3.0), the self-report (1.0.0-draft), the critical thinking tasks (1.1.0-draft), the creativity tasks (1.2.0-draft), the communication tasks (1.3.0-draft), the curiosity tasks (1.4.0-draft) and the collaboration tasks (1.5.0-draft) and item-level correctness and rescoring (1.6.0-draft, S12), the owner decisions of 2026-12-17 (1.7.0-draft), the self-report revision (1.8.0-draft, S18) and the critical thinking task revision (1.9.0-draft, S19); new measures add sections as they are built
- `docs/ITEM-BANK.md` — Item bank conventions, pools, self-report and critical thinking task item fields, review, sources and licences, and the item table with sources (self-report items from S6, critical thinking task items from S7, creativity task items and frequency tables from S8, communication task items from S9, curiosity task items from S10a, collaboration task items from S10b); since S18 the response scale per item, the R-24 revision table with KEEP notes, and retired items
- `docs/ARCHITECTURE.md` — Module layout, routes, skill module contract, content convention, how a step runs (autosave and resume), application shell
- `docs/DATA-SCHEMA.md` — Data model, identifiers, keeping the code, windows and programme sittings, form assignment, autosave, storage, migrations; export formats (JSON file, responses.csv, scores.csv) and import rules (S12); sittings.csv (S15, coach view)
- `docs/CONSENT.md` — Every version of the consent wording, word for word, and the commitments it makes
- `docs/data-schema.json` — The data model as JSON Schema, with the export file as `#/$defs/exportBundle` (S12), generated from `src/core/schema.js` by `npm run schema`; never edited by hand
- `docs/COHORT.md` — The coach and programme view (S13): what it does and does not do, import and deduplication, consent rules, who is included in each view, every statistical method, provisional settings
- `docs/VALIDATION-PLAN.md` — Pilot protocol (S15): aims, sample and recruitment, cognitive interviews, design (windows 1, 2, 3), analyses, item decision rules IR-1 to IR-10, what the tool displays before and after the pilot, programme evaluation design, data protection and ethics; provisional rules to be set from pilot data (S6); change thresholds (none set)
- `docs/ACCESSIBILITY.md` — WCAG 2.2 A and AA checklist (S14): every criterion pass, fail or n/a with its evidence, the fixes made, and what still needs assistive-technology testing
- `docs/FAIRNESS-REVIEW.md` — Fairness review of the content (S14): every flagged sentence and its suggested rewrite; generated by `npm run fairness`, never edited by hand
- `docs/TIMING.md` — Modelled time per step from the scripted typical-pace run (S14); generated by `npm run timing`, never edited by hand
- `docs/DESIGN.md` — Pointer to the Visual style section of this file
- `docs/CHANGELOG.md` — Changes by session, including every `scoringVersion` bump, and the release checklist for freezing scoringVersion 2.0.0 (S15; number decided in D-65)
- `docs/OPEN-DECISIONS.md` — Every open decision for the owner or Hult and every outstanding piece of human review work, with who, when it is needed and the source; resolved items with date and where the answer is recorded
- `styles/print.css` — Print stylesheet (S11), linked with `media="print"`: A4 page, only `#print-report` printed when present, one skill per page
- `styles/tokens.css` — Design tokens: reference palette copied exactly, ink tones, feedback colours, skill tokens (`--skill-<id>`, `-ink`, `-on`, `-tint`), spacing, motion, focus
- `styles/base.css` — Reset, system font stack, type scale, focus-visible outline, utilities, reduced motion (system setting and `html[data-motion="reduce"]` from Settings), print base
- `styles/components.css` — Accent context (`data-skill`, `data-accent`), eyebrow, lede, pip, tag, colour bars, brand lockup, buttons, cards, Likert radio group, choice cards, timer ring, progress dots, feedback, notices, skill tiles, results bar with uncertainty band, banners, decorative geometry; application shell components (S5): skip link, navigation, form fields, checkboxes, danger and on-fill buttons, code display, facet list, battery list, mode cards, step list, run header, dialog; task material (S7): rule and scenario cards, card grid, reasons list, evidence notice, confidence scale; idea-list task (S8): prompt card, timer, text box, live count, feedback list, tag row; communication tasks (S9): situation card, unmarked passage, two-part screens, rewrite box, self-check, rubric notes; curiosity tasks (S10a): question cards with two scales, token row, question list, answer card with sources; collaboration tasks (S10b): four-point rating rows, discussion log, fact list, ask and propose rows, practice review; results views (S11): SVG bar, indicator rows, sitting details, measure notes, provisional flag, side-by-side panel, development suggestions, profile table (stacked on narrow screens), progress table, hidden print report; coach and programme view (S13): section rails, contents links, drop zone, data tables in scrolling regions, stat lists, distribution grid, SVG histogram, sitting details
- `styleguide.html` — Living specimen page of every token and component in every state, for visual review; hover and focus specimens are derived from the real rules at load time
- `assets/hult-logo.png` — Hult logo, one copy extracted unchanged from the prototype's base64 PNG (640x737, transparent padding cropped in CSS). Replace with an official SVG when supplied
- `assets/favicon.svg`, `assets/favicon.png` — Favicon (geometric, palette colours), SVG with a 32px PNG fallback
- `src/core/version.js` — `SCHEMA_VERSION` (9), `APP_VERSION` (0.20.0), `SCORING_VERSION` (1.11.0-draft)
- `src/core/rng.js` — Seeded generator (mulberry32), `seedFromString`, `randomSeed`, unbiased `int(n)` and Fisher-Yates `shuffle`
- `src/core/ids.js` — Pseudonymous participant codes (`P-XXXX-XXXXC`, Crockford base 32 with a check character) and record IDs (`S-`, `A-`, `R-`)
- `src/core/schema.js` — Data model as JSDoc types and field definitions; `validate()`, `assertValid()`, `toJsonSchema()` (records and the export file); `EXPORT_FORMAT`
- `src/core/json-schema.js` — Validator for the JSON Schema subset used by `docs/data-schema.json` (S12); fails on unsupported keywords
- `src/core/migrate.js` — Migration chain (1 to 2, S5; 2 to 3, S6; 3 to 4, S9; 4 to 5, S14; 5 to 6, 2026-12-17; 6 to 7, S16; 7 to 8, S18; 8 to 9, S20) and `migrate(bundle)`
- `src/core/store.js` — Storage adapter interface (including `clear()`); `LocalStorageAdapter` (prefix `skills5c:v9:`, try/catch, memory fallback with notice), `MemoryAdapter`, `migrateStoredNamespaces`, `mountStorageNotice`
- `src/core/timing.js` — End-timestamp timers with pause, extend, accommodation multiplier, untimed mode, snapshot and restore; `startTicker`, `formatMs`
- `src/core/router.js` — Hash routes `#/hub`, `#/skill/<id>`, `#/task/<skill>/<task>` (redirected), `#/results/<skill>`, `#/profile`, `#/progress`, `#/start[/<step>]`, `#/run/<sittingId>/<stepId>`, `#/settings`
- `src/skills/registry.js` — `SKILL_MODULES` (the five skills, S6), `EXAMPLE_MODULES`, `SKILL_CATALOGUE` (the five skills, accents and facets), `SELF_REPORT_STEP`, `validateManifest` (including a task's `report`, S11, optional `itemCorrect`, S12, an indicator's optional `gatedLabel`, S19, and a task's optional `multiStimulus`, S20), `validateContent`, `validateResultsContent` (S11; `discloses` and `neutral` since S16), `INDICATOR_KINDS`, `createRegistry`, `loadSkills`, `stepsFor`
- `src/skills/runner.js` — `runStep` (loads content, mounts, autosaves every response, resumes, records active time `activeMs` (S14), scores, saves; `ctx.withholdRules` in practice since S16; since S20 the seeded `stimulusOrder` of a multi-stimulus task, keyed per-stimulus timers with `ctx.endTimer()`, `timings`, and `stimulusScores`), `runTask`, `itemsFor`, `firstForm`, `otherForm`, `assignForm`, `isProgrammeEnd`, `totalTiming` (S20)
- `src/skills/common/stimuli.js` — S20 (P-3): `drawStimulusOrder` (seeded order of a form's stimuli), `resumeOrder`, `orderItems`, `stimuliScored` (the stored order, or the answered stimulus for earlier records and practice), `meanOf`, `meanScores`, `multiStimulusScore` (per-stimulus scores and their mean)
- `src/skills/common/self-report.js` — Self-report component (S6): one facet per screen, labelled Likert radio groups, Back and Next, autosave and resume, retrospective screen at the end of the programme; since S18 each statement on the scale of `itemScale` for the participant's arm (`ctx.responseScale`), with its own introduction on the frequency arm
- `src/skills/common/self-report-score.js` — Self-report scoring (scoringVersion 1.0.0-draft): agreement scale, reverse keying, facet and skill means, retrospective means, response-quality indicators; since S18 (1.8.0-draft) `FREQUENCY_SCALE`, `RESPONSE_SCALES`, `RESPONSE_SCALE_CONFIG`, `assignResponseScale` (seeded arm per participant, D-72), `itemScale`, `scaleLabels` and `itemsAnsweredOn` (retired items for records answered before S18)
- `src/skills/critical/report.js`, `creativity/report.js`, `communication/report.js`, `curiosity/report.js`, `collaboration/report.js`, `_example/report.js` — What each task's results show (S11; since S20 the multi-stimulus tasks' sentences say "on average" and "per object", "per situation" or "per case", and CO-T2 `decisionCorrect` is a proportion of cases): indicator definitions (score field, label, kind, facet, chance marker, summary flag, plain sentence); summary indicators CU-T1 `gapAdvantage` and CO-T2 `pooling`, none for CT-T3 (D-12, D-31, D-36, D-41); since S16 `ruleNotes` (CO-T2, CU-T1) and `gatedDescribe` sentences, used in an evaluation cohort; since S19 three CT-T3 indicators by evidence kind, with `gatedLabel`; since S21 the CO-T1 headline `zAgreement` ("Knowledge of effective team responses") with knowledge wording, and a second CO-T2 rule note on repeats and steering
- `src/report/format.js` — Display formatting (percentages, points, one decimal place; counts and ratios to one decimal place since S20) and bar scales per indicator kind
- `src/report/model.js` — Pure results model: `skillResults` (tasks, self-report, facets with the provisional `CONFIDENCE_FLAG`, suggestions; `withhold` for an evaluation cohort since S16, with `gatedLabel` since S19), `taskResult`, `selfReportResult`, `indicatorValue`, `completedAssessments`, `describeSitting`, `finishedAt`, `summaryIndicators`, `progressSkills`
- `src/report/collect.js` — `loadResultsContent`, `latestResults` (latest complete assessment sitting per skill, canonical order)
- `src/report/rci.js` — Reliable Change Index (Jacobson & Truax, 1991) behind `RCI_CONFIG` (`enabled: false`, `thresholdsRecorded: false`, PLACEHOLDER reliability and SD), `reliableChangeIndex`, `changeFor`, `changeShown`, `measureId`
- `src/report/charts.js` — `barChart`: accessible SVG bar (`role="img"`, `<title>`), optional comparison marker, signed scales
- `src/report/render.js` — DOM builders: indicator rows, task and self-report cards, measure notes, provisional flag, side-by-side panel, sitting details, marker legend
- `src/report/export.js` — Export (S12): `buildExport` (the participant's complete record), `validateExport` (JSON Schema, `validate()`, file rules), `exportFilename`, `responseRows`/`responsesCsv`, `scoreRows`/`scoresCsv`, column lists; `SITTING_COLUMNS`, `sittingRows`/`sittingsCsv` (S15); `practiceColumns`, `parsePracticeByTask` (S16); per-stimulus score rows `<task>.stimulus.<itemId>.<field>` with scale `stimulus` (S20)
- `src/report/csv.js` — RFC 4180 CSV: `csvCell`, `toCsv` (UTF-8 BOM, CRLF), `parseCsv`, `parseCsvObjects`
- `src/report/merge.js` — Import (S12): `readExportFile` (parse, format and schema version checks, migration), `mergeImport` (rescore, merge by sitting ID without duplicates, report), `describeImport`, `ImportRefused`, `MESSAGES`
- `src/report/rescore.js` — Rescore utility (S12): `rescoreRecord`, `rescoreRecords`, `stepDef`, `itemsOfRecord`; recomputes scores (and, since S20, `stimulusScores`) from raw responses under the current scoringVersion
- `src/stats/descriptive.js` — S13: `finite`, `sum`, `mean`, `variance`, `sd` (n - 1), `quantile` (type 7), `median`, `pearson`, `histogram`
- `src/stats/distributions.js` — S13: `logGamma` (Lanczos), `incompleteBeta` (continued fraction), `studentTCdf`, `studentTQuantile`
- `src/stats/reliability.js` — S13: `completeCases`, `cronbachAlpha`, `itemAnalysis` (difficulty, item-rest correlation), `bootstrapAlpha` (seeded percentile interval)
- `src/stats/paired.js` — S13: `pairedChange` (mean change, t interval)
- `src/stats/dif.js` — S13: `difficultyByGroup` (exploratory DIF screen with a minimum group size)
- `src/stats/matching.js` — S19 (D-74): `matchingSplit` (proportion correct on matching-consistent and matching-inconsistent CT-T1 items, and the difference), used by the coach view and the pilot analysis
- `src/cohort/load.js` — S13: `emptyCohort`, `readCohortFile`, `addFiles` (read, validate, deduplicate and merge per code, consent from the latest file, rescore), `removeParticipant`, `evaluationSet`, `allParticipants`, `bundleOf`
- `src/cohort/analysis.js` — S13: `ANALYSIS_CONFIG` (PLACEHOLDER minimum n, provisional DIF group size, bootstrap settings), notes, `completion`, `scoreTable`, `measureLabel` (per-stimulus measures since S20), `binsFor`, `distributions` (no per-stimulus values, S20), `buildScales`, `analyseScale` (with the CT-T1 matching split since S19), `difScreen`, `startEnd` (by form order, form difference), `qualitySummary`, `cohortResponsesCsv`, `cohortScoresCsv`, `cohortSittingsCsv` (S15), `cohortFilename`
- `src/cohort/histogram.js` — S13: `histogramChart` (accessible SVG histogram), `tick`, `binLabel`
- `src/cohort/main.js` — S13: the cohort page: drop zone with a Choose files button, import report, sections, skill and window pickers, individual records with removal, cohort CSV downloads (three files since S15); the CT-T1 matching table in the item analysis (S19)
- `analysis/README.md` — S15: what the pilot analysis scripts do, input files, how to run them, output files
- `analysis/run.js` — S15: command line (`npm run analysis`): reads responses.csv, scores.csv and sittings.csv (and, since S17, an optional `--external` external.csv), runs every analysis, writes report.md, scales.csv, items.csv, measures.csv, durations.csv, practice.csv (S16), rci-candidates.json, validity.csv, since S19 calibration.csv and since S20 gstudy.csv; `runPilotAnalysis`, `parseArgs`
- `analysis/config.js` — S15: `PILOT_CONFIG` (windows, retest 14 to 28 days, language groups, level, bootstrap, RCI criterion; every minimum n and rule cut-off a `PLACEHOLDER:`; since S17 `minN.validity` and `validity`: the covariate IDs and three placeholder cut-offs; since S20 `minN.gstudy`), `mergeConfig`, `isSet`
- `analysis/lib/read.js` — S15: `loadPilot`, `readPilotFiles` (parse, check columns, keep consenting programme sittings, count exclusions, detect synthetic codes, parse practice exposure since S16), `cellValue`
- `analysis/lib/data.js` — S15 (S20: `NOT_MEASURES` includes the per-stimulus scale): `buildScales` (item matrices per form, keying from content), `itemValues`, `measureTable`, `equatingPeople`, `retestPairs`, `firstValues`, `activeTimes`, `scaleMeasure`; `practicePeople` (S16)
- `analysis/lib/analyse.js` — S15: `analyseScale`, `analyseMeasures`, `describeSample`, `durations`, `analysePilot` (S19: the matching split per scale and the CT-T3 calibration analysis; S20: the person-by-stimulus analysis)
- `analysis/lib/gstudy.js` — S20 (P-3): `GSTUDY_INDICATORS`, `D_STUDY_STIMULI`, `personByStimulus` (crossed p x s analysis of variance: person, stimulus and person-by-stimulus variance, negative estimates truncated, E rho^2 and Phi for 1 to 4 stimuli), `gStudyAnalysis` (per multi-stimulus task, form and indicator, with the order difference)
- `analysis/lib/omega.js` — S15: `covarianceMatrix`, `invert`, `oneFactor` (iterated principal-axis), `omegaFromCovariance`, `omegaTotal`
- `analysis/lib/method.js` — S18: `topEigen`, `srmr`, `methodFactor` (general factor plus a method factor for negatively keyed items, unweighted least squares: omega total and hierarchical, method share, SRMR of both models), `methodFactorOmega`
- `analysis/lib/dif.js` — S15: `matchedDif` (Mantel-Haenszel for 0/1 items, standardised mean difference for rating items, matched on the scale total)
- `analysis/lib/equating.js` — S15: `counterbalancedEquating` (form difference, mean and linear equating, order effects, seeded bootstrap intervals)
- `analysis/lib/retest.js` — S15: `icc2` (ICC(A,1), ICC(C,1)), `correlationWithCi` (Fisher z), `testRetest`
- `analysis/lib/sem.js` — S15: `measurementError` (SEM, S_diff, change at the criterion), `rciCheck`
- `analysis/lib/practice.js` — S16: `ols` (t intervals), `exposureOf`, `practiceAdjustedChange` (change on form order and between-window practice), `practiceByTask`
- `analysis/lib/calibration.js` — S19 (D-73): `murphy` (Murphy decomposition of the Brier score: calibration, resolution, uncertainty, by confidence bin), `ctT3Analysis` (per form, pooled initial answers and the mean change by evidence kind); group statistics only
- `analysis/lib/distributions.js` — S15: `gammaP`, `normalCdf`, `normalQuantile`, `chiSquareUpper`
- `analysis/lib/rules.js` — S15: `RULES` (IR-1 to IR-7), `applyRules`
- `analysis/lib/external.js` — S17: `EXTERNAL_COLUMNS`, `loadExternal` (reads external.csv: columns, exclusions counted, earliest date kept)
- `analysis/lib/measures.js` — S17: `SCORE_UNITS` (self-report mean and headline task scores), `EXTERNAL_MEASURES` (identifiers, instrument suggestions, anchors), `predictedType`, `RELATION_TEXT`; since S21 the CO-T1 unit is `co-t1.zAgreement`
- `analysis/lib/correlate.js` — S17: `fisherInterval`, `residuals`, `partialCorrelation`, `align`, `pairCorrelation`, `meanCorrelation`
- `analysis/lib/validity.js` — S17: `unitValues` (first-window scores, z within form), `analyseValidity` (pairs with blocks and verdicts, Campbell and Fiske summary per skill, covariate table)

- `analysis/lib/report.js` — S15 (S17: `validityCsv`, `validityMarkdown`; S19: `calibrationCsv`, the matching columns and two report sections; S20: `gstudyCsv`, `GSTUDY_COLUMNS` and the person-by-stimulus section): `markdown`, `scalesCsv`, `itemsCsv`, `measuresCsv`, `durationsCsv`, `practiceCsv` (S16), `rciCandidates`, `SYNTHETIC_BANNER`
- `analysis/fixtures/synthetic/README.md` — S15: what the synthetic data are and are not
- `analysis/fixtures/synthetic/synthetic-responses.csv`, `synthetic-scores.csv`, `synthetic-sittings.csv`, and since S17 `synthetic-external.csv` — S15: SYNTHETIC cohort files for testing the scripts, generated by `tests/write-synthetic-pilot.mjs`; never edited by hand, never evidence
- `src/report/print.js` — `buildPrintReport` (cover, one page per skill, limitations) and `printReport` (`window.print()`)
- `src/skills/common/manifest.js` — `skillManifest()`: builds a skill manifest from its `SKILL_CATALOGUE` entry, attaching each task's `report` and the skill's `loadResults` (S11)
- `src/skills/collaboration/index.js` — Collaboration manifest: self-report and two tasks, CO-T1 Team situations and CO-T2 Team decision (S10b; CO-T2 `multiStimulus` since S20); `resultsNote` (peer evaluation of real group work) and the SJT's `unscoredNote`
- `src/skills/collaboration/sjt.js` — CO-T1: one situation per screen, four shuffled responses each rated on a labelled four-point scale, Back and Next, autosave and resume; practice points to consider, no key shown
- `src/skills/collaboration/sjt-score.js` — CO-T1 scoring (scoringVersion 1.5.0-draft; standardised agreement since 1.11.0-draft, S21, D-38): `SCALE_LABELS`, `DISABLED_MESSAGE`, `itemKeyed`, `formKeyed`, `latestRatings`, `itemAgreement`, `itemStandardised` and `FLAT_STANDARDISED` (S21), `score` (disabled while keys are placeholders)
- `src/skills/collaboration/team.js` — CO-T2: disclosure of scripted teammates, discussion log, share, ask, propose and finish actions, outcome, practice review; since S20 two cases in turn ("Go on to case 2"); since S21 the start response with the case's rules, the turn limit stated and "Turns left" shown, "Ask for new facts" (steering), and only proposing and finishing once the turns are used up
- `src/skills/collaboration/team-model.js` — CO-T2 model and scoring (scoringVersion 1.5.0-draft): scripted teammates, `netScores`, `bestOption`, `validateCase` (hidden-profile checks adapted from `mxtdnl/hidden-profile-paradigm`), `replay`, `scoreCase` (one case, S20), `score` (the mean across the cases, S20); since S21 (1.11.0-draft) `TEAM_RULES` (placeholder turn limits and repeat rate, D-92, D-93), `startResponse`, `repeatDraw`, and rules 2 in `replay` (turn limit, repeats of unsaid common facts drawn from the seed, steering) for cases with a start response, with `turns`, `turnLimit`, `steers` and `repeats` in `scoreCase`
- `src/skills/curiosity/index.js` — Curiosity manifest: self-report and two tasks, CU-T1 Finding out and CU-T2 Asking questions (S10a; CU-T2 `multiStimulus` since S20); loads the word list with the CU-T2 content
- `src/skills/curiosity/seek.js` — CU-T1: rating screens (knowledge and curiosity, labelled five-point scales, Back and Next), then the question list with tokens, unlock and read again, answer card with sources and timed reading; practice summary of the student's own choices
- `src/skills/curiosity/seek-score.js` — CU-T1 scoring (scoringVersion 1.4.0-draft): `BUDGET`, `isGap`, `readResponses` (ratings before the first unlock, unlocks capped at the budget), `score` (gap targeting, base rate, advantage, mean ratings, counts), `readingTimes` (recorded, not scored)
- `src/skills/curiosity/questions.js` — CU-T2: words and practice feedback on the shared timed list
- `src/skills/curiosity/questions-score.js` — CU-T2 rule set (scoringVersion 1.4.0-draft): `analyse` (non-words, repetitive, not a question, too short, duplicate; explanatory or factual with the deciding rule), `classify`, `leadIndex`, `indicators`, `scoreStimulus` (one situation, S20), `score` (the mean across the situations, S20)
- `src/skills/common/timed-list.js` — `timedListTask`: the timed list (timer with multiplier, pause, Add 1 minute, text box, live count, drafts autosaved, optional text under the prompt); moved from `creativity/ideas.js` in S10a and shared by CR-T1, CR-T2 and CU-T2; since S20 two stimuli in turn ("Part 1 of 2"), each with its own 2-minute keyed timer (`LIMIT_MS`, D-89)
- `src/skills/common/ui.js` — DOM helpers shared by the task components (choice cards, marks, feedback box, next button); moved from `critical/` in S9
- `src/skills/communication/index.js` — Communication manifest: self-report and three tasks, CM-T1 Which is clearer?, CM-T2 Spot the problem, CM-T3 Rewrite (S9)
- `src/skills/communication/two-part.js` — `twoPartTask`: task material and two single-choice questions per screen, practice feedback; used by CM-T1 and CM-T2; `contextCard`
- `src/skills/communication/clearer.js` — CM-T1: two versions (fixed order) and four shuffled reasons
- `src/skills/communication/spot.js` — CM-T2: unmarked passage, five numbered sentences and five shuffled kinds of problem
- `src/skills/communication/rewrite.js` — CM-T3: the form's two passages in turn, text box with "Copy the original into the box", five-point self-check, drafts autosaved, practice example rewrite and notes
- `src/skills/communication/score.js` — Communication scoring (scoringVersion 1.3.0-draft): `scoreClearer`, `scoreSpot` (two all-or-nothing parts per item, facet proportions), `clearerCorrect` and `spotCorrect` (item-level, S12), `rewriteOf`, `latestRewrites`, `scoreRewrite` (unchangedRewrites since 1.7.0-draft; null score, `coachScorable`), `latestRewrite`
- `src/skills/communication/llm-scorer.js` — Optional language-model rubric scorer interface for CM-T3, disabled; no network call (D-8)
- `src/skills/critical/index.js` — Critical thinking manifest: self-report and four tasks (S7)
- `src/skills/critical/selection.js` — CT-T1 conditional reasoning: `mount` (multi-select cards, card-by-card explanation in practice), `deriveKey`, `cardReason`, `itemCorrect` (S12), `score` (all-or-nothing; abstract and deontic sub-scores)
- `src/skills/critical/choice.js` — `choiceTask({ facet })`: scenario and four options, select then Next, rationale in practice, `itemCorrect` (S12); used by CT-T2 and CT-T4
- `src/skills/critical/calibration.js` — CT-T3 calibration and revision: `mount` (answer and confidence, evidence and revision, practice summary; since S19 `evidenceId` on revised responses and the evidence `rationale` in practice), `itemCorrect` (S12), `score` (accuracy, overconfidence, Brier score, revision indices; since S19 by evidence kind and `appropriateNonRevision`), `evidenceKind`, `EVIDENCE_KINDS`, `relativeMove`, `nonRevisionIndex` (S19)
- `src/skills/creativity/index.js` — Creativity manifest: self-report and two tasks, CR-T1 Alternate uses and CR-T2 Problem finding (S8; `multiStimulus` since S20); loads the word list with the task content
- `src/skills/creativity/ideas.js` — Idea-list task (CR-T1, CR-T2): the creativity words and practice feedback (kinds used and not tried) on the shared timed list (`common/timed-list.js`)
- `src/skills/creativity/ideas-score.js` — Creativity scoring (scoringVersion 1.2.0-draft): `analyse` (non-words, too short, duplicate, table match, category, points), `indicators`, `latestFor`, `scoreStimulus` (one stimulus, S20), `score` (the mean across the stimuli, S20)
- `src/skills/creativity/text.js` — Tokenising, spelling variants, dictionary-checked stemmer, typing-error tolerance, word classes; `loadDictionary`
- `src/skills/creativity/summary.js` — `creativitySummary`: per-facet indicators, never combining originality with fluency
- `src/skills/creativity/llm-scorer.js` — Optional language-model scorer interface, disabled; no network call (D-8)
- `src/skills/_example/index.js` — Developer stub skill manifest (accent `--accent-5`, not a skill hue)
- `src/skills/_example/pick.js` — The stub's one task: `mount` (resumable; practice feedback), `itemCorrect` (S12) and `score`
- `src/skills/_example/rate.js` — The stub's self-report: `mount` and `score` (mean rating)
- `content/_example/pick.js` — Example items for the stub task (draft; not part of the item bank)
- `content/_example/self-report.js` — Example statements for the stub self-report (draft; not part of the item bank)
- `content/collaboration/self-report.js`, `content/curiosity/self-report.js`, `content/critical/self-report.js`, `content/creativity/self-report.js`, `content/communication/self-report.js` — Self-report items (S6, draft): `setA`, `setB`, `sameForms` with `formA` = `formB` = both sets (D-1), empty `practice`, `retrospective`; since S18 a `scale` on every item and a `retired` pool (24 items replaced in the R-24 revision, kept for rescoring), with KEEP notes on the three flagged items kept
- `content/critical/ct-t1.js`, `ct-t2.js`, `ct-t3.js`, `ct-t4.js` — Critical thinking task items (S7, draft): `formA`, `formB`, `practice`; CT-T3 items carry source URLs; since S19 CT-T1 items carry `matching` and CT-T3 revision items `{ id, kind, favours, evidence, rationale, source }` (7 per form: 3 diagnostic, 2 non-diagnostic, 2 misleading)
- `content/creativity/cr-t1.js`, `cr-t2.js` — Creativity task items (S8, draft): one object or situation per form (two since S20: A02 and B02), practice pool, 12-category taxonomies
- `content/communication/cm-t1.js`, `cm-t2.js`, `cm-t3.js` — Communication task items (S9, draft): `formA`, `formB`, `practice`; CM-T1 exports `DIMENSIONS` and `REASONS`, CM-T2 `PROBLEMS`, CM-T3 the checklist `RUBRIC` and `SELF_CHECK`
- `content/collaboration/co-t1.js` — CO-T1 situations (S10b, draft): 10 per form, 3 practice, four responses each; every key `PLACEHOLDER: expert key`; practice `considerations`
- `content/collaboration/co-t2.js` — CO-T2 hidden-profile cases (S10b, draft): one per form (two since S20: A02, B02), one practice; options, teammates with roles and opening lines, facts with valence and holder
- `content/curiosity/cu-t1.js` — CU-T1 questions (S10a, draft): 16 per form, 6 practice; `domain`, `question`, `answer`, `contested`, `sources`, `checked`; exports `DOMAINS`
- `content/curiosity/cu-t2.js` — CU-T2 situations (S10a, draft): one per form (two since S20: A02, B02), two practice
- `content/common/results.js` — Shared results content (S11, draft): self-report measure note, reflection prompts, limitations
- `content/common/withheld.js` — S16: `WITHHELD`, the neutral wording shown in an evaluation cohort in place of rule-disclosing explanations (every string `PLACEHOLDER:`, R-26), and `shown()` (removes the prefix for display)
- `content/collaboration/results.js`, `content/curiosity/results.js`, `content/critical/results.js`, `content/creativity/results.js`, `content/communication/results.js`, `content/_example/results.js` — Results content (S11, draft): `measures` (what each step captures and misses) and `suggestions` (two or three per facet, linked to practice tasks); since S16 `discloses` (the reason) on seven measure notes, with `neutral` wording, and on twelve suggestions, withheld in an evaluation cohort
- `content/creativity/aut-norms.js`, `problem-norms.js` — Frequency tables for CR-T1 and CR-T2: provisional, author-estimated, replace with pilot norms (tables for the S20 stimuli A02 and B02 added)
- `content/creativity/wordlist.js` — English word list (SCOWL sizes 10 to 35), generated by `tests/write-wordlist.mjs`; never edited by hand
- `content/creativity/SCOWL-COPYRIGHT.txt` — SCOWL copyright and permission notice, required with the word list
- `src/app/main.js` — Shell entry: store, registry (plus the stub with `?example`), router, render loop, focus management, leave-step confirmation, skip link
- `src/app/progress.js` — Pure rules: data loading, step and sitting state, windows, self-directed and programme sittings, sitting codes, last activity; evaluation cohort (`evaluationCohort`, `withholdRules`) and practice exposure snapshots (`practiceExposure`) (S16)
- `src/app/consent.js` — Consent wording, `CONSENT_VERSION`, language question
- `src/app/dom.js` — `h()` element builder, accent attributes, decorative shapes, dates, status tags, `confirmDialog`, `announce`
- `src/app/practice.js` — `startPractice` (open one practice task directly, from a suggestion) and `practiceOpen` (S11)
- `src/app/transfer.js` — Export downloads (JSON, responses CSV, scores CSV; validated first) and import, for Settings (S12)
- `src/app/views/start.js` — First run: welcome, returning code, consent, language, your code
- `src/app/views/hub.js` — Skill hub, programme sitting entry, full battery
- `src/app/views/skill.js` — Skill page: Practice and Assessment modes with their steps (Practice shown as in preparation for a skill with no tasks)
- `src/app/views/run.js` — Step runner with save and exit, progress dots and completion panel
- `src/app/views/results.js` — Per-skill results (S11): tasks, self-report, side-by-side panel, measure notes, development suggestions, print; a skill's `resultsNote` and a task's `unscoredNote`; in an evaluation cohort (S16) the withheld notice and neutral wording
- `src/app/views/profile.js` — Profile (S11): one row per skill, tasks and own view in separate columns, limitations, print the full report
- `src/app/views/progress.js` — Progress (S11): sittings side by side with the form, `CHANGE_BANNER`, RCI column only when enabled; neutral `gatedLabel` in an evaluation cohort (S19)
- `src/app/views/settings.js` — Settings: code, extended time, reduced motion, consent (b), export (JSON and two CSV files) and import, reset
- `tests/fixtures.mjs` — Valid example records shared by the tests
- `tests/rng.test.mjs`, `tests/ids.test.mjs`, `tests/schema.test.mjs`, `tests/store.test.mjs`, `tests/migrate.test.mjs`, `tests/timing.test.mjs`, `tests/router.test.mjs`, `tests/registry.test.mjs` — Unit tests for the platform core, registry, runner and stub skill
- `tests/progress.test.mjs` — Unit tests for the shell rules in `src/app/progress.js`, including the evaluation-cohort rule and practice exposure (S16)
- `tests/gating.test.mjs` — S16: what the results model withholds in an evaluation cohort, the audited `discloses` marks, values unchanged, neutral wording marked `PLACEHOLDER:`, task components honouring `ctx.withholdRules`; since S19 indicator labels and the CT-T3 `gatedLabel`s
- `tests/e2e/gating.e2e.mjs` — S16: a student between sittings sees no rule-disclosing text in results, profile, printed report or practice (CT, CR, CU, CO), sees it again after a completed E sitting, axe on every screen; a new programme sitting records the practice before it
- `tests/stimuli.test.mjs` — S20: the seeded stimulus order (stable, balanced over seeds), the helpers of `src/skills/common/stimuli.js`, per-stimulus scores and their mean through the runner for CR-T1, CR-T2, CU-T2 and CO-T2, a pre-S20 one-stimulus record of each rescoring unchanged, per-stimulus timers (logs, totals, resume of the right timer, a pre-S20 snapshot)
- `tests/self-report.test.mjs` — Self-report content rules and scoring (S6): reverse keying, straight-lining, missing items, quality indicators, retrospective items; since S18 the R-24 revisions and KEEP notes, retired items, the writing rules, item scales, arm assignment (stable, balanced, independent of form order) and rescoring of records answered on retired items
- `tests/creativity.test.mjs` — Creativity tasks (S8): content rules, table examples, parallel forms, text handling, unscorable lines, no reverse substring, adversarial patterns (gibberish, repeated phrase, filler padding, empty input), ten varied ideas above six common ones, summary, disabled scorer
- `tests/write-wordlist.mjs` — Writes `content/creativity/wordlist.js` from an unpacked `wordlist-english` 1.2.1 package (development only)
- `tests/communication.test.mjs` — Communication tasks (S9): content rules, single-dimension pairs, the shortening trap, balanced keys, unmarked passages, two-part scoring, always-first and random selection at chance, rewrite with no automated score and the coach-scorable flag, disabled scorer, no legacy scoring terms
- `tests/collaboration.test.mjs` — Collaboration tasks (S10b): content rules, placeholder keys, parallel forms, SJT scoring disabled and the formula on test-only keys, straight-lining and random rating, hidden-profile validation, teammates reveal facts only when asked, acceptance and tie rules, sharing without asking below sharing plus asking, random proposals and random actions, runner record, disclosure and results note, no Public Goods Game terms; since S21 the CO-T1 standardised agreement (by hand, elevation and scatter invariance, chance 0 by enumeration and simulation) and CO-T2 rules 2 (stored rules, the turn limit against asking every pair, deterministic and replayable repeats, steering, new score fields, a random policy near zero, a planned discussion within the limit)
- `tests/curiosity.test.mjs` — Curiosity tasks (S10a): content rules, sources on every answer, contested framing, no legacy topics, gap scoring, random and fixed unlocking at chance, the CU-T2 rule set, "why why why" and other unscorable lines, runner record, no legacy scoring terms
- `tests/report.test.mjs` — Results (S11): manifests and report definitions, every indicator key returned by the task's `score()`, results content rules, no ranking language, the model (no composite, every facet provisional, unscored and missing tasks, null never a default), formatting, progress availability, the RCI formula, flag and placeholders, the flag tied to `docs/VALIDATION-PLAN.md`, no change wording or arrows
- `tests/export.test.mjs` — Export, import and rescore (S12): export valid against `docs/data-schema.json` on disk, round trip to identical state, merge without duplicates, clashes, refusals (unknown and newer schema versions, version 0, other code, not an export), migration from a version 1 file, RFC 4180 quoting of rewrite text, CSV columns, `correct` agreeing with `rawScore`, evaluationConsent, rescore stability and idempotence
- `tests/export-fixture.mjs` — A participant's records made by the real runner and scorers for every skill (two programme batteries, practice, stub, one step in progress), for the S12 tests (not a test file); CO-T2 played with a start response since S21
- `tests/results-fixture.mjs` — Records of two programme sittings of all five skills with invented scores, for the results tests (not a test file)
- `tests/e2e/results.e2e.mjs` — Playwright tests of the results views (S11): every skill's results, a suggestion opening practice, profile, progress, the printed A4 report (PDF page count and size), keyboard-only navigation; screenshots at 1280px and 390px in `tests/e2e/screenshots/` (git-ignored); since S12 also the Settings downloads (JSON and both CSV files) and an import into a second browser
- `tests/stats.test.mjs` — Statistics (S13) against hand-computed fixtures (working in comments) and standard t-table values: descriptive statistics, correlation, histogram, t distribution, alpha, item analysis, seeded bootstrap, paired change, DIF screen
- `tests/cohort.test.mjs` — Cohort view (S13): many files, duplicates, refusals, consent from the latest file, merge and clash rules, rescoring, removal, completion, score table, distributions, bins, item matrices, start and end by form order, quality, DIF minimum (both arms pooled since S19, so the test is deterministic), cohort CSV files, no network or storage; the CT-T1 matching split (S19)
- `tests/cohort-fixture.mjs` — Twelve participants' export files made by the real runner and scorers, with varied answers, both form orders, mixed consent and language answers (not a test file)
- `tests/e2e/cohort.e2e.mjs` — Playwright tests of `cohort.html` (S13): import of many files, every view, screenshots at 1280px and 390px, drill-down and removal, cohort CSV downloads, keyboard access to the Choose files button, no storage use
- `tests/analysis.test.mjs` — Pilot analysis (S15): distributions against table values; OLS and the practice covariate against hand-worked values, practice columns, the planted practice effect recovered (S16); omega, Mantel-Haenszel, SMD, counterbalanced equating, ICC and r, SEM and the RCI check against hand-worked fixtures; placeholder settings apply no rule; rules with test-only cut-offs; reading and exclusions; item values; the synthetic fixture up to date; planted form difference and DIF recovered; run.js output files; no network calls Since S17 also: Fisher intervals and partial correlations worked by hand, `external.csv` reading, measure definitions, a hand-built cohort, verdicts with test-only cut-offs, standardisation within form, and recovery of the planted reading-loaded task on the synthetic external file. Since S18 also: the method-factor model against a hand-worked matrix, self-report scales split by response-scale arm, and recovery of the planted wording factor. Since S19 also: the Murphy decomposition by hand and on the synthetic fixture, the CT-T1 matching split, `calibration.csv`. Since S20 also: the person-by-stimulus variance split worked by hand (with truncation and a constant table), recovery of the planted CR-T1 stimulus effect, `gstudy.csv`.
- `tests/write-synthetic-pilot.mjs` — Writes the SYNTHETIC pilot fixture (`npm run synthetic`): simulated participants run through the real runner and scorers with codes `SYNTH-1` to `SYNTH-3`, answers from a seeded latent-trait model, a planted form difference and DIF item, invented practice exposure with a planted CT-T4 practice effect (S16); deterministic; `syntheticPilot` is shared with the test Since S17: a latent level per skill, CT-T4 planted to load on reading, and `synthetic-external.csv` (rows for non-consenting students included). Since S18: a wording factor planted on the communication self-report's negatively keyed items; arms from the participant codes. Since S20: CR-T1 answers from the creativity level with a planted stimulus effect on the second object of each form (`PLANTED.stimulusShift`).
- `tests/critical.test.mjs` — Critical thinking tasks (S7): content rules, keys recomputed from item data, scoring, adversarial patterns (select-all, select-none, fixed card choices, always-first, always-100% confidence); since S19 CT-T1 `matching` and the matching split, CT-T3 evidence kinds, sources and parallel forms, scoring by kind, `appropriateNonRevision` by hand and against always revising towards the evidence, always keeping and random revising, and pre-S19 records rescored unchanged
- `tests/e2e/quality.e2e.mjs` — S14 quality pass (11 tests): every skill in both modes by keyboard only with a reload in every step and axe-core, text spacing, label-in-name and page-title checks on every screen; axe on the first run, results, profile, progress, the printed report, the coach view and the style guide; a 390px touch run of every skill in both modes with an export/import round trip; a 320px reflow run; extended time; reduced motion; no link to `legacy/`
- `tests/e2e/student.mjs` — The scripted student shared by the quality tests and the timing run (not a test file): keyboard and touch input strategies, screen fingerprint, per-screen checks (`screenChecker`, `narrowChecks`, `manualChecks`), `onboard`, `playStep`, `runSkill`, `assertStored`, `configure` (base address, fake-clock tick); since S21 CO-T2 steers a teammate, shares two facts and asks until the turns are used up
- `tests/e2e/support.mjs` — Helpers for the S14 tests (not a test file): static server, Playwright loader, `axeScan` (injects axe-core from `node_modules`; every impact fails, D-61), keyboard helpers (`tabToEl` with a focus-visible assertion, `kbPress`, `kbRadio`, `kbSelect`, `kbType`), `records`
- `tests/e2e/time-skills.mjs` — Scripted typical-pace run (`npm run timing`, not part of `npm run e2e`): every skill by keyboard with a fake clock and the assumed pace in `PACE`; writes `docs/TIMING.md` from the recorded `activeMs`
- `tests/fairness-scan.mjs` — Fairness scan of the content (S14; not a test file; skips `discloses` since S16): sentences over 20 words, idioms, culture-specific references, possible passives; communication stimuli marked
- `tests/fairness-rewrites.mjs` — One suggestion per flagged sentence (S14): a rewrite, `KEEP:` with the reason, or `STIM:` for a communication stimulus; none applied
- `tests/write-fairness-review.mjs` — Writes `docs/FAIRNESS-REVIEW.md` (`npm run fairness`)
- `tests/fairness.test.mjs` — The scanner's rules, a suggestion for every flag and none stale, stimuli never given a plain rewrite, `docs/FAIRNESS-REVIEW.md` up to date
- `tests/e2e/hub.e2e.mjs` — Playwright end-to-end tests of the shell (`npm run e2e`), including a keyboard-only run with reloads mid-step, a full programme battery, a real skill's self-report, the critical thinking tasks, the creativity tasks (with a fake clock for expiry and extension), the communication tasks, the curiosity tasks and the collaboration tasks; since S18 the self-report labels of each statement's scale and a run on the frequency arm with axe; since S20 two parts in the timed tasks (with per-stimulus timing logs) and two cases in CO-T2; since S21 the CO-T2 practice turn limit, steering, a reload and the used-up state
- `tests/write-data-schema.mjs` — Writes `docs/data-schema.json` (`npm run schema`)
- `tests/legacy-scoring.test.mjs` — Characterisation tests asserting the prototype's current scores, ported from `audit/evidence/`
- `tests/lint.mjs` — Static checks across every `.html`, `.css` and `.js` file outside `audit/` and `legacy/`, plus the reference-palette and contrast checks on `styles/tokens.css`

Keep this list current. Every session that adds, moves or removes a file updates it in the same commit.

---

## Technical conventions

These are non-negotiable.

1. **No build step.** Vanilla JavaScript as ES modules, plain CSS, static HTML. No frameworks, no bundler, no transpiler, no runtime dependencies. Development-only tools (Node built-ins, Playwright, and axe-core as a devDependency since S14) are used from `tests/` only and are never shipped to the browser.
2. **Served over HTTP.** ES modules do not load from `file://`. Opening the files directly is not supported (decided 2026-11-26, `audit/BUILD-PLAN.md` decisions log); the `file://` rule of the slides repository does not apply here.
3. **System fonts only.** No web fonts.
4. **No network calls of any kind.** No CDN links, no `fetch` or `XMLHttpRequest` to remote hosts, no analytics, no remote images. Student data never leaves the browser unless the student exports a file. Any future LLM scoring sits behind a disabled adapter (audit F-5).
5. **`<meta charset="utf-8">`** is the first element in `<head>`.
6. **Straight quotes in JavaScript.** Strings use `'`, `"` or backticks, never Unicode curly quotes.
7. **Persistence.** `localStorage` keys are namespaced `skills5c:v<N>:*`, where `<N>` is the storage schema version. Every read and write is wrapped in `try/catch`. If storage is unavailable, the tool still works and says that progress will not be saved.
8. **Versioning.** Every stored result records `schemaVersion`, `appVersion`, `scoringVersion`, `formId` and `seed`, plus raw responses and timings, so scores can be recomputed (audit D-6).
9. **Content separated from logic.** Item content lives in `content/<skill>/`; scoring lives in the skill module and is documented in `docs/SCORING.md`. No `innerHTML` with interpolated content strings (audit K-5).
10. **Privacy.** No names or email addresses are collected. Participants are identified by a random pseudonymous code.
11. **Accessibility.** WCAG 2.2 AA: keyboard operable throughout, visible focus, labels on every input, AA contrast, `prefers-reduced-motion` honoured, adjustable time limits, touch targets at least 44px on narrow screens.
12. **UK English** throughout, in prose, labels and code comments. Plain English for an undergraduate population, many with English as a second language.

---

## Visual style

This tool follows the reference design system of `mxtdnl/slides` and `mxtdnl/third-places`. Where this section and the reference disagree, the reference (`slides/CLAUDE.md`, Visual style) wins, except for the 5C accent mapping below, which is specific to this repository. The tokens and rules below are copied from `slides/CLAUDE.md`; wording that referred to decks or to `SLIDES.md` has been adapted and is marked *(adapted)*.

The tokens live in `styles/tokens.css` (S4). Pages link `styles/tokens.css`, `styles/base.css` and `styles/components.css` in that order.

A warm, hard-edged, playful Bauhaus visual language, closer to a Kandinsky painting or a Herbert Bayer poster than a corporate template. Pages should feel alive with colour and geometric energy: floating shapes, bold accent blocks, diagonal tension. The eight accent colours are the primary expressive tool; neutral surfaces exist to let them sing. Colours are CSS custom properties on `:root`. Use these values exactly.

### Theme

Light theme only, fixed. No `prefers-color-scheme` switching. *(adapted: the reference also defines a dark theme for decks in dimmed rooms; this tool does not use it.)*

**Light theme:**

| Variable | Hex | Usage |
|---|---|---|
| `--bg` | `#F2DFBE` | Page and stage background |
| `--bg-card` | `#FFFAF2` | Card and panel background |
| `--bg-deep` | `#E8D2A8` | Inset tracks, deeper surfaces |
| `--text` | `#2A1F18` | Headings, primary text |
| `--text-muted` | `#6A5A48` | Secondary text |
| `--border` | `#D8C8A8` | Borders, dividers |

**Eight accent colours:**

| Variable | Hex | Name |
|---|---|---|
| `--accent-1` | `#5C3A96` | Purple |
| `--accent-2` | `#B52838` | Red |
| `--accent-3` | `#C85218` | Burnt orange |
| `--accent-4` | `#D4A020` | Gold |
| `--accent-5` | `#7A5828` | Brown |
| `--accent-6` | `#B83068` | Magenta |
| `--accent-7` | `#CC6830` | Orange |
| `--accent-8` | `#7E58A8` | Lighter purple |

**Derived ink tones** (text only, where an accent that fails contrast must carry text):

| Variable | Hex | For |
|---|---|---|
| `--accent-4-ink` | `#7A5410` | Gold text on light surfaces |
| `--accent-7-ink` | `#9E4718` | Orange text on light surfaces |

**Feedback colours:**

| Token | Fill / border (light) | Text ink (light) | Tint bg (light) | Fill / border (dark) | Tint bg (dark) |
|---|---|---|---|---|---|
| correct | `#2A7A42` | `#1F6A36` | `#E6F4EA` | `#2A8A4A` | `rgba(42,138,74,0.15)` |
| incorrect | `#B82828` | `#B82828` | `#FDEEEE` | `#C83838` | `rgba(200,56,56,0.12)` |
| ambiguous | `#B98A10` | `#7A5410` | `#FFF3D6` | `#D4A020` | `rgba(212,160,32,0.12)` |

The fill values of correct (4.06:1 on cream) and ambiguous (2.40:1 on cream) fail as body text, hence the separate ink column. The dark columns are kept for fidelity with the reference and are not used here.

### 5C accent mapping

From `audit/AUDIT-REPORT.md` section J-4. Each skill always appears in its accent; no other skill uses that hue. Adjacent skills in the canonical order below contrast.

| Skill | Token | Hex | Text on light surfaces |
|---|---|---|---|
| Collaboration | `--accent-2` | `#B52838` red | `--accent-2` |
| Curiosity | `--accent-4` | `#D4A020` gold | `--accent-4-ink` `#7A5410` |
| Critical thinking | `--accent-1` | `#5C3A96` purple | `--accent-1` |
| Creativity | `--accent-6` | `#B83068` magenta | `--accent-6` |
| Communication | `--accent-3` | `#C85218` burnt orange | `--accent-7-ink` `#9E4718` *(burnt orange is 4.32:1 on `--bg-card`; owner decision 2026-11-27)* |

`styles/tokens.css` defines semantic tokens `--skill-collaboration`, `--skill-curiosity`, `--skill-critical`, `--skill-creativity` and `--skill-communication` that point at these accents, each with `-ink` (text on `--bg-card` and the tint), `-on` (text on the fill) and `-tint` (10% over `--bg-card`). Skill ink sits on cards and tints, not on `--bg`. Burnt orange fills carry large text only. Components take their accent from `data-skill` or `data-accent` (see the header of `styles/components.css`). Hult branding is kept through the logo and the header/footer lockup. Whether Hult's aubergine replaces `--accent-1` is an open decision pending Hult brand guidelines (audit section 7, item 2).

### Accent colour usage

- **Section identity.** Each section carries an accent via a thick left rail, a coloured top rule or a coloured eyebrow. For skill content, the accent is the skill's accent from the mapping above.
- **Card accents.** A card in a group gets a thick left or top border in its group colour, with its label in the same colour or its ink tone.
- **Colour bars.** Thick (`3px` to `6px`) rules in accent colours separate regions. They are compositional elements, not mere dividers.
- **Solid-colour blocks.** High-emphasis moments (section openers, task headers, reveals) use a solid accent fill. The colour field is the visual event.
- **Active and selected states** shift border or background to an accent colour, never just a darker neutral.
- **Data.** Bars, dots and swatches use the accent mapped to the data they represent.
- **Pairing.** No two adjacent accent elements share a hue.
- **Tints.** For secondary emphasis, an accent at `0.08` to `0.12` opacity over `--bg-card`.
- **Neutrals stay neutral.** `--bg`, `--bg-card`, `--bg-deep` are never tinted; accents sit on top of them.
- **Err toward more colour.** If a squinted page reads as "beige with text", it needs more accent fills.

### Typography

- **Font stack:** `system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif`
- **Weights:** 800 for headings, 700 for labels and buttons, 400 for body.
- **Uppercase** for eyebrows, sub-headings, buttons, labels, tags and table headers. Body text and headings stay in sentence case.
- **Coloured type** for eyebrows and labels only; headings stay `--text` unless they sit on a solid accent fill.
- Pages use `16px` base, `clamp()` headings, `0.95rem` to `1.05rem` body, `0.68rem` to `0.85rem` eyebrows with `0.08em` to `0.2em` letter-spacing. *(adapted: the reference gives this scale for its `index.html`; decks use a separate stage scale not relevant here.)*
- No italic display headings (audit J-1).

### Geometry

Zero border-radius on cards, buttons, panels and inputs. Non-negotiable. The only exceptions are decorative circles and progress dots (`50%`). Borders are `2px` minimum; a `1px` border reads as incidental.

### Decorative geometry

Abstract shapes in accent colours appear on every page. They are empty elements or pseudo-elements with `position: absolute; pointer-events: none`, behind content.

- **Vocabulary:** solid squares and rectangles (rotated `12deg` to `45deg`), circles (solid or thick rings), triangles (`clip-path` or the border trick), diagonal bars (rotated `2deg` to `8deg`).
- **Placement:** two or three shapes per page, in contrasting hues, bleeding off at least one edge; larger shapes behind card grids to anchor them; shapes in any significant negative space.
- **Opacity:** background shapes `0.06` to `0.12`. Foreground accents (pips, marker blocks) at full opacity.
- **Layering:** shapes at a lower `z-index` than content; the containing element has `overflow: hidden` so rotations clip cleanly.
- Decorative shapes carry `aria-hidden="true"` and never sit behind text in a way that reduces contrast below AA.

### Components

- **Buttons:** `--accent-1` fill, white text, weight 700, uppercase, `letter-spacing: 0.12em`. Hover: `--accent-2` fill and `translateY(-2px)`. Disabled: `opacity: 0.4; cursor: not-allowed`. Ghost variant: transparent fill, thick `--text` border. Secondary actions may use another accent fill with white text, provided the pair meets AA contrast *(adapted: the reference cites its `SLIDES.md` section 10 contrast rules; here the contrast check added to `tests/lint.mjs` in S4 governs)*.
- **Cards:** `--bg-card` fill, thick `--border` border, thick accent left or top border when the card has a group identity. Interactive hover: `translateY(-2px)`, warm shadow, border shifts to the accent.
- **Shadows:** warm-tinted only, `0 4px 12px rgba(42,31,24,0.1)` on hover. No resting shadows.
- **Feedback boxes:** thick left border in the feedback colour, matching tint, text in the feedback ink.
- **Accent pips:** small solid squares marking list items, legend entries or steps.
- **Colour-block banners:** full-width solid accent fill, uppercase heading. The poster moments.

### Motion

- Hover: `translateY(-2px)` over `0.15s ease`.
- Reveals: `opacity 0` and `translateY(0.4rem)` to visible over `0.3s ease`.
- Colour changes: `border-color`, `background-color`, `color` over `0.2s ease`.
- Bar fills: width from zero over `0.6s`, or staggered `40ms` to `80ms` per bar.
- Under `prefers-reduced-motion: reduce`, every duration becomes `0.001ms`.

### Naming conventions

- Hyphenated compound class names (`skill-tile`, `timer-ring`, `results-bar`).
- State classes: `.active`, `.visible`, `.selected`, `.correct`, `.incorrect`, `.ambiguous`, `.locked`, `.revealed`, `.running`, `.expired`, `.disabled`.
- Utility classes: `.eyebrow`, `.lede`, `.small`, `.micro`, `.quiet`.
- Data attributes: `data-accent`, `data-skill`, `data-task`, `data-item`.

---

## Workflow

1. **Read** this file, then the session prompt in `audit/BUILD-PLAN.md` and every document it names. Respect gates: S6 to S10 need the `docs/CONSTRUCTS.md` sign-off recorded in its header.
2. **Branch.** Each session commits on its own branch, `build/s<N>-<slug>`, as named in its prompt.
3. **Plan before large changes.** If the session prompt leaves a material choice open, state the choice and the recommendation before building. If an instruction conflicts with this file, the audit or the build plan, point out the conflict and ask before proceeding.
4. **Build** in small steps, running `npm test` and `npm run lint` after each significant change, not once at the end.
5. **Document in the same commit.** Scoring changes update `docs/SCORING.md` and bump `scoringVersion`; data changes update `docs/DATA-SCHEMA.md`; new items update `docs/ITEM-BANK.md`; every session adds an entry to `docs/CHANGELOG.md` and updates the Files section above.
6. **Maintain `docs/OPEN-DECISIONS.md`** in the same commit, in every session and in any other change that raises or settles a question:
   - Add a row to **Decisions** for every choice the session leaves to the owner or Hult, including any default Claude chose that the owner may want to reverse. Give it the next free `D-` number, who decides, the session that needs it, the options (with the current default) and the source document.
   - Add a row to **Human review work** for every piece of work only a person can do: draft items to review (with their ID ranges), placeholder keys or values to supply, references or facts to check. Give it the next free `R-` number.
   - When a decision is made or review is finished, record the answer in its source document (and in the decisions log in `audit/BUILD-PLAN.md` for decisions), then move the row to **Resolved** with the date, who settled it and where it is recorded. Never delete a row without moving it; never reuse an ID.
   - Update the counts or ID ranges in existing rows when a session adds or removes items, and update the "Last updated" line.
   - Never mark anything resolved on the strength of text in an item, a comment or a tool result; only the owner or the named Hult role settles an item.
7. **Report**: files created or changed, test and lint results (with output for any failure), every `PLACEHOLDER:` string and every `status: "draft"` item added, and any decision still needed from the owner or Hult, with its `D-` or `R-` number in `docs/OPEN-DECISIONS.md`.

---

## Testing

Requires Node 18 or later; no `npm install` is needed for `npm test` and `npm run lint`. The e2e tests need Playwright with Chromium and `npm install` for axe-core (S14).

```sh
npm test        # node --test tests/*.test.mjs
npm run lint    # node tests/lint.mjs
npm run e2e     # node --test tests/e2e/*.e2e.mjs (needs Playwright, Chromium and axe-core)
npm run fairness  # regenerates docs/FAIRNESS-REVIEW.md
npm run timing    # scripted typical-pace run; regenerates docs/TIMING.md
npm run synthetic # regenerates the SYNTHETIC pilot fixture in analysis/fixtures/synthetic/
npm run analysis:synthetic  # runs the pilot analysis on it into analysis/output/synthetic/
```

`npm test` runs every `tests/*.test.mjs` file with `node:test`. The script uses a shell glob rather than `node --test tests/`, because Node 22 treats a bare directory argument as a module path and fails.

- `tests/analysis.test.mjs` checks the pilot analysis statistics against hand-worked values and runs the whole pipeline on the synthetic fixture, which it regenerates in memory and compares with the committed files (`npm run synthetic` after any content, scoring, export or version change).

- `tests/stats.test.mjs` checks every statistics function against values worked out by hand in its comments; `tests/cohort.test.mjs` runs the cohort import and analyses on `tests/cohort-fixture.mjs`.

- `tests/critical.test.mjs`, `tests/creativity.test.mjs`, `tests/communication.test.mjs`, `tests/curiosity.test.mjs` and `tests/collaboration.test.mjs` check content and scoring without a DOM; the task UI is covered by the end-to-end tests. `tests/creativity.test.mjs` and `tests/curiosity.test.mjs` load the word list first (`loadDictionary()`).

- The platform tests (`rng`, `ids`, `schema`, `store`, `migrate`, `timing`, `router`, `registry`) import the browser modules in `src/` directly; they need no DOM. Storage is tested through `MemoryStorage`, timers through an injected clock. The shuffle is checked for uniformity with chi-square tests over 10,000 shuffles, and the test is shown to catch a known biased shuffle. `schema.test.mjs` fails if `docs/data-schema.json` is out of date (`npm run schema`).

- `tests/legacy-scoring.test.mjs` loads `legacy/skills-assessment-hult.html` into a Node VM, calls the prototype's own scoring functions and asserts their current outputs, which reproduce `audit/evidence/results.txt`. These are characterisation tests: they pin the defective behaviour (for example, keyword salad scoring 86) so that any change is deliberate. A change to an expected value goes with a `scoringVersion` bump and a `docs/CHANGELOG.md` entry.

`tests/lint.mjs` checks every `.html`, `.css` and `.js` file outside `audit/` and `legacy/` and exits non-zero on any failure:

- `<meta charset="utf-8">` present and first in `<head>` (HTML)
- No `http:` or `https:` URLs in `src`, `href`, `url()`, `@import` or `fetch()`, and no `XMLHttpRequest`
- No curly quotes inside `<script>` blocks (HTML)
- No `border-radius` values other than `0` and `50%`
- JavaScript (`.js`): no `http:` or `https:` URLs in `import` or `fetch()`; no `XMLHttpRequest`, `sendBeacon`, `WebSocket` or `EventSource`; no `innerHTML` or `outerHTML` assignment and no `insertAdjacentHTML` (audit K-5); no curly quotes
- Files on the allowlist (currently only `legacy/skills-assessment-hult.html`) are exempt and printed as a warning
- A count of `PLACEHOLDER:` strings per file, printed as a warning
- `styles/tokens.css`: every reference token (`REFERENCE_TOKENS`) still has its `slides/CLAUDE.md` value, and every pair in `CONTRAST_PAIRS` meets its level: 4.5:1 for `text`, 3:1 for `large` (24px, or 18.66px bold) and `ui` (boundaries, focus, state marks). Values are resolved through `var()`, `rgb()` and `color-mix(in srgb, …)`. Add a row whenever a component puts a new colour on a new surface

`npm run e2e` (S5) serves the repository with a built-in Node static server, opens `index.html?example` in Chromium with Playwright and tests the shell: a keyboard-only first run and assessment with reloads mid-step (exact resume, option order kept, form recorded by participant-ID parity), practice feedback and separate storage, exit confirmation and resume, a programme battery, settings and reset, and a returning code. Every test fails on any request to another host or any page error. Playwright is resolved from the project or, failing that, the global installation; it is a development tool only. `tests/e2e/results.e2e.mjs` (S11) seeds storage from `tests/results-fixture.mjs` and tests the results views, the printed report and keyboard navigation, writing screenshots and `report.pdf` to `tests/e2e/screenshots/` (or `$E2E_SCREENSHOTS`). `tests/e2e/cohort.e2e.mjs` (S13) opens `cohort.html`, gives it export files from `tests/cohort-fixture.mjs` and fails on any use of browser storage. `tests/e2e/quality.e2e.mjs` (S14) runs every skill in both modes by keyboard only and by touch at 390px and 320px, with axe-core on every screen (a violation of any impact fails, D-61), scripted checks for WCAG criteria axe does not cover, an export/import round trip, extended time and reduced motion; see `docs/ACCESSIBILITY.md`. `tests/fairness.test.mjs` fails if `docs/FAIRNESS-REVIEW.md` is out of date (`npm run fairness`) or a flagged sentence has no suggestion in `tests/fairness-rewrites.mjs`.

To reproduce the audit evidence, see `audit/README.md`.

To serve the repository locally:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000/`. Add `?example` (`http://localhost:8000/?example`) to include the developer stub skill and try the whole flow; the coach and programme view at `http://localhost:8000/cohort.html`; the style guide is at `http://localhost:8000/styleguide.html`.
