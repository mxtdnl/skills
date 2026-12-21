// Runs one step (a self-report or a task) of one skill within a sitting and stores it.
//
// The runner is the only code that turns a step's raw responses into a TaskAttempt or
// SelfReport record: it picks the item pool for the sitting's mode and form, builds the step
// context, collects responses, calls the step's pure score() function, and saves the result.
// Steps never write to storage themselves.
//
// Autosave (S5). The record is saved as soon as the step starts (status "in-progress"), again
// after every response, and once more, scored, on completion (status "complete"). Passing the
// in-progress record back as `existing` resumes the step at the next unanswered item: the
// step reads ctx.resume (the responses already recorded) and carries on from there.
//
// Active time (S14, schema 5). `activeMs` on the record is the time the step was on screen:
// mounted, with the page visible, summed over every visit (a resumed step adds to it). Time
// with the page hidden, closed or on another view is not counted; time with the page visible
// but the student away from the device is. It is recorded for the pilot (estimated durations,
// docs/DATA-SCHEMA.md) and never scored. An in-progress record saved before schema 5 has no
// `activeMs`; resuming it does not start one, so no record carries a partial total.
//
// Response scale (S18, schema 8, D-72). A new self-report records the participant's arm
// (`responseScale`, assignResponseScale); the component reads it from ctx.responseScale.
//
// Two stimuli per form (S20, schema 9). A task whose manifest sets `multiStimulus: true` (CR-T1,
// CR-T2, CU-T2, CO-T2) shows every item of an assessment form, in an order drawn from the
// sitting's seed when the attempt starts and stored as `stimulusOrder` (common/stimuli.js);
// ctx.items is in that order. A timed task asks for a timer per stimulus with
// ctx.createTimer(limitMs, { key: itemId }) and ends it with ctx.endTimer(): each stimulus's
// timing log is kept in `timings`, and `timing` totals them. On completion the scorer's
// `stimulusScores` are stored with the record.

import { createRng, seedFromString } from '../core/rng.js';
import { createTimer } from '../core/timing.js';
import { newAttemptId, newSelfReportId } from '../core/ids.js';
import { SCHEMA_VERSION, SCORING_VERSION } from '../core/version.js';
import { validateContent } from './registry.js';
import { assignResponseScale } from './common/self-report-score.js';
import { drawStimulusOrder, resumeOrder, orderItems } from './common/stimuli.js';

/**
 * The timing log of a task with a timer per stimulus: limitMs is the base limit per stimulus,
 * extendedMs and pausedMs are summed, expired is true if any stimulus expired.
 * @param {{ limitMs: number | null, multiplier: number, extendedMs: number, pausedMs: number, expired: boolean }[]} logs
 */
export function totalTiming(logs) {
  return {
    limitMs: logs[0].limitMs,
    multiplier: logs[0].multiplier,
    extendedMs: logs.reduce((n, l) => n + l.extendedMs, 0),
    pausedMs: logs.reduce((n, l) => n + l.pausedMs, 0),
    expired: logs.some((l) => l.expired),
  };
}

/**
 * Items for a sitting. Practice sittings get the practice pool; assessment sittings get form A
 * or B. The pools never mix (global rule).
 * @param {{ formA: object[], formB: object[], practice: object[] }} content
 * @param {'practice' | 'assessment'} mode
 * @param {string} formId
 * @returns {object[]}
 */
export function itemsFor(content, mode, formId) {
  if (mode === 'practice') {
    if (formId !== 'practice') throw new RangeError('itemsFor: practice mode uses formId "practice"');
    return content.practice.slice();
  }
  if (mode === 'assessment') {
    if (formId === 'A') return content.formA.slice();
    if (formId === 'B') return content.formB.slice();
    throw new RangeError(`itemsFor: unknown assessment form "${formId}"`);
  }
  throw new RangeError(`itemsFor: unknown mode "${mode}"`);
}

/**
 * The form a participant takes first: the parity of a hash (FNV-1a, rng.js seedFromString) of
 * their participant ID. Even means A first, odd means B first, which splits a cohort roughly in
 * half between A-then-B and B-then-A (audit D-2). Because it depends only on the code, a
 * student who re-enters their code on another device keeps the same order.
 * @param {string} participantId
 * @returns {'A' | 'B'}
 */
export function firstForm(participantId) {
  return seedFromString(participantId) % 2 === 0 ? 'A' : 'B';
}

/**
 * True for an assessment sitting at the end of the programme: a programme sitting whose code
 * ends in E (`programme.end`, schema 6; D-2 and D-63, decided 2026-12-17). The window number sets
 * only the form (assignForm). Only these sittings show a self-report's retrospective items
 * (audit D-5).
 * @param {object} sitting
 * @returns {boolean}
 */
export function isProgrammeEnd(sitting) {
  return Boolean(sitting && sitting.mode === 'assessment' && sitting.programme && sitting.programme.end === true);
}

/** @param {'A' | 'B'} formId */
export const otherForm = (formId) => (formId === 'A' ? 'B' : 'A');

/**
 * Form for a new assessment sitting of one skill.
 *   - Programme sittings: the window number in the sitting code decides. Odd windows (1, the
 *     start of the programme) get the participant's first form; even windows (2, the end) get
 *     the other. This holds even if the student's browser data was lost in between.
 *   - Self-directed sittings: the other form from the participant's most recent assessment
 *     sitting of the same skill, or their first form if there is none.
 * @param {{ participantId: string, programmeWindow?: number | null, previousFormId?: string | null }} args
 * @returns {'A' | 'B'}
 */
export function assignForm({ participantId, programmeWindow = null, previousFormId = null }) {
  const first = firstForm(participantId);
  if (programmeWindow !== null) return programmeWindow % 2 === 1 ? first : otherForm(first);
  if (previousFormId === 'A' || previousFormId === 'B') return otherForm(previousFormId);
  return first;
}

/**
 * Mount a step, autosave every response, and on completion score it and save the record.
 *
 * @param {object} args
 * @param {object} args.skill        manifest from the registry
 * @param {{ kind: 'task' | 'selfReport', id: string, def: object }} args.step  from stepsFor()
 * @param {object} args.sitting      a valid Sitting record
 * @param {object} args.store        storage adapter (store.js)
 * @param {HTMLElement | null} args.el  where the step renders
 * @param {object | null} [args.existing]  an in-progress record of this step, to resume
 * @param {number} [args.multiplier=1]  accommodation multiplier for timed tasks
 * @param {() => number} [args.now]
 * @param {(error: Error) => void} [args.onSaveError]  called if an autosave fails
 * @param {boolean} [args.withholdRules=false]  the student is in an evaluation cohort (S16, D-69):
 *   practice feedback that discloses a scoring rule is replaced by neutral wording
 * @returns {{ done: Promise<object | null>, cancel: () => Promise<void>, flush: () => Promise<void> }}
 *   done resolves with the completed record, or null if cancelled (the in-progress record stays
 *   saved, so the step can be resumed)
 */
export function runStep({ skill, step, sitting, store, el, existing = null, multiplier = 1, now = () => Date.now(), onSaveError = () => {}, withholdRules = false }) {
  const isTask = step.kind === 'task';
  const type = isTask ? 'taskAttempt' : 'selfReport';
  const listKey = isTask ? 'itemResponses' : 'responses';
  const def = step.def;
  const iso = () => new Date(now()).toISOString();

  if (existing && (existing.status !== 'in-progress' || existing.sittingId !== sitting.id || existing.type !== type)) {
    throw new RangeError('runStep: existing must be an in-progress record of this step in this sitting');
  }

  /** The record as it stands. Mutated in place and saved after every change. */
  const record = existing
    ? structuredClone(existing)
    : {
        type,
        schemaVersion: SCHEMA_VERSION,
        id: isTask ? newAttemptId() : newSelfReportId(),
        sittingId: sitting.id,
        skillId: skill.id,
        ...(isTask ? { taskId: step.id } : {}),
        [listKey]: [],
        ...(isTask ? { rawScore: null } : { responseScale: assignResponseScale(sitting.participantId) }),
        score: null,
        scoringVersion: SCORING_VERSION,
        status: 'in-progress',
        startedAt: iso(),
        updatedAt: iso(),
        completedAt: null,
      };

  // Active time on the step (see the header). doc is null outside a browser (unit tests).
  const doc = el && el.ownerDocument ? el.ownerDocument : null;
  const tracking = !existing || typeof existing.activeMs === 'number';
  if (tracking && typeof record.activeMs !== 'number') record.activeMs = 0;
  let committedMs = tracking ? record.activeMs : 0;
  let since = null;
  const startClock = () => { if (tracking && since === null && !(doc && doc.visibilityState === 'hidden')) since = now(); };
  const stopClock = () => { if (since !== null) { committedMs += Math.max(0, now() - since); since = null; } };
  const activeNow = () => Math.round(committedMs + (since === null ? 0 : Math.max(0, now() - since)));

  let cleanup = null;
  let mounted = false;
  let cancelled = false;
  let timer = null;
  /** The stimulus the current timer belongs to (S20), or null for a task with one timer. */
  let timerKey = null;
  let finish = () => {};
  let queue = Promise.resolve();

  // Saves run one after another, in order, so a later response never lands before an earlier one.
  const save = () => {
    const snapshot = structuredClone(record);
    queue = queue.then(() => store.save(type, snapshot)).then(() => {}, (e) => onSaveError(e));
    return queue;
  };
  const touch = () => {
    record.updatedAt = iso();
    if (tracking) record.activeMs = activeNow();
    if (timer && record.status === 'in-progress') record.timerSnapshot = timerKey === null ? timer.snapshot() : { ...timer.snapshot(), key: timerKey };
  };
  /** Stop the current per-stimulus timer and keep its log (S20). */
  const endKeyedTimer = () => {
    if (!timer || timerKey === null) return;
    if (!Array.isArray(record.timings)) record.timings = [];
    if (!record.timings.some((t) => t.itemId === timerKey)) record.timings.push({ itemId: timerKey, ...timer.stop() });
    timer = null;
    timerKey = null;
    delete record.timerSnapshot;
  };

  const done = (async () => {
    const content = await def.loadContent();
    const problems = validateContent(content);
    if (problems.length) throw new TypeError(`Content for ${skill.id}/${step.id} is invalid:\n${problems.join('\n')}`);
    let items = itemsFor(content, sitting.mode, sitting.formId);
    // End-of-programme retrospective items follow the form's own items (self-reports only).
    if (!isTask && isProgrammeEnd(sitting) && Array.isArray(content.retrospective)) items.push(...content.retrospective);
    const taskSeed = seedFromString(`${sitting.seed}:${skill.id}:${step.id}`);
    // S20: a multi-stimulus task shows the form's stimuli in a stored, seeded order.
    if (isTask && def.multiStimulus && sitting.mode === 'assessment') {
      if (!Array.isArray(record.stimulusOrder)) {
        record.stimulusOrder = existing ? resumeOrder(items, record.itemResponses, taskSeed) : drawStimulusOrder(items, taskSeed);
      }
      items = orderItems(items, record.stimulusOrder);
    }
    const rng = createRng(taskSeed);
    if (cancelled) return null; // cancelled while content was loading: nothing to save
    if (!existing) save();
    mounted = true;
    startClock();
    const onVisibility = () => {
      if (doc.visibilityState === 'hidden') { stopClock(); touch(); save(); } else startClock();
    };
    if (doc && tracking) doc.addEventListener('visibilitychange', onVisibility);

    const finished = new Promise((resolve) => {
      finish = resolve;
      const ctx = {
        skillId: skill.id,
        taskId: step.id,
        kind: step.kind,
        mode: sitting.mode,
        formId: sitting.formId,
        /**
         * Self-reports only (S18, D-72): the participant's response-scale arm, as recorded on the
         * record, so a resumed self-report keeps the scale it started with.
         */
        ...(isTask ? {} : { responseScale: record.responseScale === 'frequency' ? 'frequency' : 'agreement' }),
        /** True in an end-of-programme sitting (retrospective items are then among ctx.items). */
        programmeEnd: isProgrammeEnd(sitting),
        /**
         * True in practice while the student is in an evaluation cohort (S16, D-69): feedback that
         * discloses a scoring rule gives way to the neutral wording of content/common/withheld.js.
         */
        withholdRules: sitting.mode === 'practice' && Boolean(withholdRules),
        items,
        rng,
        /** A generator for one item, the same on every mount, so a resumed step shows the same order. */
        rngFor: (itemId) => createRng(seedFromString(`${taskSeed}:${itemId}`)),
        /** Responses already recorded (when resuming). Continue from the next item. */
        resume: structuredClone(record[listKey]),
        now,
        /**
         * Create the step's timer, with the participant's accommodation applied; restored when
         * resuming. With opts.key (S20), one timer per stimulus: the key is the item ID, a saved
         * timer is restored only for its own stimulus (a snapshot saved before S20 has no key and
         * belongs to the first stimulus), and creating a timer for another stimulus ends the
         * current one.
         */
        createTimer(limitMs, opts = {}) {
          const { key = null, ...timerOpts } = opts;
          if (key !== null && timer && timerKey !== null && timerKey !== key) endKeyedTimer();
          let restore = record.timerSnapshot;
          if (restore && key !== null && restore.key !== undefined && restore.key !== key) restore = null;
          if (restore && key !== null && restore.key === undefined && items[0] && items[0].id !== key) restore = null;
          if (restore && key !== null && Array.isArray(record.timings) && record.timings.some((t) => t.itemId === key)) restore = null;
          if (restore) { const { key: _k, ...rest } = restore; restore = rest; }
          // A timer saved while running (the page was closed or reloaded) resumes paused, as at
          // the moment it was last saved: time away from the page is not counted.
          if (restore && restore.state === 'running') {
            const at = Math.min(now(), Date.parse(record.updatedAt));
            restore = {
              ...restore,
              state: 'paused',
              pausedAt: at,
              remainingMs: restore.limitMs === null ? null : Math.max(0, restore.endAt - at),
              endAt: null,
            };
          }
          timer = restore
            ? createTimer({ now, ...timerOpts, limitMs: restore.limitMs, multiplier: restore.multiplier, restore })
            : createTimer({ limitMs, multiplier, now, ...timerOpts });
          timerKey = key;
          return timer;
        },
        /**
         * S20: the current stimulus is finished. Stops its timer and keeps its timing log in
         * `timings`; saved with the next response or checkpoint.
         */
        endTimer() { endKeyedTimer(); },
        /**
         * Record one item response and autosave. shownAt is epoch ms from ctx.now().
         * @param {{ itemId: string, response: *, shownAt: number, answeredAt?: number | null }} r
         * @returns {Promise<void>} resolves when saved
         */
        record({ itemId, response, shownAt, answeredAt = now() }) {
          record[listKey].push({
            itemId,
            response: response === undefined ? null : response,
            rtMs: answeredAt === null ? null : Math.max(0, answeredAt - shownAt),
            shownAt: new Date(shownAt).toISOString(),
          });
          touch();
          return save();
        },
        /** Save the timer state without a response (for example, after a pause). */
        checkpoint() { touch(); return save(); },
        complete: () => resolve(),
      };
      cleanup = def.mount(el, ctx) || null;
    });

    await finished;
    if (doc && tracking) doc.removeEventListener('visibilitychange', onVisibility);
    if (cleanup) cleanup();
    if (cancelled) { await queue; return null; }
    stopClock();
    if (tracking) record.activeMs = activeNow();

    if (timerKey !== null) endKeyedTimer();
    if (Array.isArray(record.timings) && record.timings.length) record.timing = totalTiming(record.timings);
    else if (timer) record.timing = timer.stop();
    delete record.timerSnapshot;
    const result = def.score(record, items);
    if (isTask) record.rawScore = result.rawScore === undefined ? null : result.rawScore;
    record.score = result.score === undefined ? null : result.score;
    // Self-reports (scoringVersion 1.0.0-draft): retrospective means and response-quality
    // indicators, kept for the coach view and never shown to the student.
    if (!isTask && result.retrospective !== undefined) record.retrospective = result.retrospective;
    if (!isTask && result.quality !== undefined) record.quality = result.quality;
    // Tasks with no automated score (scoringVersion 1.3.0-draft: the communication rewrite) say
    // whether the attempt holds work for a coach to score.
    if (isTask && typeof result.coachScorable === 'boolean') record.coachScorable = result.coachScorable;
    // CM-T3 (scoringVersion 1.7.0-draft, D-29): how many rewrites are the original unchanged.
    if (isTask && Number.isInteger(result.unchangedRewrites)) record.unchangedRewrites = result.unchangedRewrites;
    // Multi-stimulus tasks (scoringVersion 1.10.0-draft, S20): the score of each stimulus.
    if (isTask && Array.isArray(result.stimulusScores)) record.stimulusScores = result.stimulusScores;
    record.scoringVersion = SCORING_VERSION;
    record.status = 'complete';
    record.updatedAt = iso();
    record.completedAt = record.updatedAt;
    await queue;
    return store.save(type, structuredClone(record));
  })();

  return {
    done,
    /** Stop without completing. Pauses the timer and saves, so the step resumes where it was. */
    async cancel() {
      if (cancelled) return;
      cancelled = true;
      if (timer && timer.state === 'running') timer.pause();
      if (mounted) { stopClock(); touch(); save(); }
      finish();
      await queue;
    },
    /** Resolves when every pending autosave has finished. */
    flush: () => queue,
  };
}

/**
 * runStep for a task, kept for the S3 call shape: runTask({ skill, task, sitting, store, el }).
 * @param {object} args  as runStep, with `task` (one entry of skill.tasks) in place of `step`
 */
export function runTask({ task, ...rest }) {
  return runStep({ ...rest, step: { kind: 'task', id: task.id, def: task } });
}
