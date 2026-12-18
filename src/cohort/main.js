// Coach and programme view (S13), loaded by cohort.html. Reads many participants' JSON export
// files in the coach's browser, rescores them and shows cohort-level analyses. Rules and methods:
// docs/COHORT.md.
//
// Nothing is stored and nothing is sent: the files are read into memory, and closing or reloading
// the page clears them. Programme analyses use only participants whose latest file carries
// evaluationConsent: true. Individual drill-down covers every file the coach imported here.

import { loadSkills, SKILL_MODULES, EXAMPLE_MODULES } from '../skills/registry.js';
import { APP_VERSION, SCORING_VERSION } from '../core/version.js';
import { h, accentOf, geo, formatDate, formatDateTime, confirmDialog, announce } from '../app/dom.js';
import { download } from '../app/transfer.js';
import { scoreRows } from '../report/export.js';
import { emptyCohort, addFiles, removeParticipant, evaluationSet, allParticipants, bundleOf } from './load.js';
import * as A from './analysis.js';
import { histogramChart, tick } from './histogram.js';

const showExample = new URLSearchParams(window.location.search).has('example');
const registry = await loadSkills([...SKILL_MODULES, ...(showExample ? EXAMPLE_MODULES : [])]);
const skills = A.skillsOf(registry);
const root = document.getElementById('cohort');
document.getElementById('app-version').textContent = `Version ${APP_VERSION}, scoring rules ${SCORING_VERSION}`;

let cohort = emptyCohort();
let results = null;
const perSkill = new Map(); // skillId -> { scales: [{ scale, analysis, dif }] }, computed when first shown
const ui = { skillId: skills[0].id, group: null, pid: null, report: null, busy: false, error: null };

// ---------------------------------------------------------------- formatting

const NA = 'not computed';
const fmt = (v, d = 2) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(d) : NA);
const signed = (v, d = 2) => (typeof v === 'number' && Number.isFinite(v) ? `${v > 0 ? '+' : ''}${v.toFixed(d)}` : NA);
const ci = (lo, hi, d = 2) => (typeof lo === 'number' && typeof hi === 'number' ? `${lo.toFixed(d)} to ${hi.toFixed(d)}` : NA);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const skillLabel = (id) => (registry.get(id) || { label: id }).label;

function table(caption, head, rows, cls = '') {
  return h('div', { class: 'table-scroll', attrs: { role: 'region', 'aria-label': caption, tabindex: '0' } },
    h('table', { class: `data-table ${cls}`.trim() },
      h('caption', { class: 'visually-hidden', text: caption }),
      h('thead', {}, h('tr', {}, ...head.map((c) => h('th', { attrs: { scope: 'col' }, text: c })))),
      h('tbody', {}, ...rows.map((r) => h('tr', {}, ...r.map((c, i) => (i === 0 ? h('th', { attrs: { scope: 'row' } }, c) : h('td', {}, c)))))),
    ));
}

const tagNote = (text, cls = 'tag tag-flag') => h('p', { class: 'cohort-note' }, h('span', { class: cls, text }));

function section(id, eyebrow, title, accent, ...children) {
  return h('section', { class: 'cohort-section', id, dataset: { accent: String(accent) }, attrs: { 'aria-labelledby': `${id}-title` } },
    h('p', { class: 'eyebrow', text: eyebrow }),
    h('h2', { id: `${id}-title`, text: title }),
    ...children);
}

// ---------------------------------------------------------------- import

async function readFiles(fileList) {
  const files = [...fileList];
  if (!files.length) return;
  ui.busy = true; ui.error = null;
  renderSection('import');
  try {
    const texts = await Promise.all(files.map(async (f) => ({ name: f.name, text: await f.text().catch(() => '') })));
    const { cohort: next, report } = await addFiles(cohort, texts, { registry });
    cohort = next;
    ui.report = report;
    await compute();
    const read = report.files.filter((f) => f.status === 'read').length;
    announce(`${plural(read, 'file')} read. ${plural(results.all.length, 'participant')} held.`);
  } catch (e) {
    ui.error = `The files could not be read: ${e.message}`;
  }
  ui.busy = false;
  render();
}

function importSection() {
  const input = h('input', { type: 'file', id: 'cohort-files', class: 'visually-hidden', multiple: true, accept: '.json,application/json',
    onChange: (e) => { readFiles(e.target.files); e.target.value = ''; } });
  // The zone accepts dropped files; the button is the keyboard and click route to the same input.
  const zone = h('div', { class: 'drop-zone' },
    h('span', { class: 'drop-zone-title', text: 'Drop JSON export files here' }),
    h('span', { class: 'drop-zone-text', text: 'or choose them. Choose as many files as you like, from as many students as you like.' }),
    h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn', id: 'cohort-choose', text: 'Choose files', onClick: () => input.click() })),
    h('label', { class: 'visually-hidden', attrs: { for: 'cohort-files' }, text: 'Export files' }),
    input);
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('active'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('active'));
  zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('active'); readFiles(e.dataTransfer.files); });

  const parts = [
    h('p', { class: 'lede', text: 'Read the JSON files that students exported from Settings. The files are read in this browser only: nothing is stored and nothing is sent anywhere. Closing or reloading this page clears them.' }),
    zone,
  ];
  if (ui.busy) parts.push(h('p', { class: 'notice', attrs: { role: 'status' } }, 'Reading and rescoring the files…'));
  if (ui.error) parts.push(h('p', { class: 'notice notice-error', attrs: { role: 'alert' } }, ui.error));
  if (ui.report) parts.push(importReport(ui.report));
  if (cohort.participants.size) {
    parts.push(h('div', { class: 'btn-row' }, h('button', { type: 'button', class: 'btn btn-ghost', text: 'Clear all files', onClick: clearAll })));
  }
  return section('import', 'Coach and programme view', 'Import files', 1, ...parts);
}

function importReport(report) {
  const items = report.files.map((f) => {
    if (f.status === 'refused') return h('li', { class: 'import-refused' }, h('strong', { text: `${f.name}: not read. ` }), f.message);
    if (f.status === 'duplicate') return h('li', {}, h('strong', { text: `${f.name}: ` }), `${f.participantId}. Nothing new: every record in this file was already held.`);
    const extra = [];
    if (f.replaced) extra.push(`${plural(f.replaced, 'unfinished record')} replaced by the finished copy`);
    if (f.skipped.length) extra.push(`${plural(f.skipped.length, 'record')} skipped (a different version of the same sitting or step is already held)`);
    if (f.rejected.length) extra.push(`${plural(f.rejected.length, 'damaged record')} left out`);
    if (f.migrations.length) extra.push(`updated from an older data format (${f.migrations.join(', ')})`);
    return h('li', {}, h('strong', { text: `${f.name}: ` }), `${f.participantId}, ${plural(f.added, 'record')} added${extra.length ? `; ${extra.join('; ')}` : ''}.`);
  });
  const notes = [];
  if (report.rescored) notes.push(h('p', { text: `${plural(report.rescored, 'result was', 'results were')} recalculated with the current scoring rules (${SCORING_VERSION}).` }));
  if (report.rescoreFailed.length) notes.push(h('p', { text: `${plural(report.rescoreFailed.length, 'result')} could not be recalculated (the skill or step is not in this version of the tool) and keep their stored scores.` }));
  return h('div', { class: 'notice', attrs: { role: 'status' } }, h('span', { class: 'notice-title', text: 'Last import' }), h('ul', { class: 'import-list' }, ...items), ...notes);
}

async function clearAll() {
  const ok = await confirmDialog({ title: 'Clear all files?', body: ['Every file read into this page is cleared. The students\' own data is not affected.'], confirmLabel: 'Clear all', danger: true });
  if (!ok) return;
  cohort = emptyCohort(); results = null; perSkill.clear(); ui.report = null; ui.pid = null;
  render();
  announce('All files cleared.');
}

// ---------------------------------------------------------------- analyses

async function compute() {
  const ps = evaluationSet(cohort);
  const table = A.scoreTable(ps, registry);
  results = {
    ps, all: allParticipants(cohort), table, groups: A.groupsIn(table),
    completion: A.completion(ps, skills),
    change: A.startEnd(table, registry),
    quality: A.qualitySummary(ps, skills),
    scales: await A.buildScales(ps, registry),
  };
  perSkill.clear();
  if (!results.groups.includes(ui.group)) ui.group = results.groups[0] || null;
  if (ui.pid && !cohort.participants.has(ui.pid)) ui.pid = null;
}

function skillAnalyses(skillId) {
  if (!perSkill.has(skillId)) {
    const scales = results.scales.filter((s) => s.skillId === skillId && s.respondents > 0)
      .map((scale) => ({ scale, analysis: A.analyseScale(scale), dif: A.difScreen(scale) }));
    perSkill.set(skillId, { scales });
  }
  return perSkill.get(skillId);
}

function summarySection() {
  const consented = results.ps.length;
  const others = results.all.length - consented;
  const files = cohort.log.reduce((n, r) => n + r.files.filter((f) => f.status !== 'refused').length, 0);
  return section('summary', 'Who is included', 'Files held', 2,
    h('dl', { class: 'meta-list' },
      h('div', {}, h('dt', { text: 'Participants' }), h('dd', { text: String(results.all.length) })),
      h('div', {}, h('dt', { text: 'In programme analyses' }), h('dd', { text: String(consented) })),
      h('div', {}, h('dt', { text: 'Not agreed to programme evaluation' }), h('dd', { text: String(others) })),
      h('div', {}, h('dt', { text: 'Files read' }), h('dd', { text: String(files) })),
    ),
    h('p', { text: 'The analyses below use only students whose latest file says they agreed to programme evaluation (consent b), and only assessment sittings: practice is never evidence. Every result is for the group; none describes a student. Students who did not agree appear only in Individual records, for coaching.' }),
    consented === 0 ? h('p', { class: 'notice notice-warning' }, h('span', { class: 'notice-title', text: 'No data for programme analyses' }), 'None of the files held is marked as agreed for programme evaluation.') : null,
  );
}

function skillPicker() {
  const select = h('select', { id: 'cohort-skill', class: 'input', onChange: (e) => { ui.skillId = e.target.value; renderAnalyses('cohort-skill'); } },
    ...skills.map((s) => h('option', { value: s.id, text: s.label, selected: s.id === ui.skillId })));
  return h('div', { class: 'cohort-picker field' }, h('label', { class: 'field-label', attrs: { for: 'cohort-skill' }, text: 'Skill shown in the analyses below' }), select);
}

function completionSection() {
  const rows = results.completion.map((r) => [
    skillLabel(r.skillId), r.mode === 'practice' ? 'Practice' : 'Assessment', A.groupLabel(r.group),
    String(r.participants), String(r.sittings), String(r.complete), `${r.stepsComplete} of ${r.stepsStarted}`,
  ]);
  return section('completion', 'All skills', 'Completion by skill and mode', 3,
    rows.length ? table('Completion table: skill, mode and window', ['Skill', 'Mode', 'Window', 'Students', 'Sittings', 'Sittings complete', 'Steps complete of steps started'], rows)
      : h('p', { text: 'No sittings yet.' }));
}

function distributionsSection() {
  const skill = registry.get(ui.skillId);
  const groupSelect = h('select', { id: 'cohort-group', class: 'input', onChange: (e) => { ui.group = e.target.value; renderSection('distributions', 'cohort-group'); } },
    ...results.groups.map((g) => h('option', { value: g, text: A.groupLabel(g), selected: g === ui.group })));
  const list = ui.group ? A.distributions(results.table, skill, ui.group) : [];
  const cards = list.map((d) => h('div', { class: 'card card-rail dist-card', dataset: accentOf(skill) },
    h('h3', { class: 'card-title', text: d.label }),
    d.hist ? histogramChart(document, d) : h('p', { class: 'quiet', text: 'No values: every result of this measure is empty (not computed or not scored).' }),
    h('dl', { class: 'stat-list' },
      ...[['n', String(d.n)], ['Empty', String(d.missing)], ['Mean', fmt(d.mean)], ['SD', fmt(d.sd)], ['Median', fmt(d.median)], ['Range', d.min === null ? NA : `${tick(d.min)} to ${tick(d.max)}`]]
        .map(([k, v]) => h('div', {}, h('dt', { text: k }), h('dd', { text: v })))),
    h('p', { class: 'small quiet', text: `Scale: ${d.scale || 'not described'}` })));
  return section('distributions', skill.label, 'Distributions', 4,
    h('div', { class: 'cohort-picker field' }, h('label', { class: 'field-label', attrs: { for: 'cohort-group' }, text: 'Sitting window' }), groupSelect),
    tagNote('Descriptive'),
    cards.length ? h('div', { class: 'dist-grid' }, ...cards) : h('p', { text: 'No assessment results for this skill in this window.' }));
}

function itemsSection() {
  const skill = registry.get(ui.skillId);
  const { scales } = skillAnalyses(ui.skillId);
  const cards = scales.map(({ scale, analysis }) => h('div', { class: 'card card-rail scale-card', dataset: accentOf(skill) },
    h('h3', { class: 'card-title', text: `${scale.label}, form ${scale.formId}` }),
    tagNote(analysis.note),
    h('dl', { class: 'stat-list' },
      h('div', {}, h('dt', { text: 'Respondents' }), h('dd', { text: String(analysis.respondents) })),
      h('div', {}, h('dt', { text: 'Complete cases (n)' }), h('dd', { text: String(analysis.n) })),
      h('div', {}, h('dt', { text: "Cronbach's alpha" }), h('dd', { text: fmt(analysis.alpha) })),
      h('div', {}, h('dt', { text: `${Math.round((analysis.ci ? analysis.ci.level : A.ANALYSIS_CONFIG.level) * 100)}% bootstrap interval` }), h('dd', { text: analysis.ci ? ci(analysis.ci.lo, analysis.ci.hi) : NA })),
    ),
    table(`Item statistics: ${scale.label}, form ${scale.formId}`,
      ['Item', ...(scale.step === 'self-report' ? ['Keying'] : []), 'Answered', 'Mean', 'Difficulty', 'Item-rest r', 'Review status'],
      analysis.items.map((it) => [it.id, ...(scale.step === 'self-report' ? [it.keying] : []), String(it.answered), fmt(it.mean), fmt(it.difficulty), fmt(it.itemRest), it.status])),
    ...(analysis.matching ? [matchingBlock(scale, analysis.matching)] : []),
  ));
  return section('items', skill.label, 'Item analysis', 5,
    h('p', { text: `Difficulty is the item mean as a proportion of its range: the proportion correct for task items scored right or wrong, and (mean - 1) / 4 for self-report statements, with negatively keyed statements reversed. Item-rest r is the correlation of the item with the sum of the other items. Alpha and the item statistics use complete cases only; the interval is a percentile bootstrap of ${A.ANALYSIS_CONFIG.bootstrapReps} resamples with a fixed seed. One row per student per form: their earliest complete assessment.` }),
    cards.length ? h('div', { class: 'stack' }, ...cards) : h('p', { text: 'No assessment results for this skill. Tasks without an item-level key (idea and question lists, CU-T1, CO-T1 while its keys are placeholders, CO-T2, CM-T3) have no item analysis.' }));
}

// S19 (D-74): CT-T1 items whose key is the cards named in the rule, against the others.
function matchingBlock(scale, m) {
  const row = (name, p) => [name, String(p.items), String(p.responses), fmt(p.proportion)];
  return h('div', { class: 'matching-split' },
    h('p', { class: 'small', text: 'Matching-consistent items are those whose answer is the cards named in the rule, which choosing the named cards (matching bias) gets right without reasoning. The difference is consistent minus inconsistent. Proportions are over all answered responses in each set.' }),
    table(`Matching-consistent and matching-inconsistent items: ${scale.label}, form ${scale.formId}`,
      ['Items', 'Number of items', 'Responses', 'Proportion correct'],
      [row('Matching-consistent', m.consistent), row('Matching-inconsistent', m.inconsistent), ['Difference', '', '', signed(m.difference)]]));
}

function changeSection() {
  const skill = registry.get(ui.skillId);
  const list = results.change.filter((c) => c.skillId === ui.skillId);
  const rows = [];
  for (const c of list) {
    for (const [name, r] of [['Both orders', c.all], ['A then B', c.AB], ['B then A', c.BA]]) {
      rows.push([c.label, name, String(r.n), fmt(r.meanStart), fmt(r.meanEnd), signed(r.meanChange), ci(r.lo, r.hi)]);
    }
    rows.push([c.label, 'Form difference, B minus A (estimate)', '', '', '', signed(c.formEffect), '']);
  }
  return section('change', skill.label, 'Start and end of the programme', 6,
    h('div', { class: 'banner', dataset: { accent: '8' }, attrs: { role: 'note' } },
      h('p', { class: 'banner-eyebrow', text: 'Please read first' }),
      h('p', { class: 'banner-text', text: A.CHANGE_NOTE })),
    h('p', { text: 'Students with an assessment at both window 1 (start) and window 2 (end) of a programme sitting are paired. Change is end minus start; the interval is a 95% t interval of the mean change. Half of a counterbalanced cohort takes form A first and half form B first, so the two orders together separate form difficulty from change: the form difference is half the difference between the two orders\' mean changes. If the orders differ, the forms are not equally hard and the change in one order alone is misleading. Since 1.7.0-draft both self-report forms show the same statements (D-1), so for the self-reports the form difference should be near zero.' }),
    tagNote('Descriptive'),
    rows.length ? table(`Start and end: ${skill.label}`, ['Measure', 'Form order', 'Pairs', 'Mean at start', 'Mean at end', 'Mean change', '95% interval'], rows, 'change-table')
      : h('p', { text: 'No student in the programme analyses has both a start and an end sitting of this skill.' }));
}

function qualitySection() {
  const rows = results.quality.map((q) => [skillLabel(q.skillId), String(q.selfReports), String(q.straightLining), String(q.fastResponding), String(q.longRun), String(q.missing), String(q.anyFlag), String(q.timed), String(q.multiplier), String(q.extended), String(q.expired)]);
  return section('quality', 'All skills', 'Response quality', 7,
    h('p', { text: 'Counts of complete assessment questionnaires with each response-quality flag (docs/DATA-SCHEMA.md, SelfReport), and of timed tasks taken with extra time, extended or run out of time. Flags are never shown to students and never change a score. The thresholds are provisional, and the pilot should check how flagged responses affect reliability before any are excluded.' }),
    tagNote('Descriptive'),
    table('Response quality by skill', ['Skill', 'Questionnaires', 'Same answer throughout', 'Fast responding', 'Long run of one answer', 'Missing answers', 'Any flag', 'Timed tasks', 'With extra time setting', 'Time added', 'Time ran out'], rows));
}

function difSection() {
  const skill = registry.get(ui.skillId);
  const { scales } = skillAnalyses(ui.skillId);
  const G = A.DIF_GROUPS;
  const cards = scales.map(({ scale, dif }) => {
    const head = h('h3', { class: 'card-title', text: `${scale.label}, form ${scale.formId}` });
    const counts = `${G.labels[G.focal]}: ${dif.n[G.focal]}; ${G.labels[G.reference]}: ${dif.n[G.reference]}.`;
    if (!dif.reported) {
      return h('div', { class: 'card card-rail', dataset: accentOf(skill) }, head,
        h('p', { text: `Not shown: each group needs at least ${dif.minN} students. ${counts}` }));
    }
    return h('div', { class: 'card card-rail', dataset: accentOf(skill) }, head,
      h('p', { text: `${counts} Mean difference over the items: ${signed(dif.scaleDifference)}.` }),
      table(`Difficulty by language group: ${scale.label}, form ${scale.formId}`, ['Item', G.labels[G.focal], G.labels[G.reference], 'Difference'],
        dif.items.map((it) => [it.id, fmt(it.focal), fmt(it.reference), signed(it.difference)])));
  });
  return section('dif', skill.label, 'Language background screen', 8,
    tagNote('Exploratory', 'tag tag-flag'),
    h('p', { text: `${A.DIF_NOTE} Groups come from the optional question "Is English your first language?", answered only by students who agreed to it; "I prefer not to say" is left out. Difficulty is as in Item analysis; the difference is ${G.labels[G.focal].toLowerCase()} minus ${G.labels[G.reference].toLowerCase()}. An item whose difference is far from the mean difference over the items is a candidate for review.` }),
    cards.length ? h('div', { class: 'stack' }, ...cards) : h('p', { text: 'No assessment results for this skill.' }));
}

function individualSection() {
  const options = [h('option', { value: '', text: 'Choose a code' }),
    ...results.all.map((p) => h('option', { value: p.pid, selected: p.pid === ui.pid, text: `${p.pid}${p.evaluationConsent ? '' : ' (coaching only)'}` }))];
  const select = h('select', { id: 'cohort-person', class: 'input', onChange: (e) => { ui.pid = e.target.value || null; renderSection('individual', 'cohort-person'); } }, ...options);
  const parts = [
    h('p', { text: 'The records of one student whose file you imported, to discuss with them. Values are shown side by side; no change is worked out for an individual. Remove a student\'s records here if they withdraw.' }),
    h('div', { class: 'cohort-picker field' }, h('label', { class: 'field-label', attrs: { for: 'cohort-person' }, text: 'Student code' }), select),
  ];
  const p = ui.pid ? cohort.participants.get(ui.pid) : null;
  if (p) parts.push(...person(p));
  return section('individual', 'One student', 'Individual records', 2, ...parts);
}

function person(p) {
  const rows = scoreRows(bundleOf(p), registry);
  const lb = p.participant.consent.languageBackground && p.participant.languageBackground ? p.participant.languageBackground.englishFirstLanguage : 'not recorded';
  const meta = h('dl', { class: 'meta-list' },
    h('div', {}, h('dt', { text: 'Programme evaluation' }), h('dd', { text: p.evaluationConsent ? 'Agreed: included in the analyses' : 'Not agreed: coaching use only' })),
    h('div', {}, h('dt', { text: 'Latest file exported' }), h('dd', { text: p.exportedAt ? formatDateTime(p.exportedAt) : 'unknown' })),
    h('div', {}, h('dt', { text: 'English first language' }), h('dd', { text: lb })),
    h('div', {}, h('dt', { text: 'Files' }), h('dd', { text: p.files.join(', ') })));
  const sittings = p.records.sitting.map((s) => {
    const mine = rows.filter((r) => r.sittingId === s.id);
    const skill = registry.get(s.skillId);
    const summary = `${skillLabel(s.skillId)}: ${s.mode === 'practice' ? 'practice' : A.groupLabel(A.groupOf(s)).toLowerCase()}${s.programme ? `, code ${s.programme.code}` : ''}, form ${s.formId}, started ${formatDate(s.startedAt)}, ${s.completedAt ? 'complete' : 'not complete'}`;
    return h('details', { class: 'sitting-detail', dataset: skill ? accentOf(skill) : {} },
      h('summary', { text: summary }),
      mine.length ? table(`Results: ${summary}`, ['Measure', 'Value', 'Scale', 'Scoring rules'],
        mine.map((r) => [A.measureLabel(skill, r.measure), r.value === null ? NA : String(typeof r.value === 'number' ? tick(r.value) : r.value), r.scale || '', r.scoringVersion]))
        : h('p', { class: 'quiet', text: 'No finished steps.' }));
  });
  const remove = h('button', { type: 'button', class: 'btn btn-danger', text: 'Remove this student\'s records', onClick: async () => {
    const ok = await confirmDialog({ title: `Remove ${p.pid}?`, body: ['Every record of this code is removed from this page and from the analyses. Delete the student\'s files from your own storage as well.'], confirmLabel: 'Remove', danger: true });
    if (!ok) return;
    cohort = removeParticipant(cohort, p.pid);
    ui.pid = null;
    await compute();
    render();
    announce(`${p.pid} removed.`);
  } });
  return [meta, h('div', { class: 'stack' }, ...sittings), h('div', { class: 'btn-row' }, remove)];
}

function exportSection() {
  const go = async (kind) => {
    const text = kind === 'responses' ? await A.cohortResponsesCsv(results.ps, registry)
      : kind === 'scores' ? A.cohortScoresCsv(results.ps, registry) : A.cohortSittingsCsv(results.ps);
    const name = A.cohortFilename(new Date(), kind);
    download(document, name, text, 'text/csv;charset=utf-8');
    announce(`Saved ${name}.`);
  };
  return section('export', 'For R, SPSS or Excel', 'Export the cohort', 6,
    h('p', { text: `Three CSV files for the ${plural(results.ps.length, 'student')} in the programme analyses only, after rescoring with scoring rules ${SCORING_VERSION}: responses.csv and scores.csv, with the same columns as a student's export (docs/DATA-SCHEMA.md, CSV export), and sittings.csv, with the programme window, form and language background of every sitting, which the pilot analysis scripts (analysis/) need. UTF-8 with a byte order mark; an empty cell means no value.` }),
    h('div', { class: 'btn-row' },
      h('button', { type: 'button', class: 'btn', text: 'Download responses.csv', disabled: !results.ps.length, onClick: () => go('responses') }),
      h('button', { type: 'button', class: 'btn', text: 'Download scores.csv', disabled: !results.ps.length, onClick: () => go('scores') }),
      h('button', { type: 'button', class: 'btn', text: 'Download sittings.csv', disabled: !results.ps.length, onClick: () => go('sittings') })));
}

// ---------------------------------------------------------------- rendering

const SECTIONS = {
  import: importSection, summary: summarySection, completion: completionSection, distributions: distributionsSection,
  items: itemsSection, change: changeSection, quality: qualitySection, dif: difSection, individual: individualSection, export: exportSection,
};
const ANALYSES = ['distributions', 'items', 'change', 'dif'];

function renderSection(id, focusId = null) {
  const old = document.getElementById(id);
  if (!old) return;
  old.replaceWith(SECTIONS[id]());
  if (focusId) document.getElementById(focusId)?.focus();
}

function renderAnalyses(focusId) {
  for (const id of ANALYSES) renderSection(id);
  document.getElementById(focusId)?.focus();
}

function contents() {
  const links = [['summary', 'Files held'], ['completion', 'Completion'], ['distributions', 'Distributions'], ['items', 'Item analysis'],
    ['change', 'Start and end'], ['quality', 'Response quality'], ['dif', 'Language background'], ['individual', 'Individual records'], ['export', 'Export']];
  return h('nav', { class: 'cohort-contents', attrs: { 'aria-label': 'Sections' } },
    h('ul', {}, ...links.map(([id, text]) => h('li', {}, h('a', { href: `#${id}`, text })))));
}

function render() {
  const nodes = [importSection()];
  if (results && results.all.length) {
    nodes.push(contents(), summarySection(), completionSection(), skillPicker(), distributionsSection(), itemsSection(), changeSection(), qualitySection(), difSection(), individualSection(), exportSection());
  }
  root.replaceChildren(h('div', { class: 'page wrap geo-field cohort' },
    ...geo([
      { shape: 'square', accent: 1, style: { '--geo-size': '22rem', top: '-8rem', right: '-9rem', '--geo-rotate': '18deg' } },
      { shape: 'circle', accent: 6, cls: 'geo-strong', style: { '--geo-size': '14rem', top: '30rem', left: '-6rem' } },
      { shape: 'bar', accent: 4, cls: 'geo-faint', style: { '--geo-size': '18rem', bottom: '4rem', right: '-4rem' } },
    ]),
    h('h1', { text: 'Coach and programme view' }),
    ...nodes));
}

render();
