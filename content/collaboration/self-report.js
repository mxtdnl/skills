// Self-report items for Collaboration (CO-SR, docs/CONSTRUCTS.md section 1). DRAFT.
//
// Item fields for the self-report (src/skills/common/self-report.js; docs/ITEM-BANK.md):
//   facet          facet code from docs/CONSTRUCTS.md
//   keying         "+" (agreeing means more of the facet) or "-" (agreeing means less; reversed in scoring)
//   scale          "frequency" for a behaviour statement that reads correctly with Never to Always,
//                  "agreement" otherwise (S18, D-72). Which scale a student sees is set per
//                  participant (responseScale, src/skills/common/self-report-score.js): on the
//                  agreement arm every item uses the agreement scale; on the frequency arm items
//                  marked "frequency" use the frequency scale and the rest keep the agreement scale
//   text           the statement (plain text, rendered with textContent)
//   source         { type: 'new' } for an item written for this tool, or
//                  { type: "ipip", code, scale, key, original } for an IPIP item (public domain), where
//                  original is the IPIP wording exactly and text adds only "I" and the matching verb form
//   retrospective  true for the end-of-programme "Looking back" items (asked only in programme
//                  sittings whose code ends in E; scored separately, never part of the skill score)
//   retired        true for an item replaced in a revision (S18, R-24), with replacedBy (the new
//                  item's ID). Retired items are never shown; they stay here so that records
//                  answered on them can still be rescored (docs/ITEM-BANK.md, Retired items). A
//                  retired ID is never reused
//
// Every item is status "draft" until reviewed by Hult staff. The items were written as two parallel
// sets, A and B (the same facets with the same number of items each); since D-1 (decided
// 2026-12-17) both forms show every item of both sets, so that self-reported change is not mixed
// with a difference between forms. A self-report has no practice pool.
//
// S18 (R-24, audit/PSYCHOMETRIC-REVIEW.md section 2): each flagged item is revised under a new ID
// (the revision takes the old item's place in its set) or kept with a KEEP note giving the reason.

const NEW = Object.freeze({ type: 'new' });
const F = 'frequency';
const G = 'agreement';
const item = (id, facet, keying, scale, text, source = NEW) => ({ id, status: 'draft', facet, keying, scale, text, source });
const retire = (id, facet, keying, text, replacedBy, source = NEW) => ({ id, status: 'draft', facet, keying, scale: G, text, source, retired: true, replacedBy });
const retro = (id, facet, text) => ({ id, status: 'draft', facet, keying: '+', scale: G, text, source: NEW, retrospective: true });
// D-57 (decided 2026-12-17): the shorter stem suggested by the fairness review. "Looking back" is
// left to the screen's introduction. The items have new IDs; the earlier wording's IDs are retired.
const STEM = 'At the start of the programme, I was good at ';

export const setA = [
  item('CO-SR-A01', 'CO1', '+', F, 'In a group, I share information that the others may not have.'),
  item('CO-SR-A02', 'CO1', '+', F, 'Before my group makes a decision, I ask the quieter members for their view.'),
  item('CO-SR-A03', 'CO1', '-', F, 'In group discussions, I talk mainly about things that everyone already knows.'),
  item('CO-SR-A04', 'CO2', '+', F, 'I help my group agree who will do each task.'),
  item('CO-SR-A05', 'CO2', '-', F, 'I wait for other people to organise our group work.'),
  item('CO-SR-A06', 'CO2', '-', F, 'I finish my part of group work after the deadline that the group agreed.'),
  // S18: revises CO-SR-A07 (double-barrelled: said so and gave a reason). Raising the disagreement only.
  item('CO-SR-A10', 'CO3', '+', F, 'I say openly when I disagree with my group\'s plan.'),
  // KEEP (S18, R-24): one behaviour (voice), low pole without a negation word. The review's concern
  // is the CO3 facet as a whole (voice and accepting decisions, with CO-SR-B07), not this wording;
  // docs/CONSTRUCTS.md defines CO3 to include both. Whether CO3 splits is a pilot question (IR rules).
  item('CO-SR-A08', 'CO3', '-', F, 'I keep my concerns about my group\'s plan to myself.'),
  item('CO-SR-A09', 'CO3', '+', F, 'I give teammates specific feedback about their work.'),
];

export const setB = [
  item('CO-SR-B01', 'CO1', '+', F, 'When I know something useful for a group task, I tell the group without being asked.'),
  // KEEP (S18, R-24): docs/CONSTRUCTS.md places this behaviour in CO1 ("Accepts the first proposal
  // before everyone has contributed"), because making sure every member is heard is part of CO1.
  // Moving it would change the construct, which needs the owner's sign-off, not an item revision.
  item('CO-SR-B02', 'CO1', '-', F, 'I accept the first idea in a group discussion before everyone has spoken.'),
  item('CO-SR-B03', 'CO1', '-', G, 'In group work, I rarely ask other members what they know.'),
  item('CO-SR-B04', 'CO2', '+', F, 'I check our group\'s progress against the deadlines we agreed.'),
  // S18: revises CO-SR-B05 (conditional premise: a student who always finishes on time had no answer).
  item('CO-SR-B10', 'CO2', '+', F, 'I keep my group up to date on the progress of my part of the work.'),
  // S18: revises CO-SR-B06 (two behaviours, "without", and a valence that differs between cultures).
  // Following through on one's share (CO2), observable by the student.
  item('CO-SR-B11', 'CO2', '-', F, 'I miss meetings that my group has arranged.'),
  // KEEP (S18, R-24): docs/CONSTRUCTS.md defines CO3 to include supporting a decision once it is made
  // ("keeps reopening decisions after they are made"). The review expects CO3 to split into voice and
  // acceptance; that is an empirical question for the pilot, and removing the item would narrow CO3
  // without the owner's sign-off.
  item('CO-SR-B07', 'CO3', '-', F, 'After my group makes a decision, I keep arguing against it.'),
  item('CO-SR-B08', 'CO3', '+', F, 'I raise concerns about my group\'s direction early in a project.'),
  item('CO-SR-B09', 'CO3', '-', F, 'When a teammate\'s work has a problem, I say nothing to them about it.'),
];

/**
 * Both forms show every item (D-1, decided 2026-12-17): set A then set B, grouped into one screen
 * per facet by the component. `sameForms` tells validateContent that the two forms are meant to
 * be identical. Item IDs keep their A and B letters, which now name the set, not the form.
 */
export const sameForms = true;
export const formA = Object.freeze([...setA, ...setB]);
export const formB = formA;

export const practice = [];

/**
 * Retired items (S18, R-24): never shown; kept so that records answered on them can still be
 * rescored. Each was shown on the agreement scale.
 */
export const retired = [
  retire('CO-SR-A07', 'CO3', '+', 'If I disagree with my group\'s plan, I say so and give my reason.', 'CO-SR-A10'),
  retire('CO-SR-B05', 'CO2', '+', 'If I cannot finish my part on time, I warn the group early.', 'CO-SR-B10'),
  retire('CO-SR-B06', 'CO2', '-', 'When a teammate\'s work is weak, I redo it myself without telling them.', 'CO-SR-B11'),
];

/** End-of-programme retrospective items, one per facet (audit D-5). */
export const retrospective = [
  retro('CO-SR-R04', 'CO1', STEM + 'sharing information with my group and asking for theirs.'),
  retro('CO-SR-R05', 'CO2', STEM + 'organising group work and doing my share on time.'),
  retro('CO-SR-R06', 'CO3', STEM + 'raising disagreements and giving feedback in a group.'),
];
