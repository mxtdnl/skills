// From the pilot rows to the inputs of each analysis (S15): item matrices per scale, and
// per-measure score pairs for equating and test-retest. Item content (forms, keying, item IDs) is
// read from this build's content files through the skill registry, never from the CSV files, so the
// analysis must be run with the build whose content the pilot used (check appVersion in
// sittings.csv).
import { SKILL_CATALOGUE, SELF_REPORT_STEP } from '../../src/skills/registry.js';
import { itemsFor } from '../../src/skills/runner.js';
import { RESPONSE_SCALES } from '../../src/skills/common/self-report-score.js';
import { exposureOf } from './practice.js';

/**
 * Scales that are not skill measures: never equated, paired or given a reliability. The values
 * of each stimulus of a multi-stimulus task (scale 'stimulus', S20) go to the generalisability
 * analysis instead (analysis/lib/gstudy.js).
 */
export const NOT_MEASURES = new Set(['indicator', 'flag', 'ms', 'stimulus']);
export const isMeasure = (row) => !NOT_MEASURES.has(row.scale) && !row.measure.includes('.retrospective.');

const byStart = (a, b) => a.startedAt.localeCompare(b.startedAt) || a.sittingId.localeCompare(b.sittingId);
const ok = (x) => typeof x === 'number' && Number.isFinite(x);
const numeric = (v) => (v === true ? 1 : v === false ? 0 : ok(v) ? v : null);

function parseResponse(text) {
  if (text === '' || text === null || text === undefined) return null;
  try { return JSON.parse(text); } catch { return null; }
}

/** Rows grouped by a key function, in the order given. */
function groupBy(rows, key) {
  const m = new Map();
  for (const r of rows) {
    const k = key(r);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  }
  return m;
}

/**
 * The value of each item in one record, from its response rows (in the order recorded).
 *   self-report: the latest answer 1 to 5, reversed (6 - answer) for an item keyed "-"
 *   task: the latest row whose `correct` is true or false, as 1 or 0; for CT-T3 the initial
 *         answer only (a row whose response has phase "revised" is skipped), as in the coach view
 */
export function itemValues(items, rows, isSelfReport) {
  const latest = new Map();
  for (const r of rows) {
    if (isSelfReport) {
      const v = parseResponse(r.response);
      if (Number.isInteger(v) && v >= 1 && v <= 5) latest.set(r.itemId, v);
      else latest.delete(r.itemId);
    } else {
      const resp = parseResponse(r.response);
      if (resp && typeof resp === 'object' && resp.phase !== undefined && resp.phase !== 'initial') continue;
      if (typeof r.correct === 'boolean') latest.set(r.itemId, r.correct ? 1 : 0);
    }
  }
  return items.map((it) => {
    if (!latest.has(it.id)) return null;
    const v = latest.get(it.id);
    return isSelfReport && it.keying === '-' ? 6 - v : v;
  });
}

/** Whether a self-report record carries any response-quality flag (scores.csv quality rows). */
function qualityFlags(scoreRows) {
  const flags = new Map();
  for (const r of scoreRows) {
    const m = /^self-report\.quality\.(.+)$/.exec(r.measure);
    if (!m) continue;
    const key = r.sittingId;
    const flagged = (m[1] === 'missing' && ok(r.value) && r.value > 0)
      || (['straightLining', 'fastResponding', 'longRun'].includes(m[1]) && r.value === true);
    flags.set(key, (flags.get(key) || false) || flagged);
  }
  return flags;
}

/**
 * Every scale with an item matrix: per skill and form, each self-report facet and the whole
 * self-report (once per response-scale arm, S18), and each task with an item-level key. One row per participant per form: their
 * earliest sitting of the skill on that form in the first or second pilot window (the retest is a
 * repeat and is not counted twice).
 */
export async function buildScales(data, registry, config) {
  const { first, second } = config.windows;
  const sittings = [...data.sittings.values()].filter((s) => s.window === first || s.window === second).sort(byStart);
  const responsesBy = groupBy(data.responses, (r) => `${r.sittingId}|${r.taskId}`);
  const flags = qualityFlags(data.scores);
  const armMap = armsBySitting(data.scores);
  const armOf = (sittingId) => armMap.get(sittingId) || 'agreement';
  const scales = [];
  for (const c of SKILL_CATALOGUE) {
    const skill = registry.get(c.id);
    if (!skill) continue;
    const defs = [];
    if (skill.selfReport) defs.push({ step: SELF_REPORT_STEP, def: skill.selfReport, isSelf: true });
    for (const t of skill.tasks) if (typeof t.itemCorrect === 'function') defs.push({ step: t.id, def: t, isSelf: false });
    for (const { step, def, isSelf } of defs) {
      const content = await def.loadContent();
      for (const formId of ['A', 'B']) {
        const items = itemsFor(content, 'assessment', formId).filter((it) => !it.retrospective);
        if (!items.length) continue;
        const seen = new Set();
        const all = [];
        for (const s of sittings) {
          if (s.skillId !== skill.id || s.formId !== formId || seen.has(s.participantId)) continue;
          const rows = responsesBy.get(`${s.sittingId}|${step}`);
          if (!rows) continue;
          seen.add(s.participantId);
          all.push({ sitting: s, rows });
        }
        // Self-reports (S18, D-72): one set of scales per response-scale arm, never pooled.
        const arms = isSelf ? RESPONSE_SCALES.filter((a) => all.some(({ sitting }) => armOf(sitting.sittingId) === a)) : [null];
        for (const arm of arms) {
        const records = arm ? all.filter(({ sitting }) => armOf(sitting.sittingId) === arm) : all;
        const armLabel = arm ? `, ${arm} scale` : '';
        const add = (facet, list, label) => {
          const idx = list.map((it) => items.indexOf(it));
          const full = records.map(({ rows }) => itemValues(items, rows, isSelf));
          scales.push({
            skillId: skill.id, step, formId, facet, label: label + armLabel, responseScale: arm,
            binary: !isSelf,
            range: isSelf ? { min: 1, max: 5 } : { min: 0, max: 1 },
            items: list.map((it) => ({ id: it.id, status: it.status, keying: isSelf ? (it.keying === '-' ? '-' : '+') : null, matching: typeof it.matching === 'boolean' ? it.matching : null })),
            matrix: full.map((row) => idx.map((j) => row[j])),
            groups: records.map(({ sitting }) => sitting.englishFirstLanguage),
            flagged: records.map(({ sitting }) => (isSelf ? flags.get(sitting.sittingId) === true : false)),
            respondents: records.length,
          });
        };
        if (isSelf) {
          const facets = [...new Set(items.map((it) => it.facet).filter(Boolean))];
          for (const f of facets) add(f, items.filter((it) => it.facet === f), `${skill.label} self-report, ${f}`);
          add(null, items, `${skill.label} self-report, whole skill`);
        } else {
          add(def.facets && def.facets.length === 1 ? def.facets[0] : null, items, `${skill.label}, ${def.label} (${step.toUpperCase()})`);
        }
        }
      }
    }
  }
  return scales;
}

/**
 * The response-scale arm of each self-report, by sitting ID, from scores.csv (scaleArm, S18).
 * A sitting with no arm recorded (files from before S18) counts as "agreement", the only scale
 * then in use.
 */
export function armsBySitting(scores) {
  const arms = new Map();
  for (const r of scores) {
    if (!r.measure || !r.measure.startsWith(`${SELF_REPORT_STEP}.`)) continue;
    if (r.scaleArm === 'frequency' || r.scaleArm === 'agreement') arms.set(r.sittingId, r.scaleArm);
  }
  return arms;
}

/** The scores.csv measure that a scale's mean corresponds to, where there is one (self-report). */
export function scaleMeasure(scale) {
  if (scale.step !== SELF_REPORT_STEP) return null;
  return `${SELF_REPORT_STEP}.${scale.facet || 'skill'}`;
}

/**
 * Per skill and measure, each participant's value in each pilot window with the sitting's form
 * and start time. Only measures (no indicators, flags, active time or retrospective means).
 * @returns {Map<string, { skillId: string, measure: string, scale: string | null, people: Map<string, Record<number, { value: number | null, formId: string, startedAt: string }>> }>}
 */
export function measureTable(data) {
  const out = new Map();
  const rows = data.scores.filter(isMeasure)
    .map((r) => ({ r, s: data.sittings.get(r.sittingId) }))
    .filter((x) => x.s)
    .sort((a, b) => byStart(a.s, b.s));
  for (const { r, s } of rows) {
    const key = `${r.skillId}|${r.measure}`;
    if (!out.has(key)) out.set(key, { skillId: r.skillId, measure: r.measure, scale: r.scale || null, people: new Map() });
    const people = out.get(key).people;
    if (!people.has(r.participantId)) people.set(r.participantId, {});
    const p = people.get(r.participantId);
    if (!p[s.window]) p[s.window] = { value: numeric(r.value), formId: s.formId, startedAt: s.startedAt, practice: s.practice || null };
  }
  return out;
}

const DAY = 24 * 60 * 60 * 1000;

/** Equating input of one measure: each participant with both pilot forms in windows first and second. */
export function equatingPeople(entry, config) {
  const { first, second } = config.windows;
  const people = [];
  for (const p of entry.people.values()) {
    const a = p[first];
    const b = p[second];
    if (!a || !b || a.formId === b.formId) continue;
    const byForm = { [a.formId]: a.value, [b.formId]: b.value };
    people.push({ order: a.formId === 'A' ? 'AB' : 'BA', A: byForm.A, B: byForm.B });
  }
  return people;
}

/**
 * Practice-covariate input of one measure (S16, analysis/lib/practice.js): each participant with
 * both windows on different forms and a practice record at both, with the change (second minus
 * first) and the practice attempts between the windows on the measure's task, or on every task of
 * the skill for a self-report measure. Participants whose attempt count fell (browser data lost)
 * are left out.
 */
export function practicePeople(entry, config) {
  const { first, second } = config.windows;
  const step = entry.measure.slice(0, entry.measure.indexOf('.'));
  const taskId = step === SELF_REPORT_STEP ? null : step;
  const people = [];
  for (const p of entry.people.values()) {
    const a = p[first];
    const b = p[second];
    if (!a || !b || a.formId === b.formId || !ok(a.value) || !ok(b.value)) continue;
    const before = exposureOf(a.practice, taskId);
    const after = exposureOf(b.practice, taskId);
    if (!before || !after || after.attempts < before.attempts) continue;
    people.push({ order: a.formId === 'A' ? 'AB' : 'BA', change: b.value - a.value, practice: after.attempts - before.attempts });
  }
  return people;
}

/** Retest pairs of one measure: same form, first window and retest window, interval within range. */
export function retestPairs(entry, config) {
  const { first, retest } = config.windows;
  const pairs = [];
  const excluded = { differentForm: 0, interval: 0 };
  for (const p of entry.people.values()) {
    const a = p[first];
    const b = p[retest];
    if (!a || !b) continue;
    if (a.formId !== b.formId) { excluded.differentForm += 1; continue; }
    const days = (Date.parse(b.startedAt) - Date.parse(a.startedAt)) / DAY;
    if (!(days >= config.retestDays.min && days <= config.retestDays.max)) { excluded.interval += 1; continue; }
    pairs.push({ first: a.value, second: b.value, formId: a.formId, days });
  }
  return { pairs, excluded };
}

/** Values of one measure in the first window (the reference sample), with their forms. */
export function firstValues(entry, config) {
  return [...entry.people.values()].map((p) => p[config.windows.first]).filter((x) => x && ok(x.value));
}

/**
 * Timed attempts per step in the first window, and how many were extended with "Add 1 minute",
 * from `<step>.extendedMs` (D-21: extended attempts are scored like others and flagged here).
 * @returns {Map<string, { timed: number, extended: number }>} keyed `<skillId>|<step>`
 */
export function extendedAttempts(data, config) {
  const out = new Map();
  for (const r of data.scores) {
    const m = /^(.+)\.extendedMs$/.exec(r.measure);
    if (!m || !ok(r.value)) continue;
    const s = data.sittings.get(r.sittingId);
    if (!s || s.window !== config.windows.first) continue;
    const key = `${r.skillId}|${m[1]}`;
    if (!out.has(key)) out.set(key, { timed: 0, extended: 0 });
    const e = out.get(key);
    e.timed += 1;
    if (r.value > 0) e.extended += 1;
  }
  return out;
}

/** Active time per step (minutes) in the first window, from `<step>.activeMs`. */
export function activeTimes(data, config) {
  const out = new Map();
  for (const r of data.scores) {
    const m = /^(.+)\.activeMs$/.exec(r.measure);
    if (!m || !ok(r.value)) continue;
    const s = data.sittings.get(r.sittingId);
    if (!s || s.window !== config.windows.first) continue;
    const key = `${r.skillId}|${m[1]}`;
    if (!out.has(key)) out.set(key, { skillId: r.skillId, step: m[1], minutes: [] });
    out.get(key).minutes.push(r.value / 60000);
  }
  return [...out.values()];
}
