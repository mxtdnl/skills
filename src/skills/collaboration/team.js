// CO-T2 hidden-profile team task with disclosed, scripted teammates (docs/CONSTRUCTS.md, CO1;
// audit A-5, F-1). The teammates' rules and the scores are in team-model.js.
//
// Screens:
//   1. Before the discussion: the situation, the options, the teammates, and a plain statement that
//      the teammates are not real people but follow fixed rules.
//   2. The discussion: a log of what has been said (the teammates open with their views), the
//      student's own facts with a Share button each, "Ask a teammate" (a teammate and an option),
//      "Propose a decision" (an option) and "Finish without a team decision" (confirmed).
//   3. The outcome. Assessment mode then goes on to the next case, or ends, with no feedback;
//      practice shows what was shared,
//      what came out and what never came out, and the best option on all the facts. Practice does
//      not say that teammates tell their own facts only when asked: that is the scored behaviour,
//      so it is explained on the results page after an assessment instead (D-37, decided 2026-12-17).
//
// Two cases (S20, P-3): an assessment form has two cases, played one after the other in the
// attempt's stored order (ctx.items), each with its own teammates and facts: "Case 1 of 2", then
// "Case 2 of 2". The outcome of case 1 is followed by "Go on to case 2". Practice has one case.
//
// Turn limit, repeats and steering (S21, audit/PSYCHOMETRIC-REVIEW.md 3.1; rules in team-model.js).
// "Start the discussion" records a start response with the case's rules (turn limit, repeat rate
// and a seed drawn from the sitting's seed, ctx.rngFor), so the discussion replays exactly. The
// turn limit is stated before the discussion and the turns left are shown throughout; when they
// are used up, only proposing and finishing remain. "Ask for new facts" (steering) is an action of
// its own. A case started before S21 has no start response and is shown as before.
//
// Every action is recorded at once (ctx.record) and the screen is rebuilt by replaying the actions
// (team-model.js replay), so a reload resumes exactly. The student's facts are shown in an order
// shuffled per sitting (ctx.rngFor('facts')), with nothing to say which of them the teammates also
// know. DOM is built with createElement and textContent only (audit K-5).

import { WITHHELD, shown } from '../../../content/common/withheld.js';
import { maker } from '../common/ui.js';
import { YOU, replay, factsOf, ownUnshared, bestOption, startResponse, TEAM_RULES } from './team-model.js';

const DISCLOSURE = 'Your teammates in this task are not real people. They are scripted by this tool: what they say follows fixed rules, decided by the tool and not by a person. Nothing you do here is seen by anyone else.';

/** "The food bank" inside a sentence reads "the food bank". */
const inSentence = (label) => label.replace(/^The /, 'the ');

/**
 * @param {HTMLElement} el
 * @param {object} ctx  step context from src/skills/runner.js
 * @returns {() => void} cleanup
 */
export function mount(el, ctx) {
  const doc = el.ownerDocument;
  const make = maker(doc);
  const root = make('section', 'task task-team');
  root.dataset.task = ctx.taskId;
  el.replaceChildren(root);

  // The cases: every case of an assessment form, in the stored order; practice has one.
  const cases = ctx.mode === 'assessment' ? ctx.items.slice() : ctx.items.slice(0, 1);
  if (!cases.length) { ctx.complete(); return () => root.remove(); }
  const multi = cases.length > 1;
  const responses = structuredClone(ctx.resume);
  const shownAt = ctx.now();
  let index;
  let item;
  let facts;
  let mine;
  let started;
  const option = (id) => item.options.find((o) => o.id === id);
  const mate = (id) => item.teammates.find((t) => t.id === id);
  /** Set up case i. The facts' order is seeded per case (the first keeps the S10b stream). */
  function load(i) {
    index = i;
    item = cases[i];
    facts = new Map(item.facts.map((f) => [f.id, f]));
    mine = ctx.rngFor(i === 0 ? 'facts' : `facts:${item.id}`).shuffle(factsOf(item, YOU));
    started = responses.some((r) => r.itemId === item.id);
  }
  /** The turn limit a new case gets (shown before the discussion starts). */
  const newLimit = () => (ctx.mode === 'practice' ? TEAM_RULES.practiceTurnLimit : TEAM_RULES.turnLimit);
  /** "Case 1 of 2", or null for a single case. */
  const part = () => (multi ? `Case ${index + 1} of ${cases.length}` : null);
  const firstOpen = cases.findIndex((c) => !replay(c, responses).finished);
  load(firstOpen === -1 ? cases.length - 1 : firstOpen);

  const live = make('p', 'visually-hidden');
  live.setAttribute('aria-live', 'polite');
  const say = (msg) => { live.textContent = ''; setTimeout(() => { live.textContent = msg; }, 50); };

  function act(response, focusKey) {
    const before = replay(item, responses).log.length;
    responses.push({ itemId: item.id, response });
    ctx.record({ itemId: item.id, response, shownAt });
    const state = replay(item, responses);
    const replies = state.log.slice(before).filter((e) => e.who !== YOU);
    const turns = state.turnLimit !== null && !state.finished && response.kind !== 'propose' ? ` Turns left: ${state.turnsLeft}.` : '';
    if (replies.length) say(`${replies.map((e) => `${mate(e.who).name}: ${lineFor(e)}`).join(' ')}${turns}`);
    render(focusKey);
  }

  // ------------------------------------------------------------ text

  function lineFor(e) {
    switch (e.kind) {
      case 'opening': return mate(e.who).opening;
      case 'share': case 'tell': case 'repeat': return facts.get(e.fact).text;
      case 'steer': return `${mate(e.teammate).name}, please tell us only what you know that the rest of us may not know yet.`;
      case 'steered': return 'All right. From now on I will only tell you things that the rest of you may not know.';
      case 'ask': return `${mate(e.teammate).name}, what do you know about ${inSentence(option(e.option).label)}?`;
      case 'nothing': return `I do not know anything else about ${inSentence(option(e.option).label)}.`;
      case 'propose': return `I propose that we choose ${inSentence(option(e.option).label)}.`;
      case 'agree': return `Agreed. From what we have discussed, ${inSentence(option(e.option).label)} is the best choice.`;
      case 'prefer': return `I am not sure. From what we have discussed so far, ${inSentence(option(e.option).label)} looks stronger.`;
      case 'tie': return e.options.length === item.options.length
        ? 'From what we have discussed so far, all the options look equally strong. We need a reason to choose one.'
        : `From what we have discussed so far, ${e.options.map((id) => inSentence(option(id).label)).join(' and ')} look equally strong. We need a reason to choose one.`;
      case 'finish': return 'I think we should stop here, without a decision.';
      default: return '';
    }
  }

  function situationCard() {
    const card = make('div', 'card card-rail task-context team-situation');
    card.append(make('p', 'eyebrow', `${part() ? `${part()}. ` : ''}An invented situation: ${item.title}`), make('p', null, item.situation), make('p', 'task-goal', item.goal));
    card.append(make('h2', 'task-ideas-subhead', 'The options'));
    const ul = make('ul', 'team-options');
    for (const o of item.options) ul.append(make('li', null, o.label));
    card.append(ul);
    return card;
  }

  function teamCard() {
    const card = make('div', 'card team-members');
    const head = make('div', 'team-members-head');
    head.append(make('h2', 'task-ideas-subhead', 'Your teammates'), make('span', 'tag ambiguous', 'Scripted, not real people'));
    card.append(head);
    const ul = make('ul', 'team-member-list');
    for (const t of item.teammates) {
      const li = make('li');
      li.append(make('strong', null, t.name), doc.createTextNode(` ${t.role}.`));
      ul.append(li);
    }
    card.append(ul);
    return card;
  }

  // ------------------------------------------------------------ screen 1: before

  function intro() {
    const notice = make('div', 'notice notice-warning team-disclosure');
    notice.append(make('p', 'notice-title', 'Your teammates are scripted'), make('p', null, DISCLOSURE));
    const how = make('div', 'card card-top task-ideas-intro');
    how.append(make('h2', 'task-ideas-subhead', 'What to do'),
      make('p', null, 'Your team must agree on one of the three options. Each person in the team, including you, knows some facts about the options. Some facts are known by everyone; some are known by one person only.'),
      make('p', null, 'In the discussion you can share one of your facts, ask a teammate what they know about an option, ask a teammate for new facts, or propose a decision. The team decides when it agrees with a proposal. There is no time limit.'),
      make('p', 'team-turn-rule', `You have ${newLimit()} turns in this discussion. Sharing a fact, asking a question and asking for new facts each use one turn. Proposing a decision does not use a turn.`));
    if (multi) {
      how.append(make('p', null, index === 0
        ? `This task has ${cases.length} cases. Each case has its own situation, teammates and facts.`
        : `Case ${index} is finished and saved. This is a new case, with new teammates and new facts.`));
    }
    const start = make('button', 'btn', 'Start the discussion');
    start.type = 'button';
    start.addEventListener('click', () => {
      // S21: the rules of this case, stored with the actions so that it replays exactly.
      const response = startResponse(ctx.mode, ctx.rngFor(`team:${item.id}`).nextUint32());
      responses.push({ itemId: item.id, response });
      ctx.record({ itemId: item.id, response, shownAt });
      started = true;
      render('log');
    });
    root.replaceChildren(notice, situationCard(), teamCard(), how, start, live);
    start.focus();
  }

  // ------------------------------------------------------------ screen 2: the discussion

  function logView(state) {
    const wrap = make('div', 'card team-log-card');
    const h = make('h2', 'task-ideas-subhead', 'The discussion');
    h.id = 'team-log-heading';
    // The scrolling region is the log (a live region a keyboard user can focus and scroll); the
    // lines are a list inside it, since a list given role="log" is no longer a list (S14, axe).
    const log = make('div', 'team-log');
    log.setAttribute('role', 'log');
    log.setAttribute('aria-labelledby', h.id);
    log.tabIndex = 0;
    const list = make('ol', 'team-log-list');
    for (const e of state.log) {
      const li = make('li', `team-line${e.who === YOU ? ' mine' : ''}`);
      li.dataset.kind = e.kind;
      li.append(make('span', 'team-speaker', e.who === YOU ? 'You' : mate(e.who).name), make('span', 'team-said', lineFor(e)));
      list.append(li);
    }
    log.append(list);
    wrap.append(h, log);
    return { wrap, log };
  }

  function select(id, labelText, entries) {
    const field = make('div', 'field');
    const label = make('label', 'field-label', labelText);
    label.htmlFor = id;
    const s = make('select', 'input team-select');
    s.id = id;
    for (const [value, text] of entries) {
      const o = make('option', null, text);
      o.value = value;
      s.append(o);
    }
    field.append(label, s);
    return { field, s };
  }

  function actions(state) {
    const wrap = make('div', 'team-actions');
    // S21: turns left (rules 2 only); with none left, only proposing and finishing remain.
    const limited = state.turnLimit !== null;
    const out = limited && state.turnsLeft <= 0;
    if (limited) {
      const turns = make('div', `notice team-turns${out ? ' notice-warning' : ''}`);
      turns.append(make('p', 'notice-title', `Turns left: ${state.turnsLeft} of ${state.turnLimit}`),
        make('p', 'small', out
          ? 'You have used all your turns. You can still propose a decision, or finish without one.'
          : 'Sharing a fact, asking a question and asking for new facts each use one turn. Proposing a decision does not.'));
      wrap.append(turns);
    }

    const share = make('div', 'card card-top team-action');
    share.append(make('h2', 'task-ideas-subhead', 'Your facts'),
      make('p', 'small quiet', 'Some of these facts your teammates also know, and some only you know.'));
    const ul = make('ul', 'team-facts');
    for (const f of mine) {
      const li = make('li', 'team-fact');
      const text = make('span', 'team-fact-text', f.text);
      text.id = `team-fact-${f.id}`;
      const done = state.sharedByYou.includes(f.id);
      const b = make('button', done ? 'btn btn-ghost btn-small' : 'btn btn-small', done ? 'Shared' : 'Share');
      b.type = 'button';
      b.dataset.focus = `share-${f.id}`;
      b.setAttribute('aria-describedby', text.id);
      if (done || out) b.disabled = true;
      else b.addEventListener('click', () => act({ kind: 'share', fact: f.id }, `share-${f.id}`));
      li.append(text, b);
      ul.append(li);
    }
    share.append(ul);

    const ask = make('div', 'card card-top team-action');
    ask.append(make('h2', 'task-ideas-subhead', 'Ask a teammate'));
    const who = select('team-ask-who', 'Teammate', item.teammates.map((t) => [t.id, t.name]));
    const about = select('team-ask-about', 'About', item.options.map((o) => [o.id, o.label]));
    const askBtn = make('button', 'btn', 'Ask');
    askBtn.type = 'button';
    askBtn.dataset.focus = 'ask';
    askBtn.addEventListener('click', () => act({ kind: 'ask', teammate: who.s.value, option: about.s.value }, 'ask'));
    if (out) { askBtn.disabled = true; who.s.disabled = true; about.s.disabled = true; }
    const askRow = make('div', 'team-action-row');
    askRow.append(who.field, about.field, askBtn);
    ask.append(askRow);

    // S21: steering, for teammates not yet asked for new facts.
    let steer = null;
    const unsteered = limited ? item.teammates.filter((t) => !state.steered.includes(t.id)) : [];
    if (unsteered.length) {
      steer = make('div', 'card card-top team-action');
      steer.append(make('h2', 'task-ideas-subhead', 'Ask for new facts'),
        make('p', 'small quiet', 'Ask a teammate to tell the team only what the rest of you may not know yet.'));
      const whom = select('team-steer-who', 'Teammate to ask for new facts', unsteered.map((t) => [t.id, t.name]));
      const steerBtn = make('button', 'btn', 'Ask for new facts');
      steerBtn.type = 'button';
      steerBtn.dataset.focus = 'steer';
      steerBtn.addEventListener('click', () => act({ kind: 'steer', teammate: whom.s.value }, 'steer'));
      if (out) { steerBtn.disabled = true; whom.s.disabled = true; }
      const steerRow = make('div', 'team-action-row');
      steerRow.append(whom.field, steerBtn);
      steer.append(steerRow);
    }

    const propose = make('div', 'card card-top team-action');
    propose.append(make('h2', 'task-ideas-subhead', 'Propose a decision'));
    const which = select('team-propose', 'Option', item.options.map((o) => [o.id, o.label]));
    const proposeBtn = make('button', 'btn', 'Propose');
    proposeBtn.type = 'button';
    proposeBtn.dataset.focus = 'propose';
    proposeBtn.addEventListener('click', () => act({ kind: 'propose', option: which.s.value }, 'propose'));
    const proposeRow = make('div', 'team-action-row');
    proposeRow.append(which.field, proposeBtn);
    propose.append(proposeRow);

    const stop = make('div', 'team-stop');
    const stopBtn = make('button', 'btn btn-ghost btn-small', 'Finish without a team decision');
    stopBtn.type = 'button';
    const confirm = make('div', 'notice team-confirm');
    confirm.hidden = true;
    stopBtn.addEventListener('click', () => {
      confirm.hidden = false;
      confirm.replaceChildren(make('p', null, 'Finish without a team decision? The discussion ends and cannot be continued.'));
      const yes = make('button', 'btn btn-small', 'Finish now');
      yes.type = 'button';
      yes.addEventListener('click', () => act({ kind: 'finish' }, null));
      const no = make('button', 'btn btn-ghost btn-small', 'Keep discussing');
      no.type = 'button';
      no.addEventListener('click', () => { confirm.hidden = true; stopBtn.focus(); });
      const r = make('div', 'btn-row');
      r.append(yes, no);
      confirm.append(r);
      yes.focus();
    });
    stop.append(stopBtn, confirm);

    wrap.append(share, ask, ...(steer ? [steer] : []), propose, stop);
    return wrap;
  }

  // ------------------------------------------------------------ screen 3: the outcome

  function outcome(state) {
    const card = make('div', 'card card-top task-summary team-outcome');
    card.append(make('h2', null, state.decision ? 'The team has decided' : 'The discussion has ended'),
      make('p', null, state.decision ? `The team chose ${inSentence(option(state.decision).label)}.` : 'The team did not reach a decision.'));
    return card;
  }

  function feedback(state) {
    const best = bestOption(item);
    const box = make('div', 'card card-top task-summary team-feedback');
    box.append(make('h2', null, 'What happened'));
    // Evaluation cohort (S16, D-69): the outcome only. Which facts were hidden, which came out,
    // and the explanation of hidden profiles would teach the strategy that scores pooling.
    if (ctx.withholdRules) {
      box.append(make('p', null, shown(WITHHELD.coT2)), make('p', 'small quiet', 'This is practice: it is not stored as a result.'));
      return box;
    }
    box.append(make('p', null, state.decision === best
      ? `The team chose ${inSentence(option(best).label)}, which is the best option when all the facts are put together.`
      : `When all the facts are put together, the best option is ${inSentence(option(best).label)}.`));
    const own = ownUnshared(item);
    box.append(make('h3', 'task-ideas-subhead', 'Facts only you knew'));
    const ownList = make('ul', 'team-review');
    for (const f of own) {
      const li = make('li', null, f.text);
      li.append(doc.createTextNode(' '), make('span', `tag${state.sharedByYou.includes(f.id) ? ' correct' : ''}`, state.sharedByYou.includes(f.id) ? 'You shared this' : 'Not shared'));
      ownList.append(li);
    }
    box.append(ownList);
    box.append(make('h3', 'task-ideas-subhead', 'Facts only your teammates knew'));
    const theirs = make('ul', 'team-review');
    for (const t of item.teammates) {
      for (const f of item.facts.filter((x) => x.heldBy === t.id)) {
        const out = state.revealed.includes(f.id);
        const li = make('li');
        li.append(make('strong', null, `${t.name}: `), doc.createTextNode(`${f.text} `), make('span', `tag${out ? ' correct' : ''}`, out ? 'Came out' : 'Never came out'));
        theirs.append(li);
      }
    }
    box.append(theirs);
    box.append(
      make('p', null, 'In this task, most of the facts that point to the best option were known by one person each. Your teammates\' first views were based on the facts everyone already knew.'),
      make('p', null, 'Real teams often do the same: discussions tend to focus on what everyone already knows, and facts that only one person holds are easily missed. Sharing what only you know, and asking each person what they know before deciding, helps a team decide well.'),
      make('p', 'small quiet', 'This is practice: it is not stored as a result.'));
    return box;
  }

  // ------------------------------------------------------------ render

  function render(focusKey = null) {
    if (!started) { intro(); return; }
    const state = replay(item, responses);
    const { wrap, log } = logView(state);
    if (state.finished) {
      const nodes = [situationCard(), wrap, outcome(state)];
      if (ctx.mode === 'practice') nodes.push(feedback(state));
      const more = multi && index < cases.length - 1;
      const done = make('button', 'btn', more ? `Go on to case ${index + 2}` : 'Finish');
      done.type = 'button';
      done.addEventListener('click', () => {
        if (!more) { ctx.complete(); return; }
        load(index + 1);
        render();
      });
      root.replaceChildren(...nodes, done, live);
      log.scrollTop = log.scrollHeight;
      done.focus();
      return;
    }
    root.replaceChildren(situationCard(), teamCard(), wrap, actions(state), live);
    log.scrollTop = log.scrollHeight;
    const target = focusKey === 'log' ? log
      : focusKey ? root.querySelector(`[data-focus="${focusKey}"]:not(:disabled)`) : null;
    if (target) target.focus();
    else if (focusKey && focusKey.startsWith('share-')) {
      const next = root.querySelector('.team-fact button:not(:disabled)');
      (next || root.querySelector('[data-focus="ask"]:not(:disabled)') || root.querySelector('[data-focus="propose"]')).focus();
    } else if (focusKey) {
      // The button pressed is now disabled (no turns left, or every teammate steered).
      (root.querySelector('[data-focus="ask"]:not(:disabled)') || root.querySelector('[data-focus="propose"]')).focus();
    }
  }

  render(started ? 'log' : null);
  return () => root.remove();
}
