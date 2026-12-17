// Builds a skill manifest from its SKILL_CATALOGUE entry, so the facets and accent are defined in
// one place (src/skills/registry.js). Tasks are added by S7 to S10. Since S11 a skill may also
// give `report` (what its results show for each task, keyed by task id; src/skills/<skill>/report.js)
// and `loadResults` (its draft results content: what each measure captures, development
// suggestions; content/<skill>/results.js).

import { SKILL_CATALOGUE } from '../registry.js';
import { mount } from './self-report.js';
import { selfReportScorer } from './self-report-score.js';

/**
 * @param {string} id  skill id in SKILL_CATALOGUE
 * @param {{ loadSelfReport: () => Promise<object>, tasks?: object[], report?: object, loadResults?: () => Promise<object> }} parts
 */
export function skillManifest(id, { loadSelfReport, tasks = [], report = {}, loadResults }) {
  const entry = SKILL_CATALOGUE.find((s) => s.id === id);
  if (!entry) throw new RangeError(`skillManifest: unknown skill "${id}"`);
  const facets = entry.facets.map((f) => ({ ...f }));
  return {
    id: entry.id,
    label: entry.label,
    accentToken: entry.accentToken,
    facets,
    selfReport: {
      label: 'About you',
      // PROVISIONAL: 16 or 18 statements on 3 or 4 screens (sets A and B, D-1). Set from the
      // scripted typical-pace run (docs/TIMING.md, assumptions D-58: 2.8 to 3.2 minutes, rounded up);
      // to be replaced by pilot timings (activeMs).
      estMinutes: 4,
      loadContent: loadSelfReport,
      mount,
      score: selfReportScorer(facets.map((f) => f.code)),
    },
    tasks: tasks.map((t) => (report[t.id] ? { ...t, report: report[t.id] } : t)),
    ...(loadResults ? { loadResults } : {}),
  };
}
