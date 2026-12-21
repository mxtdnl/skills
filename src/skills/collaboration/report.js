// What the collaboration results show (S11; S21 for CO-T1's wording and the CO-T2 rule note). CO-T1 shows nothing while its keys are placeholders
// (its unscoredNote is shown instead). CO-T2 shows its scores separately, never combined; pooling
// is the headline and the summary indicator, listed first (D-36, D-41, decided 2026-12-17). docs/SCORING.md, Collaboration tasks.

import { pct, dec1 } from '../../report/format.js';

export const report = {
  'co-t1': {
    // S21: CO-T1 is described as knowledge of effective team responses, not as how the student
    // behaves (audit/PSYCHOMETRIC-REVIEW.md 3.1). The headline is the standardised agreement
    // (D-38, decided by the owner 2026-12-21); the distance agreement is shown beside it.
    indicators: [
      { key: 'zAgreement', kind: 'mean', min: -1, max: 1, summary: true, label: 'Knowledge of effective team responses',
        describe: (v) => `How closely the order of your effectiveness ratings matched the order given by experienced staff, from -1 (the opposite order) to 1 (the same order): ${dec1(v)} on average. 0 is what rating at random would give. This shows what you know about effective responses in team situations, not how you act in a team.` },
      { key: 'zCO1', facet: 'CO1', kind: 'mean', min: -1, max: 1, label: 'Knowledge: sharing information situations',
        describe: (v) => `Match with experienced staff on situations about sharing information: ${dec1(v)}, from -1 to 1.` },
      { key: 'zCO2', facet: 'CO2', kind: 'mean', min: -1, max: 1, label: 'Knowledge: coordination situations',
        describe: (v) => `Match with experienced staff on situations about coordinating work: ${dec1(v)}, from -1 to 1.` },
      { key: 'zCO3', facet: 'CO3', kind: 'mean', min: -1, max: 1, label: 'Knowledge: disagreement and feedback situations',
        describe: (v) => `Match with experienced staff on situations about disagreement and feedback: ${dec1(v)}, from -1 to 1.` },
      { key: 'agreement', kind: 'proportion', label: 'Closeness of your ratings to those of experienced staff',
        describe: (v) => `Your effectiveness ratings were ${pct(v)} of the way to exact agreement with the ratings of experienced staff. This also depends on how high or low you rate in general, so the match above is the main result.` },
    ],
  },
  'co-t2': {
    indicators: [
      { key: 'pooling', facet: 'CO1', kind: 'proportion', summary: true, label: 'Hidden facts that came into the discussion',
        describe: (v) => `On average over the cases, ${pct(v)} of all the facts that not everyone knew came into the discussion.` },
      { key: 'sharedOwnProportion', facet: 'CO1', kind: 'proportion', label: 'Your own facts that you shared',
        describe: (v) => `On average over the cases, you shared ${pct(v)} of the facts that only you held.` },
      { key: 'elicitedProportion', facet: 'CO1', kind: 'proportion', label: 'Teammates\' facts you brought out',
        describe: (v) => `On average over the cases, your questions brought out ${pct(v)} of the facts that only a teammate held.`,
        gatedDescribe: (v) => `On average over the cases, ${pct(v)} of the facts that only a teammate held came into the discussion.` },
      { key: 'targetedQuestions', facet: 'CO1', kind: 'count', label: 'Different questions asked',
        describe: (v, s) => `On average, you asked ${dec1(v)} different ${v === 1 ? 'question' : 'questions'} per case (a particular teammate about a particular option)${typeof s.questions === 'number' && s.questions !== v ? `, ${dec1(s.questions)} in all per case` : ''}.`,
        gatedDescribe: (v) => `On average, you asked ${dec1(v)} different ${v === 1 ? 'question' : 'questions'} per case.` },
      // S20: the proportion of cases decided correctly (one or two cases), no longer a single yes or no.
      { key: 'decisionCorrect', facet: 'CO1', kind: 'proportion', label: 'Cases where the decision fitted all the facts',
        describe: (v, s) => (v === 1
          ? 'In every case, the team chose the option that fits all the facts. A few decisions say little on their own.'
          : v === 0
            ? (s.decided === 0 ? 'The team did not reach a decision.' : 'The team did not choose the option that fits all the facts. A few decisions say little on their own.')
            : `The team chose the option that fits all the facts in ${pct(v)} of the cases. A few decisions say little on their own.`) },
    ],
    // Explained only here, after an assessment, never in practice or in the task (D-37); and, in an
    // evaluation cohort, only after the end sitting (S16, D-69).
    ruleNotes: () => [
      'How the scripted teammates worked: each teammate told a fact that only they knew when you asked them about the option it concerned, and not otherwise. Their first views were based on the facts everyone already knew.',
      // S21: the repeats and steering (team-model.js, rules 2).
      'When you asked about an option, a teammate sometimes repeated a fact that everyone already knew, instead of telling something new. After you asked a teammate for new facts, that teammate stopped repeating facts.',
    ],
  },
};
