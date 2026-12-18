// Progress, windows, forms and programme sittings: the rules of the application shell, as pure
// functions over the stored records. No DOM and no storage access, so they are unit-tested in
// tests/progress.test.mjs.
//
// `data` is { participant, sittings, attempts, selfReports }, as loaded by loadData().
//
// Rules (docs/ARCHITECTURE.md, Application shell):
//   - A sitting covers one skill in one mode. Its steps are stepsFor(skill, mode): the
//     self-report (assessment only), then the tasks, in order.
//   - Practice sittings are unlimited, never counted as evidence, and have no window.
//   - Assessment sittings belong to a window: "self" (started by the student from a skill page)
//     or "programme:<code>" (started with a coach's sitting code). A participant has at most one
//     assessment sitting per skill per window.
//   - A programme code starts a full battery: one assessment sitting per available skill, in the
//     fixed canonical order, recorded in each sitting's `programme.skillOrder`.

import { SCHEMA_VERSION, APP_VERSION, SCORING_VERSION } from '../core/version.js';
import { newSittingId } from '../core/ids.js';
import { randomSeed } from '../core/rng.js';
import { stepsFor } from '../skills/registry.js';
import { assignForm } from '../skills/runner.js';

export const SELF_WINDOW = 'self';
export const programmeWindowId = (code) => `programme:${code}`;

/** Load every record the shell needs. */
export async function loadData(store) {
  const [participants, sittings, attempts, selfReports] = await Promise.all([
    store.list('participant'), store.list('sitting'), store.list('taskAttempt'), store.list('selfReport'),
  ]);
  const participant = participants[0] || null;
  const mine = participant ? sittings.filter((s) => s.participantId === participant.id) : [];
  const ids = new Set(mine.map((s) => s.id));
  return {
    participant,
    sittings: mine.sort(byStart),
    attempts: attempts.filter((a) => ids.has(a.sittingId)),
    selfReports: selfReports.filter((r) => ids.has(r.sittingId)),
  };
}

function byStart(a, b) {
  return a.startedAt === b.startedAt ? a.id.localeCompare(b.id) : a.startedAt.localeCompare(b.startedAt);
}

/**
 * Normalise a coach's sitting code: upper case, spaces removed. The format is 2 to 12 letters
 * or digits, a hyphen, a window digit and, at the end of the programme only, the letter E: for
 * example "SEP26-1" (start of programme) and "SEP26-2E" (end). The E is the only thing that marks
 * the end (D-2): "SEP26-2" is a second window that is not the end, such as pilot window 2.
 * Returns null if malformed.
 * @param {string} input
 * @returns {{ code: string, window: number, end: boolean } | null}
 */
export function parseSittingCode(input) {
  if (typeof input !== 'string') return null;
  const code = input.toUpperCase().replace(/\s+/g, '');
  const m = /^[A-Z0-9]{2,12}-([1-9])(E?)$/.exec(code);
  return m ? { code, window: Number(m[1]), end: m[2] === 'E' } : null;
}

/** The stored record (attempt or self-report) of one step in one sitting, or null. */
export function recordFor(data, sitting, step) {
  const list = step.kind === 'selfReport'
    ? data.selfReports.filter((r) => r.sittingId === sitting.id && r.skillId === sitting.skillId)
    : data.attempts.filter((a) => a.sittingId === sitting.id && a.taskId === step.id);
  return list.find((r) => r.status === 'complete') || list.find((r) => r.status === 'in-progress') || null;
}

/** @returns {'not-started' | 'in-progress' | 'complete'} */
export function stepState(data, sitting, step) {
  const r = recordFor(data, sitting, step);
  return r ? r.status : 'not-started';
}

/** The first step of a sitting that is not complete, or null when every step is complete. */
export function nextStep(data, sitting, steps) {
  return steps.find((s) => stepState(data, sitting, s) !== 'complete') || null;
}

/** @returns {'not-started' | 'in-progress' | 'complete'} */
export function sittingState(data, sitting, steps) {
  if (!sitting) return 'not-started';
  if (sitting.completedAt || steps.every((s) => stepState(data, sitting, s) === 'complete')) return 'complete';
  return 'in-progress';
}

/** Sittings of one skill in one mode, oldest first. */
export function sittingsOf(data, skillId, mode) {
  return data.sittings.filter((s) => s.skillId === skillId && s.mode === mode);
}

/** The latest practice sitting of a skill, or null. */
export const latestPractice = (data, skillId) => sittingsOf(data, skillId, 'practice').at(-1) || null;

/** The self-directed assessment sitting of a skill (window "self"), or null. */
export const selfAssessment = (data, skillId) => sittingsOf(data, skillId, 'assessment').find((s) => s.windowId === SELF_WINDOW) || null;

/**
 * Status of a skill in one mode, for the hub tile.
 * Practice: the latest practice sitting. Assessment: the latest assessment sitting, any window.
 * @returns {'not-started' | 'in-progress' | 'complete'}
 */
export function modeStatus(data, skill, mode) {
  const sitting = sittingsOf(data, skill.id, mode).at(-1) || null;
  return sittingState(data, sitting, stepsFor(skill, mode));
}

/** Latest activity across every record, as an ISO date-time, or null. */
export function lastActivity(data) {
  const times = [];
  if (data.participant) times.push(data.participant.createdAt);
  for (const s of data.sittings) times.push(s.startedAt, s.completedAt);
  for (const r of [...data.attempts, ...data.selfReports]) times.push(r.updatedAt);
  return times.filter(Boolean).sort().at(-1) || null;
}

/** Build a new sitting record (not saved). */
export function newSitting({ participant, skillId, mode, windowId = null, programme = null, formId, now = () => Date.now(), seed = randomSeed() }) {
  return {
    type: 'sitting',
    schemaVersion: SCHEMA_VERSION,
    id: newSittingId(),
    participantId: participant.id,
    skillId,
    mode,
    windowId,
    programme,
    formId: mode === 'practice' ? 'practice' : formId,
    seed,
    appVersion: APP_VERSION,
    scoringVersion: SCORING_VERSION,
    startedAt: new Date(now()).toISOString(),
    completedAt: null,
  };
}

/** Form for a new self-directed assessment sitting of a skill. */
export function formForSelfAssessment(data, skillId) {
  const previous = sittingsOf(data, skillId, 'assessment').at(-1);
  return assignForm({ participantId: data.participant.id, previousFormId: previous ? previous.formId : null });
}

/**
 * Can a self-directed assessment of this skill be started? One per skill in the "self" window.
 * @returns {{ ok: boolean, reason?: string, sitting?: object }}
 */
export function canStartSelfAssessment(data, skillId) {
  const existing = selfAssessment(data, skillId);
  if (existing) return { ok: false, reason: 'exists', sitting: existing };
  if (activeProgramme(data)) return { ok: false, reason: 'programme' };
  return { ok: true };
}

/** Every programme sitting with this code, in battery order. */
export function programmeSittings(data, code) {
  return data.sittings.filter((s) => s.programme && s.programme.code === code).sort((a, b) => a.programme.position - b.programme.position);
}

/**
 * The programme battery in progress, if any: the most recent programme code with an incomplete
 * sitting. Returns { code, window, skillOrder, sittings } or null.
 * @param {object} data
 * @param {(skillId: string) => object | undefined} [getSkill]  registry lookup, to judge completeness by steps
 */
export function activeProgramme(data, getSkill) {
  const codes = [...new Set(data.sittings.filter((s) => s.programme).map((s) => s.programme.code))];
  for (const code of codes.reverse()) {
    const sittings = programmeSittings(data, code);
    const incomplete = sittings.some((s) => {
      if (s.completedAt) return false;
      const skill = getSkill && getSkill(s.skillId);
      return skill ? sittingState(data, s, stepsFor(skill, 'assessment')) !== 'complete' : true;
    });
    if (incomplete) return { code, window: sittings[0].programme.window, skillOrder: sittings[0].programme.skillOrder, sittings };
  }
  return null;
}

/**
 * Check a programme code before starting a battery.
 * @returns {{ ok: true, code: string, window: number, end: boolean } | { ok: false, reason: 'format' | 'used' | 'active' | 'empty' }}
 */
export function checkProgrammeCode(data, input, skillOrder) {
  const parsed = parseSittingCode(input);
  if (!parsed) return { ok: false, reason: 'format' };
  if (programmeSittings(data, parsed.code).length) return { ok: false, reason: 'used' };
  if (activeProgramme(data)) return { ok: false, reason: 'active' };
  if (!skillOrder.length) return { ok: false, reason: 'empty' };
  return { ok: true, ...parsed };
}

/**
 * The sittings of a new programme battery (not saved): one assessment sitting per skill, in the
 * fixed order given, each recording the order and its position in it. The form of every skill is
 * set by the window number (assignForm).
 */
export function newProgrammeSittings({ participant, code, window, end = false, skillOrder, now = () => Date.now(), data = null, getSkill = null }) {
  const formId = assignForm({ participantId: participant.id, programmeWindow: window });
  return skillOrder.map((skillId, position) => {
    const sitting = newSitting({
      participant,
      skillId,
      mode: 'assessment',
      windowId: programmeWindowId(code),
      programme: { code, window, end: Boolean(end), skillOrder: skillOrder.slice(), position },
      formId,
      now,
    });
    const skill = getSkill && getSkill(skillId);
    sitting.practiceExposure = data && skill ? practiceExposure(data, skill, sitting.startedAt) : null;
    return sitting;
  });
}

/**
 * Practice exposure before a programme sitting (S16, D-69 option b; docs/DATA-SCHEMA.md,
 * Practice exposure): for every task of the skill that has a practice step, the practice task
 * attempts in this browser started before `before`, how many of them were completed, and their
 * total active time. A snapshot taken when the programme sitting is created, so practice after
 * it never changes it. `activeMs` is null when any counted attempt has no recorded active time
 * (attempts from before schema 5).
 * @param {object} data    loadData() result
 * @param {object} skill   manifest
 * @param {string} before  ISO date-time
 * @returns {{ recordedAt: string, tasks: { taskId: string, attempts: number, completed: number, activeMs: number | null }[] }}
 */
export function practiceExposure(data, skill, before) {
  const practiceIds = new Set(sittingsOf(data, skill.id, 'practice').map((s) => s.id));
  const tasks = stepsFor(skill, 'practice').filter((s) => s.kind === 'task').map((step) => {
    const list = data.attempts.filter((a) => practiceIds.has(a.sittingId) && a.taskId === step.id && a.startedAt < before);
    const timed = list.every((a) => typeof a.activeMs === 'number');
    return {
      taskId: step.id,
      attempts: list.length,
      completed: list.filter((a) => a.status === 'complete').length,
      activeMs: timed ? list.reduce((t, a) => t + a.activeMs, 0) : null,
    };
  });
  return { recordedAt: before, tasks };
}

/**
 * The next step of a programme battery: the first incomplete step of the first incomplete
 * sitting, in the fixed order. Returns { sitting, step } or null.
 */
export function nextProgrammeStep(data, programme, getSkill) {
  for (const s of programme.sittings) {
    const skill = getSkill(s.skillId);
    if (!skill) continue;
    const step = nextStep(data, s, stepsFor(skill, 'assessment'));
    if (step) return { sitting: s, step };
  }
  return null;
}

/**
 * May this step be started now? Practice steps may be taken in any order. Assessment steps are
 * taken in order; in a programme battery, every earlier skill must be complete first.
 */
export function stepAllowed(data, sitting, step, steps, getSkill) {
  if (sitting.mode === 'practice') return true;
  const first = nextStep(data, sitting, steps);
  if (!first || first.id !== step.id) return stepState(data, sitting, step) === 'complete';
  if (sitting.programme && getSkill) {
    const earlier = programmeSittings(data, sitting.programme.code).filter((s) => s.programme.position < sitting.programme.position);
    return earlier.every((s) => {
      const skill = getSkill(s.skillId);
      return !skill || sittingState(data, s, stepsFor(skill, 'assessment')) === 'complete';
    });
  }
  return true;
}

/**
 * Is a programme battery complete? Every sitting of the code is complete: by `completedAt`, or,
 * when a registry lookup is given, by its steps.
 */
function batteryComplete(data, code, getSkill) {
  const sittings = programmeSittings(data, code);
  return sittings.length > 0 && sittings.every((s) => {
    if (s.completedAt) return true;
    const skill = getSkill && getSkill(s.skillId);
    return skill ? sittingState(data, s, stepsFor(skill, 'assessment')) === 'complete' : false;
  });
}

/**
 * Evaluation-cohort gating (S16, D-69 options a and b, decided by the owner 2026-12-18;
 * docs/DATA-SCHEMA.md, Evaluation cohort). A student is in an evaluation cohort when:
 *   - they have an assessment programme sitting whose code does not end in E (a start sitting,
 *     complete or not), and
 *   - no end battery (a code ending in E, `programme.end`) is complete that was started after
 *     their latest start sitting.
 * While this holds, the tool withholds every explanation that discloses a scoring rule. Consent
 * plays no part: every student in a programme is treated alike, so the cohort is not split by an
 * answer that can change later. A self-directed sitting never puts a student in the cohort.
 *
 * An end battery in progress does not end the cohort: everything is shown again once it is
 * complete. A new start sitting after a completed end battery starts a new cohort.
 *
 * @param {object} data  loadData() result
 * @param {(skillId: string) => object | undefined} [getSkill]  registry lookup, to judge completeness by steps
 * @returns {{ inCohort: boolean, startCode: string | null, endCode: string | null }}
 *   startCode: the latest start code; endCode: the completed end code that closed it, if any
 */
export function evaluationCohort(data, getSkill) {
  const programme = data.sittings.filter((s) => s.mode === 'assessment' && s.programme);
  const starts = programme.filter((s) => s.programme.end !== true);
  if (!starts.length) return { inCohort: false, startCode: null, endCode: null };
  const latestStart = starts.reduce((a, b) => (byStart(a, b) >= 0 ? a : b));
  const endCodes = [...new Set(programme.filter((s) => s.programme.end === true).map((s) => s.programme.code))];
  const closing = endCodes.find((code) => {
    const first = programmeSittings(data, code)[0];
    return first.startedAt >= latestStart.startedAt && batteryComplete(data, code, getSkill);
  }) || null;
  return { inCohort: closing === null, startCode: latestStart.programme.code, endCode: closing };
}

/** True while explanations that disclose a scoring rule are withheld (evaluationCohort). */
export const withholdRules = (data, getSkill) => evaluationCohort(data, getSkill).inCohort;
