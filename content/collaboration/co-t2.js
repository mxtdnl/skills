// Hidden-profile team task for Collaboration (CO-T2, facet CO1; docs/CONSTRUCTS.md section 1). DRAFT.
//
// The student works with three scripted teammates (two in practice). The task says plainly that
// the teammates are not real people (audit F-1). The team must choose one of three options. Every
// member holds the common facts, and each member also holds facts that only they know. The
// teammates' unshared facts come out only when the student asks a teammate about an option
// (src/skills/collaboration/team-model.js); the teammates' opening lines mention common facts only.
//
// Hidden-profile structure (Stasser & Titus, 1985; construction rules adapted from the owner's
// hidden-profile-paradigm repository, checked by validateCase in team-model.js and by
// tests/collaboration.test.mjs):
//   - counting every fact as +1 (an advantage) or -1 (a disadvantage), one option is the unique
//     best on all the facts together;
//   - on the common facts alone, and on any one member's facts alone, a different option looks
//     best, so the best option can only be found by pooling unshared facts;
//   - every member holds the same number of facts;
//   - most decision-critical facts (advantages of the best option, disadvantages of the others)
//     are unshared.
// Equal weights are an assumption of the design (docs/OPEN-DECISIONS.md D-39): facts are written to
// be of similar importance, which reviewers should check (R-17).
//
// Item fields (docs/ITEM-BANK.md, Collaboration task item fields):
//   title, situation, goal       the task material
//   options    [{ id, label }]   three options, shown in this order
//   teammates  [{ id, name, role, opening }]  role says what the teammate looked into; opening is
//              their first line in the discussion (common facts only)
//   facts      [{ id, option, valence, text, heldBy }]  valence +1 or -1 (never shown); heldBy is
//              'all' (a common fact) or one member: 'you' or a teammate id
//
// Everything here is invented for the task and says so on screen; no fact is a claim about a real
// organisation or place.

const fact = (id, option, valence, heldBy, text) => ({ id, option, valence, heldBy, text });

export const formA = [
  {
    id: 'CO-T2-A01', status: 'draft',
    title: 'Choosing a client',
    situation: 'Your team of four is starting a 10-week consulting project for a course. The team must choose one of three local organisations as its client. A good client meets the team regularly, has real information the team can analyse, and has a problem that fits the course brief.',
    goal: 'Agree as a team on the best client.',
    options: [
      { id: 'bike', label: 'The bike-hire scheme' },
      { id: 'food', label: 'The food bank' },
      { id: 'lang', label: 'The language school' },
    ],
    teammates: [
      { id: 'amira', name: 'Amira', role: 'read the course handbook', opening: 'I think the bike-hire scheme is our best choice. Their problem fits the course brief.' },
      { id: 'ben', name: 'Ben', role: 'spoke to students who did this project last year', opening: 'I agree. Their manager answered our email within a day, which is a good sign.' },
      { id: 'chen', name: 'Chen', role: 'looked at the three organisations\' websites and offices', opening: 'Their office is close to the campus, too. The food bank is a long bus ride away.' },
    ],
    facts: [
      fact('c1', 'bike', 1, 'all', 'The bike-hire manager answered the team\'s first email within a day.'),
      fact('c2', 'bike', 1, 'all', 'The bike-hire office is a short walk from the campus.'),
      fact('c3', 'bike', 1, 'all', 'The bike-hire scheme wants help with a marketing problem, which fits the course brief.'),
      fact('c4', 'food', 1, 'all', 'The food bank sent a clear one-page description of what it needs.'),
      fact('c5', 'food', -1, 'all', 'The food bank\'s office is a 40-minute bus ride from the campus.'),
      fact('c6', 'food', -1, 'all', 'The food bank has never worked with students before.'),
      fact('c7', 'lang', 1, 'all', 'The language school offered to pay the team\'s travel costs.'),
      fact('c8', 'lang', 1, 'all', 'The language school\'s director teaches an evening class at the university.'),
      fact('c9', 'lang', -1, 'all', 'The language school wants the final report two weeks before the course deadline.'),
      fact('u1', 'food', 1, 'you', 'The food bank keeps three years of records on visitors and donations, and will share them with the team.'),
      fact('u2', 'bike', -1, 'you', 'The bike-hire manager who answered the email is leaving the company next month.'),
      fact('u3', 'lang', -1, 'you', 'The language school has only two staff, and both are busy with exams for most of the term.'),
      fact('u4', 'food', 1, 'amira', 'The handbook says that teams with a charity client get extra support from the careers team.'),
      fact('u5', 'food', 1, 'amira', 'The food bank\'s board meets every two weeks and can approve the team\'s plans quickly.'),
      fact('u6', 'bike', -1, 'amira', 'The handbook says a marketing project must use the client\'s own data, and the bike-hire scheme says its data is confidential.'),
      fact('u7', 'food', 1, 'ben', 'Last year\'s students said the food bank\'s volunteer coordinator answers emails the same day.'),
      fact('u8', 'food', 1, 'ben', 'The project that won the course prize last year used data from a charity like the food bank.'),
      fact('u9', 'bike', -1, 'ben', 'A team that worked with the bike-hire scheme last year said that half of its meetings were cancelled.'),
      fact('u10', 'food', 1, 'chen', 'The food bank runs a free minibus from the city centre for volunteers, and the team can use it.'),
      fact('u11', 'bike', -1, 'chen', 'The bike-hire scheme is being bought by a larger company, and its plans for the next three months are not clear.'),
      fact('u12', 'bike', -1, 'chen', 'The person who manages the bike-hire scheme\'s data is on leave until after the project ends.'),
    ],
  },
];

export const formB = [
  {
    id: 'CO-T2-B01', status: 'draft',
    title: 'Choosing a venue',
    situation: 'Your team of four is organising a careers fair for students in your year, as a course project. The team must choose one of three venues. A good venue has room for everyone who comes, fits the team\'s budget, and is easy for students and employers to reach.',
    goal: 'Agree as a team on the best venue.',
    options: [
      { id: 'hotel', label: 'The hotel conference room' },
      { id: 'hall', label: 'The main hall on campus' },
      { id: 'centre', label: 'The community centre' },
    ],
    teammates: [
      { id: 'dara', name: 'Dara', role: 'checked the bookings and the costs', opening: 'I think we should use the main hall again. It worked well for the last two years.' },
      { id: 'ola', name: 'Ola', role: 'spoke to the employers who are coming', opening: 'Yes, and students will not need to travel.' },
      { id: 'sami', name: 'Sami', role: 'visited the three venues', opening: 'The main hall has a stage and a sound system too. The community centre is quite a long walk.' },
    ],
    facts: [
      fact('c1', 'hall', 1, 'all', 'The main hall is on campus, so students do not need to travel.'),
      fact('c2', 'hall', 1, 'all', 'The main hall was used for the careers fair in each of the last two years.'),
      fact('c3', 'hall', 1, 'all', 'The main hall has a stage and a sound system.'),
      fact('c4', 'centre', 1, 'all', 'The community centre has a large car park.'),
      fact('c5', 'centre', -1, 'all', 'The community centre is a 25-minute walk from the campus.'),
      fact('c6', 'centre', -1, 'all', 'The community centre has never held a careers fair.'),
      fact('c7', 'hotel', 1, 'all', 'The hotel provides free coffee and lunch for everyone at the event.'),
      fact('c8', 'hotel', 1, 'all', 'The hotel room has large screens on every wall.'),
      fact('c9', 'hotel', -1, 'all', 'The hotel room costs more than half of the team\'s budget.'),
      fact('u1', 'centre', 1, 'you', 'The community centre lets student groups use its main room free of charge.'),
      fact('u2', 'hall', -1, 'you', 'Another event uses the main hall until 11 a.m. on the day of the fair, so the team would have only one hour to set up.'),
      fact('u3', 'hotel', -1, 'you', 'The hotel charges extra for any event that goes on after 4 p.m., and the fair ends at 5 p.m.'),
      fact('u4', 'centre', 1, 'dara', 'The community centre can be booked for the whole day, and for the evening before to set up.'),
      fact('u5', 'centre', 1, 'dara', 'The community centre\'s staff will put out the tables and chairs at no cost.'),
      fact('u6', 'hall', -1, 'dara', 'The university now charges student groups to use the main hall, which would take a third of the budget.'),
      fact('u7', 'hall', -1, 'ola', 'Employers who came last year said the main hall was too noisy to talk to students.'),
      fact('u8', 'centre', 1, 'ola', 'The community centre has six small side rooms that employers could use for short interviews.'),
      fact('u9', 'centre', 1, 'ola', 'There is a bus stop outside the community centre, with buses from the campus every ten minutes.'),
      fact('u10', 'centre', 1, 'sami', 'The community centre\'s main room is twice the size of the main hall.'),
      fact('u11', 'hall', -1, 'sami', 'Part of the main hall\'s ceiling is being repaired, and the work may not be finished by the day of the fair.'),
      fact('u12', 'hall', -1, 'sami', 'The main hall has no step-free entrance on the side where employers unload their stands.'),
    ],
  },
];

export const practice = [
  {
    id: 'CO-T2-P01', status: 'draft',
    title: 'Choosing a meeting time',
    situation: 'Your team of three needs one regular meeting each week for a group assignment. The team must choose one of three times and places. A good choice is one that everyone can attend, where the team can work well together.',
    goal: 'Agree as a team on the best weekly meeting.',
    options: [
      { id: 'wed', label: 'Wednesday, 4 p.m., in the student cafe' },
      { id: 'mon', label: 'Monday, 9 a.m., in the library' },
      { id: 'fri', label: 'Friday, 2 p.m., online' },
    ],
    teammates: [
      { id: 'lena', name: 'Lena', role: 'has everyone\'s timetables', opening: 'Let\'s meet on Monday morning in the library. It is quiet there.' },
      { id: 'tomas', name: 'Tomas', role: 'has talked to the cafe staff', opening: 'Fine with me. The library has a room we can book for free.' },
    ],
    facts: [
      fact('c1', 'mon', 1, 'all', 'The library has a room the team can book for free.'),
      fact('c2', 'mon', 1, 'all', 'The library is quiet, so it is easy to hear each other.'),
      fact('c3', 'mon', 1, 'all', 'Monday is the day after each week\'s task is set.'),
      fact('c4', 'wed', 1, 'all', 'The cafe is in the centre of the campus.'),
      fact('c5', 'wed', -1, 'all', 'The cafe can be noisy in the afternoon.'),
      fact('c6', 'fri', 1, 'all', 'Nobody needs to travel for an online meeting.'),
      fact('c7', 'fri', -1, 'all', 'One team member\'s internet connection at home is slow.'),
      fact('u1', 'wed', 1, 'you', 'Everyone\'s last class on Wednesday ends at 3.30 p.m., in the building next to the cafe.'),
      fact('u2', 'mon', -1, 'you', 'Library rooms must be booked two weeks ahead, and all the rooms for this month are taken.'),
      fact('u3', 'wed', 1, 'lena', 'Nobody in the team has a class or a job on Wednesday afternoon.'),
      fact('u4', 'mon', -1, 'lena', 'Two members of the team have a class on the other side of the city until 9 a.m. on Mondays.'),
      fact('u5', 'wed', 1, 'tomas', 'The cafe has a quiet back room that student groups can use for free.'),
      fact('u6', 'mon', -1, 'tomas', 'This term the library does not open until 9.30 a.m. on Mondays.'),
    ],
  },
];
