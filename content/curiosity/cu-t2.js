// Question-generation items for Curiosity (CU-T2, facet CU2; docs/CONSTRUCTS.md section 2). DRAFT.
//
// One short stimulus per item: an everyday situation, or a description of a picture, that leaves
// something unexplained. The student has 2 minutes per situation (D-89; 3 minutes for the single
// situation of S10a to S19) to write as many questions about it as they can, one per line. Each question is classified by the rule set in
// src/skills/curiosity/questions-score.js (docs/SCORING.md, Curiosity tasks) as explanatory
// (why, how, what if) or factual (who, what, when, where), or as unscorable.
//
// The situations are invented for this task and say so on screen ("an invented situation"); they
// contain no claims about the world that need a source. Each is written so that both factual
// questions ("When did the second cafe open?") and explanatory questions ("Why did lower prices
// not bring more customers?") are natural, and none hints at which kind is wanted.
//
// Item fields (src/skills/curiosity/questions.js; docs/ITEM-BANK.md):
//   kind      "scenario" or "picture" (a picture described in words; no image is shown)
//   title     a short name shown as the eyebrow
//   stimulus  the text, at most 80 words
//
// Forms A and B are parallel: two scenarios each (S20, audit/PSYCHOMETRIC-REVIEW.md P-3; before
// S20 one each), shown in an order drawn from the sitting's seed. Every scenario is of similar
// length and describes a small change in an everyday place with an unexpected result:
//   A01 / B01  a cafe that cut its prices / a library that opened late
//   A02 / B02  new bike racks that stay empty / bread moved to the front of a shop (S20)
// This is the author's judgement, to be checked in the pilot (docs/OPEN-DECISIONS.md R-13, R-34).
// The practice pool has one scenario and one picture.

const item = (id, kind, title, stimulus) => ({ id, status: 'draft', kind, title, stimulus });

export const formA = [
  item('CU-T2-A01', 'scenario', 'Two cafes',
    'A small cafe near a university is full every morning but almost empty every afternoon. Last month the owner cut afternoon prices by half. The number of afternoon customers did not change. In the same month, a second cafe opened across the road. It is busy in the afternoon and quiet in the morning. Its prices are higher than the first cafe\'s.'),
  item('CU-T2-A02', 'scenario', 'The new bike racks',
    'A university put up new bike racks next to its main entrance, with space for 200 bikes. Three months later, most of the new racks are still empty. Many students lock their bikes to a fence by the car park instead, where there are no racks. More students cycle to the university this year than last year. The old racks behind the library are full every day.'),
];

export const formB = [
  item('CU-T2-B01', 'scenario', 'The late library',
    'A city library started opening until midnight. In the first month, the number of visitors after 8 p.m. doubled, but the number of books borrowed fell. Most of the late visitors were students, and many sat in groups near the windows. The quiet study room upstairs, which is open at the same hours, stayed half empty. Staff had expected the opposite.'),
  item('CU-T2-B02', 'scenario', 'The bread table',
    'A small supermarket moved its fresh bread from the back of the shop to a table by the entrance. In the next month, it sold less bread than before. It sold more of the cakes, which stayed at the back. Customers spent less time in the shop on average. Staff noticed that more people came in at lunchtime, and that the queue at the till was shorter.'),
];

export const practice = [
  item('CU-T2-P01', 'picture', 'A market at sunrise',
    'A photograph shows a street market at sunrise. One fruit stall has a long queue. The stalls on either side sell similar fruit at the same prices, and they have no customers. The seller at the busy stall is not serving anyone: she is writing in a notebook, while a child hands fruit to the customers.'),
  item('CU-T2-P02', 'scenario', 'Fridays at the office',
    'A company told its staff that they could work from home every Friday. Six months later, most of the staff still come to the office on Fridays. On other days, more of them work from home than before. The company has not changed anything else.'),
];
