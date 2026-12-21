# Item bank

**Purpose.** Records every item used by the tool: what it measures, which pool and form it belongs to, where it came from, and whether it has been reviewed. It is the provenance record required by audit finding M-1 and the global rule that item content is draft until reviewed by Hult staff.

Session 6 added the self-report items for all five skills (all draft). Session 7 added the items of the four critical thinking tasks (all draft). Session 8 added the creativity task items, their category lists and their provisional frequency tables (all draft). Session 9 added the communication task items, the rewrite checklist and its example rewrites (all draft). Session 10a added the curiosity task items: information-seeking questions with sourced answers, and question-generation situations (all draft). The legacy prototype's items are not part of this bank and must not be ported without review (see `audit/AUDIT-REPORT.md` sections A and B).

## Conventions

Set in Session 3; applied from Session 6. The full contract is in `docs/ARCHITECTURE.md` (Content convention).

- **Location.** `content/<skill>/<task>.js`, one ES module per task, exporting three arrays: `formA`, `formB` and `practice`.
- **Item fields.** Every item has `id` (unique across the repository; letters, digits, `.`, `_`, `-`) and `status` (`"draft"` or `"reviewed"`). Other fields are defined by the task and documented in the table below when items are added. Text is plain text, rendered with `textContent`, never as HTML.
- **ID pattern.** `<SKILL>-<TASK>-<POOL><NN>`, for example `CT-T1-A01`, `CT-T1-B01`, `CT-T1-P01`, where the pool letter is `A`, `B` or `P` (practice). The stub skill uses `EX-PICK-A01` and so on. Self-reports use the task code `SR` and the pool letter `R` for retrospective items (S6), for example `CO-SR-A01` and `CO-SR-R01`. Skill codes: `CO` Collaboration, `CU` Curiosity, `CT` Critical thinking, `CR` Creativity, `CM` Communication.
- **Separation.** No item ID appears in more than one pool. `validateContent()` in `src/skills/registry.js` enforces this, and the runner refuses to run a task whose content fails it.
- **Stability.** An item's ID never changes and is never reused, because stored responses refer to it. A materially changed item gets a new ID.
- **Example content.** `content/_example/pick.js` belongs to the developer stub skill. It is not part of this bank and is never shown to students.

## Pools and forms

Practice items and assessment items are separate pools and never mix.

- **Form A and form B** are parallel: the same facets, with the same number of items per facet, and no shared item. A participant takes one form at the start of the programme and the other at the end, counterbalanced (`docs/DATA-SCHEMA.md`, form assignment).
- **Self-reports are the exception (D-1, 2026-12-17).** Their items were written as two parallel sets, exported as `setA` and `setB`. Both forms show every item of both sets, set A then set B (`sameForms: true`; `formA` and `formB` are the same list), so a self-report's change between the start and the end is not mixed with a difference between forms. The pool letter in a self-report ID names the set.
- **Two stimuli per form (S20, P-3).** CR-T1, CR-T2, CU-T2 and CO-T2 each have two items (stimuli) per form, numbered 01 and 02 and paired across forms (A01 with B01, A02 with B02). They are shown one after the other in an order drawn from the sitting's seed (`docs/SCORING.md`, Multi-stimulus tasks). Practice still shows one.
- **Practice** pools are written with each task (S7 to S10). A self-report has no practice pool.
- **Retrospective** (self-reports only, S6): one item per facet, asked only in an end-of-programme sitting (a code ending in E), after the form's items. Reworded on 2026-12-17 under new IDs (D-57); the S6 items R01 to R03 or R04 are retired and kept in the table below. The same retrospective items are used whichever form the participant takes at the end.

## Self-report item fields

Defined in S6 (`content/<skill>/self-report.js`):

| Field | Meaning |
|---|---|
| `facet` | Facet code from `docs/CONSTRUCTS.md` |
| `keying` | `+`: agreeing means more of the facet. `-`: agreeing means less; reversed in scoring (`docs/SCORING.md`, Self-report) |
| `scale` | S18 (D-72): `frequency` for a behaviour statement that reads correctly with Never to Always, `agreement` otherwise (see Response scale below) |
| `text` | The statement, plain text, rated on a five-point scale with every point labelled |
| `source` | `{ type: "new" }`, or `{ type: "ipip", code, scale, key, original }` for an IPIP item |
| `retrospective` | `true` on retrospective items only |
| `retired`, `replacedBy` | S18: on an item in the `retired` pool only. `retired: true` and the ID of the form item that replaced it. Never shown; kept so that records answered on it are rescored on it (`docs/SCORING.md`, Self-report revision). A retired ID is never reused |

Writing rules applied (and checked where possible in `tests/self-report.test.mjs`): plain UK English for readers of English as a second language; one idea per statement; one sentence; no idioms; no double negatives (at most one negation per statement); about half the items on each form negatively keyed, with both keyings in every facet; no forced-choice items and no faking ("I have never...") items (audit A-8, A-9).

### Response scale (S18, D-72)

The owner chose to pilot both scales (D-72, option c). Each participant is on one arm, drawn from their code (`docs/SCORING.md`, Self-report revision). On the agreement arm every item uses the agreement scale (Strongly disagree to Strongly agree). On the frequency arm an item with `scale: "frequency"` uses the frequency scale (Never, Rarely, Sometimes, Often, Always) and the others keep the agreement scale.

An item is marked `frequency` when it describes something the student does and reads correctly after each of the five frequency labels. It is marked `agreement` when it is a characteristic or a preference ("I am an original thinker", "I prefer to stick with things that I know"), a comparison ("I ask for facts more than for causes"), or when it carries a frequency word of its own that would clash with the labels ("rarely", "usually", "only when"). Ten behaviour items are on the agreement scale for that reason (D-84): CO-SR-B03, CU-SR-A03, CU-SR-A08, CU-SR-A10, CU-SR-B06, CU-SR-B07, CR-SR-A04, CR-SR-A05, CM-SR-A05, CM-SR-B03. Every retrospective item and every retired item is `agreement`. `tests/self-report.test.mjs` checks that no frequency item contains a frequency or preference word. The marks are the author's and are part of the review (R-29, R-28).

### S18 revision (R-24)

`audit/PSYCHOMETRIC-REVIEW.md` section 2 flagged 27 self-report items (R-24). Each was revised under a new ID or kept. Rules for the revisions: one behaviour per item; no conditional premise that some students cannot answer; no item asking the student to report a bias they cannot observe in themselves (an observable behaviour instead); low-pole items without "not", "rarely" or "without"; at most 20 words; plain English. A revision takes the place of the item it replaces in its set, with the same facet and keying; the replaced item moves to the `retired` pool. All revisions are `status: "draft"`. The owner approved the 24 revisions as drafts on 2026-12-18 (R-24, Resolved); Hult review of the revisions and of the three KEEP items is R-29.

| Flagged | Review's issue | Outcome | New item |
|---|---|---|---|
| CO-SR-A07 | Double-barrelled (says so and gives a reason) | Revised: raising the disagreement only | CO-SR-A10 |
| CO-SR-A08 | CO3 combines voice and accepting decisions | **KEEP**: one behaviour (voice), low pole without a negation word; the concern is the facet, which `docs/CONSTRUCTS.md` defines to include both; whether CO3 splits is for the pilot | |
| CO-SR-B02 | Reads as decision process more than information sharing | **KEEP**: `docs/CONSTRUCTS.md` CO1 lists "accepts the first proposal before everyone has contributed" as developing behaviour (being heard is part of CO1); moving it would change the construct | |
| CO-SR-B05 | Conditional premise | Revised: keeping the group up to date on one's part | CO-SR-B10 |
| CO-SR-B06 | Valence differs between cultures; facet arguable; two behaviours, "without" | Revised: missing group meetings (following through, CO2). The redoing behaviour is no longer sampled (D-83) | CO-SR-B11 |
| CO-SR-B07 | CO3 combines voice and accepting decisions | **KEEP**: CO3 is defined to include supporting a decision once made; the split is an empirical question for the pilot, and removing the item would narrow CO3 without sign-off | |
| CU-SR-A05 | Long, embedded contrast, reversed | Revised: shorter comparison of facts and causes (agreement scale) | CU-SR-A10 |
| CU-SR-A09 | Overlaps CT2 and actively open-minded thinking | Revised: seeking out differing opinions (willingness, CU3), not understanding or judging them (CT2) | CU-SR-A11 |
| CU-SR-B03 | Valence ambiguous (also describes efficient work) | Revised: letting a question that occurs while studying go | CU-SR-B10 |
| CU-SR-B08 | Ceiling in an international cohort; depends on the student's own moves | Revised: trying ways of working that are new (unfamiliar methods, CU3). No longer an IPIP item | CU-SR-B11 |
| CU-SR-B09 | Overlaps CT2 (dismissing is a judgement) | Revised: avoiding discussions of views one disagrees with (willingness) | CU-SR-B12 |
| CT-SR-A02 | Needs the distinction CT1 measures | Revised: accepting a conclusion because it seems likely | CT-SR-A09 |
| CT-SR-A04 | Self-report of myside bias (bias blind spot) | Revised: accepting a claim because an important person made it | CT-SR-A10 |
| CT-SR-A06 | Overconfidence cannot be self-observed | Revised: presenting guesses as facts | CT-SR-A11 |
| CT-SR-B03 | Demanding ideal, likely over-endorsed | Revised: summarising an argument's main points before criticising it | CT-SR-B09 |
| CT-SR-B04 | Self-report of myside bias | Revised: deciding on an argument before reading its reasons | CT-SR-B10 |
| CR-SR-A02 | Fluency self-estimate needs a comparison | Revised: stopping after the first two or three ideas | CR-SR-A09 |
| CR-SR-A06 | Needs knowledge of other people's ideas | Revised: reusing a solution seen before | CR-SR-A10 |
| CR-SR-A08 | Context-dependent (working on given problems is expected) | Revised: starting on a solution as soon as given a task | CR-SR-A11 |
| CR-SR-B01 | Fluency self-estimate needs a comparison | Revised: writing down every idea before judging any | CR-SR-B09 |
| CR-SR-B02 | Fluency self-estimate needs a comparison | Revised: choosing the first workable idea | CR-SR-B10 |
| CR-SR-B06 | Needs knowledge of other people's ideas | Revised: dropping an idea that seems unusual | CR-SR-B11 |
| CR-SR-B07 | Abstract wording | Revised: writing down the exact question when a task is unclear | CR-SR-B12 |
| CM-SR-A02 | Very specific habit: floor, and the item teaches it | Revised: rereading an important message for clarity before sending it | CM-SR-A10 |
| CM-SR-A06 | Mixing registers often goes unnoticed | Revised: text-message short forms in formal emails | CM-SR-A11 |
| CM-SR-B02 | Depends on feedback received; likely language DIF | Revised: several points in one long sentence | CM-SR-B10 |
| CM-SR-B05 | Near-tautology, ceiling | Revised: finding out what the reader already knows before writing | CM-SR-B11 |

Retrospective items are unchanged (D-71, option c, keep), including the double-barrelled CO-SR-R04, R05, R06 and CT-SR-R08.

## Critical thinking task item fields

Defined in S7 (`content/critical/ct-t1.js` to `ct-t4.js`; scoring in `docs/SCORING.md`, Critical thinking tasks). Every file's header comment repeats its fields.

| Task | Field | Meaning |
|---|---|---|
| CT-T1 | `kind` | `abstract` or `deontic`; reported as separate sub-scores |
| CT-T1 | `negation` | `{ antecedent, consequent }`: which parts of the rule "if P then Q" are negated. Each form has each of the four patterns once per kind |
| CT-T1 | `setting`, `rule` | What the cards show, and the rule to test |
| CT-T1 | `cards` | Four `{ face, shows }`; `shows` is `P`, `notP`, `Q` or `notQ` (which case the visible side is) |
| CT-T1 | `key` | Indices of the cards to turn; must equal the key derived from `negation` and `cards` (checked by `tests/critical.test.mjs`) |
| CT-T1 | `explanation` | Shown in practice mode, after a card-by-card explanation generated from `shows` |
| CT-T1 | `matching` | S19 (D-74): true when the key is exactly the cards named in the rule (those showing `P` and `Q`), so that choosing the named cards (matching bias) is correct. Set by the item builder from `cards` and `key`; only the pattern "if P then not Q", one item per kind per form. Reported separately in the coach view and the pilot analysis; not used in scoring |
| CT-T2 | `type` | `flaw`, `assumption`, `evidence`, `weaken`, `fairest` or `objection` |
| CT-T2 | `facets` | `["CT2"]`, or `["CT2", "CT4"]` for the evidence items (scored as CT2 only) |
| CT-T2 | `scenario`, `question`, `options`, `key` | Scenario of at most 80 words; four options; the index of the single defensible answer |
| CT-T2 | `rationale` | Why the key is right and the other options are not; shown in practice mode |
| CT-T3 | `kind`, `difficulty` | `comparison` or `estimation`; intended difficulty `easier` or `harder` (author's judgement, to be replaced by pilot facility values) |
| CT-T3 | `prompt`, `options`, `key` | Two options; the index of the correct one |
| CT-T3 | `facts` | The figures that decide the answer, as given by the sources |
| CT-T3 | `source` | `{ urls, checked, method }`: the pages that support the answer, the date checked and how |
| CT-T3 | `revision` | `null`, or the evidence shown after the first answer (S19, D-73): `{ id, kind, favours, evidence, rationale, source }`. `id` is the item ID with `-E1`, `-E2` ...; reworded evidence takes a new ID. `kind` is `diagnostic` (relevant, points to the key through an inference, never states the answer), `nonDiagnostic` (true but irrelevant) or `misleading` (true, points to the wrong answer, while the item's facts still decide for the key). `favours` is the key, the other option or null. `rationale` says why the evidence is of its kind (shown in practice after the item, outside an evaluation cohort). `source` is `{ urls, checked, method }` for the evidence's own facts; `checked` is `PLACEHOLDER:` until a person confirms them (R-30). Each form has 3 diagnostic, 2 non-diagnostic and 2 misleading items, parallel by item kind and difficulty |
| CT-T4 | `type` | `base-rate`, `sample-size`, `proportion` or `chance` |
| CT-T4 | `scenario`, `question`, `options`, `key`, `rationale` | As CT-T2; the rationale is a worked solution |
| CT-T4 | `check` | The numbers the key follows from, recomputed by `tests/critical.test.mjs` |

Writing rules applied (checked where possible in `tests/critical.test.mjs`): plain UK English for readers of English as a second language; straight quotes; culturally neutral content (speeds in km/h, no ages, no alcohol, no country-specific law); forms A and B parallel in item types, kinds and negation patterns, in the same order; keys spread across option positions; option and card order shuffled on screen.

## Creativity task item fields

Defined in S8 (`content/creativity/cr-t1.js`, `cr-t2.js`; frequency tables in `aut-norms.js`, `problem-norms.js`; scoring in `docs/SCORING.md`, Creativity tasks). One item per form until S20, two since (P-3); the practice pools hold other objects and situations.

| Field | Meaning |
|---|---|
| `kind` | `uses` (CR-T1) or `problems` (CR-T2) |
| `object` / `situation` | The object ("a cardboard box"), or the situation completing "What problems might a student face when ...?" |
| `objectWords` | Words that only name the object or restate the situation: they count towards the two-word minimum but never make an idea on their own |
| `categories` | The taxonomy: `{ id, label, keywords, hint? }`. Written for this tool, not taken from Guilford (1967) or any scoring guide. No "Other" category. `hint` (practice items only) suggests the category in practice feedback |
| `norms` | The item's frequency table (attached from the norms file by item ID) |

Frequency-table entry fields: `id` (stable), `category`, `freq` (`common`, `occasional` or `rare`: **provisional, author-estimated, to be replaced with pilot norms**), `match` (word groups; the idea must contain one alternative of every group, as whole normalised words), `example` (an idea that matches the entry; `tests/creativity.test.mjs` checks that every example is read as valid and matched to its own entry and category).

Construction rules (checked in `tests/creativity.test.mjs`): paired items (A01 and B01, A02 and B02) have the same number of categories (12) and tables whose sizes and band counts differ by at most 3; the four stimuli of a task are all different; no alternative repeats across the groups of one entry; every category has at least 5 keywords. Paired items were chosen to be similar in familiarity: for CR-T1, two everyday household containers (A01, B01) and two thin household materials usually thrown away after one use (A02 a plastic shopping bag, B02 an old newspaper; S20); for CR-T2, two common situations of student life outside class (A01, B01) and two of study itself (A02 preparing for the first exams, B02 a term of classes online; S20). This is the author's judgement, to be checked in the pilot (R-10, R-32, R-33).

## Communication task item fields

Defined in S9 (`content/communication/cm-t1.js`, `cm-t2.js`, `cm-t3.js`; scoring in `docs/SCORING.md`, Communication tasks). Every item has `genre` (`business` or `academic`).

| Task | Field | Meaning |
|---|---|---|
| CM-T1 | `dimension` | The one clarity dimension on which the two versions differ: `ambiguity`, `buried`, `structure` (CM1), `jargon`, `register` (CM2), `reasoning` (CM3) |
| CM-T1 | `facet` | Derived from the dimension |
| CM-T1 | `context` | Who is writing to whom; the reader decides what counts as clear |
| CM-T1 | `versions`, `key` | The two versions, shown in this order as Version 1 and Version 2; `key` is the index of the clearer |
| CM-T1 | `reasons`, `reasonKey` | Four reason codes (`REASONS`), one of which is the item's dimension; `"shorter"` is a distractor only, used only where the clearer version is the longer |
| CM-T1 | `rationale` | Why the key is right and the other reasons do not apply; shown in practice |
| CM-T2 | `problem`, `facet` | The kind of problem (`ambiguity`, `buried`, `jargon`, `register`, `reasoning`) and its facet |
| CM-T2 | `context`, `sentences`, `key` | Who is writing to whom; the five sentences of the passage, in order; the index of the sentence with the problem (for a buried main point, the sentence that holds the main point) |
| CM-T2 | `rationale` | Why that sentence and that problem, and why the other sentences are fine; shown in practice |
| CM-T3 | `reader`, `goal`, `passage` | Who will read the rewrite, what it must achieve, and the text to rewrite (at most 80 words, with all five checklist problems) |
| CM-T3 | `model`, `notes` | One example rewrite (not a key) and one note per checklist point; shown in practice, available to coaches |

The checklist itself (`RUBRIC`: `mainPoint`, `words`, `reasons`, `references`, `register`) and its answers (`SELF_CHECK`: yes, partly, not yet) are exported by `cm-t3.js`.

Writing rules applied (checked where possible in `tests/communication.test.mjs`): plain UK English for readers of English as a second language; straight quotes; each CM-T1 pair differs on one dimension only, so the other three reasons are false of it; CM-T2 passages are unmarked and have exactly one problem sentence; forms A and B parallel in dimension or problem, facet and genre, in the same order; business and academic passages in equal numbers on each form of CM-T1 and CM-T2 and on each form of CM-T3, which has two passages per form since 2026-12-17 (D-27): form A academic then business, form B business then academic; keys spread across positions. Names in the passages are chosen from several languages and are fictional.

## Curiosity task item fields

Defined in S10a (`content/curiosity/cu-t1.js`, `cu-t2.js`; scoring in `docs/SCORING.md`, Curiosity tasks).

| Task | Field | Meaning |
|---|---|---|
| CU-T1 | `domain` | `business`, `psychology`, `economics`, `politics`, `science`, `history`, `language` or `health`; shown above the question (labels in `DOMAINS`) |
| CU-T1 | `question` | The question the student rates and may unlock; it must not reveal the answer |
| CU-T1 | `answer` | Plain text, at most 110 words, shown only when unlocked |
| CU-T1 | `contested` | `true` if researchers disagree. The answer then says so ("contested", "disputed", "debated" or "disagree") and cites sources on more than one side |
| CU-T1 | `sources` | `[{ ref, url }]`: the reference, and a page that gives or describes it (`url` null for a book or an article whose page was not confirmed). At least one source per item has a link |
| CU-T1 | `checked` | Date the answer was checked against the sources |
| CU-T2 | `kind` | `scenario`, or `picture` (a picture described in words; no image is shown) |
| CU-T2 | `title`, `stimulus` | A short name (eyebrow) and the situation, at most 80 words, invented for the task |

Writing rules applied (checked where possible in `tests/curiosity.test.mjs`): plain UK English for readers of English as a second language; straight quotes; forms A and B parallel in domain (3 business, 3 psychology, 3 economics, 3 politics, 1 each of science, history, language, health) and in contested questions (5 per form, in the same domains); political questions factual and non-partisan, none depending on one country's institutions; no legacy Information Gap topic (octopus arms, Cantor, the Library of Alexandria, the planning fallacy, time dilation, tree networks, the Piraha language, the winner's curse, sleep and memory, the Ship of Theseus, the Tacoma Narrows bridge, cooking, Ioannidis, anaesthesia, cave paintings) is reused. CU-T2 situations contain no claim about the world that needs a source, and invite both factual and explanatory questions without hinting at either; since S20 there are two per form, paired across forms within 10 words of each other in length (A01 with B01, A02 with B02).

## Collaboration task item fields

Defined in S10b (`content/collaboration/co-t1.js`, `co-t2.js`; scoring in `docs/SCORING.md`, Collaboration tasks).

| Task | Field | Meaning |
|---|---|---|
| CO-T1 | `facet` | `CO1`, `CO2` or `CO3` |
| CO-T1 | `setting` | `hult` (Hult-style group work: multicultural teams, online work across time zones) or `generic` |
| CO-T1 | `scenario` | The situation, at most 70 words |
| CO-T1 | `options` | Four `{ text, key }` in content order (shown shuffled). `key` is the expert panel's effectiveness rating, 1 to 4; until supplied it is `"PLACEHOLDER: expert key"` (D-4, R-16) |
| CO-T1 | `considerations` | Practice only: points to think about, shown after the ratings. Never states a rating or a best response |
| CO-T2 | `title`, `situation`, `goal` | The case, invented for the task and labelled "An invented situation" |
| CO-T2 | `options` | Three `{ id, label }` |
| CO-T2 | `teammates` | `{ id, name, role, opening }`: `role` says what the teammate looked into (a hint for whom to ask); `opening` is their first line, about common facts only |
| CO-T2 | `facts` | `{ id, option, valence, heldBy, text }`: `valence` +1 or -1 (never shown); `heldBy` is `all` (common) or one member, `you` or a teammate ID |

Writing rules applied (checked where possible in `tests/collaboration.test.mjs`): plain UK English for readers of English as a second language; straight quotes; CO-T1 people described by role, never by name, so that no name signals a culture; forms A and B parallel item by item in facet and setting, with situations of the same kind; responses range from constructive to unhelpful without one being obviously silly. CO-T2 cases are hidden profiles (`validateCase`), every assessment case has the same structure (9 common facts, 3 unshared per member, the same totals; two cases per form since S20), the best option sits in a different position in each pair of parallel cases and in the two cases of one form, and every position is used, teammates' opening lines repeat no unshared fact, and facts are written to be of similar importance, because they are counted with equal weights (D-39, R-17). Teammate names are fictional and drawn from several languages; the task says they are scripted.

## Results content (S11)

Not test items, but draft content shown with results, reviewed the same way (R-18). `content/<skill>/results.js` exports `measures` (for the self-report and each task: `captures`, `misses`, `status`) and `suggestions` (`id`, `facet`, `text`, `practice`: a task ID or null, `status`). `content/common/results.js` holds the shared self-report note, the reflection prompts and the limitations. `validateResultsContent` (`src/skills/registry.js`) checks that every step has a measure note and every facet two or three suggestions. All entries are `status: "draft"`.

| Skill | Suggestions | Facets without a practice link |
|---|---|---|
| Collaboration | `CO-DEV-01` to `-07` | none |
| Curiosity | `CU-DEV-01` to `-08` | CU3 (no task) |
| Critical thinking | `CT-DEV-01` to `-12` | none |
| Creativity | `CR-DEV-01` to `-09` | none |
| Communication | `CM-DEV-01` to `-07` | none |

Practice links open the practice pool only; a suggestion never shows or links to an assessment item.

## Item status and review

Every item is `status: "draft"` until a Hult subject expert reviews it; only a reviewer changes it to `"reviewed"`. A materially changed item gets a new ID. Review should check, for each item: that it matches its facet definition in `docs/CONSTRUCTS.md` and nothing outside it; that its keying is right; that it reads clearly for a student writing in a second language; and that it fits the cultural-neutrality checks in `docs/REVIEW-CHECKLIST.md`. Self-report items are also candidates for cognitive interviews in the pilot (`docs/VALIDATION-PLAN.md`).

For task items, review should also check that the key is the single defensible answer and that the rationale or explanation shown in practice is correct and clear. For CT-T3, the reviewer opens every source URL and confirms the fact (`docs/OPEN-DECISIONS.md` R-8; the S19 evidence in R-30), and checks that each piece of evidence is of the kind it is marked: diagnostic evidence needs an inference and does not state the answer, non-diagnostic evidence has no bearing on the answer, and misleading evidence points the wrong way without making the key wrong (R-31). For CU-T1, the reviewer does the same for every answer, and checks that contested questions are framed as contested and that the sources on each side are fairly described (R-14). For CO-T1, review does not set keys: keys come from the expert panel (D-4, R-16). For CO-T2, the reviewer checks that every fact is plausible, of similar importance to the others and correctly marked as an advantage or a disadvantage (R-17).

## Sources and licences

- **New items** were written for this tool in S6 against the facet definitions and behaviours in `docs/CONSTRUCTS.md`. They are not adapted from any published or proprietary scale.
- **IPIP items.** The International Personality Item Pool (ipip.ori.org) is in the public domain: its permission page states that permission is granted automatically for any use, commercial or non-commercial. Each IPIP item records its IPIP item code (from the site's alphabetical list of the 3,320 IPIP items), the IPIP scale it is keyed on and the page of that scale's key, and its original wording. The text here adds only the subject "I" and the matching verb form ("Am an original thinker." becomes "I am an original thinker."). Codes, wording and keying were checked against ipip.ori.org on 27 November 2026. General citation, as printed on the site's citation page: Goldberg, L. R., Johnson, J. A., Eber, H. W., Hogan, R., Ashton, M. C., Cloninger, C. R., & Gough, H. C. (2006). The International Personality Item Pool and the future of public-domain personality measures. *Journal of Research in Personality, 40*, 84-96.
- **Critical thinking task items (S7)** were written for this tool. No item is copied or adapted from a published or proprietary test (for example, Watson-Glaser, HCTA or CART). The paradigms are standard and named in the literature: the selection task (Wason, 1968), base-rate and sample-size reasoning and independent chance events (Stanovich, West & Toplak, 2016, review such tasks). The widely circulated versions are avoided: no letter-and-number (vowel / even number) or drinking-age selection item, no Cognitive Reflection Test item, and no taxicab, Linda, hospital or medical-screening problem. Two CT-T4 sample-size items (CT-T4-A03, CT-T4-B03) use the same logic as the well-known hospital problem with different content; a reviewer should decide whether they are too close.
- **CT-T3 facts.** Every answer and every piece of evidence was checked on 27 November 2026 against the pages listed in the item's `source.urls`. The check was made through web searches whose results quoted those pages; the pages could not be opened directly from the build environment (its network policy refused them). A person must open each source and confirm it before the items are used (`docs/OPEN-DECISIONS.md` R-8). Items whose facts could not be confirmed were not written (for example, a comparison of Antarctica with Europe, because no source for Europe's area was found). Every item is decided by a margin larger than the differences between sources. CT-T3-B05 (Nigeria and Brazil, by population) depends on current estimates and must be rechecked before each use. **S19 evidence (D-73).** The evidence written or reworded in S19 (CT-T3-A01, A02, A04, A05, A09, A10, B01, B03, B04, B05, B09, B10) was found by web searches on 18 December 2026 whose results quoted the pages in `revision.source.urls`; the pages were not opened. No fact was written from memory. `revision.source.checked` stays `PLACEHOLDER:` until a person opens each page and confirms the fact (R-30). Figures derived from a source by arithmetic are stated as such in the rationale (for example, 225 days is a little less than seven and a half months; 455 + 1,186 metres).
- **Creativity task items (S8)** were written for this tool. The alternate uses paradigm (Guilford, 1967) and problem-finding prompts are standard and not proprietary; no item, category list or norm table was copied from a published test or scoring guide (for example, the Torrance Tests). The objects of the legacy prototype (brick, paperclip, shoe, newspaper, plastic bottle, rubber band, wooden spoon) are not reused. The frequency bands are the author's estimates, not data.
- **Communication task items (S9)** were written for this tool. No item is copied or adapted from a published test, style guide or the legacy prototype's Message Editing passages, which are not reused. The clarity dimensions follow the facet definitions in `docs/CONSTRUCTS.md`. The example rewrites are the author's; the reason in CM-T3-P02's example is invented for the example and says so on screen.
- **Curiosity task items (S10a)** were written for this tool. The information-seeking paradigm (rating prior knowledge and curiosity, then choosing what to learn at a cost) follows Kang and others (2009) and the information-gap account (Loewenstein, 1994); no item is taken from their trivia sets or from any published test. No topic or text of the legacy Information Gap task is reused (audit A-3). **CU-T1 facts**: every answer was checked on 29 November 2026 against the sources in its `sources`, through web searches whose results quoted or summarised those sources; the sources themselves were not opened from the build environment. A person must open each source and confirm each answer before use (`docs/OPEN-DECISIONS.md` R-14). Figures the searches did not confirm were left out of the answers (for example, the exact percentages in the spotlight-effect and conformity studies). Several links are secondary pages (Wikipedia, university news, magazines) chosen because they can be opened freely; a reviewer may prefer the primary article. Bibliographic details marked in R-14 were not confirmed. CU-T2 situations are invented and contain no factual claims.
- **Collaboration task items (S10b)** were written for this tool. No item is copied or adapted from a published or proprietary situational judgement test. The hidden-profile paradigm is from Stasser and Titus (1985); the case structure and construction checks were adapted from the owner's `hidden-profile-paradigm` repository, whose reference case (a sales hire) is not reused. Nothing of the legacy Public Goods Game is reused (audit A-5). All situations and facts are invented.
- **Word list.** `content/creativity/wordlist.js` is generated (`tests/write-wordlist.mjs`) from SCOWL (Spell Checker Oriented Word Lists) by Kevin Atkinson, as packaged in the npm package `wordlist-english` 1.2.1 (MIT): sizes 10, 20 and 35 of the English, British and American lists, lower case a to z only. SCOWL permits use, copying, modification, distribution and sale provided its copyright and permission notice appear in all copies and in supporting documentation; the notice is in the file header and in full in `content/creativity/SCOWL-COPYRIGHT.txt` (R-11).
- **Why few IPIP items.** IPIP scales measure broad traits (openness, intellect, VIA character strengths). Most of the facets here are specific behaviours (for example, CO2 coordination, CM3 explicit reasoning, CT4 base-rate reasoning) with no close IPIP match. IPIP items were used only where an item matches a facet definition directly; three did (one, CU-SR-B08, was retired in S18, R-24). Candidates considered and not used, because they match a facet only loosely, include VIA Originality/Creativity V5 ("Am able to come up with new and different ideas.") and V71 ("Like to think of new ways to do things."), and NEO O4 H2021 ("Am interested in many things.").

## Item table

### Self-report items (S6)

Self-report items (S6; revised in S18). 86 set items (43 per set; since D-1 both forms show both sets) and 17 retrospective items in use, plus 17 retired retrospective items (D-57) and 24 set items retired in S18 (R-24, kept in each content file's `retired` pool for rescoring); 2 items in use from the IPIP (a third, CU-SR-B08, was retired in S18), the rest new. All items in use are draft. The Scale column is the scale on the frequency arm (D-72); on the agreement arm every item uses the agreement scale.

| ID | Measure | Facet | Pool | Key | Scale | Text | Source | Status |
|---|---|---|---|---|---|---|---|---|
| CO-SR-A01 | CO-SR | CO1 | A | + | frequency | In a group, I share information that the others may not have. | New (written for this tool) | draft |
| CO-SR-A02 | CO-SR | CO1 | A | + | frequency | Before my group makes a decision, I ask the quieter members for their view. | New (written for this tool) | draft |
| CO-SR-A03 | CO-SR | CO1 | A | - | frequency | In group discussions, I talk mainly about things that everyone already knows. | New (written for this tool) | draft |
| CO-SR-A04 | CO-SR | CO2 | A | + | frequency | I help my group agree who will do each task. | New (written for this tool) | draft |
| CO-SR-A05 | CO-SR | CO2 | A | - | frequency | I wait for other people to organise our group work. | New (written for this tool) | draft |
| CO-SR-A06 | CO-SR | CO2 | A | - | frequency | I finish my part of group work after the deadline that the group agreed. | New (written for this tool) | draft |
| CO-SR-A10 | CO-SR | CO3 | A | + | frequency | I say openly when I disagree with my group's plan. | New (written for this tool; revises CO-SR-A07, S18) | draft |
| CO-SR-A08 | CO-SR | CO3 | A | - | frequency | I keep my concerns about my group's plan to myself. | New (written for this tool) | draft (kept in S18, see KEEP notes) |
| CO-SR-A09 | CO-SR | CO3 | A | + | frequency | I give teammates specific feedback about their work. | New (written for this tool) | draft |
| CO-SR-B01 | CO-SR | CO1 | B | + | frequency | When I know something useful for a group task, I tell the group without being asked. | New (written for this tool) | draft |
| CO-SR-B02 | CO-SR | CO1 | B | - | frequency | I accept the first idea in a group discussion before everyone has spoken. | New (written for this tool) | draft (kept in S18, see KEEP notes) |
| CO-SR-B03 | CO-SR | CO1 | B | - | agreement | In group work, I rarely ask other members what they know. | New (written for this tool) | draft |
| CO-SR-B04 | CO-SR | CO2 | B | + | frequency | I check our group's progress against the deadlines we agreed. | New (written for this tool) | draft |
| CO-SR-B10 | CO-SR | CO2 | B | + | frequency | I keep my group up to date on the progress of my part of the work. | New (written for this tool; revises CO-SR-B05, S18) | draft |
| CO-SR-B11 | CO-SR | CO2 | B | - | frequency | I miss meetings that my group has arranged. | New (written for this tool; revises CO-SR-B06, S18) | draft |
| CO-SR-B07 | CO-SR | CO3 | B | - | frequency | After my group makes a decision, I keep arguing against it. | New (written for this tool) | draft (kept in S18, see KEEP notes) |
| CO-SR-B08 | CO-SR | CO3 | B | + | frequency | I raise concerns about my group's direction early in a project. | New (written for this tool) | draft |
| CO-SR-B09 | CO-SR | CO3 | B | - | frequency | When a teammate's work has a problem, I say nothing to them about it. | New (written for this tool) | draft |
| CO-SR-A07 | CO-SR | CO3 | A | + | agreement | If I disagree with my group's plan, I say so and give my reason. | New (written for this tool) | retired (S18; replaced by CO-SR-A10) |
| CO-SR-B05 | CO-SR | CO2 | B | + | agreement | If I cannot finish my part on time, I warn the group early. | New (written for this tool) | retired (S18; replaced by CO-SR-B10) |
| CO-SR-B06 | CO-SR | CO2 | B | - | agreement | When a teammate's work is weak, I redo it myself without telling them. | New (written for this tool) | retired (S18; replaced by CO-SR-B11) |
| CO-SR-R01 | CO-SR | CO1 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at sharing information with my group and asking for theirs. | New (written for this tool) | retired (D-57) |
| CO-SR-R02 | CO-SR | CO2 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at organising group work and doing my share on time. | New (written for this tool) | retired (D-57) |
| CO-SR-R03 | CO-SR | CO3 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at raising disagreements and giving feedback in a group. | New (written for this tool) | retired (D-57) |
| CO-SR-R04 | CO-SR | CO1 | Retrospective | + | agreement | At the start of the programme, I was good at sharing information with my group and asking for theirs. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CO-SR-R05 | CO-SR | CO2 | Retrospective | + | agreement | At the start of the programme, I was good at organising group work and doing my share on time. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CO-SR-R06 | CO-SR | CO3 | Retrospective | + | agreement | At the start of the programme, I was good at raising disagreements and giving feedback in a group. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CU-SR-A01 | CU-SR | CU1 | A | + | frequency | When I notice a gap in what I know, I look for the answer. | New (written for this tool) | draft |
| CU-SR-A02 | CU-SR | CU1 | A | + | frequency | When a fact surprises me, I look for the explanation. | New (written for this tool) | draft |
| CU-SR-A03 | CU-SR | CU1 | A | - | agreement | I look for information only when a task requires it. | New (written for this tool) | draft |
| CU-SR-A04 | CU-SR | CU2 | A | + | frequency | When I learn about a new situation, I ask why it happens. | New (written for this tool) | draft |
| CU-SR-A10 | CU-SR | CU2 | A | - | agreement | When I ask about a new topic, I ask for facts more than for causes. | New (written for this tool; revises CU-SR-A05, S18) | draft |
| CU-SR-A06 | CU-SR | CU2 | A | - | frequency | I accept explanations without asking further questions. | New (written for this tool) | draft |
| CU-SR-A07 | CU-SR | CU3 | A | + | frequency | I choose to learn about subjects outside my field of study. | New (written for this tool) | draft |
| CU-SR-A08 | CU-SR | CU3 | A | - | agreement | I prefer to stick with things that I know. | IPIP X30: IPIP scale for NEO-PI-R facet O4 Adventurousness (key: ipip.ori.org/newNEOFacetsKey.htm). Original: "Prefer to stick with things that I know." | draft |
| CU-SR-A11 | CU-SR | CU3 | A | + | frequency | I look for opinions that differ from my own. | New (written for this tool; revises CU-SR-A09, S18) | draft |
| CU-SR-B01 | CU-SR | CU1 | B | + | frequency | I use my free time to find out about things I know little about. | New (written for this tool) | draft |
| CU-SR-B02 | CU-SR | CU1 | B | - | frequency | When something puzzles me, I move on without looking into it. | New (written for this tool) | draft |
| CU-SR-B10 | CU-SR | CU1 | B | - | frequency | When a question occurs to me while I study, I let it go. | New (written for this tool; revises CU-SR-B03, S18) | draft |
| CU-SR-B04 | CU-SR | CU2 | B | + | frequency | I ask "what if" questions about new ideas. | New (written for this tool) | draft |
| CU-SR-B05 | CU-SR | CU2 | B | + | frequency | I ask questions that could change how I understand a topic. | New (written for this tool) | draft |
| CU-SR-B06 | CU-SR | CU2 | B | - | agreement | I rarely ask how or why something happens. | New (written for this tool) | draft |
| CU-SR-B07 | CU-SR | CU3 | B | - | agreement | I prefer to stay with subjects that I already know well. | New (written for this tool) | draft |
| CU-SR-B11 | CU-SR | CU3 | B | + | frequency | I try out ways of working that are new to me. | New (written for this tool; revises CU-SR-B08, S18) | draft |
| CU-SR-B12 | CU-SR | CU3 | B | - | frequency | I avoid discussions about views that I disagree with. | New (written for this tool; revises CU-SR-B09, S18) | draft |
| CU-SR-A05 | CU-SR | CU2 | A | - | agreement | Most of my questions are about facts, such as dates or names, rather than causes. | New (written for this tool) | retired (S18; replaced by CU-SR-A10) |
| CU-SR-A09 | CU-SR | CU3 | A | + | agreement | I try to understand views that are different from my own. | New (written for this tool) | retired (S18; replaced by CU-SR-A11) |
| CU-SR-B03 | CU-SR | CU1 | B | - | agreement | I stop looking for information as soon as I have enough for the task. | New (written for this tool) | retired (S18; replaced by CU-SR-B10) |
| CU-SR-B08 | CU-SR | CU3 | B | + | agreement | I love to hear about other countries and cultures. | IPIP V330: IPIP scale for VIA-IS Curiosity [Cur] (key: ipip.ori.org/newVIAKey.htm). Original: "Love to hear about other countries and cultures." | retired (S18; replaced by CU-SR-B11) |
| CU-SR-B09 | CU-SR | CU3 | B | - | agreement | When I hear an unfamiliar view, I dismiss it quickly. | New (written for this tool) | retired (S18; replaced by CU-SR-B12) |
| CU-SR-R01 | CU-SR | CU1 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at finding out about things I did not know. | New (written for this tool) | retired (D-57) |
| CU-SR-R02 | CU-SR | CU2 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at asking why and how questions. | New (written for this tool) | retired (D-57) |
| CU-SR-R03 | CU-SR | CU3 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at exploring unfamiliar subjects and views. | New (written for this tool) | retired (D-57) |
| CU-SR-R04 | CU-SR | CU1 | Retrospective | + | agreement | At the start of the programme, I was good at finding out about things I did not know. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CU-SR-R05 | CU-SR | CU2 | Retrospective | + | agreement | At the start of the programme, I was good at asking why and how questions. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CU-SR-R06 | CU-SR | CU3 | Retrospective | + | agreement | At the start of the programme, I was good at exploring unfamiliar subjects and views. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CT-SR-A01 | CT-SR | CT1 | A | + | frequency | I look for cases that could prove a rule wrong. | New (written for this tool) | draft |
| CT-SR-A09 | CT-SR | CT1 | A | - | frequency | I accept a conclusion because it seems likely to be true. | New (written for this tool; revises CT-SR-A02, S18) | draft |
| CT-SR-A03 | CT-SR | CT2 | A | + | frequency | I look for unstated assumptions in an argument. | New (written for this tool) | draft |
| CT-SR-A10 | CT-SR | CT2 | A | - | frequency | I accept a claim because an important person made it. | New (written for this tool; revises CT-SR-A04, S18) | draft |
| CT-SR-A05 | CT-SR | CT3 | A | + | frequency | I change my mind when I see better evidence. | New (written for this tool) | draft |
| CT-SR-A11 | CT-SR | CT3 | A | - | frequency | I present my guesses as facts. | New (written for this tool; revises CT-SR-A06, S18) | draft |
| CT-SR-A07 | CT-SR | CT4 | A | + | frequency | Before I judge a single case, I ask how common that kind of case is. | New (written for this tool) | draft |
| CT-SR-A08 | CT-SR | CT4 | A | - | frequency | I draw general conclusions from one or two striking examples. | New (written for this tool) | draft |
| CT-SR-B01 | CT-SR | CT1 | B | + | frequency | I check whether a conclusion follows necessarily from the facts given. | New (written for this tool) | draft |
| CT-SR-B02 | CT-SR | CT1 | B | - | frequency | To test a rule, I look only for examples that fit it. | New (written for this tool) | draft |
| CT-SR-B09 | CT-SR | CT2 | B | + | frequency | Before I criticise an argument, I summarise its main points. | New (written for this tool; revises CT-SR-B03, S18) | draft |
| CT-SR-B10 | CT-SR | CT2 | B | - | frequency | I decide whether I agree with an argument before I read its reasons. | New (written for this tool; revises CT-SR-B04, S18) | draft |
| CT-SR-B05 | CT-SR | CT3 | B | + | frequency | When new evidence arrives, I revise my conclusions. | New (written for this tool) | draft |
| CT-SR-B06 | CT-SR | CT3 | B | - | frequency | I defend my view even when new evidence goes against it. | New (written for this tool) | draft |
| CT-SR-B07 | CT-SR | CT4 | B | + | frequency | I am careful with results that come from a small group of people. | New (written for this tool) | draft |
| CT-SR-B08 | CT-SR | CT4 | B | - | frequency | I trust a survey result without asking how many people took part. | New (written for this tool) | draft |
| CT-SR-A02 | CT-SR | CT1 | A | - | agreement | I treat a conclusion as proven when it seems likely. | New (written for this tool) | retired (S18; replaced by CT-SR-A09) |
| CT-SR-A04 | CT-SR | CT2 | A | - | agreement | I accept an argument if its conclusion matches my own view. | New (written for this tool) | retired (S18; replaced by CT-SR-A10) |
| CT-SR-A06 | CT-SR | CT3 | A | - | agreement | I am more confident in my answers than the evidence supports. | New (written for this tool) | retired (S18; replaced by CT-SR-A11) |
| CT-SR-B03 | CT-SR | CT2 | B | + | agreement | Before I criticise a view, I state it in a way its supporters would accept. | New (written for this tool) | retired (S18; replaced by CT-SR-B09) |
| CT-SR-B04 | CT-SR | CT2 | B | - | agreement | I am more critical of arguments I disagree with than of arguments I agree with. | New (written for this tool) | retired (S18; replaced by CT-SR-B10) |
| CT-SR-R01 | CT-SR | CT1 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at working out what follows logically from information. | New (written for this tool) | retired (D-57) |
| CT-SR-R02 | CT-SR | CT2 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at judging the strength of an argument. | New (written for this tool) | retired (D-57) |
| CT-SR-R03 | CT-SR | CT3 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at matching my confidence to the evidence. | New (written for this tool) | retired (D-57) |
| CT-SR-R04 | CT-SR | CT4 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at reasoning with numbers, samples and chance. | New (written for this tool) | retired (D-57) |
| CT-SR-R05 | CT-SR | CT1 | Retrospective | + | agreement | At the start of the programme, I was good at working out what follows logically from information. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CT-SR-R06 | CT-SR | CT2 | Retrospective | + | agreement | At the start of the programme, I was good at judging the strength of an argument. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CT-SR-R07 | CT-SR | CT3 | Retrospective | + | agreement | At the start of the programme, I was good at matching my confidence to the evidence. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CT-SR-R08 | CT-SR | CT4 | Retrospective | + | agreement | At the start of the programme, I was good at reasoning with numbers, samples and chance. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CR-SR-A01 | CR-SR | CR1 | A | + | frequency | When I look for ideas, I keep going after the obvious ones. | New (written for this tool) | draft |
| CR-SR-A09 | CR-SR | CR1 | A | - | frequency | When I brainstorm, I stop after my first two or three ideas. | New (written for this tool; revises CR-SR-A02, S18) | draft |
| CR-SR-A03 | CR-SR | CR2 | A | + | frequency | I come up with very different kinds of solution to the same problem. | New (written for this tool) | draft |
| CR-SR-A04 | CR-SR | CR2 | A | - | agreement | My ideas for a problem are usually variations of one idea. | New (written for this tool) | draft |
| CR-SR-A05 | CR-SR | CR3 | A | + | agreement | I am an original thinker. | IPIP V226: IPIP scale for VIA-IS Originality/Creativity [Ori] (key: ipip.ori.org/newVIAKey.htm). Original: "Am an original thinker." | draft |
| CR-SR-A10 | CR-SR | CR3 | A | - | frequency | For a new problem, I reuse a solution that I have seen before. | New (written for this tool; revises CR-SR-A06, S18) | draft |
| CR-SR-A07 | CR-SR | CR4 | A | + | frequency | I notice problems that other people overlook. | New (written for this tool) | draft |
| CR-SR-A11 | CR-SR | CR4 | A | - | frequency | I start on a solution as soon as someone gives me a task. | New (written for this tool; revises CR-SR-A08, S18) | draft |
| CR-SR-B09 | CR-SR | CR1 | B | + | frequency | When I brainstorm, I write down every idea before I judge any of them. | New (written for this tool; revises CR-SR-B01, S18) | draft |
| CR-SR-B10 | CR-SR | CR1 | B | - | frequency | I choose the first workable idea that I think of. | New (written for this tool; revises CR-SR-B02, S18) | draft |
| CR-SR-B03 | CR-SR | CR2 | B | + | frequency | When I am stuck, I look at the problem from a different angle. | New (written for this tool) | draft |
| CR-SR-B04 | CR-SR | CR2 | B | - | frequency | I stay with one way of seeing a problem. | New (written for this tool) | draft |
| CR-SR-B05 | CR-SR | CR3 | B | + | frequency | I combine ideas from unrelated areas. | New (written for this tool) | draft |
| CR-SR-B11 | CR-SR | CR3 | B | - | frequency | When an idea of mine seems unusual, I drop it. | New (written for this tool; revises CR-SR-B06, S18) | draft |
| CR-SR-B12 | CR-SR | CR4 | B | + | frequency | When a task is unclear, I write down the exact question that I need to answer. | New (written for this tool; revises CR-SR-B07, S18) | draft |
| CR-SR-B08 | CR-SR | CR4 | B | - | frequency | I wait for someone else to say what the problem is. | New (written for this tool) | draft |
| CR-SR-A02 | CR-SR | CR1 | A | - | agreement | I run out of ideas quickly. | New (written for this tool) | retired (S18; replaced by CR-SR-A09) |
| CR-SR-A06 | CR-SR | CR3 | A | - | agreement | My ideas are usually the same as most people's first ideas. | New (written for this tool) | retired (S18; replaced by CR-SR-A10) |
| CR-SR-A08 | CR-SR | CR4 | A | - | agreement | I work only on the problems that I am given. | New (written for this tool) | retired (S18; replaced by CR-SR-A11) |
| CR-SR-B01 | CR-SR | CR1 | B | + | agreement | I can produce many ideas in a short time. | New (written for this tool) | retired (S18; replaced by CR-SR-B09) |
| CR-SR-B02 | CR-SR | CR1 | B | - | agreement | After my first few ideas, I find it hard to think of more. | New (written for this tool) | retired (S18; replaced by CR-SR-B10) |
| CR-SR-B06 | CR-SR | CR3 | B | - | agreement | I find it hard to think of ideas that are new to other people. | New (written for this tool) | retired (S18; replaced by CR-SR-B11) |
| CR-SR-B07 | CR-SR | CR4 | B | + | agreement | I turn a vague situation into a specific problem that I can work on. | New (written for this tool) | retired (S18; replaced by CR-SR-B12) |
| CR-SR-R01 | CR-SR | CR1 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at producing many ideas. | New (written for this tool) | retired (D-57) |
| CR-SR-R02 | CR-SR | CR2 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at producing different kinds of idea. | New (written for this tool) | retired (D-57) |
| CR-SR-R03 | CR-SR | CR3 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at producing ideas that few other people think of. | New (written for this tool) | retired (D-57) |
| CR-SR-R04 | CR-SR | CR4 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at spotting problems that nobody has stated. | New (written for this tool) | retired (D-57) |
| CR-SR-R05 | CR-SR | CR1 | Retrospective | + | agreement | At the start of the programme, I was good at producing many ideas. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CR-SR-R06 | CR-SR | CR2 | Retrospective | + | agreement | At the start of the programme, I was good at producing different kinds of idea. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CR-SR-R07 | CR-SR | CR3 | Retrospective | + | agreement | At the start of the programme, I was good at producing ideas that few other people think of. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CR-SR-R08 | CR-SR | CR4 | Retrospective | + | agreement | At the start of the programme, I was good at spotting problems that nobody has stated. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CM-SR-A01 | CM-SR | CM1 | A | + | frequency | In my emails, I state the main point in the first sentence. | New (written for this tool) | draft |
| CM-SR-A10 | CM-SR | CM1 | A | + | frequency | Before I send an important message, I reread it to check that it is clear. | New (written for this tool; revises CM-SR-A02, S18) | draft |
| CM-SR-A03 | CM-SR | CM1 | A | - | frequency | In my writing, the main point comes after a lot of background. | New (written for this tool) | draft |
| CM-SR-A04 | CM-SR | CM2 | A | + | frequency | I use plain words when I write for someone outside my subject. | New (written for this tool) | draft |
| CM-SR-A05 | CM-SR | CM2 | A | - | agreement | I write in the same way for every reader. | New (written for this tool) | draft |
| CM-SR-A11 | CM-SR | CM2 | A | - | frequency | I use short forms from text messages, such as "u" or "thx", in formal emails. | New (written for this tool; revises CM-SR-A06, S18) | draft |
| CM-SR-A07 | CM-SR | CM3 | A | + | frequency | When I give a conclusion in writing, I explain why it follows from the facts. | New (written for this tool) | draft |
| CM-SR-A08 | CM-SR | CM3 | A | - | frequency | I list facts in my writing without showing how they connect. | New (written for this tool) | draft |
| CM-SR-A09 | CM-SR | CM3 | A | + | frequency | I use linking words, such as "because" and "however", that match my logic. | New (written for this tool) | draft |
| CM-SR-B01 | CM-SR | CM1 | B | + | frequency | I organise my writing so that the reader can find the main point quickly. | New (written for this tool) | draft |
| CM-SR-B10 | CM-SR | CM1 | B | - | frequency | I put several points into one long sentence. | New (written for this tool; revises CM-SR-B02, S18) | draft |
| CM-SR-B03 | CM-SR | CM1 | B | - | agreement | Some of my sentences can be read in two different ways. | New (written for this tool) | draft |
| CM-SR-B04 | CM-SR | CM2 | B | + | frequency | I change the level of detail in my writing to suit the reader. | New (written for this tool) | draft |
| CM-SR-B11 | CM-SR | CM2 | B | + | frequency | Before I write, I find out what my reader already knows about the topic. | New (written for this tool; revises CM-SR-B05, S18) | draft |
| CM-SR-B06 | CM-SR | CM2 | B | - | frequency | I use specialist terms even when my reader is not a specialist. | New (written for this tool) | draft |
| CM-SR-B07 | CM-SR | CM3 | B | - | frequency | I give conclusions in my writing without giving reasons. | New (written for this tool) | draft |
| CM-SR-B08 | CM-SR | CM3 | B | + | frequency | In my writing, I show the steps from the facts to my conclusion. | New (written for this tool) | draft |
| CM-SR-B09 | CM-SR | CM3 | B | - | frequency | I leave the reader to work out why my conclusion follows. | New (written for this tool) | draft |
| CM-SR-A02 | CM-SR | CM1 | A | + | agreement | I check that each "it" or "they" in my writing refers to only one thing. | New (written for this tool) | retired (S18; replaced by CM-SR-A10) |
| CM-SR-A06 | CM-SR | CM2 | A | - | agreement | I mix formal and casual language in the same message. | New (written for this tool) | retired (S18; replaced by CM-SR-A11) |
| CM-SR-B02 | CM-SR | CM1 | B | - | agreement | People often misunderstand what I mean in my written messages. | New (written for this tool) | retired (S18; replaced by CM-SR-B10) |
| CM-SR-B05 | CM-SR | CM2 | B | + | agreement | I use a formal tone when I write to a formal reader. | New (written for this tool) | retired (S18; replaced by CM-SR-B11) |
| CM-SR-R01 | CM-SR | CM1 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at making the main point of my writing clear. | New (written for this tool) | retired (D-57) |
| CM-SR-R02 | CM-SR | CM2 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at adapting my writing to the reader. | New (written for this tool) | retired (D-57) |
| CM-SR-R03 | CM-SR | CM3 | Retrospective | + | agreement | Looking back, at the start of the programme I would have rated myself as good at explaining the reasons behind my conclusions in writing. | New (written for this tool) | retired (D-57) |
| CM-SR-R04 | CM-SR | CM1 | Retrospective | + | agreement | At the start of the programme, I was good at making the main point of my writing clear. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CM-SR-R05 | CM-SR | CM2 | Retrospective | + | agreement | At the start of the programme, I was good at adapting my writing to the reader. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |
| CM-SR-R06 | CM-SR | CM3 | Retrospective | + | agreement | At the start of the programme, I was good at explaining in writing the reasons behind my conclusions. | New (written for this tool; reworded from the retired item for the same facet, D-57) | draft |

### Critical thinking task items (S7)

78 items, all new, all draft: CT-T1 20 (8 per form, 4 practice), CT-T2 19 (8 per form, 3 practice), CT-T3 24 (10 per form, 4 practice), CT-T4 15 (6 per form, 3 practice). Full wording, options, rationales and sources are in `content/critical/`; this table was generated from those files. Since S19, CT-T1 items carry `matching` and 16 CT-T3 items carry revision evidence (7 per form, 2 practice), listed after the CT-T3 table; no item was added or removed.

#### CT-T1 Conditional reasoning

| ID | Facet | Pool | Kind | Pattern | Rule | Cards to turn (key) | Matching (S19) | Source | Status |
|---|---|---|---|---|---|---|---|---|---|
| CT-T1-A01 | CT1 | A | abstract | P → Q | If the shape is a circle, then the colour is red. | Circle, Green | no | New (written for this tool) | draft |
| CT-T1-A02 | CT1 | A | abstract | P → not-Q | If the number is 3, then the letter is not M. | 3, M | yes | New (written for this tool) | draft |
| CT-T1-A03 | CT1 | A | abstract | not-P → Q | If the word is not "stone", then the number is 5. | water, 9 | no | New (written for this tool) | draft |
| CT-T1-A04 | CT1 | A | abstract | not-P → not-Q | If the colour is not blue, then the number is not 4. | Yellow, 4 | no | New (written for this tool) | draft |
| CT-T1-A05 | CT1 | A | deontic | P → Q | A delivery company has this rule: If a van is on the motorway, its speed must be 90 km/h or less. | Motorway, 110 km/h | no | New (written for this tool) | draft |
| CT-T1-A06 | CT1 | A | deontic | P → not-Q | A laboratory has this rule: If a person is carrying food, they must not enter the laboratory. | Carrying food, Entered the laboratory | yes | New (written for this tool) | draft |
| CT-T1-A07 | CT1 | A | deontic | not-P → Q | A library has this rule: If a student has not returned their borrowed books, they must pay a fee. | Books not returned, Did not pay a fee | no | New (written for this tool) | draft |
| CT-T1-A08 | CT1 | A | deontic | not-P → not-Q | A factory has this rule: If a worker has not completed safety training, they must not use the cutting machine. | Training not completed, Used the machine | no | New (written for this tool) | draft |
| CT-T1-B01 | CT1 | B | abstract | P → Q | If the letter is R, then the shape is a triangle. | R, Star | no | New (written for this tool) | draft |
| CT-T1-B02 | CT1 | B | abstract | P → not-Q | If the number is 6, then the colour is not white. | 6, White | yes | New (written for this tool) | draft |
| CT-T1-B03 | CT1 | B | abstract | not-P → Q | If the shape is not a square, then the letter is D. | Circle, K | no | New (written for this tool) | draft |
| CT-T1-B04 | CT1 | B | abstract | not-P → not-Q | If the word is not "river", then the colour is not orange. | cloud, Orange | no | New (written for this tool) | draft |
| CT-T1-B05 | CT1 | B | deontic | P → Q | A bus company has this rule: If a bus is carrying passengers, its speed must be 60 km/h or less. | Carrying passengers, 75 km/h | no | New (written for this tool) | draft |
| CT-T1-B06 | CT1 | B | deontic | P → not-Q | A museum has this rule: If a visitor has a large bag, they must not enter the gallery. | Large bag, Entered the gallery | yes | New (written for this tool) | draft |
| CT-T1-B07 | CT1 | B | deontic | not-P → Q | A sports centre has this rule: If a member has not booked a court, they must wait in the reception area. | No court booked, Went to the courts | no | New (written for this tool) | draft |
| CT-T1-B08 | CT1 | B | deontic | not-P → not-Q | A hospital has this rule: If a visitor has not washed their hands, they must not enter the ward. | Hands not washed, Entered the ward | no | New (written for this tool) | draft |
| CT-T1-P01 | CT1 | Practice | abstract | P → Q | If the number is 5, then the shape is a heart. | 5, Diamond | no | New (written for this tool) | draft |
| CT-T1-P02 | CT1 | Practice | abstract | not-P → Q | If the colour is not grey, then the letter is S. | Pink, B | no | New (written for this tool) | draft |
| CT-T1-P03 | CT1 | Practice | deontic | P → Q | An office has this rule: If a document is marked "Confidential", it must be kept in a locked drawer. | Confidential, On an open shelf | no | New (written for this tool) | draft |
| CT-T1-P04 | CT1 | Practice | deontic | P → not-Q | A swimming pool has this rule: If a person is wearing outdoor shoes, they must not walk beside the pool. | Outdoor shoes, Walked beside the pool | yes | New (written for this tool) | draft |

#### CT-T2 Argument and evidence evaluation

| ID | Facets | Pool | Type | Scenario (opening words) | Key | Source | Status |
|---|---|---|---|---|---|---|---|
| CT-T2-A01 | CT2 | A | flaw | Maya runs a small café near a university. Last month she put ... | She ignores another possible cause of the rise: the start of the university term. | New (written for this tool) | draft |
| CT-T2-A02 | CT2 | A | flaw | A manager says: "Either our team works in the office every day, ... | The manager offers only two possibilities, when others exist, such as working in the office on some days. | New (written for this tool) | draft |
| CT-T2-A03 | CT2 | A | assumption | A city council plans to make bus travel free. A councillor argues: ... | Many people who now drive would take the bus if it were free. | New (written for this tool) | draft |
| CT-T2-A04 | CT2 | A | assumption | An online shop finds that customers who read product reviews spend more ... | Reading reviews makes customers spend more, rather than customers who already plan to spend more choosing to read reviews. | New (written for this tool) | draft |
| CT-T2-A05 | CT2, CT4 | A | evidence | A company with 2,000 staff wants to know how many of them ... | A survey of 300 staff chosen at random from every department. | New (written for this tool) | draft |
| CT-T2-A06 | CT2 | A | weaken | A school claims that its new reading app improves students' reading. Students ... | Students who did not use the app improved by the same amount over the same term. | New (written for this tool) | draft |
| CT-T2-A07 | CT2 | A | fairest | Two students discuss whether exams should be replaced by coursework. Sam prefers ... | Sam thinks exams are fairer, because conditions are the same for everyone and outside help is harder to get. | New (written for this tool) | draft |
| CT-T2-A08 | CT2 | A | objection | Lena argues: "Our university should stop printing course handbooks and publish them ... | Students without reliable internet access or a suitable device could not use the handbook. | New (written for this tool) | draft |
| CT-T2-B01 | CT2 | B | flaw | A gym owner offered free personal training sessions in January. Membership rose ... | She ignores another possible cause of the rise: the new office building next door. | New (written for this tool) | draft |
| CT-T2-B02 | CT2 | B | flaw | A team leader says: "Either we finish the report by Friday, or ... | The team leader offers only two possibilities, when others exist, such as agreeing a short delay with the client. | New (written for this tool) | draft |
| CT-T2-B03 | CT2 | B | assumption | A supermarket plans to put fruit next to the checkouts instead of ... | Many customers buy what is next to the checkout, and will not simply buy sweets from another shelf instead. | New (written for this tool) | draft |
| CT-T2-B04 | CT2 | B | assumption | A university finds that students who go to more lectures get higher ... | Going to lectures causes higher marks, rather than more motivated students choosing to go to more lectures. | New (written for this tool) | draft |
| CT-T2-B05 | CT2, CT4 | B | evidence | A city wants to know how its residents travel to work. ... | A survey of 1,000 residents chosen at random from all parts of the city. | New (written for this tool) | draft |
| CT-T2-B06 | CT2 | B | weaken | A company claims that its new training course makes sales staff more ... | Staff who did not take the course also sold more over the same months, by the same amount. | New (written for this tool) | draft |
| CT-T2-B07 | CT2 | B | fairest | Priya and Tom discuss whether their city should build more cycle lanes. ... | Tom thinks the lanes would take road space from buses and vans, and would be used by few people in his area. | New (written for this tool) | draft |
| CT-T2-B08 | CT2 | B | objection | Omar argues: "Our company should replace all meetings with written updates. Writing ... | Some decisions need a quick discussion between several people, which written updates do not allow. | New (written for this tool) | draft |
| CT-T2-P01 | CT2 | Practice | flaw | A friend says: "I read three online reviews of this phone, and ... | She draws a conclusion about every phone on the market from three reviews of one phone. | New (written for this tool) | draft |
| CT-T2-P02 | CT2 | Practice | assumption | A restaurant owner says: "If we open on Mondays, we will earn ... | Enough customers will come on Mondays to cover the extra costs of opening, such as staff wages. | New (written for this tool) | draft |
| CT-T2-P03 | CT2 | Practice | fairest | Ana wants her company to let staff choose their own working hours. ... | Ana thinks choosing their own hours would help staff work better and help the company keep its staff. | New (written for this tool) | draft |

#### CT-T3 Calibration and revision

| ID | Facet | Pool | Kind | Difficulty (intended) | Question | Options (key in bold) | Revision evidence (S19) | Source (checked 2026-11-27) | Status |
|---|---|---|---|---|---|---|---|---|---|
| CT-T3-A01 | CT3 | A | comparison | harder | Which moon has the larger diameter? | **Ganymede, a moon of Jupiter** / Titan, a moon of Saturn | Non-diagnostic | <https://science.nasa.gov/jupiter/jupiter-moons/ganymede/facts/> | draft |
| CT-T3-A02 | CT3 | A | comparison | harder | On Venus, which takes longer? | **Spinning once on its axis** / Going once around the Sun | Diagnostic | <https://spaceplace.nasa.gov/all-about-venus/> <https://www.britannica.com/place/Venus-planet> | draft |
| CT-T3-A03 | CT3 | A | comparison | harder | Which is larger in area? | Greenland / **The Democratic Republic of the Congo** | Diagnostic | <https://www.cia.gov/the-world-factbook/field/area/country-comparison> <https://npr.org/2026/01/07/nx-s1-5668482/greenland-mercator-map-size-distortion> | draft |
| CT-T3-A04 | CT3 | A | comparison | harder | Which city is further north? | **Rome** / New York | Diagnostic | <https://en.wikipedia.org/wiki/Rome> <https://en.wikipedia.org/wiki/New_York_City> | draft |
| CT-T3-A05 | CT3 | A | comparison | harder | Which element makes up a larger share of the Earth's crust, by mass? | Iron / **Aluminium** | Misleading | <https://en.wikipedia.org/wiki/Abundance_of_elements_in_Earth%27s_crust> <https://www.open.edu/openlearn/science-maths-technology/an-introduction-minerals-and-rocks-under-the-microscope/content-section-3.1> | draft |
| CT-T3-A06 | CT3 | A | comparison | easier | Which has more mass? | **One litre of water** / One litre of olive oil | No | <https://cameochemicals.noaa.gov/chemical/18013> | draft |
| CT-T3-A07 | CT3 | A | comparison | easier | Which mountain is higher? | Mont Blanc / **Kilimanjaro** | No | <https://www.britannica.com/science/mountain-landform/Selected-world-mountains> | draft |
| CT-T3-A08 | CT3 | A | estimation | easier | Light from the Sun takes how long to reach the Earth? | **More than 5 minutes** / Less than 5 minutes | No | <https://howthingsfly.si.edu/ask-an-explainer/how-long-does-it-take-light-sun-get-earth> | draft |
| CT-T3-A09 | CT3 | A | estimation | harder | Compared with the Earth's diameter, the Moon's diameter is... | less than a quarter of it / **more than a quarter of it** | Misleading | <https://starchild.gsfc.nasa.gov/docs/StarChild/solar_system_level1/earth_satellites.html> <https://www.esa.int/ESA_Multimedia/Images/2021/09/Moon_facts_Size> | draft |
| CT-T3-A10 | CT3 | A | estimation | easier | The height of Mount Everest is... | more than 9,000 m / **less than 9,000 m** | Non-diagnostic | <https://www.aljazeera.com/news/2020/12/8/mt-everest-nepal-china-announce-revised-height-at-8848-metres> | draft |
| CT-T3-B01 | CT3 | B | comparison | harder | Which planet has the larger diameter? | **Uranus** / Neptune | Non-diagnostic | <https://science.nasa.gov/uranus/facts/> <https://www.britannica.com/place/Neptune-planet/Basic-astronomical-data> | draft |
| CT-T3-B02 | CT3 | B | comparison | harder | Which gas makes up a larger share of the air? | Carbon dioxide / **Argon** | Diagnostic | <https://glossary.ametsoc.org/wiki/Argon> | draft |
| CT-T3-B03 | CT3 | B | comparison | harder | Which is larger in area? | **The Sahara desert** / Australia | Diagnostic | <https://en.wikipedia.org/wiki/List_of_deserts_by_area> <https://www.cia.gov/the-world-factbook/field/area/country-comparison> | draft |
| CT-T3-B04 | CT3 | B | comparison | harder | Which lake is deeper? | Lake Tanganyika / **Lake Baikal** | Diagnostic | <https://www.guinnessworldrecords.com/world-records/deepest-lake> <https://www.worldatlas.com/lakes/the-10-deepest-lakes-in-the-world.html> | draft |
| CT-T3-B05 | CT3 | B | comparison | harder | Which country has more people? | Brazil / **Nigeria** | Misleading | <https://www.un.org/development/desa/pd/world-population-prospects-2024> <https://www.populationpyramid.net/nigeria/2024/> | draft |
| CT-T3-B06 | CT3 | B | comparison | easier | At sea level, which boils at a lower temperature? | **Pure ethanol** / Pure water | No | <https://www.engineeringtoolbox.com/ethanol-ethyl-alcohol-properties-C2H6O-d_2027.html> | draft |
| CT-T3-B07 | CT3 | B | comparison | easier | Which planet has the higher average surface temperature? | Mercury / **Venus** | No | <https://www.livescience.com/space/venus/why-is-venus-hotter-than-mercury-when-mercury-is-closer-to-the-sun> | draft |
| CT-T3-B08 | CT3 | B | estimation | easier | The distance around the Earth at the equator is... | **less than 50,000 km** / more than 50,000 km | No | <https://www.space.com/17638-how-big-is-earth.html> | draft |
| CT-T3-B09 | CT3 | B | estimation | easier | The deepest point of the ocean, in the Mariana Trench, is... | **more than 10,000 m deep** / less than 10,000 m deep | Non-diagnostic | <https://www.guinnessworldrecords.com/world-records/deepest-point-in-the-sea> <https://www.livescience.com/how-deep-is-the-mariana-trench> | draft |
| CT-T3-B10 | CT3 | B | estimation | harder | Jupiter spins once on its axis in... | more than 12 hours / **less than 12 hours** | Misleading | <https://science.nasa.gov/jupiter/facts/> | draft |
| CT-T3-P01 | CT3 | Practice | comparison | harder | Which has more bones? | **One human hand, with its wrist** / One human foot, with its ankle | Diagnostic | <https://www.britannica.com/science/human-skeleton/Hands-and-feet> <https://www.informedhealth.org/how-do-hands-work.html> | draft |
| CT-T3-P02 | CT3 | Practice | comparison | easier | Which country is larger in area? | Australia / **Brazil** | No | <https://www.cia.gov/the-world-factbook/field/area/country-comparison> | draft |
| CT-T3-P03 | CT3 | Practice | comparison | harder | Which metal melts at a higher temperature? | **Iron** / Copper | No | <https://www.engineeringtoolbox.com/melting-temperature-metals-d_860.html> | draft |
| CT-T3-P04 | CT3 | Practice | estimation | easier | The average distance from the Earth to the Moon is... | less than 300,000 km / **more than 300,000 km** | Non-diagnostic | <https://starchild.gsfc.nasa.gov/docs/StarChild/solar_system_level1/earth_satellites.html> | draft |

#### CT-T3 evidence on revision items (S19, D-73)

Shown after the first answer on a revision item. Every piece of evidence is a draft for Hult review (R-31). Evidence marked "S19" in the Source column was written or reworded in S19; its facts were found by a web search on 2026-12-18 and are not yet confirmed by a person (`source.checked` is `PLACEHOLDER:`, R-30). The other evidence was checked on 2026-11-27 with the item (R-8).

| Evidence ID | Pool | Kind | Favours | Evidence | Why it is of its kind | Source | Status |
|---|---|---|---|---|---|---|---|
| CT-T3-A01-E1 | A | Non-diagnostic | neither | Titan is the only moon in the solar system known to have a thick atmosphere. | True, but an atmosphere says nothing about the width of the solid moon. | S19, unconfirmed: <https://science.nasa.gov/saturn/moons/titan/facts/> | draft |
| CT-T3-A02-E2 | A | Diagnostic | the key | Venus takes about 243 Earth days to spin once on its axis. A year on Venus, one trip around the Sun, lasts a little less than seven and a half Earth months. | Seven and a half months is about 228 days, fewer than 243, so the spin takes longer. The student has to turn months into days. | S19, unconfirmed: <https://spaceplace.nasa.gov/all-about-venus/> <https://www.britannica.com/place/Venus-planet> | draft |
| CT-T3-A03-E1 | A | Diagnostic | the key | Most world maps use the Mercator projection. It makes land far from the equator, such as Greenland, look much larger than it really is. | It explains why Greenland looks larger on most maps, so the student must discount that impression. It gives no figure for either area. | checked 2026-11-27: <https://npr.org/2026/01/07/nx-s1-5668482/greenland-mercator-map-size-distortion> | draft |
| CT-T3-A04-E2 | A | Diagnostic | the key | New York is a little further north than Madrid, in Spain: by less than half a degree. Rome is more than one degree further north than Madrid. | Madrid is about 40.4 degrees north, New York about 40.7 and Rome about 41.9. The student has to combine the two comparisons with Madrid. | S19, unconfirmed: <https://en.wikipedia.org/wiki/Rome> <https://en.wikipedia.org/wiki/New_York_City> <https://en.wikipedia.org/wiki/Madrid> | draft |
| CT-T3-A05-E1 | A | Misleading | the other option | Iron is the most common element in the Earth as a whole, by mass. It makes up about a third of the planet. | True of the whole planet, but the question is about the crust. In the crust, aluminium (about 8%) is more common than iron (about 5%). | S19, unconfirmed: <https://www.guinnessworldrecords.com/world-records/106272-most-common-element-of-the-earth--by-mass> | draft |
| CT-T3-A09-E1 | A | Misleading | the other option | The Moon has about 1.2% of the Earth's mass: the Earth is about 81 times heavier. | True, but the question is about width, not mass. A ball 27% as wide as another has only about 2% of its volume. So a small share of the mass still goes with a width of more than a quarter. | S19, unconfirmed: <https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html> | draft |
| CT-T3-A10-E1 | A | Non-diagnostic | neither | Mount Everest lies on the border between Nepal and China. | True, but where the mountain is says nothing about its height. | S19, unconfirmed: <https://www.npr.org/2020/12/08/944152693/everest-gets-a-growth-spurt-as-china-nepal-revise-official-elevation-upward> | draft |
| CT-T3-B01-E1 | B | Non-diagnostic | neither | Uranus spins tipped over on its side: its axis leans at about 98 degrees. | True, but the tilt of a planet's axis says nothing about its width. | S19, unconfirmed: <https://science.nasa.gov/uranus/facts/> | draft |
| CT-T3-B02-E1 | B | Diagnostic | the key | Argon is the third most common gas in dry air, after nitrogen and oxygen. | It gives no share for either gas. The student must infer that carbon dioxide is less common than argon, because it is neither nitrogen nor oxygen. | checked 2026-11-27: <https://glossary.ametsoc.org/wiki/Argon> | draft |
| CT-T3-B03-E2 | B | Diagnostic | the key | The Sahara covers about 9 million square kilometres. Australia is smaller than Brazil, which covers about 8.5 million square kilometres. | It gives no figure for Australia. The student must chain two comparisons. Australia (about 7.7 million) is smaller than Brazil, and Brazil is smaller than the Sahara. | S19, unconfirmed: <https://en.wikipedia.org/wiki/List_of_deserts_by_area> <https://www.cia.gov/the-world-factbook/field/area/country-comparison> | draft |
| CT-T3-B04-E2 | B | Diagnostic | the key | Lake Tanganyika is about 1,470 metres deep. The surface of Lake Baikal is about 455 metres above sea level. Its deepest point is about 1,186 metres below sea level. | The student has to add the two Baikal figures: about 1,640 metres from surface to bottom, deeper than Tanganyika. | S19, unconfirmed: <https://en.wikipedia.org/wiki/Lake_Baikal> <https://www.worldatlas.com/lakes/the-10-deepest-lakes-in-the-world.html> | draft |
| CT-T3-B05-E1 | B | Misleading | the other option | Brazil covers more than nine times the area of Nigeria. | True (about 8.5 million against about 0.92 million square kilometres), but area does not decide population: Nigeria has more people. | S19, unconfirmed: <https://www.cia.gov/the-world-factbook/field/area/country-comparison> <https://www.cia.gov/the-world-factbook/countries/nigeria/> | draft |
| CT-T3-B09-E1 | B | Non-diagnostic | neither | The Mariana Trench is in the western Pacific Ocean, east of the Mariana Islands. | True, but where the trench is says nothing about how deep it is. | S19, unconfirmed: <https://en.wikipedia.org/wiki/Mariana_Trench> | draft |
| CT-T3-B10-E1 | B | Misleading | the other option | Jupiter is the largest planet: it is about 11 times as wide as the Earth. | True, but a larger planet does not spin more slowly: Jupiter spins once in about 9.9 hours. | S19, unconfirmed: <https://science.nasa.gov/jupiter/facts/> | draft |
| CT-T3-P01-E1 | Practice | Diagnostic | the key | The wrist has 8 bones and the ankle has 7. The rest of the hand and the rest of the foot have the same number of bones. | The student has to add: the same number plus 8 is more than the same number plus 7. | checked 2026-11-27: <https://www.britannica.com/science/human-skeleton/Hands-and-feet> <https://www.informedhealth.org/how-do-hands-work.html> | draft |
| CT-T3-P04-E1 | Practice | Non-diagnostic | neither | The Moon is about 3,474 kilometres across. | True, but the width of the Moon says nothing about how far away it is. | checked 2026-11-27: <https://www.esa.int/ESA_Multimedia/Images/2021/09/Moon_facts_Size> | draft |

**Evidence retired in S19.** Reworded evidence takes a new ID; the earlier wording is kept here so that a record answered before S19 can be read (its revised responses have no `evidenceId`). CT-T3-A02-E1: "Venus takes about 225 Earth days to go once around the Sun, and about 243 Earth days to spin once on its axis." CT-T3-A04-E1: "Rome lies about 41.9 degrees north of the equator. New York lies about 40.7 degrees north of the equator." CT-T3-B03-E1: "The Sahara covers about 9 million square kilometres. Australia covers about 7.7 million square kilometres." CT-T3-B04-E1: "Lake Baikal is about 1,640 metres deep at its deepest point. Lake Tanganyika is about 1,470 metres deep." Each stated both figures, so the answer could be read off (D-73). CT-T3-A03-E1, CT-T3-B02-E1 and CT-T3-P01-E1 keep their wording, which already needs an inference.

#### CT-T4 Statistical and base-rate reasoning

| ID | Facet | Pool | Type | Question | Key | Source | Status |
|---|---|---|---|---|---|---|---|
| CT-T4-A01 | CT4 | A | base-rate | An application is marked "experienced". How likely is it that the applicant really has worked in the industry before? | Less than 10% | New (written for this tool); numbers invented and stated in the item | draft |
| CT-T4-A02 | CT4 | A | base-rate | Is the student more likely to study business or engineering? | Business, because there are so many more business students. | New (written for this tool); numbers invented and stated in the item | draft |
| CT-T4-A03 | CT4 | A | sample-size | In which shop is a day with an average rating below 3 more likely? | Shop X, which asks 10 customers a day. | New (written for this tool); numbers invented and stated in the item | draft |
| CT-T4-A04 | CT4 | A | sample-size | Which of these is a sound reason to doubt the company's claim? | 8 students is a very small group, and a different 8 people could give a very different result. | New (written for this tool); numbers invented and stated in the item | draft |
| CT-T4-A05 | CT4 | A | proportion | Which team has the higher proportion of French speakers? | Team B. | New (written for this tool); numbers invented and stated in the item | draft |
| CT-T4-A06 | CT4 | A | chance | What is the chance that it stops on red next time? | Exactly 1 in 4. | New (written for this tool); numbers invented and stated in the item | draft |
| CT-T4-B01 | CT4 | B | base-rate | An email is marked "suspicious". How likely is it that it really is a fraud? | Less than 10% | New (written for this tool); numbers invented and stated in the item | draft |
| CT-T4-B02 | CT4 | B | base-rate | Is the student more likely to study finance or marketing? | Finance, because there are so many more finance students. | New (written for this tool); numbers invented and stated in the item | draft |
| CT-T4-B03 | CT4 | B | sample-size | In which restaurant is a day when more than half of the customers order a dessert more likely? | Restaurant X, which serves 20 customers a day. | New (written for this tool); numbers invented and stated in the item | draft |
| CT-T4-B04 | CT4 | B | sample-size | Which of these is a sound reason to doubt the company's claim? | 5 employees is a very small group, and a different 5 people could give a very different result. | New (written for this tool); numbers invented and stated in the item | draft |
| CT-T4-B05 | CT4 | B | proportion | Which class has the higher pass rate? | Class A. | New (written for this tool); numbers invented and stated in the item | draft |
| CT-T4-B06 | CT4 | B | chance | What is the chance that the next roll shows a 6? | Exactly 1 in 6. | New (written for this tool); numbers invented and stated in the item | draft |
| CT-T4-P01 | CT4 | Practice | base-rate | A parcel is marked "damaged". How likely is it that it really is damaged? | About 30% | New (written for this tool); numbers invented and stated in the item | draft |
| CT-T4-P02 | CT4 | Practice | sample-size | Which rating tells you more about what most buyers think of the product? | Product Y's rating, because it comes from many more buyers. | New (written for this tool); numbers invented and stated in the item | draft |
| CT-T4-P03 | CT4 | Practice | proportion | Which club has the higher proportion of members who joined this year? | Club B. | New (written for this tool); numbers invented and stated in the item | draft |

### Creativity task items (S8)

All `status: "draft"`. Categories and frequency tables written for this tool; bands are author-estimated (provisional).

| ID | Task | Pool | Object or situation | Categories | Table entries (common / occasional / rare) |
|---|---|---|---|---|---|
| CR-T1-A01 | CR-T1 | Form A | a cardboard box | 12: Storing and organising; Carrying, sending and giving; Play and toys; Animals and plants; Furniture and building; Art, craft and display; Wearing and dressing up; Covering and protecting; Signs and messages; Cardboard as a material; Sport and movement; Music and sound | 37 (8 / 16 / 13) |
| CR-T1-B01 | CR-T1 | Form B | an empty glass jar | 12: Storing and organising; Food and drink; Light and candles; Plants and animals; Money and saving; Decoration and craft; Using it as a tool; Science and measuring; Music and sound; Memories and messages; Cleaning and the bathroom; Games and play | 36 (7 / 19 / 10) |
| CR-T1-A02 | CR-T1 | Form A (S20) | a plastic shopping bag | 12: Carrying and shopping; Rubbish and recycling; Storing and packing; Keeping things dry; Food and the kitchen; Plants and the garden; Wearing and costumes; Play and games; Craft and new material; Filling and padding; Signs and signals; Using it as a tool | 35 (8 / 14 / 13) |
| CR-T1-B02 | CR-T1 | Form B (S20) | an old newspaper | 12: Reading and information; Cleaning and polishing; Covering and protecting; Wrapping and packing; Fire and warmth; Plants and the garden; Pets and animals; Art and craft; Hats and costumes; Drying and absorbing; Games and play; Food and the kitchen | 37 (8 / 15 / 14) |
| CR-T1-P01 | CR-T1 | Practice | a pencil | 9: Writing and drawing; A small tool; Hair, food and the body; Music and sound; Measuring and lines; Plants and the garden; Games and play; Building and models; What it is made of | 14 (3 / 7 / 4) |
| CR-T1-P02 | CR-T1 | Practice | an old towel | 8: Cleaning and drying; Wearing and dressing up; Comfort and sleep; Protecting and insulating; Sport and exercise; Signals and first aid; Craft and new material; Play and games | 14 (2 / 7 / 5) |
| CR-T2-A01 | CR-T2 | Form A | they share a flat (an apartment) with other students for the first time | 12: Money and bills; Cleaning and chores; Noise and sleep; Privacy, space and guests; Food and the kitchen; Getting on with each other; Rules, contracts and the landlord; Safety and security; Studying and concentration; Health and wellbeing; Different habits and cultures; Internet, heating and shared equipment | 37 (7 / 17 / 13) |
| CR-T2-B01 | CR-T2 | Form B | they start a part-time job while studying full time | 12: Time and balance; Studies and grades; Health, sleep and stress; Pay and money; Contracts, rights and rules; Managers and colleagues; Customers and the work itself; Travel and getting there; Friends, family and social life; Shifts and rotas; Safety at work; Career and the future | 34 (5 / 15 / 14) |
| CR-T2-A02 | CR-T2 | Form A (S20) | they prepare for their first exams at university | 12: Time and planning; Understanding the material; How to revise; Not knowing what to expect; Sleep, stress and health; A place to study; Distractions; Language; Getting help; Money and work; On the day; Expectations and results | 35 (6 / 15 / 14) |
| CR-T2-B02 | CR-T2 | Form B (S20) | they take all their classes online for a term | 12: Internet and equipment; Concentration and distraction; Motivation and routine; Loneliness and friends; Space at home; Teaching and learning; Health and screens; Time zones and schedules; Group work; Exams and cheating; Costs; Experience and the future | 35 (6 / 16 / 13) |
| CR-T2-P01 | CR-T2 | Practice | they organise a weekend trip with friends on a small budget | 10: Money and costs; Getting there; Somewhere to stay; Dates and plans; Group decisions; Food; Weather and the unexpected; Safety and belongings; Health and insurance; Documents and borders | 14 (5 / 4 / 5) |

### Communication task items (S9)

All `status: "draft"`, written for this tool.

#### CM-T1 Which is clearer?

| ID | Pool | Dimension | Facet | Genre | Situation | Clearer | Reason options (key in bold) |
|---|---|---|---|---|---|---|---|
| CM-T1-A01 | Form A | Ambiguity | CM1 | business | A message from a team leader to the team. | Version 2 | **ambiguity**, buried, jargon, register |
| CM-T1-A02 | Form A | Ambiguity | CM1 | academic | A sentence from a student's summary of a study. | Version 1 | register, **ambiguity**, reasoning, structure |
| CM-T1-A03 | Form A | Buried main point | CM1 | business | An email from a manager to the team. | Version 2 | jargon, ambiguity, **buried**, register |
| CM-T1-A04 | Form A | Structure | CM1 | academic | Instructions from a lecturer to students about handing in coursework. | Version 2 | ambiguity, register, jargon, **structure** |
| CM-T1-A05 | Form A | Jargon | CM2 | business | A message from the IT team to all staff. Most staff are not IT specialists. | Version 1 | **jargon**, buried, register, reasoning |
| CM-T1-A06 | Form A | Jargon | CM2 | academic | A summary of a study, written for first-year students who have not studied statistics. | Version 2 | ambiguity, structure, **jargon**, register |
| CM-T1-A07 | Form A | Register | CM2 | business | An email from a graduate applicant to a company's head of recruitment, whom the applicant has never met. | Version 1 | jargon, **register**, ambiguity, reasoning |
| CM-T1-A08 | Form A | Missing reasoning | CM3 | business | A note from a shop manager to the owner. | Version 1 | register, shorter, **reasoning**, jargon |
| CM-T1-A09 | Form A | Missing reasoning | CM3 | academic | A paragraph from a student's essay. | Version 2 | shorter, ambiguity, structure, **reasoning** |
| CM-T1-A10 | Form A | Missing reasoning | CM3 | academic | A student's conclusion from a small survey, written for a class report. | Version 1 | jargon, register, ambiguity, **reasoning** |
| CM-T1-B01 | Form B | Ambiguity | CM1 | business | A message from a project leader to a colleague. | Version 2 | **ambiguity**, register, buried, jargon |
| CM-T1-B02 | Form B | Ambiguity | CM1 | academic | A sentence from a student's summary of a study. | Version 2 | structure, **ambiguity**, register, reasoning |
| CM-T1-B03 | Form B | Buried main point | CM1 | business | An email from a supplier to a customer. | Version 1 | jargon, ambiguity, **buried**, register |
| CM-T1-B04 | Form B | Structure | CM1 | academic | Information from a university office about how to apply for a study-abroad place. | Version 2 | ambiguity, register, jargon, **structure** |
| CM-T1-B05 | Form B | Jargon | CM2 | business | A message from the finance team to new project managers who have no finance training. | Version 2 | **jargon**, buried, register, reasoning |
| CM-T1-B06 | Form B | Jargon | CM2 | academic | A summary of a research article, written for students in their first week at university. | Version 1 | ambiguity, structure, **jargon**, register |
| CM-T1-B07 | Form B | Register | CM2 | business | An email from a new employee to the company's chief executive, asking for a meeting. | Version 1 | jargon, **register**, ambiguity, reasoning |
| CM-T1-B08 | Form B | Missing reasoning | CM3 | business | A note from a team member to a manager about choosing a supplier. | Version 2 | register, shorter, **reasoning**, jargon |
| CM-T1-B09 | Form B | Missing reasoning | CM3 | academic | Part of a student's essay about recorded lectures. | Version 1 | shorter, ambiguity, structure, **reasoning** |
| CM-T1-B10 | Form B | Missing reasoning | CM3 | academic | A student's conclusion from a class experiment. | Version 1 | jargon, register, ambiguity, **reasoning** |
| CM-T1-P01 | Practice | Buried main point | CM1 | academic | A message from a student to a partner in a group project. | Version 2 | **buried**, jargon, ambiguity, register |
| CM-T1-P02 | Practice | Jargon | CM2 | academic | A note for students on a first-year psychology course. | Version 2 | register, **jargon**, structure, ambiguity |
| CM-T1-P03 | Practice | Register | CM2 | business | A message in a team chat to a close colleague. | Version 1 | jargon, reasoning, **register**, buried |
| CM-T1-P04 | Practice | Missing reasoning | CM3 | academic | From a student's essay about city transport. | Version 2 | shorter, **reasoning**, ambiguity, register |
| CM-T1-P05 | Practice | Ambiguity | CM1 | business | A note left for a colleague. | Version 1 | **ambiguity**, buried, jargon, register |

#### CM-T2 Spot the problem

| ID | Pool | Problem | Facet | Genre | Situation | Key sentence |
|---|---|---|---|---|---|---|
| CM-T2-A01 | Form A | ambiguity | CM1 | business | An email from the office manager to all staff. | 2: "When the cleaners meet the team leaders on Monday, they will explain the new rules for the kitchens." |
| CM-T2-A02 | Form A | buried | CM1 | business | An email from a project leader to a client. | 5: "The website will be ready on 30 June, two weeks later than we agreed, and we need you to approve this new date by Friday." |
| CM-T2-A03 | Form A | jargon | CM2 | academic | Part of a study summary written for first-year students on a general business course. | 3: "Using a difference-in-differences estimator with fixed effects, they found a negligible treatment effect on independent retailer revenue." |
| CM-T2-A04 | Form A | register | CM2 | business | An email from a student to a company's head of human resources, whom the student has never met. | 1: "Hey there, hope ur good!!" |
| CM-T2-A05 | Form A | reasoning | CM3 | academic | A paragraph from a student's essay. | 4: "Therefore, home exams are fairer than exams in a hall." |
| CM-T2-A06 | Form A | reasoning | CM3 | academic | From a student's report on a survey. | 4: "This means that the university should start morning lectures later." |
| CM-T2-B01 | Form B | ambiguity | CM1 | academic | From a student's summary of a research article. | 1: "The article compares nurses who work night shifts with doctors who work day shifts, and it says that they report more stress." |
| CM-T2-B02 | Form B | buried | CM1 | academic | A message from a tutor to a class. | 5: "The presentations will now take place on 12 May instead of 5 May, and each group will have 15 minutes instead of 10." |
| CM-T2-B03 | Form B | jargon | CM2 | business | A message from a bank to its customers. | 2: "The AER will move from a fixed to a tracker basis, with a margin of 0.5% over base." |
| CM-T2-B04 | Form B | register | CM2 | academic | An email from a student to a lecturer whom the student has not met before. | 4: "Can u explain that bit to me sometime this week? thx" |
| CM-T2-B05 | Form B | reasoning | CM3 | business | A note from a manager to the team. | 3: "So we will stop answering emails on Fridays." |
| CM-T2-B06 | Form B | reasoning | CM3 | business | From a report to a company's board. | 4: "As a result, we recommend opening two more shops in Lisbon next year." |
| CM-T2-P01 | Practice | ambiguity | CM1 | business | A message from a team leader to the team. | 3: "Chen will sit next to Daniel until his desk is ready." |
| CM-T2-P02 | Practice | buried | CM1 | academic | An email from the library to students. | 5: "From next Monday, the second floor will be a silent study area, open 24 hours a day." |
| CM-T2-P03 | Practice | jargon | CM2 | business | A message from the IT team to all staff. | 1: "Please enable MFA on your SSO account before Friday." |
| CM-T2-P04 | Practice | register | CM2 | academic | An email from a student to a classmate the student knows well. | 2: "I would be most grateful if you would kindly inform me at your earliest convenience whether the library would be a suitable venue." |
| CM-T2-P05 | Practice | reasoning | CM3 | business | A note from a café owner to the staff. | 4: "So we will stop selling sandwiches from next week." |

#### CM-T3 Rewrite

| ID | Pool | Genre | Reader | Goal |
|---|---|---|---|---|
| CM-T3-A01 | Form A | academic | Ms Patel, the programme administrator. You have never met. | Ask Ms Patel to move you to a different group for the strategy project, so that Ms Patel can decide quickly. |
| CM-T3-A02 | Form A | business | Mr Okafor, a client who rents equipment from your company. He does not know how your warehouse works. | Tell Mr Okafor that his delivery will be one day late, and ask whether the new day suits him. |
| CM-T3-B01 | Form B | business | The head of sales. They are not a technical specialist, and they must decide by Friday. | Ask the head of sales to approve a delay to the app update, so that they can decide by Friday. |
| CM-T3-B02 | Form B | academic | Dr Lindqvist, your dissertation supervisor. You have met twice. | Ask Dr Lindqvist to move your meeting next week to another day. Make it easy to choose a new time. |
| CM-T3-P01 | Practice | academic | A lecturer you have not met. They teach your Monday marketing class. | Ask the lecturer whether your essay can be longer than the word limit. |
| CM-T3-P02 | Practice | business | Customers of an online shop, reading a notice on the shop's website. | Tell customers whether their order may be late, and why. |

### Curiosity task items (S10a)

All `status: "draft"`, written for this tool. CU-T1 answers checked on 2026-11-29 through web search results that quoted or summarised the listed sources; the sources were not opened directly (R-14).

#### CU-T1 Finding out

| ID | Pool | Domain | Question | Contested | Sources | Status |
|---|---|---|---|---|---|---|
| CU-T1-A01 | Form A | business | Why do so many prices end in .99? | No | <https://ideas.repec.org/a/oup/jconrs/v32y2005i1p54-64.html> | draft |
| CU-T1-A02 | Form A | business | Do companies that are first into a new market usually win? | Yes | <https://www.jstor.org/stable/3172825> <https://tuck.dartmouth.edu/news/articles/data-speaks-volumes-if-you-know-how-to-listen> | draft |
| CU-T1-A03 | Form A | business | Why do people value furniture they have built themselves? | No | <https://papers.ssrn.com/abstract=1777100> | draft |
| CU-T1-A04 | Form A | psychology | Do we remember unfinished tasks better than finished ones? | Yes | <https://doi.org/10.1057/s41599-025-05000-w> <https://en.wikipedia.org/wiki/Zeigarnik_effect> | draft |
| CU-T1-A05 | Form A | psychology | Is reading your notes again the best way to revise? | No | <https://pubmed.ncbi.nlm.nih.gov/16507066/> | draft |
| CU-T1-A06 | Form A | psychology | Do other people notice our mistakes and appearance as much as we think? | No | <https://www.kellogg.northwestern.edu/academics-research/research/detail/2000/the-spotlight-effect-in-social-judgment-an-egocentric-bias/> | draft |
| CU-T1-A07 | Form A | economics | Why do central banks raise interest rates when prices are rising quickly? | No | <https://www.bankofengland.co.uk/explainers/how-do-higher-interest-rates-help-to-lower-inflation> | draft |
| CU-T1-A08 | Form A | economics | Are shared resources, such as fishing grounds, always overused? | No | Hardin, G (no link) Ostrom, E (no link) <https://www.nobelprize.org/prizes/economic-sciences/2009/summary/> <https://www.econlib.org/library/Enc/bios/Ostrom.html> | draft |
| CU-T1-A09 | Form A | economics | Does raising the minimum wage reduce the number of jobs? | Yes | <https://www.nber.org/papers/w4509> <https://www.nber.org/papers/w5224> <https://www.nber.org/papers/w25434> | draft |
| CU-T1-A10 | Form A | politics | Why do parties in two-party elections often move towards the centre? | No | Black, D (no link) Downs, A (no link) <https://en.wikipedia.org/wiki/Median_voter_theorem> | draft |
| CU-T1-A11 | Form A | politics | Why do some countries have two main political parties while others have many? | No | <https://www.cambridge.org/core/journals/american-political-science-review/article/twoparty-system-and-duvergers-law-an-essay-on-the-history-of-political-science/3CA289C649AFCB8D4CC8F430FC292CC3> <https://en.wikipedia.org/wiki/Duverger%27s_law> | draft |
| CU-T1-A12 | Form A | politics | Why have established democracies rarely fought wars against each other? | Yes | Doyle, M (no link) <https://www.belfercenter.org/publication/flawed-logic-democratic-peace-theory> <https://www.cambridge.org/core/journals/american-political-science-review/article/abs/three-pillars-of-the-liberal-peace/B704A7319ADFE0208E0B3D0FFB30A860> | draft |
| CU-T1-A13 | Form A | science | Why is the sky blue? | No | <https://spaceplace.nasa.gov/blue-sky/en/> <https://www.rmg.co.uk/stories/space-astronomy/why-sky-blue> | draft |
| CU-T1-A14 | Form A | history | Why are the letters on a keyboard in the order QWERTY? | Yes | David, P (no link) <https://personal.utdallas.edu/~liebowit/keys1.html> | draft |
| CU-T1-A15 | Form A | language | Why do so many languages have a word like "mama" for mother? | No | <https://hraf.yale.edu/documents/745> Jakobson, R (no link) <https://researchers.westernsydney.edu.au/en/publications/mama-and-papa-in-indigenous-australia/> | draft |
| CU-T1-A16 | Form A | health | Why does the body raise its temperature when we are ill? | No | <https://pmc.ncbi.nlm.nih.gov/articles/PMC4786079> | draft |
| CU-T1-B01 | Form B | business | Why might a shop offer a product that almost nobody buys? | No | <https://econpapers.repec.org/RePEc:oup:jconrs:v:9:y:1982:i:1:p:90-98> | draft |
| CU-T1-B02 | Form B | business | Do companies with more diverse leaders make more profit? | Yes | <https://econjwatch.org/articles/mckinsey-s-diversity-matters-delivers-wins-results-revisited> McKinsey & Company (2020) (no link) | draft |
| CU-T1-B03 | Form B | business | Why do brainstorming groups often produce fewer ideas than the same number of people working alone? | No | <https://www.uni-muenster.de/imperia/md/content/psyifp/aeechterhoff/wintersemester2011-12/seminarthemenfelderdersozialpsychologie/08_diehl_stoebe_productivityloss-brainstorming_jpsp1987.pdf> | draft |
| CU-T1-B04 | Form B | psychology | Can standing in a confident pose change your hormones? | Yes | <https://www.zne.uzh.ch/dam/jcr:e5fc4c3c-d50e-4aa9-96ab-4389e426d20d/Psychological%20Science-2015-Ranehill-0956797614553946.pdf> <https://faculty.haas.berkeley.edu/dana_carney/pdf_my%20position%20on%20power%20poses.pdf> <https://en.wikipedia.org/wiki/Power_posing> | draft |
| CU-T1-B05 | Form B | psychology | Can people do two tasks at once as well as one? | No | <https://pubmed.ncbi.nlm.nih.gov/12639695/> | draft |
| CU-T1-B06 | Form B | psychology | How much do other people's answers change what we say we see? | No | Asch, S (no link) <https://www.bps.org.uk/psychologist/line-between-conformity-and-resistance> | draft |
| CU-T1-B07 | Form B | economics | Why do people often want more to sell something than they would pay to buy it? | No | <https://ideas.repec.org/a/ucp/jpolec/v98y1990i6p1325-48.html> | draft |
| CU-T1-B08 | Form B | economics | Why can trade help a country that is better at producing everything? | No | Ricardo, D (no link) <https://en.wikipedia.org/wiki/Comparative_advantage> | draft |
| CU-T1-B09 | Form B | economics | Does more money make people happier? | Yes | Kahneman, D (no link) Killingsworth, M (no link) <https://doi.org/10.1073/pnas.2208661120> | draft |
| CU-T1-B10 | Form B | politics | Why do people vote when one vote almost never decides the result? | No | Downs, A (no link) <https://www.cambridge.org/core/journals/american-political-science-review/article/abs/theory-of-the-calculus-of-voting/F32A6F556750C8207E920CE9D0850A2E> | draft |
| CU-T1-B11 | Form B | politics | Why do organisations that start out democratic often end up run by a small group? | No | <https://www.britannica.com/topic/Political-Parties-A-Sociological-Study-of-the-Oligarchical-Tendencies-of-Modern-Democracy> <https://en.wikipedia.org/wiki/Iron_law_of_oligarchy> | draft |
| CU-T1-B12 | Form B | politics | Do economic sanctions make governments change their policies? | Yes | <https://muse.jhu.edu/article/446841/summary> Hufbauer, G (no link) <https://www.belfercenter.org/publication/why-economic-sanctions-still-do-not-work> | draft |
| CU-T1-B13 | Form B | science | Why does ice float on water? | No | <https://www.usgs.gov/special-topics/water-science-school/science/water-density> <https://chem.libretexts.org/Bookshelves/Introductory_Chemistry/Introductory_Chemistry_(CK-12)/15%3A_Water/15.02%3A_Structure_of_Ice> | draft |
| CU-T1-B14 | Form B | history | Did the people of Easter Island (Rapa Nui) destroy their own society by cutting down the forests? | Yes | <https://www.binghamton.edu/news/story/3155/resilience-not-collapse-what-the-easter-island-myth-gets-wrong> <https://news.climate.columbia.edu/2024/06/21/study-challenges-popular-idea-that-easter-islanders-committed-ecocide> <https://www.scientificamerican.com/article/rethinking-easter-islands-historic-collapse/> Diamond, J (no link) | draft |
| CU-T1-B15 | Form B | language | Why can we sometimes nearly, but not quite, remember a word? | No | <https://bibbase.org/network/publication/brown-mcneill-thetipofthetonguephenomenon-1966> | draft |
| CU-T1-B16 | Form B | health | Why do onions make us cry? | No | <https://pubmed.ncbi.nlm.nih.gov/12384686/> | draft |
| CU-T1-P01 | Practice | science | Why do we have leap years? | No | <https://www.rmg.co.uk/stories/time/which-years-are-leap-years-can-you-have-leap-seconds> <https://www.scientificamerican.com/article/why-do-we-have-a-leap-year-anyway/> | draft |
| CU-T1-P02 | Practice | psychology | Are people less likely to help in an emergency when others are present? | No | <https://www.britannica.com/topic/bystander-effect> <https://eprints.lancs.ac.uk/id/eprint/3591/> | draft |
| CU-T1-P03 | Practice | science | How do honeybees tell each other where to find food? | No | <https://www.nobelprize.org/prizes/medicine/1973/press-release/> <https://www.nobelprize.org/uploads/2018/06/frisch-lecture.pdf> | draft |
| CU-T1-P04 | Practice | psychology | Can a random number change our estimates? | No | Tversky, A (no link) <https://en.wikipedia.org/wiki/Anchoring_effect> | draft |
| CU-T1-P05 | Practice | science | Why do we always see the same side of the Moon? | No | <https://science.nasa.gov/moon/tidal-locking/> <https://www.astronomy.com/science/why-does-the-same-side-of-the-moon-always-face-earth/> | draft |
| CU-T1-P06 | Practice | business | Why do phone networks and social media become more valuable as more people join? | No | <https://consortiuminfo.org/metalibrary/network-externalities-competition-and-compatibility/> | draft |

#### CU-T2 Asking questions

| ID | Pool | Kind | Title | Words | Status |
|---|---|---|---|---|---|
| CU-T2-A01 | Form A | scenario | Two cafes | 62 | draft |
| CU-T2-B01 | Form B | scenario | The late library | 61 | draft |
| CU-T2-A02 | Form A (S20) | scenario | The new bike racks | 67 | draft |
| CU-T2-B02 | Form B (S20) | scenario | The bread table | 67 | draft |
| CU-T2-P01 | Practice | picture | A market at sunrise | 56 | draft |
| CU-T2-P02 | Practice | scenario | Fridays at the office | 45 | draft |

### Collaboration task items (S10b)

All `status: "draft"`, written for this tool. CO-T1 keys are all `PLACEHOLDER: expert key` until the expert panel supplies them (D-4, R-16).

#### CO-T1 Team situations

| ID | Pool | Facet | Setting | Situation (first sentence) | Key | Status |
|---|---|---|---|---|---|---|
| CO-T1-A01 | Form A | CO1 | hult | Your project team has five members from four countries. | PLACEHOLDER: expert key | draft |
| CO-T1-A02 | Form A | CO1 | generic | Your team is planning a survey for a group assignment. | PLACEHOLDER: expert key | draft |
| CO-T1-A03 | Form A | CO1 | hult | Your team is choosing between two companies to study for a case project. | PLACEHOLDER: expert key | draft |
| CO-T1-A04 | Form A | CO2 | generic | At the first meeting for a six-week group project, everyone agrees that the topic is interesting. | PLACEHOLDER: expert key | draft |
| CO-T1-A05 | Form A | CO2 | hult | Your team works online because its members live in three time zones. | PLACEHOLDER: expert key | draft |
| CO-T1-A06 | Form A | CO2 | generic | You agreed to finish your part of the group report by Friday. | PLACEHOLDER: expert key | draft |
| CO-T1-A07 | Form A | CO2 | hult | Your team divided the work for a presentation. | PLACEHOLDER: expert key | draft |
| CO-T1-A08 | Form A | CO3 | generic | In a team meeting, the group is about to agree on a plan for its project. | PLACEHOLDER: expert key | draft |
| CO-T1-A09 | Form A | CO3 | hult | In meetings, a teammate often makes jokes about the accents of other team members. | PLACEHOLDER: expert key | draft |
| CO-T1-A10 | Form A | CO3 | generic | After a long discussion, the team agreed to use a design that you did not prefer. | PLACEHOLDER: expert key | draft |
| CO-T1-B01 | Form B | CO1 | hult | In your multicultural project team, decisions are usually made quickly by the members who speak first. | PLACEHOLDER: expert key | draft |
| CO-T1-B02 | Form B | CO1 | generic | Your team is writing a report that uses figures from a government website. | PLACEHOLDER: expert key | draft |
| CO-T1-B03 | Form B | CO1 | hult | Your team is planning a marketing campaign for students in another country. | PLACEHOLDER: expert key | draft |
| CO-T1-B04 | Form B | CO2 | generic | Your team has a group presentation in three weeks. | PLACEHOLDER: expert key | draft |
| CO-T1-B05 | Form B | CO2 | hult | In your team, two members have part-time jobs and one lives an hour from the campus. | PLACEHOLDER: expert key | draft |
| CO-T1-B06 | Form B | CO2 | generic | You promised to collect the data for your team's project by Monday. | PLACEHOLDER: expert key | draft |
| CO-T1-B07 | Form B | CO2 | hult | Your team divided the sections of a group essay. | PLACEHOLDER: expert key | draft |
| CO-T1-B08 | Form B | CO3 | generic | Your team is choosing a research question. | PLACEHOLDER: expert key | draft |
| CO-T1-B09 | Form B | CO3 | hult | In meetings, one member often interrupts others, especially members who speak English as a second language, and finishes their sentences for them. | PLACEHOLDER: expert key | draft |
| CO-T1-B10 | Form B | CO3 | generic | Two days after the team chose a structure for its report that you did not prefer, a teammate who also disagreed suggests that the two of you write your sections in your preferred structure anyway. | PLACEHOLDER: expert key | draft |
| CO-T1-P01 | Practice | CO1 | generic | You were the only member of your team at a lecture where the lecturer changed the length allowed for the group report. | PLACEHOLDER: expert key | draft |
| CO-T1-P02 | Practice | CO2 | hult | A teammate has not answered the team's messages for a week. | PLACEHOLDER: expert key | draft |
| CO-T1-P03 | Practice | CO3 | generic | A teammate shares a draft of their section. | PLACEHOLDER: expert key | draft |

#### CO-T2 Team decision

| ID | Pool | Title | Teammates | Common facts | Unshared facts | Best option (all facts, equal weights) | Status |
|---|---|---|---|---|---|---|---|
| CO-T2-A01 | Form A | Choosing a client | 3 | 9 | 12 | The food bank | draft |
| CO-T2-B01 | Form B | Choosing a venue | 3 | 9 | 12 | The community centre | draft |
| CO-T2-A02 | Form A (S20) | Choosing a fundraising event | 3 | 9 | 12 | The bake sale | draft |
| CO-T2-B02 | Form B (S20) | Choosing a way to share the work | 3 | 9 | 12 | A shared online document | draft |
| CO-T2-P01 | Practice | Choosing a meeting time | 2 | 7 | 6 | Wednesday, 4 p.m., in the student cafe | draft |
