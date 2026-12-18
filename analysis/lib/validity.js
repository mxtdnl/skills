// Validity strand of the pilot analysis (S17; docs/VALIDATION-PLAN.md, Validity).
//
// Question: does each score measure its skill, and not general reasoning, English reading,
// personality or socially desirable answering?
//
// Units (lib/measures.js): each skill's whole self-report mean, the headline score of each task, and
// the external measures read from external.csv. Score units are taken from each participant's first
// pilot window and standardised within the form they took (a form difference is then not a
// correlation); external scores are used as given (a correlation does not depend on their scale).
//
// Output, all descriptive and for the group:
//   pairs            every pair of units: r with a Fisher z interval, and the partial r controlling
//                    for the reading and reasoning covariates (the other covariate only, when one of
//                    the pair is itself a covariate), with its interval; the block of the
//                    multitrait-multimethod matrix and the predicted relation
//   skillSummary     per skill, the Campbell and Fiske (1959) comparison: mean convergent r (same skill
//                    across methods, and convergent or criterion anchors), mean |r| with other skills
//                    across methods and with discriminant anchors, mean r with other skills within the
//                    method, and how many of each convergent value exceed the heterotrait values in
//                    its row and column
//   covariateTable   per score unit, r with each covariate against its own-skill convergent mean
//
// A verdict (consistent or inconsistent with the prediction) is given only when the minimum n and the
// cut-offs of config.validity are numbers; they are PLACEHOLDERs until Hult sets them. Correlations
// are observed, not corrected for unreliability: a low correlation can come from low reliability.
import { mean, sd } from '../../src/stats/descriptive.js';
import { SKILL_CATALOGUE } from '../../src/skills/registry.js';
import { isSet } from '../config.js';
import { SCORE_UNITS, EXTERNAL_MEASURES, predictedType } from './measures.js';
import { measureTable } from './data.js';
import { pairCorrelation, meanCorrelation } from './correlate.js';

const ok = (x) => typeof x === 'number' && Number.isFinite(x);

/** Each unit's values per participant: first-window score, z within form (null if the form has no spread). */
export function unitValues(data, config) {
  const table = measureTable(data);
  const out = new Map();
  for (const u of SCORE_UNITS) {
    const entry = table.get(`${u.skillId}|${u.measure}`);
    const values = new Map();
    if (entry) {
      const byForm = new Map();
      for (const [pid, p] of entry.people) {
        const x = p[config.windows.first];
        if (!x || !ok(x.value)) continue;
        if (!byForm.has(x.formId)) byForm.set(x.formId, []);
        byForm.get(x.formId).push([pid, x.value]);
      }
      for (const list of byForm.values()) {
        if (list.length < 3) continue;
        const m = mean(list.map((l) => l[1]));
        const s = sd(list.map((l) => l[1]));
        if (!(s > 1e-9)) continue; // no spread (or float noise): the unit cannot correlate
        for (const [pid, v] of list) values.set(pid, (v - m) / s);
      }
    }
    out.set(u.id, values);
  }
  return out;
}

function block(a, b) {
  if (a.skillId === b.skillId) return a.method === b.method ? 'same skill, same method' : 'same skill, different method';
  return a.method === b.method ? 'different skill, same method' : 'different skill, different method';
}

function verdict(type, pair, config) {
  const v = config.validity;
  if (type === 'covariate' || type === 'descriptive') return { status: 'descriptive', reason: '' };
  if (!isSet(config.minN.validity) || !isSet(v.convergentMin) || !isSet(v.discriminantMax)) return { status: 'not applied', reason: 'minimum n or cut-off is a placeholder' };
  if (pair.n < config.minN.validity) return { status: 'not applied', reason: `n ${pair.n} below minN.validity` };
  if (!ok(pair.r)) return { status: 'not applied', reason: 'no correlation (no spread or too few cases)' };
  if (type === 'convergent' || type === 'criterion') return { status: pair.r >= v.convergentMin ? 'consistent' : 'inconsistent', reason: '' };
  return { status: Math.abs(pair.r) <= v.discriminantMax ? 'consistent' : 'inconsistent', reason: '' };
}

/**
 * @param {object} data   from loadPilot
 * @param {{ values: Map<string, Map<string, number>>, excluded: object, rows: number, dates: object } | null} external
 * @param {object} config
 */
export function analyseValidity(data, external, config) {
  const level = config.level;
  const uv = unitValues(data, config);
  const ext = external ? external.values : new Map();
  const units = SCORE_UNITS.map((u) => ({ ...u, n: uv.get(u.id).size }));
  const externals = EXTERNAL_MEASURES.filter((m) => ext.has(m.id)).map((m) => ({ ...m, n: ext.get(m.id).size }));
  const covIds = Object.values(config.validity.covariates).filter((id) => ext.has(id));
  const controlsFor = (...ids) => covIds.filter((id) => !ids.includes(id)).map((id) => ext.get(id));
  const controlled = (...ids) => covIds.filter((id) => !ids.includes(id));

  const pairs = [];
  const add = (p) => {
    const t = p.type;
    const { status, reason } = verdict(t, p, config);
    pairs.push({ ...p, status, reason });
  };
  for (let i = 0; i < units.length; i += 1) {
    for (let j = i + 1; j < units.length; j += 1) {
      const a = units[i];
      const b = units[j];
      const blk = block(a, b);
      const type = blk === 'same skill, different method' ? 'convergent' : blk === 'different skill, different method' ? 'discriminant' : 'descriptive';
      const stats = pairCorrelation(uv.get(a.id), uv.get(b.id), controlsFor(), { level });
      add({ kind: 'unit-unit', a: a.id, b: b.id, skillA: a.skillId, methodA: a.method, skillB: b.skillId, methodB: b.method, block: blk, type, predicted: type, ...stats, controlledFor: controlled() });
    }
  }
  for (const u of units) {
    for (const m of externals) {
      const type = predictedType(u, m);
      const own = m.covariate ? controlsFor(m.id) : controlsFor();
      const stats = pairCorrelation(uv.get(u.id), ext.get(m.id), own, { level });
      add({ kind: 'unit-ext', a: u.id, b: m.id, skillA: u.skillId, methodA: u.method, skillB: null, methodB: 'external', block: `${u.method} x external`, type, predicted: type, ...stats, controlledFor: m.covariate ? controlled(m.id) : controlled() });
    }
  }

  // Campbell and Fiske comparison per skill.
  const unitById = new Map(units.map((u) => [u.id, u]));
  const skillSummary = [];
  for (const c of SKILL_CATALOGUE) {
    const mine = units.filter((u) => u.skillId === c.id).map((u) => u.id);
    const conv = pairs.filter((p) => (p.type === 'convergent' || p.type === 'criterion') && (p.kind === 'unit-unit' ? p.skillA === c.id && p.skillB === c.id : p.skillA === c.id));
    const hetero = (p) => {
      if (p.kind === 'unit-unit') return mine.includes(p.a) !== mine.includes(p.b);
      return p.skillA === c.id && p.type === 'discriminant';
    };
    const heteroHetero = pairs.filter((p) => hetero(p) && (p.kind === 'unit-ext' || p.methodA !== p.methodB));
    const heteroMono = pairs.filter((p) => p.kind === 'unit-unit' && hetero(p) && p.methodA === p.methodB);
    let exceeded = 0;
    let compared = 0;
    for (const p of conv) {
      const ends = [p.a, p.b];
      const row = pairs.filter((q) => ends.some((e) => q.a === e || q.b === e) && q !== p && hetero(q) && ok(q.r));
      if (!ok(p.r) || !row.length) continue;
      compared += 1;
      if (row.every((q) => Math.abs(q.r) < p.r)) exceeded += 1;
    }
    const abs = (list) => { const v = list.map((p) => p.r).filter(ok).map(Math.abs); return v.length ? mean(v) : null; };
    skillSummary.push({
      skillId: c.id,
      convergent: { pairs: conv.filter((p) => ok(p.r)).length, mean: meanCorrelation(conv.map((p) => p.r)) },
      differentSkillDifferentMethod: { pairs: heteroHetero.filter((p) => ok(p.r)).length, meanAbs: abs(heteroHetero) },
      differentSkillSameMethod: { pairs: heteroMono.filter((p) => ok(p.r)).length, meanAbs: abs(heteroMono), mean: meanCorrelation(heteroMono.map((p) => p.r)) },
      exceedsHeterotrait: { exceeded, compared },
      unitCount: mine.filter((id) => unitById.get(id).n > 0).length,
    });
  }

  // Per score unit: correlations with the covariates against the unit's own convergent anchors.
  const covariateTable = units.map((u) => {
    const row = { unit: u.id, label: u.label, skillId: u.skillId, method: u.method, n: u.n };
    for (const [role, id] of Object.entries(config.validity.covariates)) {
      const p = pairs.find((q) => q.kind === 'unit-ext' && q.a === u.id && q.b === id);
      row[role] = p ? { id, n: p.n, r: p.r, lo: p.lo, hi: p.hi } : null;
    }
    const own = pairs.filter((p) => (p.type === 'convergent' || p.type === 'criterion') && p.skillA === u.skillId && (p.a === u.id || p.b === u.id) && ok(p.r));
    row.ownMean = meanCorrelation(own.map((p) => p.r));
    row.ownCount = own.length;
    row.readingExceedsOwn = row.reading && ok(row.reading.r) && ok(row.ownMean) ? Math.abs(row.reading.r) > Math.abs(row.ownMean) : null;
    const cm = config.validity.covariateMax;
    if (!isSet(cm) || !isSet(config.minN.validity)) row.status = 'not applied';
    else if (!row.reading && !row.reasoning) row.status = 'not applied';
    else row.status = [row.reading, row.reasoning].some((x) => x && ok(x.r) && x.n >= config.minN.validity && Math.abs(x.r) >= cm) ? 'review' : 'pass';
    return row;
  });

  return {
    provided: Boolean(external),
    external: external ? { rows: external.rows, excluded: external.excluded, dates: external.dates, measures: externals.map((m) => ({ id: m.id, label: m.label, n: m.n })) } : null,
    covariates: { ...config.validity.covariates, available: covIds },
    units, pairs, skillSummary, covariateTable,
  };
}
