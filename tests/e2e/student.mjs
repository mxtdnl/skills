// The scripted student for the S14 end-to-end tests and the timing run: the same student by
// keyboard or by touch, working through every step of a skill. Not a test file.
//
// configure({ base }) sets the server address. The timing run (tests/e2e/time-skills.mjs)
// wraps the input strategies in a pacer that advances a fake clock before each action, and
// passes configure({ tick }) so that waits for the screen to change advance the clock too.

import assert from 'node:assert/strict';
import { records, axeScan, kbPress, kbRadio, kbSelect, kbType, tabToEl } from './support.mjs';
import { SCHEMA_VERSION } from '../../src/core/version.js';

let base = '';
let tick = null;
let onTimed = null;
/**
 * @param {{ base?: string, tick?: ((page: object) => Promise<void>) | null,
 *   onTimed?: ((page: object) => Promise<void>) | null }} opts
 *   tick advances a fake clock a little; onTimed is called in a timed list after the ideas are
 *   typed and before Finish (the timing run uses it to let the time run out)
 */
export function configure(opts) {
  if (opts.base !== undefined) base = opts.base;
  if (opts.tick !== undefined) tick = opts.tick;
  if (opts.onTimed !== undefined) onTimed = opts.onTimed;
}

export const SKILLS = ['collaboration', 'curiosity', 'critical', 'creativity', 'communication'];
export const TASKS = {
  collaboration: ['co-t1', 'co-t2'],
  curiosity: ['cu-t1', 'cu-t2'],
  critical: ['ct-t1', 'ct-t2', 'ct-t3', 'ct-t4'],
  creativity: ['cr-t1', 'cr-t2'],
  communication: ['cm-t1', 'cm-t2', 'cm-t3'],
};

// ---------------------------------------------------------------------------
// Input strategies: the same student, by keyboard or by touch
// ---------------------------------------------------------------------------

export const KEYBOARD = {
  name: 'keyboard',
  keyboard: true,
  press: kbPress,
  radio: kbRadio,
  select: kbSelect,
  type: kbType,
};

export const TOUCH = {
  name: 'touch',
  press: async (page, loc) => { await loc.scrollIntoViewIfNeeded(); await loc.tap(); },
  radio: async (page, input) => {
    const label = input.locator('xpath=ancestor::label[1]');
    await label.scrollIntoViewIfNeeded();
    await label.tap();
    assert.ok(await input.isChecked(), 'touch: radio not checked');
  },
  select: async (page, sel, index) => { await sel.selectOption({ index }); },
  type: async (page, box, lines) => {
    await box.scrollIntoViewIfNeeded();
    await box.tap();
    await page.keyboard.type(lines.join('\n'));
  },
};

// ---------------------------------------------------------------------------
// Screen checks
// ---------------------------------------------------------------------------

/**
 * A short fingerprint of what is on screen, ignoring status messages and timers. Installed in
 * every page as window.__fp (an init script), so waitForFunction can use it too.
 */
export function installFingerprint() {
  window.__fp = () => {
    const q = (s) => document.querySelector(s);
    const n = (s) => document.querySelectorAll(s).length;
    return [
      location.hash, q('.progress-count')?.textContent, n('.feedback'), Boolean(q('.task-evidence')), Boolean(q('dialog[open]')),
      n('.team-line'), Boolean(q('.team-outcome')), Boolean(q('.team-log')), Boolean(q('.seek-answer')), Boolean(q('.seek-list')),
      n('.seek-item.unlocked'), Boolean(q('.seek-feedback')), Boolean(q('.task-self-check')), Boolean(q('.task-rewrite-feedback')),
      Boolean(q('.task-ideas-feedback')), Boolean(q('.task textarea')), Boolean(q('[role="timer"]')), Boolean(q('.step-complete')),
      Boolean(q('.sjt-considerations')), n('.choice-card.locked'), q('h1')?.textContent, n('button.btn'), n('.field-error:not(:empty)'),
    ].join('|');
  };
}
export const fingerprint = (page) => page.evaluate(() => window.__fp());

/** What the student has entered on the current screen, for comparing before and after a reload. */
export const entered = (page) => page.evaluate(() => ({
  hash: location.hash.replace(/#\/run\/[^/]+\//, '#/run/'),
  progress: document.querySelector('.progress-count')?.textContent || null,
  checked: [...document.querySelectorAll('.task input:checked')].map((i) => `${i.name}=${i.value}`),
  pressed: [...document.querySelectorAll('.task .choice-card[aria-pressed="true"] .choice-text')].map((x) => x.textContent),
  cards: [...document.querySelectorAll('.task .choice-card .choice-text')].map((x) => x.textContent),
  text: [...document.querySelectorAll('.task textarea')].map((x) => x.value.trim()),
  log: document.querySelectorAll('.team-line').length,
  shared: document.querySelectorAll('.team-fact .btn-ghost').length,
  unlocked: document.querySelectorAll('.seek-item.unlocked').length,
  evidence: Boolean(document.querySelector('.task-evidence')),
}));

/**
 * Every check run on each new screen, collecting failures.
 *   axe      axe-core, violations of every impact (support.mjs; D-61)
 *   narrow   no sideways scroll and 44px targets (narrowChecks)
 *   manual   checks for WCAG criteria axe does not cover: text spacing (1.4.12), label in name
 *            (2.5.3) and a page title naming the view (2.4.2) (manualChecks)
 */
export function screenChecker(page, { axe = true, narrow = false, manual = false } = {}) {
  const seen = new Set();
  const failures = [];
  /** Kept for the diagnostics: empty since D-61 made every axe violation a failure. */
  const minor = new Set();
  const counts = { screens: 0 };
  return {
    failures,
    minor,
    counts,
    async check(label) {
      const fp = await fingerprint(page);
      if (seen.has(fp)) return;
      seen.add(fp);
      counts.screens += 1;
      if (axe) {
        const r = await axeScan(page, label);
        failures.push(...r.failing);
      }
      if (narrow) failures.push(...(await narrowChecks(page, label)));
      if (manual) failures.push(...(await manualChecks(page, label)));
    },
  };
}

/**
 * WCAG checks that axe-core does not make:
 *   1.4.12 Text spacing: with line height 1.5, paragraph spacing 2em, letter spacing 0.12em and
 *          word spacing 0.16em, no sideways scroll and no text newly clipped by a container
 *          (containers that clip only decorative shapes are skipped);
 *   2.5.3  Label in name: an aria-label contains the control's visible text;
 *   2.4.2  Page titled: the title names the view, not only the tool.
 */
export async function manualChecks(page, label) {
  return page.evaluate((lbl) => {
    const out = [];
    const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    // 2.4.2
    if (!/^.+ \| 5C Skills Assessment$/.test(document.title)) out.push(`${lbl}: page title "${document.title}" does not name the view`);
    // 2.5.3
    for (const el of document.querySelectorAll('[aria-label]')) {
      if (!visible(el) || el.matches('nav, section, ol, ul, dialog, [role="group"], [role="region"], [role="img"], [role="log"], [role="timer"], svg')) continue;
      const text = (el.innerText || '').trim().replace(/\s+/g, ' ');
      if (text && !el.getAttribute('aria-label').toLowerCase().includes(text.toLowerCase())) out.push(`${lbl}: label in name: visible "${text}" not in aria-label "${el.getAttribute('aria-label')}"`);
    }
    // 1.4.12
    const clips = (el) => { const s = getComputedStyle(el); return /hidden|clip/.test(`${s.overflowX} ${s.overflowY}`) && !el.querySelector(':scope > .geo'); };
    const boxes = [...document.querySelectorAll('main *')].filter((el) => visible(el) && clips(el) && el.textContent.trim() && !el.closest('.visually-hidden, [aria-hidden="true"]'));
    const over = (el) => Math.max(el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth);
    const before = boxes.map(over);
    const style = document.createElement('style');
    style.textContent = '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }';
    document.head.append(style);
    if (document.documentElement.scrollWidth > window.innerWidth) out.push(`${lbl}: text spacing: the page scrolls sideways`);
    boxes.forEach((el, i) => { if (over(el) > before[i] + 2) out.push(`${lbl}: text spacing clips text in ${el.tagName.toLowerCase()}.${el.className}`); });
    style.remove();
    return out;
  }, label);
}

/**
 * At 390px: no sideways page scroll, and every visible control at least 44 by 44 CSS pixels
 * (CLAUDE.md, Accessibility). A radio button or checkbox counts by its label, which is its
 * target. Links inside a sentence are exempt (WCAG 2.5.8, inline).
 */
export async function narrowChecks(page, label) {
  return page.evaluate((lbl) => {
    const out = [];
    const width = window.innerWidth;
    if (document.documentElement.scrollWidth > width) out.push(`${lbl}: page scrolls sideways (${document.documentElement.scrollWidth} > ${width})`);
    const controls = document.querySelectorAll('main button, main a[href], main select, main textarea, main input, header a[href], header button, footer a[href]');
    for (const el of controls) {
      if (el.closest('[hidden]') || el.getAttribute('aria-hidden') === 'true') continue;
      let target = el;
      if (el.matches('input[type="radio"], input[type="checkbox"]')) target = el.closest('label') || (el.id && document.querySelector(`label[for="${el.id}"]`)) || el;
      if (el.matches('input[type="file"]')) continue;
      const r = target.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue; // not rendered
      const s = getComputedStyle(target);
      if (s.visibility === 'hidden' || s.display === 'none') continue;
      if (el.matches('a') && el.closest('p, li, td, dd') && !el.classList.contains('btn')) continue; // inline link
      if (r.width < 44 || r.height < 44) out.push(`${lbl}: target ${Math.round(r.width)}x${Math.round(r.height)} ${target.outerHTML.slice(0, 90)}`);
    }
    return out;
  }, label);
}

// ---------------------------------------------------------------------------
// The student
// ---------------------------------------------------------------------------

/** First run: consent (a) and (b), language "no", note the code, go to the skills. */
export async function onboard(page, io) {
  await page.goto(`${base}index.html`);
  await page.locator('h1', { hasText: 'Explore your five core skills' }).waitFor();
  await io.press(page, page.getByRole('link', { name: 'Start', exact: true }));
  await page.locator('#consent-tool').waitFor();
  if (io.keyboard) {
    await tabToEl(page, page.locator('#consent-tool'));
    await page.keyboard.press('Space');
    await tabToEl(page, page.locator('#consent-evaluation'));
    await page.keyboard.press('Space');
  } else {
    await page.locator('label[for="consent-tool"]').tap();
    await page.locator('label[for="consent-evaluation"]').tap();
  }
  assert.ok(await page.locator('#consent-tool').isChecked());
  await io.press(page, page.getByRole('button', { name: 'Continue' }));
  await page.locator('input[name="language"]').first().waitFor();
  await io.radio(page, page.locator('input[name="language"][value="no"]'));
  await io.press(page, page.getByRole('button', { name: 'Save and continue' }));
  await page.locator('#code-saved').waitFor();
  if (io.keyboard) {
    await tabToEl(page, page.locator('#code-saved'));
    await page.keyboard.press('Space');
  } else {
    await page.locator('label[for="code-saved"]').tap();
  }
  await io.press(page, page.getByRole('link', { name: 'Go to your skills' }));
  await page.locator('.skill-grid').waitFor();
}

/** The last visible, enabled button in the task that moves on (not Back, Pause and the like). */
export async function primary(page) {
  const buttons = page.locator('.task button.btn:not([disabled]), .task a.btn');
  const n = await buttons.count();
  for (let i = n - 1; i >= 0; i--) {
    const b = buttons.nth(i);
    if (!(await b.isVisible())) continue;
    const text = (await b.textContent()).trim();
    if (/^(Back|Save and exit|Keep writing|Keep discussing|Pause|Resume|Add 1 minute|Copy the original)/.test(text)) continue;
    return b;
  }
  return null;
}

/** Wait until the screen changes from `before`. With a fake clock, advance it while waiting. */
export async function changed(page, before) {
  await until(page, (b) => window.__fp() !== b, before);
}

/**
 * Wait until fn(arg) is true in the page. With a fake clock (configure({ tick })), the clock is
 * advanced between checks, so that work scheduled with timers can happen.
 */
export async function until(page, fn, arg, { timeout = 10_000 } = {}) {
  if (!tick) { await page.waitForFunction(fn, arg, { timeout }); return; }
  for (let i = 0; i < 200; i++) {
    if (await page.evaluate(fn, arg)) return;
    await tick(page);
  }
  throw new Error(`until: condition not met: ${fn}`);
}

/** Choose an answer on every unanswered, enabled radio group in the task. */
export async function answerRadios(page, io, pick) {
  const names = await page.evaluate(() => {
    const groups = new Map();
    for (const i of document.querySelectorAll('.task input[type="radio"]')) {
      if (i.disabled) continue;
      if (!groups.has(i.name)) groups.set(i.name, { n: 0, checked: false, scale: i.closest('[data-scale]')?.dataset.scale || null });
      const g = groups.get(i.name);
      g.n += 1;
      g.checked ||= i.checked;
    }
    return [...groups].filter(([, g]) => !g.checked).map(([name, g]) => ({ name, n: g.n, scale: g.scale }));
  });
  for (const g of names) {
    const index = Math.min(pick(g), g.n - 1);
    await io.radio(page, page.locator(`.task input[type="radio"][name="${g.name}"]`).nth(index));
  }
  return names.length;
}

/** Wait (up to 5 s) until the stored record holds `text`, so a reload cannot lose it. */
export async function savedText(page, text) {
  await page.waitForFunction((t) => {
    for (let i = 0; i < localStorage.length; i++) {
      const v = localStorage.getItem(localStorage.key(i));
      if (v.includes('"status":"in-progress"') && v.includes(t)) return true;
    }
    return false;
  }, text, { timeout: 5000 });
}

/** Reload and check that the screen comes back as it was. Presses Resume if a timer was paused. */
export async function reloadAndCompare(page, io, label) {
  await page.waitForTimeout(150); // let the last autosave land
  const before = await entered(page);
  await page.reload();
  await page.locator('.task').first().waitFor();
  await page.waitForFunction(() => !document.querySelector('.task-loading'));
  const after = await entered(page);
  assert.deepEqual(after, before, `${label}: the step resumes exactly after a reload`);
  const resume = page.getByRole('button', { name: 'Resume', exact: true });
  if (await resume.count() && await resume.isVisible()) await io.press(page, resume);
}

export const IDEAS = ['use it to keep a door open', 'make it into a toy for a small child', 'cut it up to make labels for jars'];
export const QUESTIONS = ['Why did they decide to make this change?', 'How will the staff feel about it?', 'What would happen if it did not work?'];

/**
 * Work through the current step to its completion screen.
 * @param {{ io, checker, label: string, reload: boolean }} opts
 */
export async function playStep(page, { io, checker, label, reload }) {
  let reloaded = !reload;
  let answeredOnce = false;
  for (let guard = 0; guard < 120; guard++) {
    await page.locator('.task, .step-complete').first().waitFor();
    await page.waitForFunction(() => !document.querySelector('.task-loading'));
    if (await page.locator('.step-complete').count()) {
      assert.ok(reloaded, `${label}: the step was never reloaded part-way`);
      return;
    }
    await checker.check(label);
    const before = await fingerprint(page);

    // A resume check once per step, on a screen with something already answered.
    if (!reloaded && answeredOnce && !(await page.locator('.feedback, .seek-answer, dialog[open], .sjt-considerations').count())
      && !(await page.locator('.task-team, .task-ideas, .task-questions, .task-rewrite').count())) {
      await reloadAndCompare(page, io, label);
      reloaded = true;
      continue;
    }

    // CO-T2 team decision
    if (await page.locator('.task-team').count()) {
      const startBtn = page.getByRole('button', { name: 'Start the discussion' });
      if (await startBtn.count()) { await io.press(page, startBtn); await changed(page, before); continue; }
      if (await page.locator('.team-outcome').count() || await page.locator('.team-feedback').count()) {
        // S20: an assessment form has two cases; "Go on to case 2" after the first.
        const next = page.getByRole('button', { name: /^Go on to case \d$/ });
        if (await next.count()) { await io.press(page, next); await changed(page, before); continue; }
        await io.press(page, page.getByRole('button', { name: 'Finish', exact: true }));
        await page.locator('.step-complete').waitFor();
        continue;
      }
      // S21: ask the first teammate for new facts, share two facts, then ask teammate-option pairs
      // in order until the turns are used up (every pair no longer fits), then propose.
      const steerWho = page.locator('#team-steer-who');
      if (await steerWho.count() && !(await page.locator('.team-line[data-kind="steered"]').count())) {
        await io.select(page, steerWho, 0);
        const lines = await page.locator('.team-line').count();
        await io.press(page, page.getByRole('button', { name: 'Ask for new facts' }));
        await until(page, (l) => document.querySelectorAll('.team-line').length > l, lines);
      }
      for (let k = 0; k < 2; k++) {
        const share = page.locator('.team-fact button:not([disabled])', { hasText: /^Share$/ });
        if (!(await share.count())) break;
        await io.press(page, share.first());
        await page.waitForTimeout(80);
      }
      if (!reloaded) { await reloadAndCompare(page, io, label); reloaded = true; }
      const who = page.locator('#team-ask-who');
      const about = page.locator('#team-ask-about');
      const askBtn = page.getByRole('button', { name: 'Ask', exact: true });
      const nWho = await who.locator('option').count();
      const nAbout = await about.locator('option').count();
      let asked = 0;
      for (let w = 0; w < nWho; w++) {
        for (let a = 0; a < nAbout; a++) {
          if (await askBtn.isDisabled()) break;
          await io.select(page, who, w);
          await io.select(page, about, a);
          const lines = await page.locator('.team-line').count();
          await io.press(page, askBtn);
          await until(page, (l) => document.querySelectorAll('.team-line').length > l, lines);
          asked += 1;
        }
      }
      // With a turn limit (cases started since S21), not every pair can be asked.
      if (await page.locator('.team-turns').count()) {
        assert.ok(asked < nWho * nAbout, `${label}: ${asked} questions for ${nWho * nAbout} pairs`);
        await page.locator('.team-turns', { hasText: 'You have used all your turns' }).waitFor();
      }
      await checker.check(`${label} (discussion)`);
      const propose = page.locator('#team-propose');
      const nOpt = await propose.locator('option').count();
      for (let k = 0; k < nOpt && !(await page.locator('.team-outcome').count()); k++) {
        await io.select(page, propose, k);
        const lines = await page.locator('.team-line').count();
        await io.press(page, page.getByRole('button', { name: 'Propose', exact: true }));
        await until(page, (l) => document.querySelectorAll('.team-line').length > l || Boolean(document.querySelector('.team-outcome')), lines);
      }
      if (!(await page.locator('.team-outcome').count())) {
        await io.press(page, page.getByRole('button', { name: 'Finish without a team decision' }));
        await io.press(page, page.getByRole('button', { name: 'Finish now' }));
      }
      await page.locator('.team-outcome, .step-complete').first().waitFor();
      continue;
    }

    // CU-T1 information seeking
    if (await page.locator('.task-seek').count()) {
      if (await page.locator('.seek-rate').count()) {
        await answerRadios(page, io, (g) => (g.scale === 'knowledge' ? 1 : 3));
        answeredOnce = true;
        await io.press(page, page.locator('.seek-rate button[type="submit"]'));
      } else if (await page.locator('.seek-answer').count()) {
        await page.waitForTimeout(100);
        await io.press(page, page.getByRole('button', { name: 'Back to the questions' }));
      } else if (await page.locator('.seek-feedback').count()) {
        await io.press(page, page.getByRole('button', { name: 'Finish', exact: true }));
      } else if (await page.locator('.seek-list').count()) {
        const unlock = page.locator('.seek-item button:not([disabled])', { hasText: 'Unlock the answer' });
        if (await page.locator('.seek-item.unlocked').count() < 2 && await unlock.count()) {
          await io.press(page, unlock.first());
        } else {
          await io.press(page, page.getByRole('button', { name: 'Finish', exact: true }));
          const now = page.getByRole('button', { name: 'Finish now' });
          await page.waitForTimeout(100);
          if (await now.count() && await now.isVisible()) await io.press(page, now);
        }
      }
      await changed(page, before);
      continue;
    }

    // CR-T1, CR-T2 and CU-T2: the timed list
    if (await page.locator('.task-ideas, .task-questions').count()) {
      const startBtn = page.getByRole('button', { name: 'Start the timer' });
      if (await startBtn.count()) { await io.press(page, startBtn); await changed(page, before); continue; }
      if (await page.locator('.task-ideas-feedback').count()) {
        await io.press(page, page.getByRole('button', { name: 'Finish', exact: true }));
        await page.locator('.step-complete').waitFor();
        continue;
      }
      const box = page.locator('.task textarea');
      const lines = (await page.locator('.task-questions').count()) ? QUESTIONS : IDEAS;
      await io.type(page, box, lines);
      await until(page, (n) => (document.querySelector('.task-ideas-count')?.textContent || '').includes(`so far: ${n}`), lines.length);
      if (!reloaded) {
        await savedText(page, lines.at(-1));
        await reloadAndCompare(page, io, label);
        reloaded = true;
      }
      if (onTimed) await onTimed(page);
      await io.press(page, page.getByRole('button', { name: 'Finish', exact: true }));
      const now = page.getByRole('button', { name: 'Finish now' });
      if (await now.count() && await now.isVisible()) await io.press(page, now);
      await changed(page, before);
      continue;
    }

    // CM-T3 rewrite
    if (await page.locator('.task-rewrite').count()) {
      if (await page.locator('.task-rewrite-feedback').count()) {
        await io.press(page, page.getByRole('button', { name: 'Finish', exact: true }));
      } else if (await page.locator('.task-self-check').count()) {
        await answerRadios(page, io, () => 0);
        // Assessment forms have two messages (D-27): "Next message" after the first, then "Finish".
        await io.press(page, page.getByRole('button', { name: /^(Finish|Next message)$/ }));
      } else {
        await io.press(page, page.getByRole('button', { name: 'Copy the original into the box' }));
        const text = await page.locator('.task textarea').inputValue();
        assert.ok(text.length > 20, 'the original is copied into the box');
        if (!reloaded) {
          await savedText(page, text.slice(0, 40));
          await reloadAndCompare(page, io, label);
          reloaded = true;
        }
        await io.press(page, page.getByRole('button', { name: 'Next: check your rewrite' }));
      }
      await changed(page, before);
      continue;
    }

    // Everything else: rating scales, choice cards, two-part questions, calibration
    const locked = await page.locator('.task .choice-card.locked').count();
    let acted = 0;
    if (!locked) {
      acted += await answerRadios(page, io, (g) => (g.n === 4 ? 2 : 3));
      const parts = page.locator('.task-part');
      if (await parts.count()) {
        for (const part of await parts.all()) {
          if (!(await part.locator('.choice-card[aria-pressed="true"]').count())) { await io.press(page, part.locator('.choice-card').first()); acted += 1; }
        }
      } else if (!(await page.locator('.task-evidence').count())) {
        const cards = page.locator('.task .choice-card');
        if (await cards.count() && !(await page.locator('.task .choice-card[aria-pressed="true"]').count())) {
          await io.press(page, cards.first());
          acted += 1;
          // A single-choice task may move on as soon as a card is chosen.
          await page.waitForTimeout(60);
          if ((await fingerprint(page)) !== before) { answeredOnce = true; continue; }
        }
      }
    }
    if (acted) answeredOnce = true;
    const next = await primary(page);
    assert.ok(next, `${label}: no button to move on (${before})`);
    await io.press(page, next);
    await changed(page, before);
  }
  throw new Error(`${label}: the step did not finish`);
}

/** Run every step of one skill in one mode, from the hub. */
export async function runSkill(page, { io, checker, skillId, mode, reload = true }) {
  await page.goto(`${base}index.html#/hub`);
  await page.locator('.skill-grid').waitFor();
  await checker.check('hub');
  await io.press(page, page.locator(`a.skill-tile[data-skill-id="${skillId}"]`));
  await page.locator('.mode-grid').waitFor();
  await checker.check(`skill page ${skillId}`);
  if (mode === 'practice') {
    const again = page.getByRole('button', { name: 'Practise again' });
    await io.press(page, (await again.count()) ? again : page.getByRole('button', { name: 'Start practice' }));
  } else {
    await io.press(page, page.getByRole('button', { name: 'Start assessment' }));
    await page.locator('dialog[open]').waitFor();
    await checker.check(`start dialog ${skillId}`);
    await io.press(page, page.locator('dialog[open]').getByRole('button', { name: 'Start assessment' }));
  }
  await until(page, () => Boolean(document.querySelector('.task')) && !document.querySelector('.step-complete'));
  for (let step = 0; step < 10; step++) {
    await playStep(page, { io, checker, label: `${skillId} ${mode} step ${step + 1}`, reload });
    await checker.check(`${skillId} ${mode} step ${step + 1} complete`);
    const next = page.locator('.step-complete a.btn', { hasText: /^Next:/ });
    if (!(await next.count())) return;
    const hash = await page.evaluate(() => location.hash);
    await io.press(page, next.first());
    await until(page, (h) => location.hash !== h && Boolean(document.querySelector('.task')) && !document.querySelector('.step-complete'), hash);
  }
}

/** Every step of the skill in the mode is stored complete, from the right item pool, with active time. */
export async function assertStored(page, skillId, mode) {
  const r = await records(page);
  const sittings = r.sitting.filter((s) => s.skillId === skillId && s.mode === mode);
  assert.ok(sittings.length >= 1, `${skillId} ${mode}: a sitting`);
  const ids = new Set(sittings.map((s) => s.id));
  const attempts = (r.taskAttempt || []).filter((a) => ids.has(a.sittingId));
  const done = attempts.filter((a) => a.status === 'complete');
  assert.deepEqual([...new Set(done.map((a) => a.taskId))].sort(), [...TASKS[skillId]].sort(), `${skillId} ${mode}: every task complete`);
  const pool = mode === 'practice' ? /-P\d\d$/ : /-[AB]\d\d$/;
  for (const a of done) {
    assert.ok(a.itemResponses.length > 0, `${a.taskId}: responses`);
    assert.ok(a.itemResponses.every((x) => pool.test(x.itemId) || x.itemId.startsWith('word-')), `${skillId} ${mode} ${a.taskId}: items from the ${mode} pool only`);
    assert.equal(typeof a.activeMs, 'number', `${a.taskId}: active time recorded`);
    assert.ok(a.activeMs > 0, `${a.taskId}: active time positive`);
    assert.equal(a.schemaVersion, SCHEMA_VERSION);
  }
  if (mode === 'assessment') {
    const sr = (r.selfReport || []).filter((x) => ids.has(x.sittingId));
    assert.equal(sr.length, 1, `${skillId}: one self-report`);
    assert.equal(sr[0].status, 'complete');
    assert.ok(sr[0].activeMs > 0, 'self-report active time');
    assert.ok(sittings.every((s) => s.completedAt), `${skillId}: the assessment sitting is complete`);
  }
}
