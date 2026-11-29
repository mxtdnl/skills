// CU-T1 information seeking with a cost (docs/CONSTRUCTS.md, CU1; audit A-2, B-3).
//
// Two parts:
//   1. Rate. Every question, in an order shuffled per sitting, is rated twice before any answer is
//      seen: how much the student already knows about the answer, and how curious they are about
//      it (1 to 5 each, every point labelled). Four questions per screen (three in practice), with
//      Back and Next.
//   2. Choose. The questions are listed again with a small budget of tokens (6 for 16 questions;
//      2 for 6 in practice). One token unlocks one answer; an unlocked answer can be read again
//      for free. The time an answer is open (visible time only) is recorded. The ratings cannot
//      be changed once this part begins.
//
// Every rating, unlock and reading is recorded at once (ctx.record), so a reload resumes where the
// student was (an answer open at the moment of a reload loses that one reading time). Scoring is in
// seek-score.js. Assessment mode gives no feedback; practice ends with a summary of the student's
// own choices. DOM is built with createElement and textContent only (audit K-5).

import { maker } from '../common/ui.js';
import { BUDGET, readResponses } from './seek-score.js';

export const KNOWLEDGE_SCALE = Object.freeze(['Nothing', 'A little', 'Some', 'Quite a lot', 'I know the answer']);
export const CURIOSITY_SCALE = Object.freeze(['Not at all curious', 'A little curious', 'Quite curious', 'Very curious', 'Extremely curious']);
const PER_SCREEN = { assessment: 4, practice: 3 };
const DOMAIN_LABEL = {
  business: 'Business', psychology: 'Psychology', economics: 'Economics', politics: 'Politics',
  science: 'Science', history: 'History', language: 'Language', health: 'Health',
};

const RATE_INTRO = 'For each question, say how much you already know about the answer, and how curious you are to know it. You will not see any answers yet. There are no right or wrong ratings.';

/**
 * @param {HTMLElement} el
 * @param {object} ctx  step context from src/skills/runner.js
 * @returns {() => void} cleanup
 */
export function mount(el, ctx) {
  const doc = el.ownerDocument;
  const make = maker(doc);
  const root = make('section', 'task task-seek');
  root.dataset.task = ctx.taskId;
  el.replaceChildren(root);

  const budget = ctx.mode === 'practice' ? BUDGET.practice : BUDGET.assessment;
  const order = ctx.rngFor('order').shuffle(ctx.items);
  const per = PER_SCREEN[ctx.mode] || PER_SCREEN.assessment;
  const screens = [];
  for (let i = 0; i < order.length; i += per) screens.push(order.slice(i, i + per));

  const resumed = readResponses(ctx.resume, ctx.items);
  /** @type {Map<string, { knowledge: number | null, curiosity: number | null }>} */
  const ratings = resumed.ratings;
  const unlocked = resumed.unlocked.slice();
  const rated = (it) => { const r = ratings.get(it.id); return Boolean(r && r.knowledge && r.curiosity); };
  const tokensLeft = () => budget - unlocked.length;

  const live = make('p', 'visually-hidden');
  live.setAttribute('aria-live', 'polite');
  const say = (msg) => { live.textContent = ''; setTimeout(() => { live.textContent = msg; }, 50); };

  let open = null; // { item, openedAt, hiddenMs, hiddenAt }
  const onVisibility = () => {
    if (!open) return;
    if (doc.hidden) open.hiddenAt = ctx.now();
    else if (open.hiddenAt !== null) { open.hiddenMs += ctx.now() - open.hiddenAt; open.hiddenAt = null; }
  };
  doc.addEventListener('visibilitychange', onVisibility);

  function closeReading() {
    if (!open) return null;
    const end = ctx.now();
    const hidden = open.hiddenMs + (open.hiddenAt !== null ? end - open.hiddenAt : 0);
    const readMs = Math.max(0, Math.round(end - open.openedAt - hidden));
    const p = ctx.record({ itemId: open.item.id, response: { kind: 'read', readMs }, shownAt: open.openedAt, answeredAt: end });
    open = null;
    return p;
  }

  // ------------------------------------------------------------ part 1: rate

  function scaleGroup(item, field, legend, labels) {
    const fs = make('fieldset', 'likert seek-scale');
    fs.dataset.item = item.id;
    fs.dataset.scale = field;
    fs.append(make('legend', 'likert-prompt', legend));
    const scale = make('div', 'likert-scale');
    labels.forEach((label, i) => {
      const option = make('label', 'likert-option');
      const input = doc.createElement('input');
      input.type = 'radio';
      input.name = `${field}-${item.id}`;
      input.value = String(i + 1);
      const current = ratings.get(item.id);
      if (current && current[field] === i + 1) input.checked = true;
      input.addEventListener('change', () => {
        if (!input.checked) return;
        const r = { knowledge: null, curiosity: null, ...(ratings.get(item.id) || {}) };
        r[field] = i + 1;
        ratings.set(item.id, r);
        ctx.record({ itemId: item.id, response: { kind: 'rating', knowledge: r.knowledge, curiosity: r.curiosity }, shownAt: screenShownAt });
        const err = root.querySelector('.field-error');
        if (err && err.textContent && screens[index].every(rated)) err.textContent = '';
      });
      option.append(input, make('span', 'likert-label', label));
      scale.append(option);
    });
    fs.append(scale);
    return fs;
  }

  let index = 0;
  let screenShownAt = ctx.now();

  function rateScreen() {
    const screen = screens[index];
    screenShownAt = ctx.now();
    const last = index === screens.length - 1;
    const progress = make('p', 'progress-count', `Part ${index + 1} of ${screens.length}`);
    const intro = make('p', 'lede task-instruction', RATE_INTRO);
    const form = make('form', 'task-item seek-rate');
    form.noValidate = true;
    for (const item of screen) {
      const card = make('div', 'card card-rail seek-question');
      card.dataset.item = item.id;
      const qid = `seek-q-${item.id}`;
      const q = make('h2', 'seek-question-text', item.question);
      q.id = qid;
      card.append(make('p', 'eyebrow', DOMAIN_LABEL[item.domain] || item.domain), q,
        scaleGroup(item, 'knowledge', 'How much do you already know about the answer?', KNOWLEDGE_SCALE),
        scaleGroup(item, 'curiosity', 'How curious are you to know the answer?', CURIOSITY_SCALE));
      form.append(card);
    }
    const error = make('p', 'field-error');
    error.setAttribute('role', 'alert');
    const row = make('div', 'btn-row');
    if (index > 0) {
      const back = make('button', 'btn btn-ghost', 'Back');
      back.type = 'button';
      back.addEventListener('click', () => { index -= 1; rateScreen(); });
      row.append(back);
    }
    const submit = make('button', 'btn', last ? 'Next: choose answers' : 'Next');
    submit.type = 'submit';
    row.append(submit);
    form.append(error, row);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const missing = screen.filter((it) => !rated(it));
      if (missing.length) {
        error.textContent = missing.length === 1
          ? 'Please give both ratings for the question that is not finished yet.'
          : `Please give both ratings for the ${missing.length} questions that are not finished yet.`;
        const first = form.querySelector(`.seek-question[data-item="${missing[0].id}"] input`);
        if (first) first.focus();
        return;
      }
      if (last) { chooseScreen(true); return; }
      index += 1;
      rateScreen();
    });
    root.replaceChildren(progress, intro, form, live);
    const firstOpen = screen.find((it) => !rated(it)) || screen[0];
    const focus = form.querySelector(`.seek-question[data-item="${firstOpen.id}"] input:checked`)
      || form.querySelector(`.seek-question[data-item="${firstOpen.id}"] input`);
    if (focus) focus.focus();
  }

  // ------------------------------------------------------------ part 2: choose

  function tokenRow() {
    const wrap = make('div', 'seek-tokens');
    const pips = make('span', 'seek-pips');
    pips.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < budget; i++) pips.append(make('span', `seek-pip${i < tokensLeft() ? ' active' : ''}`));
    wrap.append(pips, make('span', 'seek-tokens-text', `Tokens left: ${tokensLeft()} of ${budget}`));
    return wrap;
  }

  function chooseScreen(first = false, focusId = null) {
    const listShownAt = ctx.now();
    const head = make('div', 'card card-top seek-choose-head');
    head.append(make('p', 'eyebrow', 'Choose what to find out'),
      make('p', null, `You have ${budget} tokens. Each token unlocks the answer to one question. Choose the answers you want to read. You can read an unlocked answer again for free.`),
      make('p', 'small quiet', 'You cannot change your ratings now. You do not have to use every token.'),
      tokenRow());
    const list = make('ul', 'seek-list');
    for (const item of order) {
      const li = make('li', 'card seek-item');
      li.dataset.item = item.id;
      const has = unlocked.includes(item.id);
      if (has) li.classList.add('unlocked');
      const q = make('p', 'seek-item-question', item.question);
      q.id = `seek-l-${item.id}`;
      const b = make('button', has ? 'btn btn-ghost btn-small' : 'btn btn-small', has ? 'Read again' : 'Unlock the answer');
      b.type = 'button';
      b.setAttribute('aria-describedby', q.id);
      if (!has && tokensLeft() === 0) { b.disabled = true; b.textContent = 'No tokens left'; }
      b.addEventListener('click', () => {
        if (!unlocked.includes(item.id)) {
          if (tokensLeft() === 0) return;
          unlocked.push(item.id);
          ctx.record({ itemId: item.id, response: { kind: 'unlock' }, shownAt: listShownAt });
        }
        answerScreen(item);
      });
      li.append(make('p', 'eyebrow', DOMAIN_LABEL[item.domain] || item.domain), q, b);
      if (has) li.append(make('span', 'tag accent', 'Unlocked'));
      list.append(li);
    }
    const confirm = make('div', 'notice seek-confirm');
    confirm.hidden = true;
    const row = make('div', 'btn-row');
    const finish = make('button', 'btn', 'Finish');
    finish.type = 'button';
    finish.addEventListener('click', () => {
      if (tokensLeft() > 0) {
        const n = tokensLeft();
        confirm.hidden = false;
        confirm.replaceChildren(make('p', null, `You still have ${n} ${n === 1 ? 'token' : 'tokens'}. Finish without using ${n === 1 ? 'it' : 'them'}?`));
        const yes = make('button', 'btn btn-small', 'Finish now');
        yes.type = 'button';
        yes.addEventListener('click', end);
        const no = make('button', 'btn btn-ghost btn-small', 'Keep choosing');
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
    row.append(finish);
    root.replaceChildren(head, list, confirm, row, live);
    const target = focusId ? list.querySelector(`[data-item="${focusId}"] button`) : null;
    if (target) target.focus();
    else if (first) { const b = list.querySelector('button:not(:disabled)'); if (b) b.focus(); else finish.focus(); }
    else finish.focus();
  }

  function answerScreen(item) {
    open = { item, openedAt: ctx.now(), hiddenMs: 0, hiddenAt: doc.hidden ? ctx.now() : null };
    const card = make('article', 'card card-rail seek-answer');
    card.dataset.item = item.id;
    const h = make('h2', 'seek-question-text', item.question);
    card.append(make('p', 'eyebrow', DOMAIN_LABEL[item.domain] || item.domain), h);
    if (item.contested) {
      const tags = make('p', 'tag-row');
      tags.append(make('span', 'tag ambiguous', 'Researchers disagree'));
      card.append(tags);
    }
    card.append(make('p', 'seek-answer-text', item.answer));
    card.append(make('h3', 'task-ideas-subhead', item.sources.length === 1 ? 'Source' : 'Sources'));
    const ul = make('ul', 'seek-sources small');
    for (const src of item.sources) {
      const li = make('li', null, src.ref);
      if (src.url) li.append(make('span', 'seek-url quiet', src.url));
      ul.append(li);
    }
    card.append(ul);
    const back = make('button', 'btn', 'Back to the questions');
    back.type = 'button';
    back.addEventListener('click', () => { closeReading(); chooseScreen(false, item.id); });
    root.replaceChildren(tokenRow(), card, back, live);
    say(`Answer unlocked. Tokens left: ${tokensLeft()} of ${budget}.`);
    h.tabIndex = -1;
    h.focus();
  }

  let finished = false;
  function end() {
    finished = true;
    if (ctx.mode === 'practice') feedback();
    else ctx.complete();
  }

  // ------------------------------------------------------------ practice summary

  function feedback() {
    const box = make('div', 'card card-top task-summary seek-feedback');
    box.append(make('h2', null, 'Your choices'));
    const n = unlocked.length;
    box.append(make('p', null, n === 0
      ? 'You did not unlock any answers this time.'
      : `You unlocked ${n} of the ${order.length} answers. Here are your ratings for the questions you chose.`));
    if (n) {
      const ul = make('ul', 'task-reasons');
      for (const id of unlocked) {
        const it = order.find((x) => x.id === id);
        const r = ratings.get(id) || {};
        const li = make('li');
        li.append(make('strong', null, it.question), make('br'),
          doc.createTextNode(`You know: ${KNOWLEDGE_SCALE[r.knowledge - 1] || 'not rated'}. Curious: ${CURIOSITY_SCALE[r.curiosity - 1] || 'not rated'}.`));
        ul.append(li);
      }
      box.append(ul);
    }
    box.append(
      make('p', null, 'In this task, finding out costs something, so you have to choose. There are no right or wrong choices. Think about why you chose these answers and not others.'),
      make('p', null, `In the assessment there are 16 questions and ${BUDGET.assessment} tokens. Some answers describe questions that researchers still disagree about; the answer says so when that is the case.`),
      make('p', 'small quiet', 'This is practice: it is not stored as a result.'));
    const done = make('button', 'btn', 'Finish');
    done.type = 'button';
    done.addEventListener('click', () => ctx.complete());
    root.replaceChildren(box, done, live);
    done.focus();
  }

  // ------------------------------------------------------------ start

  const allRated = ctx.items.every(rated);
  if (unlocked.length > 0 || allRated) chooseScreen(true);
  else {
    index = Math.max(0, screens.findIndex((sc) => !sc.every(rated)));
    rateScreen();
  }

  return () => {
    // Leaving with an answer open (Save and exit): keep its reading time.
    if (!finished) closeReading();
    doc.removeEventListener('visibilitychange', onVisibility);
    root.remove();
  };
}
