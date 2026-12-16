#!/usr/bin/env node
// SYNTHETIC pilot data, made only to test the analysis scripts (S15). Not data about any student.
//
//   node analysis/synthetic/make-synthetic.mjs        (npm run synthetic)
//
// Writes analysis/synthetic/SYNTHETIC-cohort-responses.csv.gz and -scores.csv.gz: the cohort CSV
// files that cohort.html would download for an invented pilot of 120 participants. Each
// participant is run through the real runner and scorers (runScripted, tests/export-fixture.mjs),
// as in the cohort view tests (tests/cohort-fixture.mjs); their exported JSON files are then read
// by the cohort view's own import (src/cohort/load.js), so the files have exactly the tool's
// format. The programme code is SYNTH, so analysis/run.mjs labels its report as synthetic.
//
// Every number in the generating model below is invented for testing. None is an estimate of
// anything, and none may be quoted as a property of the items:
//   - a latent level per participant, standard normal; at the retest, the level plus normal
//     noise with SD 0.3;
//   - self-report answers: round(3 + 0.9 x level + normal noise with SD 0.8), kept within 1 to 5
//     and reversed for items keyed "-"; one planted item (NOISE_ITEM) ignores the level;
//   - CT-T2 and CT-T4 answers: correct with probability 1 / (1 + exp(-1.5 (level - b))), b
//     spread evenly from -1 to 1 over a form's items; one planted item (DIF_ITEM) has b higher by
//     1.5 for participants whose first language is not English; form B of CT-T4 has every b
//     higher by 1 (FORM_SHIFT); the other tasks keep the runner fixture's fixed answers;
//   - English first language: "no" 45%, "yes" 45%, not answered 10%; every twentieth
//     participant has not agreed to programme evaluation, so the cohort files leave them out;
//   - retest: half the participants, 14 to 28 days later at window 2 (the other form), except
//     planted pairs at 10 days and 35 days, which the analysis must leave out.

import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { MemoryAdapter } from '../../src/core/store.js';
import { SKILL_CATALOGUE, stepsFor } from '../../src/skills/registry.js';
import { newProgrammeSittings } from '../../src/app/progress.js';
import { newParticipantId, newRecordId } from '../../src/core/ids.js';
import { createRng } from '../../src/core/rng.js';
import { SCHEMA_VERSION } from '../../src/core/version.js';
import { buildExport } from '../../src/report/export.js';
import { rescoreRecords } from '../../src/report/rescore.js';
import { emptyCohort, addFiles, evaluationSet } from '../../src/cohort/load.js';
import { cohortResponsesCsv, cohortScoresCsv } from '../../src/cohort/analysis.js';
import { runScripted, registry as loadRegistry } from '../../tests/export-fixture.mjs';

export const CODE = 'SYNTH';
export const NOISE_ITEM = 'CT-SR-A03';
export const DIF_ITEM = 'CT-T2-A03';
export const FORM_SHIFT = Object.freeze({ task: 'ct-t4', form: 'B', shift: 1 });
const DAY = 86400000;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Item content and position within its form, by ID. */
async function itemIndex(reg) {
  const map = new Map();
  for (const c of SKILL_CATALOGUE) {
    const skill = reg.get(c.id);
    for (const def of [skill.selfReport, ...skill.tasks]) {
      const content = await def.loadContent();
      for (const pool of ['formA', 'formB', 'practice', 'retrospective']) {
        const list = content[pool] || [];
        list.forEach((it, i) => map.set(it.id, { item: it, position: i, size: list.length }));
      }
    }
  }
  return map;
}

/**
 * The synthetic cohort as the two cohort CSV texts.
 * @param {{ n?: number, seed?: number, reg?: object }} [options]
 * @returns {Promise<{ responses: string, scores: string, participants: number, retests: number }>}
 */
export async function syntheticCohort({ n = 120, seed = 15, reg = null } = {}) {
  const r = reg || await loadRegistry();
  const items = await itemIndex(r);
  const rng = createRng(seed);
  const random = (bytes) => { for (let i = 0; i < bytes.length; i += 1) bytes[i] = rng.int(256); };
  const normal = () => Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
  const order = SKILL_CATALOGUE.map((s) => s.id);
  const files = [];
  let retests = 0;
  for (let k = 0; k < n; k += 1) {
    const id = newParticipantId(random);
    const u = rng.next();
    const language = u < 0.45 ? 'no' : u < 0.9 ? 'yes' : null;
    const consent = k % 20 !== 19;
    const level = normal();
    const retest = rng.next() < 0.5;
    let days = 14 + rng.int(15);
    if (k === 7) days = 35;
    if (k === 13) days = 10;
    const p = {
      type: 'participant', schemaVersion: SCHEMA_VERSION, id, createdAt: '2027-01-11T08:00:00.000Z',
      consent: { noticeVersion: 'consent-2026-11-27', givenAt: '2027-01-11T08:00:00.000Z', toolUse: true, programmeEvaluation: consent, languageBackground: language !== null },
      ...(language !== null ? { languageBackground: { englishFirstLanguage: language } } : {}),
    };
    const store = new MemoryAdapter();
    await store.save('participant', p);
    const start = Date.parse('2027-01-11T09:00:00.000Z') + k * 3600000;
    const clock = { t: start };
    const windows = retest || k === 7 || k === 13 ? [1, 2] : [1];
    if (windows.length === 2) retests += 1;
    for (const window of windows) {
      if (window === 2) clock.t = start + days * DAY;
      for (const s of newProgrammeSittings({ participant: p, code: `${CODE}-${window}`, window, skillOrder: order, now: () => clock.t })) {
        s.seed = 90000 + k * 10 + window;
        await store.save('sitting', s);
        const skill = r.get(s.skillId);
        for (const step of stepsFor(skill, s.mode)) await runScripted({ skill, step, sitting: s, store, clock });
        await store.save('sitting', { ...s, completedAt: new Date(clock.t).toISOString() });
      }
    }
    // Stored records come back in ID order, and IDs are random: put them in the order they were
    // made, so that the seeded generator is used in the same order on every run.
    const sittings = (await store.list('sitting')).sort((a, b) => a.programme.window - b.programme.window || a.programme.position - b.programme.position);
    const rank = new Map(sittings.map((s, i) => [s.id, i]));
    const made = (a, b) => rank.get(a.sittingId) - rank.get(b.sittingId) || a.startedAt.localeCompare(b.startedAt);
    const all = { sitting: sittings, taskAttempt: (await store.list('taskAttempt')).sort(made), selfReport: (await store.list('selfReport')).sort(made) };
    const levelAt = new Map(all.sitting.map((s) => [s.id, s.programme.window === 2 ? level + 0.3 * normal() : level]));
    for (const rec of all.selfReport) {
      for (const x of rec.responses) {
        const it = items.get(x.itemId).item;
        const loading = it.id === NOISE_ITEM ? 0 : 0.9;
        const v = clamp(Math.round(3 + loading * levelAt.get(rec.sittingId) + 0.8 * normal()), 1, 5);
        x.response = it.keying === '-' ? 6 - v : v;
      }
    }
    for (const rec of all.taskAttempt.filter((a) => a.taskId === 'ct-t2' || a.taskId === 'ct-t4')) {
      const sitting = all.sitting.find((s) => s.id === rec.sittingId);
      for (const x of rec.itemResponses) {
        const { item: it, position, size } = items.get(x.itemId);
        let b = size > 1 ? -1 + (2 * position) / (size - 1) : 0;
        if (it.id === DIF_ITEM && language === 'no') b += 1.5;
        if (rec.taskId === FORM_SHIFT.task && sitting.formId === FORM_SHIFT.form) b += FORM_SHIFT.shift;
        const right = rng.next() < 1 / (1 + Math.exp(-1.5 * (levelAt.get(rec.sittingId) - b)));
        x.response = { ...x.response, choice: right ? it.key : (it.key + 1 + rng.int(3)) % 4 };
      }
    }
    const { records } = await rescoreRecords(all, r, { onlyOutdated: false });
    for (const t of ['sitting', 'selfReport', 'taskAttempt']) for (const rec of records[t]) await store.save(t, rec);
    const bundle = await buildExport(store, { now: () => start + 40 * DAY });
    // Record IDs come from crypto.getRandomValues in the tool; replace the sitting IDs (the only
    // ones in the CSV files) with seeded ones so that the files are the same on every run.
    bundle.records.sitting.sort((a, b) => a.programme.window - b.programme.window || a.programme.position - b.programme.position);
    const ids = new Map(bundle.records.sitting.map((s) => [s.id, newRecordId('S', random)]));
    for (const s of bundle.records.sitting) s.id = ids.get(s.id);
    for (const t of ['taskAttempt', 'selfReport']) for (const rec of bundle.records[t]) rec.sittingId = ids.get(rec.sittingId);
    files.push({ name: `skills5c-${id}.json`, text: JSON.stringify(bundle) });
  }
  const { cohort } = await addFiles(emptyCohort(), files, { registry: r });
  const ps = evaluationSet(cohort);
  return { responses: await cohortResponsesCsv(ps, r), scores: cohortScoresCsv(ps, r), participants: ps.length, retests };
}

export const FILES = Object.freeze({
  responses: new URL('./SYNTHETIC-cohort-responses.csv.gz', import.meta.url),
  scores: new URL('./SYNTHETIC-cohort-scores.csv.gz', import.meta.url),
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = await syntheticCohort();
  // mtime 0 in the gzip header (Node writes none), so the files depend only on their text.
  writeFileSync(FILES.responses, gzipSync(out.responses, { level: 9 }));
  writeFileSync(FILES.scores, gzipSync(out.scores, { level: 9 }));
  console.log(`SYNTHETIC: ${out.participants} participants with programme-evaluation consent, ${out.retests} with a second sitting. Wrote ${fileURLToPath(FILES.responses)} and ${fileURLToPath(FILES.scores)}.`);
}
