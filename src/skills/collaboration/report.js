// What the collaboration results show (S11). CO-T1 shows nothing while its keys are placeholders
// (its unscoredNote is shown instead). CO-T2 shows its scores separately, never combined; pooling
// is the headline and the summary indicator, listed first (D-36, D-41, decided 2026-12-17). docs/SCORING.md, Collaboration tasks.

import { pct, plural } from '../../report/format.js';

export const report = {
  'co-t1': {
    indicators: [
      { key: 'agreement', kind: 'proportion', summary: true, label: 'Agreement with experienced staff',
        describe: (v) => `Your ratings agreed with the ratings of experienced staff ${pct(v)} of the way, where 100% is exact agreement.` },
      { key: 'CO1', facet: 'CO1', kind: 'proportion', label: 'Sharing information situations',
        describe: (v) => `Agreement on situations about sharing information: ${pct(v)}.` },
      { key: 'CO2', facet: 'CO2', kind: 'proportion', label: 'Coordination situations',
        describe: (v) => `Agreement on situations about coordinating work: ${pct(v)}.` },
      { key: 'CO3', facet: 'CO3', kind: 'proportion', label: 'Disagreement and feedback situations',
        describe: (v) => `Agreement on situations about disagreement and feedback: ${pct(v)}.` },
    ],
  },
  'co-t2': {
    indicators: [
      { key: 'pooling', facet: 'CO1', kind: 'proportion', summary: true, label: 'Hidden facts that came into the discussion',
        describe: (v) => `${pct(v)} of all the facts that not everyone knew came into the discussion.` },
      { key: 'sharedOwnProportion', facet: 'CO1', kind: 'proportion', label: 'Your own facts that you shared',
        describe: (v) => `You shared ${pct(v)} of the facts that only you held.` },
      { key: 'elicitedProportion', facet: 'CO1', kind: 'proportion', label: 'Teammates\' facts you brought out',
        describe: (v) => `Your questions brought out ${pct(v)} of the facts that only a teammate held.`,
        gatedDescribe: (v) => `${pct(v)} of the facts that only a teammate held came into the discussion.` },
      { key: 'targetedQuestions', facet: 'CO1', kind: 'count', label: 'Different questions asked',
        describe: (v, s) => `You asked ${plural(v, 'different question')} (a particular teammate about a particular option)${typeof s.questions === 'number' && s.questions !== v ? `, ${s.questions} in all` : ''}.`,
        gatedDescribe: (v) => `You asked ${plural(v, 'different question')}.` },
      { key: 'decisionCorrect', facet: 'CO1', kind: 'binary', label: 'Decision fitted all the facts',
        describe: (v, s) => (v === 1
          ? 'The team chose the option that fits all the facts. This is one decision, so it says little on its own.'
          : s.decided === 0
            ? 'The team did not reach a decision.'
            : 'The team chose an option that does not fit all the facts. This is one decision, so it says little on its own.') },
    ],
    // Explained only here, after an assessment, never in practice or in the task (D-37); and, in an
    // evaluation cohort, only after the end sitting (S16, D-69).
    ruleNotes: () => ['How the scripted teammates worked: each teammate told a fact that only they knew when you asked them about the option it concerned, and not otherwise. Their first views were based on the facts everyone already knew.'],
  },
};
