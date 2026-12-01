# Legacy prototype (archived)

`skills-assessment-hult.html` is the original single-file prototype of the 5C skills assessment (scoringVersion 0.1.0). It is kept **unchanged, for reference only**:

- The audit (`audit/AUDIT-REPORT.md`) found it unfit for programme evaluation, and several of its scores can mislead students. Do not use its scores to judge any student or programme.
- The line references in the audit and in `docs/SCORING.md` (legacy formulas) refer to this file.
- `tests/legacy-scoring.test.mjs` and `audit/evidence/` load it to reproduce the audit's findings (characterisation tests).

Since S14 (2026-12-01) the rebuilt tool no longer links to it: the link was removed from the footer of `index.html`, and `tests/e2e/quality.e2e.mjs` checks that no page of the tool, the coach view or the style guide links to `legacy/`. The file is still served with the rest of the repository, so it can be opened directly at `legacy/skills-assessment-hult.html` (it is a classic script and also opens from disk).

It is exempt from the lint checks (`tests/lint.mjs`, allowlist) and is not edited unless a session prompt says so (`CLAUDE.md`). Known problems it still has, by design of the archive: it loads Google Fonts on open (audit F-3), and it fails several WCAG 2.2 AA criteria (audit section I).
