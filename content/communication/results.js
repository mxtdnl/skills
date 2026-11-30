// Communication results content (S11). Draft: written by Claude, to be reviewed by Hult staff
// (docs/OPEN-DECISIONS.md R-18). See content/critical/results.js for the shape.

import { SELF_REPORT_MEASURE } from '../common/results.js';

export const measures = {
  'self-report': SELF_REPORT_MEASURE,
  'cm-t1': {
    status: 'draft',
    captures: 'Whether you can tell which of two versions of a short message is clearer, and say what mainly makes it clearer.',
    misses: 'Writing or speaking clearly yourself, longer documents, and spoken communication. Recognising a clearer message is not the same as producing one.',
  },
  'cm-t2': {
    status: 'draft',
    captures: 'Whether you can find the sentence with a problem in a short passage, with nothing marked, and name the kind of problem.',
    misses: 'Fixing the problem, and problems in your own writing. Six passages give only a rough picture.',
  },
  'cm-t3': {
    status: 'draft',
    captures: 'Your own rewrite of a passage, and your own check of it against five points. It is saved for you and your coach.',
    misses: 'An automated judgement of quality: the rewrite is not scored by the tool. Your self-check shows your own view of your rewrite, not a score.',
  },
};

export const suggestions = [
  { id: 'CM-DEV-01', facet: 'CM1', status: 'draft', practice: 'cm-t1', text: 'Before you send an email or submit a piece of work, check that the main point is in the first two sentences.' },
  { id: 'CM-DEV-02', facet: 'CM1', status: 'draft', practice: 'cm-t2', text: 'Read your draft and mark every "it", "this" and "they". Check that each one can only mean one thing.' },
  { id: 'CM-DEV-03', facet: 'CM1', status: 'draft', practice: 'cm-t3', text: 'Rewrite one of your own paragraphs as a short list of points, then turn it back into prose in a clearer order.' },
  { id: 'CM-DEV-04', facet: 'CM2', status: 'draft', practice: 'cm-t1', text: 'Before you write, name the reader in one line: who they are, what they already know and what they need from you.' },
  { id: 'CM-DEV-05', facet: 'CM2', status: 'draft', practice: 'cm-t2', text: 'Ask someone outside your course to read a short piece of your writing and underline any word they would not use.' },
  { id: 'CM-DEV-06', facet: 'CM3', status: 'draft', practice: 'cm-t1', text: 'For every recommendation you make, add one sentence that starts "because".' },
  { id: 'CM-DEV-07', facet: 'CM3', status: 'draft', practice: 'cm-t3', text: 'Give a draft to a classmate and ask them to say back your reasons. Where they cannot, the reasoning is not yet on the page.' },
];
