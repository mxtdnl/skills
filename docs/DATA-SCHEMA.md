# Data schema

**Purpose.** Specifies the data the tool stores and exports: records, fields, versioning, storage keys and file formats. It is the contract between the tool, the export and import functions, the coach/cohort view and any later Hult-systems integration.

**Source of truth.** The field definitions in `src/core/schema.js` (`RECORDS`). `validate()` checks records against them, and `docs/data-schema.json` (JSON Schema, draft 2020-12) is generated from them with `npm run schema`. `tests/schema.test.mjs` fails if the JSON file is out of date. This document explains the fields; where it and `schema.js` disagree, `schema.js` is right and this document must be corrected.

The legacy prototype stores nothing and exports only a text summary (audit D-1, L-1). Everything below applies to the rebuilt tool only.

## Versioning

Three versions are recorded, all defined in `src/core/version.js`:

| Field | Type | Meaning | Changes when |
|---|---|---|---|
| `schemaVersion` | integer | Shape of the stored records. Also the `<N>` in the storage prefix `skills5c:v<N>:` | A field is added, removed, renamed or changes meaning. Needs a migration |
| `appVersion` | semver string | The release of the tool. Matches `package.json` | Every release |
| `scoringVersion` | semver string | The scoring rules in force | Any change to any scoring function. Documented in `docs/SCORING.md` |

Current values: `schemaVersion` 9, `appVersion` 0.19.0, `scoringVersion` 1.10.0-draft.

Every record carries `schemaVersion`. A sitting carries all three plus `formId` and `seed`. Task attempts and self-reports carry `scoringVersion` and every raw response with its timing, so any score can be recomputed under a later scoring version (audit D-6). Results with different `scoringVersion` values are never compared without re-scoring.

## Records

There are four record types. Each record has a `type` field naming its type. No record has a field for a name, email address or any other direct identifier, and the validator rejects any field not listed here, so one cannot be added by accident (CLAUDE.md, Technical conventions 10).

Common formats:

- **date-time**: ISO 8601 with a time zone, as produced by `Date.prototype.toISOString()`, for example `2026-11-26T09:00:00.000Z`.
- **participant ID**: `P-XXXX-XXXXC`, eight random Crockford base-32 characters (40 bits) and one check character. See [Identifiers](#identifiers).
- **record ID**: a type prefix (`S`, `A` or `R`), a hyphen and 16 random Crockford base-32 characters (80 bits).
- **slug**: lower-case letters, digits, `_` and `-`, for skill and task IDs.

### Participant

One student.

| Field | Type | Required | Notes |
|---|---|---|---|
| `type` | `"participant"` | yes | |
| `schemaVersion` | integer | yes | |
| `id` | participant ID | yes | Random. The only identifier |
| `createdAt` | date-time | yes | |
| `consent` | object | yes | See below |
| `languageBackground` | object | no | Only if `consent.languageBackground` is true (audit E-1) |
| `settings` | object | no | See below. Written by the first-run flow and the Settings page |

`consent`:

| Field | Type | Notes |
|---|---|---|
| `noticeVersion` | string | Version of the consent wording the student saw, from `src/app/consent.js` (currently `consent-2026-11-27`). Every version's wording is in `docs/CONSENT.md`. Records migrated from schema version 1 carry `dev-harness` |
| `givenAt` | date-time | Time of the latest consent decision (first run, or a change in Settings) |
| `toolUse` | `true` | Consent (a): agreed to use the tool as described. Required; the tool cannot be used without it. Added in schema version 2 |
| `programmeEvaluation` | boolean | Agreed that results may be used, pseudonymously, for cohort-level programme evaluation (audit F-2) |
| `languageBackground` | boolean | Agreed to record language background, for differential item functioning checks in the pilot |

`languageBackground`:

| Field | Type | Notes |
|---|---|---|
| `englishFirstLanguage` | `"yes"`, `"no"` or `"prefer-not-to-say"` | Answer to "Is English your first language?". The categories Hult needs for the pilot analysis are not decided (S15). A change is a schema change |

`settings` (schema version 2):

| Field | Type | Notes |
|---|---|---|
| `timeMultiplier` | `1`, `1.5` or `2` | Extended time for timed tasks (audit E-3). Passed to the runner; recorded on each timed attempt as `timing.multiplier` |
| `reducedMotion` | boolean | Reduce motion even if the operating system does not ask for it |

### Sitting

One occasion on which a participant works through the steps of one skill (its self-report and tasks), in one mode, with one form.

| Field | Type | Required | Notes |
|---|---|---|---|
| `type` | `"sitting"` | yes | |
| `schemaVersion` | integer | yes | |
| `id` | record ID, prefix `S` | yes | |
| `participantId` | participant ID | yes | |
| `skillId` | slug | yes | The skill this sitting covers. Added in schema version 2 |
| `mode` | `"practice"` or `"assessment"` | yes | Practice: practice pool, feedback allowed, not used as evidence. Assessment: fixed form, no feedback until the skill is complete |
| `windowId` | `"self"`, `"programme:<code>"` or null | yes | Assessment window; null for practice. See [Windows](#windows-and-programme-sittings). Added in schema version 2 |
| `programme` | object or null | yes | Set for a sitting that is part of a programme battery. See below. Added in schema version 2 |
| `formId` | `"A"`, `"B"` or `"practice"` | yes | `"practice"` in practice mode; `"A"` or `"B"` in assessment mode |
| `seed` | integer, 0 to 2^32 - 1 | yes | Seeds every random choice in the sitting (see `src/core/rng.js`) |
| `appVersion` | semver | yes | |
| `scoringVersion` | semver | yes | |
| `startedAt` | date-time | yes | |
| `completedAt` | date-time or null | yes | Null until the sitting is complete |
| `practiceExposure` | object or null | no | Programme sittings only. Practice done before the sitting; see [Practice exposure](#practice-exposure-schema-7). Null on a programme sitting migrated from schema 6 (not recorded). Added in schema version 7 (S16, D-69) |

`programme`:

| Field | Type | Notes |
|---|---|---|
| `code` | string | The coach's sitting code, normalised to upper case, for example `SEP26-1` or `SEP26-2E`: 2 to 12 letters or digits, a hyphen, a digit from 1 to 9, and an optional E for the end of the programme |
| `window` | integer, 1 to 9 | The digit in the code. It sets the form (odd: the first form, even: the other) |
| `end` | boolean | True when the code ends in E: an end-of-programme sitting, which asks the retrospective items. Added in schema version 6 (D-2, D-63); migrated sittings get `window` even, as before |
| `skillOrder` | array of slugs | The fixed order of the battery, the same on every sitting of the battery |
| `position` | integer | This sitting's index in `skillOrder` |

Form assignment (`assignForm` and `firstForm` in `src/skills/runner.js`, audit D-2). Every participant has a first form, set by the parity of an FNV-1a hash (`seedFromString`, `src/core/rng.js`) of their participant ID: even means A first, odd means B first. Because it depends only on the code, a student who re-enters their code on a new device keeps the same order.

- **Programme sittings** take the form from the window: odd windows (1, the start) get the first form, even windows (2, the end) get the other. This keeps the counterbalancing correct even if the student's browser data is lost between the two sittings.
- **Self-directed assessment sittings** get the other form from the participant's most recent assessment sitting of the same skill, or their first form if there is none.

The form used is stored as `formId` on each sitting.

Per-task seeds are derived as `seedFromString("<seed>:<skillId>:<taskId>")`, so adding or reordering tasks does not change the random choices within another task. Per-item generators (`ctx.rngFor(itemId)`) are derived as `seedFromString("<taskSeed>:<itemId>")`, so an item resumed after a reload shows the same option order.

### Windows and programme sittings

- A **practice** sitting has no window (`windowId: null`). Practice is unlimited and never counted as evidence.
- An **assessment** sitting belongs to one window. A participant has at most one assessment sitting per skill per window.
  - `"self"`: started by the student from the skill page. One per skill.
  - `"programme:<code>"`: started with a coach's sitting code. The code starts a full battery: one assessment sitting per available skill, created together, in the fixed canonical order (`SKILL_CATALOGUE` in `src/skills/registry.js`), each recording that order in `programme.skillOrder`. Steps are taken in that order; practice and self-directed assessment are unavailable until the battery is complete. Each code can be used once.
- Sitting code format: 2 to 12 letters or digits, a hyphen and one window digit (`^[A-Z0-9]{2,12}-[1-9]$`, after normalising case and removing spaces). The code is not verified against any list: the tool has no server, so any well-formed code is accepted.
- A sitting is complete when every step has a complete record; `completedAt` is then set.
- **End of programme (S6; schema 6).** A programme sitting with `programme.end` true, from a code that ends in E (for example `SEP26-2E`), is an end-of-programme sitting (`isProgrammeEnd`, `src/skills/runner.js`). Only these sittings ask the self-report's retrospective items (audit D-5). Until schema 5 the end was inferred from an even window; separating the two lets a pilot use a second window without the retrospective items (D-2, D-63). A code ending in E must set `end` true, and the window must equal the digit in the code (`validate()`).

### TaskAttempt

One attempt at one task within a sitting.

| Field | Type | Required | Notes |
|---|---|---|---|
| `type` | `"taskAttempt"` | yes | |
| `schemaVersion` | integer | yes | |
| `id` | record ID, prefix `A` | yes | Added to the S3 prompt's field list so that a sitting can hold more than one attempt at a task (for example, repeated practice) |
| `sittingId` | record ID, prefix `S` | yes | |
| `skillId` | slug | yes | |
| `taskId` | slug | yes | |
| `itemResponses` | array of item responses | yes | In the order answered |
| `rawScore` | number or null | yes | Defined per task in `docs/SCORING.md` |
| `score` | number, null, or object | yes | A single number, or one number (or null) per facet code, for example `{ "CT1": 0.6, "CT2": null }`, in line with the per-facet reporting decision in `docs/CONSTRUCTS.md` |
| `scoringVersion` | semver | yes | The version that produced `rawScore` and `score` |
| `status` | `"in-progress"` or `"complete"` | yes | Added in schema version 2. An in-progress attempt has `rawScore`, `score` and `completedAt` null |
| `startedAt` | date-time | yes | When the step was first opened |
| `updatedAt` | date-time | yes | Last autosave |
| `completedAt` | date-time or null | yes | Null while in progress |
| `timerSnapshot` | object | no | The timer state (`snapshot()` in `src/core/timing.js`) while a timed task is in progress, so it resumes with the same time left. A snapshot saved while running is resumed paused at `updatedAt`, so time away is counted as paused (S8). Removed on completion. In a task with a timer per stimulus (S20) it carries `key`, the item ID of the stimulus it belongs to, and is restored only for that stimulus; between stimuli there is none |
| `timing` | timing log | no | Present for completed timed tasks. With a timer per stimulus (S20) it totals `timings`: `limitMs` is the base limit per stimulus, `extendedMs` and `pausedMs` are sums, `expired` is true if any stimulus expired |
| `stimulusOrder` | array of item IDs | no | Multi-stimulus tasks (CR-T1, CR-T2, CU-T2, CO-T2) in an assessment sitting: the form's items in the order shown, drawn from the sitting's seed when the attempt starts (`src/skills/common/stimuli.js`). Absent on records from before schema 9, which were answered on a one-stimulus form, and in practice. Added in schema version 9 (S20) |
| `timings` | array of timing logs, each with `itemId` | no | Multi-stimulus timed tasks: the timing log of each stimulus, kept when it finishes (also while the attempt is in progress). Added in schema version 9 |
| `stimulusScores` | array of `{ itemId, position, rawScore, score }` | no | Multi-stimulus tasks, set on completion: each stimulus's score by the task's one-stimulus rules, `position` 1 for the stimulus shown first. `score` and `rawScore` of the attempt are their means (`docs/SCORING.md`, Multi-stimulus tasks). Never set while in progress. Added in schema version 9 |
| `coachScorable` | boolean | no | Set on completion of a task with no automated score (CM-T3 Rewrite): true when the attempt holds a finished, non-empty response for a coach to score. Never set while in progress. Added in schema version 4 |
| `activeMs` | number, at least 0 | no | Active time on the step in milliseconds: see [Active time](#active-time-activems). Added in schema version 5 |
| `unchangedRewrites` | integer, at least 0 | no | Set on completion of CM-T3: the number of finished rewrites identical to their original once spaces and line breaks are collapsed (D-29). Not a score. Never set while in progress. Added in schema version 6 |

Item response:

| Field | Type | Notes |
|---|---|---|
| `itemId` | string | Matches an item `id` in `content/` |
| `response` | any JSON value | Raw response. Its shape is defined by the task and documented with it. Options are stored by their original index, never by screen position |
| `rtMs` | number or null | Milliseconds from `shownAt` to the response. Null if not answered |
| `shownAt` | date-time | |

Timing log (from `src/core/timing.js`, audit E-3, I-5):

| Field | Type | Notes |
|---|---|---|
| `limitMs` | number or null | Base time limit. Null if untimed |
| `multiplier` | number, at least 1 | Accommodation multiplier (1 = standard time) |
| `extendedMs` | number | Total time added by the student's extensions |
| `pausedMs` | number | Total time paused |
| `expired` | boolean | The limit was reached before the task was completed |

### SelfReport

One skill's self-report questionnaire within a sitting.

| Field | Type | Required | Notes |
|---|---|---|---|
| `type` | `"selfReport"` | yes | |
| `schemaVersion` | integer | yes | |
| `id` | record ID, prefix `R` | yes | Added, as for TaskAttempt |
| `sittingId` | record ID, prefix `S` | yes | |
| `skillId` | slug | yes | |
| `responses` | array of item responses | yes | Same shape as a task's item responses |
| `responseScale` | `"agreement"` or `"frequency"` | yes | The participant's response-scale arm (D-72, S18): on `"agreement"` every statement used the agreement scale; on `"frequency"` statements marked `scale: "frequency"` in the content used Never to Always and the others the agreement scale. Drawn from the participant's code, so the same in every sitting (`docs/SCORING.md`, Self-report revision). Set when the record is created and kept on resume. Added in schema version 8; earlier self-reports migrate to `"agreement"` |
| `score` | number, null, or object | yes | As for TaskAttempt. From scoringVersion 1.0.0-draft: one mean per facet code plus `skill`, on the 1 to 5 scale (`docs/SCORING.md`, Self-report) |
| `retrospective` | object | no | End-of-programme sittings only: one retrospective ("then") mean per facet code, 1 to 5, or null. Never part of `score`. Added in schema version 3 |
| `quality` | object | no | Response-quality indicators, for the coach view only; never shown to the student and never used in a score. See below. Added in schema version 3 |
| `scoringVersion` | semver | yes | Added: a self-report score is a scoring rule too (D-6) |
| `status`, `startedAt`, `updatedAt`, `completedAt` | | yes | As for TaskAttempt. Added in schema version 2 |
| `activeMs` | number, at least 0 | no | As for TaskAttempt. Added in schema version 5 |

`quality` (schema version 3; set on completion by the self-report scoring):

| Field | Type | Notes |
|---|---|---|
| `items` | integer | Items on the form taken, not counting retrospective items |
| `answered` | integer | Items with a valid answer (an integer from 1 to 5) |
| `missing` | integer | `items` minus `answered` |
| `straightLining` | boolean | Every valid answer is the same (at least 3 answers) |
| `medianItemMs` | number or null | Median time per item: on each screen, the gap from the previous answer (or from the screen appearing) |
| `fastResponding` | boolean | `medianItemMs` under 1000 |
| `longestRun` | integer | Longest run of identical answers, in the order shown |
| `longRun` | boolean | `longestRun` at or above the provisional threshold (6) |

**CT-T3 revised responses (S19).** A CT-T3 revised response (`phase: "revised"`) also records `evidenceId`, the ID of the evidence shown (`revision.id` in the content, for example `CT-T3-A04-E2`). Reworded evidence takes a new ID, so a record says which wording the student saw. Revised responses recorded before S19 have no `evidenceId`; they were all answered on the `-E1` wording (`docs/ITEM-BANK.md`, Evidence retired in S19). No schema change: a response's shape is defined by its task, and scoring does not read `evidenceId`.

A self-report may hold more than one response per item: every change of answer is recorded, in order, and the last one counts.

**Retired items (S18).** A self-report answered before S18 holds responses to items that S18 retired (R-24). They stay in the record unchanged. The content keeps each retired item (`retired` pool, with `replacedBy`), so the record is rescored on the items it answered, and the export and the coach view know their status. Self-report means from before and after S18 are on different item sets (D-85).

### Active time (`activeMs`)

Added in schema version 5 (S14), so that the pilot has real per-step durations (`estMinutes` is currently modelled, `docs/TIMING.md`). The runner (`runStep`, `src/skills/runner.js`) keeps a clock for each step:

- it runs while the step is mounted and the page is visible (`document.visibilityState`), from the moment the step's content has loaded;
- it stops when the page is hidden (another tab, the window minimised, the screen locked), when the student leaves the step (Save and exit, a link, another route) and on completion, and starts again when the page is visible or the step is resumed;
- the total is summed over every visit to the step and saved with every autosave, so a reload loses at most the time since the last save (the page saves when it is hidden, which a reload or a closed tab normally triggers first);
- time with the page visible but the student away from the device **is** counted. The pilot analysis should treat long gaps between responses (`rtMs`, `shownAt`) as idle time, not as work (D-59).

`activeMs` is 0 when a step starts and is a whole number of milliseconds. It is never scored and never shown to the student. A record saved before schema 5 has no `activeMs`, and resuming such an in-progress record does not start one, so that no record carries a partial total; unknown is not zero. In scores.csv it is written as the measure `<step>.activeMs` with scale `ms`; the coach view lists it in the drill-down and the CSV files but gives it no distribution or change table (`docs/COHORT.md`).

### Autosave

The runner (`runStep`, `src/skills/runner.js`) saves a step's record when the step starts, after every item response and on completion, in that order. A reload therefore loses nothing that was answered; the step resumes at the first item without a response. Leaving a step (the exit button, a link, or another route) pauses its timer and saves the timer state. Closing the tab while a timed task runs does not pause the timer: the time limit keeps running, as it would on paper.

### Cross-field rules

These rules are enforced by `validate()` but cannot be expressed in `docs/data-schema.json`:

1. `participant.languageBackground` may be present only if `participant.consent.languageBackground` is true.
2. A practice sitting has `formId` `"practice"`; an assessment sitting has `formId` `"A"` or `"B"`.
3. `sitting.completedAt`, if set, is not before `sitting.startedAt`.
4. A record whose `schemaVersion` is not the current version is rejected until it has been migrated.
5. A practice sitting has `windowId` and `programme` null; an assessment sitting has a `windowId`.
6. A sitting with `programme` has `windowId` `"programme:<code>"`, `programme.window` equal to the last digit of the code, and `programme.skillOrder[programme.position]` equal to `skillId`. A sitting without `programme` has `windowId` `"self"` or null.
7. On task attempts and self-reports: `status` `"complete"` needs `completedAt`; `"in-progress"` needs `completedAt`, `score` (and `rawScore`) null, and no `quality`, `retrospective`, `coachScorable`, `unchangedRewrites` or `stimulusScores`; `timerSnapshot` only while in progress; `updatedAt` and `completedAt` not before `startedAt`.
8. `consent.toolUse` is `true`.
9. `sitting.practiceExposure` is present only on a sitting with `programme` (S16), and in each of its tasks `completed` is not more than `attempts`.

## Identifiers

`src/core/ids.js`. All identifiers come from `crypto.getRandomValues`; none is derived from any personal data.

- **Participant ID** `P-XXXX-XXXXC`. Crockford base 32 (digits and upper-case letters without I, L, O and U), so a student can copy it by hand. Input is normalised: case is ignored, spaces and hyphens are dropped, `O` is read as `0`, and `I` and `L` as `1`. The check character is a weighted sum (odd weights 1, 3, 5, ... 15) modulo 32: it detects every single-character substitution, and every swap of two adjacent body characters except where their values differ by exactly 16.
- **Record IDs** `S-`, `A-`, `R-` followed by 16 random characters. Not meant to be typed.

**Keeping the code between sittings (decided in S5).** The student keeps it. The first-run flow shows the code with a "save this code" prompt (copy button, advice to write it down or store it in notes or a password manager) and will not continue until the student ticks "I have saved my code". The code is shown again in Settings. On a new device or browser, the student chooses "I already have a code" on the welcome screen and types it; the check character catches mistyping. Records stored in another browser are not copied: the coach matches files by code. The tool cannot recover a lost code.

## Storage

`src/core/store.js`. Every adapter implements the same Promise-based interface, so that a server or LMS adapter can replace local storage later without changing the rest of the tool:

| Method | Returns | Notes |
|---|---|---|
| `load(type, id)` | record or null | |
| `save(type, record)` | record | Validates first; an invalid record is refused with a `TypeError` |
| `list(type)` | records, sorted by key | |
| `remove(type, id)` | boolean | |
| `clear()` | number of records removed | Removes every record in the current namespace (Settings, reset all data). Keys outside it are untouched |
| `exportAll()` | storage bundle | Every record in the namespace, as `{ format, schemaVersion, appVersion, exportedAt, records }`. A storage-level dump used by tests and migrations; the student's file is built by `buildExport()` (see [Export formats](#export-formats)) |
| `importAll(bundle, { mode })` | `{ imported, rejected, migrations }` | Migrates, validates every record, then writes the valid ones, overwriting records with the same ID. `mode` is `merge` (default) or `replace`. Storage-level; the student-facing import is `mergeImport()` (see [Import](#import)) |

Properties: `persistent` (false when data is held only in memory) and `notice` (the text to show when it is false). `onStatusChange(callback)` reports a switch to memory.

**LocalStorageAdapter.** Keys are `skills5c:v<schemaVersion>:<type>:<id>`, for example `skills5c:v5:sitting:S-0123456789ABCDEF`. Values are the record as JSON. Every access is wrapped in `try/catch`. If storage is unavailable at start-up (blocked, private mode, disabled), or a write fails later (quota), the adapter copies what it can read into memory, switches to memory, keeps working, and sets the notice: "Your browser is not letting this tool save data, so your progress will not be saved. If you close or reload this page, your answers will be lost." `mountStorageNotice(adapter, element)` shows it in a `role="status"` element. A corrupt entry is read as missing. Keys outside the `skills5c:` namespace are never touched.

**MemoryAdapter.** For tests. Same interface, nothing persists, no notice.

### Evaluation cohort (S16)

Decided by the owner on 2026-12-18 (D-69, options a and b). A student is **in an evaluation cohort** when they have an assessment programme sitting whose code does not end in E (a start sitting, complete or not), and no end battery (a code ending in E, `programme.end` true) has been completed that was started after their latest start sitting (`evaluationCohort` and `withholdRules`, `src/app/progress.js`). A battery is complete when every sitting of the code is complete, by `completedAt` or by its steps. Consequences:

- An end battery in progress does not end the cohort; everything is shown again once it is complete.
- A second window without E (pilot window 2) does not end the cohort.
- A new start sitting after a completed end battery starts a new cohort.
- Consent plays no part: every student in a programme is treated alike, so a cohort is not split by an answer that can change later (D-76). Self-directed sittings never put a student in a cohort.

While a student is in a cohort, the tool withholds every explanation that discloses a scoring rule and shows neutral wording instead (`docs/SCORING.md`, Feedback withheld in an evaluation cohort). Practice stays open. Nothing is stored about the gating itself: it is worked out from the sittings each time.

### Practice exposure (schema 7)

`practiceExposure` on a programme sitting records the practice done in this browser before it, so that practice can be modelled in the start-to-end comparison (D-69 b). It is a snapshot taken when the battery is created (`practiceExposure`, `src/app/progress.js`): practice after that never changes it.

| Field | Type | Notes |
|---|---|---|
| `recordedAt` | date-time | The sitting's `startedAt`. Practice task attempts started before it are counted |
| `tasks` | array | One entry per task of the skill that has a practice step, in the skill's task order, zero attempts included |
| `tasks[].taskId` | slug | |
| `tasks[].attempts` | integer, 0 or more | Practice task attempts of that task, in progress or complete |
| `tasks[].completed` | integer, 0 to `attempts` | Of those, the complete ones |
| `tasks[].activeMs` | number or null | Total active time of the counted attempts (`activeMs`, S14). Null when any of them has none (attempts saved before schema 5) |

Limits: only practice in the same browser is counted, and clearing the browser's data or using another device loses it (the counts then fall between sittings; the pilot analysis counts and excludes those cases). Sittings not in a programme carry no `practiceExposure` (`validate()` refuses one), and practice sittings never do.

## Migrations

`src/core/migrate.js`. Data moves between schema versions as a bundle `{ schemaVersion, records: { <type>: [...] } }`, the shape `exportAll()` produces. Each migration advances exactly one version, never mutates its input and never drops raw responses. `migrate(bundle)` applies the chain up to the current version; it refuses data from a newer build and reports a gap in the chain.

Two paths use it:

- `importAll()` migrates an imported file before validating it.
- On start-up, `LocalStorageAdapter` calls `migrateStoredNamespaces()`, which reads each older namespace (`skills5c:v<N>:` with N below the current version), migrates it, writes it to the current namespace, and only then removes the old keys. If a migration fails, the old data is left untouched.

To add a version, follow the steps at the top of `src/core/migrate.js`.

| From | To | Change | Session |
|---|---|---|---|
| (none) | 1 | First schema | S3 |
| 1 | 2 | Adds `consent.toolUse`, `participant.settings` (optional), `sitting.skillId`, `windowId` and `programme`, and `status`, `startedAt`, `updatedAt`, `completedAt` and `timerSnapshot` (optional) on task attempts and self-reports. Defaults: `toolUse` true; `skillId` from the sitting's records, else `"_unknown"`; `windowId` `"self"` for assessment, null for practice; `programme` null; attempts `"complete"`, with all three times set to the first response's `shownAt` (else the sitting's `startedAt`, else the Unix epoch). Version 1 data could be made only by the S3 developer harness | S5 |
| 2 | 3 | Adds `retrospective` and `quality` (both optional, set only on completion) to self-reports. No existing record changes; version 2 self-reports keep their stub scores (scoringVersion 0.3.0) and can be re-scored from their raw responses | S6 |
| 3 | 4 | Adds `coachScorable` (optional, set only on completion) to task attempts. No existing record changes: no version 3 record holds a communication task | S9 |
| 4 | 5 | Adds `activeMs` (optional) to task attempts and self-reports. No existing record changes: version 4 records are not given an `activeMs`, because their active time is unknown | S14 |
| 5 | 6 | Adds `programme.end` to programme sittings, set to true at an even window, the rule until version 5, so a migrated sitting keeps its meaning. Adds `unchangedRewrites` (optional, set only on completion) to task attempts; migrated CM-T3 attempts are not given one and can be rescored | Owner decisions 2026-12-17 |
| 6 | 7 | Adds `practiceExposure` to programme sittings: null (not recorded) on every existing programme sitting. It is not reconstructed from stored practice records, because a migrated bundle cannot tell which practice tasks the skill had at the time and a reconstruction would be mistaken for a snapshot. Other records are unchanged | S16 |
| 7 | 8 | Adds `responseScale` (required) to self-reports: `"agreement"` on every existing self-report, complete or in progress, which is the only scale shown before version 8. Other records are unchanged | S18 |
| 8 | 9 | Adds `stimulusOrder`, `timings` and `stimulusScores` (all optional) to task attempts, and an optional `key` to a timer snapshot. No existing record changes: version 8 attempts were answered on one-stimulus forms and rescore unchanged (`docs/SCORING.md`, Multi-stimulus tasks). An in-progress version 8 attempt at a multi-stimulus task, resumed, is given an order with the stimulus it answered first | S20 |

## Export formats

Session 12. Code: `src/report/export.js` (building, validating and the CSV files), `src/report/csv.js` (RFC 4180), `src/app/transfer.js` (downloads), Settings, Export and import. Every file is made in the browser and saved through a download link; nothing is sent anywhere. Three files can be saved, each named after the participant's code and the local date of the export:

| File | Name | Contents |
|---|---|---|
| JSON | `skills5c-<participantId>-<YYYY-MM-DD>.json` | The complete participant record. The only file that can be imported |
| Responses | `skills5c-<participantId>-<YYYY-MM-DD>-responses.csv` | One row per recorded item response |
| Scores | `skills5c-<participantId>-<YYYY-MM-DD>-scores.csv` | One row per stored score value |

### JSON export

The complete participant record: the participant (consent, language background if consented, settings), and every sitting, task attempt (item-level responses with `rtMs` and `shownAt`, timing log, scores) and self-report (responses, scores, retrospective means, response-quality indicators) that belongs to that participant, in progress or complete, with every version field each record carries. Records are listed in the order they were started.

```json
{
  "format": "skills5c-export",
  "schemaVersion": 6,
  "appVersion": "0.15.0",
  "scoringVersion": "1.7.0-draft",
  "exportedAt": "2027-06-08T10:00:00.000Z",
  "participantId": "P-0000-00000",
  "evaluationConsent": true,
  "records": {
    "participant": [{ "...": "exactly one" }],
    "sitting": [],
    "taskAttempt": [],
    "selfReport": []
  }
}
```

| Field | Notes |
|---|---|
| `format` | Always `skills5c-export` |
| `schemaVersion` | The schema version of every record in the file |
| `appVersion`, `scoringVersion` | The build that wrote the file. Each record keeps its own `scoringVersion` (and each sitting its `appVersion`) |
| `exportedAt` | date-time |
| `participantId` | The code of the one participant in the file |
| `evaluationConsent` | Consent (b), `consent.programmeEvaluation`, as it stands when the file is exported (`docs/CONSENT.md`, commitment 4). A later change in Settings applies to files exported from then on. The coach view (S13) uses only files where it is true |

**Validation before download.** `exportData()` refuses to offer a file that fails any of these, and says why:

1. The JSON Schema definition `#/$defs/exportBundle` in `docs/data-schema.json`, checked with the validator in `src/core/json-schema.js` against the document `toJsonSchema()` generates (`tests/schema.test.mjs` keeps the file on disk identical to it; `tests/export.test.mjs` also validates against the file on disk). The definition refers to the four record definitions, so every record is checked field by field.
2. `validate()` on every record, which adds the [cross-field rules](#cross-field-rules).
3. File-level rules: exactly one participant; `participantId` and `evaluationConsent` match it; every sitting belongs to it; every task attempt and self-report belongs to a sitting in the file; no record appears twice.

### CSV export

Long format, two files (the coach view adds a third, [sittings.csv](#sittingscsv-s15)). All are UTF-8 with a byte order mark (so that Excel reads them as UTF-8), have a header row, end every row with CRLF, and follow RFC 4180: a field containing a comma, a double quote, a carriage return or a line feed is enclosed in double quotes, with every double quote inside it doubled. An empty cell means no value (null); it never means zero. Numbers are written in full, never rounded. Booleans are `true` or `false`.

Only **complete** task attempts and self-reports are written to the CSV files. In-progress records are in the JSON file only. The student's own files include practice sittings; the `mode` column tells them apart, and practice is never evidence. The coach view's cohort files leave practice rows out (D-49).

Both files end with an `evaluationConsent` column (`true` or `false`, the same value on every row: the file-level value above), so that a single file carries its own consent marker.

**responses.csv**: one row per recorded item response, in the order recorded. An item answered more than once (a changed answer, a draft of a timed list or a rewrite, the two phases of CT-T3) has one row per recording; the scoring rules say which one counts.

| Column | Notes |
|---|---|
| `participantId`, `sittingId` | |
| `mode`, `formId`, `seed` | From the sitting |
| `skillId`, `taskId` | `taskId` is `self-report` for self-report items |
| `itemId` | |
| `itemStatus` | `draft` or `reviewed`, from the item bank in this build (`content/<skill>/`); `unknown` if the item is not in this build's content |
| `response` | The raw response as JSON text (for example `{"choice":2,"position":0,"order":[3,0,2,1]}`, or `4` for a self-report item). Text the student typed, such as a rewrite, keeps its commas, quotes and line breaks inside the JSON; parse the cell as JSON to read it |
| `correct` | `true` or `false` where the item has a key, by the rule in `docs/SCORING.md`, Item-level correctness; empty where it has none (self-reports, idea and question lists, CU-T1, CO-T1 while its keys are placeholders, CO-T2, CM-T3) |
| `rtMs`, `shownAt` | As stored |
| `scoringVersion` | Of the task attempt or self-report |
| `appVersion` | Of the sitting |
| `evaluationConsent` | See above |
| `responseScale` | Self-report rows only (S18, D-72): the scale the statement was shown on, `agreement` or `frequency` (the participant's arm and the item's `scale`); empty for tasks |

**scores.csv**: one row per stored score value.

| Column | Notes |
|---|---|
| `participantId`, `sittingId`, `mode`, `formId`, `skillId` | |
| `measure` | `<step>.<field>`. For a task: `<taskId>.rawScore`, `<taskId>.<score field>` for every field of its `score` (for example `ct-t3.brier`, `co-t1.agreement`), `<taskId>.coachScorable` and `<taskId>.unchangedRewrites` where set (CM-T3), `<taskId>.extendedMs` for a timed task (time added by the student's extensions, D-21), and `<taskId>.activeMs` where recorded (S14). For a multi-stimulus task (S20), also one row per stimulus and score field, `<taskId>.stimulus.<itemId>.<field>` (for example `cr-t1.stimulus.CR-T1-A02.fluency`), and `<taskId>.stimulus.<itemId>.position` (1 for the stimulus shown first); the task's own rows hold the means. For a self-report: `self-report.<facet code>` and `self-report.skill`, `self-report.retrospective.<facet code>` (end of programme only), `self-report.quality.<indicator>` (coach view only; see [SelfReport](#selfreport)) and `self-report.activeMs` where recorded |
| `facet` | The facet code when the field is a facet score, or the facet the task's results definition (`src/skills/<skill>/report.js`) gives the field; otherwise empty |
| `value` | The stored value; empty when null (not computed, not enough answers, or scoring disabled) |
| `scale` | `raw` (rawScore; defined per task in `docs/SCORING.md`); the indicator kind from the task's results definition: `proportion` (0 to 1), `count`, `ratio of <field>`, `mean <min>-<max>`, `signed` (difference of proportions), `binary`; `mean 1-5` for self-report means; `indicator` for response-quality indicators; `flag` for `coachScorable`; `indicator` also for `unchangedRewrites`; `ms` for `activeMs` and `extendedMs` (milliseconds, not a score); `stimulus` for the per-stimulus rows of a multi-stimulus task (not a measure of its own: for the person-by-stimulus analysis, `analysis/lib/gstudy.js`); empty where the results definition does not describe the field |
| `scoringVersion` | Of the record |
| `evaluationConsent` | See above |
| `scaleArm` | Self-report rows only (S18, D-72): the participant's response-scale arm, `agreement` or `frequency`; empty for tasks. Self-report scores from the two arms are not pooled in reliability analyses |

### sittings.csv (S15)

Written by the coach view only (`cohort.html`, Export the cohort; D-64), for the pilot analysis (`analysis/`), because the two files above carry neither the programme window nor the language background. One row per sitting of each consenting student, complete or not, in the order started (`sittingRows`, `src/report/export.js`). Join to the other two files by `sittingId`. Same encoding rules as above.

| Column | Notes |
|---|---|
| `participantId`, `sittingId`, `skillId`, `mode` | |
| `windowId` | `self`, `programme:<code>`, or empty for practice |
| `programmeCode`, `window` | From `programme`; empty outside a programme sitting |
| `formId`, `seed` | |
| `startedAt`, `completedAt` | `completedAt` empty while the sitting is not complete |
| `appVersion`, `scoringVersion` | Of the sitting |
| `englishFirstLanguage` | `yes`, `no` or `prefer-not-to-say`, only when the participant agreed to the language question (`consent.languageBackground`); otherwise empty. The same value on every row of a participant |
| `evaluationConsent` | As in the other files |
| `practiceRecorded` | `true` on a programme sitting with `practiceExposure`, `false` on one without (migrated from schema 6); empty outside a programme sitting. Added in S16 |
| `practiceAttempts`, `practiceCompleted` | Totals over the skill's practice tasks before the sitting; empty unless `practiceRecorded` is `true` |
| `practiceActiveMs` | Total active time of those attempts in milliseconds; empty when any task's is unknown |
| `practiceByTask` | Every practice task of the skill as `taskId:attempts:completed:activeMs`, separated by `;`, with `activeMs` empty when unknown, for example `ct-t1:2:2:310000;ct-t2:0:0:0`. Parsed by `parsePracticeByTask` (`src/report/export.js`) |

## Import

Session 12. Code: `src/report/merge.js` (`readExportFile`, `mergeImport`, `describeImport`), Settings, "Import a file". Only the JSON export can be imported.

**Refused as a whole**, with a plain message and nothing written, when the file:

- is not JSON, or not `format: "skills5c-export"`;
- has a `schemaVersion` this build does not know: not an integer from 1 to the current version ("This file uses data format version N, which this tool does not recognise. Nothing was imported."), or newer than this build ("... which is newer than this version of the tool (6). Use the latest version of the tool to import it."). There has never been a schema version 0; the legacy prototype's text export (audit L-1) is refused as not JSON;
- has a record list that is not a list of objects, or a record type this build does not know;
- holds no participant, or more than one code;
- belongs to another code than the one set up in this browser. A browser holds one participant; files of many participants are read by the coach view (S13).

**Then**, in this order:

1. **Migrate** the file to the current schema version (see [Migrations](#migrations)). Each step applied is reported.
2. **Validate** every record. An invalid record is left out and reported; the rest is imported.
3. **Rescore** every complete record whose `scoringVersion` is not the current one, from its raw responses (`src/report/rescore.js`; `docs/SCORING.md`, Rescoring). A record that cannot be rescored (its skill or step is not in this build) is kept as it is and reported.
4. **Merge by sitting ID, without duplicates:**
   - The participant: if this browser has none, the file's is added. If it has one (same code), its own record is kept: consent and settings stay as set in this browser.
   - A sitting not stored here is added with its records, unless this browser already has a different assessment sitting of the same skill in the same window (at most one per skill per window, see [Windows](#windows-and-programme-sittings)); then the file's sitting and its records are skipped and reported.
   - A sitting stored here: each of the file's records with an ID already stored is kept as stored, except that a stored in-progress copy is replaced by the file's complete copy. A record with a new ID is added, unless the sitting is an assessment sitting that already has a record of the same step (then it is skipped and reported). Practice sittings may hold several attempts at a task.
   - A stored sitting that the merge completes (every step now has a complete record) gets `completedAt`, the latest completion time of its records.
5. **Write**: participant, sittings, then their records. Every write is validated again by the store.

**Report.** `mergeImport()` returns `{ participantId, added, updated, unchanged, skipped, rejected, migrations, rescored, rescoreFailed }`, where `added` and `updated` count records by type. Settings shows it in plain words (`describeImport()`), for example "Imported: 5 sittings, 5 questionnaires, 11 tasks." or "Nothing new was imported: everything in this file is already in this browser."

**Round trip.** Exporting, then importing the file into a browser with no records, gives exactly the same records, and exporting again gives the same file apart from `exportedAt`. Importing a file twice adds nothing (`tests/export.test.mjs`).

## Cohort files (S13)

The coach and programme view (`cohort.html`) reads many students' JSON export files at once, with the checks, migration and rescoring of [Import](#import), and keeps them in memory only. It writes three cohort files, `skills5c-cohort-<YYYY-MM-DD>-responses.csv`, `-scores.csv` and (since S15) `-sittings.csv`: the assessment rows of each consenting student's responses.csv, scores.csv and sittings.csv concatenated, with exactly the columns above. Practice rows are left out, as the consent wording promises (D-49). Only students whose latest file has `evaluationConsent: true` are included. Rules for deduplication, consent and every analysis: `docs/COHORT.md`.
