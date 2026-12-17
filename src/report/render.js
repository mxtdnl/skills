// DOM builders for results (S11), shared by the results page, the profile and the printed report.
// Built with h() (createElement and textContent only; audit K-5). Every chart has its value in
// text beside it and a text alternative on the SVG (audit I-4).

import { h, formatDate } from '../app/dom.js';
import { barChart } from './charts.js';
import { pct, dec1 } from './format.js';
import { SELF_REPORT_SCALE } from './model.js';

/** The chance or comparison note under an indicator. */
function chanceText(ind) {
  if (ind.chance === null) return null;
  return `${ind.chanceLabel} ${pct(ind.chance)}.`;
}

/** One indicator: label, value, bar (if it has a scale), comparison note and plain sentence. */
export function indicatorRow(ind, { compact = false } = {}) {
  const hasBar = ind.value !== null && ind.scale;
  const marker = hasBar && ind.chance !== null && ind.kind === 'proportion' ? ind.chance : null;
  const chart = hasBar
    ? barChart(document, {
        value: ind.value, min: ind.scale.min, max: ind.scale.max,
        label: `${ind.label}: ${ind.display}`,
        marker,
        markerLabel: marker === null ? '' : `Marker: ${chanceText(ind)}`,
      })
    : null;
  return h('div', { class: `indicator${ind.value === null ? ' no-data' : ''}${compact ? ' compact' : ''}`, dataset: { key: ind.key } },
    h('div', { class: 'indicator-head' },
      h('span', { class: 'indicator-label', text: ind.label }),
      h('span', { class: 'indicator-value', text: ind.value === null ? 'Not shown' : ind.display }),
    ),
    chart ? h('div', { class: 'indicator-chart' }, chart) : null,
    compact ? null : h('p', { class: 'indicator-text', text: ind.sentence }),
    !compact && marker !== null ? h('p', { class: 'indicator-chance small quiet' }, h('span', { class: 'legend-swatch marker', attrs: { 'aria-hidden': 'true' } }), ` ${chanceText(ind)}`) : null,
  );
}

/** "What this shows / What it does not show". */
export function measureNote(measure) {
  if (!measure) return null;
  return h('dl', { class: 'measure-note' },
    h('dt', { text: 'What this shows' }), h('dd', { text: measure.captures }),
    h('dt', { text: 'What it does not show' }), h('dd', { text: measure.misses }),
  );
}

/** One task's card on the results page or in the report. */
export function taskCard(task, measure, facetLabels) {
  const facets = task.facets.map((c) => facetLabels[c]).filter(Boolean);
  return h('section', { class: 'card card-rail result-task', dataset: { task: task.id, status: task.status } },
    h('h3', { class: 'card-title', text: task.label }),
    facets.length ? h('p', { class: 'small quiet result-facets', text: `Facets: ${facets.join('; ')}` }) : null,
    task.status === 'scored'
      ? h('div', { class: 'indicator-list' }, ...task.indicators.map((i) => indicatorRow(i)))
      : h('div', { class: 'notice result-unscored' }, h('p', { class: 'results-unscored', text: task.note })),
    ...task.notes.map((n) => h('p', { class: 'small quiet', text: n })),
    measureNote(measure),
  );
}

/** The self-report facet means as indicators on the 1 to 5 scale. */
export function selfReportIndicator(f) {
  return {
    key: f.code,
    label: f.label,
    kind: 'mean',
    value: f.value,
    display: f.display,
    scale: f.scale,
    chance: null,
    sentence: f.value === null
      ? 'Not enough answers to show this.'
      : `Your statements about this averaged ${dec1(f.value)} on a scale from 1 (${SELF_REPORT_SCALE.low.toLowerCase()}) to 5 (${SELF_REPORT_SCALE.high.toLowerCase()}), with every statement turned so that 5 means more of the facet.`,
  };
}

export function selfReportCard(sr, measure) {
  if (!sr) return null;
  return h('section', { class: 'card card-rail result-self' },
    h('h3', { class: 'card-title', text: 'Questionnaire: how you see yourself' }),
    sr.status === 'scored'
      ? h('div', { class: 'indicator-list' }, ...sr.facets.map((f) => indicatorRow(selfReportIndicator(f))))
      : h('div', { class: 'notice' }, h('p', { text: 'There is no finished questionnaire in this sitting.' })),
    measureNote(measure),
  );
}

/** The confidence flag on a facet. */
export function flagTag(flag) {
  return h('span', { class: 'tag tag-flag', dataset: { flag: flag.status }, attrs: { title: flag.text } }, flag.label);
}

/**
 * The side-by-side panel: your own view and the tasks, per facet, with reflection questions.
 * Worded as a prompt for reflection, never as a verdict. Nothing is subtracted or compared
 * numerically: the two are on different scales.
 */
let panels = 0;

/** Indicators grouped by task, in order: [[task label, indicators], ...]. */
function byTask(list) {
  const groups = new Map();
  for (const i of list) {
    if (!groups.has(i.task)) groups.set(i.task, []);
    groups.get(i.task).push(i);
  }
  return [...groups];
}

/** The legend of the comparison marker on bars. */
export function markerLegend() {
  return h('p', { class: 'marker-legend small quiet' }, h('span', { class: 'legend-swatch marker', attrs: { 'aria-hidden': 'true' } }), ' A dark marker on a bar shows what guessing, or choosing at random, would give.');
}

export function sideBySide(facets, prompts, { headingLevel = 'h2', landmark = true } = {}) {
  const titleId = `calibration-title-${++panels}`;
  // The printed report repeats this panel once per skill, so there it is not a landmark (axe landmark-unique, D-61).
  return h(landmark ? 'section' : 'div', { class: 'calibration', attrs: landmark ? { 'aria-labelledby': titleId } : {} },
    h(headingLevel, { id: titleId, text: 'Your view and the tasks, side by side' }),
    h('p', { class: 'lede', text: 'The questionnaire shows how you see yourself; the tasks show what you did in a few short exercises. They use different scales and different kinds of evidence, so one cannot be subtracted from the other, and neither is the "true" answer. Use them together as a starting point for reflection.' }),
    h('div', { class: 'calibration-grid' }, ...facets.map((f) => h('article', { class: 'card calibration-facet', dataset: { facet: f.code } },
      h('div', { class: 'calibration-head' }, h('h3', { class: 'card-title', text: f.label }), flagTag(f.flag)),
      h('div', { class: 'calibration-cols' },
        h('div', { class: 'calibration-col' },
          h('p', { class: 'eyebrow', text: 'Your view' }),
          f.selfView ? indicatorRow({ ...selfReportIndicator(f.selfView), label: 'Questionnaire' }, { compact: true }) : h('p', { class: 'small quiet', text: 'No questionnaire answer for this facet.' }),
        ),
        h('div', { class: 'calibration-col' },
          h('p', { class: 'eyebrow', text: 'In the tasks' }),
          ...(f.performance.length
            ? byTask(f.performance).map(([task, inds]) => h('div', { class: 'calibration-task' }, h('p', { class: 'profile-task-name', text: task }), ...inds.map((i) => indicatorRow(i, { compact: true }))))
            : [h('p', { class: 'small quiet', text: f.hasTask ? `No task score to show yet${f.pending.length ? ` (${f.pending.map((p) => p.label).join(', ')})` : ''}.` : 'No task measures this facet. Only your own view is available.' })]),
        ),
      ),
    ))),
    h('div', { class: 'card card-top reflection' },
      h('h3', { class: 'card-title', text: 'Questions to think about' }),
      h('ul', { class: 'plain-list' }, ...prompts.map((p) => h('li', { text: p }))),
    ),
  );
}

/** Sitting details: mode, window, form and date. */
export function sittingMeta(model) {
  const s = model.sitting;
  return h('dl', { class: 'sitting-meta' },
    h('div', {}, h('dt', { text: 'Sitting' }), h('dd', { text: `${s.mode}, ${s.window.charAt(0).toLowerCase()}${s.window.slice(1)}` })),
    h('div', {}, h('dt', { text: 'Form' }), h('dd', { text: s.form })),
    h('div', {}, h('dt', { text: 'Finished' }), h('dd', { text: formatDate(s.finishedAt) })),
  );
}
