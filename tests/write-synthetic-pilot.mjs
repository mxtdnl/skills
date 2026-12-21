// Writes the SYNTHETIC pilot fixture, analysis/fixtures/synthetic/ (S15): `npm run synthetic`.
// Development only. The data are invented, to test the analysis scripts; they are not evidence
// about any item or measure and must never be presented as results.
//
// Each synthetic participant is run through the real runner and scorers (runScripted, from
// tests/export-fixture.mjs) in programme sittings with the codes SYNTH-1, SYNTH-2 and SYNTH-3, so
// the files have exactly the format the coach view writes. The pilot design of
// docs/VALIDATION-PLAN.md is followed: everyone sits window 1; the equating group sits window 2 (the
// other form) within a week; the retest group sits window 3 (the same form) 14 to 28 days later,
// with two participants outside that interval so that the exclusion rule is exercised. No pilot
// code ends in E, so no pilot sitting is an end-of-programme sitting and no retrospective item is
// asked (D-63, decided 2026-12-17).
//
// Answers are then set from a simple latent-trait model with a seeded generator, and every record
// is rescored with the real scorers:
//   level theta ~ N(0, 1) per participant; retest level theta + N(0, 0.3)
//   self-report answer = round(3 + 1.1 theta + N(0, 0.8)), clamped to 1..5, reversed for "-" items
//   CT-T2 and CT-T4: correct with probability 1 / (1 + exp(-(1.2 theta - b))), b from the item ID,
//     plus 0.5 on form B (a planted form difference), plus 1.5 for the "no" language group on one
//     form A item of CT-T2 (planted DIF), so the scripts can be checked to find both. With about
//     20 students per language group the DIF statistics are unstable; the planted item is found
//     with this seed, and the fixture is deterministic, but a larger effect is not reliably found
//     with a sample this small either. That is a property of small samples, not of the method.
// Practice exposure (S16, D-69): each programme sitting's practiceExposure is set from a separate
// seeded stream, not from practice records: 0 to 2 attempts per practice task before window 1, and
// 0 to 3 more before window 2 or 3, each attempt 2.5 active minutes. A practice effect is planted
// on CT-T4 at window 2: the item difficulty falls by PLANTED.practiceShift per attempt made between
// the windows, so the practice covariate can be checked to find it.
// Validity strand (S17): every participant also has a general level g and one specific level per
// skill; the level of a skill is 0.6 g + 0.8 (specific), so the skills correlate about 0.36, as skills
// do. A reading level (0.3 of the critical level plus an independent part) is drawn for every
// participant. CT-T4 is planted to load mainly on reading, not on the skill (its logit uses
// 0.3 x critical level + 0.95 x reading), while CT-T2 loads on the skill only. The synthetic
// external.csv gives each participant scores on every external measure of analysis/lib/measures.js,
// each made from the levels it should and should not follow:
//   convergent anchors (aot, nfc-short, ec-*, ibs, admc-overconfidence): 0.8 x skill level + noise
//   criterion anchors (peer-rating, coach-writing): 0.6 x skill level + noise
//   discriminant (IPIP markers, social-desirability): noise with a little g (0.15 x g)
//   covariates: english-reading (the reading level, as 50 + 10 z) and berlin-numeracy (0 to 4, from
//   0.4 x critical level + noise)
// Participants who did not agree to evaluation have rows too, which the analysis must leave out.
// Wording factor (S18): every participant has a wording level w ~ N(0, 1), from its own stream,
// added (PLANTED.methodWeight x w) to the facet value of every negatively keyed self-report item of
// PLANTED.methodSkill before rounding, so the method-factor model (analysis/lib/method.js) can be
// checked to find it there and not elsewhere. Response-scale arms (D-72) come from the participant
// codes through the real runner; no difference between arms is planted.
// Two stimuli (S20): CR-T1 answers are drawn from the model too, from their own stream: on each
// object a participant lists round(4 + 1.5 x creativity level + stimulus effect + N(0, 1)) ideas,
// clamped to 0..12 and taken from that object's table examples, where the stimulus effect is
// PLANTED.stimulusShift on the second object of each form (CR-T1-A02, CR-T1-B02) and 0 on the
// first, so the person-by-stimulus analysis (analysis/lib/gstudy.js) can be checked to find a
// stimulus variance on CR-T1 fluency.
// Tasks other than CT-T2, CT-T4 and CR-T1 keep scripted answers, so their scores have no spread and the
// analysis must report them as not computable, not as zero.
// Language: every fifth participant did not answer; the others alternate "no" and "yes". Three
// participants have not agreed to programme evaluation and are left out by the coach view's export.
import { mkdir, writeFile } from 'node:fs/promises';
import { MemoryAdapter } from '../src/core/store.js';
import { toCsv } from '../src/report/csv.js';
import { EXTERNAL_COLUMNS } from '../analysis/lib/external.js';
import { SKILL_CATALOGUE, stepsFor } from '../src/skills/registry.js';
import { newProgrammeSittings } from '../src/app/progress.js';
import { newParticipantId, newRecordId } from '../src/core/ids.js';
import { createRng, seedFromString } from '../src/core/rng.js';
import { SCHEMA_VERSION } from '../src/core/version.js';
import { buildExport } from '../src/report/export.js';
import { rescoreRecords } from '../src/report/rescore.js';
import { emptyCohort, addFiles, evaluationSet } from '../src/cohort/load.js';
import { cohortResponsesCsv, cohortScoresCsv, cohortSittingsCsv } from '../src/cohort/analysis.js';
import { runScripted, registry as loadRegistry } from './export-fixture.mjs';

export const SYNTHETIC_DIR = 'analysis/fixtures/synthetic';
export const PLANTED = Object.freeze({ formBShift: 0.5, difTask: 'ct-t2', difShift: 1.5, practiceTask: 'ct-t4', practiceShift: 1.0, readingTask: 'ct-t4', readingWeight: 0.95, skillWeight: 0.3,
  methodSkill: 'communication', methodWeight: 1.0, stimulusTask: 'cr-t1', stimulusShift: 2 });
const DAY = 86400000;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

async function itemIndex(reg) {
  const map = new Map();
  for (const c of SKILL_CATALOGUE) {
    const skill = reg.get(c.id);
    for (const def of [skill.selfReport, ...skill.tasks]) {
      const content = await def.loadContent();
      for (const pool of ['formA', 'formB', 'practice', 'retrospective']) for (const it of content[pool] || []) map.set(it.id, { ...it, formId: pool === 'formB' ? 'B' : pool === 'formA' ? 'A' : null });
    }
  }
  return map;
}

/**
 * Build the synthetic cohort and its three CSV files.
 * @param {{ equating?: number, retest?: number, seed?: number }} [opts]
 */
export async function syntheticPilot({ equating = 40, retest = 20, seed = 2027 } = {}) {
  const reg = await loadRegistry();
  const items = await itemIndex(reg);
  const rng = createRng(seed);
  const uniform = () => (rng.int(2 ** 30) + 0.5) / 2 ** 30;
  const normal = () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
  const random = (bytes) => { for (let i = 0; i < bytes.length; i += 1) bytes[i] = rng.int(256); };
  // Task answers have their own stream, so that adding or removing self-report items does not
  // change them (the self-reports grew from 8 or 9 items to 16 or 18 with D-1).
  const taskRng = createRng(seed + 1);
  const taskUniform = () => (taskRng.int(2 ** 30) + 0.5) / 2 ** 30;
  // Practice exposure has its own stream too (S16).
  const practiceRng = createRng(seed + 2);
  const practiceTasks = Object.fromEntries(SKILL_CATALOGUE.map((c) => [c.id, stepsFor(reg.get(c.id), 'practice').filter((s) => s.kind === 'task').map((s) => s.id)]));
  // CT-T4 and the external scores have their own streams too (S17), so adding them does not move
  // anything else.
  const t4Rng = createRng(seed + 4);
  const t4Uniform = () => (t4Rng.int(2 ** 30) + 0.5) / 2 ** 30;
  const extRng = createRng(seed + 5);
  const extUniform = () => (extRng.int(2 ** 30) + 0.5) / 2 ** 30;
  const extNormal = () => Math.sqrt(-2 * Math.log(extUniform())) * Math.cos(2 * Math.PI * extUniform());
  // The planted wording factor has its own stream too (S18).
  const methodRng = createRng(seed + 6);
  const methodUniform = () => (methodRng.int(2 ** 30) + 0.5) / 2 ** 30;
  const methodNormal = () => Math.sqrt(-2 * Math.log(methodUniform())) * Math.cos(2 * Math.PI * methodUniform());
  // CR-T1 answers have their own stream too (S20).
  const ideasRng = createRng(seed + 7);
  const ideasUniform = () => (ideasRng.int(2 ** 30) + 0.5) / 2 ** 30;
  const ideasNormal = () => Math.sqrt(-2 * Math.log(ideasUniform())) * Math.cos(2 * Math.PI * ideasUniform());
  const external = [];
  const order = SKILL_CATALOGUE.map((s) => s.id);
  const itemB = (id) => ((seedFromString(id) % 1000) / 1000) * 2 - 1;
  // The planted DIF item: the form A item of CT-T2 of middling difficulty (b nearest 0), so that
  // the effect is not hidden by a floor or a ceiling.
  const difItem = (await reg.get('critical').tasks.find((t) => t.id === PLANTED.difTask).loadContent()).formA
    .map((it) => it.id).sort((a, b) => Math.abs(itemB(a)) - Math.abs(itemB(b)) || a.localeCompare(b))[0];
  const total = equating + retest;
  const files = [];
  for (let k = 0; k < total; k += 1) {
    const id = newParticipantId(random);
    const consent = !(k === 5 || k === 17 || k === total - 2);
    const language = k % 5 === 4 ? null : (k % 2 ? 'yes' : 'no');
    const p = {
      type: 'participant', schemaVersion: SCHEMA_VERSION, id, createdAt: '2027-01-11T09:00:00.000Z',
      consent: { noticeVersion: 'consent-2026-11-27', givenAt: '2027-01-11T09:00:00.000Z', toolUse: true, programmeEvaluation: consent, languageBackground: language !== null },
      ...(language !== null ? { languageBackground: { englishFirstLanguage: language } } : {}),
    };
    const isRetest = k >= equating;
    const start = Date.parse('2027-01-11T09:00:00.000Z') + k * 3600000;
    // Retest intervals 14 to 28 days, except two participants at 10 and 35 days (excluded).
    const gap = isRetest ? ([10, 35][k - equating] || 14 + ((k - equating) % 15)) : 1 + (k % 6);
    const plan = [[1, start], [isRetest ? 3 : 2, start + gap * DAY]];
    const store = new MemoryAdapter();
    await store.save('participant', p);
    const clock = { t: 0 };
    const practiceBefore = {};
    const practiceBetween = {};
    for (const c of order) for (const taskId of practiceTasks[c]) { practiceBefore[taskId] = practiceRng.int(3); practiceBetween[taskId] = practiceRng.int(4); }
    for (const [window, t] of plan) {
      clock.t = t;
      for (const s of newProgrammeSittings({ participant: p, code: `SYNTH-${window}`, window, skillOrder: order, now: () => clock.t })) {
        s.seed = 9000 + k * 10 + window;
        s.practiceExposure = { recordedAt: s.startedAt, tasks: practiceTasks[s.skillId].map((taskId) => {
          const attempts = practiceBefore[taskId] + (window === 1 ? 0 : practiceBetween[taskId]);
          return { taskId, attempts, completed: attempts, activeMs: attempts * 150000 };
        }) };
        await store.save('sitting', s);
        const skill = reg.get(s.skillId);
        for (const step of stepsFor(skill, s.mode)) await runScripted({ skill, step, sitting: s, store, clock });
        await store.save('sitting', { ...s, completedAt: new Date(clock.t).toISOString() });
      }
    }
    // The store lists records by their random IDs; put them in a fixed order before drawing answers.
    const fixed = (a, b) => a.startedAt.localeCompare(b.startedAt) || a.skillId.localeCompare(b.skillId) || String(a.taskId || '').localeCompare(String(b.taskId || ''));
    const all = { sitting: (await store.list('sitting')).sort(fixed), taskAttempt: (await store.list('taskAttempt')).sort(fixed), selfReport: (await store.list('selfReport')).sort(fixed) };
    const windowOf = new Map(all.sitting.map((s) => [s.id, s.programme.window]));
    const skillOfSitting = new Map(all.sitting.map((s) => [s.id, s.skillId]));
    const general = normal();
    const theta = {};
    const thetaRetest = {};
    for (const id of order) {
      theta[id] = 0.6 * general + 0.8 * normal();
      thetaRetest[id] = theta[id] + 0.3 * normal();
    }
    const level = (rec) => (windowOf.get(rec.sittingId) === 3 ? thetaRetest : theta)[skillOfSitting.get(rec.sittingId)];
    // Wording factor (S18): one level per participant from its own stream, added to the negatively
    // keyed items of PLANTED.methodSkill only.
    const wording = methodNormal();
    for (const rec of all.selfReport) {
      for (const x of rec.responses) {
        const it = items.get(x.itemId);
        if (!it || !Number.isInteger(x.response)) continue;
        const method = it.keying === '-' && rec.skillId === PLANTED.methodSkill ? PLANTED.methodWeight * wording : 0;
        const v = clamp(Math.round(3 + 1.1 * level(rec) + method + 0.8 * normal()), 1, 5);
        x.response = it.keying === '-' ? 6 - v : v;
      }
    }
    // Reading level: 0.3 of the critical level plus an independent part, variance about 1.
    const reading = PLANTED.skillWeight * theta.critical + Math.sqrt(1 - PLANTED.skillWeight ** 2) * extNormal();
    for (const rec of all.taskAttempt.filter((a) => a.taskId === 'ct-t2' || a.taskId === 'ct-t4')) {
      const planted = rec.taskId === PLANTED.readingTask;
      const uni = planted ? t4Uniform : taskUniform;
      const rn = planted ? t4Rng : taskRng;
      for (const x of rec.itemResponses) {
        const it = items.get(x.itemId);
        if (!it) continue;
        let b = itemB(it.id);
        if (it.formId === 'B') b += PLANTED.formBShift;
        if (it.id === difItem && language === 'no') b += PLANTED.difShift;
        const ability = planted ? PLANTED.skillWeight * level(rec) + PLANTED.readingWeight * reading : level(rec);
        if (rec.taskId === PLANTED.practiceTask && windowOf.get(rec.sittingId) === 2) b -= PLANTED.practiceShift * practiceBetween[rec.taskId];
        const right = uni() < 1 / (1 + Math.exp(-(1.2 * ability - b)));
        x.response = { ...x.response, choice: right ? it.key : (it.key + 1 + rn.int(3)) % 4 };
      }
    }
    // CR-T1 (S20): the number of ideas on each object from the creativity level and a planted
    // stimulus effect on the second object of each form.
    for (const rec of all.taskAttempt.filter((a) => a.taskId === PLANTED.stimulusTask)) {
      for (const itemId of rec.stimulusOrder || []) {
        const it = items.get(itemId);
        const shift = /02$/.test(itemId) ? PLANTED.stimulusShift : 0;
        const n = clamp(Math.round(4 + 1.5 * level(rec) + shift + ideasNormal()), 0, 12);
        const lines = it.norms.slice(0, n).map((e) => e.example);
        for (const x of rec.itemResponses) if (x.itemId === itemId && x.response && Array.isArray(x.response.lines)) x.response = { ...x.response, lines };
      }
    }
    // External measures, given outside the tool, a day or two after the first sitting.
    const when = new Date(plan[0][1] + 2 * DAY).toISOString().slice(0, 10);
    const ext = (measureId, score) => external.push({ participantId: id, measureId, score: Math.round(score * 1000) / 1000, date: when });
    ext('aot', 3 + 0.8 * theta.critical + 0.7 * extNormal());
    ext('nfc-short', 3 + 0.5 * theta.critical + 0.5 * theta.curiosity + 0.6 * extNormal());
    ext('ec-interest', 3 + 0.8 * theta.curiosity + 0.7 * extNormal());
    ext('ec-deprivation', 3 + 0.7 * theta.curiosity + 0.8 * extNormal());
    ext('ibs', 3 + 0.8 * theta.creativity + 0.7 * extNormal());
    ext('admc-overconfidence', 3 + 0.6 * theta.critical + 0.8 * extNormal());
    ext('peer-rating', 4 + 0.6 * theta.collaboration + 0.8 * extNormal());
    ext('coach-writing', 60 + 8 * (0.6 * theta.communication + 0.8 * extNormal()));
    for (const m of ['extraversion', 'agreeableness', 'conscientiousness', 'emotional-stability', 'intellect']) ext(`ipip-${m}`, 3 + 0.15 * general + 0.7 * extNormal());
    ext('social-desirability', 10 + 3 * (0.15 * general + extNormal()));
    ext('english-reading', 50 + 10 * reading);
    ext('berlin-numeracy', clamp(Math.round(2 + 0.4 * theta.critical + 0.9 * extNormal()), 0, 4));
    const { records } = await rescoreRecords(all, reg, { onlyOutdated: false });
    // The runner gives sittings and records random IDs; replace them with seeded ones, in a fixed
    // order, so that the fixture is the same on every run.
    const ids = new Map();
    const sorted = [...records.sitting].sort((a, b) => a.startedAt.localeCompare(b.startedAt) || a.programme.position - b.programme.position);
    for (const x of sorted) {
      ids.set(x.id, newRecordId('S', random));
      for (const t of ['selfReport', 'taskAttempt']) {
        const mine = records[t].filter((r) => r.sittingId === x.id).sort((a, b) => a.startedAt.localeCompare(b.startedAt) || String(a.taskId).localeCompare(String(b.taskId)));
        for (const r of mine) ids.set(r.id, newRecordId(r.id.slice(0, 1), random));
      }
    }
    const remap = (rec) => ({ ...rec, id: ids.get(rec.id) || rec.id, ...(rec.sittingId ? { sittingId: ids.get(rec.sittingId) } : {}) });
    const fresh = new MemoryAdapter();
    await fresh.save('participant', p);
    for (const t of ['sitting', 'selfReport', 'taskAttempt']) for (const rec of records[t]) await fresh.save(t, remap(rec));
    const bundle = await buildExport(fresh, { now: () => plan[1][1] + DAY });
    files.push({ name: `synthetic-${k}.json`, text: JSON.stringify(bundle) });
  }
  const { cohort } = await addFiles(emptyCohort(), files, { registry: reg });
  const ps = evaluationSet(cohort);
  return {
    registry: reg,
    difItem,
    csv: {
      external: toCsv(EXTERNAL_COLUMNS, external),
      responses: await cohortResponsesCsv(ps, reg),
      scores: cohortScoresCsv(ps, reg),
      sittings: cohortSittingsCsv(ps),
    },
  };
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  const { csv, difItem } = await syntheticPilot();
  await mkdir(SYNTHETIC_DIR, { recursive: true });
  for (const [kind, text] of Object.entries(csv)) await writeFile(`${SYNTHETIC_DIR}/synthetic-${kind}.csv`, text);
  console.log(`Wrote ${SYNTHETIC_DIR}/synthetic-{responses,scores,sittings,external}.csv (SYNTHETIC; planted DIF item ${difItem}).`);
}
