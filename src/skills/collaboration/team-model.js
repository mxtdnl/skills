// CO-T2 hidden-profile team task: the scripted teammates, the case validator and the scores
// (docs/SCORING.md, Collaboration tasks; scoringVersion 1.5.0-draft; turn limit, repeats and
// steering since 1.11.0-draft, S21). Pure functions, shared by the task component (team.js) and
// scoring, so the screen and the score always agree.
//
// The teammates are scripted, and the task says so (audit F-1). Their behaviour is fixed:
//   - Each opens with one line about the common facts (content/collaboration/co-t2.js).
//   - Asked about an option, a teammate tells the next fact they alone hold about that option, in
//     content order, or says they know nothing more about it. They never volunteer such a fact.
//   - When the student proposes an option, the team accepts it only if it is the single best
//     option on the facts discussed so far (the common facts, the facts the student has shared and
//     the facts teammates have told). Otherwise a teammate names the option that looks stronger on
//     those facts, or says that two options look equal. Nothing they say reveals an unshared fact.
// Facts count +1 (advantage) or -1 (disadvantage), with equal weights (D-39).
//
// Reused from the owner's hidden-profile-paradigm repository (index.html), rewritten for this
// codebase: the case shape (options with facts that carry a valence and the members who hold
// them), the net-valence scoring of options, and the hidden-profile checks in validateCase (unique
// best on all the facts, the best not preferred on any member's own facts, equal numbers of facts
// per member, most decision-critical facts unshared). Its multiplayer code, bot preference models,
// random choices and metrics were not reused: here the teammates are deterministic, so a resumed
// task replays exactly.
//
// Responses (src/skills/collaboration/team.js), one per action, in order, all with the case's
// item ID:
//   { kind: 'start', rules, turnLimit, repeatRate, seed }  S21: recorded when the discussion
//                                        starts; the rules the case was played under (below)
//   { kind: 'share', fact }              the student shares one of their facts
//   { kind: 'ask', teammate, option }    the student asks a teammate about an option
//   { kind: 'steer', teammate }          S21: the student asks a teammate to tell only new facts
//   { kind: 'propose', option }          the student proposes a decision
//   { kind: 'finish' }                   the student ends without a team decision
// Actions after a decision (or a finish) are ignored.
//
// Rules 2 (S21, audit/PSYCHOMETRIC-REVIEW.md 3.1), for a case whose first response is a valid
// start response. Before S21 there was no start response, and such a case replays under rules 1
// exactly as before (no turn limit, no repeats, steering ignored), so its scores are unchanged.
//   - Turn limit. Sharing, asking and steering each use one turn; at most turnLimit turns per case
//     (shown to the student). Further shares, questions and steers are ignored. Proposing and
//     finishing use no turn, so the team can always still decide.
//   - Repeats. Asked about an option, a teammate who has not been steered sometimes repeats a
//     common fact about that option that nobody has said aloud yet, instead of answering: with
//     probability repeatRate, drawn from the case's seed, the teammate, the option and how often
//     that pair has been asked before (seedFromString, mulberry32). The draw is deterministic, so
//     a replay of the stored actions gives the same discussion.
//   - Steering. After { kind: 'steer', teammate } that teammate never repeats a common fact again
//     in the case. Steering a teammate twice does nothing and uses no turn.
// turnLimit, repeatRate and seed are stored in the start response, so a later change to TEAM_RULES
// (the values are placeholders until the pilot, D-92, D-93) never changes how a stored case replays.

import { multiStimulusScore } from '../common/stimuli.js';
import { createRng, seedFromString } from '../../core/rng.js';

/**
 * The rules a new case is played under (S21). PLACEHOLDER: turn limits and the repeat rate are
 * provisional, to be set from the pilot (docs/OPEN-DECISIONS.md D-92, D-93). An assessment case
 * has three teammates and three options (9 teammate-option pairs), so 8 turns cannot cover them
 * all, even without sharing; the practice case has two teammates (6 pairs) and 5 turns.
 */
export const TEAM_RULES = Object.freeze({
  status: 'PLACEHOLDER: turn limits and repeat rate to be set from the pilot (D-92, D-93)',
  rules: 2,
  turnLimit: 8,
  practiceTurnLimit: 5,
  repeatRate: 0.5,
});

/**
 * The start response of a new case (S21): the rules it is played under.
 * @param {'assessment' | 'practice'} mode
 * @param {number} seed  a uint32 drawn from the sitting's seed (team.js: ctx.rngFor)
 */
export const startResponse = (mode, seed) => ({
  kind: 'start',
  rules: TEAM_RULES.rules,
  turnLimit: mode === 'practice' ? TEAM_RULES.practiceTurnLimit : TEAM_RULES.turnLimit,
  repeatRate: TEAM_RULES.repeatRate,
  seed: seed >>> 0,
});

const validStart = (x) => x && x.kind === 'start' && x.rules === 2 && Number.isInteger(x.turnLimit) && x.turnLimit > 0
  && typeof x.repeatRate === 'number' && x.repeatRate >= 0 && x.repeatRate <= 1 && Number.isInteger(x.seed) && x.seed >= 0;

/** Whether a teammate repeats a common fact on the k-th question (from 0) about an option. */
export function repeatDraw(seed, teammate, option, k, repeatRate) {
  return createRng(seedFromString(`${seed}:${teammate}:${option}:${k}`)).next() < repeatRate;
}

export const YOU = 'you';
export const COMMON = 'all';

export const memberIds = (item) => [YOU, ...item.teammates.map((t) => t.id)];
export const isCommon = (f) => f.heldBy === COMMON;
export const ownUnshared = (item) => item.facts.filter((f) => f.heldBy === YOU);
export const teammateUnshared = (item) => item.facts.filter((f) => !isCommon(f) && f.heldBy !== YOU);
/** The facts a member holds: the common facts and their own. */
export const factsOf = (item, member) => item.facts.filter((f) => isCommon(f) || f.heldBy === member);

/** Net valence per option over a set of facts. */
export function netScores(item, facts) {
  const s = Object.fromEntries(item.options.map((o) => [o.id, 0]));
  for (const f of facts) s[f.option] += f.valence;
  return s;
}

/** Option IDs with the highest score (more than one on a tie), in content order. */
export function leaders(item, scores) {
  const top = Math.max(...item.options.map((o) => scores[o.id]));
  return item.options.filter((o) => scores[o.id] === top).map((o) => o.id);
}

/** The single best option on all the facts, or null on a tie. */
export function bestOption(item) {
  const l = leaders(item, netScores(item, item.facts));
  return l.length === 1 ? l[0] : null;
}

/**
 * Check that a case is a hidden profile the task can use. Returns a list of problems.
 * @param {object} item
 * @returns {string[]}
 */
export function validateCase(item) {
  const errs = [];
  const at = (msg) => errs.push(`${item.id}: ${msg}`);
  const options = new Set(item.options.map((o) => o.id));
  const members = memberIds(item);
  if (item.options.length !== 3) at('needs three options');
  if (item.teammates.length < 2) at('needs at least two teammates');
  if (new Set(item.facts.map((f) => f.id)).size !== item.facts.length) at('fact IDs must be unique');
  for (const f of item.facts) {
    if (!options.has(f.option)) at(`fact ${f.id}: unknown option ${f.option}`);
    if (f.valence !== 1 && f.valence !== -1) at(`fact ${f.id}: valence must be 1 or -1`);
    if (!isCommon(f) && !members.includes(f.heldBy)) at(`fact ${f.id}: unknown holder ${f.heldBy}`);
  }
  if (errs.length) return errs;
  const best = bestOption(item);
  if (!best) { at('no single best option on all the facts'); return errs; }
  // Hidden profile: on the common facts, and on each member's own facts, another option scores
  // strictly higher than the best one, so nobody can find it without pooling.
  const views = [['the common facts', item.facts.filter(isCommon)], ...members.map((m) => [`${m}'s facts`, factsOf(item, m)])];
  for (const [name, facts] of views) {
    const s = netScores(item, facts);
    if (!item.options.some((o) => o.id !== best && s[o.id] > s[best])) at(`the best option is not beaten on ${name}`);
  }
  // On the common facts plus the student's own, a single wrong option leads: sharing alone,
  // without asking, ends in a wrong team decision.
  const mine = leaders(item, netScores(item, factsOf(item, YOU)));
  if (mine.length !== 1 || mine[0] === best) at('the student\'s own facts must point to a single wrong option');
  const counts = members.map((m) => factsOf(item, m).length);
  if (!counts.every((c) => c === counts[0])) at(`members hold unequal numbers of facts: ${counts.join(', ')}`);
  for (const m of members) if (!item.facts.some((f) => f.heldBy === m)) at(`${m} holds no unshared fact`);
  const critical = item.facts.filter((f) => (f.option === best) === (f.valence === 1));
  const unshared = critical.filter((f) => !isCommon(f)).length;
  if (unshared / critical.length < 0.6) at(`only ${unshared} of ${critical.length} decision-critical facts are unshared (at least 60% needed)`);
  return errs;
}

/**
 * Replay the student's actions against the scripted teammates.
 * @param {object} item  one case
 * @param {{ itemId: string, response: any }[]} itemResponses
 * @returns {{
 *   log: object[], sharedByYou: string[], revealed: string[], asked: string[], questions: number,
 *   proposals: number, decision: string | null, finished: boolean, discussed: Set<string>,
 *   rules: 1 | 2, started: boolean, turnLimit: number | null, turnsUsed: number,
 *   turnsLeft: number | null, steered: string[], repeated: string[]
 * }}
 */
export function replay(item, itemResponses) {
  const facts = new Map(item.facts.map((f) => [f.id, f]));
  const options = new Set(item.options.map((o) => o.id));
  const mates = new Set(item.teammates.map((t) => t.id));
  const discussed = new Set(item.facts.filter(isCommon).map((f) => f.id));
  const state = {
    log: [], sharedByYou: [], revealed: [], asked: [], questions: 0, proposals: 0, decision: null, finished: false, discussed,
    rules: 1, started: false, turnLimit: null, turnsUsed: 0, turnsLeft: null, steered: [], repeated: [],
  };
  // Rules 2: common facts said aloud (shared or repeated), questions per pair, the rule values.
  const said = new Set();
  const askedTimes = new Map();
  let rules = null;
  let acted = false;
  const turnFree = () => !rules || state.turnsUsed < rules.turnLimit;
  const useTurn = () => { if (rules) { state.turnsUsed += 1; state.turnsLeft = rules.turnLimit - state.turnsUsed; } };
  for (const t of item.teammates) state.log.push({ who: t.id, kind: 'opening' });
  for (const r of itemResponses || []) {
    if (state.finished) break;
    if (!r || r.itemId !== item.id || !r.response || typeof r.response !== 'object') continue;
    const x = r.response;
    if (x.kind === 'start') {
      // Only a valid start before any other action sets the rules.
      state.started = true;
      if (!acted && !rules && validStart(x)) {
        rules = { turnLimit: x.turnLimit, repeatRate: x.repeatRate, seed: x.seed };
        state.rules = 2;
        state.turnLimit = x.turnLimit;
        state.turnsLeft = x.turnLimit;
      }
      continue;
    }
    acted = true;
    state.started = true;
    if (x.kind === 'share') {
      const f = facts.get(x.fact);
      if (!f || !(isCommon(f) || f.heldBy === YOU) || state.sharedByYou.includes(f.id) || !turnFree()) continue;
      useTurn();
      state.sharedByYou.push(f.id);
      discussed.add(f.id);
      if (isCommon(f)) said.add(f.id);
      state.log.push({ who: YOU, kind: 'share', fact: f.id });
    } else if (x.kind === 'ask') {
      if (!mates.has(x.teammate) || !options.has(x.option) || !turnFree()) continue;
      useTurn();
      state.questions += 1;
      const pair = `${x.teammate}:${x.option}`;
      if (!state.asked.includes(pair)) state.asked.push(pair);
      state.log.push({ who: YOU, kind: 'ask', teammate: x.teammate, option: x.option });
      const k = askedTimes.get(pair) || 0;
      askedTimes.set(pair, k + 1);
      const repeat = rules && !state.steered.includes(x.teammate)
        ? item.facts.find((f) => isCommon(f) && f.option === x.option && !said.has(f.id)) : null;
      if (repeat && repeatDraw(rules.seed, x.teammate, x.option, k, rules.repeatRate)) {
        said.add(repeat.id);
        state.repeated.push(repeat.id);
        state.log.push({ who: x.teammate, kind: 'repeat', fact: repeat.id });
        continue;
      }
      const next = item.facts.find((f) => f.heldBy === x.teammate && f.option === x.option && !discussed.has(f.id));
      if (next) {
        discussed.add(next.id);
        state.revealed.push(next.id);
        state.log.push({ who: x.teammate, kind: 'tell', fact: next.id });
      } else {
        state.log.push({ who: x.teammate, kind: 'nothing', option: x.option });
      }
    } else if (x.kind === 'steer') {
      // Rules 2 only; a teammate already steered is not steered again.
      if (!rules || !mates.has(x.teammate) || state.steered.includes(x.teammate) || !turnFree()) continue;
      useTurn();
      state.steered.push(x.teammate);
      state.log.push({ who: YOU, kind: 'steer', teammate: x.teammate });
      state.log.push({ who: x.teammate, kind: 'steered' });
    } else if (x.kind === 'propose') {
      if (!options.has(x.option)) continue;
      const replier = item.teammates[state.proposals % item.teammates.length].id;
      state.proposals += 1;
      state.log.push({ who: YOU, kind: 'propose', option: x.option });
      const l = leaders(item, netScores(item, [...discussed].map((id) => facts.get(id))));
      if (l.length === 1 && l[0] === x.option) {
        state.decision = x.option;
        state.finished = true;
        state.log.push({ who: replier, kind: 'agree', option: x.option });
      } else if (l.length === 1) {
        state.log.push({ who: replier, kind: 'prefer', option: l[0] });
      } else {
        state.log.push({ who: replier, kind: 'tie', options: l });
      }
    } else if (x.kind === 'finish') {
      state.finished = true;
      state.log.push({ who: YOU, kind: 'finish' });
    }
  }
  return state;
}

/**
 * Scores for one case. Pure.
 *   sharedOwnProportion   the student's unshared facts they shared / their unshared facts
 *   commonShares          common facts the student repeated (everyone already knew them)
 *   questions             questions asked
 *   targetedQuestions     different questions: distinct (teammate, option) pairs asked
 *   elicitedProportion    teammates' unshared facts the student's questions brought out / all of them
 *   pooling               unshared facts discussed (shared or brought out) / all unshared facts
 *   proposals             decisions proposed
 *   decided               1 if the team reached a decision, else 0
 *   decisionCorrect       1 if the team's decision is the best option on all the facts, else 0
 * Since 1.11.0-draft (S21), a case played under rules 2 also has:
 *   turns                 turns used (shares, questions and steers)
 *   turnLimit             the case's turn limit
 *   steers                teammates asked to tell only new facts
 *   repeats               common facts the teammates repeated instead of answering
 * A case from before S21 (rules 1) has exactly the fields it had, so its scores are unchanged.
 * rawScore is decisionCorrect. No field is combined with another (the headline CO1 score is D-36).
 * @param {object} item  one case
 * @param {{ itemId: string, response: any }[]} responses  the case's actions, in order
 */
export function scoreCase(item, responses) {
  const s = replay(item, responses);
  const own = ownUnshared(item);
  const theirs = teammateUnshared(item);
  const sharedOwn = s.sharedByYou.filter((id) => own.some((f) => f.id === id)).length;
  const commonShares = s.sharedByYou.length - sharedOwn;
  const correct = s.decision !== null && s.decision === bestOption(item) ? 1 : 0;
  return {
    rawScore: correct,
    score: {
      sharedOwnProportion: own.length ? sharedOwn / own.length : null,
      commonShares,
      questions: s.questions,
      targetedQuestions: s.asked.length,
      elicitedProportion: theirs.length ? s.revealed.length / theirs.length : null,
      pooling: (sharedOwn + s.revealed.length) / (own.length + theirs.length),
      proposals: s.proposals,
      decided: s.decision !== null ? 1 : 0,
      decisionCorrect: correct,
      ...(s.rules === 2 ? { turns: s.turnsUsed, turnLimit: s.turnLimit, steers: s.steered.length, repeats: s.repeated.length } : {}),
    },
  };
}

/**
 * Scores for one attempt. Pure. From scoringVersion 1.10.0-draft (S20) an assessment form has
 * two cases: each is scored by scoreCase and every field is the mean across the cases, so
 * decisionCorrect is the proportion of cases decided correctly (src/skills/common/stimuli.js). An
 * attempt from before S20 (one case) scores exactly as it did.
 * @param {{ itemResponses: { itemId: string, response: any }[], stimulusOrder?: string[] }} attempt
 * @param {object[]} form
 */
export const score = multiStimulusScore(scoreCase);
