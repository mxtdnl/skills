// Curiosity skill module (docs/CONSTRUCTS.md section 2). S6: self-report
// (content/curiosity/self-report.js). S10a: two tasks.
//   CU-T1 Finding out (information seeking with a cost, facet CU1): rate prior knowledge and
//         curiosity for 16 questions, then unlock 6 answers with tokens (seek.js, seek-score.js).
//   CU-T2 Asking questions (question generation, facet CU2): 3 minutes to write questions about a
//         short situation, classified by a transparent rule set (questions.js, questions-score.js).
// CU3 (openness to the unfamiliar) is measured by the self-report only (docs/CONSTRUCTS.md).
// Scoring: docs/SCORING.md, Curiosity tasks. The legacy Information Gap score is not used.

import { skillManifest } from '../common/manifest.js';
import { report } from './report.js';
import { loadDictionary } from '../creativity/text.js';
import * as seek from './seek.js';
import { score as seekScore } from './seek-score.js';
import * as questions from './questions.js';
import { score as questionsScore } from './questions-score.js';

const withDictionary = (load) => async () => {
  const [content] = await Promise.all([load(), loadDictionary()]);
  return content;
};

export default skillManifest('curiosity', {
  loadSelfReport: () => import('../../../content/curiosity/self-report.js'),
  loadResults: () => import('../../../content/curiosity/results.js'),
  report,
  // PROVISIONAL: estimated minutes, to be replaced by pilot timings (docs/VALIDATION-PLAN.md).
  // CU-T1 is untimed; CU-T2 has two situations of 2 minutes each plus instructions since S20 (D-89;
  // modelled 5.5 minutes, docs/TIMING.md).
  tasks: [
    {
      id: 'cu-t1', label: 'Finding out', type: 'information-seeking', estMinutes: 6, facets: ['CU1'],
      loadContent: () => import('../../../content/curiosity/cu-t1.js'),
      mount: seek.mount, score: seekScore,
    },
    {
      id: 'cu-t2', label: 'Asking questions', type: 'question-generation', estMinutes: 6, facets: ['CU2'],
      multiStimulus: true,
      loadContent: withDictionary(() => import('../../../content/curiosity/cu-t2.js')),
      mount: questions.mount, score: questionsScore,
    },
  ],
});
