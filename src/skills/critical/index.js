// Critical thinking skill module (docs/CONSTRUCTS.md section 3). S6: self-report
// (content/critical/self-report.js). S7: four tasks, one per facet (owner decision of
// 2026-11-26; audit/BUILD-PLAN.md decisions log). Scoring: docs/SCORING.md, Critical thinking.

import { skillManifest } from '../common/manifest.js';
import { report } from './report.js';
import * as selection from './selection.js';
import * as calibration from './calibration.js';
import { choiceTask } from './choice.js';

const argument = choiceTask({ facet: 'CT2' });
const statistical = choiceTask({ facet: 'CT4' });

export default skillManifest('critical', {
  loadSelfReport: () => import('../../../content/critical/self-report.js'),
  loadResults: () => import('../../../content/critical/results.js'),
  report,
  // PROVISIONAL: estimated minutes, to be replaced by pilot timings (docs/VALIDATION-PLAN.md).
  // No task is timed (docs/SCORING.md, Critical thinking).
  tasks: [
    {
      id: 'ct-t1', label: 'Conditional reasoning', type: 'selection', estMinutes: 4, facets: ['CT1'],
      loadContent: () => import('../../../content/critical/ct-t1.js'),
      mount: selection.mount, score: selection.score, itemCorrect: selection.itemCorrect,
    },
    {
      id: 'ct-t2', label: 'Arguments and evidence', type: 'choice', estMinutes: 6, facets: ['CT2'],
      loadContent: () => import('../../../content/critical/ct-t2.js'),
      mount: argument.mount, score: argument.score, itemCorrect: argument.itemCorrect,
    },
    {
      id: 'ct-t3', label: 'How sure are you?', type: 'calibration', estMinutes: 4, facets: ['CT3'],
      loadContent: () => import('../../../content/critical/ct-t3.js'),
      mount: calibration.mount, score: calibration.score, itemCorrect: calibration.itemCorrect,
    },
    {
      id: 'ct-t4', label: 'Numbers and chance', type: 'choice', estMinutes: 4, facets: ['CT4'],
      loadContent: () => import('../../../content/critical/ct-t4.js'),
      mount: statistical.mount, score: statistical.score, itemCorrect: statistical.itemCorrect,
    },
  ],
});
