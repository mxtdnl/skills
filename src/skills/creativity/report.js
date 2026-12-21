// What the creativity results show (S11): each idea-list indicator on its own. Fluency and
// originality are never combined (docs/SCORING.md, Creativity tasks, Skill summary). From S20 each
// value is the mean across the form's two stimuli (objects or situations), so the sentences say
// "on average" and "per object"; on a one-stimulus record from before S20 they are still true.

import { dec1 } from '../../report/format.js';

const unscorable = (s) => {
  const parts = [];
  if (s.tooShort) parts.push(`${dec1(s.tooShort)} too short`);
  if (s.duplicates) parts.push(`${dec1(s.duplicates)} the same as an earlier line`);
  if (s.nonWords) parts.push(`${dec1(s.nonWords)} not read as words`);
  return parts.length ? [`Lines not counted, per stimulus on average: ${parts.join(', ')}.`] : [];
};

const ideaList = (thing, stimulus, facets) => ({
  indicators: [
    { key: 'fluency', facet: facets.fluency, kind: 'count', summary: true, label: `${thing[0].toUpperCase()}${thing.slice(1)}s counted`,
      describe: (v) => `On average, you wrote ${dec1(v)} different ${v === 1 ? thing : `${thing}s`} per ${stimulus} that could be counted.` },
    { key: 'flexibility', facet: facets.flexibility, kind: 'ratio', of: 'categoriesAvailable', summary: true, label: `Kinds of ${thing}`,
      describe: (v, s) => `On average, your ${thing}s for each ${stimulus} covered ${dec1(v)} of the ${dec1(s.categoriesAvailable)} kinds the task looks for.`,
      gatedDescribe: (v, s) => `Your result here is ${dec1(v)} of ${dec1(s.categoriesAvailable)}.` },
    { key: 'originality', facet: facets.originality, kind: 'mean', min: 0, max: 2, label: 'Originality per idea',
      missing: 'Originality is shown only when at least 3 ideas are counted.',
      describe: (v) => `Your ideas scored ${dec1(v)} on average, on a scale from 0 (often given) to 2 (rarely given). This uses estimated, not measured, frequencies.`,
      gatedDescribe: (v) => `Your ideas scored ${dec1(v)} on average, on a scale from 0 to 2. This uses estimated, not measured, frequencies.` },
    { key: 'uncommon', facet: facets.originality, kind: 'count', label: 'Less common ideas',
      describe: (v) => `${dec1(v)} ${v === 1 ? 'idea' : 'ideas'} per ${stimulus}, on average, scored as less commonly given.`,
      gatedDescribe: (v) => `${dec1(v)} ${v === 1 ? 'idea' : 'ideas'} per ${stimulus}, on average, counted here.` },
  ],
  notes: unscorable,
});

export const report = {
  'cr-t1': ideaList('use', 'object', { fluency: 'CR1', flexibility: 'CR2', originality: 'CR3' }),
  'cr-t2': ideaList('problem', 'situation', { fluency: 'CR4', flexibility: 'CR4', originality: 'CR4' }),
};
