// CU-T2 question generation (docs/CONSTRUCTS.md, CU2): a short situation, 3 minutes, one question
// per line. The timer, text box and saving are the shared timed list
// (src/skills/common/timed-list.js), as in the creativity idea lists. This module supplies the
// words and the practice feedback: how each line was read by the rule set in questions-score.js.
//
// Response: { lines: string[], final: boolean, elapsedMs: number }. Assessment mode gives no
// feedback.

import { WITHHELD, shown } from '../../../content/common/withheld.js';
import { timedListTask } from '../common/timed-list.js';
import { analyse, indicators, linesOf } from './questions-score.js';

const REASON = {
  'non-words': 'Not counted: most of the words were not recognised as English words.',
  repetitive: 'Not counted: the same word is repeated.',
  'not-question': 'Not counted: this does not read as a question. Start with a question word, or end with a question mark.',
  'too-short': 'Not counted: say what you are asking about.',
  duplicate: 'Not counted: the same question as an earlier line.',
};
const TYPE = {
  explanatory: 'Asks why, how or what if',
  factual: 'Asks for a fact',
};

function text(item) {
  return {
    task: `Asking questions: ${item.title}`,
    prompt: 'What questions would you ask to understand this situation?',
    material: item.kind === 'picture' ? `A picture, described in words. ${item.stimulus}` : item.stimulus,
    lede: 'Write as many different questions as you can. Any question about the situation is fine. This is an invented situation, so nobody will answer the questions.',
    rule: 'Write each question on its own line. Press Enter to start a new line.',
    example: 'For example, about a shop that is always empty you might ask "When does it open?" or "Why do people walk past it?"',
    label: 'Your questions, one per line',
    hint: 'One question per line.',
    noun: ['question', 'questions'],
  };
}

function feedback({ lines, item, make, ctx }) {
  const results = analyse(linesOf({ lines }), item);
  const s = indicators(results);
  const box = make('div', 'card card-top task-summary task-ideas-feedback');
  box.append(make('h2', null, 'Your questions'));
  // Evaluation cohort (S16, D-69): which lines counted, but no label of the kind of each question
  // and no explanation of the two kinds, which would teach the first-word rule.
  if (ctx && ctx.withholdRules) {
    box.append(make('p', null, results.length === 0
      ? 'You did not write any questions this time.'
      : `You wrote ${results.length} ${results.length === 1 ? 'line' : 'lines'}. ${s.questions} ${s.questions === 1 ? 'counts as a question' : 'count as different questions'}.`));
    if (results.length) {
      const list = make('ol', 'idea-list');
      for (const r of results) {
        const li = make('li', `idea-line ${r.status === 'scorable' ? 'counted' : 'not-counted'}`);
        li.append(make('span', 'idea-text', r.text));
        if (r.status !== 'scorable') li.append(make('span', 'idea-reason small', REASON[r.status]));
        list.append(li);
      }
      box.append(list);
    }
    box.append(make('p', null, shown(WITHHELD.practice)), make('p', 'small quiet', 'This is practice: it is not stored as a result.'));
    return box;
  }
  box.append(make('p', null, results.length === 0
    ? 'You did not write any questions this time.'
    : `You wrote ${results.length} ${results.length === 1 ? 'line' : 'lines'}. ${s.questions} ${s.questions === 1 ? 'counts as a question' : 'count as different questions'}: ${s.explanatory} ${s.explanatory === 1 ? 'asks' : 'ask'} why, how or what if, and ${s.factual} ${s.factual === 1 ? 'asks' : 'ask'} for a fact.`));
  if (results.length) {
    const list = make('ol', 'idea-list');
    for (const r of results) {
      const li = make('li', `idea-line ${r.status === 'scorable' ? 'counted' : 'not-counted'}`);
      li.append(make('span', 'idea-text', r.text));
      if (r.status === 'scorable') li.append(make('span', r.type === 'explanatory' ? 'tag accent' : 'tag', TYPE[r.type]));
      else li.append(make('span', 'idea-reason small', REASON[r.status]));
      list.append(li);
    }
    box.append(list);
  }
  box.append(make('h3', 'task-ideas-subhead', 'Two kinds of question'));
  const ul = make('ul', 'task-reasons');
  const li1 = make('li');
  li1.append(make('strong', null, 'Questions that ask for a fact. '), make('span', null, 'Who, what, when, where, how many. For example: "When did the second cafe open?" They fill in details.'));
  const li2 = make('li');
  li2.append(make('strong', null, 'Questions that ask why, how or what if. '), make('span', null, 'For example: "Why did lower prices not bring more customers?" or "What would happen if the first cafe opened later?" They look for causes and consequences, and their answers can change how you understand the situation.'));
  ul.append(li1, li2);
  box.append(ul, make('p', null, 'Both kinds are useful. When you meet a new situation, try asking some of each.'));
  box.append(make('p', 'small quiet', 'This is practice: it is not stored as a result. The kind of each question is decided by simple rules about its words, so a rare question may be read wrongly.'));
  return box;
}

export const mount = timedListTask({ className: 'task-questions', text, feedback });
