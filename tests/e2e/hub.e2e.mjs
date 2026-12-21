// End-to-end tests of the application shell (S5) in Chromium, with Playwright.
//
//   npm run e2e
//
// Development only: Playwright is not a runtime dependency and is never shipped. The tests
// serve the repository with a small built-in static server and open index.html?example, which
// adds the developer stub skill to the hub. Every test fails on any request to another host.
//
// Playwright is resolved from the global installation if the project has none (createRequire),
// so `npm install` is not needed in an environment that provides it.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { firstForm } from '../../src/skills/runner.js';
import { SCORING_VERSION } from '../../src/core/version.js';
import { assignResponseScale, scaleLabels } from '../../src/skills/common/self-report-score.js';
import { axeScan } from './support.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try {
    return require('playwright');
  } catch {
    const globalRoot = execSync('npm root -g', { encoding: 'utf8' }).trim();
    return createRequire(join(globalRoot, 'noop.js'))('playwright');
  }
}

let server;
let base;
let browser;

before(async () => {
  server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
    const file = join(ROOT, path === '' ? 'index.html' : path);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/`;
  const { chromium } = loadPlaywright();
  browser = await chromium.launch();
});

after(async () => {
  if (browser) await browser.close();
  if (server) server.close();
});

/** A fresh browser context (empty storage), with external-request and error tracking. */
async function openApp(t) {
  const context = await browser.newContext({ viewport: { width: 1100, height: 900 } });
  const page = await context.newPage();
  const problems = [];
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) problems.push(`external request: ${r.url()}`); });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console error: ${m.text()}`); });
  t.after(async () => {
    await context.close();
    assert.deepEqual(problems, []);
  });
  await page.goto(`${base}index.html?example`);
  return page;
}

/** All records in localStorage, by type. */
async function records(page) {
  return page.evaluate(() => {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const m = /^skills5c:v\d+:([A-Za-z]+):/.exec(k);
      if (m) (out[m[1]] ||= []).push(JSON.parse(localStorage.getItem(k)));
    }
    return out;
  });
}

/** Press Tab until the focused element matches, then return. Fails after 60 presses. */
async function tabTo(page, selector, { name, back = false } = {}) {
  for (let i = 0; i < 60; i++) {
    const hit = await page.evaluate(([sel, nm]) => {
      const el = document.activeElement;
      if (!el || !el.matches(sel)) return false;
      return nm === undefined || (el.textContent || '').trim() === nm || el.getAttribute('aria-label') === nm;
    }, [selector, name]);
    if (hit) return;
    await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
  }
  throw new Error(`tabTo: never reached ${selector}${name ? ` "${name}"` : ''}`);
}

/** First run with the mouse: consent (a) only, skip the language question. */
async function onboard(page, { evaluation = false } = {}) {
  await page.getByRole('link', { name: 'Start', exact: true }).click();
  await page.locator('#consent-tool').check();
  if (evaluation) await page.locator('#consent-evaluation').check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Skip this question' }).click();
  await page.locator('#code-saved').check();
  await page.getByRole('link', { name: 'Go to your skills' }).click();
  await page.locator('.skill-grid').waitFor();
}

/**
 * CU-T1 (S10a): rate every question on every screen (knowledge and curiosity at the given scale
 * points, 0-based), then unlock `unlocks` answers from the top of the list, reading each, and
 * finish (confirming if tokens are left).
 */
async function doSeek(page, { knowledge = 2, curiosity = 2, unlocks = 2 } = {}) {
  for (let guard = 0; guard < 10 && await page.locator('.seek-rate').count(); guard++) {
    const before = await page.locator('.progress-count').textContent();
    for (const q of await page.locator('.seek-question').all()) {
      await q.locator('[data-scale="knowledge"] .likert-option').nth(knowledge).click();
      await q.locator('[data-scale="curiosity"] .likert-option').nth(curiosity).click();
    }
    await page.locator('.seek-rate button[type="submit"]').click();
    await page.waitForFunction((b) => document.querySelector('.seek-list') || document.querySelector('.progress-count')?.textContent !== b, before);
  }
  await page.locator('.seek-list').waitFor();
  for (let i = 0; i < unlocks; i++) {
    await page.locator('.seek-item button', { hasText: 'Unlock the answer' }).first().click();
    await page.locator('.seek-answer').waitFor();
    await page.getByRole('button', { name: 'Back to the questions' }).click();
    await page.locator('.seek-list').waitFor();
  }
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  if (await page.getByRole('button', { name: 'Finish now' }).count()) await page.getByRole('button', { name: 'Finish now' }).click();
}

test('keyboard only: first run, an assessment with reloads mid-step, resumes exactly and records the form', async (t) => {
  const page = await openApp(t);
  await page.locator('h1', { hasText: 'Explore your five core skills' }).waitFor();

  // Welcome -> consent
  await tabTo(page, 'a.btn', { name: 'Start' });
  await page.keyboard.press('Enter');
  await page.locator('h1', { hasText: 'How your answers are used' }).waitFor();
  // Continue without consent (a): refused with a message
  await tabTo(page, 'button[type="submit"]', { name: 'Continue' });
  await page.keyboard.press('Enter');
  await page.locator('#consent-error', { hasText: 'tick the first box' }).waitFor();
  // The error moves focus to box (a)
  assert.equal(await page.evaluate(() => document.activeElement.id), 'consent-tool');
  await page.keyboard.press('Space');
  await tabTo(page, '#consent-evaluation');
  await page.keyboard.press('Space');
  await tabTo(page, 'button[type="submit"]', { name: 'Continue' });
  await page.keyboard.press('Enter');

  // Language: choose "No" with the arrow keys
  await page.locator('h1', { hasText: 'One optional question' }).waitFor();
  await tabTo(page, 'input[name="language"]');
  await page.keyboard.press('ArrowDown');
  assert.equal(await page.evaluate(() => document.activeElement.value), 'no');
  await tabTo(page, 'button[type="submit"]', { name: 'Save and continue' });
  await page.keyboard.press('Enter');

  // Code: the link is disabled until the box is ticked
  await page.locator('#participant-code').waitFor();
  const code = (await page.locator('#participant-code').textContent()).trim();
  assert.match(code, /^P-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{5}$/);
  await tabTo(page, '#code-saved');
  await page.keyboard.press('Space');
  await tabTo(page, 'a.btn', { name: 'Go to your skills' });
  await page.keyboard.press('Enter');
  await page.locator('.skill-grid').waitFor();

  let r = await records(page);
  assert.equal(r.participant.length, 1);
  const participant = r.participant[0];
  assert.equal(participant.id, code);
  assert.equal(participant.consent.noticeVersion, 'consent-2026-11-27');
  assert.equal(participant.consent.toolUse, true);
  assert.equal(participant.consent.programmeEvaluation, true);
  assert.equal(participant.consent.languageBackground, true);
  assert.deepEqual(participant.languageBackground, { englishFirstLanguage: 'no' });

  // Hub: five skill tiles (registered since S6, self-report only) plus the example; open the example skill
  assert.equal(await page.locator('.skill-tile').count(), 6);
  assert.equal(await page.locator('.skill-tile.locked').count(), 0);
  await tabTo(page, 'a.skill-tile[data-skill-id="_example"]');
  await page.keyboard.press('Enter');
  await page.locator('.mode-grid').waitFor();

  // Start the assessment; the dialog opens with Cancel focused
  await tabTo(page, 'button', { name: 'Start assessment' });
  await page.keyboard.press('Enter');
  await page.locator('dialog[open]').waitFor();
  await tabTo(page, 'dialog button', { name: 'Start assessment', back: true });
  await page.keyboard.press('Enter');

  // Self-report, statement 1: Agree (4) with the arrow keys, then Next
  await page.locator('.progress-count', { hasText: 'Statement 1 of 2' }).waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.type), 'radio');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await tabTo(page, 'button[type="submit"]', { name: 'Next' });
  await page.keyboard.press('Enter');
  await page.locator('.progress-count', { hasText: 'Statement 2 of 2' }).waitFor();

  r = await records(page);
  assert.equal(r.sitting.length, 1);
  const sitting = r.sitting[0];
  assert.equal(sitting.mode, 'assessment');
  assert.equal(sitting.windowId, 'self');
  assert.equal(sitting.formId, firstForm(code), 'form A or B by the parity of a hash of the participant ID');
  assert.equal(r.selfReport.length, 1);
  assert.equal(r.selfReport[0].status, 'in-progress');
  assert.deepEqual(r.selfReport[0].responses.map((x) => x.response), [4], 'autosaved after the first response');
  const statement2 = await page.locator('.likert-prompt').textContent();

  // Reload: the same statement, flagged as resumed
  await page.reload();
  await page.locator('.progress-count', { hasText: 'Statement 2 of 2' }).waitFor();
  assert.equal(await page.locator('.likert-prompt').textContent(), statement2);
  await page.locator('.save-status', { hasText: 'Continuing where you left off' }).waitFor();
  for (let i = 0; i < 1; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await tabTo(page, 'button[type="submit"]', { name: 'Finish' });
  await page.keyboard.press('Enter');

  // Step complete: no feedback on answers; go to the task
  await page.locator('.step-complete h2', { hasText: 'done' }).waitFor();
  await tabTo(page, 'a.btn', { name: 'Next: Pick the answer' });
  await page.keyboard.press('Enter');
  await page.locator('.progress-count', { hasText: 'Question 1 of 2' }).waitFor();
  await page.keyboard.press('Enter'); // the first option has focus
  await page.locator('.progress-count', { hasText: 'Question 2 of 2' }).waitFor();
  assert.equal(await page.locator('.feedback').count(), 0, 'no feedback in assessment mode');
  const orderBefore = await page.locator('.choice-text').allTextContents();

  // Reload mid-task: question 2, same option order
  await page.reload();
  await page.locator('.progress-count', { hasText: 'Question 2 of 2' }).waitFor();
  assert.deepEqual(await page.locator('.choice-text').allTextContents(), orderBefore);
  await page.keyboard.press('Enter');

  await page.locator('.step-complete h2', { hasText: 'assessment complete' }).waitFor();
  r = await records(page);
  assert.ok(r.sitting[0].completedAt, 'the sitting is marked complete');
  assert.equal(r.taskAttempt.length, 1);
  assert.equal(r.taskAttempt[0].status, 'complete');
  assert.equal(r.taskAttempt[0].itemResponses.length, 2);
  assert.equal(typeof r.taskAttempt[0].rawScore, 'number');
  assert.equal(r.selfReport[0].status, 'complete');

  // Results only now; the assessment cannot be started again
  await tabTo(page, 'a.btn', { name: 'See your results' });
  await page.keyboard.press('Enter');
  await page.locator('.results-sitting').waitFor();
  await page.goto(`${base}index.html?example#/skill/_example`);
  await page.locator('.mode-grid').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Start assessment' }).count(), 0);
  await page.getByRole('link', { name: 'See your results' }).waitFor();
});

test('practice gives immediate feedback, can be repeated, and is stored apart from assessment', async (t) => {
  const page = await openApp(t);
  await onboard(page);
  await page.locator('a.skill-tile[data-skill-id="_example"]').click();
  await page.getByRole('button', { name: 'Start practice' }).click();
  await page.locator('.progress-count', { hasText: 'Question 1 of 2' }).waitFor();
  await page.locator('.choice-card').first().click();
  await page.locator('.feedback').waitFor();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.locator('.choice-card').first().click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await page.locator('.step-complete h2', { hasText: 'Practice complete' }).waitFor();
  await page.getByRole('link', { name: /Back to Example skill/ }).click();
  await page.getByRole('button', { name: 'Practise again' }).click();
  await page.locator('.progress-count', { hasText: 'Question 1 of 2' }).waitFor();

  const r = await records(page);
  assert.equal(r.sitting.length, 2);
  assert.ok(r.sitting.every((s) => s.mode === 'practice' && s.formId === 'practice' && s.windowId === null));
  const itemIds = r.taskAttempt.flatMap((a) => a.itemResponses.map((x) => x.itemId));
  assert.ok(itemIds.every((id) => id.startsWith('EX-PICK-P')), 'practice uses only the practice pool');
  await page.goto(`${base}index.html?example#/hub`);
  await page.locator('a.skill-tile[data-skill-id="_example"] [data-state="not-started"]', { hasText: 'Assessment' }).waitFor();
});

test('exiting mid-task asks for confirmation, saves, and resumes from the skill page', async (t) => {
  const page = await openApp(t);
  await onboard(page);
  await page.locator('a.skill-tile[data-skill-id="_example"]').click();
  await page.getByRole('button', { name: 'Start assessment' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Start assessment' }).click();
  await page.locator('.likert-option').nth(1).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.locator('.progress-count', { hasText: 'Statement 2 of 2' }).waitFor();

  await page.getByRole('button', { name: 'Save and exit' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Stay' }).click();
  assert.match(page.url(), /#\/run\//, 'Stay keeps the student on the step');
  // A header link also asks first
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Stay' }).click();
  assert.match(page.url(), /#\/run\//);

  await page.getByRole('button', { name: 'Save and exit' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Save and leave' }).click();
  await page.locator('.mode-grid').waitFor();
  await page.locator('[data-mode="assessment"] [data-step="self-report"][data-state="in-progress"]').waitFor();
  await page.getByRole('link', { name: 'Continue assessment' }).click();
  await page.locator('.progress-count', { hasText: 'Statement 2 of 2' }).waitFor();
});

test('a programme sitting code switches the hub to the full battery in a fixed, recorded order', async (t) => {
  const page = await openApp(t);
  await onboard(page);
  await page.locator('#programme-code').fill('nope');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.locator('#programme-error', { hasText: 'not a sitting code' }).waitFor();
  await page.locator('#programme-code').fill('sep26-2e');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.locator('dialog').getByRole('button', { name: 'Start the sitting' }).click();
  await page.locator('h1', { hasText: 'Full battery' }).waitFor();
  assert.equal(await page.locator('.skill-grid').count(), 0, 'tiles are replaced by the battery');

  const ORDER = ['collaboration', 'curiosity', 'critical', 'creativity', 'communication', '_example'];
  let r = await records(page);
  assert.equal(r.sitting.length, ORDER.length);
  const byPosition = [...r.sitting].sort((a, b) => a.programme.position - b.programme.position);
  for (const [i, s] of byPosition.entries()) {
    assert.deepEqual(s.programme, { code: 'SEP26-2E', window: 2, end: true, skillOrder: ORDER, position: i });
    assert.equal(s.skillId, ORDER[i]);
    assert.equal(s.windowId, 'programme:SEP26-2E');
    assert.notEqual(s.formId, firstForm(r.participant[0].id), 'window 2 takes the second form');
  }

  // The skill page points back to the battery; no self-directed assessment meanwhile
  await page.goto(`${base}index.html?example#/skill/_example`);
  await page.locator('.notice', { hasText: 'Programme sitting in progress' }).waitFor();

  // Work through the battery in order, answering every screen
  await page.goto(`${base}index.html?example#/hub`);
  await page.getByRole('link', { name: 'Continue' }).click();
  for (let guard = 0; guard < 200; guard++) {
    await page.locator('.task, .step-complete').first().waitFor();
    const complete = page.locator('.step-complete');
    if (await complete.count()) {
      if (await complete.filter({ hasText: 'finished every skill' }).count()) break;
      const hash = await page.evaluate(() => location.hash);
      await complete.locator('a.btn').first().click();
      await page.waitForFunction((h) => location.hash !== h, hash);
      await page.locator('.task').first().waitFor();
      continue;
    }
    // Collaboration team decision (S10b): start, propose options in order until the team agrees;
    // two cases since S20 ("Go on to case 2" after the first).
    if (await page.locator('.task-team').count()) {
      for (let c = 1; c <= 2; c++) {
        await page.getByRole('button', { name: 'Start the discussion' }).click();
        for (let k = 0; k < 3 && !(await page.locator('.team-outcome').count()); k++) {
          await page.locator('#team-propose').selectOption({ index: k });
          await page.getByRole('button', { name: 'Propose', exact: true }).click();
        }
        await page.locator('.team-outcome').waitFor();
        await page.getByRole('button', { name: c === 1 ? 'Go on to case 2' : 'Finish', exact: true }).click();
      }
      await page.locator('.step-complete').waitFor();
      continue;
    }
    // Curiosity information seeking (S10a): rate everything, unlock two answers, finish.
    if (await page.locator('.task-seek').count()) {
      await doSeek(page, { unlocks: 2 });
      await page.locator('.step-complete').waitFor();
      continue;
    }
    // Creativity (S8) and CU-T2: start the timer, write a few ideas, finish early and confirm;
    // two parts since S20.
    if (await page.locator('.task-ideas').count()) {
      for (let part = 1; part <= 2; part++) {
        await page.locator('.task-ideas-prompt .eyebrow', { hasText: `Part ${part} of 2` }).waitFor();
        await page.getByRole('button', { name: 'Start the timer' }).click();
        await page.locator('.task-ideas textarea').fill('store old clothes\nsend a parcel by post\nmake a bed for a cat');
        await page.getByRole('button', { name: 'Finish', exact: true }).click();
        await page.getByRole('button', { name: 'Finish now' }).click();
      }
      await page.locator('.step-complete').waitFor();
      continue;
    }
    // Communication rewrite (S9; two messages since D-27): copy each original, answer the
    // self-check, then "Next message" and finally "Finish".
    if (await page.locator('.task-rewrite').count()) {
      for (const button of ['Next message', 'Finish']) {
        await page.getByRole('button', { name: 'Copy the original into the box' }).click();
        await page.getByRole('button', { name: 'Next: check your rewrite' }).click();
        for (const fs of await page.locator('.task-self-check .likert').all()) await fs.locator('.likert-option').first().click();
        await page.getByRole('button', { name: button, exact: true }).click();
      }
      await page.locator('.step-complete').waitFor();
      continue;
    }
    // A screen is identified by its progress text and whether it shows new evidence (CT-T3).
    const screen = () => page.evaluate(() => `${document.querySelector('.progress-count')?.textContent}|${Boolean(document.querySelector('.task-evidence'))}`);
    const before = await screen();
    if (await page.locator('.task-self-report, .task-rate, .task-sjt').count()) {
      for (const fs of await page.locator('.likert').all()) await fs.locator('.likert-option').nth(3).click();
      await page.locator('.task button[type="submit"]').click();
    } else if (await page.locator('.task-part').count()) {
      // Communication (S9): two questions per screen; answer both.
      for (const part of await page.locator('.task-part').all()) await part.locator('.choice-card').first().click();
      await page.locator('.task .btn-row .btn').first().click();
    } else {
      await page.locator('.choice-card').first().click();
      if (await page.locator('.task-confidence').count()) await page.locator('.task-confidence .likert-option').nth(3).click();
      const submit = page.locator('.task .btn-row .btn');
      if (await submit.count()) await submit.first().click();
    }
    await page.waitForFunction((b) => {
      const now = `${document.querySelector('.progress-count')?.textContent}|${Boolean(document.querySelector('.task-evidence'))}`;
      return now !== b || document.querySelector('.step-complete');
    }, before);
  }
  await page.locator('.step-complete', { hasText: 'finished every skill' }).waitFor();
  r = await records(page);
  const end = r.selfReport.filter((x) => x.skillId !== '_example');
  assert.equal(end.length, 5);
  for (const x of end) {
    assert.ok(x.retrospective, `${x.skillId}: window 2 is the end of the programme, so retrospective items are asked`);
    assert.ok(Object.values(x.retrospective).every((v) => v === 4));
  }
  const ct = r.taskAttempt.filter((a) => a.skillId === 'critical');
  assert.deepEqual(ct.map((a) => a.taskId).sort(), ['ct-t1', 'ct-t2', 'ct-t3', 'ct-t4']);
  for (const a of ct) {
    assert.equal(a.status, 'complete', a.taskId);
    assert.ok(a.itemResponses.every((x) => /^CT-T\d-[AB]\d\d$/.test(x.itemId)), `${a.taskId}: assessment items only`);
  }
  assert.equal(typeof ct.find((a) => a.taskId === 'ct-t3').score.brier, 'number');
  const cr = r.taskAttempt.filter((a) => a.skillId === 'creativity');
  assert.deepEqual(cr.map((a) => a.taskId).sort(), ['cr-t1', 'cr-t2']);
  for (const a of cr) {
    assert.equal(a.status, 'complete', a.taskId);
    // S20: both stimuli of the form, in the stored order, each with its own timer.
    assert.deepEqual([...new Set(a.itemResponses.map((x) => x.itemId))], a.stimulusOrder);
    assert.equal(a.stimulusOrder.length, 2);
    assert.ok(a.stimulusOrder.every((id) => /^CR-T\d-[AB]0\d$/.test(id) && id[6] === a.stimulusOrder[0][6]), 'one form');
    assert.equal(a.timing.limitMs, 120_000);
    assert.deepEqual(a.timings.map((x) => x.itemId), a.stimulusOrder);
    assert.equal(a.stimulusScores.length, 2);
  }
  const cu = r.taskAttempt.filter((a) => a.skillId === 'curiosity');
  assert.deepEqual(cu.map((a) => a.taskId).sort(), ['cu-t1', 'cu-t2']);
  for (const a of cu) {
    assert.equal(a.status, 'complete', a.taskId);
    assert.ok(a.itemResponses.every((x) => /^CU-T\d-[AB]\d\d$/.test(x.itemId)), `${a.taskId}: assessment items only`);
  }
  const seekAttempt = cu.find((a) => a.taskId === 'cu-t1');
  assert.equal(seekAttempt.score.rated, 16);
  assert.equal(seekAttempt.score.unlocks, 2);
  assert.equal(seekAttempt.score.tokensUnused, 4);
  assert.equal(cu.find((a) => a.taskId === 'cu-t2').timing.limitMs, 120_000);
  assert.equal(cu.find((a) => a.taskId === 'cu-t2').stimulusScores.length, 2);
  const co = r.taskAttempt.filter((a) => a.skillId === 'collaboration');
  assert.deepEqual(co.map((a) => a.taskId).sort(), ['co-t1', 'co-t2']);
  for (const a of co) {
    assert.equal(a.status, 'complete', a.taskId);
    assert.ok(a.itemResponses.every((x) => /^CO-T\d-[AB]\d\d$/.test(x.itemId)), `${a.taskId}: assessment items only`);
  }
  const sjtAttempt = co.find((a) => a.taskId === 'co-t1');
  assert.equal(sjtAttempt.rawScore, null, 'the SJT is not scored while keys are placeholders');
  assert.equal(sjtAttempt.score.agreement, null);
  assert.equal(sjtAttempt.score.answered, 10);
  const teamAttempt = co.find((a) => a.taskId === 'co-t2');
  assert.equal(teamAttempt.score.decided, 1);
  assert.equal(teamAttempt.score.decisionCorrect, 0, 'proposing without pooling facts ends in the wrong decision');
  assert.equal(teamAttempt.stimulusScores.length, 2, 'two cases (S20)');
  const cm = r.taskAttempt.filter((a) => a.skillId === 'communication');
  assert.deepEqual(cm.map((a) => a.taskId).sort(), ['cm-t1', 'cm-t2', 'cm-t3']);
  for (const a of cm) {
    assert.equal(a.status, 'complete', a.taskId);
    assert.ok(a.itemResponses.every((x) => /^CM-T\d-[AB]\d\d$/.test(x.itemId)), `${a.taskId}: assessment items only`);
  }
  assert.equal(cm.find((a) => a.taskId === 'cm-t1').itemResponses.length, 10);
  assert.equal(cm.find((a) => a.taskId === 'cm-t2').itemResponses.length, 6);
  const rw = cm.find((a) => a.taskId === 'cm-t3');
  assert.equal(rw.score, null);
  assert.equal(rw.coachScorable, true);
  await page.getByRole('link', { name: 'Back to your skills' }).click();
  await page.locator('.skill-grid').waitFor();
  await page.locator('.programme-entry', { hasText: 'Completed: SEP26-2' }).waitFor();

  // Collaboration results: the limits of the tasks, and why the SJT has no score yet
  await page.goto(`${base}index.html?example#/results/collaboration`);
  await page.locator('.results-note', { hasText: 'peer evaluation of real group work' }).waitFor();
  await page.locator('.results-unscored', { hasText: 'Not scored yet' }).waitFor();
  await page.goto(`${base}index.html?example#/hub`);
  await page.locator('.skill-grid').waitFor();
  r = await records(page);
  assert.ok(r.sitting.every((x) => x.completedAt));
});

test('settings: extended time and reduced motion are saved; reset needs the typed word', async (t) => {
  const page = await openApp(t);
  await onboard(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.locator('#time-2').check();
  await page.locator('.save-status', { hasText: 'twice as long' }).waitFor();
  await page.locator('#reduced-motion').check();
  await page.locator('.save-status', { hasText: 'motion reduced' }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), 'reduce');
  await page.locator('#settings-evaluation').check();
  await page.locator('.save-status', { hasText: 'you agree' }).waitFor();
  let r = await records(page);
  assert.deepEqual(r.participant[0].settings, { timeMultiplier: 2, reducedMotion: true });
  assert.equal(r.participant[0].consent.programmeEvaluation, true);

  await page.reload();
  await page.locator('h1', { hasText: 'Settings' }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), 'reduce', 'restored on reload');
  assert.equal(await page.locator('#time-2').isChecked(), true);

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export my data' }).click()]);
  assert.match(download.suggestedFilename(), /^skills5c-P-[0-9A-Z]{4}-[0-9A-Z]{5}-\d{4}-\d{2}-\d{2}\.json$/);
  await page.locator('[role="status"]', { hasText: 'agreed for programme evaluation' }).first().waitFor();

  const reset = page.getByRole('button', { name: 'Delete all data' });
  assert.equal(await reset.isDisabled(), true);
  await page.locator('#reset-confirm').fill('delete');
  assert.equal(await reset.isDisabled(), true, 'the word must match exactly');
  await page.locator('#reset-confirm').fill('DELETE');
  await reset.click();
  await page.locator('h1', { hasText: 'Explore your five core skills' }).waitFor();
  r = await records(page);
  assert.deepEqual(r, {});
});

test('returning students can enter their code, which is checked', async (t) => {
  const page = await openApp(t);
  await page.getByRole('link', { name: 'I already have a code' }).click();
  await page.locator('#returning-code').fill('P-0000-00001');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.locator('#code-error', { hasText: 'not valid' }).waitFor();
  await page.locator('#returning-code').fill('p 0000 00000');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.locator('#consent-tool').check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Skip this question' }).click();
  assert.equal((await page.locator('#participant-code').textContent()).trim(), 'P-0000-00000');
  const r = await records(page);
  assert.equal(r.participant[0].consent.languageBackground, false);
  assert.equal(r.participant[0].languageBackground, undefined);
});

test('a real skill\'s self-report: one facet per screen, every point labelled, resumes after a reload, no quality notice to the student', async (t) => {
  const page = await openApp(t);
  await onboard(page);
  await page.locator('a.skill-tile[data-skill-id="creativity"]').click();
  await page.getByRole('button', { name: 'Start practice' }).waitFor(); // creativity has tasks since S8
  await page.getByRole('button', { name: 'Start assessment' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Start assessment' }).click();

  // Four facets, so four screens of four statements each (sets A and B, D-1)
  await page.locator('.progress-count', { hasText: 'Part 1 of 4' }).waitFor();
  assert.equal(await page.locator('.likert').count(), 4);
  // S18 (D-72): the participant's arm is drawn from their code. Every statement shows the labels of
  // the scale it is on; on the agreement arm every statement is on the agreement scale.
  const arm = assignResponseScale((await records(page)).participant[0].id);
  for (const fs of await page.locator('.likert').all()) {
    const shown = await fs.getAttribute('data-scale');
    if (arm === 'agreement') assert.equal(shown, 'agreement');
    assert.deepEqual(await fs.locator('.likert-label').allTextContents(), [...scaleLabels(shown)]);
  }
  // CR-SR-A01 is a behaviour item: on the frequency arm it is on the frequency scale.
  assert.equal(await page.locator('.likert[data-item="CR-SR-A01"]').getAttribute('data-scale'), arm);

  // Next with an unanswered statement: a plain prompt, and nothing moves on
  await page.locator('.likert').first().locator('.likert-option').nth(3).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.locator('.field-error', { hasText: 'not answered yet' }).waitFor();
  for (const i of [1, 2, 3]) await page.locator('.likert').nth(i).locator('.likert-option').nth(1).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.locator('.progress-count', { hasText: 'Part 2 of 4' }).waitFor();
  await page.locator('.likert').first().locator('.likert-option').nth(4).click();

  // Reload mid-screen: the answered statement is kept and the screen resumes
  await page.reload();
  await page.locator('.progress-count', { hasText: 'Part 2 of 4' }).waitFor();
  assert.equal(await page.locator('.likert').first().locator('input[value="5"]').isChecked(), true);

  // Back keeps earlier answers
  await page.getByRole('button', { name: 'Back' }).click();
  await page.locator('.progress-count', { hasText: 'Part 1 of 4' }).waitFor();
  assert.equal(await page.locator('.likert').first().locator('input[value="4"]').isChecked(), true);
  await page.getByRole('button', { name: 'Next' }).click();

  // Straight-line the rest with "Agree"
  for (let part = 2; part <= 4; part++) {
    await page.locator('.progress-count', { hasText: `Part ${part} of 4` }).waitFor();
    for (const fs of await page.locator('.likert').all()) await fs.locator('.likert-option').nth(3).click();
    await page.getByRole('button', { name: part === 4 ? 'Finish' : 'Next' }).click();
  }
  await page.locator('.step-complete').waitFor();
  const text = (await page.locator('main').textContent()).toLowerCase();
  for (const word of ['straight', 'consisten', 'quality', 'too fast', 'implausible']) assert.ok(!text.includes(word), `no "${word}" shown to the student`);

  const r = await records(page);
  const sr = r.selfReport.find((x) => x.skillId === 'creativity');
  assert.equal(sr.status, 'complete');
  assert.equal(sr.scoringVersion, SCORING_VERSION);
  assert.equal(sr.retrospective, undefined, 'no retrospective items outside an end-of-programme sitting');
  assert.equal(sr.responseScale, arm, 'the arm is recorded on the self-report');
  assert.equal(typeof sr.quality.straightLining, 'boolean');
  for (const k of ['CR1', 'CR2', 'CR3', 'CR4', 'skill']) assert.ok(sr.score[k] >= 1 && sr.score[k] <= 5, k);
});

test('the frequency arm (S18, D-72): behaviour statements on Never to Always, the others on the agreement scale, axe passes', async (t) => {
  // P-07EN-W3AHC is a valid code on the frequency arm (assignResponseScale).
  const code = 'P-07EN-W3AHC';
  assert.equal(assignResponseScale(code), 'frequency');
  const page = await openApp(t);
  await page.getByRole('link', { name: 'I already have a code' }).click();
  await page.locator('#returning-code').fill(code);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.locator('#consent-tool').check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Skip this question' }).click();
  await page.locator('#code-saved').check();
  await page.getByRole('link', { name: 'Go to your skills' }).click();
  await page.locator('a.skill-tile[data-skill-id="curiosity"]').click();
  await page.getByRole('button', { name: 'Start assessment' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Start assessment' }).click();
  await page.locator('.progress-count', { hasText: 'Part 1 of 3' }).waitFor();
  // CU1 mixes the two scales: CU-SR-A03 and CU-SR-B06 carry a frequency word of their own (D-84).
  const content = await import('../../content/curiosity/self-report.js');
  const shownItems = content.formA.filter((it) => it.facet === 'CU1');
  for (const it of shownItems) {
    const fs = page.locator(`.likert[data-item="${it.id}"]`);
    assert.equal(await fs.getAttribute('data-scale'), it.scale, it.id);
    assert.deepEqual(await fs.locator('.likert-label').allTextContents(), [...scaleLabels(it.scale)], it.id);
  }
  assert.ok(shownItems.some((it) => it.scale === 'agreement') && shownItems.some((it) => it.scale === 'frequency'));
  assert.match(await page.locator('.task-self-report .lede').textContent(), /Some statements ask how often you do something/);
  assert.deepEqual((await axeScan(page, 'self-report, frequency arm')).failing, []);
  for (let part = 1; part <= 3; part++) {
    await page.locator('.progress-count', { hasText: `Part ${part} of 3` }).waitFor();
    for (const fs of await page.locator('.likert').all()) await fs.locator('.likert-option').nth(2).click();
    await page.getByRole('button', { name: part === 3 ? 'Finish' : 'Next' }).click();
  }
  await page.locator('.task-seek, .step-complete, .seek-rate').first().waitFor();
  const sr = (await records(page)).selfReport.find((x) => x.skillId === 'curiosity');
  assert.equal(sr.status, 'complete');
  assert.equal(sr.responseScale, 'frequency');
  for (const k of ['CU1', 'CU2', 'CU3', 'skill']) assert.equal(sr.score[k], 3, k);
});

test('critical thinking: practice explains the logic; calibration evidence survives a reload; assessment keeps card order and gives no feedback', async (t) => {
  const page = await openApp(t);
  await onboard(page);
  await page.locator('a.skill-tile[data-skill-id="critical"]').click();
  await page.getByRole('button', { name: 'Start practice' }).click();

  // CT-T1 practice: choosing every card is wrong, and every card is explained
  await page.locator('.progress-count', { hasText: 'Problem 1 of 4' }).waitFor();
  for (const card of await page.locator('.choice-card').all()) await card.click();
  await page.getByRole('button', { name: 'Check' }).click();
  await page.locator('.feedback.incorrect').waitFor();
  assert.equal(await page.locator('.task-reasons li').count(), 4);
  assert.deepEqual((await page.locator('.choice-flag').allTextContents()).sort(), ['Leave', 'Leave', 'Turn', 'Turn']);
  await page.getByRole('button', { name: 'Next problem' }).click();
  await page.locator('.progress-count', { hasText: 'Problem 2 of 4' }).waitFor();
  await page.getByRole('button', { name: 'Check' }).click();
  await page.locator('.field-error', { hasText: 'not chosen any card' }).waitFor();
  assert.equal(await page.locator('.feedback').count(), 0, 'nothing is recorded until confirmed');

  await page.getByRole('button', { name: 'Save and exit' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Save and leave' }).click();
  await page.getByRole('link', { name: 'Start: How sure are you?' }).click();

  // CT-T3 practice: answer and confidence are both required; the evidence screen resumes
  await page.locator('.progress-count', { hasText: 'Question 1 of 4' }).waitFor();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.locator('.field-error', { hasText: 'Please choose an answer and how sure you are.' }).waitFor();
  await page.locator('.choice-card').first().click();
  await page.locator('.task-confidence .likert-option').nth(5).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.locator('.task-evidence').waitFor();
  await page.reload();
  await page.locator('.task-evidence').waitFor();
  await page.locator('.lede', { hasText: 'with 100% confidence' }).waitFor();
  assert.equal(await page.locator('.choice-card[aria-pressed="true"]').count(), 1, 'the first answer is preselected');
  await page.getByRole('button', { name: 'Check' }).click();
  await page.locator('.feedback').waitFor();
  let r = await records(page);
  const cal = r.taskAttempt.find((a) => a.taskId === 'ct-t3');
  assert.deepEqual(cal.itemResponses.map((x) => [x.itemId, x.response.phase]), [['CT-T3-P01', 'initial'], ['CT-T3-P01', 'revised']]);

  // Assessment: the self-report first, then CT-T1 with no feedback and a stable card order
  await page.getByRole('button', { name: 'Save and exit' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Save and leave' }).click();
  await page.getByRole('button', { name: 'Start assessment' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Start assessment' }).click();
  for (let part = 1; part <= 4; part++) {
    await page.locator('.progress-count', { hasText: `Part ${part} of 4` }).waitFor();
    for (const fs of await page.locator('.likert').all()) await fs.locator('.likert-option').nth(2).click();
    await page.getByRole('button', { name: part === 4 ? 'Finish' : 'Next' }).click();
  }
  await page.locator('.step-complete').waitFor();
  await page.locator('.step-complete a.btn').first().click();
  await page.locator('.progress-count', { hasText: 'Problem 1 of 8' }).waitFor();
  const order = await page.locator('.choice-card .choice-text').allTextContents();
  await page.reload();
  await page.locator('.progress-count', { hasText: 'Problem 1 of 8' }).waitFor();
  assert.deepEqual(await page.locator('.choice-card .choice-text').allTextContents(), order, 'card order kept after a reload');
  await page.locator('.choice-card').nth(0).click();
  await page.locator('.choice-card').nth(1).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.locator('.progress-count', { hasText: 'Problem 2 of 8' }).waitFor();
  assert.equal(await page.locator('.feedback').count(), 0, 'no feedback in assessment mode');
  r = await records(page);
  const sel = r.taskAttempt.find((a) => a.taskId === 'ct-t1' && a.itemResponses.some((x) => !x.itemId.includes('-P')));
  const resp = sel.itemResponses[0].response;
  assert.equal(resp.selected.length, 2);
  assert.deepEqual([...resp.order].sort(), [0, 1, 2, 3]);
  assert.equal(r.sitting.find((s) => s.id === sel.sittingId).mode, 'assessment');
});

test('creativity practice: timed idea list with a live count, pause, reload resume and feedback on kinds of idea', async (t) => {
  const page = await openApp(t);
  await onboard(page);
  await page.locator('a.skill-tile[data-skill-id="creativity"]').click();
  await page.getByRole('button', { name: 'Start practice' }).click();

  // Intro: nothing runs until the student starts the timer
  await page.locator('.task-ideas-intro', { hasText: 'You will have 2 minutes' }).waitFor();
  let r = await records(page);
  assert.equal(r.taskAttempt[0].itemResponses.length, 0);
  assert.notEqual(r.taskAttempt[0].timerSnapshot?.state, 'running');
  await page.getByRole('button', { name: 'Start the timer' }).click();
  const area = page.locator('.task-ideas textarea');
  await area.waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.tagName), 'TEXTAREA');
  assert.equal(await page.locator('[role="timer"]').count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Add 1 minute' }).isVisible(), false, 'extension is offered only near the end');

  // Which practice item was drawn decides the ideas; write a mix of valid and unscorable lines
  const question = await page.locator('.task-ideas-question').textContent();
  const lines = question.includes('pencil')
    ? ['write a shopping list', 'hold your hair in a bun', 'asdkj qwpeo', 'write a shopping list again', 'tap out a rhythm like a drumstick']
    : ['wipe up spills', 'a superhero cape for a child', 'asdkj qwpeo', 'wipe up the spills', 'wave it as a flag'];
  await area.click();
  for (const l of lines) { await page.keyboard.type(l); await page.keyboard.press('Enter'); }
  await page.locator('.task-ideas-count', { hasText: 'Uses so far: 5' }).waitFor();

  // Pause locks the text box; resume unlocks it
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.locator('.timer-state', { hasText: 'Paused' }).waitFor();
  assert.equal(await area.evaluate((el) => el.readOnly), true);
  await page.getByRole('button', { name: 'Resume' }).click();
  assert.equal(await area.evaluate((el) => el.readOnly), false);

  // Reload: the text is kept and the timer comes back paused
  await page.waitForTimeout(2300); // the draft is saved 2 s after the last change
  await page.reload();
  await area.waitFor();
  assert.equal((await area.inputValue()).trim(), lines.join('\n'));
  await page.locator('.timer-note', { hasText: 'paused while you were away' }).waitFor();
  r = await records(page);
  const draft = r.taskAttempt[0].itemResponses.at(-1).response;
  assert.deepEqual(draft.lines, lines);
  assert.equal(draft.final, false);
  await page.getByRole('button', { name: 'Resume' }).click();

  // Finishing early asks first
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByRole('button', { name: 'Keep writing' }).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByRole('button', { name: 'Finish now' }).click();

  // Feedback: every line with its kind or why it did not count, kinds used, kinds not tried
  const fb = page.locator('.task-ideas-feedback');
  await fb.waitFor();
  assert.equal(await fb.locator('.idea-line').count(), 5);
  assert.equal(await fb.locator('.idea-line.not-counted').count(), 2);
  await fb.locator('.idea-reason', { hasText: 'not recognised as English words' }).waitFor();
  await fb.locator('.idea-reason', { hasText: 'same idea as an earlier line' }).waitFor();
  assert.ok(await fb.locator('.tag-row .tag').count() >= 2);
  assert.equal(await fb.locator('h3', { hasText: 'not tried yet' }).count(), 1);
  assert.equal(await fb.locator('.task-reasons li').count(), 3);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.locator('.step-complete').waitFor();
  r = await records(page);
  const done = r.taskAttempt.find((a) => a.taskId === 'cr-t1');
  assert.equal(done.status, 'complete');
  assert.equal(done.itemResponses.at(-1).response.final, true);
  assert.equal(done.score.fluency, 3);
  assert.equal(done.score.nonWords, 1);
  assert.equal(done.score.duplicates, 1);
  assert.equal(r.sitting.find((s) => s.id === done.sittingId).mode, 'practice');
});

test('creativity assessment: extended time applies, time can be added near the end, the text box locks at expiry, no feedback', async (t) => {
  const page = await openApp(t);
  await page.clock.install();
  await page.reload();
  await onboard(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.locator('#time-1-5').check();
  await page.goto(`${base}index.html?example#/skill/creativity`);
  await page.getByRole('button', { name: 'Start assessment' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Start assessment' }).click();
  for (let part = 1; part <= 4; part++) {
    await page.locator('.progress-count', { hasText: `Part ${part} of 4` }).waitFor();
    for (const fs of await page.locator('.likert').all()) await fs.locator('.likert-option').nth(2).click();
    await page.getByRole('button', { name: part === 4 ? 'Finish' : 'Next' }).click();
  }
  await page.locator('.step-complete a.btn').first().click();

  // Form A or B by participant code: two fixed objects (S20), in the attempt's stored order, 2 minutes
  // each before the multiplier.
  await page.locator('.task-ideas-intro', { hasText: 'You will have 3 minutes for this part' }).waitFor();
  await page.locator('.task-ideas-intro', { hasText: 'This task has 2 parts' }).waitFor();
  let r = await records(page);
  const form = firstForm(r.participant[0].id);
  const IDEAS = {
    'a cardboard box': 'store old clothes\nsit on it as a stool\ngrow seedlings in it',
    'an empty glass jar': 'store dry pasta\nhold a candle\nbury a time capsule',
    'a plastic shopping bag': 'line a small rubbish bin\nmake a kite\nfreeze leftover soup',
    'an old newspaper': 'do the crossword\nhelp to start a fire\nfold a paper boat',
  };
  const objects = form === 'A' ? ['a cardboard box', 'a plastic shopping bag'] : ['an empty glass jar', 'an old newspaper'];
  const objectNow = async () => {
    const q = await page.locator('.task-ideas-question').textContent();
    const o = objects.find((x) => q.includes(x));
    assert.ok(o, `the question names one of form ${form}'s objects: ${q}`);
    return o;
  };
  const first = await objectNow();
  await page.getByRole('button', { name: 'Start the timer' }).click();
  const area = page.locator('.task-ideas textarea');
  await area.fill(IDEAS[first]);

  // 3:00 allowed; 2:35 later, 25 s are left and an extension is offered
  await page.clock.runFor(155_000);
  const extend = page.getByRole('button', { name: 'Add 1 minute' });
  await extend.waitFor();
  await extend.click();
  await page.locator('.timer-note', { hasText: '1 minute added' }).waitFor();
  await page.clock.runFor(90_000);
  await page.locator('.timer-state', { hasText: 'Time is up' }).waitFor();
  assert.equal(await area.evaluate((el) => el.readOnly), true);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  assert.equal(await page.locator('.task-ideas-feedback').count(), 0, 'no feedback in assessment mode');

  // Part 2: the other object, its own timer, finished early.
  await page.locator('.task-ideas-intro', { hasText: 'Part 1 is finished and saved' }).waitFor();
  const second = await objectNow();
  assert.notEqual(second, first);
  await page.getByRole('button', { name: 'Start the timer' }).click();
  await area.fill(IDEAS[second].split('\n').slice(0, 2).join('\n'));
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByRole('button', { name: 'Finish now' }).click();
  await page.locator('.step-complete').waitFor();
  assert.equal(await page.locator('.task-ideas-feedback').count(), 0, 'no feedback in assessment mode');

  r = await records(page);
  const a = r.taskAttempt.find((x) => x.taskId === 'cr-t1');
  const ids = a.stimulusOrder;
  assert.deepEqual(ids.map((id) => id.slice(0, 7)), [`CR-T1-${form}`, `CR-T1-${form}`]);
  assert.deepEqual(a.timings, [
    { itemId: ids[0], limitMs: 120_000, multiplier: 1.5, extendedMs: 60_000, pausedMs: 0, expired: true },
    { itemId: ids[1], limitMs: 120_000, multiplier: 1.5, extendedMs: 0, pausedMs: 0, expired: false },
  ]);
  assert.deepEqual(a.timing, { limitMs: 120_000, multiplier: 1.5, extendedMs: 60_000, pausedMs: 0, expired: true });
  assert.deepEqual(a.stimulusScores.map((x) => [x.itemId, x.position, x.score.fluency]), [[ids[0], 1, 3], [ids[1], 2, 2]]);
  assert.equal(a.score.fluency, 2.5, 'the mean across the two objects');
  assert.equal(a.rawScore, 2.5);
  assert.equal(typeof a.score.originality, 'number');
  assert.equal(a.scoringVersion, SCORING_VERSION);
});

test('communication: practice explains each key; the passage is unmarked; the rewrite resumes after a reload; assessment stores the text with no score', async (t) => {
  const page = await openApp(t);
  await onboard(page);
  await page.locator('a.skill-tile[data-skill-id="communication"]').click();
  await page.getByRole('button', { name: 'Start practice' }).click();

  // CM-T1 practice: both questions are required; the key and its rationale are shown
  await page.locator('.progress-count', { hasText: 'Pair 1 of 5' }).waitFor();
  await page.getByRole('button', { name: 'Check' }).click();
  await page.locator('.field-error', { hasText: 'Please choose the clearer version.' }).waitFor();
  const parts = page.locator('.task-part');
  assert.equal(await parts.count(), 2);
  assert.deepEqual(await parts.nth(0).locator('.choice-key').allTextContents(), ['1', '2']);
  await parts.nth(0).locator('.choice-card').nth(0).click(); // CM-T1-P01: Version 2 is the clearer
  await page.getByRole('button', { name: 'Check' }).click();
  await page.locator('.field-error', { hasText: 'what mainly makes it clearer' }).waitFor();
  await parts.nth(1).locator('.choice-card', { hasText: 'puts the main point first' }).click();
  await page.getByRole('button', { name: 'Check' }).click();
  const fb = page.locator('.feedback.incorrect');
  await fb.waitFor();
  await fb.locator('p', { hasText: 'The clearer version is Version 2.' }).waitFor();
  await fb.locator('p', { hasText: 'says it first' }).waitFor();
  assert.equal(await parts.nth(0).locator('.choice-card.correct').count(), 1);
  assert.equal(await parts.nth(1).locator('.choice-card.correct').count(), 1);
  await page.getByRole('button', { name: 'Next pair' }).click();
  await page.locator('.progress-count', { hasText: 'Pair 2 of 5' }).waitFor();

  // CM-T2 practice: nothing in the passage is marked; a right answer explains why
  await page.getByRole('button', { name: 'Save and exit' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Save and leave' }).click();
  await page.getByRole('link', { name: 'Start: Spot the problem' }).click();
  await page.locator('.progress-count', { hasText: 'Passage 1 of 5' }).waitFor();
  assert.equal(await page.locator('.task-passage u, .task-passage mark, .task-passage strong, .task-passage em').count(), 0, 'the passage is unmarked');
  const spot = page.locator('.task-part');
  assert.equal(await spot.nth(0).locator('.choice-card').count(), 5);
  assert.equal(await spot.nth(1).locator('.choice-card').count(), 5);
  await spot.nth(0).locator('.choice-card').nth(2).click(); // CM-T2-P01: sentence 3
  await spot.nth(1).locator('.choice-card', { hasText: 'Unclear meaning' }).click();
  await page.getByRole('button', { name: 'Check' }).click();
  await page.locator('.feedback.correct', { hasText: 'could mean Chen\'s desk' }).waitFor();

  // CM-T3 practice: a text is required; copying the original keeps the production load low;
  // the text and the self-check survive a reload; practice shows an example and a note per point
  await page.getByRole('button', { name: 'Save and exit' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Save and leave' }).click();
  await page.getByRole('link', { name: 'Start: Rewrite' }).click();
  await page.locator('.task-rewrite').waitFor();
  await page.getByRole('button', { name: 'Next: check your rewrite' }).click();
  await page.locator('.field-error', { hasText: 'Please write your rewrite' }).waitFor();
  const original = await page.locator('.task-passage p:not(.eyebrow)').first().textContent();
  await page.getByRole('button', { name: 'Copy the original into the box' }).click();
  assert.equal(await page.locator('textarea').inputValue(), original);
  await page.locator('textarea').fill('A shorter, clearer message. Thank you.');
  await page.waitForFunction(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const v = localStorage.getItem(localStorage.key(i));
      if (v.includes('"cm-t3"') && v.includes('A shorter, clearer message.')) return true;
    }
    return false;
  });
  await page.reload();
  await page.locator('textarea').waitFor();
  assert.equal(await page.locator('textarea').inputValue(), 'A shorter, clearer message. Thank you.');
  await page.getByRole('button', { name: 'Next: check your rewrite' }).click();
  await page.locator('.task-self-check').waitFor();
  assert.equal(await page.locator('.task-self-check .likert').count(), 5);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.locator('.field-error', { hasText: 'Please answer every point.' }).waitFor();
  const checks = page.locator('.task-self-check .likert');
  await checks.nth(0).locator('.likert-option').nth(0).click();
  await checks.nth(1).locator('.likert-option').nth(1).click();
  await page.reload();
  await page.locator('.task-self-check').waitFor();
  assert.equal(await checks.nth(1).locator('input[value="partly"]').isChecked(), true, 'self-check answers survive a reload');
  for (let i = 2; i < 5; i++) await checks.nth(i).locator('.likert-option').nth(2).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.locator('.task-rewrite-feedback h2', { hasText: 'An example rewrite' }).waitFor();
  assert.equal(await page.locator('.task-rubric-notes li').count(), 5);
  await page.locator('.task-rubric-notes .tag', { hasText: 'You said: Partly' }).waitFor();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.locator('.step-complete').waitFor();

  // Assessment: the self-report, then the three tasks with no feedback
  await page.goto(`${base}index.html?example#/skill/communication`);
  await page.getByRole('button', { name: 'Start assessment' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Start assessment' }).click();
  for (let part = 1; part <= 3; part++) {
    await page.locator('.progress-count', { hasText: `Part ${part} of 3` }).waitFor();
    for (const fs of await page.locator('.likert').all()) await fs.locator('.likert-option').nth(2).click();
    await page.getByRole('button', { name: part === 3 ? 'Finish' : 'Next' }).click();
  }
  await page.locator('.step-complete').waitFor();
  await page.locator('.step-complete a.btn').first().click();
  for (const [noun, n] of [['Pair', 10], ['Passage', 6]]) {
    for (let i = 1; i <= n; i++) {
      await page.locator('.progress-count', { hasText: `${noun} ${i} of ${n}` }).waitFor();
      for (const part of await page.locator('.task-part').all()) await part.locator('.choice-card').first().click();
      await page.getByRole('button', { name: i === n ? 'Finish' : 'Next', exact: true }).click();
      if (i === 1) assert.equal(await page.locator('.feedback').count(), 0, 'no feedback in assessment mode');
    }
    await page.locator('.step-complete').waitFor();
    await page.locator('.step-complete a.btn').first().click();
  }
  // Two messages, one of each genre (D-27): "Message 1 of 2" ends with "Next message".
  const texts = ['Could you approve a short delay to the app update by Friday?', 'Could we move our meeting next week to another day?'];
  for (const [i, text] of texts.entries()) {
    await page.locator('.task-rewrite').waitFor();
    await page.locator('.task-context .eyebrow', { hasText: `Message ${i + 1} of 2` }).waitFor();
    await page.locator('textarea').fill(text);
    await page.getByRole('button', { name: 'Next: check your rewrite' }).click();
    for (const fs of await page.locator('.task-self-check .likert').all()) await fs.locator('.likert-option').first().click();
    await page.getByRole('button', { name: i === 0 ? 'Next message' : 'Finish', exact: true }).click();
    if (i === 0) {
      // A reload between the messages resumes at the second one.
      await page.reload();
      await page.locator('.task-context .eyebrow', { hasText: 'Message 2 of 2' }).waitFor();
    }
  }
  await page.locator('.step-complete').waitFor();
  assert.equal(await page.locator('.task-rewrite-feedback').count(), 0, 'no example rewrite in assessment mode');

  const r = await records(page);
  const sitting = r.sitting.find((s) => s.skillId === 'communication' && s.mode === 'assessment');
  const mine = r.taskAttempt.filter((a) => a.sittingId === sitting.id);
  assert.deepEqual(mine.map((a) => a.taskId).sort(), ['cm-t1', 'cm-t2', 'cm-t3']);
  const t1 = mine.find((a) => a.taskId === 'cm-t1');
  for (const k of ['CM1', 'CM2', 'CM3', 'version', 'reason']) assert.equal(typeof t1.score[k], 'number', k);
  const t2 = mine.find((a) => a.taskId === 'cm-t2');
  assert.equal(t2.itemResponses[0].response.sentence, 0);
  assert.equal(t2.itemResponses[0].response.problemOrder.length, 5);
  const rw = mine.find((a) => a.taskId === 'cm-t3');
  assert.equal(rw.status, 'complete');
  assert.equal(rw.score, null);
  assert.equal(rw.rawScore, null);
  assert.equal(rw.coachScorable, true);
  assert.equal(rw.unchangedRewrites, 0);
  const finals = rw.itemResponses.filter((x) => x.response.final);
  assert.deepEqual(finals.map((x) => x.itemId.slice(-3)), sitting.formId === 'A' ? ['A01', 'A02'] : ['B01', 'B02']);
  assert.deepEqual(finals.map((x) => x.response.text), texts);
  const last = rw.itemResponses.at(-1);
  assert.equal(last.response.final, true);
  assert.deepEqual(Object.values(last.response.selfCheck), ['yes', 'yes', 'yes', 'yes', 'yes']);
  assert.equal(sitting.scoringVersion, SCORING_VERSION);
});

test('curiosity: ratings come first and resume after a reload; tokens limit what can be unlocked; reading is timed; questions are classified in practice', async (t) => {
  const page = await openApp(t);
  await onboard(page);
  await page.locator('a.skill-tile[data-skill-id="curiosity"]').click();
  await page.getByRole('button', { name: 'Start practice' }).click();

  // Part 1: three questions per practice screen, two labelled scales each, no answers shown
  await page.locator('.progress-count', { hasText: 'Part 1 of 2' }).waitFor();
  assert.equal(await page.locator('.seek-question').count(), 3);
  assert.deepEqual(await page.locator('.seek-question').first().locator('[data-scale="knowledge"] .likert-label').allTextContents(),
    ['Nothing', 'A little', 'Some', 'Quite a lot', 'I know the answer']);
  assert.equal(await page.locator('.seek-answer-text').count(), 0);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.locator('.field-error', { hasText: 'not finished yet' }).waitFor();

  // Half a rating survives a reload
  const first = page.locator('.seek-question').first();
  await first.locator('[data-scale="knowledge"] .likert-option').nth(1).click();
  await page.reload();
  await page.locator('.progress-count', { hasText: 'Part 1 of 2' }).waitFor();
  assert.equal(await page.locator('.seek-question').first().locator('[data-scale="knowledge"] input[value="2"]').isChecked(), true);

  // Part 1 rated as gaps (know a little, extremely curious); part 2 as known and not interesting
  for (const q of await page.locator('.seek-question').all()) {
    await q.locator('[data-scale="knowledge"] .likert-option').nth(1).click();
    await q.locator('[data-scale="curiosity"] .likert-option').nth(4).click();
  }
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.locator('.progress-count', { hasText: 'Part 2 of 2' }).waitFor();
  for (const q of await page.locator('.seek-question').all()) {
    await q.locator('[data-scale="knowledge"] .likert-option').nth(4).click();
    await q.locator('[data-scale="curiosity"] .likert-option').nth(0).click();
  }
  await page.getByRole('button', { name: 'Next: choose answers' }).click();

  // Part 2: the list, two tokens; ratings can no longer be changed
  await page.locator('.seek-list').waitFor();
  assert.equal(await page.locator('.seek-item').count(), 6);
  assert.equal(await page.locator('.task-seek input[type="radio"]').count(), 0);
  await page.locator('.seek-tokens-text', { hasText: 'Tokens left: 2 of 2' }).waitFor();
  await page.locator('.seek-item button', { hasText: 'Unlock the answer' }).first().click();
  await page.locator('.seek-answer').waitFor();
  assert.ok((await page.locator('.seek-answer-text').textContent()).length > 100);
  assert.ok(await page.locator('.seek-sources li').count() >= 1, 'the answer shows its sources');
  await page.locator('.seek-tokens-text', { hasText: 'Tokens left: 1 of 2' }).waitFor();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Back to the questions' }).click();
  await page.locator('.seek-list').waitFor();
  assert.equal(await page.locator('.seek-item.unlocked').count(), 1);

  // Reload in part 2: the unlocked answer and the spent token are kept
  await page.reload();
  await page.locator('.seek-list').waitFor();
  assert.equal(await page.locator('.seek-item.unlocked').count(), 1);
  await page.locator('.seek-tokens-text', { hasText: 'Tokens left: 1 of 2' }).waitFor();
  await page.locator('.seek-item:not(.unlocked) button', { hasText: 'Unlock the answer' }).first().click();
  await page.getByRole('button', { name: 'Back to the questions' }).click();
  await page.locator('.seek-list').waitFor();
  assert.equal(await page.locator('.seek-item button:disabled', { hasText: 'No tokens left' }).count(), 4);
  // Reading an unlocked answer again costs nothing
  await page.locator('.seek-item button', { hasText: 'Read again' }).first().click();
  await page.getByRole('button', { name: 'Back to the questions' }).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();

  // Practice summary of the student's own choices, without any score
  const fb = page.locator('.seek-feedback');
  await fb.waitFor();
  assert.equal(await fb.locator('.task-reasons li').count(), 2);
  let r = await records(page);
  const seekA = r.taskAttempt.find((a) => a.taskId === 'cu-t1');
  const reads = seekA.itemResponses.filter((x) => x.response.kind === 'read');
  assert.equal(seekA.itemResponses.filter((x) => x.response.kind === 'unlock').length, 2);
  assert.equal(reads.length, 3);
  assert.ok(reads[0].response.readMs >= 300, `reading time recorded: ${reads[0].response.readMs}`);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.locator('.step-complete').waitFor();
  r = await records(page);
  const done = r.taskAttempt.find((a) => a.taskId === 'cu-t1');
  assert.equal(done.status, 'complete');
  assert.equal(done.score.gapTargeting, 1);
  assert.equal(done.score.gapBaseRate, 0.5);
  assert.equal(done.score.gapAdvantage, 0.5);

  // CU-T2 practice: the situation, the timer, one question per line, feedback on each line
  await page.locator('.step-complete a.btn').first().click();
  await page.locator('.task-questions .task-ideas-material').waitFor();
  await page.getByRole('button', { name: 'Start the timer' }).click();
  const area = page.locator('.task-questions textarea');
  await area.click();
  for (const l of ['Why do most staff still come in on Fridays?', 'When did the company make the change?', 'why why why', 'How many staff work there?']) {
    await page.keyboard.type(l);
    await page.keyboard.press('Enter');
  }
  await page.locator('.task-ideas-count', { hasText: 'Questions so far: 4' }).waitFor();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByRole('button', { name: 'Finish now' }).click();
  const qfb = page.locator('.task-ideas-feedback');
  await qfb.waitFor();
  assert.equal(await qfb.locator('.idea-line').count(), 4);
  await qfb.locator('.idea-reason', { hasText: 'the same word is repeated' }).waitFor();
  assert.equal(await qfb.locator('.tag', { hasText: 'Asks why, how or what if' }).count(), 1);
  assert.equal(await qfb.locator('.tag', { hasText: 'Asks for a fact' }).count(), 2);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.locator('.step-complete').waitFor();
  r = await records(page);
  const q = r.taskAttempt.find((a) => a.taskId === 'cu-t2');
  assert.equal(q.score.questions, 3);
  assert.equal(q.score.explanatory, 1);
  assert.equal(q.score.repetitive, 1);
  assert.equal(q.score.explanatoryProportion, 1 / 3);
});

test('collaboration: the SJT rates every response on a labelled scale and resumes; the team task discloses scripted teammates, reveals facts only when asked, and resumes after a reload', async (t) => {
  const page = await openApp(t);
  await onboard(page);
  await page.locator('a.skill-tile[data-skill-id="collaboration"]').click();
  await page.getByRole('button', { name: 'Start practice' }).click();

  // CO-T1 practice: four responses, each on a four-point scale with every point labelled
  await page.locator('.progress-count', { hasText: 'Situation 1 of 3' }).waitFor();
  assert.equal(await page.locator('.sjt-option').count(), 4);
  assert.deepEqual(await page.locator('.sjt-option').first().locator('.likert-label').allTextContents(),
    ['Not effective', 'Slightly effective', 'Fairly effective', 'Very effective']);
  await page.locator('.sjt-option').first().locator('.likert-option').nth(3).click();
  await page.getByRole('button', { name: 'Check' }).click();
  await page.locator('.field-error', { hasText: 'not rated yet' }).waitFor();
  for (const fs of await page.locator('.sjt-option').all()) await fs.locator('.likert-option').nth(2).click();
  await page.getByRole('button', { name: 'Check' }).click();
  const notes = page.locator('.sjt-considerations');
  await notes.waitFor();
  assert.match(await notes.textContent(), /have not been set yet/);
  assert.equal(await page.locator('.task-sjt .correct, .task-sjt .incorrect').count(), 0, 'no response is marked');
  await page.getByRole('button', { name: 'Next situation' }).click();

  // A half-rated situation survives a reload, in the same order
  await page.locator('.progress-count', { hasText: 'Situation 2 of 3' }).waitFor();
  const order = await page.locator('.sjt-option .likert-prompt').allTextContents();
  await page.locator('.sjt-option').nth(1).locator('.likert-option').nth(0).click();
  await page.reload();
  await page.locator('.progress-count', { hasText: 'Situation 2 of 3' }).waitFor();
  assert.deepEqual(await page.locator('.sjt-option .likert-prompt').allTextContents(), order);
  assert.equal(await page.locator('.sjt-option').nth(1).locator('input[value="1"]').isChecked(), true);
  for (let n = 2; n <= 3; n++) {
    await page.locator('.progress-count', { hasText: `Situation ${n} of 3` }).waitFor();
    for (const fs of await page.locator('.sjt-option').all()) await fs.locator('.likert-option').nth(1).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: n === 3 ? 'Finish' : 'Next situation' }).click();
  }
  await page.locator('.step-complete').waitFor();
  let r = await records(page);
  const sjtA = r.taskAttempt.find((a) => a.taskId === 'co-t1');
  assert.equal(sjtA.status, 'complete');
  assert.equal(sjtA.rawScore, null);
  assert.equal(sjtA.score.answered, 3);

  // CO-T2 practice: the disclosure comes first
  await page.locator('.step-complete a.btn').first().click();
  await page.locator('.team-disclosure', { hasText: 'not real people' }).waitFor();
  await page.locator('.team-members .tag', { hasText: 'Scripted' }).waitFor();
  // S21: the turn limit is stated before the discussion starts
  await page.locator('.team-turn-rule', { hasText: 'You have 5 turns' }).waitFor();
  await page.getByRole('button', { name: 'Start the discussion' }).click();
  const lines = page.locator('.team-log .team-line');
  assert.equal(await lines.count(), 2, 'each teammate opens');
  const turns = page.locator('.team-turns .notice-title');
  assert.equal(await turns.textContent(), 'Turns left: 5 of 5');

  // Proposing the best option too early is not accepted; nothing hidden is revealed; no turn used
  await page.locator('#team-propose').selectOption('wed');
  await page.getByRole('button', { name: 'Propose', exact: true }).click();
  await page.locator('.team-line[data-kind="prefer"]', { hasText: 'looks stronger' }).waitFor();
  assert.equal(await turns.textContent(), 'Turns left: 5 of 5');

  // Ask Lena for new facts (S21): she will not repeat what everyone knows; one turn used
  await page.locator('#team-steer-who').selectOption('lena');
  await page.getByRole('button', { name: 'Ask for new facts' }).click();
  await page.locator('.team-line[data-kind="steered"]').waitFor();
  assert.equal(await turns.textContent(), 'Turns left: 4 of 5');
  assert.deepEqual(await page.locator('#team-steer-who option').allTextContents(), ['Tomas'], 'Lena is not offered again');

  // Share both facts only you hold, by their text
  for (const text of ['Everyone\'s last class on Wednesday', 'Library rooms must be booked']) {
    await page.locator('.team-fact', { hasText: text }).getByRole('button', { name: 'Share' }).click();
    await page.locator('.team-fact', { hasText: text }).getByRole('button', { name: 'Shared' }).waitFor();
  }
  // Ask Lena about Wednesday: she tells a fact only she knows
  await page.locator('#team-ask-who').selectOption('lena');
  await page.locator('#team-ask-about').selectOption('wed');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await page.locator('.team-line[data-kind="tell"]', { hasText: 'Nobody in the team has a class' }).waitFor();
  assert.equal(await turns.textContent(), 'Turns left: 1 of 5');
  const count = await lines.count();

  // Reload: the discussion is replayed exactly, turns included
  await page.reload();
  await page.locator('.team-log').waitFor();
  assert.equal(await lines.count(), count);
  assert.equal(await turns.textContent(), 'Turns left: 1 of 5');
  await page.locator('.team-fact', { hasText: 'Library rooms must be booked' }).getByRole('button', { name: 'Shared' }).waitFor();

  // Ask Lena about Monday with the last turn: then only proposing and finishing remain
  await page.locator('#team-ask-who').selectOption('lena');
  await page.locator('#team-ask-about').selectOption('mon');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await page.locator('.team-line[data-kind="tell"]', { hasText: 'other side of the city' }).waitFor();
  await page.locator('.team-turns', { hasText: 'You have used all your turns' }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Ask', exact: true }).isDisabled(), true);
  assert.equal(await page.getByRole('button', { name: 'Ask for new facts' }).isDisabled(), true);
  assert.equal(await page.locator('.team-fact button:not([disabled])').count(), 0);
  await page.locator('#team-propose').selectOption('wed');
  await page.getByRole('button', { name: 'Propose', exact: true }).click();
  await page.locator('.team-outcome', { hasText: 'The team chose' }).waitFor();
  const fb = page.locator('.team-feedback');
  await fb.waitFor();
  assert.equal(await fb.locator('.tag', { hasText: 'You shared this' }).count(), 2);
  assert.equal(await fb.locator('.tag', { hasText: /^Came out$/ }).count(), 2);
  assert.equal(await fb.locator('.tag', { hasText: 'Never came out' }).count(), 2);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.locator('.step-complete').waitFor();
  r = await records(page);
  const teamA = r.taskAttempt.find((a) => a.taskId === 'co-t2');
  assert.equal(teamA.status, 'complete');
  assert.equal(teamA.itemResponses[0].response.kind, 'start', 'the rules are stored first');
  assert.equal(teamA.itemResponses[0].response.turnLimit, 5);
  assert.equal(teamA.score.decisionCorrect, 1);
  assert.equal(teamA.score.sharedOwnProportion, 1);
  assert.equal(teamA.score.targetedQuestions, 2);
  assert.equal(teamA.score.questions, 2);
  assert.equal(teamA.score.proposals, 2);
  assert.equal(teamA.score.steers, 1);
  assert.equal(teamA.score.turns, 5);
  assert.equal(teamA.score.turnLimit, 5);
  assert.equal(teamA.score.repeats, 0);
});
