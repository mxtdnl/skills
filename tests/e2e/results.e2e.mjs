// End-to-end tests of the results views (S11) in Chromium, with Playwright.
//
//   npm run e2e
//
// The browser's storage is seeded with tests/results-fixture.mjs: one participant who has
// finished programme sittings SEP26-1 and SEP26-2 of all five skills (invented test values).
// Screenshots of every view at 1280px and 390px, and the printed report as an A4 PDF, are written
// to tests/e2e/screenshots/ (ignored by git), or to $E2E_SCREENSHOTS if set. Every test fails on
// any request to another host or any page error. Development only.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { resultsStorage, ORDER, PID } from '../results-fixture.mjs';
import { CHANGE_BANNER } from '../../src/app/views/progress.js';
import { validateExport, RESPONSE_COLUMNS, SCORE_COLUMNS } from '../../src/report/export.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SHOTS = process.env.E2E_SCREENSHOTS || join(ROOT, 'tests', 'e2e', 'screenshots');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const LABELS = { collaboration: 'Collaboration', curiosity: 'Curiosity', critical: 'Critical thinking', creativity: 'Creativity', communication: 'Communication' };
const RANKING = /\b(highest|lowest|weakest|strongest|best skill|worst|ranked|ranking|top skill|most scope)\b/i;
const ARROWS = /[←-⇿▲▼⬆⬇]/;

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
  await mkdir(SHOTS, { recursive: true });
  const { chromium } = loadPlaywright();
  browser = await chromium.launch();
});

after(async () => {
  if (browser) await browser.close();
  if (server) server.close();
});

/**
 * A browser context whose storage holds the fixture records (seeded once, before the app loads).
 * window.print is replaced by a recorder, so printing never opens a dialog.
 */
async function openSeeded(t, { width = 1280, height = 900, windows = [1, 2], hash = '#/hub' } = {}) {
  const context = await browser.newContext({ viewport: { width, height } });
  await context.addInitScript((entries) => {
    try {
      if (!Object.keys(localStorage).some((k) => k.includes(':participant:'))) {
        for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
      }
    } catch { /* storage unavailable: the test will fail on content */ }
    window.__printed = 0;
    window.print = () => { window.__printed += 1; };
  }, resultsStorage({ windows }));
  const page = await context.newPage();
  const problems = [];
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) problems.push(`external request: ${r.url()}`); });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console error: ${m.text()}`); });
  t.after(async () => {
    await context.close();
    assert.deepEqual(problems, []);
  });
  await page.goto(`${base}index.html${hash}`);
  return page;
}

async function shot(page, name) {
  await page.evaluate(() => document.fonts && document.fonts.ready);
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true, animations: 'disabled' });
}

/** No horizontal page scroll at the current width. */
async function noSideScroll(page, label) {
  const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
  assert.ok(scroll <= width, `${label}: page scrolls sideways (${scroll} > ${width})`);
}

/** Press Tab until the focused element matches, then return. Fails after 80 presses. */
async function tabTo(page, selector, { name, back = false } = {}) {
  for (let i = 0; i < 80; i++) {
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

/** The focused element shows a visible focus outline. */
async function focusVisible(page) {
  return page.evaluate(() => {
    const s = getComputedStyle(document.activeElement);
    return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2;
  });
}

test('per-skill results: tasks, own view, side by side, what each measure shows, suggestions; screenshots at 1280px and 390px', async (t) => {
  for (const width of [1280, 390]) {
    const page = await openSeeded(t, { width, hash: '#/results/critical' });
    for (const skillId of ORDER) {
      await page.goto(`${base}index.html#/results/${skillId}`);
      await page.locator('.results-page h1', { hasText: LABELS[skillId] }).waitFor();
      await page.locator('.calibration').waitFor();
      const text = await page.locator('main').innerText();
      assert.doesNotMatch(text, RANKING, `${skillId}: ranking language`);
      assert.doesNotMatch(text, ARROWS, `${skillId}: arrows`);
      assert.match(text, /programme sitting SEP26-2/i);
      assert.match(text, /Form [AB]/);
      assert.equal(await page.locator('canvas').count(), 0, 'no canvas charts');
      // Every chart is an accessible SVG with a title, and its value is printed as text too
      const charts = await page.locator('main svg.bar-chart').evaluateAll((els) => els.map((e) => ({ role: e.getAttribute('role'), title: e.querySelector('title')?.textContent || '', label: e.getAttribute('aria-labelledby') })));
      assert.ok(charts.length > 0, `${skillId}: charts`);
      for (const c of charts) {
        assert.equal(c.role, 'img');
        assert.ok(c.label && c.title.length > 3, `${skillId}: chart title`);
      }
      // One task card per task; every facet in the side-by-side panel is flagged provisional
      const facets = await page.locator('.calibration-facet').count();
      assert.ok(facets >= 3);
      assert.equal(await page.locator('.calibration-facet .tag-flag', { hasText: 'Provisional' }).count(), facets);
      assert.equal(await page.locator('.development-facet').count(), facets);
      for (const f of await page.locator('.development-facet').all()) {
        const n = await f.locator('.suggestion').count();
        assert.ok(n >= 2 && n <= 3, `${skillId}: two or three suggestions per facet`);
      }
      assert.ok(await page.locator('.measure-note').count() >= 2, 'what each measure does and does not show');
      await page.locator('.measure-note dt', { hasText: 'What it does not show' }).first().waitFor();
      await page.locator('.reflection li').first().waitFor();
      await noSideScroll(page, `${skillId} at ${width}`);
      await shot(page, `results-${skillId}-${width}`);
    }
    // Skill-specific notes
    await page.goto(`${base}index.html#/results/collaboration`);
    await page.locator('.results-note', { hasText: 'peer evaluation of real group work' }).waitFor();
    await page.locator('.result-task[data-task="co-t1"] .results-unscored', { hasText: 'Not scored yet' }).waitFor();
    await page.goto(`${base}index.html#/results/communication`);
    await page.locator('.result-task[data-task="cm-t3"] .results-unscored', { hasText: 'Not scored automatically' }).waitFor();
    await page.goto(`${base}index.html#/results/curiosity`);
    await page.locator('.calibration-facet[data-facet="CU3"]', { hasText: 'No task measures this facet' }).waitFor();
  }
});

test('a development suggestion opens its practice task directly, with practice items only', async (t) => {
  const page = await openSeeded(t, { hash: '#/results/critical' });
  await page.locator('.development').waitFor();
  await page.getByRole('button', { name: 'Practise: Conditional reasoning' }).first().click();
  await page.waitForURL(/#\/run\/S-[0-9A-Z]{16}\/ct-t1$/);
  await page.locator('.progress-count').waitFor();
  const sitting = await page.evaluate(() => {
    const id = location.hash.split('/')[2];
    return JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith(`:sitting:${id}`))));
  });
  assert.equal(sitting.mode, 'practice');
  assert.equal(sitting.formId, 'practice');
});

test('profile: one row per skill in a fixed order, separate columns, no composite, no radar, no ranking; screenshots', async (t) => {
  for (const width of [1280, 390]) {
    const page = await openSeeded(t, { width, hash: '#/profile' });
    await page.locator('.profile-table').waitFor();
    const rows = await page.locator('.profile-row').evaluateAll((els) => els.map((e) => e.dataset.skillId));
    assert.deepEqual(rows, ORDER, 'canonical order, never sorted by value');
    assert.deepEqual(await page.locator('.profile-table thead th').allInnerTexts().then((x) => x.map((s) => s.trim().toUpperCase())), ['SKILL', 'IN THE TASKS', 'YOUR OWN VIEW (1 TO 5)', 'DETAILS']);
    for (const row of await page.locator('.profile-row').all()) {
      assert.ok(await row.locator('td[data-label="In the tasks"] .profile-task').count() >= 2, 'task column');
      assert.ok(await row.locator('td[data-label="Your own view"] .indicator').count() >= 3, 'own-view column');
    }
    const text = await page.locator('main').innerText();
    assert.doesNotMatch(text, RANKING);
    assert.doesNotMatch(text, /composite|overall score:|radar/i);
    assert.equal(await page.locator('canvas').count(), 0);
    assert.ok(text.includes(PID), 'the participant code is shown');
    // Every chart has a text alternative and the value as text
    const charts = await page.locator('main svg.bar-chart').count();
    assert.ok(charts > 10);
    assert.equal(await page.locator('main svg.bar-chart[role="img"] > title').count(), charts);
    await noSideScroll(page, `profile at ${width}`);
    await shot(page, `profile-${width}`);
  }
});

test('progress: only with two sittings; side by side with the form; the banner and no arrows; screenshots', async (t) => {
  // One window only: no Progress link, and the page says when it will appear
  const one = await openSeeded(t, { windows: [1], hash: '#/profile' });
  await one.locator('.profile-table').waitFor();
  assert.equal(await one.locator('#site-nav a[data-route="progress"]').isHidden(), true);
  await one.goto(`${base}index.html#/progress`);
  await one.locator('.notice', { hasText: 'two assessment sittings of the same skill' }).waitFor();

  for (const width of [1280, 390]) {
    const page = await openSeeded(t, { width, hash: '#/progress' });
    await page.locator('.progress-table').first().waitFor();
    assert.equal(await page.locator('#site-nav a[data-route="progress"]').isVisible(), true);
    await page.locator('.progress-banner', { hasText: CHANGE_BANNER }).waitFor();
    assert.equal(CHANGE_BANNER, 'Change cannot yet be interpreted for individuals');
    assert.equal(await page.locator('.progress-skill').count(), 5);
    const heads = await page.locator('.progress-skill').first().locator('thead th').allInnerTexts();
    assert.equal(heads.length, 3, 'measure and two sittings; no change column while the RCI flag is off');
    assert.match(heads[1], /Form [AB]/);
    assert.match(heads[2], /Form [AB]/);
    assert.notEqual(heads[1].match(/Form [AB]/)[0], heads[2].match(/Form [AB]/)[0]);
    const text = await page.locator('main').innerText();
    assert.doesNotMatch(text, ARROWS);
    assert.doesNotMatch(text, /\b(improved|declined|reliable change)\b/i);
    await noSideScroll(page, `progress at ${width}`);
    await shot(page, `progress-${width}`);
  }
});

test('print: an A4 report with the logo, code, date, sitting mode and form, one page per skill and a limitations page', async (t) => {
  const page = await openSeeded(t, { hash: '#/profile' });
  await page.locator('.profile-table').waitFor();
  await page.getByRole('button', { name: 'Print or save your report as PDF' }).click();
  assert.equal(await page.evaluate(() => window.__printed), 1, 'window.print() was called');
  const report = page.locator('#print-report');
  assert.equal(await report.isHidden(), true, 'the report is hidden on screen');
  assert.equal(await report.locator('.print-cover img.print-logo[src="assets/hult-logo.png"]').count(), 1);
  const cover = await report.locator('.print-cover').textContent();
  assert.ok(cover.includes(PID));
  assert.match(cover, /\d{1,2} [A-Z][a-z]+ 20\d\d/, 'date');
  assert.equal(await report.locator('.print-table tbody tr').count(), 5);
  assert.match(await report.locator('.print-table tbody').textContent(), /Assessment sitting: Programme sitting SEP26-2.*Form [AB]/s);
  assert.deepEqual(await report.locator('.print-skill').evaluateAll((els) => els.map((e) => e.dataset.skill)), ORDER);
  assert.equal(await report.locator('.print-limits h2').count(), 1);
  assert.equal(await report.locator('.print-report button, .print-report .btn').count(), 0);

  await page.emulateMedia({ media: 'print' });
  assert.equal(await report.isVisible(), true, 'the report is shown in print');
  assert.equal(await page.locator('main#app').isHidden(), true, 'the application is hidden in print');
  const pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true, printBackground: true });
  await writeFile(join(SHOTS, 'report.pdf'), pdf);
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) || []).length;
  assert.ok(pages >= 7, `cover, five skills and limitations: at least 7 pages, got ${pages}`);
  const box = pdf.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);
  assert.ok(box && Math.abs(Number(box[1]) - 595.92) < 2 && Math.abs(Number(box[2]) - 842.88) < 2, `A4 page size, got ${box && box.slice(1)}`);
  await page.setViewportSize({ width: 794, height: 1123 });
  await shot(page, 'report-print');
  await page.emulateMedia({ media: 'screen' });

  // The per-skill results page prints that skill only
  await page.goto(`${base}index.html#/results/creativity`);
  await page.locator('.calibration').waitFor();
  await page.getByRole('button', { name: 'Print or save as PDF' }).click();
  assert.deepEqual(await page.locator('#print-report .print-skill').evaluateAll((els) => els.map((e) => e.dataset.skill)), ['creativity']);
});

test('keyboard only: profile, a skill\'s results, a practice suggestion, printing and progress, with visible focus', async (t) => {
  const page = await openSeeded(t, { hash: '#/hub' });
  await page.locator('.skill-grid').waitFor();
  await tabTo(page, '#site-nav a', { name: 'Profile' });
  assert.ok(await focusVisible(page), 'focus visible on the navigation');
  await page.keyboard.press('Enter');
  await page.locator('.profile-table').waitFor();
  await tabTo(page, 'a', { name: 'See Critical thinking results' });
  assert.ok(await focusVisible(page));
  await page.keyboard.press('Enter');
  await page.locator('.results-page h1', { hasText: 'Critical thinking' }).waitFor();
  await page.locator('.calibration').waitFor();
  await tabTo(page, 'button', { name: 'Practise: Arguments and evidence' });
  assert.ok(await focusVisible(page));
  await tabTo(page, 'button', { name: 'Print or save as PDF' });
  assert.ok(await focusVisible(page));
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => window.__printed), 1);
  await tabTo(page, 'a', { name: 'Your profile' });
  await page.keyboard.press('Enter');
  await page.locator('.profile-table').waitFor();
  await tabTo(page, 'a', { name: 'Your sittings side by side' });
  await page.keyboard.press('Enter');
  await page.locator('.progress-banner').waitFor();
  // Back to the hub through the navigation, going backwards
  await tabTo(page, '#site-nav a', { name: 'Your skills', back: true });
  await page.keyboard.press('Enter');
  await page.locator('.skill-grid').waitFor();
  // A suggestion's practice button also works from the keyboard
  await page.goto(`${base}index.html#/results/curiosity`);
  await page.locator('.development').waitFor();
  await tabTo(page, 'button', { name: 'Practise: Asking questions' });
  await page.keyboard.press('Enter');
  await page.waitForURL(/#\/run\/S-[0-9A-Z]{16}\/cu-t2$/);
});

test('export and import (S12): JSON and both CSV files download from Settings, and the JSON file imports into another browser', async (t) => {
  const page = await openSeeded(t, { hash: '#/settings' });
  await page.locator('h1', { hasText: 'Settings' }).waitFor();
  const save = async (name) => {
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
    const path = join(SHOTS, d.suggestedFilename());
    await d.saveAs(path);
    return { name: d.suggestedFilename(), path, text: await readFile(path, 'utf8') };
  };
  const json = await save('Export my data');
  assert.match(json.name, new RegExp(`^skills5c-${PID}-\\d{4}-\\d{2}-\\d{2}\\.json$`));
  await page.locator('[role="status"]', { hasText: `Saved ${json.name}` }).first().waitFor();
  const bundle = JSON.parse(json.text);
  assert.deepEqual(validateExport(bundle), []);
  assert.equal(bundle.participantId, PID);
  assert.equal(bundle.records.sitting.length, ORDER.length * 2);
  const responses = await save('Export answers (CSV)');
  assert.match(responses.name, /-responses\.csv$/);
  assert.ok(responses.text.startsWith(`\uFEFF${RESPONSE_COLUMNS.join(',')}\r\n`));
  const scores = await save('Export results (CSV)');
  assert.match(scores.name, /-scores\.csv$/);
  assert.ok(scores.text.startsWith(`\uFEFF${SCORE_COLUMNS.join(',')}\r\n`));
  assert.ok(scores.text.split('\r\n').length > ORDER.length * 2);

  // Another browser with the same code and nothing else: import the file there.
  const other = await openSeeded(t, { hash: '#/settings', windows: [] });
  await other.locator('h1', { hasText: 'Settings' }).waitFor();
  const count = (p) => p.evaluate(() => Object.keys(localStorage).filter((k) => /^skills5c:v\d+:(sitting|taskAttempt|selfReport):/.test(k)).length);
  assert.equal(await count(other), 0);
  await other.locator('#import-file').setInputFiles(json.path);
  await other.locator('[role="status"]', { hasText: `Imported: ${ORDER.length * 2} sittings` }).first().waitFor();
  assert.equal(await count(other), bundle.records.sitting.length + bundle.records.taskAttempt.length + bundle.records.selfReport.length);
  // Importing it again adds nothing.
  await other.locator('#import-file').setInputFiles(json.path);
  await other.locator('[role="status"]', { hasText: 'Nothing new was imported' }).first().waitFor();
  await other.goto(`${base}index.html#/profile`);
  await other.locator('.profile-table').waitFor();
});
