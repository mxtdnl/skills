// Fairness scan of the item content (S14; audit E-2, E-4). Development only; not a test file.
//
// scanContent() imports every content module in content/ (not the word list or the creativity
// frequency tables, which students never see), walks every string a student can see, splits it
// into sentences and flags four things for a human reviewer:
//
//   long      a sentence of more than 20 words (audit E-4: plain English for a population with
//             many second-language readers)
//   idiom     an idiom or figurative expression from IDIOMS below
//   culture   a culture-specific reference from CULTURE below: currency, imperial units, national
//             institutions, holidays, sports, named places
//   passive   a possible passive construction (a form of "be" or "get" followed by a past
//             participle). This is a heuristic: it misses some passives and flags some adjectives
//             ("is closed"); every flag needs a human decision
//
// The flags are prompts for review, not findings. Suggested rewrites live in
// tests/fairness-rewrites.mjs and are written into docs/FAIRNESS-REVIEW.md by
// tests/write-fairness-review.mjs (npm run fairness). Nothing here changes an item.

import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CONTENT = join(ROOT, 'content');

/** Files students never see: the word list and the creativity frequency tables. */
const SKIP_FILES = new Set(['wordlist.js', 'aut-norms.js', 'problem-norms.js']);
/** Directories not part of the tool: the developer stub. */
const SKIP_DIRS = new Set(['_example']);
/** Fields that are codes, keys or references, never shown as prose. */
const SKIP_KEYS = new Set(['id', 'status', 'type', 'facet', 'facets', 'key', 'reasonKey', 'reasons', 'genre', 'dimension', 'problem',
  'option', 'valence', 'heldBy', 'url', 'checked', 'domain', 'contested', 'keyed', 'reverse', 'scale', 'code', 'skill', 'task', 'link',
  'practiceTask', 'category', 'categories', 'kinds', 'examples', 'words', 'accent',
  // Reviewer metadata and scoring tables, not shown: CT-T3 source records, CR-T2 frequency tables
  // and their match patterns. Citations (CU-T1 sources) are shown but are titles, not our prose.
  'source', 'method', 'norms', 'match', 'sources', 'objectWords',
  // S16: why a results text is withheld in an evaluation cohort; reviewer metadata, not shown.
  'discloses']);

export const LONG_SENTENCE = 20;

/** Idioms and figurative expressions an L2 reader may not know. Lower case; matched as phrases. */
export const IDIOMS = [
  'pick your brain', 'pick someone\'s brain', 'on the same page', 'touch base', 'ballpark', 'back to square one', 'in the loop', 'out of the loop',
  'loop in', 'hit the ground running', 'low-hanging fruit', 'outside the box', 'ball is in', 'piece of cake', 'break the ice', 'get the hang of',
  'on the fence', 'bite the bullet', 'cut corners', 'extra mile', 'bandwagon', 'keep an eye on', 'out of the bag', 'miss the boat',
  'under the weather', 'call it a day', 'drop the ball', 'ball rolling', 'hot water', 'long story short', 'no-brainer', 'rule of thumb',
  'bottom line', 'up in the air', 'behind the scenes', 'by the book', 'on board', 'step up', 'pull your weight', 'pull their weight',
  'devil\'s advocate', 'push back', 'pushback', 'heads-up', 'heads up', 'take it with a pinch of salt', 'pinch of salt', 'grain of salt',
  'red flag', 'red flags', 'big picture', 'move the needle', 'deep dive', 'circle back', 'game changer', 'game-changer', 'in a nutshell',
  'at the end of the day', 'stay with the', 'go with the flow', 'think on your feet', 'learn the ropes', 'the ropes', 'get to grips',
  'come to grips', 'up to speed', 'on the ball', 'cold feet', 'sit on the fence', 'tip of the iceberg', 'make or break', 'second nature',
  'rocket science', 'reinvent the wheel', 'win-win', 'sweet spot', 'square one', 'wrap up', 'wrap-up', 'kick off', 'kick-off', 'kickoff',
  'ring a bell', 'rings a bell', 'hands-on', 'hands on deck', 'all hands', 'in the dark', 'shed light', 'shed some light', 'by heart',
  'on the spot', 'off the top of', 'speak up', 'speaks up', 'stand out', 'stands out', 'fall through', 'fell through', 'falls through',
  'run into', 'ran into', 'figure out', 'figured out', 'sort out', 'sorted out', 'work out', 'worked out', 'put off', 'carry on', 'go over',
  'went over', 'brush up', 'get across', 'come across', 'comes across', 'bring up', 'brought up', 'point out', 'pointed out', 'take on',
  'took on', 'set out', 'sets out', 'end up', 'ended up', 'ends up', 'look into', 'looked into', 'fill in', 'hand in', 'hand over',
  'follow up', 'follow-up', 'chip in', 'drag on', 'hold off', 'iron out', 'weigh up', 'weighs up', 'talk over', 'cut down', 'pay off',
  'pays off', 'paid off', 'turn out', 'turned out', 'turns out', 'make sense of', 'make up for', 'keep track', 'jump to conclusions',
  'jumping to conclusions', 'on track', 'off track', 'get on with', 'gets on with', 'get round', 'get around to', 'by and large', 'over the moon',
];

/** Culture-specific references. Each entry: [pattern, what it is]. */
export const CULTURE = [
  [/£|\bpounds?\b(?! of)/i, 'currency (UK)'], [/\$|\bdollars?\b/i, 'currency (US and others)'], [/€|\beuros?\b/i, 'currency (euro)'],
  // Units only after a number, so that "bare feet" or the word "stone" on a card are not flagged.
  [/\bmph\b|\bmiles?\b|\d\s*(feet|foot|ft|inch(es)?|in\.|stone|st|ounces?|oz|yards?|gallons?|pints?|lbs?|pounds?)\b|\bfahrenheit\b|°F\b/i, 'imperial unit'],
  [/\bNHS\b|\bGCSEs?\b|\bA-levels?\b|\bSATs?\b|\bGPA\b|\bsixth form\b|\bYear 1[0-3]\b|\bfreshers?\b|\bOfsted\b|\bHMRC\b|\bIRS\b|\bDMV\b/, 'national institution or qualification'],
  [/\bcouncil(lor)?s?\b/i, 'local government (country-specific)'],
  [/\bpubs?\b|\bhigh street\b|\bmotorway\b|\bfortnight\b|\buni\b|\bsemester\b|\bdorm\b|\bcollege\b/i, 'country-specific word'],
  [/\bChristmas\b|\bThanksgiving\b|\bEaster\b|\bRamadan\b|\bEid\b|\bDiwali\b|\bHanukkah\b|\bBlack Friday\b|\bbank holiday\b|\bHalloween\b|\bLunar New Year\b/i, 'holiday'],
  [/\bcricket\b|\bbaseball\b|\bAmerican football\b|\brugby\b|\bsoccer\b|\bfootball\b|\bbasketball\b|\bNFL\b|\bPremier League\b/i, 'sport'],
  [/\bover 18\b|\bover 21\b|\bdrinking age\b|\bvoting age\b/i, 'age rule that differs between countries'],
  [/\b(UK|USA|U\.S\.|US|Britain|British|England|English law|America|American|London|New York|Boston|San Francisco|Dubai|Shanghai|Paris|Europe|European|China|Chinese|India|Indian|Germany|German|France|French|Japan|Japanese)\b/, 'named country, city or region'],
  [/\b(left|right)-hand drive\b|\bdrive on the (left|right)\b|\bzip code\b|\bpostcode\b|\bsocial security\b|\bnational insurance\b/i, 'country-specific practice'],
];

const BE = '(?:am|is|are|was|were|be|been|being|get|gets|got|getting|gotten)';
const IRREGULAR = 'arisen|awoken|beaten|become|begun|bent|bet|bitten|blown|broken|brought|built|burnt|bought|caught|chosen|come|cost|cut|dealt|done|drawn|driven|eaten|fallen|fed|felt|fought|found|forbidden|forgotten|forgiven|frozen|given|gone|grown|hung|heard|hidden|hit|held|hurt|kept|known|laid|led|left|lent|let|lit|lost|made|meant|met|paid|put|read|ridden|rung|risen|run|said|seen|sought|sold|sent|set|shaken|shown|shut|sung|sunk|sat|slept|spoken|spent|spread|stolen|stuck|struck|sworn|swept|taken|taught|torn|told|thought|thrown|understood|woken|worn|won|written';
/** Past participles that are usually adjectives after "be"; not flagged on their own. */
const ADJECTIVAL = new Set(['interested', 'tired', 'worried', 'married', 'used', 'supposed', 'excited', 'bored', 'surprised', 'pleased', 'satisfied',
  'confused', 'concerned', 'involved', 'qualified', 'prepared', 'related', 'scared', 'shocked', 'disappointed', 'embarrassed', 'annoyed',
  'amazed', 'relaxed', 'stressed', 'determined', 'convinced', 'experienced', 'skilled', 'talented', 'complicated', 'detailed', 'balanced',
  'limited', 'crowded', 'closed', 'finished', 'done', 'gone', 'open', 'unexpected', 'unclear', 'needed', 'red', 'bed', 'shed', 'hundred', 'sacred',
  'naked', 'wicked', 'aged', 'beloved', 'learned', 'blessed', 'ragged', 'rugged', 'wretched', 'jagged']);
const PASSIVE = new RegExp(`\\b${BE}\\s+(?:(?:not|never|also|still|often|usually|always|only|already|then|now|just|easily|clearly|widely|rarely|\\w+ly)\\s+)?((?:\\w+ed)|${IRREGULAR})\\b(?:\\s+by\\b)?`, 'gi');

/** Split prose into sentences (full stop, question mark or exclamation mark, then a space and a capital or a quote). */
export function sentences(text) {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?]["'\u201d]?)\s+(?=["'\u201c(]?[A-Z0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export const wordCount = (s) => (s.match(/[A-Za-z0-9\u00c0-\u024f'’%£$€-]+(?:[.,:][0-9]+)*/g) || []).filter((w) => /[A-Za-z0-9]/.test(w)).length;

/** The flags on one sentence. */
export function flagsFor(sentence) {
  const flags = [];
  const n = wordCount(sentence);
  if (n > LONG_SENTENCE) flags.push({ kind: 'long', detail: `${n} words` });
  const lower = ` ${sentence.toLowerCase().replace(/[“”"]/g, '').replace(/[’]/g, '\'')} `;
  for (const idiom of IDIOMS) {
    const re = new RegExp(`[^a-z]${idiom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')}[^a-z]`);
    if (re.test(lower)) flags.push({ kind: 'idiom', detail: idiom });
  }
  for (const [re, what] of CULTURE) {
    const m = sentence.match(re);
    if (m) flags.push({ kind: 'culture', detail: `${what}: "${m[0]}"` });
  }
  for (const m of sentence.matchAll(PASSIVE)) {
    const participle = m[1].toLowerCase();
    if (ADJECTIVAL.has(participle) && !/\sby$/.test(m[0])) continue;
    flags.push({ kind: 'passive', detail: `"${m[0]}"` });
  }
  // One flag per kind and detail.
  const seen = new Set();
  return flags.filter((f) => { const k = `${f.kind}|${f.detail}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

function files() {
  const out = [];
  for (const dir of readdirSync(CONTENT).sort()) {
    if (SKIP_DIRS.has(dir)) continue;
    for (const f of readdirSync(join(CONTENT, dir)).sort()) {
      if (f.endsWith('.js') && !SKIP_FILES.has(f)) out.push(join(CONTENT, dir, f));
    }
  }
  return out;
}

/** Walk a value, yielding [path, string] for every prose string. */
function* strings(value, path) {
  if (typeof value === 'string') {
    if (/\s/.test(value.trim()) && !/^https?:/.test(value)) yield [path, value];
    return;
  }
  if (Array.isArray(value)) {
    for (const [i, v] of value.entries()) yield* strings(v, `${path}[${i}]`);
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (SKIP_KEYS.has(k)) continue;
      yield* strings(v, path ? `${path}.${k}` : k);
    }
  }
}

/**
 * Communication stimulus text whose flaw is the point of the item (CM-T1 versions, CM-T2
 * passages, CM-T3 originals). A reviewer must not "fix" these without the item's author: a CM-T1
 * pair must still differ on one dimension only, and a CM-T2 passage must keep one problem sentence.
 */
export function stimulusNote(file, item, path) {
  if (file.endsWith('cm-t1.js') && /^versions\[\d\]$/.test(path)) {
    const i = Number(path.match(/\d/)[0]);
    return i === item.key
      ? 'CM-T1 clearer version: any change must be made to both versions, so that they still differ on one dimension only'
      : `CM-T1 less clear version (dimension: ${item.dimension}): the flaw in this dimension is deliberate; other changes must be made to both versions`;
  }
  if (file.endsWith('cm-t2.js') && /^sentences\[\d\]$/.test(path)) {
    const i = Number(path.match(/\d/)[0]);
    return i === item.key
      ? `CM-T2 problem sentence (problem: ${item.problem}): the problem is deliberate; keep it`
      : 'CM-T2 passage sentence: must stay free of any of the five kinds of problem';
  }
  if (file.endsWith('cm-t3.js') && /^passage$/.test(path)) {
    return 'CM-T3 original to be rewritten: its problems are deliberate; keep them';
  }
  return null;
}

/**
 * Every flagged sentence in the content files.
 * @returns {Promise<{ file: string, item: string, path: string, n: number, sentence: string, flags: object[], stimulus: string | null, key: string }[]>}
 */
export async function scanContent() {
  const out = [];
  for (const file of files()) {
    const rel = relative(ROOT, file).split('\\').join('/');
    const mod = await import(pathToFileURL(file).href);
    const visited = new Set(); // the same item can be exported twice (self-report sets and forms, D-1)
    for (const [exportName, value] of Object.entries(mod)) {
      const list = Array.isArray(value) ? value : [value];
      for (const [i, entry] of list.entries()) {
        if (entry && typeof entry === 'object') { if (visited.has(entry)) continue; visited.add(entry); }
        const itemId = entry && typeof entry === 'object' && typeof entry.id === 'string' ? entry.id : `${exportName}${Array.isArray(value) ? `[${i}]` : ''}`;
        for (const [path, text] of strings(entry, '')) {
          const stimulus = entry && typeof entry === 'object' ? stimulusNote(rel, entry, path) : null;
          for (const [n, s] of sentences(text).entries()) {
            const flags = flagsFor(s);
            if (flags.length) out.push({ file: rel, item: itemId, path: path || '(text)', n, sentence: s, flags, stimulus, key: `${itemId}|${path || '(text)'}|${n}` });
          }
        }
      }
    }
  }
  return out;
}

/** Counts of prose strings and sentences scanned, for the report header. */
export async function scanTotals() {
  let strs = 0;
  let sents = 0;
  for (const file of files()) {
    const mod = await import(pathToFileURL(file).href);
    const visited = new Set();
    for (const value of Object.values(mod)) {
      for (const entry of Array.isArray(value) ? value : [value]) {
        if (entry && typeof entry === 'object') { if (visited.has(entry)) continue; visited.add(entry); }
        for (const [, text] of strings(entry, '')) { strs += 1; sents += sentences(text).length; }
      }
    }
  }
  return { files: files().length, strings: strs, sentences: sents };
}
