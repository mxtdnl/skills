// Collaboration results content (S11). Draft: written by Claude, to be reviewed by Hult staff
// (docs/OPEN-DECISIONS.md R-18). See content/critical/results.js for the shape.

import { SELF_REPORT_MEASURE } from '../common/results.js';

export const measures = {
  'self-report': SELF_REPORT_MEASURE,
  'co-t1': {
    status: 'draft',
    captures: 'What you know about effective responses in team situations. The task compares your judgement of possible responses with the judgement of experienced staff. Not scored yet, because those ratings have not been set.',
    misses: 'How you behave in a team. This task asks how effective each response would be, not what you would do, so it shows knowledge, not behaviour. Knowing what would be effective is not the same as doing it under time pressure or with people you know.',
  },
  'co-t2': {
    status: 'draft',
    captures: 'Whether you shared what only you knew, and asked scripted teammates for what only they knew, before the team decided.',
    discloses: 'Names the two behaviours that earn pooling credit (sharing own facts, asking teammates), P-1.',
    neutral: { captures: 'PLACEHOLDER: How information came into the discussion of one team decision with scripted teammates.' },
    misses: 'Working with real people, who disagree, forget or need persuading. The teammates follow fixed rules, and there is only one decision, so the result says little on its own.',
  },
};

export const suggestions = [
  { id: 'CO-DEV-01', facet: 'CO1', status: 'draft', practice: 'co-t2', discloses: 'States the CO-T2 strategy (ask each teammate what only they know) that scores pooling and elicitedProportion, P-1.', text: 'At the start of a group task, ask each person what they know that the others may not, before anyone proposes an answer.' },
  { id: 'CO-DEV-02', facet: 'CO1', status: 'draft', practice: 'co-t2', discloses: 'States the CO-T2 strategy (share the facts only you hold) that scores sharedOwnProportion and pooling.', text: 'Before agreeing to a decision, say out loud one fact you have that points the other way.' },
  { id: 'CO-DEV-03', facet: 'CO1', status: 'draft', practice: 'co-t1', text: 'At the end of a meeting, sum up in two sentences what the group decided and who brought which information.' },
  { id: 'CO-DEV-04', facet: 'CO2', status: 'draft', practice: 'co-t1', text: 'At the first meeting of a project, agree who does what by when, and write it where everyone can see it.' },
  { id: 'CO-DEV-05', facet: 'CO2', status: 'draft', practice: null, text: 'When you will miss a deadline, tell the team as early as you can and say what you will do about it.' },
  { id: 'CO-DEV-06', facet: 'CO3', status: 'draft', practice: 'co-t1', text: 'When you disagree, first say back the other person\'s point in your own words, then give your view and your reason.' },
  { id: 'CO-DEV-07', facet: 'CO3', status: 'draft', practice: null, text: 'Ask a teammate for one specific thing you could do differently in the next meeting, and thank them for it.' },
];
