// Pilot analysis command (S15). Development tool, run in Node 18 or later from the repository root:
//
//   node analysis/run.js --responses <responses.csv> --scores <scores.csv> --sittings <sittings.csv> [--external <external.csv>] [--out <dir>] [--config <file.json>]
//   npm run analysis -- --responses ... (the same)
//   npm run analysis:synthetic           runs on the synthetic fixture into analysis/output/synthetic/
//
// Input: the three cohort files from cohort.html (Export the cohort), and optionally external.csv
// (S17: scores on measures given outside the tool; lib/external.js). Output in --out (default
// analysis/output/, git-ignored): report.md, scales.csv, items.csv, measures.csv, durations.csv,
// practice.csv (S16), rci-candidates.json, validity.csv, calibration.csv (S19) and gstudy.csv (S20). See analysis/README.md and docs/VALIDATION-PLAN.md.
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadDictionary } from '../src/skills/creativity/text.js';
import { loadSkills, SKILL_MODULES } from '../src/skills/registry.js';
import { PILOT_CONFIG, mergeConfig } from './config.js';
import { readPilotFiles } from './lib/read.js';
import { analysePilot } from './lib/analyse.js';
import { loadExternal } from './lib/external.js';
import { markdown, scalesCsv, itemsCsv, measuresCsv, durationsCsv, practiceCsv, rciCandidates, validityCsv, calibrationCsv, gstudyCsv, SYNTHETIC_BANNER } from './lib/report.js';

export function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const m = /^--([a-z]+)$/.exec(argv[i]);
    if (!m) throw new RangeError(`Unexpected argument: ${argv[i]}`);
    args[m[1]] = argv[i + 1];
    i += 1;
  }
  return args;
}

/** Run every analysis and write the output files; returns the results and the file list. */
export async function runPilotAnalysis({ responses, scores, sittings, external = null, out = 'analysis/output', config: configPath = null, now = () => new Date() }) {
  if (!responses || !scores || !sittings) throw new RangeError('Give --responses, --scores and --sittings (the three cohort files from cohort.html).');
  const override = configPath ? JSON.parse(await readFile(configPath, 'utf8')) : null;
  const config = mergeConfig(PILOT_CONFIG, override);
  await loadDictionary();
  const registry = await loadSkills(SKILL_MODULES);
  const data = await readPilotFiles({ responses, scores, sittings }, config);
  const results = await analysePilot(data, registry, config, external ? loadExternal(await readFile(external, 'utf8'), data) : null);
  await mkdir(out, { recursive: true });
  const files = {
    'report.md': markdown(results, config, { generatedAt: now().toISOString() }),
    'scales.csv': scalesCsv(results),
    'items.csv': itemsCsv(results),
    'measures.csv': measuresCsv(results),
    'durations.csv': durationsCsv(results),
    'practice.csv': practiceCsv(results),
    'rci-candidates.json': `${JSON.stringify(rciCandidates(results), null, 2)}\n`,
    'validity.csv': validityCsv(results),
    'calibration.csv': calibrationCsv(results),
    'gstudy.csv': gstudyCsv(results),
  };
  for (const [name, text] of Object.entries(files)) await writeFile(join(out, name), text);
  return { results, files: Object.keys(files).map((f) => join(out, f)) };
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  try {
    const { results, files } = await runPilotAnalysis(parseArgs(process.argv.slice(2)));
    if (results.synthetic) console.log(`\n${SYNTHETIC_BANNER}\n`);
    console.log(`Participants: ${results.sample.participants}. Scales: ${results.scales.length}. Measures: ${results.measures.length}.`);
    for (const f of files) console.log(`Wrote ${f}`);
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
