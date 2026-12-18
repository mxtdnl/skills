// Self-report items for Creativity (CR-SR, docs/CONSTRUCTS.md section 4). DRAFT.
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

const VIA_ORI = 'IPIP scale for VIA-IS Originality/Creativity [Ori] (key: ipip.ori.org/newVIAKey.htm)';

export const setA = [
  item('CR-SR-A01', 'CR1', '+', F, 'When I look for ideas, I keep going after the obvious ones.'),
  // S18: revises CR-SR-A02 ("quickly" needed a comparison the student has no basis for).
  item('CR-SR-A09', 'CR1', '-', F, 'When I brainstorm, I stop after my first two or three ideas.'),
  item('CR-SR-A03', 'CR2', '+', F, 'I come up with very different kinds of solution to the same problem.'),
  item('CR-SR-A04', 'CR2', '-', G, 'My ideas for a problem are usually variations of one idea.'),
  item('CR-SR-A05', 'CR3', '+', G, 'I am an original thinker.',
    { type: 'ipip', code: 'V226', scale: VIA_ORI, key: '+', original: 'Am an original thinker.' }),
  // S18: revises CR-SR-A06 (needed knowledge of other people's ideas).
  item('CR-SR-A10', 'CR3', '-', F, 'For a new problem, I reuse a solution that I have seen before.'),
  item('CR-SR-A07', 'CR4', '+', F, 'I notice problems that other people overlook.'),
  // S18: revises CR-SR-A08 (working on given problems is expected in many settings, so a low score
  // could reflect the setting). Starting on a solution before exploring the problem (CR4).
  item('CR-SR-A11', 'CR4', '-', F, 'I start on a solution as soon as someone gives me a task.'),
];

export const setB = [
  // S18: revises CR-SR-B01 ("many ideas in a short time" needed a comparison).
  item('CR-SR-B09', 'CR1', '+', F, 'When I brainstorm, I write down every idea before I judge any of them.'),
  // S18: revises CR-SR-B02 ("find it hard to think of more" needed a comparison).
  item('CR-SR-B10', 'CR1', '-', F, 'I choose the first workable idea that I think of.'),
  item('CR-SR-B03', 'CR2', '+', F, 'When I am stuck, I look at the problem from a different angle.'),
  item('CR-SR-B04', 'CR2', '-', F, 'I stay with one way of seeing a problem.'),
  item('CR-SR-B05', 'CR3', '+', F, 'I combine ideas from unrelated areas.'),
  // S18: revises CR-SR-B06 (needed knowledge of other people's ideas). Dropping an idea because it is
  // unusual, which a student can notice.
  item('CR-SR-B11', 'CR3', '-', F, 'When an idea of mine seems unusual, I drop it.'),
  // S18: revises CR-SR-B07 (abstract wording, likely to be read in different ways).
  item('CR-SR-B12', 'CR4', '+', F, 'When a task is unclear, I write down the exact question that I need to answer.'),
  item('CR-SR-B08', 'CR4', '-', F, 'I wait for someone else to say what the problem is.'),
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
  retire('CR-SR-A02', 'CR1', '-', 'I run out of ideas quickly.', 'CR-SR-A09'),
  retire('CR-SR-A06', 'CR3', '-', 'My ideas are usually the same as most people\'s first ideas.', 'CR-SR-A10'),
  retire('CR-SR-A08', 'CR4', '-', 'I work only on the problems that I am given.', 'CR-SR-A11'),
  retire('CR-SR-B01', 'CR1', '+', 'I can produce many ideas in a short time.', 'CR-SR-B09'),
  retire('CR-SR-B02', 'CR1', '-', 'After my first few ideas, I find it hard to think of more.', 'CR-SR-B10'),
  retire('CR-SR-B06', 'CR3', '-', 'I find it hard to think of ideas that are new to other people.', 'CR-SR-B11'),
  retire('CR-SR-B07', 'CR4', '+', 'I turn a vague situation into a specific problem that I can work on.', 'CR-SR-B12'),
];

/** End-of-programme retrospective items, one per facet (audit D-5). */
export const retrospective = [
  retro('CR-SR-R05', 'CR1', STEM + 'producing many ideas.'),
  retro('CR-SR-R06', 'CR2', STEM + 'producing different kinds of idea.'),
  retro('CR-SR-R07', 'CR3', STEM + 'producing ideas that few other people think of.'),
  retro('CR-SR-R08', 'CR4', STEM + 'spotting problems that nobody has stated.'),
];
