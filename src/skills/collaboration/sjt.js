// CO-T1 situational judgement test (docs/CONSTRUCTS.md, CO1 to CO3; audit A-5).
//
// One situation per screen, with its four possible responses in an order shuffled per sitting
// (ctx.rngFor(itemId)). The student rates every response from 1 (not effective) to 4 (very
// effective), every point labelled, then Next; Back returns to the previous situation with its
// ratings kept. Every change is recorded at once (ctx.record), so a reload resumes at the first
// situation not fully rated. Scoring is in sjt-score.js and is disabled until expert keys exist.
//
// Assessment mode gives no feedback. Practice shows the item's points to consider after each
// situation; it never shows a key or says which response is best, because no key exists yet.
// DOM is built with createElement and textContent only (audit K-5).

import { maker } from '../common/ui.js';
import { SCALE_LABELS, latestRatings } from './sjt-score.js';

const INTRO = 'Read the situation. Then rate how effective each response would be. More than one response can be effective, and you can give two responses the same rating.';

/**
 * @param {HTMLElement} el
 * @param {object} ctx  step context from src/skills/runner.js
 * @returns {() => void} cleanup
 */
export function mount(el, ctx) {
  const doc = el.ownerDocument;
  const make = maker(doc);
  const root = make('section', 'task task-sjt');
  root.dataset.task = ctx.taskId;
  el.replaceChildren(root);

  const items = ctx.items;
  const ratings = latestRatings(ctx.resume, items);
  const done = (it) => { const r = ratings.get(it.id); return Boolean(r && r.every((v) => v !== null)); };
  let index = items.findIndex((it) => !done(it));
  if (index === -1) { ctx.complete(); return () => root.remove(); }

  function show() {
    const item = items[index];
    const shownAt = ctx.now();
    const last = index === items.length - 1;
    const order = ctx.rngFor(item.id).shuffle(item.options.map((_, i) => i));
    const current = ratings.get(item.id) || item.options.map(() => null);
    ratings.set(item.id, current);

    const progress = make('p', 'progress-count', `Situation ${index + 1} of ${items.length}`);
    const intro = make('p', 'lede task-instruction', INTRO);
    const scenario = make('div', 'card card-rail task-scenario');
    scenario.dataset.item = item.id;
    scenario.append(make('p', 'eyebrow', 'The situation'), make('p', null, item.scenario));
    const form = make('form', 'task-item sjt-form');
    form.noValidate = true;
    form.append(make('h2', 'sjt-question', 'How effective would each response be?'));

    order.forEach((optionIndex, position) => {
      const fs = make('fieldset', 'likert sjt-option');
      fs.dataset.option = String(optionIndex);
      const legend = make('legend', 'likert-prompt');
      legend.append(make('span', 'sjt-number', `Response ${position + 1}`), doc.createTextNode(item.options[optionIndex].text));
      fs.append(legend);
      const scale = make('div', 'likert-scale');
      SCALE_LABELS.forEach((label, i) => {
        const option = make('label', 'likert-option');
        const input = doc.createElement('input');
        input.type = 'radio';
        input.name = `sjt-${item.id}-${optionIndex}`;
        input.value = String(i + 1);
        if (current[optionIndex] === i + 1) input.checked = true;
        input.addEventListener('change', () => {
          if (!input.checked) return;
          current[optionIndex] = i + 1;
          ctx.record({ itemId: item.id, response: { ratings: current.slice(), order }, shownAt });
          if (error.textContent && current.every((v) => v !== null)) error.textContent = '';
        });
        option.append(input, make('span', 'likert-label', label));
        scale.append(option);
      });
      fs.append(scale);
      form.append(fs);
    });

    const error = make('p', 'field-error');
    error.setAttribute('role', 'alert');
    const row = make('div', 'btn-row');
    if (index > 0) {
      const back = make('button', 'btn btn-ghost', 'Back');
      back.type = 'button';
      back.addEventListener('click', () => { index -= 1; show(); });
      row.append(back);
    }
    const submit = make('button', 'btn', ctx.mode === 'practice' ? 'Check' : last ? 'Finish' : 'Next');
    submit.type = 'submit';
    row.append(submit);
    form.append(error, row);
    const status = make('div', 'task-feedback');
    status.setAttribute('aria-live', 'polite');

    let submitted = false;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (submitted) return;
      const open = order.filter((i) => current[i] === null);
      if (open.length) {
        error.textContent = open.length === 1
          ? 'Please rate the response that is not rated yet.'
          : `Please rate the ${open.length} responses that are not rated yet.`;
        const first = form.querySelector(`fieldset[data-option="${open[0]}"] input`);
        if (first) first.focus();
        return;
      }
      if (ctx.mode !== 'practice') { advance(); return; }
      submitted = true;
      for (const input of form.querySelectorAll('input')) input.disabled = true;
      row.remove();
      const box = make('div', 'card card-top task-summary sjt-considerations');
      box.append(make('p', 'eyebrow', 'Points to consider'), make('p', null, item.considerations || ''),
        make('p', 'small quiet', 'In the assessment, your ratings will be compared with the ratings of experienced staff. Those ratings have not been set yet, so no answer is marked here.'));
      const go = make('button', 'btn', last ? 'Finish' : 'Next situation');
      go.type = 'button';
      go.addEventListener('click', advance);
      status.replaceChildren(box, go);
      go.focus();
    });

    root.replaceChildren(progress, intro, scenario, form, status);
    const firstOpen = order.find((i) => current[i] === null);
    const focus = firstOpen === undefined
      ? form.querySelector('input:checked')
      : form.querySelector(`fieldset[data-option="${firstOpen}"] input`);
    if (focus) focus.focus();
  }

  function advance() {
    index += 1;
    if (index < items.length) show();
    else ctx.complete();
  }

  show();
  return () => root.remove();
}
