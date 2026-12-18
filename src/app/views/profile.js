// Profile (#/profile), S11: one row per skill, in the fixed canonical order, with what the tasks
// showed and the student's own view in separate columns. There is no composite score, no radar
// chart and no ranking: skills are on different scales and are never compared (audit B-6, I-4).
// The printed personal report (all finished skills) is started from here.

import { h, geo, accentOf, formatDate } from '../dom.js';
import { toHash } from '../../core/router.js';
import { latestResults } from '../../report/collect.js';
import { withholdRules } from '../progress.js';
import { summaryIndicators, progressSkills } from '../../report/model.js';
import { indicatorRow, selfReportIndicator, markerLegend } from '../../report/render.js';
import { buildPrintReport, printReport } from '../../report/print.js';
import { REFLECTION_PROMPTS, LIMITATIONS } from '../../../content/common/results.js';

export async function profileView(app) {
  const skills = app.available();
  const results = await latestResults(app.data, skills, { withhold: withholdRules(app.data, app.getSkill) });
  const bySkill = new Map(results.map((r) => [r.skill.id, r]));

  const rows = skills.map((skill) => {
    const r = bySkill.get(skill.id);
    if (!r) {
      return h('tr', { class: 'profile-row not-taken', dataset: { ...accentOf(skill), skillId: skill.id } },
        h('th', { attrs: { scope: 'row' } }, h('span', { class: 'profile-skill', text: skill.label })),
        h('td', { attrs: { 'data-label': 'In the tasks' } }, h('p', { class: 'small quiet', text: 'No finished assessment sitting yet.' })),
        h('td', { attrs: { 'data-label': 'Your own view' } }, h('p', { class: 'small quiet', text: '—' })),
        h('td', { attrs: { 'data-label': 'Details' } }, h('a', { href: toHash('skill', { skillId: skill.id }), text: `Go to ${skill.label}` })),
      );
    }
    const { model } = r;
    const perf = model.tasks.flatMap((t) => {
      const shown = summaryIndicators(t);
      if (t.status !== 'scored' || !shown.length) {
        return [h('div', { class: 'profile-task' }, h('p', { class: 'profile-task-name', text: t.label }), h('p', { class: 'small quiet', text: t.status === 'missing' ? 'No finished record.' : 'Not scored yet.' }))];
      }
      return [h('div', { class: 'profile-task' }, h('p', { class: 'profile-task-name', text: t.label }), ...shown.map((i) => indicatorRow(i, { compact: true })))];
    });
    const sr = model.selfReport;
    const own = sr && sr.status === 'scored'
      ? sr.facets.map((f) => indicatorRow(selfReportIndicator(f), { compact: true }))
      : [h('p', { class: 'small quiet', text: 'No finished questionnaire.' })];
    return h('tr', { class: 'profile-row', dataset: { ...accentOf(skill), skillId: skill.id } },
      h('th', { attrs: { scope: 'row' } },
        h('span', { class: 'profile-skill', text: skill.label }),
        h('span', { class: 'small quiet profile-sitting', text: `${model.sitting.window}. ${model.sitting.form}. ${formatDate(model.sitting.finishedAt)}` }),
      ),
      h('td', { attrs: { 'data-label': 'In the tasks' } }, ...perf),
      h('td', { attrs: { 'data-label': 'Your own view' } }, ...own),
      h('td', { attrs: { 'data-label': 'Details' } }, h('a', { href: toHash('results', { skillId: skill.id }), text: `${skill.label} results`, attrs: { 'aria-label': `See ${skill.label} results` } })),
    );
  });

  const print = () => printReport(buildPrintReport({
    participantId: app.data.participant.id,
    printedAt: new Date().toISOString(),
    entries: results.map(({ skill, model }) => ({ skill, model })),
    prompts: REFLECTION_PROMPTS,
    limitations: LIMITATIONS,
  }));

  const progress = progressSkills(app.data, skills).length > 0;

  return {
    title: 'Your profile',
    nodes: [h('section', { class: 'page wrap profile-page' },
      h('div', { class: 'banner profile-banner', dataset: { accent: '8' } },
        ...geo([
          { shape: 'circle', accent: 4, cls: 'geo-strong', style: { '--geo-size': '10rem', right: '-3rem', top: '-4rem' } },
          { shape: 'bar', accent: 2, style: { '--geo-size': '16rem', left: '40%', bottom: '-1.5rem' } },
        ]),
        h('p', { class: 'banner-eyebrow', text: 'Profile' }),
        h('h1', { class: 'banner-title', text: 'Your profile' }),
        h('p', { class: 'banner-code' }, 'Your code ', h('span', { class: 'code-display', text: app.data.participant.id })),
      ),
      h('p', { class: 'lede', text: 'Each skill has its own row, always in the same order. The tasks and your own view are in separate columns and are never added together. Numbers for different skills are on different scales, so they cannot be compared with each other.' }),
      h('div', { class: 'table-wrap' },
        h('table', { class: 'profile-table' },
          h('caption', { class: 'visually-hidden', text: 'Your results by skill: tasks and your own view' }),
          h('thead', {}, h('tr', {}, ...['Skill', 'In the tasks', 'Your own view (1 to 5)', 'Details'].map((t) => h('th', { attrs: { scope: 'col' }, text: t })))),
          h('tbody', {}, ...rows),
        ),
      ),
      markerLegend(),
      h('section', { class: 'card card-top limitations', dataset: { accent: '5' }, attrs: { 'aria-labelledby': 'limits-title' } },
        h('h2', { class: 'card-title', id: 'limits-title', text: LIMITATIONS.title }),
        h('ul', { class: 'plain-list' }, ...LIMITATIONS.points.map((p) => h('li', { text: p }))),
      ),
      h('div', { class: 'btn-row' },
        results.length
          ? h('button', { type: 'button', class: 'btn', text: 'Print or save your report as PDF', onClick: print })
          : h('p', { class: 'small quiet', text: 'Your printable report is available once you have finished an assessment sitting.' }),
        progress ? h('a', { class: 'btn btn-ghost', href: toHash('progress'), text: 'Your sittings side by side' }) : null,
      ),
    )],
  };
}
