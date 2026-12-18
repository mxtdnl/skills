// Gathers what the results views and the printed report need (S11): the latest complete
// assessment sitting of each skill and its results model, with the skill's draft results content.

import { skillResults, completedAssessments } from './model.js';

/** A skill's results content (content/<skill>/results.js), or empty content if it has none. */
export async function loadResultsContent(skill) {
  if (typeof skill.loadResults !== 'function') return { measures: {}, suggestions: [] };
  const mod = await skill.loadResults();
  return { measures: mod.measures || {}, suggestions: mod.suggestions || [] };
}

/**
 * The latest complete assessment sitting of each skill that has one, in the order given (the
 * canonical order; never sorted by any score).
 * @returns {Promise<{ skill: object, sitting: object, model: object }[]>}
 */
export async function latestResults(data, skills, { withhold = false } = {}) {
  const out = [];
  for (const skill of skills) {
    const done = completedAssessments(data, skill);
    if (!done.length) continue;
    const sitting = done.at(-1);
    out.push({ skill, sitting, model: skillResults(skill, data, sitting, await loadResultsContent(skill), { withhold }) });
  }
  return out;
}
