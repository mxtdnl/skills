// Rescore utility (S12): recomputes the scores of stored task attempts and self-reports from their
// raw responses under the current scoringVersion (audit D-6). Used by import (src/report/merge.js)
// and, from S13, the coach view, so that results recorded under different scoring versions are
// compared only once they are on the same rules.
//
// A rescore runs exactly what the runner runs on completion (src/skills/runner.js): it loads the
// step's content, takes the items of the sitting's mode and form (plus the retrospective items
// of an end-of-programme self-report), and calls the step's own pure score(record, items). Only
// the scoring fields change (rawScore, score, retrospective, quality, coachScorable, unchangedRewrites,
// stimulusScores and scoringVersion); raw responses, timings and timestamps are never touched. In-progress records
// are left as they are: they have no score yet.

import { SCORING_VERSION } from '../core/version.js';
import { itemsFor, isProgrammeEnd } from '../skills/runner.js';
import { itemsAnsweredOn } from '../skills/common/self-report-score.js';
import { validateContent } from '../skills/registry.js';

/** The fields a rescore may change. */
export const SCORING_FIELDS = Object.freeze(['rawScore', 'score', 'retrospective', 'quality', 'coachScorable', 'unchangedRewrites', 'stimulusScores', 'scoringVersion']);

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The step definition of a record: the skill's self-report, or one of its tasks. */
export function stepDef(skill, record) {
  if (!skill) return null;
  if (record.type === 'selfReport') return skill.selfReport || null;
  return skill.tasks.find((t) => t.id === record.taskId) || null;
}

/**
 * The items a record was answered on: the sitting's pool, as runStep chose it, with any retired
 * self-report item that the record answered in place of its replacement (S18).
 * @param {object} def      step definition
 * @param {object} record   task attempt or self-report
 * @param {object} sitting
 * @param {Map<object, object>} [cache]  loaded content per step definition
 */
export async function itemsOfRecord(def, record, sitting, cache = new Map()) {
  if (!cache.has(def)) {
    const content = await def.loadContent();
    const problems = validateContent(content);
    if (problems.length) throw new TypeError(`content is invalid: ${problems[0]}`);
    cache.set(def, content);
  }
  const content = cache.get(def);
  const items = itemsFor(content, sitting.mode, sitting.formId);
  if (record.type === 'selfReport' && isProgrammeEnd(sitting) && Array.isArray(content.retrospective)) items.push(...content.retrospective);
  // S18: a self-report answered before an item was revised is scored on the retired item it answered.
  if (record.type === 'selfReport') return itemsAnsweredOn(items, content.retired, record.responses);
  return items;
}

/**
 * Rescore one complete record. Pure apart from loading content; never mutates its input.
 * @param {object} record
 * @param {{ sitting: object, skill: object, cache?: Map<object, object>, scoringVersion?: string }} ctx
 * @returns {Promise<{ record: object, changed: boolean, from: string }>}
 *   changed is true when any score field differs from the stored one (the version aside)
 */
export async function rescoreRecord(record, { sitting, skill, cache = new Map(), scoringVersion = SCORING_VERSION }) {
  if (record.status !== 'complete') throw new RangeError('rescore: only complete records have scores');
  if (!sitting || sitting.id !== record.sittingId) throw new RangeError('rescore: the record\'s sitting is needed');
  const def = stepDef(skill, record);
  if (!def) throw new RangeError(`rescore: no step ${record.type === 'selfReport' ? 'self-report' : record.taskId} in skill ${record.skillId}`);
  const items = await itemsOfRecord(def, record, sitting, cache);
  const result = def.score(record, items);
  const next = structuredClone(record);
  const isTask = record.type === 'taskAttempt';
  // The same assignments as runStep on completion; a field the scorer no longer returns is removed.
  if (isTask) next.rawScore = result.rawScore === undefined ? null : result.rawScore;
  next.score = result.score === undefined ? null : result.score;
  for (const k of isTask ? [] : ['retrospective', 'quality']) {
    if (result[k] !== undefined) next[k] = result[k];
    else delete next[k];
  }
  if (isTask) {
    if (typeof result.coachScorable === 'boolean') next.coachScorable = result.coachScorable;
    else delete next.coachScorable;
    if (Number.isInteger(result.unchangedRewrites)) next.unchangedRewrites = result.unchangedRewrites;
    else delete next.unchangedRewrites;
    if (Array.isArray(result.stimulusScores)) next.stimulusScores = result.stimulusScores;
    else delete next.stimulusScores;
  }
  next.scoringVersion = scoringVersion;
  const changed = SCORING_FIELDS.filter((k) => k !== 'scoringVersion').some((k) => !same(record[k], next[k]));
  return { record: next, changed, from: record.scoringVersion };
}

/**
 * Rescore every complete task attempt and self-report in a set of records.
 *
 * @param {{ sitting?: object[], taskAttempt?: object[], selfReport?: object[] }} records
 * @param {{ get: (id: string) => object | undefined }} registry
 * @param {{ onlyOutdated?: boolean, scoringVersion?: string }} [options]
 *   onlyOutdated (default true): rescore only records whose scoringVersion is not the current one
 * @returns {Promise<{ records: object, rescored: { type: string, id: string, from: string, changed: boolean }[], failed: { type: string, id: string, reason: string }[] }>}
 *   records: a copy, with rescored records replaced. A record that cannot be rescored (its skill
 *   or step is not in this build, or its sitting is missing) is kept unchanged and listed in failed.
 */
export async function rescoreRecords(records, registry, { onlyOutdated = true, scoringVersion = SCORING_VERSION } = {}) {
  const out = structuredClone(records);
  const sittings = new Map((out.sitting || []).map((s) => [s.id, s]));
  const cache = new Map();
  const rescored = [];
  const failed = [];
  for (const type of ['taskAttempt', 'selfReport']) {
    const list = out[type] || [];
    for (let i = 0; i < list.length; i += 1) {
      const r = list[i];
      if (r.status !== 'complete') continue;
      if (onlyOutdated && r.scoringVersion === scoringVersion) continue;
      try {
        const sitting = sittings.get(r.sittingId);
        if (!sitting) throw new RangeError('its sitting is not in the data');
        const skill = registry.get(r.skillId);
        if (!skill) throw new RangeError(`skill ${r.skillId} is not in this build`);
        const res = await rescoreRecord(r, { sitting, skill, cache, scoringVersion });
        list[i] = res.record;
        rescored.push({ type, id: r.id, from: res.from, changed: res.changed });
      } catch (e) {
        failed.push({ type, id: r.id, reason: e.message.replace(/^rescore: /, '') });
      }
    }
  }
  return { records: out, rescored, failed };
}
