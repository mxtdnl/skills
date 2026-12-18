// End-to-end test of evaluation-cohort gating (S16, D-69 options a and b, decided 2026-12-18).
//
// A student between a programme start sitting (SEP26-1) and an end sitting (SEP26-2E) must see no
// text that discloses a scoring rule: not on the results pages, the profile or the printed report,
// and not in the practice feedback of CT-T1, CT-T3, CR-T1, CR-T2, CU-T2 and CO-T2. Once the E
// sitting is complete, the same text is shown again. Every screen visited is scanned with axe-core
// (any violation fails, D-61). Storage is seeded with tests/results-fixture.mjs.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { loadPlaywright, serve, newPage, axeScan, records } from './support.mjs';
import { resultsStorage } from '../results-fixture.mjs';
import { configure, KEYBOARD, installFingerprint, screenChecker, runSkill } from './student.mjs';
import { WITHHELD, shown } from '../../content/common/withheld.js';

let server;
let base;
let browser;

before(async () => {
  ({ server, base } = await serve());
  configure({ base });
  browser = await loadPlaywright().chromium.launch();
});

after(async () => {
  if (browser) await browser.close();
  if (server) server.close();
});

/** Text that states a scoring rule (the same list as tests/gating.test.mjs, plus practice feedback). */
const RULE_TEXT = [
  /when you asked them/i, /ask each person what they know/i, /counts as one of your gaps/i, /start with "why" or "what if"/i,
  /"if" part/i, /"then" part/i, /kinds the task looks for/i, /rarely given/i, /marker word/i, /towards what the evidence showed/i,
  // S19 (D-73): the kinds of evidence in CT-T3.
  /did not bear on the answer/i, /pointed towards the wrong answer/i, /irrelevant or misleading information/i, /About the new information/i, /irrelevant or misleading\./i,
  /a particular teammate about a particular option/i, /little known to you and interesting to you/i,
  /Kinds you have not tried/i, /Kinds of idea you used/i, /Few give this/i, /Two kinds of question/i, /Asks why, how or what if/i, /Asks for a fact/i,
  /could break the rule/i, /could show the rule being broken/i, /Facts only your teammates knew/i, /asking each person what they know/i, /more sure than your answers justified/i,
  /a lower rating is more accurate/i, /Never came out/i,
];

async function seeded(t, windows) {
  const { context, page } = await newPage(t, browser, base);
  await context.addInitScript(installFingerprint);
  await context.addInitScript((entries) => {
    try {
      if (!Object.keys(localStorage).some((k) => k.includes(':participant:'))) for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
    } catch { /* storage unavailable: the test fails on content */ }
    window.print = () => {};
  }, resultsStorage({ windows }));
  return page;
}

/** A screen checker that runs axe and keeps the text of every screen it is shown. */
function textChecker(page) {
  const inner = screenChecker(page, { axe: true });
  const screens = [];
  return {
    failures: inner.failures,
    screens,
    async check(label) {
      await inner.check(label);
      screens.push({ label, text: await page.locator('#app').innerText() });
    },
  };
}

const ruleHits = (screens) => screens.flatMap((s) => RULE_TEXT.filter((re) => re.test(s.text)).map((re) => `${s.label}: ${re}`));

async function resultsTexts(page, failures) {
  const out = [];
  for (const skill of ['collaboration', 'curiosity', 'critical', 'creativity']) {
    await page.goto(`${base}index.html#/results/${skill}`);
    await page.locator('.results-page .result-tasks').waitFor();
    failures.push(...(await axeScan(page, `results ${skill}`)).failing);
    out.push({ label: `results ${skill}`, text: await page.locator('#app').innerText() });
  }
  await page.goto(`${base}index.html#/profile`);
  await page.locator('.profile-table, table').first().waitFor();
  failures.push(...(await axeScan(page, 'profile')).failing);
  await page.getByRole('button', { name: /print/i }).first().click();
  await page.locator('#print-report').waitFor({ state: 'attached' });
  out.push({ label: 'printed report', text: await page.locator('#print-report').evaluate((el) => el.textContent) });
  return out;
}

test('between the start and end sittings: no rule-disclosing text in results, profile, print or practice; axe passes', async (t) => {
  const page = await seeded(t, [1]);
  const failures = [];
  const results = await resultsTexts(page, failures);
  assert.deepEqual(ruleHits(results), [], 'results, profile and print disclose no scoring rule');
  const collab = results.find((r) => r.label === 'results collaboration').text;
  assert.ok(collab.includes(shown(WITHHELD.notice)), 'the neutral notice is shown');
  assert.ok(collab.includes(shown(WITHHELD.note)), 'the neutral note replaces the CO-T2 rule note');
  assert.ok(collab.includes(shown(WITHHELD.suggestions)), 'the neutral line replaces CO-DEV-01 and CO-DEV-02');
  assert.ok(!/PLACEHOLDER/.test(results.map((r) => r.text).join('\n')), 'the prefix is never shown');

  const checker = textChecker(page);
  for (const skillId of ['critical', 'creativity', 'curiosity', 'collaboration']) {
    await runSkill(page, { io: KEYBOARD, checker, skillId, mode: 'practice', reload: false });
  }
  assert.deepEqual(ruleHits(checker.screens), [], 'practice feedback discloses no scoring rule');
  const all = checker.screens.map((s) => s.text).join('\n');
  for (const text of [WITHHELD.ctT1, WITHHELD.ctT3, WITHHELD.coT2, WITHHELD.practice]) assert.ok(all.includes(shown(text)), `neutral practice wording shown: ${text.slice(13, 60)}`);
  assert.deepEqual([...failures, ...checker.failures], [], 'axe-core: no violation on any screen');

  // Practice is still recorded and still counts towards exposure at the next programme sitting.
  const r = await records(page);
  assert.ok(r.sitting.some((s) => s.mode === 'practice'), 'practice stays available');
});

test('after the E sitting is complete: the rule notes, suggestions and practice explanations are shown again', async (t) => {
  const page = await seeded(t, [1, 2]);
  const failures = [];
  const results = await resultsTexts(page, failures);
  const joined = results.map((r) => r.text).join('\n');
  for (const re of [/when you asked them/i, /counts as one of your gaps/i, /ask each person what they know/i, /"if" part holds/i, /kinds the task looks for/i]) assert.match(joined, re);
  assert.ok(!joined.includes(shown(WITHHELD.notice)), 'no withheld notice');

  const checker = textChecker(page);
  await runSkill(page, { io: KEYBOARD, checker, skillId: 'critical', mode: 'practice', reload: false });
  await runSkill(page, { io: KEYBOARD, checker, skillId: 'curiosity', mode: 'practice', reload: false });
  const all = checker.screens.map((s) => s.text).join('\n');
  assert.match(all, /meets the "if" part of the rule/i, 'CT-T1 worked explanation');
  assert.match(all, /How sure you were, and how often you were right/i, 'CT-T3 summary');
  assert.match(all, /About the new information/i, 'CT-T3 note on the evidence (S19)');
  assert.match(joined, /in \d+% of comparisons/i, 'CT-T3 appropriateNonRevision sentence (S19)');
  assert.match(all, /Two kinds of question/i, 'CU-T2 explanation');
  assert.deepEqual([...failures, ...checker.failures], [], 'axe-core: no violation on any screen');
});

test('a programme sitting records the practice done before it', async (t) => {
  const page = await seeded(t, [1]);
  const checker = textChecker(page);
  await runSkill(page, { io: KEYBOARD, checker, skillId: 'critical', mode: 'practice', reload: false });
  // Start the end sitting with its code; practice exposure is recorded on each new sitting.
  await page.goto(`${base}index.html#/hub`);
  await page.locator('#programme-code').fill('SEP26-2E');
  await page.locator('#programme-code').press('Enter');
  await page.locator('dialog[open]').getByRole('button', { name: 'Start the sitting' }).click();
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  const r = await records(page);
  const end = r.sitting.filter((s) => s.programme && s.programme.code === 'SEP26-2E');
  assert.equal(end.length, 5);
  const critical = end.find((s) => s.skillId === 'critical');
  const byTask = Object.fromEntries(critical.practiceExposure.tasks.map((x) => [x.taskId, x]));
  for (const taskId of ['ct-t1', 'ct-t2', 'ct-t3', 'ct-t4']) {
    assert.equal(byTask[taskId].attempts, 1, `${taskId}: one practice attempt`);
    assert.equal(byTask[taskId].completed, 1);
    assert.ok(byTask[taskId].activeMs > 0);
  }
  const collab = end.find((s) => s.skillId === 'collaboration');
  assert.ok(collab.practiceExposure.tasks.every((x) => x.attempts === 0), 'no practice of collaboration');
});
