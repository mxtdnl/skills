// Creativity results content (S11). Draft: written by Claude, to be reviewed by Hult staff
// (docs/OPEN-DECISIONS.md R-18). See content/critical/results.js for the shape.

import { SELF_REPORT_MEASURE } from '../common/results.js';

export const measures = {
  'self-report': SELF_REPORT_MEASURE,
  'cr-t1': {
    status: 'draft',
    captures: 'How many different uses you thought of for an everyday object in a few minutes, how many kinds of use they covered, and how often other students are expected to give the same ideas.',
    misses: 'Whether an idea is useful or well developed, creativity in your own field, and creative work that takes days rather than minutes. Typing speed affects the count. Originality uses frequencies estimated by the author, not measured ones.',
    discloses: 'States that flexibility counts kinds of use and originality counts how rarely an idea is given, the CR-T1 rules (P-1).',
    neutral: {
      captures: 'PLACEHOLDER: The uses you thought of for an everyday object in a few minutes.',
      misses: 'PLACEHOLDER: Whether an idea is useful or well developed, and creativity in your own field. It does not show creative work that takes days. Typing speed affects the count.',
    },
  },
  'cr-t2': {
    status: 'draft',
    captures: 'How many different problems you could find in an everyday situation, how many kinds of problem they covered, and how often others are expected to give them.',
    misses: 'Whether you can turn a vague situation into one clear problem to work on, and problem finding in your own projects. Typing speed affects the count. Frequencies are estimated by the author.',
    discloses: 'States that flexibility counts kinds of problem and originality counts how rarely a problem is given, the CR-T2 rules (P-1).',
    neutral: {
      captures: 'PLACEHOLDER: The problems you could find in an everyday situation in a few minutes.',
      misses: 'PLACEHOLDER: Whether you can turn a vague situation into one clear problem, and problem finding in your own projects. Typing speed affects the count.',
    },
  },
};

export const suggestions = [
  { id: 'CR-DEV-01', facet: 'CR1', status: 'draft', practice: 'cr-t1', text: 'Set a timer for three minutes and list ideas without judging them. Judge them afterwards, separately.' },
  { id: 'CR-DEV-02', facet: 'CR1', status: 'draft', practice: null, text: 'In group work, ask for ten options before the group discusses any of them.' },
  { id: 'CR-DEV-03', discloses: 'Lists angles that match CR-T1 categories, coaching on the flexibility count (P-1, kinds not tried).', facet: 'CR2', status: 'draft', practice: 'cr-t1', text: 'When your ideas start to look alike, change the angle on purpose: think about the object\'s material, shape, weight or sound, or about who else might use it.' },
  { id: 'CR-DEV-04', discloses: 'Teaches filling empty groups, which is how the CR-T1 flexibility count rises (P-1).', facet: 'CR2', status: 'draft', practice: 'cr-t1', text: 'After a list of ideas, sort them into groups. Then add at least one idea to a group that has none yet.' },
  { id: 'CR-DEV-05', discloses: 'Teaches looking for ideas others are unlikely to give, which is how CR-T1 originality is scored.', facet: 'CR3', status: 'draft', practice: 'cr-t1', text: 'Write down the first three ideas that come to mind, then put them aside and look for ideas a classmate would be unlikely to think of.' },
  { id: 'CR-DEV-06', facet: 'CR3', status: 'draft', practice: null, text: 'Combine two unrelated things from your week into one idea for a product, a service or a project.' },
  { id: 'CR-DEV-07', facet: 'CR4', status: 'draft', practice: 'cr-t2', text: 'Before solving a problem in a case or a project, list several different ways of stating what the problem is.' },
  { id: 'CR-DEV-08', facet: 'CR4', status: 'draft', practice: 'cr-t2', text: 'Look at a familiar situation from the point of view of each person involved, and write down one problem each of them might have.' },
  { id: 'CR-DEV-09', facet: 'CR4', status: 'draft', practice: null, text: 'Keep a note for a week of small things that annoy you or slow you down. Each one is a problem someone could work on.' },
];
