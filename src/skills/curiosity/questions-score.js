// Scoring for CU-T2 question generation (docs/SCORING.md, Curiosity tasks; scoringVersion
// 1.4.0-draft). A transparent rule set, applied to each written line in turn; every rule is
// listed in docs/SCORING.md. Pure, given the loaded English word list (loadDictionary() in
// src/skills/creativity/text.js, which this module shares with the creativity tasks).
//
// Each line is first checked for being unscorable, in this order:
//   non-words     no letters, or fewer than half of its content words are English words
//   repetitive    one word three or more times in a row ("why why why"), or at least four words of
//                 which no more than 40% are different
//   not-question  no question word among its first four words, no question verb as its first word
//                 (after "and", "so" and similar), and no question mark at the end
//   too-short     no content word: only question words, function words and the rules' own marker
//                 words, as in "Why?" or "Why reason cause effect?"
//   duplicate     the same content words as an earlier scorable question (or an overlap of 80% or
//                 more)
// A scorable question is then classified:
//   explanatory   asks for a cause, reason, mechanism, consequence or alternative: led by "why";
//                 by "how" not followed by a word of quantity ("how many", "how long"); by "what
//                 if"; by "what" followed by a cause verb ("what makes", "what caused"); a modal
//                 followed by "happen" ("what would happen"); or containing a causal or conditional
//                 word anywhere (because, reason, cause, explain, effect, affect, influence,
//                 consequence, if, unless, due to, lead to, result in)
//   factual       every other scorable question: who, what, when, where, which, whose, how many or
//                 how much, and yes-or-no questions without a causal or conditional word
// Reported: the number of scorable questions and the proportion that are explanatory. Nothing is
// weighted or combined.

import { multiStimulusScore } from '../common/stimuli.js';
import { tokenise, knownWords, canonical, WORD_LISTS } from '../creativity/text.js';

export const MAX_LINES = 100;
export const MAX_LINE_LENGTH = 200;
/** The explanatory proportion needs at least this many scorable questions, else it is null. PROVISIONAL. */
export const MIN_QUESTIONS_FOR_PROPORTION = 3;
/** Overlap (Jaccard index of content stems) at or above which two questions are the same. */
export const DUPLICATE_OVERLAP = 0.8;
/** A question word or verb must appear among the first this many words. */
export const LEAD_WINDOW = 4;

const set = (s) => new Set(s.split(/\s+/).filter(Boolean));
export const QUESTION_WORDS = set('why how what who whom whose when where which');
/** Contractions as tokenised ("what's" becomes "whats"). */
const CONTRACTED = new Map([['whats', 'what'], ['hows', 'how'], ['whos', 'who'], ['wheres', 'where'], ['whens', 'when'], ['whys', 'why']]);
/** Verbs that open a yes-or-no question. */
export const QUESTION_VERBS = set('is are am was were do does did can could will would should shall may might must has have had isnt arent wasnt werent dont doesnt didnt cant couldnt wont wouldnt shouldnt hasnt havent');
/** After "how", these ask for an amount or a time, so the question is factual. */
export const QUANTITY_WORDS = set('many much long often old far big large small tall high low soon fast early late frequently');
/** After "what", these ask for a cause. */
export const CAUSE_VERBS = set('makes made make causes caused cause leads led drives drove explains explained');
/** Anywhere in a question, these ask for a cause, consequence or condition. */
export const EXPLAIN_WORDS = set('because why reason reasons cause causes caused causing explain explains explained explanation effect effects affect affects affected influence influences influenced consequence consequences if unless');
/** Two-word phrases with the same role. */
export const EXPLAIN_PHRASES = Object.freeze([['due', 'to'], ['lead', 'to'], ['leads', 'to'], ['led', 'to'], ['result', 'in'], ['results', 'in'], ['resulted', 'in'], ['what', 'if']]);
const MODALS = set('would will could might');
const RULE_WORDS = new Set([...EXPLAIN_WORDS, ...CAUSE_VERBS, ...QUANTITY_WORDS, 'happen', 'happens', 'happened', 'due', 'lead', 'leads', 'result', 'results', 'resulted']);

const STOP = WORD_LISTS.stop;
const FILLER = WORD_LISTS.filler;

/** Words of the stimulus count as known, so a name in it is not a non-word. Cached per item. */
const lexicons = new WeakMap();
function known(item) {
  if (!lexicons.has(item)) lexicons.set(item, knownWords(new Set(tokenise(`${item.title || ''} ${item.stimulus || ''}`))));
  return lexicons.get(item);
}

/**
 * The written lines of a response: strings, trimmed, empty lines dropped, capped.
 * @param {any} response
 * @returns {string[]}
 */
export function linesOf(response) {
  if (!response || !Array.isArray(response.lines)) return [];
  return response.lines
    .filter((l) => typeof l === 'string')
    .map((l) => l.trim().slice(0, MAX_LINE_LENGTH))
    .filter((l) => l.length > 0)
    .slice(0, MAX_LINES);
}

const hasPhrase = (tokens, [a, b]) => tokens.some((t, i) => t === a && tokens[i + 1] === b);

/** Words that may come before the question itself ("And why...", "So is..."). */
const OPENERS = set('and but so then also ok okay well now');

/**
 * Where the question starts: the first question word among the first LEAD_WINDOW words, or else a
 * question verb as the first word (after openers such as "and" or "so"). A verb later in the line
 * ("The cafe is busy") does not make a question. -1 if neither.
 * @param {string[]} tokens
 */
export function leadIndex(tokens) {
  const w = tokens.slice(0, LEAD_WINDOW).findIndex((t) => QUESTION_WORDS.has(t));
  if (w !== -1) return w;
  let i = 0;
  while (i < tokens.length && OPENERS.has(tokens[i])) i += 1;
  return i < tokens.length && QUESTION_VERBS.has(tokens[i]) ? i : -1;
}

/**
 * Classify one scorable question by the rules above.
 * @param {string[]} tokens  normalised tokens, contractions expanded
 * @returns {{ type: 'explanatory' | 'factual', rule: string }}
 */
export function classify(tokens) {
  const at = leadIndex(tokens);
  const lead = at === -1 ? null : tokens[at];
  const next = at === -1 ? null : tokens[at + 1];
  if (lead === 'why') return { type: 'explanatory', rule: 'why' };
  if (lead === 'how') {
    if (next && QUANTITY_WORDS.has(next)) {
      if (tokens.some((t) => EXPLAIN_WORDS.has(t)) || EXPLAIN_PHRASES.some((p) => hasPhrase(tokens, p))) return { type: 'explanatory', rule: 'causal-word' };
      return { type: 'factual', rule: 'how-quantity' };
    }
    return { type: 'explanatory', rule: 'how' };
  }
  if (lead === 'what' && next === 'if') return { type: 'explanatory', rule: 'what-if' };
  if (lead === 'what' && next && CAUSE_VERBS.has(next)) return { type: 'explanatory', rule: 'what-cause' };
  if (tokens.some((t, i) => MODALS.has(t) && tokens.slice(i + 1, i + 4).some((u) => u === 'happen' || u === 'happens'))) return { type: 'explanatory', rule: 'what-would-happen' };
  if (tokens.some((t) => EXPLAIN_WORDS.has(t)) || EXPLAIN_PHRASES.some((p) => hasPhrase(tokens, p))) return { type: 'explanatory', rule: 'causal-word' };
  if (lead && QUESTION_WORDS.has(lead)) return { type: 'factual', rule: `${lead}` };
  return { type: 'factual', rule: 'yes-no' };
}

function sameQuestion(a, b) {
  if (a.length === 0 || b.length === 0) return false;
  const A = new Set(a);
  const B = new Set(b);
  let inter = 0;
  for (const x of A) if (B.has(x)) inter += 1;
  return inter / (A.size + B.size - inter) >= DUPLICATE_OVERLAP;
}

/**
 * @typedef {object} QuestionResult
 * @property {string} text
 * @property {'scorable' | 'non-words' | 'repetitive' | 'not-question' | 'too-short' | 'duplicate'} status
 * @property {'explanatory' | 'factual' | null} type
 * @property {string | null} rule   which classification rule decided the type
 * @property {number | null} duplicateOf
 */

/**
 * Apply the rule set to every line. Pure, given the loaded dictionary.
 * @param {string[]} lines  from linesOf()
 * @param {object} item     a CU-T2 item (its stimulus words count as known)
 * @returns {QuestionResult[]}
 */
export function analyse(lines, item) {
  const isKnown = known(item);
  const out = [];
  const kept = [];
  lines.forEach((line, index) => {
    const text = String(line).trim();
    const tokens = tokenise(text).map((t) => CONTRACTED.get(t) || t);
    const base = { text, type: null, rule: null, duplicateOf: null };
    const content = tokens.filter((t) => !STOP.has(t) && !FILLER.has(t) && !QUESTION_WORDS.has(t) && !QUESTION_VERBS.has(t) && !/^\d+$/.test(t));
    const recognised = content.filter((t) => isKnown(t) || isKnown(canonical(t, isKnown)));
    if (!/[a-z]/i.test(text) || tokens.length === 0 || (content.length > 0 && recognised.length / content.length < 0.5)) { out.push({ ...base, status: 'non-words' }); return; }
    const run = tokens.some((t, i) => i >= 2 && t === tokens[i - 1] && t === tokens[i - 2]);
    if (run || (tokens.length >= 4 && new Set(tokens).size / tokens.length <= 0.4)) { out.push({ ...base, status: 'repetitive' }); return; }
    if (leadIndex(tokens) === -1 && !/\?\s*$/.test(text)) { out.push({ ...base, status: 'not-question' }); return; }
    // The marker words of the rules themselves ("reason", "cause", "many") do not count, so a line
    // made only of them ("Why reason cause effect?") says nothing about the situation.
    const meaningful = recognised.filter((t) => !RULE_WORDS.has(t));
    if (meaningful.length === 0) { out.push({ ...base, status: 'too-short' }); return; }
    const stems = [...new Set(meaningful.map((t) => canonical(t, isKnown)))];
    const earlier = kept.find((k) => sameQuestion(k.stems, stems));
    if (earlier) { out.push({ ...base, status: 'duplicate', duplicateOf: earlier.index }); return; }
    kept.push({ index, stems });
    const c = classify(tokens);
    out.push({ ...base, status: 'scorable', type: c.type, rule: c.rule });
  });
  return out;
}

/** Indicators from analysed lines. */
export function indicators(results) {
  const ok = results.filter((r) => r.status === 'scorable');
  const explanatory = ok.filter((r) => r.type === 'explanatory').length;
  const count = (status) => results.filter((r) => r.status === status).length;
  return {
    entered: results.length,
    questions: ok.length,
    explanatory,
    factual: ok.length - explanatory,
    explanatoryProportion: ok.length >= MIN_QUESTIONS_FOR_PROPORTION ? explanatory / ok.length : null,
    nonWords: count('non-words'),
    repetitive: count('repetitive'),
    notQuestion: count('not-question'),
    tooShort: count('too-short'),
    duplicates: count('duplicate'),
  };
}

/** The item a response belongs to, and its latest lines (as creativity's latestFor). */
export function latestFor(responses, form) {
  const ids = new Set(form.map((it) => it.id));
  let last = null;
  for (const r of responses || []) if (ids.has(r.itemId) && r.response && Array.isArray(r.response.lines)) last = r;
  const item = last ? form.find((it) => it.id === last.itemId) : form[0];
  return { item, lines: last ? linesOf(last.response) : [] };
}

/** A response that holds lines (a draft or the final list). */
const hasLines = (response) => Boolean(response && Array.isArray(response.lines));

/** One stimulus: its latest lines, analysed and turned into indicators. Pure. */
export function scoreStimulus(item, responses) {
  const last = [...responses].reverse().find((r) => hasLines(r.response));
  const s = indicators(analyse(last ? linesOf(last.response) : [], item));
  return { rawScore: s.questions, score: s };
}

/**
 * Pure: depends only on the attempt's responses, the form's items and the word list. From
 * scoringVersion 1.10.0-draft (S20) each situation is scored on its own and the score is the mean
 * of every field across the situations (src/skills/common/stimuli.js); an attempt from before S20
 * scores exactly as it did.
 * @param {{ itemResponses: { itemId: string, response: any }[], stimulusOrder?: string[] }} attempt
 * @param {object[]} form
 * @returns {{ rawScore: number, score: Object<string, number | null>, stimulusScores?: object[] }}
 */
export const score = multiStimulusScore(scoreStimulus, { counts: hasLines });
