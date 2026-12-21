# 5C Skills Assessment

A browser-based tool for Hult's five core skills: Collaboration, Curiosity, Critical Thinking, Creativity and Communication. It is intended for three uses:

- formative self-reflection by undergraduate students;
- input to coaching conversations;
- programme evaluation: cohort-level evidence of change between the start and end of the programme.

It is static and client-side. Nothing is sent to a server; data stays in the student's browser unless they export a file.

## Status

**Rebuilt tool, draft content, not yet piloted.**

- `index.html` is the rebuilt tool: first run with consent, a hub of the five skills, Practice and Assessment modes, programme sittings, autosave and resume, settings (extended time, reduced motion), results per skill, a profile, a progress page and a printable A4 report, and export and import of the student's data (JSON and two CSV files). `cohort.html` is the coach and programme view: it reads many students' export files in the coach's browser (nothing stored or sent) and shows descriptive cohort analyses (see [`docs/COHORT.md`](docs/COHORT.md)). Open `index.html?example` to try the flow with a developer stub skill. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
- Every question and task is a **draft** that Hult staff have not yet reviewed, and no pilot has been run, so no result is validated. Some tasks are not scored yet (the collaboration situations need expert keys; the communication rewrite is for a coach). Nothing is combined into a composite, and no change between sittings is interpreted.
- S14 (quality pass): keyboard-only, 390px, reload-and-resume, extended-time and reduced-motion end-to-end tests, automated accessibility checks with axe-core, a WCAG 2.2 AA checklist ([`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md)), a fairness review of the content with suggested rewrites, none applied ([`docs/FAIRNESS-REVIEW.md`](docs/FAIRNESS-REVIEW.md)), modelled step durations ([`docs/TIMING.md`](docs/TIMING.md)), and active time on task recorded in every attempt for the pilot.
- S15 (validation readiness): the pilot protocol ([`docs/VALIDATION-PLAN.md`](docs/VALIDATION-PLAN.md)), scripts that run the pilot analyses on the cohort CSV files ([`analysis/`](analysis/README.md)), tested on clearly labelled synthetic data only, and the release checklist for freezing the scoring rules ([`docs/CHANGELOG.md`](docs/CHANGELOG.md)). Sample sizes, cut-offs and the ethics process are placeholders for Hult to set; nothing is frozen or tagged.
- Owner decisions of 17 December 2026: 31 open decisions settled, among them identical self-report forms, an end-of-programme code ending in E (for example `SEP26-2E`), two rewrites per communication form, headline indicators for two tasks and no practice rows in the cohort files. Details are in [`docs/CHANGELOG.md`](docs/CHANGELOG.md).
- S16 (evaluation-cohort gating, owner decision D-69 of 18 December 2026): between a programme start sitting and a completed end sitting (code ending in E), the tool withholds every explanation that discloses how a task is scored, with neutral draft wording; each programme sitting records the practice done before it, and the pilot analysis uses it as a covariate.
- S19 (critical thinking fixes, owner decisions D-73 and D-74 of 18 December 2026): the "How sure are you?" task now shows relevant, irrelevant and misleading new information and scores whether students change their answers only when the information is relevant; the conditional-reasoning items whose answer is the cards named in the rule are reported separately in the coach view and the pilot analysis.
- S20 (two stimuli per form, from the psychometric review's P-3): Alternate uses, Problem finding, Asking questions and Team decision each have two objects, situations or cases per form, shown one after the other in an order drawn from the sitting; the timed tasks give 2 minutes to each (to be confirmed by the owner, D-89); the score is the mean across the two, each one's score is stored, and the pilot analysis splits the variance into person, stimulus and person-by-stimulus parts.
- Open decisions and outstanding review work are listed in [`docs/OPEN-DECISIONS.md`](docs/OPEN-DECISIONS.md). The audit, the rebuild plan and the reproducible evidence are in [`audit/`](audit/): start with [`audit/AUDIT-REPORT.md`](audit/AUDIT-REPORT.md) and [`audit/BUILD-PLAN.md`](audit/BUILD-PLAN.md).
- Repository rules, conventions and the visual system are in [`CLAUDE.md`](CLAUDE.md).

### The legacy prototype is archived

The original prototype, `legacy/skills-assessment-hult.html`, is kept unchanged for reference and for the characterisation tests that reproduce the audit's findings. Since S14 the tool no longer links to it. The audit found it unfit for programme evaluation and several of its scores misleading: do not use its scores to judge any student or programme. See [`legacy/README.md`](legacy/README.md).

## Running locally

The tool must be served over HTTP. Opening the files directly from disk (`file://`) is not supported. The rebuilt tool is written as ES modules (`<script type="module">` and `import`), and browsers load module scripts under CORS rules; a page opened from `file://` has no proper origin, so Chromium-based browsers (Chrome, Edge) refuse to load its modules and the page stays blank. Other browsers are not consistent either, so `file://` is not supported anywhere. Serving the files over HTTP gives them an origin. This was decided on 2026-11-26 in favour of testable modules (see the decisions log in `audit/BUILD-PLAN.md`). The legacy prototype is a single classic-script file and still opens from disk. From the repository root:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/> for the tool, or <http://localhost:8000/?example> to include the developer stub skill. The archived legacy prototype is at <http://localhost:8000/legacy/skills-assessment-hult.html> (not linked from the tool). The coach and programme view is at <http://localhost:8000/cohort.html>. The design-system style guide is at <http://localhost:8000/styleguide.html>.

## Running the tests

Requires Node 18 or later. There are no dependencies to install for `npm test` and `npm run lint`. The end-to-end tests need Playwright with Chromium and the axe-core devDependency (`npm install`, development only; nothing from `node_modules` is ever loaded by the tool).

```sh
npm test
```

```sh
npm run lint
```

```sh
npm run e2e
```

- `npm test` runs every `tests/*.test.mjs` file: unit tests for the platform core (random numbers, IDs, data model, storage, migrations, timers, routing, skill registry) and the characterisation tests in `tests/legacy-scoring.test.mjs`, which assert the prototype's current scores, including the defective ones recorded by the audit, so that any later change to scoring is deliberate.
- `npm run lint` runs static checks (charset, no network URLs or network APIs, no curly quotes in scripts, no `innerHTML`, no rounded corners) on every `.html`, `.css` and `.js` file outside `audit/` and `legacy/`.
- `npm run e2e` runs the Playwright end-to-end tests in Chromium (`tests/e2e/`), including the S14 quality pass (`tests/e2e/quality.e2e.mjs`): every skill in both modes by keyboard only with a reload in every step, a 390px touch run with an export and import round trip, extended time, reduced motion, and axe-core on every screen. It needs Playwright, a Chromium build and `npm install` (axe-core); it does not use the network.
- `npm run fairness` regenerates `docs/FAIRNESS-REVIEW.md`; `npm run timing` runs the scripted typical-pace run and regenerates `docs/TIMING.md`.
- `npm run synthetic` regenerates the synthetic pilot fixture (`analysis/fixtures/synthetic/`); `npm run analysis:synthetic` runs the pilot analysis on it, and `npm run analysis -- --responses ... --scores ... --sittings ...` on real cohort files (see [`analysis/README.md`](analysis/README.md)).
- `npm run schema` regenerates `docs/data-schema.json` from `src/core/schema.js`; a test fails if it is out of date.

See the Testing section of `CLAUDE.md` for details, and `audit/README.md` to reproduce the audit evidence.

## Documentation

| File | Contents |
|---|---|
| [`docs/CONSTRUCTS.md`](docs/CONSTRUCTS.md) | Draft definitions and facets for each skill |
| [`docs/REVIEW-CHECKLIST.md`](docs/REVIEW-CHECKLIST.md) | Checklist for Hult reviewers approving each skill |
| [`docs/SCORING.md`](docs/SCORING.md) | Scoring specification (legacy formulas and the platform's stub scoring) |
| [`docs/ITEM-BANK.md`](docs/ITEM-BANK.md) | Item bank conventions and item table |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Module layout, skill module contract, content convention |
| [`docs/DATA-SCHEMA.md`](docs/DATA-SCHEMA.md) | Data model, storage, migrations and export formats |
| [`docs/CONSENT.md`](docs/CONSENT.md) | Consent wording, every version, word for word |
| [`docs/data-schema.json`](docs/data-schema.json) | The data model as JSON Schema (generated) |
| [`docs/COHORT.md`](docs/COHORT.md) | Coach and programme view: import rules, who is included, statistical methods |
| [`docs/VALIDATION-PLAN.md`](docs/VALIDATION-PLAN.md) | Pilot and validation protocol: aims, sample, cognitive interviews, design, analyses, item decision rules, display before and after the pilot, programme evaluation design, data protection |
| [`analysis/README.md`](analysis/README.md) | Pilot analysis scripts (Node) and the synthetic test data |
| [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md) | WCAG 2.2 AA checklist with evidence (S14) |
| [`docs/FAIRNESS-REVIEW.md`](docs/FAIRNESS-REVIEW.md) | Fairness review of the content: flagged sentences and suggested rewrites (generated) |
| [`docs/TIMING.md`](docs/TIMING.md) | Modelled time per step from the scripted typical-pace run (generated) |
| [`docs/OPEN-DECISIONS.md`](docs/OPEN-DECISIONS.md) | Open decisions and outstanding human review work |
| [`docs/DESIGN.md`](docs/DESIGN.md) | Pointer to the visual system in `CLAUDE.md` |
| [`docs/CHANGELOG.md`](docs/CHANGELOG.md) | Changes by session and scoring version |

## Licence

`PLACEHOLDER: licence to be chosen by the owner` (see [`LICENSE`](LICENSE)).
