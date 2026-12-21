// What the curiosity results show (S11). CU-T1: the proportion of unlocks on the student's own
// knowledge gaps, always with the proportion random choice would give, and the difference. The
// difference (gapAdvantage) is the CU-T1 headline and summary (D-31, D-41, decided 2026-12-17). CU-T2: count and proportion, never combined. docs/SCORING.md.

import { pct, points, dec1, plural } from '../../report/format.js';
import { GAP_MAX_KNOWLEDGE, GAP_MIN_CURIOSITY } from './seek-score.js';

export const report = {
  'cu-t1': {
    indicators: [
      { key: 'gapTargeting', facet: 'CU1', kind: 'proportion', chanceKey: 'gapBaseRate', chanceLabel: 'Choosing at random would give about',
        label: 'Answers unlocked on your own gaps',
        missing: 'You did not unlock any answers.',
        describe: (v, s) => `Of the answers you unlocked, ${pct(v)} were for questions you rated as little known to you and interesting to you${typeof s.gapBaseRate === 'number' ? `. Unlocking at random would give about ${pct(s.gapBaseRate)}, because that share of your questions had this rating` : ''}.`,
        gatedDescribe: (v, s) => `${pct(v)} of the answers you unlocked counted towards this result${typeof s.gapBaseRate === 'number' ? `. Unlocking at random would give about ${pct(s.gapBaseRate)}` : ''}.` },
      { key: 'gapAdvantage', facet: 'CU1', kind: 'signed', summary: true, label: 'Difference from unlocking at random',
        missing: 'Not shown: no answer was unlocked, or your ratings made every question, or none, a gap.',
        describe: (v) => (Math.round(v * 100) === 0
          ? 'Your choices matched what unlocking at random would give.'
          : `Your choices were ${points(v)} ${v > 0 ? 'above' : 'below'} what unlocking at random would give.`) },
      { key: 'meanCuriosity', facet: 'CU1', kind: 'mean', min: 1, max: 5, label: 'Average curiosity rating',
        describe: (v) => `You rated your curiosity about the questions ${dec1(v)} on average, from 1 (not at all) to 5 (extremely).` },
      { key: 'meanKnowledge', facet: 'CU1', kind: 'mean', min: 1, max: 5, label: 'Average knowledge rating',
        describe: (v) => `You rated what you already knew ${dec1(v)} on average, from 1 (nothing) to 5 (I know the answer).` },
    ],
    notes: (s) => (typeof s.unlocks === 'number' ? [`You unlocked ${plural(s.unlocks, 'answer')}${s.tokensUnused ? ` and kept ${plural(s.tokensUnused, 'token')}` : ''}.`] : []),
    // The rule is explained only here, after an assessment, never in practice or in the task, so
    // that it cannot shape the ratings given before unlocking (D-33, decided 2026-12-17); in an
    // evaluation cohort, only after the end sitting (S16, D-69).
    ruleNotes: () => [
      `How this was worked out: a question counts as one of your gaps when you rated what you knew at 1 to ${GAP_MAX_KNOWLEDGE} and your curiosity at ${GAP_MIN_CURIOSITY} to 5. The results compare the answers you unlocked with these gaps.`,
    ],
  },
  'cu-t2': {
    indicators: [
      { key: 'questions', facet: 'CU2', kind: 'count', summary: true, label: 'Questions counted',
        describe: (v) => `On average, you wrote ${dec1(v)} ${v === 1 ? 'question' : 'questions'} per situation that could be counted.` },
      { key: 'explanatoryProportion', facet: 'CU2', kind: 'proportion', summary: true, label: 'Questions asking why, how or what if',
        missing: 'Shown only when at least 3 questions are counted.',
        describe: (v) => `On average, ${pct(v)} of your questions about each situation asked for a cause, a reason or a consequence rather than a fact.` },
    ],
    notes: (s) => {
      const off = (s.nonWords || 0) + (s.repetitive || 0) + (s.notQuestion || 0) + (s.tooShort || 0) + (s.duplicates || 0);
      return off ? [`${dec1(off)} ${off === 1 ? 'line' : 'lines'} per situation, on average, not counted (not a question, too short, repeated or not read as words).`] : [];
    },
  },
};
