// A participant's records made by the real runner and the real scoring functions, for the export,
// import and rescore tests (S12). Not a test file. Every step is run through runStep with a
// scripted mount in place of the DOM component: it records responses of the shapes the real
// components record, then completes. Scores are therefore exactly what the tool would store.

import { MemoryAdapter } from '../src/core/store.js';
import { loadSkills, SKILL_MODULES, EXAMPLE_MODULES, SKILL_CATALOGUE, stepsFor } from '../src/skills/registry.js';
import { runStep, assignForm } from '../src/skills/runner.js';
import { newProgrammeSittings, newSitting } from '../src/app/progress.js';
import { loadDictionary } from '../src/skills/creativity/text.js';
import { factsOf, bestOption, YOU, startResponse } from '../src/skills/collaboration/team-model.js';
import { SCHEMA_VERSION } from '../src/core/version.js';

export const PID = 'P-0000-00000';
export const OTHER_PID = 'P-0000-00011';

/** A rewrite with every character RFC 4180 must quote: commas, double quotes, LF and CRLF. */
export const REWRITE_TEXT = 'Dear team, the meeting has moved.\nIt is now at 3pm, in room "B12".\r\nPlease reply "yes", or "no", by Friday.';

export async function registry() {
  await loadDictionary();
  return loadSkills([...SKILL_MODULES, ...EXAMPLE_MODULES]);
}

export function participant({ programmeEvaluation = true, id = PID } = {}) {
  return {
    type: 'participant', schemaVersion: SCHEMA_VERSION, id, createdAt: '2026-09-01T09:00:00.000Z',
    consent: { noticeVersion: 'consent-2026-11-27', givenAt: '2026-09-01T09:00:00.000Z', toolUse: true, programmeEvaluation, languageBackground: false },
  };
}

/** Responses one item gets, in the order recorded. */
function script(taskId, item, i, ctx) {
  const r = (response) => ({ itemId: item.id, response });
  switch (taskId) {
    case 'self-report': return [r(1 + (i % 5)), ...(i === 0 ? [r(4)] : [])]; // one changed answer
    case 'ct-t1': return [r({ selected: i % 2 ? [0] : item.key.slice(), order: [0, 1, 2, 3] })];
    case 'ct-t2': case 'ct-t4': case 'pick': return [r({ choice: i % 3 ? item.key : (item.key + 1) % (item.options || [0, 1]).length, position: 0, order: [0, 1, 2, 3] })];
    case 'ct-t3': return [
      r({ phase: 'initial', choice: i % 2, confidence: [60, 70, 80, 90][i % 4] }),
      ...(item.revision ? [r({ phase: 'revised', choice: item.key, confidence: 80, evidenceId: item.revision.id })] : []),
    ];
    case 'cr-t1': case 'cr-t2': return [
      r({ lines: ['use it as a doorstop'], final: false, elapsedMs: 30000 }),
      r({ lines: ['use it as a doorstop', 'build a small bridge for toy cars', 'grind it into powder for paint', 'mark a finish line in a race'], final: true, elapsedMs: 180000 }),
    ];
    case 'cu-t2': return [r({ lines: ['Why do people choose this queue?', 'How long does the wait take on average?', 'What would happen if the shop opened earlier?'], final: true, elapsedMs: 180000 })];
    case 'cm-t1': return [r({ version: item.key, reason: i % 2 ? item.reasonKey : (item.reasonKey + 1) % item.reasons.length, reasonPosition: 0, reasonOrder: [0, 1, 2, 3] })];
    case 'cm-t2': return [r({ sentence: item.key, problem: i % 2 ? item.problem : 'none-of-these', problemPosition: 0, problemOrder: [0, 1, 2, 3, 4] })];
    case 'cm-t3': return [
      r({ text: 'Dear team,', final: false, stage: 'write', selfCheck: {}, copiedOriginal: false }),
      r({ text: REWRITE_TEXT, final: true, stage: 'check', selfCheck: {}, copiedOriginal: false }),
    ];
    case 'cu-t1': return [
      r({ kind: 'rating', knowledge: 1 + (i % 5), curiosity: 5 - (i % 5) }),
    ];
    case 'co-t1': return [r({ ratings: [1 + (i % 4), 2, 3, 4], order: [0, 1, 2, 3] })];
    case 'co-t2': return [
      // S21: the start response with the case's rules (turn limit, repeats, seed).
      r(startResponse(ctx.mode, 1000 + i)),
      ...factsOf(item, YOU).filter((f) => f.heldBy === YOU).map((f) => r({ kind: 'share', fact: f.id })),
      ...item.teammates.map((t) => r({ kind: 'ask', teammate: t.id, option: item.options[0].id })),
      r({ kind: 'propose', option: bestOption(item) }),
    ];
    default: throw new RangeError(`no script for ${taskId}`);
  }
}

/** Unlocks after the ratings (CU-T1): the first two items. */
function extra(taskId, items) {
  if (taskId !== 'cu-t1') return [];
  return items.slice(0, 2).flatMap((it) => [{ itemId: it.id, response: { kind: 'unlock' } }, { itemId: it.id, response: { kind: 'read', readMs: 4000 } }]);
}

/** Run one step with scripted responses. `stopAfter` leaves it in progress after that many responses. */
export async function runScripted({ skill, step, sitting, store, clock, stopAfter = null }) {
  const now = () => clock.t;
  let handle;
  const def = {
    ...step.def,
    mount(_el, ctx) {
      const list = [...ctx.items.flatMap((item, i) => script(step.id, item, i, ctx)), ...extra(step.id, ctx.items)];
      const go = async () => {
        let n = 0;
        for (const x of list) {
          if (stopAfter !== null && n >= stopAfter) { await handle.cancel(); return; }
          const shownAt = clock.t;
          clock.t += 1500 + (n % 7) * 250;
          await ctx.record({ ...x, shownAt });
          n += 1;
        }
        clock.t += 500;
        ctx.complete();
      };
      queueMicrotask(go);
      return null;
    },
  };
  handle = runStep({ skill, step: { ...step, def }, sitting, store, el: null, now });
  return handle.done;
}

/**
 * Build a store holding one participant with:
 *   - a programme battery at window 1 (all five skills, complete), and at window 2 (all five
 *     skills; the end of the programme, so self-reports carry retrospective means), with
 *     collaboration's last task left in progress;
 *   - a self-directed practice sitting of critical thinking (complete);
 *   - an example-skill assessment sitting (complete).
 */
export async function buildStore({ programmeEvaluation = true, reg = null } = {}) {
  const r = reg || await registry();
  const store = new MemoryAdapter();
  const p = participant({ programmeEvaluation });
  await store.save('participant', p);
  const clock = { t: Date.parse('2026-09-07T09:00:00.000Z') };
  const order = SKILL_CATALOGUE.map((s) => s.id);
  let seed = 1000;
  for (const window of [1, 2]) {
    if (window === 2) clock.t = Date.parse('2027-06-07T09:00:00.000Z');
    const sittings = newProgrammeSittings({ participant: p, code: `SEP26-${window}${window === 2 ? 'E' : ''}`, window, end: window === 2, skillOrder: order, now: () => clock.t });
    for (const s of sittings) {
      s.seed = seed++;
      await store.save('sitting', s);
      const skill = r.get(s.skillId);
      const steps = stepsFor(skill, s.mode);
      let complete = true;
      for (const [k, step] of steps.entries()) {
        const leave = window === 2 && s.skillId === 'collaboration' && k === steps.length - 1;
        await runScripted({ skill, step, sitting: s, store, clock, stopAfter: leave ? 2 : null });
        if (leave) complete = false;
      }
      if (complete) await store.save('sitting', { ...s, completedAt: new Date(clock.t).toISOString() });
    }
  }
  for (const [skillId, mode] of [['critical', 'practice'], ['_example', 'assessment']]) {
    const formId = mode === 'practice' ? 'practice' : assignForm({ participantId: p.id });
    const s = newSitting({ participant: p, skillId, mode, windowId: mode === 'practice' ? null : 'self', formId, now: () => clock.t, seed: seed++ });
    await store.save('sitting', s);
    const skill = r.get(skillId);
    for (const step of stepsFor(skill, mode)) await runScripted({ skill, step, sitting: s, store, clock });
    await store.save('sitting', { ...s, completedAt: new Date(clock.t).toISOString() });
  }
  return { store, registry: r, participant: p };
}

/** Every record in a store, by type, sorted by ID: a comparable snapshot of its state. */
export async function snapshot(store) {
  const out = {};
  for (const t of ['participant', 'sitting', 'taskAttempt', 'selfReport']) out[t] = (await store.list(t)).sort((a, b) => a.id.localeCompare(b.id));
  return out;
}
