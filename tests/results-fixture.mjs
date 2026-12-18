// A complete set of records for the results tests (S11): one participant who has finished two
// programme sittings (SEP26-1 and SEP26-2E, the end) of all five skills. The score objects have the shape
// each task's score() returns (docs/SCORING.md); the values are invented for testing only and are
// not results of any person. Not a test file (no .test. in the name). Used by
// tests/report.test.mjs and tests/e2e/results.e2e.mjs.

import { SCHEMA_VERSION, APP_VERSION, SCORING_VERSION } from '../src/core/version.js';
import { firstForm, otherForm } from '../src/skills/runner.js';

export const PID = 'P-0000-00000';
export const ORDER = ['collaboration', 'curiosity', 'critical', 'creativity', 'communication'];

// Two windows; the second has different values so the side-by-side view shows both.
const SCORES = {
  1: {
    collaboration: {
      sr: { CO1: 3 + 2 / 3, CO2: 4, CO3: 3 + 1 / 3, skill: 3 + 2 / 3 },
      tasks: {
        'co-t1': { rawScore: null, score: { agreement: null, CO1: null, CO2: null, CO3: null, answered: 10, flatItems: 0, keysReady: 0 } },
        'co-t2': { rawScore: 0, score: { sharedOwnProportion: 2 / 3, commonShares: 1, questions: 5, targetedQuestions: 4, elicitedProportion: 1 / 3, pooling: 0.5, proposals: 2, decided: 1, decisionCorrect: 0 } },
      },
    },
    curiosity: {
      sr: { CU1: 4, CU2: 3 + 2 / 3, CU3: 3 + 1 / 3, skill: 3 + 2 / 3 },
      tasks: {
        'cu-t1': { rawScore: 4, score: { gapTargeting: 4 / 6, gapBaseRate: 6 / 16, gapAdvantage: 4 / 6 - 6 / 16, meanCuriosity: 3.6, meanKnowledge: 2.4, rated: 16, gaps: 6, unlocks: 6, gapUnlocks: 4, tokensUnused: 0 } },
        'cu-t2': { rawScore: 9, score: { questions: 9, explanatory: 4, factual: 5, explanatoryProportion: 4 / 9, entered: 11, nonWords: 0, repetitive: 1, notQuestion: 1, tooShort: 0, duplicates: 0 } },
      },
    },
    critical: {
      sr: { CT1: 3.5, CT2: 4, CT3: 4.5, CT4: 3, skill: 3.75 },
      tasks: {
        'ct-t1': { rawScore: 5, score: { CT1: 0.625, abstract: 0.5, deontic: 0.75 } },
        'ct-t2': { rawScore: 4, score: { CT2: 0.5 } },
        'ct-t3': { rawScore: 6, score: { CT3: 0.79, accuracy: 0.6, meanConfidence: 0.78, overconfidence: 0.18, brier: 0.21, answered: 10, revisionAccuracy: 2 / 3, revisionGain: 0.1, revisionGainNonDiagnostic: -0.05, revisionGainMisleading: -0.1, appropriateNonRevision: 0.75 } },
        'ct-t4': { rawScore: 3, score: { CT4: 0.5 } },
      },
    },
    creativity: {
      sr: { CR1: 4, CR2: 3.5, CR3: 3, CR4: 3.5, skill: 3.5 },
      tasks: {
        'cr-t1': { rawScore: 11, score: { entered: 14, fluency: 11, flexibility: 6, originality: 1.18, uncommon: 4, unlisted: 3, uncategorised: 1, nonWords: 1, tooShort: 1, duplicates: 1, categoriesAvailable: 12 } },
        'cr-t2': { rawScore: 7, score: { entered: 8, fluency: 7, flexibility: 5, originality: 0.86, uncommon: 1, unlisted: 1, uncategorised: 0, nonWords: 0, tooShort: 1, duplicates: 0, categoriesAvailable: 12 } },
      },
    },
    communication: {
      sr: { CM1: 3 + 2 / 3, CM2: 4, CM3: 3, skill: 3 + 5 / 9 },
      tasks: {
        'cm-t1': { rawScore: 13, score: { CM1: 0.625, CM2: 0.5, CM3: 5 / 6, version: 0.8, reason: 0.5 } },
        'cm-t2': { rawScore: 7, score: { CM1: 0.5, CM2: 0.75, CM3: 0.5, sentence: 2 / 3, problem: 0.5 } },
        'cm-t3': { rawScore: null, score: null, coachScorable: true },
      },
    },
  },
};
// Window 2: every proportion a little different (so both columns are visibly distinct).
SCORES[2] = JSON.parse(JSON.stringify(SCORES[1]), (k, v) => (typeof v === 'number' && v > 0 && v < 1 && k !== 'gapBaseRate' ? Math.min(0.95, v + 0.1) : v));

let counter = 0;
const id = (prefix) => `${prefix}-${String(++counter).padStart(16, '0')}`;
const at = (day, minute) => new Date(Date.UTC(2026, 8, day, 9, minute)).toISOString();

/** Every record: participant, ten sittings, their self-reports and task attempts. */
export function resultsRecords() {
  counter = 0;
  const participant = {
    type: 'participant', schemaVersion: SCHEMA_VERSION, id: PID, createdAt: at(1, 0),
    consent: { noticeVersion: 'test', givenAt: at(1, 0), toolUse: true, programmeEvaluation: false, languageBackground: false },
  };
  const sittings = [];
  const selfReports = [];
  const attempts = [];
  for (const window of [1, 2]) {
    const code = `SEP26-${window}${window === 2 ? 'E' : ''}`;
    const formId = window === 1 ? firstForm(PID) : otherForm(firstForm(PID));
    const day = window === 1 ? 10 : 24;
    ORDER.forEach((skillId, position) => {
      const s = {
        type: 'sitting', schemaVersion: SCHEMA_VERSION, id: id('S'), participantId: PID, skillId, mode: 'assessment',
        windowId: `programme:${code}`, programme: { code, window, end: window === 2, skillOrder: ORDER.slice(), position }, formId, seed: 1000 + position,
        appVersion: APP_VERSION, scoringVersion: SCORING_VERSION, startedAt: at(day, position * 10), completedAt: at(day, position * 10 + 9),
      };
      sittings.push(s);
      const v = SCORES[window][skillId];
      const done = at(day, position * 10 + 2);
      selfReports.push({
        type: 'selfReport', schemaVersion: SCHEMA_VERSION, id: id('R'), sittingId: s.id, skillId,
        responses: [], responseScale: 'agreement', score: v.sr, scoringVersion: SCORING_VERSION, status: 'complete',
        startedAt: at(day, position * 10), updatedAt: done, completedAt: done,
      });
      Object.entries(v.tasks).forEach(([taskId, t], i) => {
        const end = at(day, position * 10 + 3 + i);
        attempts.push({
          type: 'taskAttempt', schemaVersion: SCHEMA_VERSION, id: id('A'), sittingId: s.id, skillId, taskId,
          itemResponses: [], rawScore: t.rawScore, score: t.score, scoringVersion: SCORING_VERSION, status: 'complete',
          ...(t.coachScorable !== undefined ? { coachScorable: t.coachScorable } : {}),
          startedAt: done, updatedAt: end, completedAt: end,
        });
      });
    });
  }
  return { participant, sittings, selfReports, attempts };
}

/** The same records as localStorage entries ({ key: JSON }), under the current namespace. */
export function resultsStorage({ windows = [1, 2] } = {}) {
  const r = resultsRecords();
  const keep = new Set(r.sittings.filter((s) => windows.includes(s.programme.window)).map((s) => s.id));
  const out = {};
  const put = (type, rec) => { out[`skills5c:v${SCHEMA_VERSION}:${type}:${rec.id}`] = JSON.stringify(rec); };
  put('participant', r.participant);
  r.sittings.filter((s) => keep.has(s.id)).forEach((s) => put('sitting', s));
  r.selfReports.filter((x) => keep.has(x.sittingId)).forEach((x) => put('selfReport', x));
  r.attempts.filter((x) => keep.has(x.sittingId)).forEach((x) => put('taskAttempt', x));
  return out;
}
