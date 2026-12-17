// A cohort of participants' export files for the cohort view tests (S13). Not a test file.
//
// Each participant is run through the real runner and scorers (runScripted, from
// tests/export-fixture.mjs): programme sittings at window 1 and window 2 of every skill, with the
// form set by the participant's code as in the tool, so about half take form A first. Their
// self-report answers and their CT-T2 and CT-T4 choices are then varied with a seeded generator
// around a per-participant level, so that item statistics have variance; every record is then
// rescored with the real scorers, so the scores are exactly what the tool would store.
// Consent (b) and the language question vary by position: every fourth participant has not
// agreed to programme evaluation, and every third did not answer the language question.

import { MemoryAdapter } from '../src/core/store.js';
import { SKILL_CATALOGUE, stepsFor } from '../src/skills/registry.js';
import { newProgrammeSittings } from '../src/app/progress.js';
import { newParticipantId } from '../src/core/ids.js';
import { createRng } from '../src/core/rng.js';
import { SCHEMA_VERSION } from '../src/core/version.js';
import { buildExport } from '../src/report/export.js';
import { rescoreRecords } from '../src/report/rescore.js';
import { runScripted, registry as loadRegistry } from './export-fixture.mjs';

/** Item content by ID for every step of every skill. */
async function itemIndex(reg) {
  const map = new Map();
  for (const c of SKILL_CATALOGUE) {
    const skill = reg.get(c.id);
    for (const def of [skill.selfReport, ...skill.tasks]) {
      const content = await def.loadContent();
      for (const pool of ['formA', 'formB', 'practice', 'retrospective']) for (const it of content[pool] || []) map.set(it.id, it);
    }
  }
  return map;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * @param {{ n?: number, seed?: number, reg?: object }} [options]
 * @returns {Promise<{ registry: object, files: { name: string, text: string, bundle: object, consent: boolean, language: string | null }[] }>}
 */
export async function cohortFiles({ n = 12, seed = 7, reg = null } = {}) {
  const r = reg || await loadRegistry();
  const items = await itemIndex(r);
  const rng = createRng(seed);
  const random = (bytes) => { for (let i = 0; i < bytes.length; i += 1) bytes[i] = rng.int(256); };
  const order = SKILL_CATALOGUE.map((s) => s.id);
  const files = [];
  for (let k = 0; k < n; k += 1) {
    const id = newParticipantId(random);
    const consent = k % 4 !== 3;
    const language = k % 3 === 2 ? null : (k % 2 ? 'yes' : 'no');
    const p = {
      type: 'participant', schemaVersion: SCHEMA_VERSION, id, createdAt: '2026-09-01T09:00:00.000Z',
      consent: { noticeVersion: 'consent-2026-11-27', givenAt: '2026-09-01T09:00:00.000Z', toolUse: true, programmeEvaluation: consent, languageBackground: language !== null },
      ...(language !== null ? { languageBackground: { englishFirstLanguage: language } } : {}),
    };
    const store = new MemoryAdapter();
    await store.save('participant', p);
    const clock = { t: Date.parse('2026-09-07T09:00:00.000Z') + k * 3600000 };
    for (const window of [1, 2]) {
      if (window === 2) clock.t = Date.parse('2027-06-07T09:00:00.000Z') + k * 3600000;
      for (const s of newProgrammeSittings({ participant: p, code: `SEP26-${window}${window === 2 ? 'E' : ''}`, window, end: window === 2, skillOrder: order, now: () => clock.t })) {
        s.seed = 5000 + k * 10 + window;
        await store.save('sitting', s);
        const skill = r.get(s.skillId);
        for (const step of stepsFor(skill, s.mode)) await runScripted({ skill, step, sitting: s, store, clock });
        await store.save('sitting', { ...s, completedAt: new Date(clock.t).toISOString() });
      }
    }
    // Vary the answers around a level for this participant (higher at the end of the programme).
    const all = { sitting: await store.list('sitting'), taskAttempt: await store.list('taskAttempt'), selfReport: await store.list('selfReport') };
    const windowOf = new Map(all.sitting.map((s) => [s.id, s.programme.window]));
    const level = 1 + rng.int(5);
    for (const rec of all.selfReport) {
      for (const x of rec.responses) {
        const it = items.get(x.itemId);
        const v = clamp(level + (windowOf.get(rec.sittingId) === 2 ? 1 : 0) + rng.int(3) - 1, 1, 5);
        x.response = it && it.keying === '-' ? 6 - v : v;
      }
    }
    for (const rec of all.taskAttempt.filter((a) => a.taskId === 'ct-t2' || a.taskId === 'ct-t4')) {
      for (const x of rec.itemResponses) {
        const it = items.get(x.itemId);
        const right = rng.int(6) < level + (windowOf.get(rec.sittingId) === 2 ? 1 : 0);
        x.response = { ...x.response, choice: right ? it.key : (it.key + 1 + rng.int(3)) % 4 };
      }
    }
    const { records } = await rescoreRecords(all, r, { onlyOutdated: false });
    for (const t of ['sitting', 'selfReport', 'taskAttempt']) for (const rec of records[t]) await store.save(t, rec);
    const bundle = await buildExport(store, { now: () => Date.parse('2027-06-08T10:00:00.000Z') + k * 1000 });
    files.push({ name: `skills5c-${id}-2027-06-08.json`, text: JSON.stringify(bundle), bundle, consent, language });
  }
  return { registry: r, files };
}
