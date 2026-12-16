#!/usr/bin/env node
// Pilot analyses on merged CSV exports (S15). Development only: never loaded by the tool.
//
//   node analysis/run.mjs --out <dir> [--config <file.json>] <file.csv> [<file.csv.gz> ...]
//   npm run analysis -- --out <dir> <files>
//
// Input: responses.csv and scores.csv files (cohort files from cohort.html, or students' own
// CSV files, version 0.14.0 or later), in any number and order, plain or gzip-compressed.
// Output in <dir>: report.md, and reliability.csv, items.csv, forms.csv, retest.csv,
// forms-retest.csv, sem.csv, durations.csv and quality.csv. Methods and rules: docs/VALIDATION-PLAN.md and analysis/README.md.

import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadSkills, SKILL_MODULES } from '../src/skills/registry.js';
import { toCsv } from '../src/report/csv.js';
import { SCORING_VERSION } from '../src/core/version.js';
import { PILOT_CONFIG, withOverrides, cutoff, isPlaceholder } from './config.mjs';
import { readText, mergeFiles, pilotData, InputRefused } from './lib/load.mjs';
import { buildScales, analyseScale, formComparison, retestPairs, retestReliability, counterbalancedForms, semTable, durations, quality } from './lib/analyses.mjs';
import { RULES, itemRules, scaleRule, formRule, retestRule } from './lib/rules.mjs';

/**
 * Every analysis on a set of files.
 * @param {{ name: string, text: string }[]} files
 * @param {{ config?: object, registry?: object }} [options]
 */
export async function runAnalyses(files, { config = PILOT_CONFIG, registry = null } = {}) {
  const reg = registry || await loadSkills(SKILL_MODULES);
  const merged = mergeFiles(files);
  const data = pilotData(merged, config);
  const minDifN = cutoff(config, 'difMinGroupN');
  const scales = (await buildScales(data, reg, config.mainWindow)).map((s) => analyseScale(s, config, minDifN));
  for (const s of scales) {
    s.rule = scaleRule(s, config);
    const outcomes = itemRules(s, config);
    s.items.forEach((it, j) => { it.rules = outcomes[j]; });
  }
  const forms = formComparison(data, config).map((r) => ({ ...r, rule: formRule(r, config) }));
  const pairs = retestPairs(data, config);
  const retest = retestReliability(data, config, pairs).map((r) => ({ ...r, rule: retestRule(r, config) }));
  const sem = semTable(data, config, scales, retest);
  const counterbalanced = counterbalancedForms(data, config, pairs);
  // Form groups at the main sitting by language answer: one count per participant and skill.
  const balance = [];
  for (const formId of ['A', 'B']) {
    const people = new Map(data.sittings.filter((x) => x.window === config.mainWindow && x.formId === formId).map((x) => [x.participantId, x.language]));
    const c = (v) => [...people.values()].filter((l) => l === v).length;
    balance.push({ formId, participants: people.size, yes: c('yes'), no: c('no'), preferNot: c('prefer-not-to-say'), notAnswered: c(null) });
  }
  return { config, log: merged.log, data, scales, forms, counterbalanced, balance, retest: { ...pairs, rows: retest }, sem, durations: durations(data, config, reg), quality: quality(data, config) };
}

// ---------------------------------------------------------------- output

const f = (v, d = 3) => (v === null || v === undefined || !Number.isFinite(v) ? '-' : v.toFixed(d));
const ci = (lo, hi, d = 3) => (Number.isFinite(lo) && Number.isFinite(hi) ? `[${f(lo, d)}, ${f(hi, d)}]` : '-');
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

/** report.md */
export function reportMarkdown(res) {
  const { config, log, data } = res;
  const L = [];
  const p = (...xs) => L.push(...xs);
  p('# Pilot analysis report', '');
  if (data.synthetic) p('> **SYNTHETIC DATA.** These files come from `analysis/synthetic/` (programme code starting SYNTH). They were invented to test the scripts. Nothing below describes any student, item or form.', '');
  p('Made by `analysis/run.mjs` (S15). Every statistic is descriptive until `docs/VALIDATION-PLAN.md` records the pilot sample and its cut-offs. A flag sends an item to the review panel; nothing is dropped or changed by this script. Methods: `docs/VALIDATION-PLAN.md`, Analyses.', '');

  p('## Input', '');
  p(table(['File', 'Kind', 'Rows', 'Added'], log.files.map((x) => [x.name, x.kind, x.rows, x.added])), '');
  p(`- Rows already read (identical in every column): ${log.duplicateRows}.`);
  p(`- Score clashes (same participant, sitting and measure, different value; first kept): ${log.clashes.length}.`);
  p(`- Participants left out because a row says evaluationConsent false: ${log.excludedNoConsent.length}.`);
  p(`- scoringVersion in the files: ${log.scoringVersions.join(', ') || 'none'} (this build: ${SCORING_VERSION}).${log.scoringVersions.length > 1 ? ' **More than one version: read the JSON files into cohort.html, which rescores them, and download the CSV files again.**' : ''}`);
  p(`- Programme codes analysed: ${data.codesFound.join(', ') || 'none'}${config.codes.length ? '' : ' (no codes set in the configuration: every programme code in the files)'}.`);
  const ex = data.excluded;
  p(`- Sittings left out: ${ex.practice} practice, ${ex.selfDirected} self-directed, ${ex.otherCode} other codes, ${ex.otherWindow} other windows, ${ex.laterInWindow} later sittings in the same window.`);
  p(`- Sittings analysed: ${data.sittings.filter((s) => s.window === config.mainWindow).length} at the main sitting (window ${config.mainWindow}), ${data.sittings.filter((s) => s.window === config.retestWindow).length} at the retest (window ${config.retestWindow}).`, '');

  p('### Form groups at the main sitting', '');
  p('Participants by form taken first and by their answer to "Is English your first language?". The form is set by the participant code, so the groups should differ only by chance.', '');
  p(table(['Form', 'Participants', 'Yes', 'No', 'Prefer not to say', 'Not answered'], res.balance.map((b) => [b.formId, b.participants, b.yes, b.no, b.preferNot, b.notAnswered])), '');

  p('## Cut-offs', '');
  p(table(['Setting', 'Value'], Object.entries(config.cutoffs).map(([k, v]) => [k, isPlaceholder(v) ? '**not set** (PLACEHOLDER)' : String(v)])), '');
  p('Rules whose cut-off is not set are reported as "not set"; their statistics are in the CSV files.', '');

  p('## Reliability by scale (main sitting)', '');
  p(`Alpha with a ${Math.round(config.level * 100)}% percentile bootstrap interval (${config.bootstrapReps} resamples, seed ${config.bootstrapSeed}); omega total from a one-factor principal axis fit to Pearson correlations. Complete cases only. IR-7 is the scale rule.`, '');
  p(table(['Scale', 'Respondents', 'n', 'k', 'Alpha', 'Interval', 'Omega', 'IR-7'],
    res.scales.map((s) => [s.label, s.respondents, s.n, s.k, f(s.alpha), ci(s.alphaLo, s.alphaHi), s.omegaHeywood ? 'Heywood case' : f(s.omega), s.rule])), '');

  p('## Item rules', '');
  const counts = RULES.filter((r) => r.level === 'item').map((r) => {
    const all = res.scales.flatMap((s) => s.items.map((it) => it.rules[r.id]));
    const c = (o) => all.filter((x) => x === o).length;
    return [r.id, r.text, r.action, c('flag'), c('pass'), c('not set'), c('n too small'), c('not computed')];
  });
  p(table(['Rule', 'Condition', 'Action', 'Flag', 'Pass', 'Not set', 'n too small', 'Not computed'], counts), '');
  const flagged = res.scales.flatMap((s) => s.items.filter((it) => Object.values(it.rules).includes('flag')).map((it) => [it.id, s.label, Object.entries(it.rules).filter(([, v]) => v === 'flag').map(([k]) => k).join(', ')]));
  p(flagged.length ? table(['Item', 'Scale', 'Flags'], flagged) : 'No item is flagged.', '');

  p('## Language background (DIF)', '');
  p(`Focal group: englishFirstLanguage "${config.dif.focal}"; reference: "${config.dif.reference}". Matched on the scale's total score. Shown only where both groups reach difMinGroupN (${isPlaceholder(config.cutoffs.difMinGroupN) ? 'not set, so nothing is shown' : config.cutoffs.difMinGroupN}).`, '');
  const dif = res.scales.flatMap((s) => s.items.filter((it) => it.dif.reported).map((it) => [it.id, s.label, it.dif.nFocal, it.dif.nReference, s.binary ? f(it.dif.mh && it.dif.mh.deltaMH, 2) : '-', s.binary ? f(it.dif.mh && it.dif.mh.p) : '-', f(it.dif.smd), it.rules['IR-6']]));
  p(dif.length ? table(['Item', 'Scale', 'n focal', 'n reference', 'MH D-DIF', 'MH p', 'Std. difference', 'IR-6'], dif) : 'No item has enough students in both groups.', '');

  p('## Forms A and B (main sitting)', '');
  p('Randomly equivalent groups (form assigned by the participant code). Difference is B minus A with Welch\'s interval; d on the pooled SD; linear equating of A onto B\'s scale. FR-1 is the form rule.', '');
  p(table(['Skill', 'Measure', 'n A', 'n B', 'Mean A', 'Mean B', 'B - A', 'Interval', 'd', 'Linear: slope, intercept', 'FR-1'],
    res.forms.map((r) => [r.skillId, r.measure, r.nX, r.nY, f(r.meanX), f(r.meanY), f(r.difference), ci(r.lo, r.hi), f(r.d, 2), r.equating && r.equating.slope !== null ? `${f(r.equating.slope)}, ${f(r.equating.intercept)}` : '-', r.rule])), '');

  p('## Retest', '');
  const iv = res.retest.intervals;
  p(`Pairs: main sitting (window ${config.mainWindow}) and retest (window ${config.retestWindow}) of the same skill, ${config.retestDays.min} to ${config.retestDays.max} days apart. Kept: ${iv.n} (interval ${f(iv.min, 1)} to ${f(iv.max, 1)} days, median ${f(iv.median, 1)}). Left out: ${res.retest.excluded.tooShort} too short, ${res.retest.excluded.tooLong} too long, ${res.retest.excluded.noMain} with no main sitting.`, '');
  p('Same-form pairs and each order of alternate-form pairs separately. Pearson r with a Fisher interval, ICC(A,1), mean change (retest minus main) with a t interval. RR-1 is the retest rule.', '');
  p(table(['Skill', 'Measure', 'Pairs', 'n', 'r', 'Interval', 'ICC', 'Mean change', 'RR-1'],
    res.retest.rows.map((r) => [r.skillId, r.measure, r.design === 'same' ? 'same form' : `${r.design[0]} then ${r.design[1]}`, r.n, f(r.r), ci(r.rLo, r.rHi), f(r.icc), `${f(r.change.meanChange)} ${ci(r.change.lo, r.change.hi)}`, r.rule])), '');
  p('### Form difference from the retest pairs', '');
  p('Counterbalanced single-group estimate: B minus A = (mean change A then B - mean change B then A) / 2, with Welch\'s interval halved; the occasion effect is the average of the two mean changes.', '');
  p(table(['Skill', 'Measure', 'n A then B', 'n B then A', 'B - A', 'Interval', 'Occasion effect'],
    res.counterbalanced.map((r) => [r.skillId, r.measure, r.nAB, r.nBA, f(r.formDifference), ci(r.lo, r.hi), f(r.occasionEffect)])), '');

  p('## SEM and reliable change', '');
  p(`\`sem.csv\` gives, for every measure and every available reliability (retest r, ICC, and alpha and omega of each form for item sums), the SD at the main sitting, the SEM, the standard error of a difference and the smallest change with |RCI| above ${config.rciCriterion}. These are candidates only: which reliability and SD the tool uses is D-44, and nothing is copied into \`src/report/rci.js\` until \`docs/VALIDATION-PLAN.md\` records it. Rows: ${res.sem.length}.`, '');

  p('## Active time (main sitting)', '');
  p(table(['Skill', 'Step', 'Form', 'n', 'Median min', 'Quartiles', 'Max', 'estMinutes'],
    res.durations.map((d) => [d.skillId, d.step, d.formId, d.n, f(d.median, 1), ci(d.q1, d.q3, 1), f(d.max, 1), d.estMinutes])), '');

  p('## Self-report response quality (main sitting)', '');
  p(table(['Skill', 'Indicator', 'n', 'Kind', 'Value'], res.quality.map((q) => [q.skillId, q.measure, q.n, q.kind, f(q.value)])), '');
  return L.join('\n');
}

/** The CSV files, by name. */
export function reportCsvs(res) {
  const scaleRows = res.scales.map((s) => ({ skillId: s.skillId, step: s.step, formId: s.formId, facet: s.facet, label: s.label, respondents: s.respondents, n: s.n, k: s.k, alpha: s.alpha, alphaLo: s.alphaLo, alphaHi: s.alphaHi, omega: s.omega, omegaHeywood: s.omegaHeywood, rule: s.rule }));
  const itemRows = res.scales.flatMap((s) => s.items.map((it) => ({
    skillId: s.skillId, step: s.step, formId: s.formId, facet: s.facet, itemId: it.id, itemStatus: it.status, keying: it.keying,
    respondents: it.respondents, answered: it.answered, missingShare: it.missingShare, mean: it.mean, difficulty: it.difficulty, itemRest: it.itemRest,
    alphaIfDeleted: it.alphaIfDeleted, scaleAlpha: s.alpha, endCategoryShare: it.endCategoryShare, loading: it.loading,
    difFocalN: it.dif.nFocal, difReferenceN: it.dif.nReference, difReported: it.dif.reported,
    mhAlpha: it.dif.mh ? it.dif.mh.alphaMH : null, mhDelta: it.dif.mh ? it.dif.mh.deltaMH : null, mhChiSquare: it.dif.mh ? it.dif.mh.chiSquare : null, mhP: it.dif.mh ? it.dif.mh.p : null,
    stdDifference: it.dif.smd, unmatchedFocal: it.dif.unmatchedFocal, ...it.rules,
  })));
  const ruleCols = RULES.filter((r) => r.level === 'item').map((r) => r.id);
  const formRows = res.forms.map((r) => ({ skillId: r.skillId, measure: r.measure, scale: r.scale, nA: r.nX, nB: r.nY, meanA: r.meanX, meanB: r.meanY, sdA: r.sdX, sdB: r.sdY, difference: r.difference, lo: r.lo, hi: r.hi, df: r.df, d: r.d, meanShift: r.equating ? r.equating.meanShift : null, slope: r.equating ? r.equating.slope : null, intercept: r.equating ? r.equating.intercept : null, rule: r.rule }));
  const retestRows = res.retest.rows.map((r) => ({ skillId: r.skillId, measure: r.measure, scale: r.scale, design: r.design, n: r.n, r: r.r, rLo: r.rLo, rHi: r.rHi, icc: r.icc, meanChange: r.change.meanChange, changeLo: r.change.lo, changeHi: r.change.hi, rule: r.rule }));
  const cbRows = res.counterbalanced.map((r) => ({ skillId: r.skillId, measure: r.measure, scale: r.scale, nAB: r.nAB, nBA: r.nBA, formDifference: r.formDifference, lo: r.lo, hi: r.hi, occasionEffect: r.occasionEffect }));
  const cols = (rows) => (rows.length ? Object.keys(rows[0]) : ['none']);
  return {
    'reliability.csv': toCsv(cols(scaleRows), scaleRows),
    'items.csv': toCsv(itemRows.length ? Object.keys(itemRows[0]) : ['itemId', ...ruleCols], itemRows),
    'forms.csv': toCsv(cols(formRows), formRows),
    'retest.csv': toCsv(cols(retestRows), retestRows),
    'forms-retest.csv': toCsv(cols(cbRows), cbRows),
    'sem.csv': toCsv(['skillId', 'measure', 'scale', 'source', 'form', 'n', 'reliability', 'sd', 'sem', 'sdiff', 'threshold'], res.sem),
    'durations.csv': toCsv(['skillId', 'step', 'formId', 'n', 'median', 'q1', 'q3', 'max', 'estMinutes'], res.durations),
    'quality.csv': toCsv(['skillId', 'measure', 'n', 'kind', 'value'], res.quality),
  };
}

// ---------------------------------------------------------------- command line

function parseArgs(argv) {
  const out = { files: [], out: null, config: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--out') out.out = argv[++i];
    else if (argv[i] === '--config') out.config = argv[++i];
    else if (argv[i] === '--help' || argv[i] === '-h') out.help = true;
    else out.files.push(argv[i]);
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.out || !args.files.length) {
    console.log('Usage: node analysis/run.mjs --out <dir> [--config <file.json>] <responses.csv> <scores.csv> [...]');
    process.exit(args.help ? 0 : 2);
  }
  const config = args.config ? withOverrides(JSON.parse(readFileSync(args.config, 'utf8'))) : PILOT_CONFIG;
  const files = args.files.map((p) => ({ name: p, text: readText(p) }));
  const res = await runAnalyses(files, { config });
  const dir = resolve(args.out);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'report.md'), reportMarkdown(res));
  const csvs = reportCsvs(res);
  for (const [name, text] of Object.entries(csvs)) writeFileSync(join(dir, name), text);
  console.log(`${res.data.synthetic ? 'SYNTHETIC DATA. ' : ''}Wrote report.md and ${Object.keys(csvs).length} CSV files to ${dir}.`);
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1] === new URL(import.meta.url).pathname) {
  main().catch((e) => {
    console.error(e instanceof InputRefused || e instanceof RangeError ? e.message : e);
    process.exit(1);
  });
}
