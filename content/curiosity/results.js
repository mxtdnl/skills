// Curiosity results content (S11). Draft: written by Claude, to be reviewed by Hult staff
// (docs/OPEN-DECISIONS.md R-18). See content/critical/results.js for the shape. CU3 has no task:
// it is measured by the self-report only (docs/CONSTRUCTS.md section 2).

import { SELF_REPORT_MEASURE } from '../common/results.js';

export const measures = {
  'self-report': SELF_REPORT_MEASURE,
  'cu-t1': {
    status: 'draft',
    captures: 'Which answers you chose to find out when finding out had a cost, compared with your own ratings of what you knew and what interested you.',
    discloses: 'Says that unlocks are scored against the ratings the student gives (the gap rule, D-33), so ratings could be set to match the choices.',
    neutral: { captures: 'PLACEHOLDER: Which answers you chose to find out when finding out had a cost.' },
    misses: 'Curiosity about your own subjects, curiosity over weeks rather than minutes, and how deeply you follow a question up. It depends on how you rated the questions, and the questions are a small sample of topics.',
  },
  'cu-t2': {
    status: 'draft',
    captures: 'How many questions you asked about a short situation in a few minutes, and how many of them asked why, how or what if rather than for a fact.',
    misses: 'Whether your questions were good or useful, questions you ask aloud or in class, and questions that ask why without using a marker word. The tool reads words, not meaning, and typing speed affects the count.',
    discloses: 'Says that the kind of question is decided by marker words, the learnable CU-T2 rule (P-1).',
    neutral: {
      captures: 'PLACEHOLDER: How many questions you asked about a short situation in a few minutes, and what kinds they were.',
      misses: 'PLACEHOLDER: Whether your questions were good or useful, and questions you ask aloud or in class. Typing speed affects the count.',
    },
  },
};

export const suggestions = [
  { id: 'CU-DEV-01', facet: 'CU1', status: 'draft', practice: 'cu-t1', text: 'When something in a lecture or a reading surprises you, write it down and spend ten minutes finding out more that week.' },
  { id: 'CU-DEV-02', facet: 'CU1', status: 'draft', practice: 'cu-t1', text: 'Before you look something up, say what you expect to find. Afterwards, note what was different.' },
  { id: 'CU-DEV-03', facet: 'CU1', status: 'draft', practice: null, text: 'Follow one source back to where its information came from, and check whether the original says the same.' },
  { id: 'CU-DEV-04', facet: 'CU2', status: 'draft', practice: 'cu-t2', discloses: 'Teaches the CU-T2 first-word rule (start with why or what if) that decides explanatoryProportion, P-1.', text: 'After a class, write three questions that start with "why" or "what if" about what was discussed.' },
  { id: 'CU-DEV-05', facet: 'CU2', status: 'draft', practice: 'cu-t2', discloses: 'Teaches rewording factual questions as why questions, which the CU-T2 rule scores as explanatory, P-1.', text: 'Take one factual question you have and turn it into a question about causes: from "what happened?" to "why did it happen?"' },
  { id: 'CU-DEV-06', facet: 'CU2', status: 'draft', practice: null, text: 'In a meeting or a seminar, ask one question that builds on someone else\'s point.' },
  { id: 'CU-DEV-07', facet: 'CU3', status: 'draft', practice: null, text: 'Once a week, read an article or attend a talk outside your own subject, and note one idea from it you could use.' },
  { id: 'CU-DEV-08', facet: 'CU3', status: 'draft', practice: null, text: 'In group work, ask a teammate from a different background how they would approach the task, before you suggest your own approach.' },
];
