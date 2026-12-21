// A timed list task: a prompt, a timer and a text box, one entry per line, with a live count.
// Shared by the creativity idea lists (CR-T1, CR-T2; src/skills/creativity/ideas.js) and
// curiosity question generation (CU-T2; src/skills/curiosity/questions.js). Moved here from
// src/skills/creativity/ideas.js in S10a.
//
// Two stimuli (S20, P-3). An assessment form has two items (stimuli), shown one after the other in
// the attempt's stored order (ctx.items, src/skills/runner.js), each with its own prompt, its own
// 2-minute timer (ctx.createTimer with the item's ID as key) and its own text box: "Part 1 of 2",
// then "Part 2 of 2". A practice sitting shows one practice item, chosen by the sitting's seed, with
// the same 2 minutes. The time per stimulus is D-89 (confirmed by the owner on 2026-12-21; it was 3 minutes for one
// stimulus from S8 to S19).
//
// Timer (src/core/timing.js, through ctx.createTimer): the participant's accommodation multiplier
// is applied by the runner; the student can pause (the text box is locked while paused), and in the
// last 30 seconds is offered "Add 1 minute" (WCAG 2.2.1, Extend). Extensions are recorded in the
// attempt's timing log. Leaving the page pauses the timer; a reload resumes it paused.
//
// Response: { lines: string[], final: boolean, elapsedMs: number }. Drafts (final false) are
// recorded as the student writes, so a reload resumes with the text as it was; the latest response
// is scored. Assessment mode gives no feedback. Practice mode shows, after the time, the panel the
// task's own feedback() builds.

import { formatMs, startTicker } from '../../core/timing.js';

/**
 * Per stimulus, before the accommodation multiplier: 2 minutes from S20 (two stimuli per form;
 * D-89, confirmed by the owner 2026-12-21). It was 3 minutes for the single stimulus of S8 to S19.
 */
export const LIMIT_MS = 2 * 60 * 1000;
/** "Add 1 minute" appears when this much time is left (WCAG 2.2.1 asks for at least 20 seconds). */
export const EXTEND_OFFER_MS = 30 * 1000;
export const EXTEND_MS = 60 * 1000;
/** A draft is saved this long after the last change. */
const DRAFT_DELAY_MS = 2000;
/** While the timer runs, its state is saved at least this often (for an exact resume). */
const CHECKPOINT_MS = 10000;

function maker(doc) {
  return (tag, className, text) => {
    const n = doc.createElement(tag);
    if (className) n.className = className;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  };
}

/** Non-empty lines of a text box, as written. */
const linesFrom = (value) => value.split('\n').map((l) => l.trim()).filter(Boolean);

/**
 * @typedef {object} ListText  the words of one task, for one item
 * @property {string} task      eyebrow, e.g. 'Alternate uses'
 * @property {string} prompt    the question shown in the prompt card
 * @property {string} [material]  text shown under the prompt (CU-T2: the situation)
 * @property {string} lede
 * @property {string} rule      how to write each entry
 * @property {string} example
 * @property {string} label     the text box label
 * @property {string} hint      under the label
 * @property {[string, string]} noun  singular and plural, e.g. ['use', 'uses']
 */

/**
 * @param {object} spec
 * @param {string} spec.className                   extra class on the task section
 * @param {(item: object) => ListText} spec.text
 * @param {(args: { lines: string[], item: object, words: ListText, make: Function, doc: Document, ctx: object }) => Node} spec.feedback
 *   the practice feedback panel
 * @returns {(el: HTMLElement, ctx: object) => () => void} mount
 */
export function timedListTask(spec) {
  return (el, ctx) => mountList(el, ctx, spec);
}

function mountList(el, ctx, spec) {
  const doc = el.ownerDocument;
  const make = maker(doc);
  const root = make('section', `task task-ideas ${spec.className}`);
  root.dataset.task = ctx.taskId;
  el.replaceChildren(root);

  // The stimuli. Assessment: every item of the form, in the stored order; the current one is the
  // first without a final response. Practice: one practice item, the one already answered or one
  // chosen by the sitting's seed.
  const finalFor = (id) => ctx.resume.some((r) => r.itemId === id && r.response && r.response.final === true);
  const answered = [...ctx.resume].reverse().find((r) => ctx.items.some((it) => it.id === r.itemId));
  const stimuli = ctx.mode === 'practice'
    ? [answered ? ctx.items.find((it) => it.id === answered.itemId) : ctx.items[ctx.rng.int(ctx.items.length)]]
    : ctx.items.slice();
  const multi = stimuli.length > 1;
  let index = stimuli.findIndex((it) => !finalFor(it.id));
  let finished = index === -1;
  if (finished) index = stimuli.length - 1;

  let item;
  let words;
  let text;
  let savedLines;
  let shownAt;
  let timer;
  const stops = [];

  /** Set up stimulus i: its words, its latest text and its own timer (restored when resuming). */
  function load(i) {
    index = i;
    item = stimuli[i];
    words = spec.text(item);
    const latest = [...ctx.resume].reverse().find((r) => r.itemId === item.id && r.response && Array.isArray(r.response.lines));
    text = latest ? latest.response.lines.join('\n') : '';
    savedLines = linesFrom(text);
    shownAt = ctx.now();
    timer = ctx.createTimer(LIMIT_MS, { onExpire: () => render(), ...(multi ? { key: item.id } : {}) });
  }
  load(index);
  const elapsed = () => Math.max(0, Math.round(timer.allowedMs() - timer.remainingMs()));
  /** "Part 1 of 2", or null for a single stimulus. */
  const part = () => (multi ? `Part ${index + 1} of ${stimuli.length}` : null);

  // ------------------------------------------------------------ saving

  let draftTimer = null;
  function saveDraft(force = false) {
    clearTimeout(draftTimer);
    draftTimer = null;
    const lines = linesFrom(text);
    if (!force && lines.join('\n') === savedLines.join('\n')) return ctx.checkpoint();
    savedLines = lines;
    return ctx.record({ itemId: item.id, response: { lines, final: false, elapsedMs: elapsed() }, shownAt });
  }
  const scheduleDraft = () => { clearTimeout(draftTimer); draftTimer = setTimeout(() => saveDraft(), DRAFT_DELAY_MS); };

  // ------------------------------------------------------------ screens

  const live = make('p', 'visually-hidden');
  live.setAttribute('aria-live', 'polite');
  const say = (msg) => { live.textContent = ''; setTimeout(() => { live.textContent = msg; }, 50); };

  function header() {
    const card = make('div', 'card card-rail task-scenario task-ideas-prompt');
    card.append(make('p', 'eyebrow', part() ? `${words.task} · ${part()}` : words.task), make('h2', 'task-ideas-question', words.prompt));
    if (words.material) card.append(make('p', 'task-ideas-material', words.material));
    return card;
  }

  function intro() {
    const box = make('div', 'task-ideas-intro');
    const minutes = Math.round(timer.allowedMs() / 60000 * 10) / 10;
    if (multi && index > 0) {
      box.append(make('p', 'notice task-ideas-next', `Part ${index} is finished and saved. This is part ${index + 1}: a new question, with its own ${minutes} minutes.`));
    } else {
      box.append(make('p', 'lede', words.lede), make('p', null, words.rule), make('p', 'small quiet', words.example));
      if (multi) box.append(make('p', null, `This task has ${stimuli.length} parts, each with its own question. You will have ${minutes} minutes for each part.`));
    }
    box.append(make('p', null, `You will have ${minutes} minutes${multi ? ' for this part' : ''}. You can pause the timer at any time.`));
    const go = make('button', 'btn', 'Start the timer');
    go.type = 'button';
    go.addEventListener('click', () => {
      timer.start();
      shownAt = ctx.now();
      ctx.checkpoint();
      render();
      const area = root.querySelector('textarea');
      if (area) area.focus();
    });
    const row = make('div', 'btn-row');
    row.append(go);
    root.replaceChildren(header(), box, row, live);
    go.focus();
  }

  let ticker = null;
  function stopTicker() { if (ticker) { ticker(); ticker = null; } }

  function writing() {
    const state = timer.state;
    const wrap = make('div', 'task-ideas-body');

    // Timer, with the time always printed as text
    const t = make('div', 'timer task-timer');
    const ring = make('div', 'timer-ring');
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = doc.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    for (const cls of ['timer-track', 'timer-arc']) {
      const c = doc.createElementNS(svgNS, 'circle');
      c.setAttribute('class', cls);
      c.setAttribute('cx', '50'); c.setAttribute('cy', '50'); c.setAttribute('r', '44');
      if (cls === 'timer-arc') c.setAttribute('pathLength', '100');
      svg.append(c);
    }
    const value = make('span', 'timer-value');
    value.setAttribute('role', 'timer');
    value.setAttribute('aria-label', 'Time remaining');
    const stateLabel = make('span', 'timer-state');
    ring.append(svg, value, stateLabel);
    const controls = make('div', 'timer-controls');
    const pause = make('button', 'btn btn-ghost btn-small');
    pause.type = 'button';
    const extend = make('button', 'btn btn-ghost btn-small', 'Add 1 minute');
    extend.type = 'button';
    const note = make('p', 'timer-note');
    controls.append(pause, extend);
    t.append(ring, controls, note);

    // The text box and the live count
    const field = make('div', 'task-ideas-field');
    const label = make('label', 'field-label', words.label);
    label.htmlFor = `ideas-${item.id}`;
    const hint = make('p', 'field-hint', words.hint);
    hint.id = `ideas-hint-${item.id}`;
    const area = make('textarea', 'input task-ideas-input');
    area.id = `ideas-${item.id}`;
    area.rows = 10;
    area.spellcheck = true;
    area.value = text;
    area.setAttribute('aria-describedby', `${hint.id} ideas-count-${item.id}`);
    const count = make('p', 'task-ideas-count');
    count.id = `ideas-count-${item.id}`;
    field.append(label, hint, area, count);

    const row = make('div', 'btn-row');
    const finish = make('button', 'btn', 'Finish');
    finish.type = 'button';
    row.append(finish);
    const confirm = make('div', 'notice task-ideas-confirm');
    confirm.hidden = true;

    let warned60 = false;
    let warned30 = false;
    let lastCheckpoint = ctx.now();

    function update() {
      const left = timer.remainingMs();
      const s = timer.state;
      t.classList.toggle('running', s === 'running');
      t.classList.toggle('paused', s === 'paused');
      t.classList.toggle('expired', s === 'expired');
      t.classList.toggle('low', s === 'running' && left <= 60000);
      value.textContent = formatMs(left);
      ring.style.setProperty('--timer-progress', String(Math.max(0, Math.min(1, left / timer.allowedMs()))));
      stateLabel.textContent = s === 'paused' ? 'Paused' : s === 'expired' ? 'Time is up' : left <= 60000 ? 'Under 1 min' : 'Running';
      pause.textContent = s === 'paused' ? 'Resume' : 'Pause';
      pause.className = s === 'paused' ? 'btn btn-small' : 'btn btn-ghost btn-small';
      pause.hidden = s === 'expired';
      extend.hidden = !(s === 'running' || s === 'paused') || left > EXTEND_OFFER_MS;
      area.readOnly = s !== 'running';
      area.classList.toggle('locked', s !== 'running');
      const n = linesFrom(area.value).length;
      count.textContent = `${words.noun[1][0].toUpperCase()}${words.noun[1].slice(1)} so far: ${n}`;
      if (s === 'paused') note.textContent = 'The timer is paused. Resume to keep writing.';
      else if (s === 'expired') note.textContent = 'Time is up. Your ideas are saved. Select Finish to go on.';
      else if (!note.dataset.keep) note.textContent = '';
      if (s === 'running' && !warned60 && left <= 60000 && left > EXTEND_OFFER_MS) { warned60 = true; say('1 minute left.'); }
      if (s === 'running' && !warned30 && left <= EXTEND_OFFER_MS) { warned30 = true; say('30 seconds left. You can add 1 minute if you need more time.'); }
      if (s === 'running' && ctx.now() - lastCheckpoint >= CHECKPOINT_MS) { lastCheckpoint = ctx.now(); ctx.checkpoint(); }
    }

    area.addEventListener('input', () => {
      text = area.value;
      update();
      scheduleDraft();
    });
    pause.addEventListener('click', () => {
      if (timer.state === 'running') { timer.pause(); saveDraft(true); say('Timer paused.'); }
      else if (timer.state === 'paused') { timer.resume(); ctx.checkpoint(); say('Timer running.'); area.focus(); }
      note.dataset.keep = '';
      update();
    });
    extend.addEventListener('click', () => {
      timer.extend(EXTEND_MS);
      warned30 = false;
      warned60 = true;
      ctx.checkpoint();
      note.textContent = '1 minute added.';
      note.dataset.keep = '1';
      say('1 minute added.');
      update();
    });
    finish.addEventListener('click', () => {
      if (timer.state === 'running' || timer.state === 'paused') {
        confirm.hidden = false;
        confirm.replaceChildren(make('p', null, `You still have ${formatMs(timer.remainingMs())}. Finish now?`));
        const yes = make('button', 'btn btn-small', 'Finish now');
        yes.type = 'button';
        yes.addEventListener('click', () => end());
        const no = make('button', 'btn btn-ghost btn-small', 'Keep writing');
        no.type = 'button';
        no.addEventListener('click', () => { confirm.hidden = true; finish.focus(); });
        const r = make('div', 'btn-row');
        r.append(yes, no);
        confirm.append(r);
        yes.focus();
        return;
      }
      end();
    });

    wrap.append(t, field, confirm, row);
    root.replaceChildren(header(), wrap, live);
    update();
    stopTicker();
    if (state === 'running' || state === 'paused') ticker = startTicker(timer, () => update(), { intervalMs: 250 });
    if (state === 'expired') { saveDraft(); finish.focus(); }
  }

  function end() {
    stopTicker();
    if (timer.state === 'running') timer.pause();
    clearTimeout(draftTimer);
    const lines = linesFrom(text);
    const ms = elapsed();
    if (multi) ctx.endTimer();
    ctx.record({ itemId: item.id, response: { lines, final: true, elapsedMs: ms }, shownAt });
    if (multi && index < stimuli.length - 1) {
      load(index + 1);
      say(`Part ${index} finished. Part ${index + 1} of ${stimuli.length}.`);
      render();
      return;
    }
    finished = true;
    if (ctx.mode === 'practice') feedback(lines);
    else ctx.complete();
  }

  // ------------------------------------------------------------ practice feedback

  function feedback(lines) {
    const box = spec.feedback({ lines, item, words, make, doc, ctx });
    const done = make('button', 'btn', 'Finish');
    done.type = 'button';
    done.addEventListener('click', () => ctx.complete());
    root.replaceChildren(header(), box, done, live);
    done.focus();
  }

  // ------------------------------------------------------------ start

  function render() {
    if (finished) { if (ctx.mode === 'practice') feedback(linesFrom(text)); else ctx.complete(); return; }
    if (timer.state === 'idle') intro();
    else writing();
  }
  render();
  if (timer.state === 'paused') {
    const note = root.querySelector('.timer-note');
    if (note) { note.textContent = 'The timer was paused while you were away. Select Resume to carry on.'; }
  }

  stops.push(() => { stopTicker(); clearTimeout(draftTimer); });
  return () => {
    // Leaving mid-task (Save and exit): keep the latest text. The runner pauses the timer.
    if (!finished && (timer.state === 'running' || timer.state === 'paused' || timer.state === 'expired')) {
      const lines = linesFrom(text);
      if (lines.join('\n') !== savedLines.join('\n')) ctx.record({ itemId: item.id, response: { lines, final: false, elapsedMs: elapsed() }, shownAt });
    }
    for (const s of stops) s();
    root.remove();
  };
}
