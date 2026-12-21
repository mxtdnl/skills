// Scripted typical-pace run of every skill (S14), to estimate how long each step takes.
//
//   npm run timing
//
// The scripted student (tests/e2e/student.mjs) works through every skill in Practice and then
// Assessment, by keyboard, in Chromium with a fake clock. Before each action the pacer below
// advances the clock by the time a student is ASSUMED to need: reading the words that have
// appeared on screen since the last action, then making the choice. Timed tasks are assumed to
// use their whole time limit. The durations reported are the tool's own record of active time
// on each step (`activeMs`, src/skills/runner.js), so the run also checks that recording end to
// end.
//
// The pace values are assumptions, not measurements (docs/OPEN-DECISIONS.md, D-58). They are
// set to be slower than a fluent first-language reader, because many students read in a second
// language and read carefully in an assessment. Real durations come from the pilot, which
// records activeMs on every attempt (docs/DATA-SCHEMA.md).
//
// Writes docs/TIMING.md. Development only.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadPlaywright, serve, records } from './support.mjs';
import { configure, SKILLS, KEYBOARD, installFingerprint, onboard, runSkill } from './student.mjs';
import { loadSkills, stepsFor, SKILL_MODULES } from '../../src/skills/registry.js';

/** Assumed pace (D-58). */
export const PACE = Object.freeze({
  wordsPerMinute: 150,       // reading on-screen text
  ratingMs: 4000,            // choosing a point on a rating scale, after reading the statement
  choiceMs: 8000,            // choosing one of several options, after reading them
  buttonMs: 1000,            // pressing Next, Check, Finish and similar
  selectMs: 3000,            // choosing from a drop-down list
  typingCharsPerMinute: 120, // typing ideas or a short text
  timedUseFullTime: true,    // timed tasks run to the end of their limit
});

const OUT = fileURLToPath(new URL('../../docs/TIMING.md', import.meta.url));
const START = Date.parse('2026-12-01T09:00:00.000Z');

const words = (text) => (text.match(/[A-Za-z0-9][A-Za-z0-9'’.,%-]*/g) || []).length;

/**
 * Wrap an input strategy so that each action first advances the fake clock by the assumed time.
 * Reading time is counted once for each line of text: a line seen before in the run (scale
 * labels, instructions, button names, the reason options repeated on every pair) is not read
 * again.
 */
function paced(io) {
  const seen = new Set();
  async function advance(page, ms) {
    const text = await page.evaluate(() => document.querySelector('main')?.innerText || '');
    let fresh = 0;
    for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
      if (seen.has(line)) continue;
      seen.add(line);
      fresh += words(line);
    }
    await page.clock.runFor(Math.round((fresh / PACE.wordsPerMinute) * 60_000 + ms));
  }
  return {
    name: `${io.name} (paced)`,
    keyboard: io.keyboard,
    async press(page, loc, key) {
      const { isChoice, copy } = await loc.evaluate((el) => ({
        isChoice: el.classList.contains('choice-card'),
        // CM-T3: the scripted student copies the original; a real one rewrites it. Assume they
        // type a text as long as the original.
        copy: /^Copy the original/.test(el.textContent.trim()) ? (document.querySelector('.task-passage')?.innerText || '').length : 0,
      }));
      await advance(page, (isChoice ? PACE.choiceMs : PACE.buttonMs) + (copy / PACE.typingCharsPerMinute) * 60_000);
      return io.press(page, loc, key);
    },
    async radio(page, input) { await advance(page, PACE.ratingMs); return io.radio(page, input); },
    async select(page, sel, index) { await advance(page, PACE.selectMs); return io.select(page, sel, index); },
    async type(page, box, lines) {
      const chars = lines.join('\n').length;
      await advance(page, (chars / PACE.typingCharsPerMinute) * 60_000);
      return io.type(page, box, lines);
    },
  };
}

/** In a timed list, let the clock run to the end of the limit. */
async function runOut(page) {
  if (!PACE.timedUseFullTime) return;
  for (let i = 0; i < 2000; i++) {
    if (await page.locator('.timer-state', { hasText: 'Time is up' }).count()) return;
    await page.clock.runFor(1000);
  }
  throw new Error('the timer never ran out');
}

const minutes = (ms) => Math.round(ms / 6000) / 10;

async function main() {
  const { server, base } = await serve();
  configure({ base, tick: (page) => page.clock.runFor(50), onTimed: runOut });
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  const registry = await loadSkills(SKILL_MODULES);
  const rows = [];
  try {
    for (const skillId of SKILLS) {
      const context = await browser.newContext({ viewport: { width: 1100, height: 900 } });
      await context.addInitScript(installFingerprint);
      const page = await context.newPage();
      await page.clock.install({ time: START });
      await page.clock.pauseAt(START + 1000);
      const io = paced(KEYBOARD);
      const checker = { check: async () => {}, failures: [], counts: { screens: 0 } };
      await onboard(page, io);
      for (const mode of ['practice', 'assessment']) {
        await runSkill(page, { io, checker, skillId, mode, reload: false });
      }
      const r = await records(page);
      const skill = registry.get(skillId);
      for (const mode of ['practice', 'assessment']) {
        const sittingIds = new Set(r.sitting.filter((s) => s.skillId === skillId && s.mode === mode).map((s) => s.id));
        for (const step of stepsFor(skill, mode)) {
          const rec = step.kind === 'selfReport'
            ? (r.selfReport || []).find((x) => sittingIds.has(x.sittingId))
            : (r.taskAttempt || []).find((x) => sittingIds.has(x.sittingId) && x.taskId === step.id && x.status === 'complete');
          rows.push({ skill: skill.label, skillId, mode, step: step.id, label: step.label, estMinutes: step.estMinutes, activeMs: rec ? rec.activeMs : null });
        }
      }
      await context.close();
      console.log(`${skillId}: done`);
    }
  } finally {
    await browser.close();
    server.close();
  }

  const lines = [];
  const p = (...x) => lines.push(...x);
  p('# Estimated time per step (S14)', '');
  p('Generated by `tests/e2e/time-skills.mjs` (`npm run timing`). Do not edit by hand.', '');
  p('**These are modelled times, not measurements of students.** A scripted student works through every skill by keyboard with a fake clock, and before each action the clock moves on by the time a student is *assumed* to need. The durations below are the tool\'s own record of active time on each step (`activeMs`), so the run also tests that recording. Real durations come from the pilot: every attempt now records `activeMs` (`docs/DATA-SCHEMA.md`), and `estMinutes` should be reset from the pilot medians (`docs/OPEN-DECISIONS.md`, D-58).', '');
  p('## Assumed pace', '');
  p('| Assumption | Value |', '|---|---|');
  p(`| Reading on-screen text | ${PACE.wordsPerMinute} words per minute (set below a fluent first-language reader, for second-language readers and careful reading) |`);
  p(`| Choosing a point on a rating scale | ${PACE.ratingMs / 1000} s, after reading |`);
  p(`| Choosing one of several options | ${PACE.choiceMs / 1000} s, after reading |`);
  p(`| Pressing Next, Check, Finish and similar | ${PACE.buttonMs / 1000} s |`);
  p(`| Choosing from a drop-down list | ${PACE.selectMs / 1000} s |`);
  p(`| Typing | ${PACE.typingCharsPerMinute} characters per minute |`);
  p(`| Timed tasks | ${PACE.timedUseFullTime ? 'the whole limit is used: 2 minutes per stimulus, two stimuli per assessment form (standard time; S20)' : 'finished as soon as the ideas are typed'} |`, '');
  p('The scripted student gives a fixed set of answers (for example, three ideas in each timed task and two answers unlocked in Finding out); a real student may do more or less. Reading time is counted once for each line of text: a line seen earlier in the run (scale labels, instructions, the reason options repeated on every pair) is not counted again, and rereading is not modelled. In the rewrite (CM-T3) the scripted student copies the original into the box; the model adds the time to type a text as long as the original.', '');
  for (const mode of ['assessment', 'practice']) {
    p(`## ${mode === 'assessment' ? 'Assessment' : 'Practice'}`, '');
    p(`| Skill | Step | Modelled minutes | \`estMinutes\` |`, '|---|---|---:|---:|');
    for (const skillId of SKILLS) {
      const mine = rows.filter((x) => x.skillId === skillId && x.mode === mode);
      for (const x of mine) p(`| ${x.skill} | ${x.label} (\`${x.step}\`) | ${x.activeMs === null ? 'not recorded' : minutes(x.activeMs).toFixed(1)} | ${x.estMinutes} |`);
      const total = mine.reduce((n, x) => n + (x.activeMs || 0), 0);
      const est = mine.reduce((n, x) => n + x.estMinutes, 0);
      p(`| **${mine[0].skill}** | **all steps** | **${minutes(total).toFixed(1)}** | **${est}** |`);
    }
    p('');
  }
  p('`estMinutes` is the figure the hub and skill pages show ("about N min"). It is set per step, and the same figure is shown for Practice and Assessment; it was set in S14 to the modelled Assessment time rounded up to the next whole minute.', '');
  writeFileSync(OUT, `${lines.join('\n').trimEnd()}\n`);
  console.log(lines.join('\n'));
}

await main();
