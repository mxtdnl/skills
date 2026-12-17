// Rewrite task for Communication (CM-T3; docs/CONSTRUCTS.md section 5). DRAFT. New items written
// for this tool.
//
// Two short passages per form, one academic and one business (D-27, decided 2026-12-17). The
// student rewrites each for the named reader, then checks their own rewrite against the
// five-point checklist below. The text and the self-check are stored; there
// is NO automated quality score (audit/BUILD-PLAN.md S9). The attempt is flagged coach-scorable,
// and a coach may score it later with the same checklist. An optional language-model rubric scorer
// exists only as a disabled interface (src/skills/communication/llm-scorer.js; D-8).
//
// Every passage has all five problems the checklist names, so the checklist applies to every
// rewrite in the same way.
//
// Item fields (src/skills/communication/rewrite.js; docs/ITEM-BANK.md):
//   genre      'business' or 'academic'
//   reader     who will read the rewrite (shown above the passage)
//   goal       what the rewrite must achieve, one sentence
//   passage    the text to rewrite
//   model      one possible rewrite, for coaches and for practice feedback. It is an example, not
//              a key: many different rewrites meet every point
//   notes      per checklist point: what the original did and how the model deals with it; shown
//              in practice mode and available to coaches
//
// Each form has one academic and one business passage, so genre is not confounded with form
// (D-27). The parallel pairs are A01 with B02 (academic: a student writing to a member of staff)
// and A02 with B01 (business: an employee writing to someone outside their team or above them).
// A01 and B01 are the S9 passages; A02 and B02 were added on 2026-12-17.

/**
 * The self-check checklist. The same five points are used by the student (self-check), by a coach
 * (later) and by any future scorer.
 */
export const RUBRIC = Object.freeze([
  { id: 'mainPoint', facet: 'CM1', text: 'The main point comes first.' },
  { id: 'words', facet: 'CM2', text: 'The words suit the reader: no specialist terms or slang that this reader may not know.' },
  { id: 'reasons', facet: 'CM3', text: 'The reasons are given, so the reader can see why.' },
  { id: 'references', facet: 'CM1', text: 'Every "it", "they" or "this" clearly refers to one thing.' },
  { id: 'register', facet: 'CM2', text: 'The tone suits the reader and the situation.' },
]);

/** Answers to each checklist point, in screen order. */
export const SELF_CHECK = Object.freeze([
  { value: 'yes', label: 'Yes' },
  { value: 'partly', label: 'Partly' },
  { value: 'no', label: 'Not yet' },
]);

const rewrite = (id, genre, reader, goal, passage, model, notes) => ({ id, status: 'draft', genre, reader, goal, passage, model, notes });

export const formA = [
  rewrite('CM-T3-A01', 'academic',
    'Ms Patel, the programme administrator. You have never met.',
    'Ask Ms Patel to move you to a different group for the strategy project, so that Ms Patel can decide quickly.',
    'hey!! so I have been thinking about it a lot and talked to my tutor and my parents and they said it\'s ok but you need to approve it. my group for the strategy project has a big problem with it, the meetings are always at 8am and I work nights at a hotel on mon and wed. can I switch to another one?',
    'Dear Ms Patel, Could I please move to a different group for the strategy project? My current group always meets at 8 am, and on Mondays and Wednesdays I work night shifts at a hotel, so I cannot take a full part in those meetings. My tutor agrees that a move would help, but I understand that the decision is yours. Thank you for your help. Kind regards, [your name]',
    {
      mainPoint: 'The original asks its question in the last sentence. The model asks it first, so Ms Patel knows at once what decision is needed.',
      words: 'The original uses "mon and wed" and "switch". The model uses full, everyday words that any reader knows.',
      reasons: 'The original mentions the 8 am meetings and the night work but does not link them. The model says what the clash means: the student cannot take a full part.',
      references: 'In the original, "it" and "they" are used for several things (the problem, the move, the tutor and parents), and "another one" could mean another group or another project. The model names each thing.',
      register: '"hey!!" and lower-case writing are too casual for an administrator the student has never met. The model uses a formal greeting, polite wording and a formal closing.',
    }),
  rewrite('CM-T3-A02', 'business',
    'Mr Okafor, a client who rents equipment from your company. He does not know how your warehouse works.',
    'Tell Mr Okafor that his delivery will be one day late, and ask whether the new day suits him.',
    'Hi mate!! Quick one re PO 4471, things on the dispatch side have gone a bit sideways this week, nothing major. They have moved it to Thurs instead of Weds. Let me know if that works or not.',
    'Dear Mr Okafor, Your equipment delivery (order 4471) will arrive one day late, on Thursday instead of Wednesday. Could you tell us whether Thursday suits you? The delay is because our warehouse has fewer staff than usual this week. We cannot prepare every order on time. We are sorry for the inconvenience. Kind regards, [your name]',
    {
      mainPoint: 'The original says that the delivery is late only in its second sentence, after a vague comment. The model starts with the late delivery and the new day, so Mr Okafor knows at once what has changed.',
      words: '"re", "PO", "dispatch side", "gone a bit sideways", "Thurs" and "Weds" are abbreviations, company terms or an idiom. The model uses full, everyday words, and says "order" instead of "PO".',
      reasons: '"Things have gone a bit sideways" does not say why the delivery is late. The model gives a reason. (The reason in the model is made up for this example: in a real message, give the real reason.)',
      references: 'In the original, "They" (who?) and "it" (the order, the delivery or the problem?) are unclear. The model names the delivery and the warehouse.',
      register: '"Hi mate!!" and "nothing major" are too casual for a client, and play down a problem that affects him. The model uses a formal greeting, apologises and closes politely.',
    }),
];

export const formB = [
  rewrite('CM-T3-B01', 'business',
    'The head of sales. They are not a technical specialist, and they must decide by Friday.',
    'Ask the head of sales to approve a delay to the app update, so that they can decide by Friday.',
    'Following on from the sync, we did a deep dive on the churn numbers and the cohort analysis shows the onboarding funnel is leaking at step 3. They think we should push the release. It would mean the Q3 campaign slips a bit but whatever. Can you OK it by Friday?',
    'Could you approve a short delay to the app update by Friday? We looked closely at why customers stop using the app, and many new customers give up at step 3 of signing up. The product team would like to fix this before the update goes out, because otherwise more new customers will leave. The delay would move the summer sales campaign back a little. Thank you.',
    {
      mainPoint: 'The original asks for approval in its last sentence. The model asks first, so the reader knows at once that a decision is needed and by when.',
      words: '"sync", "deep dive", "churn", "cohort analysis" and "onboarding funnel" are specialist terms. The model says what each means in plain words: why customers stop using the app, and the steps of signing up.',
      reasons: 'The original gives a finding and a request but not the link between them. The model explains why a delay helps: the problem can be fixed before more customers leave.',
      references: 'In the original, "they" (who?), "the release" (which?) and "it" (the delay or the problem?) are unclear. The model names the product team, the app update and the delay.',
      register: '"but whatever" sounds careless about the reader\'s campaign, which is not suitable when asking a senior colleague for a decision. The model is polite and takes the effect on the campaign seriously.',
    }),
  rewrite('CM-T3-B02', 'academic',
    'Dr Lindqvist, your dissertation supervisor. You have met twice.',
    'Ask Dr Lindqvist to move your meeting next week to another day. Make it easy to choose a new time.',
    'Hiya, sorry to bother u but next week is kinda crazy cos of the mock exams and the careers fair and stuff. It clashes with one of them. Would it be poss to do it another day? lmk',
    'Dear Dr Lindqvist, Could we move our meeting next week to another day? It is on Tuesday at 10 am, when I have a mock exam. I am free on Wednesday and Thursday at any time. I am sorry for the change, and thank you. Kind regards, [your name]',
    {
      mainPoint: 'The original asks its question only near the end, after a list of things that are happening. The model asks first, so Dr Lindqvist knows at once what is needed.',
      words: '"u", "kinda", "cos", "poss" and "lmk" are text-message abbreviations or slang that a supervisor may not expect or know. The model uses full words.',
      reasons: '"Kinda crazy" and "and stuff" do not say what the problem is. The model says exactly what the meeting clashes with. (The day and time in the model are made up for this example: in a real email, give the real ones.)',
      references: 'In the original, "It" could mean the meeting or next week. "One of them" could mean the exams or the fair, and "do it" is unclear. The model names the meeting and the exam.',
      register: '"Hiya" and "lmk" are too casual for a supervisor. The model uses a formal greeting, offers other times and closes politely.',
    }),
];

export const practice = [
  rewrite('CM-T3-P01', 'academic',
    'A lecturer you have not met. They teach your Monday marketing class.',
    'Ask the lecturer whether your essay can be longer than the word limit.',
    'I am in your monday class. I was wondering about the essay and I know it said 2,000 words but mine is around 2,600 because the case study needed loads of background and I didnt want to cut it. is that a problem or do i need to cut it?',
    'Dear Dr [lecturer\'s name], Is it acceptable to hand in my essay for the Monday marketing class at about 2,600 words? The brief gives a limit of 2,000 words, but my case study needs a lot of background, and cutting it would leave out information that the argument depends on. If I need to keep to 2,000 words, I will shorten it. Kind regards, [your name]',
    {
      mainPoint: 'The original asks its question only at the end. The model starts with the question, so the lecturer can answer it quickly.',
      words: '"loads of" is informal. The model uses "a lot of" and names "the brief", the document that sets the word limit.',
      reasons: 'The original says the background is needed but not why cutting it matters. The model adds that the argument depends on it.',
      references: 'In the original, "it said" (what said?) and "cut it" (the essay or the background?) are unclear. The model names the brief and the essay.',
      register: 'An email to a lecturer you have not met needs a greeting, capital letters and a polite closing. The original has none of these.',
    }),
  rewrite('CM-T3-P02', 'business',
    'Customers of an online shop, reading a notice on the shop\'s website.',
    'Tell customers whether their order may be late, and why.',
    'Due to unforeseen circumstances pertaining to the ongoing optimisation of our logistics infrastructure, it is possible that it may not arrive within the originally communicated timeframe. Customers who ordered before 3 May could be affected. We apologise.',
    'If you ordered before 3 May, your order may arrive later than we said. We are moving to a new warehouse, and this is taking longer than we planned. We are sorry for the delay.',
    {
      mainPoint: 'The original does not say who is affected until the second sentence. The model starts with it, so each customer knows at once whether the notice is about them.',
      words: '"pertaining to", "optimisation of our logistics infrastructure" and "originally communicated timeframe" are hard words for most customers. The model uses everyday words.',
      reasons: '"Unforeseen circumstances" does not tell customers anything. The model gives a reason. (The reason in the model is made up for this example: in a real notice, give the real reason.)',
      references: '"it is possible that it may not arrive": the second "it" has nothing to refer to. The model says "your order".',
      register: 'The original is stiff and formal for a short notice to customers, and "We apologise" sounds cold. The model is direct and polite.',
    }),
];
