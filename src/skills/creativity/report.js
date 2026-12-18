// What the creativity results show (S11): each idea-list indicator on its own. Fluency and
// originality are never combined (docs/SCORING.md, Creativity tasks, Skill summary).

import { dec1, plural } from '../../report/format.js';

const unscorable = (s) => {
  const parts = [];
  if (s.tooShort) parts.push(`${s.tooShort} too short`);
  if (s.duplicates) parts.push(`${s.duplicates} the same as an earlier line`);
  if (s.nonWords) parts.push(`${s.nonWords} not read as words`);
  return parts.length ? [`Lines not counted: ${parts.join(', ')}.`] : [];
};

const ideaList = (thing, facets) => ({
  indicators: [
    { key: 'fluency', facet: facets.fluency, kind: 'count', summary: true, label: `${thing[0].toUpperCase()}${thing.slice(1)}s counted`,
      describe: (v) => `You wrote ${plural(v, `different ${thing}`)} that could be counted.` },
    { key: 'flexibility', facet: facets.flexibility, kind: 'ratio', of: 'categoriesAvailable', summary: true, label: `Kinds of ${thing}`,
      describe: (v, s) => `Your ${thing}s covered ${v} of the ${s.categoriesAvailable} kinds the task looks for.`,
      gatedDescribe: (v, s) => `Your result here is ${v} of ${s.categoriesAvailable}.` },
    { key: 'originality', facet: facets.originality, kind: 'mean', min: 0, max: 2, label: 'Originality per idea',
      missing: 'Originality is shown only when at least 3 ideas are counted.',
      describe: (v) => `Your ideas scored ${dec1(v)} on average, on a scale from 0 (often given) to 2 (rarely given). This uses estimated, not measured, frequencies.`,
      gatedDescribe: (v) => `Your ideas scored ${dec1(v)} on average, on a scale from 0 to 2. This uses estimated, not measured, frequencies.` },
    { key: 'uncommon', facet: facets.originality, kind: 'count', label: 'Less common ideas',
      describe: (v) => `${plural(v, 'idea')} scored as less commonly given.`,
      gatedDescribe: (v) => `${plural(v, 'idea')} counted here.` },
  ],
  notes: unscorable,
});

export const report = {
  'cr-t1': ideaList('use', { fluency: 'CR1', flexibility: 'CR2', originality: 'CR3' }),
  'cr-t2': ideaList('problem', { fluency: 'CR4', flexibility: 'CR4', originality: 'CR4' }),
};
