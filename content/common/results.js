// Results content shared by every skill (S11). Draft: written by Claude, to be reviewed by Hult
// staff (docs/OPEN-DECISIONS.md R-18). Plain English for undergraduates, many writing in a second
// language. Nothing here states a fact about a student; it explains what the results can and
// cannot show (audit B-6, C-1, D-3).

export const STATUS = 'draft';

/** What a self-report captures and misses; used for every skill unless it gives its own. */
export const SELF_REPORT_MEASURE = {
  status: 'draft',
  captures: 'How you see yourself: how much you agreed with statements about what you usually do. Each facet has two or three statements.',
  misses: 'What you actually do. People\'s views of themselves often differ from what tasks or other people show, in both directions. A few statements cannot cover every situation, and the way you answer can change with your mood or with what you have recently learnt.',
};

/** Questions for the side-by-side panel. Reflection prompts, not verdicts. */
export const REFLECTION_PROMPTS = [
  'Does what the tasks show match how you see yourself here? Where does it differ?',
  'Think of a recent situation that needed this. What did you do, and what would you do differently?',
  'What could explain a difference: the tasks themselves, the day, or something about how you work?',
];

/** The limitations page of the printed report, and the notes on the profile. */
export const LIMITATIONS = {
  status: 'draft',
  title: 'What these results can and cannot tell you',
  points: [
    'This is an early version of the tool. Every question and task is a draft that Hult staff have not yet reviewed, and no pilot study has been run.',
    'Each result comes from few questions. No reliability figures exist yet, so a result could be quite different on another day or with other questions. Every facet result is marked provisional for this reason.',
    'The numbers for different skills, and for different tasks, are on different scales. They cannot be compared with each other or added up, so there is no overall score and no skill is placed above another.',
    'Your own view (the questionnaire) and the tasks measure different things: how you see yourself, and what you did in a short task. They are shown side by side, not combined. A difference between them is a prompt for reflection, not a sign that either is wrong.',
    'There are no norms yet: the results do not say how you compare with other students.',
    'Results cannot yet show whether you have improved or declined between sittings. That needs pilot evidence about how much results vary by chance. The two sittings also use different forms (A and B) with different questions.',
    'Some tasks are not scored yet: the team situations need ratings from experienced staff, and the rewrite is for discussion with your coach.',
    'Use these results to reflect and to plan practice with your coach. They should not be used on their own to make decisions about you.',
  ],
};
