// What the developer stub's results show (S11). Measures nothing; never shown to students.

import { pct } from '../../report/format.js';

export const report = {
  pick: {
    indicators: [
      { key: 'EX1', facet: 'EX1', kind: 'proportion', summary: true, chance: 1 / 3, label: 'Right answers',
        describe: (v) => `You chose the right answer on ${pct(v)} of the questions.` },
    ],
  },
};
