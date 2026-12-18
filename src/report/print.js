// The printed personal report (S11): an A4 document produced by the browser's own print dialog
// (window.print(); "Save as PDF" in the dialog gives a PDF). No PDF library. styles/print.css
// hides the application and shows only #print-report, one skill per page.
//
// Contents: the Hult logo, the participant code (never a name; none is collected), the date, and
// for each skill the sitting mode and form; then one page per skill; then a limitations page.

import { WITHHELD, shown } from '../../content/common/withheld.js';
import { h, formatDate } from '../app/dom.js';
import { taskCard, selfReportCard, sideBySide, sittingMeta, markerLegend } from './render.js';

const facetLabels = (model, skill) => Object.fromEntries(skill.facets.map((f) => [f.code, f.label]));

/**
 * Build the report.
 * @param {{ participantId: string, printedAt: string, entries: { skill: object, model: object }[],
 *   prompts: string[], limitations: { title: string, points: string[] } }} args
 * @returns {HTMLElement}
 */
export function buildPrintReport({ participantId, printedAt, entries, prompts, limitations }) {
  const cover = h('section', { class: 'print-page print-cover' },
    h('div', { class: 'print-brand' },
      h('img', { class: 'print-logo', src: 'assets/hult-logo.png', alt: 'Hult International Business School' }),
      h('p', { class: 'print-brand-name', text: '5C Skills Assessment' }),
    ),
    h('div', { class: 'skill-rail print-rail', attrs: { 'aria-hidden': 'true' } }, h('span'), h('span'), h('span'), h('span'), h('span')),
    h('h1', { class: 'print-title', text: 'Personal report' }),
    h('dl', { class: 'print-facts' },
      h('div', {}, h('dt', { text: 'Participant code' }), h('dd', { class: 'code-display', text: participantId })),
      h('div', {}, h('dt', { text: 'Date' }), h('dd', { text: formatDate(printedAt) })),
    ),
    h('table', { class: 'print-table' },
      h('caption', { text: 'Skills in this report' }),
      h('thead', {}, h('tr', {}, ...['Skill', 'Sitting', 'Form', 'Finished'].map((t) => h('th', { attrs: { scope: 'col' }, text: t })))),
      h('tbody', {}, ...entries.map(({ skill, model }) => h('tr', { dataset: { skill: skill.id } },
        h('th', { attrs: { scope: 'row' }, text: skill.label }),
        h('td', { text: `${model.sitting.mode}: ${model.sitting.window}` }),
        h('td', { text: model.sitting.form }),
        h('td', { text: formatDate(model.sitting.finishedAt) }),
      ))),
    ),
    h('p', { class: 'small', text: 'There is no overall score. Each skill is reported on its own page, and its tasks and questionnaire are shown separately. The last page explains what the results can and cannot tell you.' }),
  );

  const pages = entries.map(({ skill, model }) => {
    const labels = facetLabels(model, skill);
    return h('section', { class: 'print-page print-skill', dataset: { skill: skill.id } },
      h('div', { class: 'banner print-banner', dataset: { skill: skill.id } },
        h('p', { class: 'banner-eyebrow', text: `Results · ${participantId}` }),
        h('h2', { class: 'banner-title', text: skill.label }),
      ),
      sittingMeta(model),
      model.resultsNote ? h('div', { class: 'notice' }, h('p', { class: 'notice-title', text: model.resultsNote.title }), h('p', { text: model.resultsNote.text })) : null,
      h('h3', { class: 'print-section', text: 'Tasks' }),
      ...model.tasks.map((t) => taskCard(t, model.measures[t.id], labels)),
      h('h3', { class: 'print-section', text: 'Your own view' }),
      selfReportCard(model.selfReport, model.measures['self-report']),
      sideBySide(model.facets, prompts, { headingLevel: 'h3', landmark: false }),
      markerLegend(),
      h('h3', { class: 'print-section', text: 'Ideas to work on' }),
      model.withheld ? h('p', { class: 'small', text: shown(WITHHELD.notice) }) : null,
      h('ul', { class: 'print-suggestions' }, ...model.facets.flatMap((f) => [...f.suggestions.map((s) => h('li', {},
        h('strong', { text: `${f.label}. ` }), s.text,
        s.practice ? h('span', { class: 'quiet', text: ` (Practice: ${(skill.tasks.find((t) => t.id === s.practice) || {}).label || s.practice})` }) : null,
      )), ...(f.withheld ? [h('li', {}, h('strong', { text: `${f.label}. ` }), shown(WITHHELD.suggestions))] : [])])),
      h('p', { class: 'micro quiet', text: 'Suggestions are drafts, still to be reviewed by Hult staff.' }),
    );
  });

  const limits = h('section', { class: 'print-page print-limits' },
    h('h2', { text: limitations.title }),
    h('ul', { class: 'plain-list' }, ...limitations.points.map((p) => h('li', { text: p }))),
    h('p', { class: 'small quiet', text: `Participant code ${participantId}. Printed on ${formatDate(printedAt)}.` }),
  );

  return h('div', { id: 'print-report', class: 'print-report', attrs: { role: 'main', 'aria-label': 'Printed report' } }, cover, ...pages, limits);
}

/** Put the report in the page (replacing any earlier one) and open the print dialog. */
export function printReport(report) {
  const old = document.getElementById('print-report');
  if (old) old.remove();
  document.body.append(report);
  window.print();
}
