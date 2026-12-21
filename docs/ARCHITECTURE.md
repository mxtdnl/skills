# Architecture

**Purpose.** Describes how the rebuilt tool is put together: the module layout, the skill module contract, the content convention, and how a task runs from route to stored record. The target layout comes from `audit/AUDIT-REPORT.md` section 4. The data model is in `docs/DATA-SCHEMA.md`.

## Principles

- **No build step.** Vanilla ES modules, plain CSS, static HTML. No framework, bundler or runtime dependency (CLAUDE.md, Technical conventions 1).
- **Served over HTTP.** Browsers refuse to load ES modules from `file://` pages (module scripts are fetched with CORS, and a `file://` page has an opaque origin), so the tool must be served, by GitHub Pages or a local server. Decided 2026-11-26 (`audit/BUILD-PLAN.md` decisions log).
- **No network calls.** Every module is loaded from the same origin. Student data leaves the browser only in a file the student exports.
- **Content separate from logic.** Items live in `content/`; scoring lives in the skill module and is documented in `docs/SCORING.md`.
- **Replayable.** Every random choice uses the sitting's seed; every response is stored raw with its timing; every record carries its versions.

## Layout

```
src/core/
  version.js     SCHEMA_VERSION, APP_VERSION, SCORING_VERSION
  rng.js         seeded generator (mulberry32), unbiased integers, Fisher-Yates shuffle
  ids.js         pseudonymous participant codes and record IDs
  schema.js      data model (JSDoc types and field definitions), validate(), JSON Schema export (records and, S12, the export file)
  json-schema.js S12: validator for the JSON Schema subset docs/data-schema.json uses
  migrate.js     versioned migrations between schema versions
  store.js       storage adapter interface; LocalStorageAdapter, MemoryAdapter
  timing.js      end-timestamp timers: pause, extend, accommodation multiplier, untimed
  router.js      hash routes
src/skills/
  registry.js    the list of skill modules; manifest and content validation
  runner.js      runs one task in a sitting and stores the attempt
  _example/      developer stub skill proving the contract
  common/        shared by the five skills (S6): self-report component, its scoring, manifest builder; ui.js task DOM helpers (S9, from critical/); timed-list.js timed list task (S10a, from creativity/ideas.js)
  <skill>/       one directory per skill, from S6 (index.js: the manifest)
  critical/      S7: selection.js (CT-T1), choice.js (CT-T2, CT-T4), calibration.js (CT-T3)
  communication/ S9: two-part.js, clearer.js (CM-T1), spot.js (CM-T2), rewrite.js (CM-T3), score.js, llm-scorer.js (disabled)
  creativity/    S8: ideas.js (idea-list words and feedback on the shared timed list), ideas-score.js, text.js, summary.js, llm-scorer.js (disabled)
  curiosity/     S10a: seek.js and seek-score.js (CU-T1 information seeking), questions.js and questions-score.js (CU-T2 question generation)
  <skill>/report.js  S11: what each task's results show (indicator definitions), attached to the manifest's tasks as `report`
src/report/      S11: results
  format.js      number formatting, bar scales
  model.js       pure results model: per task, per facet, self-report; confidence flag; progress availability
  collect.js     latest complete sitting of each skill, with its results content
  rci.js         Reliable Change Index behind a configuration flag (off; placeholder parameters)
  export.js      S12: the JSON export (built and validated before download), responses.csv and scores.csv rows; S15: sittings.csv rows (coach view)
  csv.js         S12: RFC 4180 writing (UTF-8 with BOM) and parsing
  merge.js       S12: import: read and migrate a file, rescore, merge by sitting ID, plain report
  rescore.js     S12: recompute stored scores from raw responses under the current scoringVersion
  charts.js      accessible SVG bars
  render.js      DOM builders shared by the results page, the profile and the printed report
  print.js       the A4 personal report (window.print(); styles/print.css)
src/app/
  main.js        application shell entry (loaded by index.html): store, registry, router, render
  progress.js    pure rules: step and sitting state, windows, forms, programme batteries
  consent.js     consent wording and its version
  dom.js         createElement helpers, confirmation dialog, live announcements
  transfer.js    S12: export downloads (JSON, two CSV files) and import, for Settings
  practice.js    open one practice task directly (S11, from a development suggestion)
  views/         start (first run), hub, skill, run, results, profile, progress, settings
src/stats/       S13: statistics for the cohort view, pure functions with hand-computed tests
  descriptive.js mean, SD, quantiles, Pearson correlation, histogram counts
  distributions.js log gamma, incomplete beta, Student's t CDF and quantile
  reliability.js item difficulty, item-rest correlation, Cronbach's alpha, seeded bootstrap interval
  paired.js      mean paired change with a t interval
  dif.js         item difficulty by language group (exploratory screen)
src/cohort/      S13: coach and programme view (loaded by cohort.html)
  main.js        page: import, sections, drill-down, downloads; nothing stored
  load.js        read many export files, deduplicate, merge, consent, rescore
  analysis.js    completion, distributions, item analysis, start and end, quality, DIF, cohort CSV files
  histogram.js   accessible SVG histogram
content/
  _example/      example content for the stub
  <skill>/       item banks, from S6 (self-report.js; one file per task from S7, for example critical/ct-t1.js); results.js (S11, draft): what each measure captures and misses, development suggestions
  common/        results.js (S11, draft): shared self-report measure note, reflection prompts, limitations
```

Pilot analysis (S15): `analysis/` holds Node scripts, run from the command line only and never loaded by a page, that read the cohort CSV files and run the analyses of `docs/VALIDATION-PLAN.md`; they import `src/stats/`, `src/report/csv.js`, `src/report/rci.js` and the skill registry, so the pilot computes with the tool's own code. See `analysis/README.md`.

Design system (S4): `styles/` (tokens, base, components), `assets/` and `styleguide.html`; see `docs/DESIGN.md`. `cohort.html` (S13) is the coach and programme view: a separate page that loads `src/cohort/main.js`, reads students' export files into memory and shows cohort-level analyses; see `docs/COHORT.md`.

## Routes

`src/core/router.js`. Hash routes, so that any static host works without server configuration.

| Hash | Route name | Parameters |
|---|---|---|
| `#/hub` (also empty, `#` and `#/`) | `hub` | |
| `#/skill/<skillId>` | `skill` | `skillId` |
| `#/task/<skillId>/<taskId>` | `task` | `skillId`, `taskId` |
| `#/results/<skillId>` | `results` | `skillId` |
| `#/profile` | `profile` | |
| `#/progress` | `progress` | |
| `#/start`, `#/start/<step>` | `start` | `step`: `consent`, `language`, `code` or `returning` (first run) |
| `#/run/<sittingId>/<stepId>` | `run` | `sittingId` (`S-` record ID), `stepId` (`self-report` or a task ID) |
| `#/settings` | `settings` | |

IDs are slugs (`[a-z0-9_][a-z0-9_-]*`), except `sittingId`, which is a sitting record ID; anything else is `notFound`. `toHash(name, params)` builds a hash and refuses invalid IDs. The shell redirects the S3 route `#/task/<skillId>/<taskId>` to the skill page: steps run under `#/run/...`, which names the sitting, so a reload resumes the right one.

## Skill module contract

Since S11 a manifest may also carry `loadResults()` (its results content, checked by `validateResultsContent`), and each task a `report` (`{ indicators, notes? }`): each indicator names a field of the task's score object (`key`), a `label`, a `kind` (`proportion`, `count`, `ratio` with `of`, `mean` with `min` and `max`, `signed`, `binary`), an optional `facet`, `chance` or `chanceKey` (the comparison marker), `summary` (shown on the profile), `missing` (text when the value is null) and `describe(value, score)` (the plain sentence). Since S16 an indicator may carry `gatedDescribe(value, score)`, the neutral sentence used in an evaluation cohort, and a task's `report` may carry `ruleNotes(score)`, notes that explain how the task is scored, withheld in an evaluation cohort; results content may mark a measure note or a suggestion with `discloses` (the reason), a measure note giving `neutral` wording. Since S19 an indicator may also carry `gatedLabel`, a neutral label (marked `PLACEHOLDER:`) shown in place of `label` in an evaluation cohort. `validateManifest` checks it; `tests/report.test.mjs` checks every key against the task's own `score()`.


Each skill is one directory under `src/skills/`, whose `index.js` default-exports a manifest. The registry (`src/skills/registry.js`) is the only list of skill modules; the hub, results and export code read manifests from it, and nothing else names the skills.

```js
export default {
  id: 'critical',                    // slug; also used in routes and records
  label: 'Critical thinking',
  accentToken: '--skill-critical',   // CSS custom property; unique per skill (CLAUDE.md, 5C accent mapping)
  facets: [                          // from docs/CONSTRUCTS.md
    { code: 'CT1', label: 'Logical reasoning' },
  ],
  selfReport: null | {
    label: 'About you',              // optional; shown as the step name
    estMinutes: 3,
    loadContent: () => import('../../../content/critical/self-report.js'),
    mount(el, ctx) { /* as for a task */ },
    score(selfReport, items) { return { score }; },
  },
  tasks: [
    {
      id: 'ct-t1',                   // slug, unique within the skill
      label: 'Conditional reasoning',
      type: 'choice',                // slug describing the response format
      estMinutes: 4,
      facets: ['CT1'],               // facet codes this task measures; must be declared above
      loadContent: () => import('../../../content/critical/ct-t1.js'),
      mount(el, ctx) { /* render; call ctx.record() and ctx.complete() */ return () => { /* cleanup */ }; },
      score(attempt, form) { return { rawScore, score }; },
      itemCorrect(item, response) { return true; }, // optional (S12): true, false or null per response
    },
  ],
};
```

The S3 prompt's contract is `{id, label, accentToken, facets, selfReport, tasks: [{id, type, estMinutes, mount(el, ctx), score(attempt, form)}]}`. S3 adds three task fields, all required: `label` (for the hub), `facets` (so coverage can be checked against `docs/CONSTRUCTS.md`) and `loadContent` (so the runner, not the task, chooses the item pool).

S5 adds `selfReport.mount` (required) and `selfReport.label` (optional), and reserves the task ID `self-report` for the self-report step.

S6 allows `tasks: []` for a skill that has a self-report, so the five skills can be registered with their self-reports before their tasks are built (S7 to S10). A skill must still have at least one step. A self-report's `score()` may also return `quality` and `retrospective`; the runner stores them on the record (see `docs/SCORING.md`, Self-report). The five manifests are built by `skillManifest()` in `src/skills/common/manifest.js` from their `SKILL_CATALOGUE` entries, so labels, accents and facets are defined once.

`validateManifest()` checks every rule above that can be checked without running a task. `createRegistry()` also refuses two skills with the same `id` or the same `accentToken`.

S12 adds an optional task field, `itemCorrect(item, response)`, returning `true`, `false` or `null` for one recorded response: the per-item rule the task's `score()` applies, written to the `correct` column of responses.csv (`docs/SCORING.md`, Item-level correctness). `validateManifest()` checks that it is a function when present. Export and rescoring (`src/report/export.js`, `rescore.js`) read only the manifest: `loadContent`, `score`, `itemCorrect` and `report`.

S20 adds an optional task field, `multiStimulus` (boolean; `validateManifest()` checks the type). When true (CR-T1, CR-T2, CU-T2, CO-T2), an assessment form holds two stimuli: the runner draws their order from the sitting's seed when the attempt starts, stores it as `stimulusOrder` (schema 9) and passes `ctx.items` in that order; the task shows every stimulus in turn; its `score` scores each one and returns their mean with `stimulusScores` (`src/skills/common/stimuli.js`, `multiStimulusScore`), which the runner and the rescore utility store. Practice is unchanged: one stimulus.

**Steps.** `stepsFor(skill, mode)` gives a skill's ordered steps: the self-report first, then the tasks in manifest order. Practice has no self-report (a self-report has no practice pool), so a practice sitting is the tasks only.

**Critical thinking (S7).** The first skill with tasks: `ct-t1` (type `selection`), `ct-t2` and `ct-t4` (type `choice`, both built by `choiceTask({ facet })`), `ct-t3` (type `calibration`). Each task resumes at the first item without a response; CT-T3 records two responses on a revision item (`phase` `initial`, then `revised`) and resumes at the evidence screen when only the first exists. Response shapes and scoring: `docs/SCORING.md`, Critical thinking tasks.

**Creativity (S8).** `cr-t1` and `cr-t2` (type `idea-list`) share `ideas.js` and `ideas-score.js`; one item per form until S20 and two since, each recording drafts of its own response (`{ lines, final, elapsedMs }`), of which the latest per item is scored. The scorer needs the English word list, which is loaded with the task content (`loadDictionary()` in `text.js`, called by `loadContent`) so the hub never loads it. The timer comes from `ctx.createTimer`. Response shapes and scoring: `docs/SCORING.md`, Creativity tasks.

**Collaboration (S10b).** `co-t1` (type `situational-judgement`) records the ratings of one situation at every change (`{ ratings, order }`); its `score` returns null agreement fields while any key is a placeholder, and the task carries an `unscoredNote` that the results page shows under the task when the attempt's `rawScore` is null. `co-t2` (type `hidden-profile`) records one response per action; `team-model.js` replays the actions against the scripted teammates, so `mount` and `score` share one model and a reload rebuilds the discussion exactly. Since S21 the first response of a case is a start response holding the rules it is played under (turn limit, repeat rate and a seed from `ctx.rngFor`), so the scripted repeats are deterministic and a case replays under its own rules even after `TEAM_RULES` changes; a case without one (before S21) replays under the earlier rules. The manifest also carries `resultsNote` (`{ title, text }`), shown on the skill's results page. Both fields are optional and not checked by `validateManifest()`.

**Skill catalogue.** `SKILL_CATALOGUE` in `src/skills/registry.js` lists the five skills in canonical order with their accent tokens and their facets from `docs/CONSTRUCTS.md` (signed off by the owner, 2026-11-27). The hub shows a skill whose module is not yet registered as "in preparation" from this entry. Since S6 all five modules are registered in `SKILL_MODULES`; their manifests are built from this entry, and `tests/registry.test.mjs` checks that they agree. A skill with no tasks yet shows Practice as "in preparation" on its skill page.

### `mount(el, ctx)`

Renders the task into `el` and returns an optional cleanup function. It builds DOM with `createElement` and `textContent`, never `innerHTML` with content strings (audit K-5). It never writes to storage. The context:

| Member | Meaning |
|---|---|
| `skillId`, `taskId` | |
| `mode` | `"practice"` or `"assessment"`. In assessment mode a task gives no feedback |
| `formId` | `"A"`, `"B"` or `"practice"` |
| `items` | The item array for this mode and form, chosen by the runner; for a multi-stimulus task in assessment (S20), in the attempt's stored `stimulusOrder` |
| `rng` | Seeded generator for this task in this sitting (`src/core/rng.js`). Use it for every random choice |
| `withholdRules` | True in practice while the student is in an evaluation cohort (S16, D-69; `evaluationCohort` in `src/app/progress.js`). Practice feedback that discloses a scoring rule then gives way to the neutral wording of `content/common/withheld.js` (`docs/SCORING.md`, Feedback withheld in an evaluation cohort). Always false in assessment mode |
| `responseScale` | Self-reports only (S18, D-72): the participant's arm, `"agreement"` or `"frequency"`, as recorded on the self-report record (`assignResponseScale` in `src/skills/common/self-report-score.js`). The component shows each statement on `itemScale(item, responseScale)` |
| `programmeEnd` | True in an end-of-programme sitting (S6; `isProgrammeEnd` in `src/skills/runner.js`): a programme sitting whose code ends in E (`programme.end`, schema 6). The self-report's retrospective items are then at the end of `items` |
| `now()` | Clock in epoch milliseconds. Use it for `shownAt` |
| `createTimer(limitMs, options)` | A timer with the participant's accommodation multiplier already applied (`src/core/timing.js`). Pass `null` for untimed. With `options.key` (S20, the item ID), one timer per stimulus: a saved timer is restored only for its own stimulus, and a timer for another stimulus ends the current one |
| `endTimer()` | S20: the current stimulus is finished. Stops its keyed timer and keeps its timing log in the record's `timings`; on completion `timing` totals them |
| `record({ itemId, response, shownAt, answeredAt? })` | Record one raw response and autosave. `shownAt` and `answeredAt` are epoch ms; the runner stores `shownAt` as ISO and computes `rtMs`. Returns a Promise that resolves when saved |
| `complete()` | The task is finished |
| `kind` | `"task"` or `"selfReport"` (S5) |
| `resume` | The responses already recorded, when resuming an in-progress record (S5). Start at the first item without a response; never re-record those items |
| `rngFor(itemId)` | A generator for one item, the same on every mount (S5). Use it for per-item choices such as option order, so a resumed item looks the same |
| `checkpoint()` | Save without a response, for example after pausing a timer (S5) |

### `score(attempt, form)`

A pure function: given the attempt (with its `itemResponses`, and `stimulusOrder` for a multi-stimulus task since S20) and the items of the form it was taken on, returns `{ rawScore, score }`, and `stimulusScores` for a multi-stimulus attempt that has an order. It uses nothing else, so any stored attempt can be re-scored. `score` is a number, null, or one value per facet code. A task with no automated score (CM-T3 Rewrite, S9) returns null `rawScore` and `score` and a boolean `coachScorable`, which the runner stores on the attempt. Each task's scoring is specified in `docs/SCORING.md`.

## Content convention

`content/<skill>/<task>.js` is an ES module exporting three arrays:

```js
export const formA = [ /* items */ ];
export const formB = [ /* items */ ];
export const practice = [ /* items */ ];
```

Every item has a unique `id` and `status: "draft"` or `"reviewed"`. Other fields are defined by the task and documented in `docs/ITEM-BANK.md`. `validateContent()` enforces:

- every item has an `id` and a valid `status`;
- no item ID appears in more than one pool, so practice and assessment items never mix (global rule) and forms A and B are disjoint (audit D-2).

A self-report module may also export `retrospective` (S6): end-of-programme items, one per facet, whose IDs are checked with the other pools. They are added after the form's items only in an end-of-programme sitting.

The runner calls `validateContent()` before every task and refuses to run on invalid content. Items are draft until reviewed by Hult staff.

## How a step runs

`runStep({ skill, step, sitting, store, el, existing, multiplier })` in `src/skills/runner.js` (S5; `runTask({ task, ... })` is kept as a wrapper):

1. Loads the step's content and validates it.
2. Chooses the items: the practice pool in practice mode, form A or B in assessment mode (`itemsFor`). For a self-report in an end-of-programme sitting, appends the content's `retrospective` items (S6).
3. Derives the step's seed from the sitting seed, skill ID and step ID.
4. Saves a new record with `status: "in-progress"`, or takes `existing` (an in-progress record of the same step) to resume.
5. Mounts the step with its context. Every `record()` appends the response and saves the record; saves run one after another, in order. A timed step's timer state is saved with each response and each `checkpoint()`. A timer saved while running resumes paused, at the remaining time it had when last saved, so time away from the page is not counted (S8). From the moment the step is mounted, the runner also keeps the step's active time (`activeMs`, S14): it counts while the page is visible, stops while it is hidden, and is saved with every autosave (`docs/DATA-SCHEMA.md`, Active time).
6. When the step calls `complete()`, unmounts it, stops its timer and its active-time clock, calls `score(record, items)` (for a self-report, also storing `quality` and `retrospective` when returned), and saves the record with `status: "complete"` through the store (which validates it).

`cancel()` unmounts without completing: it pauses the timer, stops the active-time clock, saves, and leaves the in-progress record for a later resume. `flush()` waits for pending saves.

## Application shell

`index.html` loads `src/app/main.js`. Every render reloads the records from the store, so the page always shows what is saved and a reload restores the same screen. Pure rules live in `src/app/progress.js` and are unit-tested; views build DOM with `createElement` and `textContent` only.

- **First run** (`#/start`): welcome (purpose, what is stored, prototype notice) → consent (a, required; b, optional; wording in `src/app/consent.js`, recorded in `docs/CONSENT.md`) → optional language question → your code. The participant record is created at the end of the language step. A returning student can enter an existing code instead of getting a new one.
- **Hub** (`#/hub`): one tile per skill in `SKILL_CATALOGUE`, with facets, estimated minutes (from the manifest's steps) and a status per mode; last activity; the programme sitting entry. While a programme battery is in progress, the hub shows only the battery.
- **Skill page** (`#/skill/<id>`): Practice (unlimited, feedback, never counted) and Assessment sitting (one per skill in the "self" window; no feedback until finished), each with its ordered steps. Assessment steps are taken in order; practice steps in any order.
- **Runner** (`#/run/<sittingId>/<stepId>`): runs one step, resuming at the next unanswered item. "Save and exit" and in-page links ask for confirmation while a step runs; the browser's Back button leaves without asking, which loses nothing because every response is already saved.
- **Results** (`#/results/<id>`, S11): available once an assessment sitting of the skill is complete; shows the latest complete sitting (mode, window, form, date): each task's indicators in plain language with SVG bars and the value in text, each task's and the self-report's "what this shows / does not show", the self-report facet means, the side-by-side panel (own view and tasks per facet, every facet flagged provisional, with reflection questions), and two or three draft development suggestions per facet whose buttons open the practice task directly (`src/app/practice.js`; closed during a programme battery). A task with no score shows its `unscoredNote`. A "Print or save as PDF" button prints that skill's report. In an evaluation cohort (S16) the results page, the profile and the printed report are built with `withhold: true` (`skillResults`, `src/report/model.js`): rule notes, rule-stating sentences, measure notes and suggestions marked `discloses` give way to neutral wording, with a notice; values never change.
- **Profile** (`#/profile`, S11): one row per skill in the canonical order, with the task summary indicators (`summary: true`) and the self-report facet means in separate columns. No composite, no radar chart, no ranking. The limitations, and the button that prints the full personal report.
- **Progress** (`#/progress`, S11): shown in the navigation only when a skill has two finished assessment sittings. Every value of every sitting side by side, with window, form and date; the banner "Change cannot yet be interpreted for individuals"; no arrows or differences. A Reliable Change Index column appears only when `RCI_CONFIG.enabled` and `thresholdsRecorded` are both true (`src/report/rci.js`).
- **Printed report** (S11): `src/report/print.js` puts `#print-report` in the page and calls `window.print()`; `styles/print.css` (A4) hides everything else. Cover (logo, participant code, date, each skill's sitting mode and form), one section per skill starting on a new page, and a limitations page.
- **Settings** (`#/settings`): code, extended time, reduced motion, programme-evaluation consent, export (JSON, responses CSV, scores CSV) and import of a JSON file (S12; `docs/DATA-SCHEMA.md`, Export formats and Import), reset all data (type `DELETE`).
- Rules for windows, forms and programme sittings: `docs/DATA-SCHEMA.md`, Sitting.

**Example skill.** Open `index.html?example` to add the developer stub skill to the hub (and to programme batteries). Without `?example`, the hub lists only production skills, of which there are none before S6. The end-to-end tests use it.
