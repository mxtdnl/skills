// S14 quality pass: end-to-end tests in Chromium, with Playwright and axe-core.
//
//   npm run e2e
//
// 1. Keyboard only: every skill in Practice and Assessment, every step, using Tab, Shift+Tab,
//    the arrow keys, Space and Enter only (no mouse). The page is reloaded once in every step,
//    after its first answer, and must resume exactly. axe-core runs on every new screen; any
//    violation, of any impact, fails the test (D-61). The focused control must always
//    show a visible focus indicator.
// 2. 390px touch run of every skill in both modes (taps, no mouse): no sideways scrolling and
//    no touch target under 44px on any screen, axe on every screen; then an export of the
//    resulting data and its import into a fresh browser, which must hold identical records.
// 3. Extended time: twice as long is honoured by every timed task (the clock is faked).
// 4. Reduced motion: the system setting and the Settings switch each make every transition and
//    animation 0.001ms, and stop the hover lift.
// 5. The legacy prototype is not linked from the application or the coach view.
//
// The developer stub skill is not loaded (no ?example). Development only: nothing here is
// shipped. axe-core is a devDependency; see tests/e2e/support.mjs.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadPlaywright, serve, newPage, records, axeScan, kbPress, kbRadio, tabToEl } from './support.mjs';
import { resultsStorage } from '../results-fixture.mjs';
import { cohortFiles } from '../cohort-fixture.mjs';
import {
  configure, SKILLS, KEYBOARD, TOUCH, installFingerprint, screenChecker, onboard, playStep, runSkill, assertStored,
} from './student.mjs';
import { SCHEMA_VERSION } from '../../src/core/version.js';
let server;
let base;
let browser;

before(async () => {
  ({ server, base } = await serve());
  configure({ base });
  configure({ base });
  const { chromium } = loadPlaywright();
  browser = await chromium.launch();
});

after(async () => {
  if (browser) await browser.close();
  if (server) server.close();
});

/** A page with the fingerprint installed. */
async function open(t, options) {
  const { context, page } = await newPage(t, browser, base, options);
  await context.addInitScript(installFingerprint);
  return { context, page };
}

// ---------------------------------------------------------------------------
// 1. Keyboard only, every skill, both modes, a reload in every step, axe on every screen
// ---------------------------------------------------------------------------

for (const skillId of SKILLS) {
  test(`keyboard only: ${skillId} in practice and assessment, every step resumed after a reload, axe on every screen`, async (t) => {
    const { page } = await open(t);
    const checker = screenChecker(page, { manual: true });
    await onboard(page, KEYBOARD);
    for (const mode of ['practice', 'assessment']) {
      await runSkill(page, { io: KEYBOARD, checker, skillId, mode });
      await assertStored(page, skillId, mode);
    }
    // The results page for the skill, also by keyboard, is checked too.
    await page.goto(`${base}index.html#/results/${skillId}`);
    await page.locator('.results-sitting').waitFor();
    await checker.check(`results ${skillId}`);
    assert.deepEqual(checker.failures, [], `axe and manual checks\n${checker.failures.join('\n')}`);
    t.diagnostic(`${skillId}: ${checker.counts.screens} screens checked with axe, text spacing, label in name and page title`);
    t.diagnostic(`${skillId}: moderate or minor axe violations: ${checker.minor.size ? [...checker.minor].join(' | ') : 'none'}`);
  });
}

// ---------------------------------------------------------------------------
// 1b. axe on the screens outside the step runs
// ---------------------------------------------------------------------------

test('axe: first run, settings and dialogs, results, profile, progress, the printed report, the coach view and the style guide', async (t) => {
  const failures = [];
  const scan = async (page, label) => failures.push(...(await axeScan(page, label)).failing);

  // First run, by keyboard, every screen
  const { page } = await open(t);
  await page.goto(`${base}index.html`);
  await page.locator('h1', { hasText: 'Explore your five core skills' }).waitFor();
  await scan(page, 'welcome');
  await kbPress(page, page.getByRole('link', { name: 'Start', exact: true }));
  await page.locator('#consent-tool').waitFor();
  await scan(page, 'consent');
  await kbPress(page, page.getByRole('button', { name: 'Continue' }));
  await page.locator('#consent-error:not(:empty)').waitFor();
  await scan(page, 'consent with an error');
  await page.keyboard.press('Space');
  await kbPress(page, page.getByRole('button', { name: 'Continue' }));
  await page.locator('input[name="language"]').first().waitFor();
  await scan(page, 'language question');
  await kbPress(page, page.getByRole('button', { name: 'Skip this question' }));
  await page.locator('#code-saved').waitFor();
  await scan(page, 'your code');
  await page.goto(`${base}index.html#/settings`);
  await page.locator('h1', { hasText: 'Settings' }).waitFor();
  await scan(page, 'settings');
  await page.goto(`${base}index.html#/start/returning`);
  await page.locator('main h1').waitFor();
  await scan(page, 'returning code');

  // Results views with two programme sittings of every skill (the S11 fixture)
  const { context: seeded, page: rp } = await open(t, { viewport: { width: 1280, height: 900 } });
  await seeded.addInitScript((entries) => {
    try {
      if (!Object.keys(localStorage).some((k) => k.includes(':participant:'))) for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
    } catch { /* storage unavailable */ }
    window.print = () => {};
  }, resultsStorage({ windows: [1, 2] }));
  for (const hash of ['#/hub', '#/profile', '#/progress', ...SKILLS.map((s) => `#/results/${s}`), ...SKILLS.map((s) => `#/skill/${s}`)]) {
    await rp.goto(`${base}index.html${hash}`);
    await rp.locator('main h1').waitFor();
    await scan(rp, hash);
  }
  // The printed report, under print media
  await rp.goto(`${base}index.html#/profile`);
  await rp.getByRole('button', { name: /Print/ }).first().click();
  await rp.locator('#print-report').waitFor({ state: 'attached' });
  await rp.emulateMedia({ media: 'print' });
  await scan(rp, 'printed report');
  await rp.emulateMedia({ media: 'screen' });
  // Reset dialog in Settings
  await rp.goto(`${base}index.html#/settings`);
  await rp.locator('h1', { hasText: 'Settings' }).waitFor();
  await scan(rp, 'settings with data');

  // The coach view, empty and with twelve export files
  const { page: cp } = await open(t, { viewport: { width: 1280, height: 900 } });
  await cp.goto(`${base}cohort.html`);
  await cp.locator('h1').first().waitFor();
  await scan(cp, 'cohort.html empty');
  const fx = await cohortFiles();
  await cp.setInputFiles('#cohort-files', fx.files.map((f) => ({ name: f.name, mimeType: 'application/json', buffer: Buffer.from(f.text) })));
  await cp.getByRole('heading', { name: 'Files held' }).waitFor();
  await scan(cp, 'cohort.html with files');

  // The style guide
  await cp.goto(`${base}styleguide.html`);
  await cp.locator('h1').first().waitFor();
  await scan(cp, 'styleguide.html');

  assert.deepEqual(failures, [], `axe: violations (every impact fails, D-61)\n${failures.join('\n')}`);
});

// ---------------------------------------------------------------------------
// 2. 390px touch run, then export and import
// ---------------------------------------------------------------------------

test('390px touch run of every skill in both modes: no sideways scroll, 44px targets, axe; then an export/import round trip', async (t) => {
  const mobile = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, acceptDownloads: true };
  const { page } = await open(t, mobile);
  const checker = screenChecker(page, { narrow: true });
  await onboard(page, TOUCH);
  for (const skillId of SKILLS) {
    for (const mode of ['practice', 'assessment']) {
      await runSkill(page, { io: TOUCH, checker, skillId, mode, reload: false });
      await assertStored(page, skillId, mode);
    }
  }
  for (const hash of ['#/profile', '#/settings', ...SKILLS.map((s) => `#/results/${s}`)]) {
    await page.goto(`${base}index.html${hash}`);
    await page.locator('main h1').waitFor();
    await checker.check(hash);
  }
  assert.deepEqual(checker.failures, [], `390px checks\n${checker.failures.join('\n')}`);
  t.diagnostic(`${checker.counts.screens} screens checked at 390px`);
  t.diagnostic(`390px: moderate or minor axe violations: ${checker.minor.size ? [...checker.minor].join(' | ') : 'none'}`);

  // Export from Settings (touch), import into a fresh browser, compare every record.
  await page.goto(`${base}index.html#/settings`);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export my data' }).tap()]);
  const file = await download.path();
  const text = await readFile(file, 'utf8');
  const exported = JSON.parse(text);
  assert.equal(exported.schemaVersion, SCHEMA_VERSION);
  const original = await records(page);

  const { page: other } = await open(t, mobile);
  await other.goto(`${base}index.html`);
  await other.getByRole('link', { name: 'I already have a code' }).tap();
  await other.locator('#returning-code').fill(original.participant[0].id);
  await other.getByRole('button', { name: 'Continue' }).tap();
  await other.locator('label[for="consent-tool"]').tap();
  await other.getByRole('button', { name: 'Continue' }).tap();
  await other.getByRole('button', { name: 'Skip this question' }).tap();
  await other.locator('label[for="code-saved"]').tap();
  await other.getByRole('link', { name: 'Go to your skills' }).tap();
  await other.goto(`${base}index.html#/settings`);
  await other.locator('#import-file').setInputFiles(file);
  await other.locator('[role="status"]', { hasText: /Imported/ }).first().waitFor();
  const imported = await records(other);
  const byId = (list) => Object.fromEntries((list || []).map((x) => [x.id, x]));
  for (const type of ['sitting', 'taskAttempt', 'selfReport']) {
    assert.deepEqual(byId(imported[type]), byId(original[type]), `${type}: identical after the round trip`);
  }
  assert.equal(imported.participant[0].id, original.participant[0].id);
});

test('reflow at 320px (WCAG 1.4.10): every skill\'s assessment by touch, with no sideways scroll and 44px targets', async (t) => {
  const { page } = await open(t, { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const checker = screenChecker(page, { axe: false, narrow: true });
  await onboard(page, TOUCH);
  for (const skillId of SKILLS) {
    await runSkill(page, { io: TOUCH, checker, skillId, mode: 'assessment', reload: false });
    await assertStored(page, skillId, 'assessment');
  }
  for (const hash of ['#/profile', '#/progress', '#/settings', ...SKILLS.map((s) => `#/results/${s}`)]) {
    await page.goto(`${base}index.html${hash}`);
    await page.locator('main h1').waitFor();
    await checker.check(hash);
  }
  assert.deepEqual(checker.failures, [], `320px checks\n${checker.failures.join('\n')}`);
  t.diagnostic(`${checker.counts.screens} screens checked at 320px`);
});

// ---------------------------------------------------------------------------
// 3. Extended time
// ---------------------------------------------------------------------------

test('extended time: "twice as long" doubles every timed task\'s limit, which is recorded; the task expires only then', async (t) => {
  const { page } = await open(t);
  await page.clock.install();
  await onboard(page, KEYBOARD);
  await page.goto(`${base}index.html#/settings`);
  await kbRadio(page, page.locator('#time-2'));
  await page.locator('.save-status', { hasText: 'twice as long' }).waitFor();

  /** On the intro screen of a timed practice task: 4 minutes (2 per stimulus, S20), not expired at 2, expired at 4; then finish. */
  async function timedTwice(taskId, label) {
    await page.locator('.task-ideas-intro', { hasText: 'You will have 4 minutes' }).waitFor();
    await kbPress(page, page.getByRole('button', { name: 'Start the timer' }));
    await page.locator('[role="timer"]').waitFor();
    await page.clock.runFor(121_000); // past the standard 2 minutes
    assert.equal(await page.locator('.timer-state', { hasText: 'Time is up' }).count(), 0, `${label}: not expired after 2 minutes`);
    assert.equal(await page.locator('.task textarea').evaluate((el) => el.readOnly), false, `${label}: still open after 2 minutes`);
    await page.clock.runFor(120_000); // 4 minutes and a second in all
    await page.locator('.timer-state', { hasText: 'Time is up' }).waitFor();
    assert.equal(await page.locator('.task textarea').evaluate((el) => el.readOnly), true, `${label}: locked at 4 minutes`);
    await kbPress(page, page.getByRole('button', { name: 'Finish', exact: true }));
    await page.locator('.task-ideas-feedback').waitFor();
    await kbPress(page, page.getByRole('button', { name: 'Finish', exact: true }));
    await page.locator('.step-complete').waitFor();
    const r = await records(page);
    const a = r.taskAttempt.find((x) => x.taskId === taskId && x.status === 'complete');
    assert.equal(a.timing.multiplier, 2, `${label}: multiplier recorded`);
    assert.equal(a.timing.limitMs, 120_000, `${label}: the standard limit is kept with the multiplier`);
    assert.equal(a.timing.expired, true);
  }
  const next = async () => {
    await kbPress(page, page.locator('.step-complete a.btn', { hasText: /^Next:/ }));
    await page.locator('.task').first().waitFor();
  };

  // Creativity practice: CR-T1, then CR-T2.
  await page.goto(`${base}index.html#/skill/creativity`);
  await kbPress(page, page.getByRole('button', { name: 'Start practice' }));
  await timedTwice('cr-t1', 'Alternate uses');
  await next();
  await timedTwice('cr-t2', 'Problem finding');

  // Curiosity practice: CU-T1 (untimed) by the scripted student, then CU-T2.
  await page.goto(`${base}index.html#/skill/curiosity`);
  await kbPress(page, page.getByRole('button', { name: 'Start practice' }));
  const checker = { check: async () => {}, failures: [], counts: { screens: 0 } };
  await playStep(page, { io: KEYBOARD, checker, label: 'curiosity practice step 1', reload: false });
  await next();
  await timedTwice('cu-t2', 'Asking questions');
});

// ---------------------------------------------------------------------------
// 4. Reduced motion
// ---------------------------------------------------------------------------

/** Transition and animation durations of every element on the page, in ms, and the hover lift. */
async function motion(page) {
  return page.evaluate(() => {
    const ms = (v) => Math.max(...v.split(',').map((x) => (x.trim().endsWith('ms') ? parseFloat(x) : parseFloat(x) * 1000)));
    let longest = 0;
    let what = '';
    for (const el of document.querySelectorAll('*')) {
      for (const pseudo of [null, '::before', '::after']) {
        const s = getComputedStyle(el, pseudo);
        const d = Math.max(ms(s.transitionDuration), s.animationName !== 'none' ? ms(s.animationDuration) : 0);
        if (d > longest) { longest = d; what = `${el.tagName.toLowerCase()}.${el.className}${pseudo || ''}`; }
      }
    }
    return { longest, what };
  });
}

async function hoverLift(page) {
  const btn = page.locator('main .btn').first();
  await btn.hover();
  await page.waitForTimeout(250);
  return btn.evaluate((el) => getComputedStyle(el).transform);
}

test('reduced motion: the system setting and the Settings switch each remove motion', async (t) => {
  // Without either: transitions exist (the check would catch their removal).
  const { page: normal } = await open(t);
  await onboard(normal, KEYBOARD);
  await normal.goto(`${base}index.html#/skill/critical`);
  await normal.locator('.mode-grid').waitFor();
  assert.ok((await motion(normal)).longest >= 100, 'motion is present by default');
  assert.notEqual(await hoverLift(normal), 'none', 'buttons lift on hover by default');

  // The system setting (prefers-reduced-motion: reduce).
  const { page: system } = await open(t, { reducedMotion: 'reduce' });
  await onboard(system, KEYBOARD);
  for (const hash of ['#/hub', '#/skill/critical', '#/settings']) {
    await system.goto(`${base}index.html${hash}`);
    await system.locator('main h1').waitFor();
    const m = await motion(system);
    assert.ok(m.longest <= 0.01, `system setting, ${hash}: ${m.longest}ms on ${m.what}`);
  }
  await system.goto(`${base}index.html#/skill/critical`);
  await system.locator('.mode-grid').waitFor();
  assert.equal(await hoverLift(system), 'none', 'no hover lift with the system setting');

  // The Settings switch, with the system setting off.
  await normal.goto(`${base}index.html#/settings`);
  await tabToEl(normal, normal.locator('#reduced-motion'));
  await normal.keyboard.press('Space');
  await normal.locator('.save-status', { hasText: 'motion reduced' }).waitFor();
  for (const hash of ['#/hub', '#/skill/critical', '#/settings']) {
    await normal.goto(`${base}index.html${hash}`);
    await normal.locator('main h1').waitFor();
    assert.equal(await normal.evaluate(() => document.documentElement.dataset.motion), 'reduce');
    const m = await motion(normal);
    assert.ok(m.longest <= 0.01, `Settings switch, ${hash}: ${m.longest}ms on ${m.what}`);
  }
  await normal.goto(`${base}index.html#/skill/critical`);
  await normal.locator('.mode-grid').waitFor();
  assert.equal(await hoverLift(normal), 'none', 'no hover lift with the Settings switch');
});

// ---------------------------------------------------------------------------
// 5. Legacy prototype archived, not linked
// ---------------------------------------------------------------------------

test('the legacy prototype is not linked from the application, the coach view or the style guide', async (t) => {
  const { page } = await open(t);
  await onboard(page, KEYBOARD);
  for (const url of ['index.html#/hub', 'index.html#/settings', 'cohort.html', 'styleguide.html']) {
    await page.goto(`${base}${url}`);
    await page.locator('h1').first().waitFor();
    assert.equal(await page.locator('a[href*="legacy"]').count(), 0, `${url}: no link to legacy/`);
  }
  // Still archived and served for reference.
  const res = await page.request.get(`${base}legacy/skills-assessment-hult.html`);
  assert.equal(res.status(), 200);
});
