// Results (#/results/<skillId>), S11. Shown once an assessment sitting of the skill is complete
// (no feedback until the skill is complete). For the latest complete sitting:
//   - what the student did in each task, in plain language, with accessible bars;
//   - the self-report facet means;
//   - the side-by-side panel (own view and tasks, per facet), worded as a prompt for reflection;
//   - what each measure does and does not capture;
//   - two or three draft development suggestions per facet, linked to practice tasks.
// No composite, no ranking, no change claim (audit B-6, D-3; global rule). docs/ARCHITECTURE.md,
// Results.

import { h, accentOf, geo } from '../dom.js';
import { toHash } from '../../core/router.js';
import { stepsFor } from '../../skills/registry.js';
import { skillResults, completedAssessments } from '../../report/model.js';
import { loadResultsContent } from '../../report/collect.js';
import { taskCard, selfReportCard, sideBySide, sittingMeta } from '../../report/render.js';
import { buildPrintReport, printReport } from '../../report/print.js';
import { REFLECTION_PROMPTS, LIMITATIONS } from '../../../content/common/results.js';
import { startPractice, practiceOpen } from '../practice.js';
import { withholdRules } from '../progress.js';
import { WITHHELD, shown } from '../../../content/common/withheld.js';

export async function resultsView(app, { skillId }) {
  const skill = app.getSkill(skillId);
  const back = h('p', {}, h('a', { href: skill ? `#/skill/${skill.id}` : '#/hub', text: skill ? `Back to ${skill.label}` : 'Back to your skills' }));
  if (!skill) return { title: 'Results', nodes: [h('section', { class: 'page wrap' }, h('h1', { text: 'Results' }), h('p', { text: 'This skill is not available.' }), back)] };

  const done = completedAssessments(app.data, skill);
  const head = h('div', { class: 'banner skill-banner results-banner', dataset: accentOf(skill) },
    ...geo([{ shape: 'square', cls: 'geo-strong', style: { '--geo-size': '9rem', right: '-2rem', top: '-3rem', transform: 'rotate(18deg)' } }]),
    h('p', { class: 'banner-eyebrow', text: 'Results' }),
    h('h1', { class: 'banner-title', text: skill.label }),
  );
  if (!done.length) {
    return {
      title: `${skill.label} results`,
      nodes: [h('section', { class: 'page wrap results-page', dataset: accentOf(skill) }, head,
        h('div', { class: 'notice' }, h('p', { text: 'Results appear here once you have finished an assessment sitting of this skill.' })),
        back,
      )],
    };
  }

  const sitting = done.at(-1);
  const content = await loadResultsContent(skill);
  const model = skillResults(skill, app.data, sitting, content, { withhold: withholdRules(app.data, app.getSkill) });
  const labels = Object.fromEntries(skill.facets.map((f) => [f.code, f.label]));
  const practiceSteps = new Set(stepsFor(skill, 'practice').map((s) => s.id));
  const canPractise = practiceOpen(app);

  const suggestions = h('section', { class: 'development', attrs: { 'aria-labelledby': 'development-title' } },
    h('h2', { id: 'development-title', text: 'Ideas to work on' }),
    h('p', { class: 'small quiet', text: 'These suggestions are drafts, still to be reviewed by Hult staff. Practice uses its own questions, never the assessment ones, and is not recorded as evidence.' }),
    canPractise ? null : h('div', { class: 'notice' }, h('p', { text: 'Practice opens again once your programme sitting is finished.' })),
    h('div', { class: 'development-grid' }, ...model.facets.map((f) => h('article', { class: 'card card-top development-facet', dataset: { facet: f.code } },
      h('h3', { class: 'card-title', text: f.label }),
      f.withheld ? h('p', { class: 'small quiet suggestion-withheld', text: shown(WITHHELD.suggestions) }) : null,
      f.suggestions.length === 0 ? null : h('ul', { class: 'suggestion-list' }, ...f.suggestions.map((s) => {
        const task = s.practice && practiceSteps.has(s.practice) ? skill.tasks.find((t) => t.id === s.practice) : null;
        return h('li', { class: 'suggestion', dataset: { id: s.id } },
          h('span', { class: 'pip', attrs: { 'aria-hidden': 'true' } }),
          h('div', {},
            h('p', { text: s.text }),
            task && canPractise
              ? h('button', { type: 'button', class: 'btn btn-small btn-ghost', text: `Practise: ${task.label}`, onClick: () => startPractice(app, skill, task.id) })
              : null,
          ),
        );
      })),
    ))),
  );

  const others = done.length > 1
    ? h('div', { class: 'notice' },
        h('p', { text: `You have ${done.length} finished assessment sittings of this skill. This page shows the latest.` }),
        h('p', {}, h('a', { href: toHash('progress'), text: 'See your sittings side by side' })),
      )
    : null;

  const print = () => printReport(buildPrintReport({
    participantId: app.data.participant.id,
    printedAt: new Date().toISOString(),
    entries: [{ skill, model }],
    prompts: REFLECTION_PROMPTS,
    limitations: LIMITATIONS,
  }));

  return {
    title: `${skill.label} results`,
    nodes: [h('section', { class: 'page wrap results-page', dataset: accentOf(skill) },
      h('nav', { class: 'breadcrumb', attrs: { 'aria-label': 'Breadcrumb' } }, h('a', { href: '#/hub', text: 'Your skills' }), h('span', { attrs: { 'aria-hidden': 'true' }, text: ' / ' }), h('a', { href: `#/skill/${skill.id}`, text: skill.label }), h('span', { attrs: { 'aria-hidden': 'true' }, text: ' / ' }), h('span', { text: 'Results' })),
      head,
      h('div', { class: 'results-sitting' }, sittingMeta(model)),
      h('div', { class: 'notice notice-warning' },
        h('p', { class: 'notice-title', text: 'Provisional results' }),
        h('p', { text: 'Every result here comes from few questions, and the questions are drafts. No reliability figures or norms exist yet, so results are for reflection and discussion with your coach. They do not show change between sittings, and they do not compare you with anyone.' }),
      ),
      model.withheld ? h('div', { class: 'notice results-withheld' }, h('p', { text: shown(WITHHELD.notice) })) : null,
      model.resultsNote ? h('div', { class: 'notice results-note' }, h('p', { class: 'notice-title', text: model.resultsNote.title }), h('p', { text: model.resultsNote.text })) : null,
      others,
      h('section', { class: 'results-section', attrs: { 'aria-labelledby': 'tasks-title' } },
        h('h2', { id: 'tasks-title', text: 'What you did in the tasks' }),
        h('div', { class: 'result-tasks' }, ...model.tasks.map((t) => taskCard(t, model.measures[t.id], labels))),
      ),
      model.selfReport ? h('section', { class: 'results-section', attrs: { 'aria-labelledby': 'self-title' } },
        h('h2', { id: 'self-title', text: 'How you see yourself' }),
        selfReportCard(model.selfReport, model.measures['self-report']),
      ) : null,
      sideBySide(model.facets, REFLECTION_PROMPTS),
      suggestions,
      h('div', { class: 'btn-row results-actions' },
        h('button', { type: 'button', class: 'btn', text: 'Print or save as PDF', onClick: print }),
        h('a', { class: 'btn btn-ghost', href: toHash('profile'), text: 'Your profile' }),
      ),
      back,
    )],
  };
}
