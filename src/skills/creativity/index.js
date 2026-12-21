// Creativity skill module (docs/CONSTRUCTS.md section 4). S6: self-report
// (content/creativity/self-report.js). S8: two production tasks, CR-T1 Alternate uses and CR-T2
// Problem finding, both timed idea lists scored by src/skills/creativity/ideas-score.js (S20: two
// stimuli per form, 2 minutes each)
// (docs/SCORING.md, Creativity tasks). The English word list the scorer needs is loaded with the
// task content, so the hub does not load it.

import { skillManifest } from '../common/manifest.js';
import { report } from './report.js';
import * as ideas from './ideas.js';
import { score } from './ideas-score.js';
import { loadDictionary } from './text.js';

const withDictionary = (load) => async () => {
  const [content] = await Promise.all([load(), loadDictionary()]);
  return content;
};

export default skillManifest('creativity', {
  loadSelfReport: () => import('../../../content/creativity/self-report.js'),
  loadResults: () => import('../../../content/creativity/results.js'),
  report,
  // PROVISIONAL: estimated minutes, to be replaced by pilot timings (docs/VALIDATION-PLAN.md). Since
  // S20 two stimuli of 2 minutes each plus instructions (D-89): modelled 4.7 and 4.4 minutes
  // (docs/TIMING.md), rounded up.
  tasks: [
    {
      id: 'cr-t1', label: 'Alternate uses', type: 'idea-list', estMinutes: 5, facets: ['CR1', 'CR2', 'CR3'],
      multiStimulus: true,
      loadContent: withDictionary(() => import('../../../content/creativity/cr-t1.js')),
      mount: ideas.mount, score,
    },
    {
      id: 'cr-t2', label: 'Problem finding', type: 'idea-list', estMinutes: 5, facets: ['CR4', 'CR1', 'CR2', 'CR3'],
      multiStimulus: true,
      loadContent: withDictionary(() => import('../../../content/creativity/cr-t2.js')),
      mount: ideas.mount, score,
    },
  ],
});
