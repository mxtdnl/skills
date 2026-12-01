// End-to-end tests of the coach and programme view (S13) in Chromium, with Playwright.
//
//   npm run e2e
//
// Export files are made with tests/cohort-fixture.mjs (the real runner and scorers) and given to
// the page's file input. Screenshots at 1280px and 390px are written to tests/e2e/screenshots/
// (ignored by git), or to $E2E_SCREENSHOTS. Every test fails on any request to another host, any
// page error and any use of browser storage. Development only.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { cohortFiles } from '../cohort-fixture.mjs';
import { parseCsvObjects } from '../../src/report/csv.js';
import { SCORE_COLUMNS, RESPONSE_COLUMNS, SITTING_COLUMNS } from '../../src/report/export.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SHOTS = process.env.E2E_SCREENSHOTS || join(ROOT, 'tests', 'e2e', 'screenshots');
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
let fx;

before(async () => {
  server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
    const file = join(ROOT, path === '' ? 'cohort.html' : path);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    try {
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(await readFile(file));
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/`;
  await mkdir(SHOTS, { recursive: true });
  fx = await cohortFiles({ n: 12 });
  const { chromium } = loadPlaywright();
  browser = await chromium.launch();
});

after(async () => {
  if (browser) await browser.close();
  if (server) server.close();
});

async function open(t, { width = 1280, height = 900 } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true });
  // Any use of browser storage is a failure: the cohort view keeps files in memory only.
  await context.addInitScript(() => {
    window.__storage = 0;
    const count = () => { window.__storage += 1; };
    for (const name of ['setItem', 'getItem']) {
      const orig = Storage.prototype[name];
      Storage.prototype[name] = function (...args) { count(); return orig.apply(this, args); };
    }
  });
  const page = await context.newPage();
  // Playwright turns on file-chooser interception when the first listener is added, asynchronously;
  // adding one before the page loads means an early chooser is never missed.
  page.on('filechooser', () => {});
  const problems = [];
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) problems.push(`external request: ${r.url()}`); });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console error: ${m.text()}`); });
  t.after(async () => {
    const storage = await page.evaluate(() => window.__storage).catch(() => 0);
    await context.close();
    assert.deepEqual(problems, []);
    assert.equal(storage, 0, 'browser storage used');
  });
  await page.goto(`${base}cohort.html`);
  await page.getByRole('heading', { name: 'Import files' }).waitFor();
  return page;
}

const payload = (files) => files.map((f) => ({ name: f.name, mimeType: 'application/json', buffer: Buffer.from(f.text) }));

async function importAll(page, extra = []) {
  await page.setInputFiles('#cohort-files', [...payload(fx.files), ...extra]);
  await page.getByRole('heading', { name: 'Files held' }).waitFor();
}

test('import many files; every view renders for the consenting participants; screenshots at 1280px and 390px', async (t) => {
  for (const width of [1280, 390]) {
    const page = await open(t, { width });
    await importAll(page, [{ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not json') }]);
    const consenting = fx.files.filter((f) => f.consent).length;
    const summary = page.locator('#summary');
    await assert.doesNotReject(summary.getByText(String(consenting), { exact: true }).first().waitFor());
    assert.match(await page.locator('#import').innerText(), /notes\.txt: not read/);
    // Completion lists every skill.
    const completion = await page.locator('#completion').innerText();
    for (const s of ['Collaboration', 'Curiosity', 'Critical thinking', 'Creativity', 'Communication']) assert.match(completion, new RegExp(s));
    // Distributions: one accessible SVG histogram per measure with values.
    await page.selectOption('#cohort-skill', 'critical');
    const hists = page.locator('#distributions svg.histogram[role="img"]');
    assert.ok(await hists.count() > 5);
    assert.match(await hists.first().locator('title').textContent(), /Histogram of \d+ values/);
    // Item analysis carries the descriptive marker.
    const items = await page.locator('#items').innerText();
    assert.match(items, /Descriptive, requires n >= PLACEHOLDER/i);
    assert.match(items, /Cronbach's alpha/i);
    // Start and end: the attribution banner and both form orders.
    const change = await page.locator('#change').innerText();
    assert.match(change, /does not show that the programme caused/);
    assert.match(change, /A then B/);
    assert.match(change, /B then A/);
    // Quality and DIF.
    assert.match(await page.locator('#quality').innerText(), /Same answer throughout/i);
    assert.match(await page.locator('#dif').innerText(), /Exploratory/i);
    const { scroll, inner } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
    assert.ok(scroll <= inner, `page scrolls sideways at ${width}px (${scroll} > ${inner})`);
    await page.screenshot({ path: join(SHOTS, `cohort-${width}.png`), fullPage: true, animations: 'disabled' });
  }
});

test('drill-down covers every imported file; removing a student takes them out of the analyses', async (t) => {
  const page = await open(t);
  await importAll(page);
  const other = fx.files.find((f) => !f.consent);
  const select = page.locator('#cohort-person');
  assert.equal(await select.locator('option').count(), fx.files.length + 1);
  await select.selectOption(other.bundle.participantId);
  await page.locator('#individual').getByText('Not agreed: coaching use only').waitFor();
  const yes = fx.files.find((f) => f.consent);
  await select.selectOption(yes.bundle.participantId);
  await page.getByRole('button', { name: 'Remove this student\'s records' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await page.locator('#cohort-person').waitFor();
  assert.equal(await page.locator('#cohort-person option').count(), fx.files.length);
  const consenting = fx.files.filter((f) => f.consent).length - 1;
  assert.match(await page.locator('#summary').innerText(), new RegExp(`In programme analyses\\s+${consenting}\\b`, 'i'));
});

test('cohort CSV files download with the export columns and only consenting participants', async (t) => {
  const page = await open(t);
  await importAll(page);
  const want = fx.files.filter((f) => f.consent).map((f) => f.bundle.participantId).sort();
  for (const [name, columns] of [['Download scores.csv', SCORE_COLUMNS], ['Download responses.csv', RESPONSE_COLUMNS], ['Download sittings.csv', SITTING_COLUMNS]]) {
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
    assert.match(d.suggestedFilename(), /^skills5c-cohort-\d{4}-\d{2}-\d{2}-(scores|responses|sittings)\.csv$/);
    const rows = parseCsvObjects(await readFile(await d.path(), 'utf8'));
    assert.deepEqual(Object.keys(rows[0]), [...columns]);
    assert.deepEqual([...new Set(rows.map((r) => r.participantId))].sort(), want);
  }
});

test('keyboard: the Choose files button is reachable with visible focus and opens the file chooser', async (t) => {
  const page = await open(t);
  let focused = false;
  for (let i = 0; i < 20 && !focused; i++) {
    await page.keyboard.press('Tab');
    focused = await page.evaluate(() => document.activeElement && document.activeElement.id === 'cohort-choose');
  }
  assert.ok(focused, 'the button takes focus');
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  assert.notEqual(outline, 'none');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press('Enter')]);
  assert.ok(chooser.isMultiple());
  await chooser.setFiles(payload(fx.files.slice(0, 2)));
  await page.getByRole('heading', { name: 'Files held' }).waitFor();
});
