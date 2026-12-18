// Practice exposure in the pilot analysis (S16, D-69 option b, decided by the owner 2026-12-18).
//
// sittings.csv carries, for every programme sitting, the practice task attempts made in the
// student's browser before it (src/report/export.js practiceColumns, a snapshot taken when the
// sitting was created). Two analyses use it:
//
// 1. Exposure by task (practiceByTask): for each task with a practice step, at the first and the
//    second window, the number of participants with a record, with none recorded (sittings
//    migrated from schema 6), the mean and median attempts, the share with any attempt and the
//    median active minutes; and the attempts made between the two windows (second snapshot minus
//    first; cumulative counts, so never negative unless the browser data was lost, which is
//    counted and the participant left out).
//
// 2. Start-to-end change with practice as a covariate (practiceAdjustedChange), per measure, for
//    the participants with both windows on different forms and a practice record at both:
//      change_i = b0 + b1 * order_i + b2 * practice_i + e_i      (ordinary least squares)
//    change = score at the second window minus score at the first; order = +0.5 for B then A and
//    -0.5 for A then B, so b0 is the mean change at zero practice with the two form orders
//    weighted equally, and b1 is the difference between orders (twice the form difference, with
//    the sign of B minus A, when there is no true change). practice = attempts between the two
//    windows on the measure's task; for a self-report measure, on every task of the skill (the
//    self-report has no practice of its own). Intervals use the t distribution on n - 3 degrees
//    of freedom. b2 estimates how much change goes with each practice attempt; it is an
//    association, not the effect of practice, because students choose how much to practise.
//    When practice does not vary in the sample, b2 cannot be estimated and the model is fitted
//    without it (the result says so). Fewer than 4 participants: no model.
import { mean, median } from '../../src/stats/descriptive.js';
import { studentTQuantile } from '../../src/stats/distributions.js';
import { invert } from './omega.js';

const ok = (x) => typeof x === 'number' && Number.isFinite(x);

/**
 * Ordinary least squares with a t interval per coefficient.
 * @param {number[][]} X  rows of predictors, the first column 1 for the intercept
 * @param {number[]} y
 * @param {number} [level=0.95]
 * @returns {{ coef: number[], se: number[], ci: { lo: number, hi: number }[], df: number, sigma: number } | null}
 *   null when X'X is singular or there are no residual degrees of freedom
 */
export function ols(X, y, level = 0.95) {
  const n = y.length;
  const k = X[0] ? X[0].length : 0;
  const df = n - k;
  if (!k || df < 1) return null;
  const xtx = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => X.reduce((t, row) => t + row[i] * row[j], 0)));
  const inv = invert(xtx);
  if (!inv) return null;
  const xty = Array.from({ length: k }, (_, i) => X.reduce((t, row, r) => t + row[i] * y[r], 0));
  const coef = inv.map((row) => row.reduce((t, v, j) => t + v * xty[j], 0));
  const rss = y.reduce((t, v, r) => t + (v - X[r].reduce((s, x, j) => s + x * coef[j], 0)) ** 2, 0);
  const sigma2 = rss / df;
  const se = inv.map((row, i) => Math.sqrt(Math.max(0, sigma2 * row[i])));
  const tq = studentTQuantile(1 - (1 - level) / 2, df);
  return { coef, se, ci: coef.map((c, i) => ({ lo: c - tq * se[i], hi: c + tq * se[i] })), df, sigma: Math.sqrt(sigma2) };
}

/** Attempts (and active ms) on the task, or on every task when taskId is null. Null when not recorded. */
export function exposureOf(practice, taskId) {
  if (!practice || !practice.recorded) return null;
  const tasks = taskId === null ? practice.tasks : practice.tasks.filter((t) => t.taskId === taskId);
  if (!tasks.length) return null;
  return {
    attempts: tasks.reduce((t, x) => t + x.attempts, 0),
    activeMs: tasks.every((x) => ok(x.activeMs)) ? tasks.reduce((t, x) => t + x.activeMs, 0) : null,
  };
}

/**
 * @param {{ order: 'AB' | 'BA', change: number, practice: number }[]} people
 * @param {{ level?: number }} [opts]
 */
export function practiceAdjustedChange(people, { level = 0.95 } = {}) {
  const rows = people.filter((p) => ok(p.change) && ok(p.practice) && (p.order === 'AB' || p.order === 'BA'));
  const n = rows.length;
  const base = { n, meanPractice: n ? mean(rows.map((r) => r.practice)) : null, anyPractice: rows.filter((r) => r.practice > 0).length, rawMeanChange: n ? mean(rows.map((r) => r.change)) : null };
  if (n < 4) return { ...base, model: null, reason: 'fewer than 4 participants' };
  const order = (r) => (r.order === 'BA' ? 0.5 : -0.5);
  const y = rows.map((r) => r.change);
  const varies = new Set(rows.map((r) => r.practice)).size > 1;
  const bothOrders = new Set(rows.map((r) => r.order)).size > 1;
  const X = rows.map((r) => [1, ...(bothOrders ? [order(r)] : []), ...(varies ? [r.practice] : [])]);
  const fit = ols(X, y, level);
  if (!fit) return { ...base, model: null, reason: 'the model could not be fitted' };
  const term = (i) => ({ estimate: fit.coef[i], se: fit.se[i], ci: fit.ci[i] });
  return {
    ...base,
    level,
    model: {
      df: fit.df,
      intercept: term(0),
      order: bothOrders ? term(1) : null,
      practice: varies ? term(bothOrders ? 2 : 1) : null,
    },
    reason: varies ? (bothOrders ? null : 'only one form order: order not in the model') : 'practice does not vary: covariate not estimable',
  };
}

/**
 * Practice exposure by task, at the first and second windows and between them.
 * @param {object} data  loadPilot() result; each sitting has `practice` (read.js)
 * @param {{ windows: { first: number, second: number } }} config
 */
export function practiceByTask(data, config) {
  const { first, second } = config.windows;
  const per = new Map(); // `${skillId}|${taskId}` -> { skillId, taskId, first: [], second: [], between: [], notRecorded: {first, second}, lost }
  const byPerson = new Map();
  for (const s of data.sittings.values()) {
    if (s.window !== first && s.window !== second) continue;
    const key = `${s.participantId}|${s.skillId}`;
    if (!byPerson.has(key)) byPerson.set(key, {});
    const slot = byPerson.get(key);
    if (!slot[s.window]) slot[s.window] = s;
  }
  const entry = (skillId, taskId) => {
    const k = `${skillId}|${taskId}`;
    if (!per.has(k)) per.set(k, { skillId, taskId, [first]: [], [second]: [], between: [], notRecorded: { [first]: 0, [second]: 0 }, lost: 0 });
    return per.get(k);
  };
  for (const slot of byPerson.values()) {
    for (const w of [first, second]) {
      const s = slot[w];
      if (!s) continue;
      if (!s.practice || !s.practice.recorded) continue;
      for (const t of s.practice.tasks) entry(s.skillId, t.taskId)[w].push(t);
    }
    const a = slot[first];
    const b = slot[second];
    if (a && b && a.practice && a.practice.recorded && b.practice && b.practice.recorded) {
      for (const t of b.practice.tasks) {
        const before = a.practice.tasks.find((x) => x.taskId === t.taskId);
        if (!before) continue;
        const d = t.attempts - before.attempts;
        if (d < 0) entry(b.skillId, t.taskId).lost += 1;
        else entry(b.skillId, t.taskId).between.push(d);
      }
    }
  }
  // Sittings with no record (migrated): counted per skill and window, against every task seen.
  for (const slot of byPerson.values()) {
    for (const w of [first, second]) {
      const s = slot[w];
      if (s && (!s.practice || !s.practice.recorded)) for (const e of per.values()) if (e.skillId === s.skillId) e.notRecorded[w] += 1;
    }
  }
  const summary = (list) => {
    const att = list.map((t) => t.attempts);
    const mins = list.map((t) => t.activeMs).filter(ok).map((ms) => ms / 60000);
    return {
      n: list.length,
      meanAttempts: att.length ? mean(att) : null,
      medianAttempts: att.length ? median(att) : null,
      anyShare: att.length ? att.filter((x) => x > 0).length / att.length : null,
      medianMinutes: mins.length ? median(mins) : null,
    };
  };
  return [...per.values()].map((e) => ({
    skillId: e.skillId,
    taskId: e.taskId,
    first: { ...summary(e[first]), notRecorded: e.notRecorded[first] },
    second: { ...summary(e[second]), notRecorded: e.notRecorded[second] },
    between: { n: e.between.length, meanAttempts: e.between.length ? mean(e.between) : null, anyShare: e.between.length ? e.between.filter((x) => x > 0).length / e.between.length : null, lost: e.lost },
  }));
}
