// Self-report items for Critical thinking (CT-SR, docs/CONSTRUCTS.md section 3). DRAFT.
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
  item('CT-SR-A01', 'CT1', '+', F, 'I look for cases that could prove a rule wrong.'),
  // S18: revises CT-SR-A02 (understanding it needed the proven-or-likely distinction that CT1 measures).
  item('CT-SR-A09', 'CT1', '-', F, 'I accept a conclusion because it seems likely to be true.'),
  item('CT-SR-A03', 'CT2', '+', F, 'I look for unstated assumptions in an argument.'),
  // S18: revises CT-SR-A04 (asked students to report their own myside bias, which people cannot see
  // in themselves). Judging a claim by its source instead of its evidence, which a student can notice.
  item('CT-SR-A10', 'CT2', '-', F, 'I accept a claim because an important person made it.'),
  item('CT-SR-A05', 'CT3', '+', F, 'I change my mind when I see better evidence.'),
  // S18: revises CT-SR-A06 (an overconfident person does not know it). Stating a guess as a fact,
  // which a student knows when they do it.
  item('CT-SR-A11', 'CT3', '-', F, 'I present my guesses as facts.'),
  item('CT-SR-A07', 'CT4', '+', F, 'Before I judge a single case, I ask how common that kind of case is.'),
  item('CT-SR-A08', 'CT4', '-', F, 'I draw general conclusions from one or two striking examples.'),
];

export const setB = [
  item('CT-SR-B01', 'CT1', '+', F, 'I check whether a conclusion follows necessarily from the facts given.'),
  item('CT-SR-B02', 'CT1', '-', F, 'To test a rule, I look only for examples that fit it.'),
  // S18: revises CT-SR-B03 (a demanding ideal, likely to be over-endorsed). A smaller step towards
  // stating a view fairly (docs/CONSTRUCTS.md, CT2).
  item('CT-SR-B09', 'CT2', '+', F, 'Before I criticise an argument, I summarise its main points.'),
  // S18: revises CT-SR-B04 (asked students to report their own myside bias). Deciding before reading
  // the reasons, which a student can notice.
  item('CT-SR-B10', 'CT2', '-', F, 'I decide whether I agree with an argument before I read its reasons.'),
  item('CT-SR-B05', 'CT3', '+', F, 'When new evidence arrives, I revise my conclusions.'),
  item('CT-SR-B06', 'CT3', '-', F, 'I defend my view even when new evidence goes against it.'),
  item('CT-SR-B07', 'CT4', '+', F, 'I am careful with results that come from a small group of people.'),
  item('CT-SR-B08', 'CT4', '-', F, 'I trust a survey result without asking how many people took part.'),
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
  retire('CT-SR-A02', 'CT1', '-', 'I treat a conclusion as proven when it seems likely.', 'CT-SR-A09'),
  retire('CT-SR-A04', 'CT2', '-', 'I accept an argument if its conclusion matches my own view.', 'CT-SR-A10'),
  retire('CT-SR-A06', 'CT3', '-', 'I am more confident in my answers than the evidence supports.', 'CT-SR-A11'),
  retire('CT-SR-B03', 'CT2', '+', 'Before I criticise a view, I state it in a way its supporters would accept.', 'CT-SR-B09'),
  retire('CT-SR-B04', 'CT2', '-', 'I am more critical of arguments I disagree with than of arguments I agree with.', 'CT-SR-B10'),
];

/** End-of-programme retrospective items, one per facet (audit D-5). */
export const retrospective = [
  retro('CT-SR-R05', 'CT1', STEM + 'working out what follows logically from information.'),
  retro('CT-SR-R06', 'CT2', STEM + 'judging the strength of an argument.'),
  retro('CT-SR-R07', 'CT3', STEM + 'matching my confidence to the evidence.'),
  retro('CT-SR-R08', 'CT4', STEM + 'reasoning with numbers, samples and chance.'),
];
