# Accessibility: WCAG 2.2 AA checklist (S14)

**Status.** Checked on 1 December 2026 against the build at appVersion 0.13.0 (schemaVersion 5, scoringVersion 1.6.0-draft), by Claude in session S14, using automated tests, scripted checks in Chromium and inspection of the code. **No person has tested the tool with assistive technology yet.** A "pass" below means that the evidence listed found no failure; it is not a certificate of conformance. The work that only a person can do is listed under [Not yet checked](#not-yet-checked) and in `docs/OPEN-DECISIONS.md` (R-23).

**Scope.** The student tool (`index.html`, every view and every task in Practice and Assessment) and the coach and programme view (`cohort.html`). The style guide (`styleguide.html`) is a developer specimen page: axe-core runs on it, but it is not held to this checklist. The archived legacy prototype (`legacy/`) is out of scope: it is not linked from the tool and fails several criteria (audit section I; `legacy/README.md`).

## How it was checked

| Method | What it covers | Where |
|---|---|---|
| **axe-core 4.14.1** (devDependency, injected by the tests, never shipped) with the rule tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22a`, `wcag22aa` and `best-practice` | Every new screen of a keyboard-only run of all five skills in Practice and Assessment (228 screens at 1100px), every screen of a touch run at 390px (226 screens), the first-run screens, Settings, the hub, every skill page, every results page, profile, progress, the printed report (print media), the coach view empty and with twelve export files, and the style guide. Since 2026-12-17 the tests fail on a violation of any impact (D-61); until then only serious and critical violations failed. When the gate was tightened it found violations in two places outside the step runs, which the S14 record had missed: the printed report (no main landmark, content outside landmarks, and the side-by-side panel repeated as landmarks with the same name, all moderate) and the coach view with files (empty row headers in the start-and-end table, minor, and the Completion section and its table with the same name, moderate). All are fixed: the report is a `main` landmark, the panel is not a landmark in print, every row header has text, and the table has its own name | `tests/e2e/quality.e2e.mjs`, `tests/e2e/support.mjs` (`axeScan`) |
| **Keyboard-only runs** | Every step of every skill in both modes driven with Tab, Shift+Tab, arrow keys, Space and Enter only; every control is reached by Tab, and on reaching it the test asserts a visible focus indicator (outline of at least 2px) | `tests/e2e/student.mjs` (`KEYBOARD`, `tabToEl`) |
| **Scripted WCAG checks** that axe-core does not make | Text spacing (1.4.12), label in name (2.5.3) and a page title naming the view (2.4.2) on every screen of the keyboard runs; no sideways scroll and touch targets of at least 44 by 44px at 390px and 320px (1.4.10, 2.5.8, and the 44px rule in `CLAUDE.md`); the reduced-motion settings (2.3.3 is AAA, but `CLAUDE.md` requires it); extended time (2.2.1) with a fake clock | `tests/e2e/student.mjs` (`manualChecks`, `narrowChecks`), `tests/e2e/quality.e2e.mjs` |
| **Colour tokens** | Every text, large-text and UI colour pair in `CONTRAST_PAIRS` against its AA level | `tests/lint.mjs` (S4) |
| **Earlier e2e tests** | Keyboard flows of the shell and the results views, focus after errors, resume after reloads | `tests/e2e/hub.e2e.mjs`, `tests/e2e/results.e2e.mjs`, `tests/e2e/cohort.e2e.mjs` |
| **Code inspection** | Criteria with no automated check (for example 1.3.3, 2.1.4, 3.2.6, 3.3.4, 3.3.8), recorded in the evidence column | `src/` |

All of this ran in Chromium (Playwright) only.

### Fixed in S14

The checks above found these problems, now fixed:

- **Team decision log (CO-T2): list semantics broken.** The discussion was an `<ol>` given `role="log"`, so its `<li>` lines were no longer list items (axe `listitem`, serious). The log is now a `div role="log"` containing the list (`src/skills/collaboration/team.js`, `styles/components.css`).
- **Hub at narrow widths: contrast.** The large decorative square behind the hub heading lay under the "Last activity" label at 390px, lowering muted text to 4.39:1 (axe `color-contrast`). On narrow screens the square is now smaller and sits in the corner, clear of the text.
- **Breadcrumb links at narrow widths: target size.** They were 17px tall; on narrow screens they are now at least 44px tall.
- **Printed report: contrast.** The eyebrow above each skill's banner was 9pt bold white on the skill's fill; on burnt orange (Communication) that is 4.49:1, below 4.5:1 for small text. It is now 14pt bold, which is large text (3:1), as `CLAUDE.md` requires for burnt orange fills (`styles/print.css`).
- **Reduced motion: hover lift.** With the system setting (`prefers-reduced-motion: reduce`), buttons and cards still moved up 2px on hover; only the Settings switch removed it. Both now set `--lift: none` (`styles/base.css`).
- **Style guide: disabled specimen.** The disabled card specimen was not marked as disabled, so its intentionally faded text was reported as low contrast; it now carries `aria-disabled="true"` (inactive components are exempt from 1.4.3).

## Checklist

Level A and AA success criteria of WCAG 2.2 (W3C Recommendation, 5 October 2023). 4.1.1 Parsing is obsolete and removed in WCAG 2.2, so it is not listed.

### 1. Perceivable

| Criterion | Level | Result | Evidence |
|---|---|---|---|
| 1.1.1 Non-text Content | A | Pass | Results bars and cohort histograms are SVG with `role="img"` and a `<title>` that states the values (`src/report/charts.js`, `src/cohort/histogram.js`); the logo has alt text; decorative shapes and pips carry `aria-hidden="true"`. axe `image-alt`, `svg-img-alt`, `role-img-alt`: no violations on any screen |
| 1.2.1 Audio-only and Video-only (Prerecorded) | A | n/a | No audio or video |
| 1.2.2 Captions (Prerecorded) | A | n/a | No audio or video |
| 1.2.3 Audio Description or Media Alternative (Prerecorded) | A | n/a | No video |
| 1.2.4 Captions (Live) | AA | n/a | No live media |
| 1.2.5 Audio Description (Prerecorded) | AA | n/a | No video |
| 1.3.1 Info and Relationships | A | Pass | Rating scales are `fieldset`s with a `legend` and labelled radio buttons; choice cards are buttons with `aria-pressed`; headings follow the view structure; data tables have header cells; the team log is a labelled `role="log"` region holding a list (fixed in S14). axe structure rules (`list`, `listitem`, `label`, `heading-order`, `th-has-data-cells` and others): no violations |
| 1.3.2 Meaningful Sequence | A | Pass | The DOM order is the reading order: no CSS `order` or reversed flex direction is used (`styles/`); the keyboard runs move through every screen in reading order |
| 1.3.3 Sensory Characteristics | A | Pass | Instructions refer to labelled controls and numbered sentences, not to shape, colour, size or position. CT-T1 card faces are words ("Red", "Circle"), not colours or shapes alone (`content/critical/ct-t1.js`) |
| 1.3.4 Orientation | AA | Pass | No orientation lock in CSS or script; the 390px and 320px runs work in portrait |
| 1.3.5 Identify Input Purpose | AA | n/a | No field collects information about the student of a kind listed in WCAG's input purposes (no name, email, address or similar); the participant code is a pseudonymous code (`docs/DATA-SCHEMA.md`) |
| 1.4.1 Use of Color | A | Pass | Selected cards show a "Selected" flag and `aria-pressed`; practice feedback says "Correct" or "Not quite" and marks cards with text flags ("Turn", "Leave"); status tags are words; each skill's colour is always paired with its name |
| 1.4.2 Audio Control | A | n/a | No audio |
| 1.4.3 Contrast (Minimum) | AA | Pass | axe `color-contrast` on every screen listed above, including 390px and print: no violations after the S14 fixes. `tests/lint.mjs` checks every token pair. axe could not determine the background of 10 elements on the hub and results views (nav links, tile list items and tags that overlap a decorative shape); worked out by hand from the tokens, `--text` on a tile tint under a 12% shape is at least 10.99:1 |
| 1.4.4 Resize Text | AA | Pass | Text resizes with browser zoom: the root size is 16px and other sizes are in `rem` (`styles/base.css`), and every view reflows at 320px (see 1.4.10), which is 400% zoom of a 1280px window. No text is in images. Browser zoom itself was not exercised (see Not yet checked) |
| 1.4.5 Images of Text | AA | Pass | The only image of text is the Hult logo (a logotype, exempt) |
| 1.4.10 Reflow | AA | Pass | Assessment of all five skills by touch at 320px (135 screens) and both modes at 390px (226 screens): no sideways page scroll. The coach view's wide data tables scroll inside their own focusable region, which the criterion allows for data tables; the S13 test checks the coach view at 390px |
| 1.4.11 Non-text Contrast | AA | Pass | The UI pairs (control boundaries, focus indicator, state marks) in `CONTRAST_PAIRS` meet 3:1 (`tests/lint.mjs`). Control boundaries on cards and inputs are 2px or thicker (`CLAUDE.md`, Geometry) |
| 1.4.12 Text Spacing | AA | Pass | On every screen of the keyboard runs, with line height 1.5, paragraph spacing 2em, letter spacing 0.12em and word spacing 0.16em applied, no container clips text and the page does not scroll sideways (`manualChecks`) |
| 1.4.13 Content on Hover or Focus | AA | Pass | The tool shows no content of its own on hover or focus. The "Provisional" tag has a `title`, which the browser shows (exempt: presentation controlled by the user agent); the same explanation is on the page in the "Provisional results" notice |

### 2. Operable

| Criterion | Level | Result | Evidence |
|---|---|---|---|
| 2.1.1 Keyboard | A | Pass | Every step of every skill, in Practice and Assessment, is completed with the keyboard alone in the keyboard-only runs, including the timed lists, the team decision's drop-down lists and the information-seeking tokens; the first run, Settings, results, printing and the coach view's file chooser are covered by the S5, S11 and S13 tests |
| 2.1.2 No Keyboard Trap | A | Pass | The keyboard runs Tab through every screen and out again; dialogs are native `<dialog>` elements that close with Escape (`confirmDialog`, `src/app/dom.js`); the team log and data tables are focusable scrolling regions that Tab leaves normally |
| 2.1.4 Character Key Shortcuts | A | Pass | No keyboard shortcuts: there is no `keydown`, `keyup` or `keypress` handler in `src/` (the legacy Ctrl+Enter shortcut, audit H-4, is not carried over) |
| 2.2.1 Timing Adjustable | A | Pass | The three timed tasks (CR-T1, CR-T2, CU-T2) can be given one and a half or twice the time in Settings; "Add 1 minute" is offered whenever 30 seconds or less are left, as often as needed, with a spoken warning at 60 and 30 seconds; the timer can be paused. The extended-time test checks that "twice as long" gives 6 minutes for each timed task and records the multiplier. No other step has a time limit; there is no session time-out |
| 2.2.2 Pause, Stop, Hide | A | Pass | The only moving or updating content is the countdown, which has Pause. Reveal animations last 0.3 seconds. Nothing auto-scrolls or blinks |
| 2.3.1 Three Flashes or Below Threshold | A | Pass | Nothing flashes |
| 2.4.1 Bypass Blocks | A | Pass | "Skip to content" link first in `index.html` and `cohort.html`; landmarks (`header`, `nav`, `main`, `footer`) |
| 2.4.2 Page Titled | A | Pass | Each view sets `document.title` to "<view> \| 5C Skills Assessment" (`src/app/main.js`); asserted on every screen of the keyboard runs |
| 2.4.3 Focus Order | A | Pass | On each route change focus moves to the main content (`src/app/main.js`); a new screen within a step focuses its first control or heading; an error moves focus to the field (S5 test); dialogs focus Cancel. The keyboard runs follow this order through every step |
| 2.4.4 Link Purpose (In Context) | A | Pass | Links name their destination ("See your results", "Back to Critical thinking"); step links whose visible text is "Start" or "Continue" have an accessible name with the step ("Start: How sure are you?") |
| 2.4.5 Multiple Ways | AA | Pass | Views are reached from the header navigation, from the hub's skill tiles, from breadcrumbs and from links in the profile; steps within a sitting are a process (exempt) |
| 2.4.6 Headings and Labels | AA | Pass | Each view has one `h1`; sections have headings; every input has a visible label (axe `label`, `empty-heading`, `page-has-heading-one`: no violations) |
| 2.4.7 Focus Visible | AA | Pass | Every control reached in the keyboard runs shows an outline of at least 2px (`tabToEl` asserts it); focus colours are in `CONTRAST_PAIRS` |
| 2.4.11 Focus Not Obscured (Minimum) | AA | Pass | No sticky or fixed headers, footers or banners (`styles/` has no `position: sticky` or `position: fixed`); dialogs are modal, so focus stays inside them |
| 2.5.1 Pointer Gestures | A | Pass | No multipoint or path-based gestures; everything is a single tap or click |
| 2.5.2 Pointer Cancellation | A | Pass | Actions use native `click` events, which fire on release; nothing acts on pointer down |
| 2.5.3 Label in Name | A | Pass | On every screen of the keyboard runs, each `aria-label` contains the control's visible text (`manualChecks`) |
| 2.5.4 Motion Actuation | A | n/a | Nothing responds to device motion |
| 2.5.7 Dragging Movements | AA | n/a | No dragging. The coach view's drop zone also has a "Choose files" button (S13) |
| 2.5.8 Target Size (Minimum) | AA | Pass | axe `target-size` (24px) on every screen; at 390px and 320px every control is at least 44 by 44px, links within sentences excepted (`narrowChecks`) |

### 3. Understandable

| Criterion | Level | Result | Evidence |
|---|---|---|---|
| 3.1.1 Language of Page | A | Pass | `<html lang="en-GB">` in `index.html`, `cohort.html` and `styleguide.html` (axe `html-has-lang`, `html-lang-valid`) |
| 3.1.2 Language of Parts | AA | Pass | All text is English. Proper names and terms from other languages in the content (for example "Rapa Nui") are names, which the criterion exempts |
| 3.2.1 On Focus | A | Pass | Focus never changes the view or submits anything |
| 3.2.2 On Input | A | Pass | Choosing an answer saves it but never moves on; moving on always needs a separate button (Next, Check, Finish). Settings save on change without changing the view, and say so in a status message |
| 3.2.3 Consistent Navigation | AA | Pass | The same header navigation in the same order on every view of `index.html` |
| 3.2.4 Consistent Identification | AA | Pass | The same functions have the same names throughout: "Save and exit", "Next", "Check", "Finish", "Start the timer", "Add 1 minute" |
| 3.2.6 Consistent Help | A | n/a | The tool offers no help mechanism (no contact details, help page or chat). If one is added, it must appear in the same place on every view |
| 3.3.1 Error Identification | A | Pass | Missing answers, missing consent and an invalid code are described in text next to the field (for example "Please choose an answer for the statement that is not answered yet." and "That code is not valid ..."); every task's error message and the code error use `role="alert"`; on the consent screen focus moves to the box to tick (S5 test) |
| 3.3.2 Labels or Instructions | A | Pass | Every scale point is labelled in words; every task screen starts with its instruction; the code field shows the expected format |
| 3.3.3 Error Suggestion | AA | Pass | Error messages say how to fix the problem, for example "Check each character and try again. Codes look like P-7K3M-Q9TX4." and "Please choose an answer and how sure you are." |
| 3.3.4 Error Prevention (Legal, Financial, Data) | AA | Pass (interpretation, D-60) | Test responses: every answer is chosen first and submitted with a separate button, so it can be checked and changed before it is final; self-reports have Back; finishing a timed list early, finishing the team task without a decision and leaving a step all ask for confirmation. Deleting all data needs the typed word DELETE. Import checks the file first, refuses one that is not valid, adds records without replacing any finished record (an in-progress record may be completed by the imported one), and reports what it merged and what it skipped (S12). There is no end-of-task review screen; whether per-item confirmation is enough for "submit user test responses" is recorded as D-60 |
| 3.3.7 Redundant Entry | A | Pass | Nothing already entered is asked for again in the same process; a returning student enters their code once |
| 3.3.8 Accessible Authentication (Minimum) | AA | Pass | There is no password. A returning student types or pastes their code: the field does not block paste or autofill (`src/app/views/start.js`), and the code is shown with a reminder to keep it |

### 4. Robust

| Criterion | Level | Result | Evidence |
|---|---|---|---|
| 4.1.2 Name, Role, Value | A | Pass | Native controls throughout; choice cards are `button`s with `aria-pressed`; disabled cards in practice feedback carry `aria-disabled`; the timer has `role="timer"`; the team log has `role="log"`. axe ARIA rules (`aria-allowed-attr`, `aria-required-children`, `button-name`, `nested-interactive` and others): no violations |
| 4.1.3 Status Messages | AA | Pass | Saves, settings changes, timer warnings, tokens left and import results are announced through `role="status"` regions or the polite live region `#announcer` (`announce()`, `src/app/dom.js`), without moving focus |

**Summary.** 55 criteria: 45 pass (one on an interpretation, D-60), 10 not applicable, none failing on the evidence above.

## Not yet checked

These need a person, other software or other devices, and are listed in `docs/OPEN-DECISIONS.md` (R-23):

- **Screen readers.** No test with NVDA or JAWS (Windows), VoiceOver (macOS and iOS) or TalkBack (Android). In particular: how the timed list's live count and spoken warnings sound, how the team log announces new lines, how the CU-T1 rating screens (two scales per question) read, and whether the results bars' text alternatives are understandable.
- **Other browsers.** Every check ran in Chromium only. Firefox and Safari (desktop and iOS) are not tested.
- **Real devices and zoom.** The narrow-screen runs emulate a phone in Chromium; no real phone or tablet was used, and browser zoom was not exercised directly (reflow at 320px stands in for 400% zoom).
- **Voice control and switch access**, and **forced colours** (Windows high-contrast mode), which is not a WCAG 2.2 AA criterion but affects the custom radio buttons and choice cards.
- **Cognitive accessibility and reading level** of the interface text in `src/` (the content was screened in `docs/FAIRNESS-REVIEW.md`; the interface text was not, R-22).
- **Users.** The pilot's cognitive interviews (`docs/VALIDATION-PLAN.md`) should include disabled students and students who use assistive technology.
