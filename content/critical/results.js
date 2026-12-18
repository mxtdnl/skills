// Critical thinking results content (S11). Draft: written by Claude, to be reviewed by Hult staff
// (docs/OPEN-DECISIONS.md R-18). `measures`: what each task and the self-report capture and miss
// (docs/CONSTRUCTS.md section 3; docs/SCORING.md). `suggestions`: two or three per facet, each
// linked to a practice task where one exists. Practice uses its own items, never assessment items.

import { SELF_REPORT_MEASURE } from '../common/results.js';

export const measures = {
  'self-report': SELF_REPORT_MEASURE,
  'ct-t1': {
    status: 'draft',
    captures: 'Whether you can tell which cases test an "if ... then" rule: the cases where the "if" part holds, and the cases where the "then" part fails. Abstract rules and rules about what people may do are shown separately.',
    discloses: 'States the principle that keys every CT-T1 item (turn the cards where the if part holds or the then part fails), P-1.',
    neutral: { captures: 'PLACEHOLDER: How you check whether an "if ... then" rule holds. The results show abstract rules and rules about what people may do separately.' },
    misses: 'Other kinds of logical reasoning, and reasoning about real, messy situations. Eight problems of one kind give only a rough picture.',
  },
  'ct-t2': {
    status: 'draft',
    captures: 'Whether you can spot the main weakness or a hidden assumption in a short argument, judge which evidence matters most, and summarise or question a view fairly.',
    misses: 'Building your own arguments, longer texts, and arguments on topics you care strongly about. Each question has one keyed answer chosen by the author, not yet reviewed by experts.',
  },
  'ct-t3': {
    status: 'draft',
    captures: 'How well your sureness matched how often you were right. Also, whether you changed your answers after relevant new information, and kept them after information that was irrelevant or misleading.',
    discloses: 'Says that the task uses relevant, irrelevant and misleading information and how each is scored (S19, D-73), which tells a student to keep answers unless information is relevant.',
    neutral: { captures: 'PLACEHOLDER: How sure you were, how often you were right, and what you did when you saw new evidence.' },
    misses: 'Calibration on topics you know well, or in decisions that matter to you. Ten questions give a very imprecise estimate; the index also mixes knowledge with calibration. Each kind of new information appears on only two or three questions.',
  },
  'ct-t4': {
    status: 'draft',
    captures: 'Whether you use base rates, sample sizes, proportions and chance correctly in short problems where every number is given.',
    misses: 'Working with real data, statistics you have to find or calculate yourself, and longer problems. Six questions give only a rough picture.',
  },
};

export const suggestions = [
  { id: 'CT-DEV-01', discloses: 'States the falsification principle that keys every CT-T1 item, P-1.', facet: 'CT1', status: 'draft', practice: 'ct-t1', text: 'Before you check a rule, say which result would break it. Then look only for the cases that could show that result.' },
  { id: 'CT-DEV-02', discloses: 'Teaches recasting an abstract rule as an everyday permission, a known route to solving CT-T1 abstract items.', facet: 'CT1', status: 'draft', practice: 'ct-t1', text: 'Turn an abstract rule into an everyday one with the same form ("If you borrow the car, you fill the tank") and compare how you would check each.' },
  { id: 'CT-DEV-03', discloses: 'States the falsification principle that keys every CT-T1 item (no practice link, but the same rule), P-1.', facet: 'CT1', status: 'draft', practice: null, text: 'In a seminar or a case discussion, when someone states a rule or a policy, ask yourself what single example would show it does not hold.' },
  { id: 'CT-DEV-04', facet: 'CT2', status: 'draft', practice: 'ct-t2', text: 'For each argument you read this week, write down in one line what must be true for the conclusion to follow.' },
  { id: 'CT-DEV-05', facet: 'CT2', status: 'draft', practice: 'ct-t2', text: 'Summarise a view you disagree with so fairly that someone who holds it would accept your summary. Then write the most serious objection to your own view.' },
  { id: 'CT-DEV-06', facet: 'CT2', status: 'draft', practice: null, text: 'When a source makes a claim, ask how the evidence was gathered and who was left out of it.' },
  { id: 'CT-DEV-07', discloses: 'Teaches comparing sureness with accuracy, which lowers CT-T3 overconfidence whether or not calibration improves, P-1.', facet: 'CT3', status: 'draft', practice: 'ct-t3', text: 'For a week, write down how sure you are (as a percentage) before you check an answer or a fact. Afterwards, compare your sureness with how often you were right.' },
  { id: 'CT-DEV-08', discloses: 'Teaches weighing new evidence before moving, the judgement CT-T3 scores with revisionGain and appropriateNonRevision (S19, D-73); kept withheld as it names the strategy.', facet: 'CT3', status: 'draft', practice: 'ct-t3', text: 'When you meet new evidence, decide first how much it should change your view, then check whether your view actually moved.' },
  { id: 'CT-DEV-09', facet: 'CT3', status: 'draft', practice: null, text: 'Ask a classmate to point out one thing you are very sure of. Look for the best evidence against it.' },
  { id: 'CT-DEV-10', facet: 'CT4', status: 'draft', practice: 'ct-t4', text: 'When you hear that a test or a sign "detects" something, ask first how common that thing is in the group being tested.' },
  { id: 'CT-DEV-11', facet: 'CT4', status: 'draft', practice: 'ct-t4', text: 'Rewrite percentages as counts out of 100 or 1,000 people. Many probability problems become easier to see this way.' },
  { id: 'CT-DEV-12', facet: 'CT4', status: 'draft', practice: null, text: 'When a report compares groups, check how many people each result is based on before you draw a conclusion.' },
];
