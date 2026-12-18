// Self-report items for Communication (CM-SR, docs/CONSTRUCTS.md section 5). Written
// communication only (CM-X1 spoken items are not part of this version). DRAFT.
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
  item('CM-SR-A01', 'CM1', '+', F, 'In my emails, I state the main point in the first sentence.'),
  // S18: revises CM-SR-A02 (a very specific habit: a likely floor, and the item taught the habit).
  item('CM-SR-A10', 'CM1', '+', F, 'Before I send an important message, I reread it to check that it is clear.'),
  item('CM-SR-A03', 'CM1', '-', F, 'In my writing, the main point comes after a lot of background.'),
  item('CM-SR-A04', 'CM2', '+', F, 'I use plain words when I write for someone outside my subject.'),
  item('CM-SR-A05', 'CM2', '-', G, 'I write in the same way for every reader.'),
  // S18: revises CM-SR-A06 (mixing registers often goes unnoticed by the writer). A concrete register
  // slip that a student can see in their own messages.
  item('CM-SR-A11', 'CM2', '-', F, 'I use short forms from text messages, such as "u" or "thx", in formal emails.'),
  item('CM-SR-A07', 'CM3', '+', F, 'When I give a conclusion in writing, I explain why it follows from the facts.'),
  item('CM-SR-A08', 'CM3', '-', F, 'I list facts in my writing without showing how they connect.'),
  item('CM-SR-A09', 'CM3', '+', F, 'I use linking words, such as "because" and "however", that match my logic.'),
];

export const setB = [
  item('CM-SR-B01', 'CM1', '+', F, 'I organise my writing so that the reader can find the main point quickly.'),
  // S18: revises CM-SR-B02 (depended on feedback received and on whether misunderstanding is put down
  // to language: likely DIF). A feature of the student's own writing instead.
  item('CM-SR-B10', 'CM1', '-', F, 'I put several points into one long sentence.'),
  item('CM-SR-B03', 'CM1', '-', G, 'Some of my sentences can be read in two different ways.'),
  item('CM-SR-B04', 'CM2', '+', F, 'I change the level of detail in my writing to suit the reader.'),
  // S18: revises CM-SR-B05 (near-tautology: a likely ceiling).
  item('CM-SR-B11', 'CM2', '+', F, 'Before I write, I find out what my reader already knows about the topic.'),
  item('CM-SR-B06', 'CM2', '-', F, 'I use specialist terms even when my reader is not a specialist.'),
  item('CM-SR-B07', 'CM3', '-', F, 'I give conclusions in my writing without giving reasons.'),
  item('CM-SR-B08', 'CM3', '+', F, 'In my writing, I show the steps from the facts to my conclusion.'),
  item('CM-SR-B09', 'CM3', '-', F, 'I leave the reader to work out why my conclusion follows.'),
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
  retire('CM-SR-A02', 'CM1', '+', 'I check that each "it" or "they" in my writing refers to only one thing.', 'CM-SR-A10'),
  retire('CM-SR-A06', 'CM2', '-', 'I mix formal and casual language in the same message.', 'CM-SR-A11'),
  retire('CM-SR-B02', 'CM1', '-', 'People often misunderstand what I mean in my written messages.', 'CM-SR-B10'),
  retire('CM-SR-B05', 'CM2', '+', 'I use a formal tone when I write to a formal reader.', 'CM-SR-B11'),
];

/** End-of-programme retrospective items, one per facet (audit D-5). */
export const retrospective = [
  retro('CM-SR-R04', 'CM1', STEM + 'making the main point of my writing clear.'),
  retro('CM-SR-R05', 'CM2', STEM + 'adapting my writing to the reader.'),
  retro('CM-SR-R06', 'CM3', STEM + 'explaining in writing the reasons behind my conclusions.'),
];
