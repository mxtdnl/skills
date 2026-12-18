// The idea-list task used by CR-T1 Alternate uses and CR-T2 Problem finding: one item per sitting,
// the object or situation, a 3-minute timer and a text box, one idea per line, with a live count.
// The timer, text box and saving are the shared timed list (src/skills/common/timed-list.js; moved
// there in S10a, unchanged). This module supplies the creativity words and the practice feedback:
// how each line was read, the kinds of idea used and kinds not yet tried.
//
// Response (src/skills/creativity/ideas-score.js): { lines: string[], final: boolean,
// elapsedMs: number }. Assessment mode gives no feedback.

import { WITHHELD, shown } from '../../../content/common/withheld.js';
import { timedListTask, LIMIT_MS, EXTEND_OFFER_MS, EXTEND_MS } from '../common/timed-list.js';
import { analyse, indicators, linesOf } from './ideas-score.js';

export { LIMIT_MS, EXTEND_OFFER_MS, EXTEND_MS };

const RULE = 'Write each idea on its own line, in at least two words. Press Enter to start a new line.';
const HINT = 'One idea per line, in at least two words.';

const TEXT = {
  uses: (item) => ({
    task: 'Alternate uses',
    prompt: `How many different uses can you think of for ${item.object}?`,
    lede: 'Ordinary uses count, but try to find unusual ones too. Any use is fine as long as it could really work.',
    rule: RULE,
    example: 'For example, for a sock you might write "polish shoes" or "a puppet for a child".',
    label: 'Your uses, one per line',
    hint: HINT,
    noun: ['use', 'uses'],
  }),
  problems: (item) => ({
    task: 'Problem finding',
    prompt: `What problems might a student face when ${item.situation}?`,
    lede: 'List as many different problems as you can: big and small, obvious and less obvious, including problems that could follow from other problems.',
    rule: RULE,
    example: 'For example, for a student moving to a new city you might write "not knowing anyone" or "finding a doctor".',
    label: 'Your problems, one per line',
    hint: HINT,
    noun: ['problem', 'problems'],
  }),
};

const REASON = {
  'non-words': 'Not counted: most of the words were not recognised as English words.',
  'too-short': 'Not counted: write the idea in at least two words.',
  duplicate: 'Not counted: the same idea as an earlier line.',
};

function feedback({ lines, item, words, make, doc, ctx }) {
  const results = analyse(linesOf({ lines }), item);
  const s = indicators(results, item);
  const label = new Map(item.categories.map((c) => [c.id, c.label]));
  const used = item.categories.filter((c) => results.some((r) => r.category === c.id));
  const unused = ctx.rngFor(`${item.id}:hints`).shuffle(item.categories.filter((c) => !used.includes(c)));

  const box = make('div', 'card card-top task-summary task-ideas-feedback');
  box.append(make('h2', null, `Your ${words.noun[1]}`));
  // Evaluation cohort (S16, D-69): which lines counted, but no kinds of idea (used or not tried),
  // no rare-idea tags and no count of kinds, which coach the flexibility and originality scores.
  if (ctx.withholdRules) return withheldFeedback({ results, s, words, make, box });
  box.append(make('p', null, results.length === 0
    ? `You did not write any ${words.noun[1]} this time.`
    : `You wrote ${results.length} ${results.length === 1 ? 'line' : 'lines'}. ${s.fluency} ${s.fluency === 1 ? 'counts as a different idea' : 'count as different ideas'}, in ${s.flexibility} of the ${item.categories.length} kinds of ${words.noun[0]} this practice looks for.`));

  if (results.length) {
    const list = make('ol', 'idea-list');
    for (const r of results) {
      const li = make('li', `idea-line ${r.status === 'valid' ? 'counted' : 'not-counted'}`);
      li.append(make('span', 'idea-text', r.text));
      if (r.status === 'valid') {
        const tag = make('span', r.category ? 'tag accent' : 'tag', r.category ? label.get(r.category) : 'Kind not recognised');
        li.append(tag);
        if (r.points === 2 && r.entry) li.append(make('span', 'tag', 'Few give this'));
      } else {
        li.append(make('span', 'idea-reason small', REASON[r.status]));
      }
      list.append(li);
    }
    box.append(list);
  }

  if (used.length) {
    box.append(make('h3', 'task-ideas-subhead', 'Kinds of idea you used'));
    const tags = make('p', 'tag-row');
    for (const c of used) tags.append(make('span', 'tag accent', c.label));
    box.append(tags);
  }
  if (unused.length) {
    box.append(make('h3', 'task-ideas-subhead', 'Kinds you have not tried yet'));
    const ul = make('ul', 'task-reasons');
    for (const c of unused.slice(0, 3)) {
      const li = make('li');
      li.append(make('strong', null, `${c.label}. `), doc.createTextNode(c.hint || ''));
      ul.append(li);
    }
    box.append(ul);
    if (unused.length > 3) box.append(make('p', 'small quiet', `There are ${unused.length - 3} more kinds you did not use. Next time, when ideas run out, try looking at the ${item.kind === 'uses' ? 'object' : 'situation'} from a different angle.`));
  }
  box.append(make('p', 'small quiet', 'This is practice: it is not stored as a result. Which ideas are rare is estimated by the authors for now, not yet measured from students\' answers.'));
  return box;
}

function withheldFeedback({ results, s, words, make, box }) {
  box.append(make('p', null, results.length === 0
    ? `You did not write any ${words.noun[1]} this time.`
    : `You wrote ${results.length} ${results.length === 1 ? 'line' : 'lines'}. ${s.fluency} ${s.fluency === 1 ? 'counts as a different idea' : 'count as different ideas'}.`));
  if (results.length) {
    const list = make('ol', 'idea-list');
    for (const r of results) {
      const li = make('li', `idea-line ${r.status === 'valid' ? 'counted' : 'not-counted'}`);
      li.append(make('span', 'idea-text', r.text));
      if (r.status !== 'valid') li.append(make('span', 'idea-reason small', REASON[r.status]));
      list.append(li);
    }
    box.append(list);
  }
  box.append(make('p', null, shown(WITHHELD.practice)), make('p', 'small quiet', 'This is practice: it is not stored as a result.'));
  return box;
}

export const mount = timedListTask({ className: 'task-ideas-creativity', text: (item) => TEXT[item.kind](item), feedback });
