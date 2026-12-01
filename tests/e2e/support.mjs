// Shared helpers for the S14 end-to-end tests (tests/e2e/quality.e2e.mjs). Not a test file.
//
// Development only: Playwright and axe-core are never shipped to the browser. axe-core is a
// devDependency (package.json) read from node_modules and injected into the page under test with
// page.addScriptTag({ content }), so the served application never references it. Playwright is
// resolved from the project or, failing that, the global installation.

import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

export function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try {
    return require('playwright');
  } catch {
    const globalRoot = execSync('npm root -g', { encoding: 'utf8' }).trim();
    return createRequire(join(globalRoot, 'noop.js'))('playwright');
  }
}

/** axe-core's browser bundle, from the devDependency. */
export function axeSource() {
  const require = createRequire(import.meta.url);
  return readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
}

/** A static server for the repository on a free port; resolves to { server, base }. */
export async function serve() {
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
    const file = join(ROOT, path === '' ? 'index.html' : path);
    if (!file.startsWith(ROOT) || file.includes(`${join(ROOT, 'node_modules')}`)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, base: `http://127.0.0.1:${server.address().port}/` };
}

/**
 * A new context and page that record external requests, page errors and console errors; the
 * test fails on any of them when it ends.
 */
export async function newPage(t, browser, base, contextOptions = {}) {
  const context = await browser.newContext({ viewport: { width: 1100, height: 900 }, ...contextOptions });
  const page = await context.newPage();
  const problems = [];
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) problems.push(`external request: ${r.url()}`); });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console error: ${m.text()}`); });
  t.after(async () => {
    await context.close();
    assert.deepEqual(problems, []);
  });
  return { context, page };
}

/** All records in localStorage, by type. */
export async function records(page) {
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

// ---------------------------------------------------------------------------
// axe-core
// ---------------------------------------------------------------------------

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice'];

/**
 * Run axe-core on the page as it stands. Returns the violations of impact serious or critical,
 * as short strings, plus every violation for the report. Decorative motion is settled first so
 * that colour checks see final colours.
 */
export async function axeScan(page, label) {
  if (!(await page.evaluate(() => Boolean(window.axe)))) await page.addScriptTag({ content: axeSource() });
  const result = await page.evaluate(async (tags) => {
    // Finish CSS transitions and reveal animations so colours are read at rest.
    for (const a of document.getAnimations()) { try { a.finish(); } catch { /* not finishable */ } }
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => `${n.target.join(' ')} :: ${n.failureSummary.replace(/\s+/g, ' ').slice(0, 300)}`) }));
  }, AXE_TAGS);
  const serious = result.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  return {
    label,
    all: result,
    serious: serious.map((v) => `${label}: [${v.impact}] ${v.id} (${v.help})\n    ${v.nodes.slice(0, 5).join('\n    ')}`),
  };
}

// ---------------------------------------------------------------------------
// Keyboard-only driving
// ---------------------------------------------------------------------------

/**
 * Move focus to `locator` with the Tab key only (forwards, wrapping), and return. Fails if the
 * element is not reached within `max` presses. Asserts that the focused element shows a visible
 * focus indicator (an outline of at least 2px, or a box shadow).
 */
export async function tabToEl(page, locator, { max = 160, back = false } = {}) {
  const handle = await locator.elementHandle();
  assert.ok(handle, 'tabToEl: element not found');
  for (let i = 0; i < max; i++) {
    if (await page.evaluate((el) => document.activeElement === el, handle)) {
      const visible = await page.evaluate((el) => {
        const s = getComputedStyle(el);
        return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || (s.boxShadow && s.boxShadow !== 'none');
      }, handle);
      const what = await page.evaluate((el) => el.outerHTML.slice(0, 120), handle);
      assert.ok(visible, `focus is not visible on ${what}`);
      return handle;
    }
    await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
  }
  const what = await page.evaluate((el) => el.outerHTML.slice(0, 160), handle);
  throw new Error(`tabToEl: never reached ${what}`);
}

/** Tab to a button or link and press Enter. */
export async function kbPress(page, locator, key = 'Enter') {
  await tabToEl(page, locator);
  await page.keyboard.press(key);
}

/**
 * Choose a radio button with the keyboard: Tab into its group, then move with the arrow keys.
 * In a group with nothing chosen, Tab lands on the first radio; Space chooses it.
 */
export async function kbRadio(page, input) {
  const info = await input.evaluate((el) => {
    const group = [...document.querySelectorAll(`input[type="radio"][name="${CSS.escape(el.name)}"]`)];
    return { name: el.name, index: group.indexOf(el) };
  });
  const group = page.locator(`input[type="radio"][name="${info.name}"]`);
  // Tab until focus is anywhere in the group.
  for (let i = 0; i < 160; i++) {
    const inGroup = await page.evaluate((name) => document.activeElement && document.activeElement.type === 'radio' && document.activeElement.name === name, info.name);
    if (inGroup) break;
    await page.keyboard.press('Tab');
    if (i === 159) throw new Error(`kbRadio: never reached group ${info.name}`);
  }
  const at = await page.evaluate((name) => [...document.querySelectorAll(`input[type="radio"][name="${CSS.escape(name)}"]`)].indexOf(document.activeElement), info.name);
  const anyChecked = await group.evaluateAll((els) => els.some((e) => e.checked));
  if (at === info.index && !anyChecked) await page.keyboard.press('Space');
  const steps = info.index - at;
  for (let i = 0; i < Math.abs(steps); i++) await page.keyboard.press(steps > 0 ? 'ArrowRight' : 'ArrowLeft');
  assert.ok(await input.isChecked(), `kbRadio: ${info.name}[${info.index}] not checked`);
}

/** Choose an option of a <select> with the keyboard (Home, then ArrowDown). */
export async function kbSelect(page, select, index) {
  await tabToEl(page, select);
  await page.keyboard.press('Home');
  for (let i = 0; i < index; i++) await page.keyboard.press('ArrowDown');
  const got = await select.evaluate((el) => el.selectedIndex);
  assert.equal(got, index, 'kbSelect: option not chosen');
}

/** Tab to a text box and type, one line per entry, with Enter between lines. */
export async function kbType(page, box, lines) {
  await tabToEl(page, box);
  for (const [i, l] of lines.entries()) {
    await page.keyboard.type(l);
    if (i < lines.length - 1) await page.keyboard.press('Enter');
  }
}
