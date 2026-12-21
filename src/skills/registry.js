// Skill registry: the only place that lists skill modules. The hub, results and export code read
// manifests from here; nothing else hard-codes the list of skills (audit section 4).
//
// The skill module contract is specified in docs/ARCHITECTURE.md. validateManifest() enforces the
// parts of it that can be checked without running a task.

/**
 * Production skill modules, in canonical order (CLAUDE.md, 5C accent mapping). Registered in S6
 * with their self-reports; their tasks are added in S7 to S10.
 */
export const SKILL_MODULES = [
  './collaboration/index.js',
  './curiosity/index.js',
  './critical/index.js',
  './creativity/index.js',
  './communication/index.js',
];

/** Developer-only modules. Listed in the hub only when the page is opened with ?example. */
export const EXAMPLE_MODULES = ['./_example/index.js'];

/** Step ID of a skill's self-report. Reserved: no task may use it. */
export const SELF_REPORT_STEP = 'self-report';

/**
 * The five skills in canonical order (CLAUDE.md, 5C accent mapping), with their facets from
 * docs/CONSTRUCTS.md (revision 2; signed off by the owner on 2026-11-27). The hub shows a skill whose
 * module is not yet built as "in preparation" from this entry; once the module is registered,
 * its manifest is used instead and must agree with this entry (tests/registry.test.mjs).
 * Estimated minutes are not given here: they come from the manifests' tasks.
 */
export const SKILL_CATALOGUE = Object.freeze([
  {
    id: 'collaboration', label: 'Collaboration', accentToken: '--skill-collaboration',
    facets: [
      { code: 'CO1', label: 'Information sharing and integration' },
      { code: 'CO2', label: 'Coordination and contribution' },
      { code: 'CO3', label: 'Constructive disagreement and feedback' },
    ],
  },
  {
    id: 'curiosity', label: 'Curiosity', accentToken: '--skill-curiosity',
    facets: [
      { code: 'CU1', label: 'Information seeking' },
      { code: 'CU2', label: 'Questioning' },
      { code: 'CU3', label: 'Openness to the unfamiliar' },
    ],
  },
  {
    id: 'critical', label: 'Critical thinking', accentToken: '--skill-critical',
    facets: [
      { code: 'CT1', label: 'Logical reasoning' },
      { code: 'CT2', label: 'Argument evaluation and perspective-taking' },
      { code: 'CT3', label: 'Calibration and self-correction' },
      { code: 'CT4', label: 'Statistical and base-rate reasoning' },
    ],
  },
  {
    id: 'creativity', label: 'Creativity', accentToken: '--skill-creativity',
    facets: [
      { code: 'CR1', label: 'Fluency' },
      { code: 'CR2', label: 'Flexibility' },
      { code: 'CR3', label: 'Originality' },
      { code: 'CR4', label: 'Problem finding' },
    ],
  },
  {
    id: 'communication', label: 'Communication', accentToken: '--skill-communication',
    facets: [
      { code: 'CM1', label: 'Clarity and structure' },
      { code: 'CM2', label: 'Audience and register' },
      { code: 'CM3', label: 'Explicit reasoning' },
    ],
  },
]);

const SLUG = /^[a-z0-9_][a-z0-9_-]*$/;
const FACET = /^[A-Z]{2}[0-9]+$/;
const TOKEN = /^--[a-z0-9-]+$/;

/**
 * Check a manifest against the contract. Returns a list of problems; empty means valid.
 * @param {any} m
 * @returns {string[]}
 */
export function validateManifest(m) {
  const errs = [];
  const at = (p, msg) => errs.push(`${p}: ${msg}`);
  if (!m || typeof m !== 'object') return ['manifest: must be an object'];
  const id = typeof m.id === 'string' ? m.id : '(no id)';
  if (typeof m.id !== 'string' || !SLUG.test(m.id)) at(id, 'id must be a lower-case slug');
  if (typeof m.label !== 'string' || !m.label.trim()) at(id, 'label is required');
  if (typeof m.accentToken !== 'string' || !TOKEN.test(m.accentToken)) at(id, 'accentToken must be a CSS custom property name such as --skill-critical');
  if (!Array.isArray(m.facets) || m.facets.length === 0) at(id, 'facets must be a non-empty array');
  else {
    const codes = new Set();
    m.facets.forEach((f, i) => {
      if (!f || !FACET.test(f.code)) at(`${id}.facets[${i}]`, 'code must look like CT1');
      else if (codes.has(f.code)) at(`${id}.facets[${i}]`, `duplicate code ${f.code}`);
      else codes.add(f.code);
      if (!f || typeof f.label !== 'string' || !f.label.trim()) at(`${id}.facets[${i}]`, 'label is required');
    });
  }
  const facetCodes = new Set((m.facets || []).map((f) => f && f.code));
  if (m.selfReport !== null) {
    const sr = m.selfReport;
    if (!sr || typeof sr !== 'object') at(id, 'selfReport must be an object or null');
    else {
      if (typeof sr.loadContent !== 'function') at(`${id}.selfReport`, 'loadContent() is required');
      if (typeof sr.mount !== 'function') at(`${id}.selfReport`, 'mount(el, ctx) is required');
      if (typeof sr.score !== 'function') at(`${id}.selfReport`, 'score() is required');
      if (!(sr.estMinutes > 0)) at(`${id}.selfReport`, 'estMinutes must be positive');
    }
  }
  // A skill may have no tasks yet (S6: self-report only; tasks arrive in S7 to S10), but it
  // must have at least one step.
  if (!Array.isArray(m.tasks)) at(id, 'tasks must be an array');
  else if (m.tasks.length === 0 && !m.selfReport) at(id, 'a skill needs a self-report or at least one task');
  else {
    const ids = new Set();
    m.tasks.forEach((t, i) => {
      const p = `${id}.tasks[${i}]`;
      if (!t || typeof t !== 'object') return at(p, 'must be an object');
      if (typeof t.id !== 'string' || !SLUG.test(t.id)) at(p, 'id must be a lower-case slug');
      else if (t.id === SELF_REPORT_STEP) at(p, `task id "${SELF_REPORT_STEP}" is reserved for the self-report`);
      else if (ids.has(t.id)) at(p, `duplicate task id ${t.id}`);
      else ids.add(t.id);
      if (typeof t.label !== 'string' || !t.label.trim()) at(p, 'label is required');
      if (typeof t.type !== 'string' || !SLUG.test(t.type)) at(p, 'type must be a slug');
      if (!(t.estMinutes > 0)) at(p, 'estMinutes must be positive');
      if (typeof t.mount !== 'function') at(p, 'mount(el, ctx) is required');
      if (typeof t.score !== 'function') at(p, 'score(attempt, form) is required');
      if (typeof t.loadContent !== 'function') at(p, 'loadContent() is required');
      if (!Array.isArray(t.facets) || t.facets.length === 0) at(p, 'facets must list the facet codes the task measures');
      else t.facets.forEach((c) => { if (!facetCodes.has(c)) at(p, `facet ${c} is not declared by the skill`); });
      if (t.itemCorrect !== undefined && typeof t.itemCorrect !== 'function') at(p, 'itemCorrect must be a function (item, response) => true, false or null');
      // S20: a task that shows every stimulus of a form, in a seeded order (src/skills/runner.js).
      if (t.multiStimulus !== undefined && typeof t.multiStimulus !== 'boolean') at(p, 'multiStimulus must be true or false');
      if (t.report !== undefined) validateReport(t, p, at);
    });
  }
  if (m.loadResults !== undefined && typeof m.loadResults !== 'function') at(id, 'loadResults must be a function');
  return errs;
}

/** Indicator kinds a task's results may use (src/report/format.js). */
export const INDICATOR_KINDS = Object.freeze(['proportion', 'count', 'ratio', 'mean', 'signed', 'binary']);

/** A task's `report` (S11): which stored score fields its results show, and how. */
function validateReport(t, p, at) {
  const r = t.report;
  if (!r || !Array.isArray(r.indicators)) return at(`${p}.report`, 'indicators must be an array');
  if (r.notes !== undefined && typeof r.notes !== 'function') at(`${p}.report`, 'notes must be a function');
  const keys = new Set();
  r.indicators.forEach((ind, i) => {
    const q = `${p}.report.indicators[${i}]`;
    if (!ind || typeof ind.key !== 'string' || !ind.key) return at(q, 'key is required');
    if (keys.has(ind.key)) at(q, `duplicate key ${ind.key}`);
    keys.add(ind.key);
    if (typeof ind.label !== 'string' || !ind.label.trim()) at(q, 'label is required');
    if (!INDICATOR_KINDS.includes(ind.kind)) at(q, `kind must be one of ${INDICATOR_KINDS.join(', ')}`);
    if (typeof ind.describe !== 'function') at(q, 'describe(value, score) is required');
    // S19: an optional neutral label for an evaluation cohort, marked PLACEHOLDER: for Hult review.
    if (ind.gatedLabel !== undefined && (typeof ind.gatedLabel !== 'string' || !ind.gatedLabel.startsWith('PLACEHOLDER: '))) at(q, 'gatedLabel must be a string marked PLACEHOLDER:');
    if (ind.facet !== undefined && ind.facet !== null && !(Array.isArray(t.facets) && t.facets.includes(ind.facet))) at(q, `facet ${ind.facet} is not one of the task's facets`);
    if (ind.kind === 'ratio' && typeof ind.of !== 'string') at(q, 'a ratio needs `of`, the score field it is out of');
    if (ind.kind === 'mean' && !(typeof ind.min === 'number' && typeof ind.max === 'number' && ind.max > ind.min)) at(q, 'a mean needs numeric min and max');
  });
}

/**
 * Check a skill's results content (content/<skill>/results.js, S11) against its manifest:
 * `measures` describes the self-report (if any) and every task, each with `captures`, `misses`
 * and a status; `suggestions` gives two or three per facet, each with a unique id, a status and a
 * `practice` that is null or one of the skill's tasks.
 * @returns {string[]}
 */
export function validateResultsContent(content, m) {
  const errs = [];
  if (!content || typeof content !== 'object') return ['results content: must be an object'];
  const measures = content.measures || {};
  const steps = [...(m.selfReport ? [SELF_REPORT_STEP] : []), ...m.tasks.map((t) => t.id)];
  for (const id of steps) {
    const x = measures[id];
    if (!x) { errs.push(`measures.${id}: missing`); continue; }
    for (const k of ['captures', 'misses']) if (typeof x[k] !== 'string' || !x[k].trim()) errs.push(`measures.${id}.${k}: required`);
    if (x.status !== 'draft' && x.status !== 'reviewed') errs.push(`measures.${id}: status must be "draft" or "reviewed"`);
    // S16 (D-69): a note that discloses a scoring rule names why, and gives neutral wording for
    // every field it replaces in an evaluation cohort, marked PLACEHOLDER for Hult review.
    if (x.discloses !== undefined) {
      if (typeof x.discloses !== 'string' || !x.discloses.trim()) errs.push(`measures.${id}.discloses: must be a reason`);
      const neutral = x.neutral && typeof x.neutral === 'object' ? x.neutral : null;
      if (!neutral || !Object.keys(neutral).length) errs.push(`measures.${id}.neutral: required with discloses`);
      for (const [k, v] of Object.entries(neutral || {})) {
        if (k !== 'captures' && k !== 'misses') errs.push(`measures.${id}.neutral.${k}: only captures and misses`);
        if (typeof v !== 'string' || !v.startsWith('PLACEHOLDER: ')) errs.push(`measures.${id}.neutral.${k}: must be PLACEHOLDER wording`);
      }
    } else if (x.neutral !== undefined) errs.push(`measures.${id}.neutral: only with discloses`);
  }
  for (const id of Object.keys(measures)) if (!steps.includes(id)) errs.push(`measures.${id}: not a step of ${m.id}`);
  const list = Array.isArray(content.suggestions) ? content.suggestions : (errs.push('suggestions: must be an array'), []);
  const ids = new Set();
  const taskIds = new Set(m.tasks.map((t) => t.id));
  for (const s of list) {
    if (!s || typeof s.id !== 'string') { errs.push('suggestions: every suggestion needs an id'); continue; }
    if (ids.has(s.id)) errs.push(`${s.id}: duplicate id`);
    ids.add(s.id);
    if (s.status !== 'draft' && s.status !== 'reviewed') errs.push(`${s.id}: status must be "draft" or "reviewed"`);
    if (typeof s.text !== 'string' || !s.text.trim()) errs.push(`${s.id}: text is required`);
    if (!m.facets.some((f) => f.code === s.facet)) errs.push(`${s.id}: facet ${s.facet} is not declared by ${m.id}`);
    if (s.practice !== null && !taskIds.has(s.practice)) errs.push(`${s.id}: practice must be null or a task of ${m.id}`);
    if (s.discloses !== undefined && (typeof s.discloses !== 'string' || !s.discloses.trim())) errs.push(`${s.id}: discloses must be a reason`);
  }
  for (const f of m.facets) {
    const n = list.filter((s) => s && s.facet === f.code).length;
    if (n < 2 || n > 3) errs.push(`${f.code}: needs two or three suggestions, has ${n}`);
  }
  return errs;
}

/** Response scales an item may name (S18, D-72; src/skills/common/self-report-score.js). */
export const ITEM_SCALES = Object.freeze(['agreement', 'frequency']);

/**
 * Check a content module: { formA, formB, practice }, each an array of items with a unique id
 * and status 'draft' or 'reviewed'. Practice and assessment pools never share an item (global
 * rule); forms A and B never share an item either (parallel forms, audit D-2), unless the module
 * exports `sameForms: true`, in which case the two forms must list exactly the same items in the
 * same order (the self-reports, D-1). A self-report may also export `retrospective`
 * (end-of-programme items, S6), whose ids are checked the same way, and `retired` (items
 * replaced in a revision, S18), each with retired: true and the formA item that replaced it. An
 * item's optional `scale` is one of ITEM_SCALES (S18, D-72).
 * @param {any} content
 * @returns {string[]}
 */
export function validateContent(content) {
  const errs = [];
  if (!content || typeof content !== 'object') return ['content: must be an object'];
  const seen = new Map();
  const same = content.sameForms === true;
  if (content.sameForms !== undefined && !same) errs.push('sameForms: must be true when present');
  if (same) {
    const ids = (list) => (Array.isArray(list) ? list.map((it) => it && it.id).join('|') : null);
    if (ids(content.formA) !== ids(content.formB)) errs.push('formB: must list the same items as formA, in the same order (sameForms)');
  }
  const pools = [...(same ? ['formA'] : ['formA', 'formB']), 'practice', ...(content.retrospective !== undefined ? ['retrospective'] : []),
    ...(content.retired !== undefined ? ['retired'] : [])];
  if (same && !Array.isArray(content.formB)) errs.push('formB: must be an array');
  for (const pool of pools) {
    const list = content[pool];
    if (!Array.isArray(list)) { errs.push(`${pool}: must be an array`); continue; }
    list.forEach((item, i) => {
      const p = `${pool}[${i}]`;
      if (!item || typeof item.id !== 'string' || !/^[A-Za-z0-9_.-]+$/.test(item.id)) return errs.push(`${p}: id is required`);
      if (item.status !== 'draft' && item.status !== 'reviewed') errs.push(`${p} ${item.id}: status must be "draft" or "reviewed"`);
      if (seen.has(item.id)) errs.push(`${p} ${item.id}: id also used in ${seen.get(item.id)}`);
      else seen.set(item.id, pool);
      if (item.scale !== undefined && !ITEM_SCALES.includes(item.scale)) errs.push(`${p} ${item.id}: scale must be one of ${ITEM_SCALES.join(', ')}`);
      if (pool === 'retired' && (item.retired !== true || typeof item.replacedBy !== 'string')) errs.push(`${p} ${item.id}: a retired item needs retired: true and replacedBy`);
      if (pool !== 'retired' && item.retired !== undefined) errs.push(`${p} ${item.id}: retired items belong in the retired pool`);
    });
  }
  // A retired item names the live item that replaced it (S18): one replacement each, in formA.
  if (Array.isArray(content.retired) && Array.isArray(content.formA)) {
    const live = new Set(content.formA.map((it) => it && it.id));
    const used = new Set();
    for (const it of content.retired) {
      if (!it || typeof it.replacedBy !== 'string') continue;
      if (!live.has(it.replacedBy)) errs.push(`retired ${it.id}: replacedBy ${it.replacedBy} is not an item of formA`);
      if (used.has(it.replacedBy)) errs.push(`retired ${it.id}: ${it.replacedBy} already replaces another retired item`);
      used.add(it.replacedBy);
    }
  }
  return errs;
}

/**
 * @typedef {object} Registry
 * @property {() => object[]} list
 * @property {(id: string) => object | undefined} get
 * @property {(skillId: string, taskId: string) => object | undefined} getTask
 */

/**
 * Build a registry from manifests. Throws if any manifest is invalid, if two skills share an id,
 * or if two skills share an accent (each skill owns its hue; CLAUDE.md, 5C accent mapping).
 * @param {object[]} manifests
 * @returns {Registry}
 */
export function createRegistry(manifests) {
  const errs = [];
  const byId = new Map();
  const accents = new Map();
  for (const m of manifests) {
    const e = validateManifest(m);
    if (e.length) { errs.push(...e); continue; }
    if (byId.has(m.id)) errs.push(`${m.id}: duplicate skill id`);
    if (accents.has(m.accentToken)) errs.push(`${m.id}: accent ${m.accentToken} already used by ${accents.get(m.accentToken)}`);
    byId.set(m.id, m);
    accents.set(m.accentToken, m.id);
  }
  if (errs.length) throw new TypeError(`Invalid skill manifests:\n${errs.join('\n')}`);
  const list = [...byId.values()];
  return {
    list: () => list.slice(),
    get: (id) => byId.get(id),
    getTask: (skillId, taskId) => byId.get(skillId)?.tasks.find((t) => t.id === taskId),
  };
}

/**
 * The ordered steps of a skill: the self-report first (if any), then the tasks in manifest
 * order. Practice sittings have no self-report: a self-report has no practice pool.
 * @param {object} skill  manifest
 * @param {'practice' | 'assessment'} mode
 * @returns {{ id: string, kind: 'selfReport' | 'task', label: string, estMinutes: number, def: object }[]}
 */
export function stepsFor(skill, mode) {
  const steps = [];
  if (skill.selfReport && mode === 'assessment') {
    steps.push({ id: SELF_REPORT_STEP, kind: 'selfReport', label: skill.selfReport.label || 'About you', estMinutes: skill.selfReport.estMinutes, def: skill.selfReport });
  }
  for (const t of skill.tasks) steps.push({ id: t.id, kind: 'task', label: t.label, estMinutes: t.estMinutes, def: t });
  return steps;
}

/**
 * Import skill modules (each default-exports a manifest) and build a registry.
 * @param {string[]} [specifiers]  paths relative to this file
 * @param {(specifier: string) => Promise<{ default: object }>} [importer]
 * @returns {Promise<Registry>}
 */
export async function loadSkills(specifiers = SKILL_MODULES, importer = (s) => import(new URL(s, import.meta.url).href)) {
  const mods = await Promise.all(specifiers.map((s) => importer(s)));
  return createRegistry(mods.map((m) => m.default));
}
