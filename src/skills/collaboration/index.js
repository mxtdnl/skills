// Collaboration skill module (docs/CONSTRUCTS.md section 1). S6: self-report
// (content/collaboration/self-report.js). S10b: two tasks.
//   CO-T1 Team situations (situational judgement test, facets CO1 to CO3): rate four responses to
//         each of 10 team situations (sjt.js, sjt-score.js). Not scored until an expert panel
//         supplies the keys (docs/OPEN-DECISIONS.md D-4).
//   CO-T2 Team decision (hidden-profile task with disclosed scripted teammates, facet CO1): share
//         facts, ask teammates, propose a decision (team.js, team-model.js).
// The legacy Public Goods Game is removed and nothing is ported from it (audit A-5, F-1). Real
// collaborative behaviour is best evidenced by peer evaluation of real group work, planned for a
// later integration with Hult systems (CO-T3; audit section 3, point 3); the results page says so.
// Scoring: docs/SCORING.md, Collaboration tasks.

import { skillManifest } from '../common/manifest.js';
import { report } from './report.js';
import * as sjt from './sjt.js';
import { score as sjtScore, DISABLED_MESSAGE } from './sjt-score.js';
import * as team from './team.js';
import { score as teamScore } from './team-model.js';

const manifest = skillManifest('collaboration', {
  loadSelfReport: () => import('../../../content/collaboration/self-report.js'),
  loadResults: () => import('../../../content/collaboration/results.js'),
  report,
  // PROVISIONAL: estimated minutes, to be replaced by pilot timings (docs/VALIDATION-PLAN.md).
  // Neither task is timed. CO-T2 has two cases since S20 (modelled 13.0 minutes); since S21 a turn
  // limit per case (modelled 11.1 minutes, docs/TIMING.md).
  tasks: [
    {
      id: 'co-t1', label: 'Team situations', type: 'situational-judgement', estMinutes: 10, facets: ['CO1', 'CO2', 'CO3'],
      loadContent: () => import('../../../content/collaboration/co-t1.js'),
      mount: sjt.mount, score: sjtScore,
      // Shown on the results page when the attempt has no score (src/app/views/results.js).
      unscoredNote: DISABLED_MESSAGE,
    },
    {
      id: 'co-t2', label: 'Team decision', type: 'hidden-profile', estMinutes: 12, facets: ['CO1'],
      multiStimulus: true,
      loadContent: () => import('../../../content/collaboration/co-t2.js'),
      mount: team.mount, score: teamScore,
    },
  ],
});

/** Shown on the results page of this skill (src/app/views/results.js). */
manifest.resultsNote = {
  title: 'What these results can and cannot show',
  text: 'These tasks show what you know about effective responses in team situations, and how you share and ask for information with scripted teammates. They cannot show how you actually work in a real group. Real collaborative skill is best shown through feedback from the people you work with, such as structured peer evaluation of real group work. Peer evaluation is planned for a later version, linked to Hult\'s own systems.',
};

export default manifest;
