// Starting one practice task directly (S11): used by the development suggestions on the results
// page. Practice steps may be taken in any order (src/app/progress.js), so a suggestion can open
// its task at once. Practice uses the practice pool only and is never recorded as evidence.

import { stepsFor } from '../skills/registry.js';
import { latestPractice, sittingState, stepState, newSitting, activeProgramme } from './progress.js';

/** Practice is closed while a programme battery is in progress (as on the skill page). */
export const practiceOpen = (app) => !activeProgramme(app.data, app.getSkill);

/**
 * Open the practice step `stepId` of a skill: in the latest practice sitting if it is still in
 * progress and that step is not done, otherwise in a new practice sitting.
 */
export async function startPractice(app, skill, stepId) {
  const steps = stepsFor(skill, 'practice');
  const step = steps.find((s) => s.id === stepId);
  if (!step) throw new RangeError(`startPractice: ${skill.id} has no practice step "${stepId}"`);
  let sitting = latestPractice(app.data, skill.id);
  if (!sitting || sittingState(app.data, sitting, steps) === 'complete' || stepState(app.data, sitting, step) === 'complete') {
    sitting = newSitting({ participant: app.data.participant, skillId: skill.id, mode: 'practice' });
    await app.store.save('sitting', sitting);
  }
  app.go('run', { sittingId: sitting.id, stepId });
}
