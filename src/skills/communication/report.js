// What the communication results show (S11): facet proportions and the two parts of each item,
// side by side. The rewrite has no automated score (docs/SCORING.md, Communication tasks).

import { pct } from '../../report/format.js';

const facetIndicators = (task) => [
  { key: 'CM1', facet: 'CM1', kind: 'proportion', label: 'Clarity and structure items',
    describe: (v) => `On the ${task} items about clarity and structure you gained ${pct(v)} of the points.` },
  { key: 'CM2', facet: 'CM2', kind: 'proportion', label: 'Audience and register items',
    describe: (v) => `On the ${task} items about audience and register you gained ${pct(v)} of the points.` },
  { key: 'CM3', facet: 'CM3', kind: 'proportion', label: 'Explicit reasoning items',
    describe: (v) => `On the ${task} items about giving reasons you gained ${pct(v)} of the points.` },
];

export const report = {
  'cm-t1': {
    indicators: [
      { key: 'version', kind: 'proportion', summary: true, chance: 0.5, label: 'Clearer version chosen',
        describe: (v) => `You chose the clearer version on ${pct(v)} of the pairs.` },
      { key: 'reason', kind: 'proportion', summary: true, chance: 0.25, label: 'Reason named',
        describe: (v) => `You named what mainly makes it clearer on ${pct(v)} of the pairs.` },
      ...facetIndicators('pairs'),
    ],
  },
  'cm-t2': {
    indicators: [
      { key: 'sentence', kind: 'proportion', summary: true, chance: 0.2, label: 'Sentence found',
        describe: (v) => `You found the sentence with the problem in ${pct(v)} of the passages.` },
      { key: 'problem', kind: 'proportion', summary: true, chance: 0.2, label: 'Problem named',
        describe: (v) => `You named the kind of problem in ${pct(v)} of the passages.` },
      ...facetIndicators('passage'),
    ],
  },
  'cm-t3': { indicators: [] },
};
