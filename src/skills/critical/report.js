// What the critical thinking results show (S11): the stored score fields of each task, as plain
// indicators. Nothing is combined across tasks. docs/SCORING.md, Results display, and Critical
// thinking tasks (chance levels).

import { pct, points } from '../../report/format.js';

export const report = {
  'ct-t1': {
    indicators: [
      { key: 'CT1', facet: 'CT1', kind: 'proportion', summary: true, label: 'Problems solved exactly',
        describe: (v) => `You chose exactly the cards that test the rule on ${pct(v)} of the problems. A problem counts only when every card choice is right.`,
        gatedDescribe: (v) => `You solved ${pct(v)} of the problems. A problem counts only when every card choice is right.` },
      { key: 'abstract', facet: 'CT1', kind: 'proportion', label: 'Abstract rules',
        describe: (v) => `On the abstract rules (letters, numbers and shapes) you solved ${pct(v)}. These are usually found harder than rules about what people may do.` },
      { key: 'deontic', facet: 'CT1', kind: 'proportion', label: 'Rules about what people may do',
        describe: (v) => `On the rules about what people are allowed to do you solved ${pct(v)}.` },
    ],
  },
  'ct-t2': {
    indicators: [
      { key: 'CT2', facet: 'CT2', kind: 'proportion', summary: true, chance: 0.25, label: 'Arguments judged correctly',
        describe: (v) => `You chose the right answer about the argument on ${pct(v)} of the questions.` },
    ],
  },
  'ct-t3': {
    indicators: [
      { key: 'accuracy', facet: 'CT3', kind: 'proportion', summary: true, chance: 0.5, label: 'First answers right',
        describe: (v) => `${pct(v)} of your first answers were right.` },
      { key: 'meanConfidence', facet: 'CT3', kind: 'proportion', summary: true, label: 'How sure you were, on average',
        describe: (v, s) => `On average you were ${pct(v)} sure of your answers${typeof s.accuracy === 'number' ? `, and ${pct(s.accuracy)} of them were right` : ''}.` },
      { key: 'overconfidence', facet: 'CT3', kind: 'signed', min: -0.5, max: 0.5, label: 'Sureness compared with accuracy',
        describe: (v) => (Math.round(v * 100) === 0
          ? 'On average your sureness matched how often you were right.'
          : `On average you were ${points(v)} ${v > 0 ? 'more sure than your accuracy' : 'less sure than your accuracy'}.`) },
      { key: 'CT3', facet: 'CT3', kind: 'proportion', label: 'Calibration index (1 minus the Brier score)',
        describe: (v) => `This index combines being right with being as sure as you should be. It is ${pct(v)}; answering every question as a pure guess gives 75%.` },
      { key: 'revisionGain', facet: 'CT3', kind: 'signed', label: 'Movement towards the new evidence',
        describe: (v) => (Math.round(v * 100) === 0
          ? 'After the new evidence your answers and sureness stayed about where they were.'
          : `After the new evidence your answers moved ${points(v)} ${v > 0 ? 'towards' : 'away from'} what the evidence showed.`),
        gatedDescribe: (v) => `Your result here is ${v < 0 ? 'minus ' : ''}${points(v)}, where 0 means that your answers and sureness did not change after the new evidence.` },
      { key: 'revisionAccuracy', facet: 'CT3', kind: 'proportion', label: 'Answers right after the new evidence',
        describe: (v) => `After seeing the new evidence, ${pct(v)} of those answers were right.` },
    ],
  },
  'ct-t4': {
    indicators: [
      { key: 'CT4', facet: 'CT4', kind: 'proportion', summary: true, chance: 0.25, label: 'Number questions answered correctly',
        describe: (v) => `You chose the right answer on ${pct(v)} of the questions about base rates, samples and chance.` },
    ],
  },
};
