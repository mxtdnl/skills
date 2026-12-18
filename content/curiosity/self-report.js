// Self-report items for Curiosity (CU-SR, docs/CONSTRUCTS.md section 2). DRAFT.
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

const NEO_O4 = 'IPIP scale for NEO-PI-R facet O4 Adventurousness (key: ipip.ori.org/newNEOFacetsKey.htm)';
const VIA_CUR = 'IPIP scale for VIA-IS Curiosity [Cur] (key: ipip.ori.org/newVIAKey.htm)';

export const setA = [
  item('CU-SR-A01', 'CU1', '+', F, 'When I notice a gap in what I know, I look for the answer.'),
  item('CU-SR-A02', 'CU1', '+', F, 'When a fact surprises me, I look for the explanation.'),
  item('CU-SR-A03', 'CU1', '-', G, 'I look for information only when a task requires it.'),
  item('CU-SR-A04', 'CU2', '+', F, 'When I learn about a new situation, I ask why it happens.'),
  // S18: revises CU-SR-A05 (long, an embedded contrast and reversed: a high reading load).
  item('CU-SR-A10', 'CU2', '-', G, 'When I ask about a new topic, I ask for facts more than for causes.'),
  item('CU-SR-A06', 'CU2', '-', F, 'I accept explanations without asking further questions.'),
  item('CU-SR-A07', 'CU3', '+', F, 'I choose to learn about subjects outside my field of study.'),
  item('CU-SR-A08', 'CU3', '-', G, 'I prefer to stick with things that I know.',
    { type: 'ipip', code: 'X30', scale: NEO_O4, key: '-', original: 'Prefer to stick with things that I know.' }),
  // S18: revises CU-SR-A09 (understanding views overlapped with CT2 and actively open-minded
  // thinking). Seeking out other views is the willingness that CU3 covers; judging them is CT2.
  item('CU-SR-A11', 'CU3', '+', F, 'I look for opinions that differ from my own.'),
];

export const setB = [
  item('CU-SR-B01', 'CU1', '+', F, 'I use my free time to find out about things I know little about.'),
  item('CU-SR-B02', 'CU1', '-', F, 'When something puzzles me, I move on without looking into it.'),
  // S18: revises CU-SR-B03 (stopping once there is enough for the task also describes efficient work).
  item('CU-SR-B10', 'CU1', '-', F, 'When a question occurs to me while I study, I let it go.'),
  item('CU-SR-B04', 'CU2', '+', F, 'I ask "what if" questions about new ideas.'),
  item('CU-SR-B05', 'CU2', '+', F, 'I ask questions that could change how I understand a topic.'),
  item('CU-SR-B06', 'CU2', '-', G, 'I rarely ask how or why something happens.'),
  item('CU-SR-B07', 'CU3', '-', G, 'I prefer to stay with subjects that I already know well.'),
  // S18: revises CU-SR-B08 (other countries and cultures: a likely ceiling in an international cohort,
  // and answers that depend on the student's own moves between countries). Unfamiliar methods (CU3).
  item('CU-SR-B11', 'CU3', '+', F, 'I try out ways of working that are new to me.'),
  // S18: revises CU-SR-B09 (dismissing a view is a judgement, overlapping CT2). Avoiding engagement
  // is the low pole of the willingness that CU3 covers.
  item('CU-SR-B12', 'CU3', '-', F, 'I avoid discussions about views that I disagree with.'),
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
  retire('CU-SR-A05', 'CU2', '-', 'Most of my questions are about facts, such as dates or names, rather than causes.', 'CU-SR-A10'),
  retire('CU-SR-A09', 'CU3', '+', 'I try to understand views that are different from my own.', 'CU-SR-A11'),
  retire('CU-SR-B03', 'CU1', '-', 'I stop looking for information as soon as I have enough for the task.', 'CU-SR-B10'),
  retire('CU-SR-B08', 'CU3', '+', 'I love to hear about other countries and cultures.', 'CU-SR-B11',
    { type: 'ipip', code: 'V330', scale: VIA_CUR, key: '+', original: 'Love to hear about other countries and cultures.' }),
  retire('CU-SR-B09', 'CU3', '-', 'When I hear an unfamiliar view, I dismiss it quickly.', 'CU-SR-B12'),
];

/** End-of-programme retrospective items, one per facet (audit D-5). */
export const retrospective = [
  retro('CU-SR-R04', 'CU1', STEM + 'finding out about things I did not know.'),
  retro('CU-SR-R05', 'CU2', STEM + 'asking why and how questions.'),
  retro('CU-SR-R06', 'CU3', STEM + 'exploring unfamiliar subjects and views.'),
];
