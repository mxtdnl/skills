// Problem-finding items for Creativity (CR-T2, facet CR4, with CR1 to CR3; docs/CONSTRUCTS.md
// section 4). DRAFT.
//
// One everyday student situation per item: "What problems might a student face when ...?" Forms A
// and B each have two fixed situations (S20, audit/PSYCHOMETRIC-REVIEW.md P-3; before S20 one
// each), shown one after the other in an order drawn from the sitting's seed, with 2 minutes each
// (D-89). They were chosen in pairs, one per form, to be similar in familiarity for
// undergraduates: common in the first years of study, and needing no specialist knowledge.
//   A01 / B01  sharing a flat for the first time / a part-time job while studying: life
//              outside class
//   A02 / B02  preparing for the first exams / a term of classes online (S20): study itself
// This is the author's judgement, to be checked in the pilot (docs/OPEN-DECISIONS.md R-9, R-10, R-32, R-33).
// The practice pool uses another situation.
//
// Item fields (src/skills/creativity/ideas.js, ideas-score.js; docs/ITEM-BANK.md):
//   kind         "problems"
//   situation    completes "What problems might a student face when ...?"
//   objectWords  words that only restate the situation; they count towards the two-word minimum
//                but do not by themselves make a problem
//   categories   kinds of problem, written for this tool, as in content/creativity/cr-t1.js
//                (no "Other" category; practice items have hints)
//   norms        the provisional frequency table, from content/creativity/problem-norms.js
//
// Forms A and B are parallel, pair by pair: 12 categories each; tables of similar size and band
// mix (checked by tests/creativity.test.mjs).

import { PROBLEM_NORMS } from './problem-norms.js';

const cat = (id, label, keywords, hint = null) => ({ id, label, keywords: keywords.split('|'), ...(hint ? { hint } : {}) });
const item = (id, situation, objectWords, categories) => ({
  id, status: 'draft', kind: 'problems', situation, objectWords, categories, norms: PROBLEM_NORMS[id],
});

export const formA = [
  item('CR-T2-A01', 'they share a flat (an apartment) with other students for the first time', ['student', 'students', 'flat', 'flats', 'apartment', 'share', 'sharing', 'flatmate', 'flatmates', 'roommate', 'roommates', 'housemate', 'housemates', 'problem', 'problems'], [
    cat('money', 'Money and bills', 'money|bill|bills|rent|pay|cost|costs|expensive|afford|deposit|split|debt|owe|budget'),
    cat('chores', 'Cleaning and chores', 'clean|cleaning|dirty|mess|messy|dishes|rubbish|bin|trash|chores|tidy|vacuum|housework'),
    cat('noise', 'Noise and sleep', 'noise|noisy|loud|music|sleep|party|parties|night|quiet|wake'),
    cat('privacy', 'Privacy, space and guests', 'privacy|private|space|room|alone|personal|guest|guests|visitor|visitors|bathroom|queue'),
    cat('food', 'Food and the kitchen', 'food|fridge|kitchen|cook|cooking|eat|groceries|shopping|diet|vegetarian|halal|smell'),
    cat('conflict', 'Getting on with each other', 'argue|argument|conflict|disagree|fight|tension|personality|rude|annoying|communicate|communication|trust|respect'),
    cat('rules', 'Rules, contracts and the landlord', 'landlord|contract|lease|tenancy|rules|rota|repairs|broken|maintenance|agent|agreement'),
    cat('safety', 'Safety and security', 'safety|safe|security|lock|locked|key|keys|theft|stolen|burglary|fire|alarm|strangers'),
    cat('study', 'Studying and concentration', 'study|studying|concentrate|concentration|focus|exam|exams|homework|assignment|desk|distract|distraction'),
    cat('wellbeing', 'Health and wellbeing', 'ill|illness|sick|germs|health|stress|stressed|anxiety|lonely|loneliness|homesick|tired|isolated'),
    cat('culture', 'Different habits and cultures', 'culture|cultural|language|religion|religious|habits|habit|background|customs|lifestyle|smoking|routine'),
    cat('utilities', 'Internet, heating and shared equipment', 'wifi|internet|heating|heat|hot water|shower|electricity|energy|washing machine|laundry|appliances'),
  ]),
  // S20: the second situation of form A.
  item('CR-T2-A02', 'they prepare for their first exams at university', ['student', 'students', 'exam', 'exams', 'prepare', 'preparing', 'first', 'university', 'problem', 'problems'], [
    cat('time', 'Time and planning', 'time|plan|planning|timetable|schedule|deadline|procrastinate|last minute|prioritise|clash'),
    cat('content', 'Understanding the material', 'understand|difficult|hard|topics|material|lectures|notes|confused|syllabus|content'),
    cat('methods', 'How to revise', 'revise|revision|method|methods|memorise|memory|cram|flashcards|past papers|techniques'),
    cat('format', 'Not knowing what to expect', 'format|questions|marking|criteria|expect|style|rules|essay|multiple choice|cheating'),
    cat('health', 'Sleep, stress and health', 'sleep|tired|stress|anxiety|anxious|panic|ill|sick|health|eat|nervous|homesick'),
    cat('place', 'A place to study', 'library|quiet|noise|noisy|desk|space|crowded|temperature|heating|home'),
    cat('distraction', 'Distractions', 'phone|social media|distracted|distraction|games|friends|party|parties|television|focus'),
    cat('language', 'Language', 'language|english|vocabulary|translate|writing|spelling|grammar|words|second language'),
    cat('help', 'Getting help', 'help|tutor|teacher|lecturer|ask|support|office hours|advice|study group|classmates'),
    cat('money', 'Money and work', 'money|job|work|shift|shifts|pay|afford|books|textbook|printing'),
    cat('day', 'On the day', 'day|room|venue|late|travel|calculator|pen|alarm|oversleep|handwriting'),
    cat('pressure', 'Expectations and results', 'fail|failing|results|marks|parents|family|expectations|scholarship|compare|visa'),
  ]),
];

export const formB = [
  item('CR-T2-B01', 'they start a part-time job while studying full time', ['student', 'students', 'job', 'jobs', 'problem', 'problems'], [
    cat('time', 'Time and balance', 'busy|hours|balance|juggle|deadline|deadlines|behind|overload|manage|late'),
    cat('study', 'Studies and grades', 'study|grades|marks|exam|exams|assignment|assignments|lectures|classes|attendance|fail|homework|coursework|revise'),
    cat('health', 'Health, sleep and stress', 'tired|sleep|exhausted|stress|stressed|burnout|health|ill|sick|anxiety|eat|energy'),
    cat('money', 'Pay and money', 'pay|paid|wage|wages|salary|money|tax|underpaid|payslip|bank|grant|loan'),
    cat('rights', 'Contracts, rights and rules', 'contract|rights|visa|permit|legal|law|illegal|rules|unfair|overtime|breaks|holiday|fired|exploit'),
    cat('people', 'Managers and colleagues', 'manager|boss|supervisor|colleague|colleagues|coworker|team|bully|bullying|harassment|staff|employer'),
    cat('work', 'Customers and the work itself', 'customer|customers|rude|complaints|boring|repetitive|mistakes|training|skills|experience|language'),
    cat('travel', 'Travel and getting there', 'travel|commute|commuting|transport|bus|train|far|distance|walk|home'),
    cat('social', 'Friends, family and social life', 'friends|friend|social|socialise|party|parties|events|clubs|societies|family|relationship|lonely|fun'),
    cat('shifts', 'Shifts and rotas', 'shift|shifts|rota|roster|weekend|weekends|night|evening|cancelled|notice|swap|unpredictable|schedule'),
    cat('safety', 'Safety at work', 'safety|safe|injury|injured|accident|dangerous|hazard|hurt|unsafe|heavy|standing'),
    cat('future', 'Career and the future', 'career|cv|resume|future|degree|graduate|motivation|quit|priorities|internship|placement'),
  ]),
  // S20: the second situation of form B, parallel to CR-T2-A02.
  item('CR-T2-B02', 'they take all their classes online for a term', ['student', 'students', 'class', 'classes', 'online', 'term', 'take', 'problem', 'problems'], [
    cat('tech', 'Internet and equipment', 'internet|wifi|connection|laptop|computer|camera|microphone|software|battery|platform'),
    cat('focus', 'Concentration and distraction', 'focus|concentrate|concentration|distract|distracted|distraction|phone|social media|bored|attention'),
    cat('motivation', 'Motivation and routine', 'motivation|motivated|lazy|routine|bed|procrastinate|skip|discipline|structure|habit'),
    cat('lonely', 'Loneliness and friends', 'lonely|loneliness|isolated|alone|friends|social|meet|people|classmates|belonging'),
    cat('home', 'Space at home', 'home|room|space|desk|noise|noisy|family|flatmates|privacy|quiet|bedroom'),
    cat('teaching', 'Teaching and learning', 'understand|questions|ask|teacher|lecturer|tutor|feedback|explain|interaction|learn'),
    cat('health', 'Health and screens', 'eyes|screen|headache|back|posture|sitting|exercise|sleep|tired|health|stress'),
    cat('time', 'Time zones and schedules', 'time zone|timezone|schedule|night|early|late|recorded|deadline|calendar|dates'),
    cat('group', 'Group work', 'group|team|project|teammates|cooperate|presentation|members|together'),
    cat('exams', 'Exams and cheating', 'exam|exams|test|tests|cheat|cheating|assessment|proctoring|marks|grades'),
    cat('money', 'Costs', 'money|cost|costs|electricity|data|bill|bills|afford|buy|expensive'),
    cat('future', 'Experience and the future', 'experience|network|networking|career|internship|campus|clubs|societies|future|visa'),
  ]),
];

export const practice = [
  item('CR-T2-P01', 'they organise a weekend trip with friends on a small budget', ['student', 'students', 'trip', 'weekend', 'friends', 'organise', 'small', 'problem', 'problems'], [
    cat('money', 'Money and costs', 'money|budget|expensive|cost|costs|afford|price|split|owe|pay',
      'Money is the obvious one. What could go wrong with sharing costs?'),
    cat('transport', 'Getting there', 'transport|train|bus|car|drive|flight|travel|tickets|late|miss',
      'How will everyone get there and back, and what could go wrong?'),
    cat('stay', 'Somewhere to stay', 'accommodation|hostel|hotel|stay|room|booking|book|camp|sleep|beds',
      'Where will they sleep? Think about booking, rooms and sharing.'),
    cat('planning', 'Dates and plans', 'date|dates|when|day|free|available|schedule|cancel|plan|plans|deadline|exam',
      'What could get in the way of the dates and the plan?'),
    cat('group', 'Group decisions', 'agree|decide|decision|choose|disagree|argue|argument|leader|organise|fair|responsible',
      'Who decides, and what happens when friends want different things?'),
    cat('food', 'Food', 'food|eat|eating|meals|restaurant|cook|cooking|diet|vegetarian|allergy',
      'What will they eat, and does everyone eat the same things?'),
    cat('weather', 'Weather and the unexpected', 'weather|rain|storm|cold|snow|heat|closed|strike',
      'What outside events could spoil the trip?'),
    cat('safety', 'Safety and belongings', 'lost|safety|safe|danger|dangerous|stolen|theft|phone|wallet|night',
      'What could go wrong with safety or belongings?'),
    cat('health', 'Health and insurance', 'ill|sick|injury|hurt|medicine|insurance|tired',
      'What if someone is ill or hurt while away?'),
    cat('documents', 'Documents and borders', 'passport|visa|id|identity|documents|border',
      'Do all the friends have the papers they need? Not everyone holds the same passport.'),
  ]),
];
