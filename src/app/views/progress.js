// Progress (#/progress), S11: a skill's assessment sittings side by side, shown only when a skill
// has at least two finished assessment sittings. Values are shown with the form used. Until
// docs/VALIDATION-PLAN.md records pilot-based thresholds, the page shows the banner "Change cannot
// yet be interpreted for individuals" and no arrows, differences or change wording (global rule;
// audit D-3). The Reliable Change Index (src/report/rci.js) is computed only when its
// configuration flag is on, thresholds are recorded and the parameters are not placeholders.

import { h, formatDate } from '../dom.js';
import { toHash } from '../../core/router.js';
import { stepsFor, SELF_REPORT_STEP } from '../../skills/registry.js';
import { progressSkills, completedAssessments, skillResults, finishedAt, describeSitting } from '../../report/model.js';
import { RCI_CONFIG, changeShown, changeFor, measureId } from '../../report/rci.js';
import { withholdRules } from '../progress.js';
import { shown } from '../../../content/common/withheld.js';

export const CHANGE_BANNER = 'Change cannot yet be interpreted for individuals';

/** The rows of the comparison table: every self-report facet, then every task indicator. */
function measureRows(skill, models, withhold = false) {
  const rows = [];
  if (skill.selfReport) {
    for (const f of [...skill.facets.map((x) => x.code), 'skill']) {
      const label = f === 'skill' ? 'Questionnaire: all facets' : `Questionnaire: ${skill.facets.find((x) => x.code === f).label}`;
      rows.push({ id: measureId(skill.id, SELF_REPORT_STEP, f), label, values: models.map((m) => {
        const sr = m.selfReport;
        const v = !sr || sr.status !== 'scored' ? null : (f === 'skill' ? sr.skill : sr.facets.find((x) => x.code === f));
        return v && v.value !== null ? { value: v.value, display: v.display } : null;
      }) });
    }
  }
  for (const step of stepsFor(skill, 'assessment').filter((s) => s.kind === 'task')) {
    for (const ind of (step.def.report || { indicators: [] }).indicators) {
      // S19: a label that names a scoring rule gives way to its neutral one in an evaluation cohort.
      const label = withhold && typeof ind.gatedLabel === 'string' ? shown(ind.gatedLabel) : ind.label;
      rows.push({ id: measureId(skill.id, step.id, ind.key), label: `${step.label}: ${label}`, values: models.map((m) => {
        const t = m.tasks.find((x) => x.id === step.id);
        const i = t && t.indicators.find((x) => x.key === ind.key);
        return i && i.value !== null ? { value: i.value, display: i.display } : null;
      }) });
    }
  }
  return rows;
}

function sittingHeading(data, sitting, n) {
  const d = describeSitting(sitting);
  return h('th', { attrs: { scope: 'col' } },
    h('span', { class: 'progress-col-title', text: `Sitting ${n}` }),
    h('span', { class: 'small progress-col-meta', text: `${d.window}. ${d.form}. ${formatDate(finishedAt(data, sitting))}` }),
  );
}

export async function progressView(app) {
  const skills = progressSkills(app.data, app.available());
  const banner = h('div', { class: 'banner progress-banner', dataset: { accent: '8' }, attrs: { role: 'note' } },
    h('p', { class: 'banner-eyebrow', text: 'Please read first' }),
    h('p', { class: 'banner-title progress-banner-title', text: CHANGE_BANNER }),
    h('p', { class: 'progress-banner-text', text: 'The numbers below are shown side by side only. Each comes from few questions, and no pilot has yet shown how much results vary by chance from one sitting to the next, so a difference between two sittings may mean nothing. The sittings also use different forms (A and B) with different questions, which have not yet been matched in difficulty.' }),
  );
  const showChange = changeShown(RCI_CONFIG);

  if (!skills.length) {
    return {
      title: 'Your sittings side by side',
      nodes: [h('section', { class: 'page wrap progress-page' },
        h('h1', { text: 'Your sittings side by side' }),
        h('div', { class: 'notice' }, h('p', { text: 'This page appears when you have finished two assessment sittings of the same skill, for example at the start and at the end of the programme.' })),
        h('p', {}, h('a', { href: toHash('profile'), text: 'Back to your profile' })),
      )],
    };
  }

  const sections = [];
  for (const skill of skills) {
    const sittings = completedAssessments(app.data, skill);
    const models = sittings.map((s) => skillResults(skill, app.data, s));
    const rows = measureRows(skill, models, withholdRules(app.data, app.getSkill));
    sections.push(h('section', { class: 'card card-rail progress-skill', dataset: { skill: skill.id }, attrs: { 'aria-labelledby': `progress-${skill.id}` } },
      h('h2', { class: 'card-title', id: `progress-${skill.id}`, text: skill.label }),
      h('div', { class: 'table-wrap' },
        h('table', { class: 'progress-table' },
          h('caption', { class: 'visually-hidden', text: `${skill.label}: values from each sitting, side by side` }),
          h('thead', {}, h('tr', {}, h('th', { attrs: { scope: 'col' }, text: 'Measure' }), ...sittings.map((s, i) => sittingHeading(app.data, s, i + 1)),
            showChange ? h('th', { attrs: { scope: 'col' }, text: 'Reliable change index (first to last)' }) : null)),
          h('tbody', {}, ...rows.map((r) => {
            const first = r.values[0];
            const last = r.values.at(-1);
            const change = showChange && first && last ? changeFor(r.id, first.value, last.value) : null;
            return h('tr', { dataset: { measure: r.id } },
              h('th', { attrs: { scope: 'row' }, text: r.label }),
              ...r.values.map((v) => h('td', { text: v ? v.display : 'Not shown' })),
              showChange ? h('td', { text: change ? `${change.rci.toFixed(2)}${change.reliable ? ' (larger than chance variation)' : ' (within chance variation)'}` : 'Not available' }) : null,
            );
          })),
        ),
      ),
    ));
  }

  return {
    title: 'Your sittings side by side',
    nodes: [h('section', { class: 'page wrap progress-page' },
      h('nav', { class: 'breadcrumb', attrs: { 'aria-label': 'Breadcrumb' } }, h('a', { href: toHash('profile'), text: 'Your profile' }), h('span', { attrs: { 'aria-hidden': 'true' }, text: ' / ' }), h('span', { text: 'Sittings side by side' })),
      h('h1', { text: 'Your sittings side by side' }),
      banner,
      ...sections,
      h('p', {}, h('a', { href: toHash('profile'), text: 'Back to your profile' })),
    )],
  };
}
