# Adversarial psychometric review

**Reviewer stance.** An organisational psychologist asked to find reasons not to trust the scores, at the standard the tool sets itself: programme evaluation (`audit/AUDIT-REPORT.md` section 0.2). Formative and coaching use are less demanding and are noted where a finding matters less for them.

**What was reviewed.** The code and content at appVersion 0.15.0, scoringVersion 1.7.0-draft (18 December 2026): the five self-reports (`content/*/self-report.js`), the eleven tasks (`content/*/`), their scoring (`docs/SCORING.md`), the construct definitions (`docs/CONSTRUCTS.md`), the results content (`content/*/results.js`) and the pilot protocol (`docs/VALIDATION-PLAN.md`).

**Method.** Each facet, item and score was compared with published, validated instruments and paradigms that measure the same or a neighbouring construct (section 4). No data exist, so every point about reliability or validity is a prediction to be tested in the pilot, not a finding. No statistic is quoted unless stated as from memory.

**Citations.** Written from memory, as in `docs/CONSTRUCTS.md`. The reviewer is confident that each cited work exists and says broadly what is attributed to it, but bibliographic details, licence terms and any figure must be checked before this document is circulated outside the project (R-25). Where confidence is lower, the text says so.

**Status.** Findings and recommendations only. Nothing in the tool was changed. Decisions raised are D-69 to D-75 and review work R-24 and R-25 in `docs/OPEN-DECISIONS.md`.

---

## 0. Verdict

The measures are carefully engineered against the failures the audit found: balanced keying, no composites, all-or-nothing scoring where partial credit was gameable, headline indices that sit at zero under random or fixed responding, disclosed simulated teammates, provisional flags everywhere. As a formative tool it is defensible once items are reviewed.

For programme evaluation the tool is not yet fit, and the main reasons are not item wording. In order of severity:

1. **The tool teaches its own scoring rules between the start and end sittings** (P-1). The hidden-profile results note and development suggestions, the question-generation practice feedback, the creativity "kinds not tried" feedback and the selection-task worked explanations all show students what earns credit. A start-to-end gain on those tasks would be indistinguishable from test-wiseness.
2. **The validation plan contains no convergent, discriminant or criterion validity work** (P-2). It plans reliability, equating, DIF and retest, but never correlates any score with an established instrument, with peer ratings or with any outcome. The audit's own multi-method rationale (Campbell & Fiske, 1959; audit A-1) is never tested.
3. **Four tasks rest on a single stimulus per form** (P-3): CR-T1, CR-T2, CU-T2 and CO-T2. Form and item are the same thing, so stimulus variance, form difference and change cannot be separated for these scores.
4. **Most task scores will load on general reasoning and English reading** (P-5). Without a covariate or discriminant evidence, "five skills" may be one verbal-reasoning factor plus self-report method variance.
5. **The self-reports ask for judgements people are known to make poorly**, in a setting that rewards looking good, with a reference group that changes over the programme (P-6, P-7).

---

## 1. Cross-cutting findings

### P-1 (Critical). The tool's feedback teaches the scored behaviour

| Task | What the student is told, and where | What it does to an end-of-programme score |
|---|---|---|
| CO-T2 hidden profile | After an assessment, the results note explains that teammates reveal what only they know when asked (D-37). Development suggestion CO-DEV-01 says "ask each person what they know that the others may not", and links to CO-T2 practice | The scripted teammates never volunteer a fact and the team accepts only the best option on discussed facts. A student who has read the note can score `pooling` = 1 and `decisionCorrect` = 1 by asking every teammate about every option. Asking has no cost, so the strategy is exhaustive search, not judgement |
| CU-T2 questions | Practice labels every line "Asks why, how or what if" or "Asks for a fact" and explains the two kinds | `explanatoryProportion` is decided by the first words of the line. A student who learns this can prefix every question with "Why" or "How" |
| CR-T1, CR-T2 ideas | Practice feedback lists the kinds of idea used and "not tried" | Flexibility is a count of taxonomy categories; listing the categories is coaching on the metric |
| CT-T1 selection task | Practice shows the worked "turn the cards that could break the rule" explanation for each item | The selection task is known to be highly trainable once the falsification principle is explained; a gain shows that the explanation was read |
| CT-T3 calibration | Practice ends with accuracy and mean confidence | Students learn to lower confidence; `overconfidence` falls whether or not calibration improved |

Practice is open at any time and its use is not recorded against the evaluation sittings. For formative use this is the point of the tool. For programme evaluation it is a testing effect built into the instrument, and the counterbalanced-form design in `docs/VALIDATION-PLAN.md` does not remove it, because both forms share the scoring rule.

**Recommendation (D-69).** For students in an evaluation cohort, either withhold the explanations that disclose a scoring rule (results notes, the matching development suggestions and practice feedback on scored tasks) until after the end sitting, or record practice exposure per task and model it. Report the affected tasks separately from tasks whose rules cannot be learned this way.

### P-2 (Critical). No external validity evidence is planned

`docs/VALIDATION-PLAN.md` covers item analysis, omega, DIF, form equating, test-retest and measurement error. It has no step that correlates any score with:

- an established measure of the same construct (convergent validity);
- an established measure of a different construct, especially general reasoning, English proficiency and social desirability (discriminant validity);
- an outcome the skill should predict, such as peer ratings of team behaviour, graded written work or coach ratings (criterion validity).

Reliable scores that measure the wrong thing would pass every rule IR-1 to IR-10. The audit justified several methods per skill by the multitrait-multimethod logic (Campbell & Fiske, 1959); the pilot should test that matrix: same skill across methods should correlate more than different skills within a method.

**Recommendation (D-70).** Add a validity strand to the pilot with a short set of free or public-domain anchors from section 4 (for example: IPIP scales, the Actively Open-minded Thinking scale, the Need for Cognition short form, Litman's epistemic curiosity scales, the Runco Ideational Behavior Scale, the Berlin Numeracy Test, the A-DMC overconfidence component), a brief English reading measure, a short social desirability measure, and, where Hult can supply them, CATME-style peer ratings and coach-rated writing. Licences must be checked for each.

### P-3 (High). Single-stimulus forms

| Task | Stimuli per form | Consequence |
|---|---|---|
| CR-T1 alternate uses | 1 object (cardboard box; glass jar) | Object effects on fluency and originality are large in the alternate-uses literature; with one object per form the "parallel forms" claim cannot be tested at item level, only as a whole-form mean difference |
| CR-T2 problem finding | 1 situation | As above |
| CU-T2 question generation | 1 scenario | As above; topic familiarity (cafés, libraries) differs between students |
| CO-T2 hidden profile | 1 case | The score is one trial. `decisionCorrect` is a single 0 or 1 |

Generalisability theory would treat the stimulus as a facet of measurement; with one level per form its variance is confounded with form and with occasion. The counterbalanced design estimates a mean form difference but not the person-by-stimulus interaction, which is what limits individual interpretation.

**Recommendation.** At least two stimuli per form for each production task (shorter time per stimulus if needed), and two or more hidden-profile cases per form if CO-T2 is used for evaluation.

### P-4 (High). Reliability is limited by design, before any data

| Score | Items behind it | Note |
|---|---|---|
| CM-T2 facet scores | 2 items per facet | Too few for any facet-level claim |
| CT-T1 abstract, deontic | 4 items each, all-or-nothing | Abstract selection tasks are solved by a small minority; expect a floor and very little variance |
| CT-T2 perspective-taking | 2 items (fairest, objection) | Facet claim (CT2 includes perspective-taking) has no reliable score of its own |
| CT-T2 | 8 items of 6 types | Heterogeneous by design; low alpha would not mean poor items |
| CT-T3 calibration indices | 10 items | `overconfidence` and Brier score from 10 binary outcomes have wide individual error |
| CT-T4 | 6 items of 4 types | As CT-T2 |
| CO-T1 facets | 3 to 4 situations each | SJTs are typically multidimensional at item level; facet scores will be weak |
| Self-report facets | 4 to 6 items | Adequate for group means; marginal for individuals |

The tool already flags every facet as provisional. The point for evaluation is that change scores have roughly twice the error variance of single scores, so even adequate single-occasion reliability can leave individual change uninterpretable. Programme evaluation should rest on cohort means of task-level scores, not facets.

### P-5 (High). General reasoning and English reading run through every task

All CT tasks, CO-T1 (an effectiveness-rating SJT, which in the SJT literature behaves more like a knowledge test than a behavioural-tendency test; McDaniel et al., 2007), CM-T1, CM-T2 and CU-T1 require reading short English passages and choosing among verbal options. CR-T1, CR-T2 and CU-T2 require typing English under time pressure; their counts are fluency measures that will correlate with typing speed and vocabulary. CU-T2's question count is in effect a verbal fluency score: the Torrance Tests include an "asking questions" activity scored as a creativity task, so CU-T2 count and CR-T1 fluency may not be distinguishable.

The only language variable collected is a language-background question, used in an exploratory DIF screen. DIF analysis finds items that behave differently for groups of equal total score; it cannot detect a whole test that measures English proficiency for everyone.

**Recommendation (D-75).** Collect a brief English reading or vocabulary measure in the pilot, and report each task's correlation with it and with a short reasoning measure. Treat CU-T2 count and CR fluency as one fluency construct unless the pilot shows otherwise.

### P-6 (High). Self-report in an evaluative setting

- **Insight.** Self-assessments of ability correlate only modestly with measured ability across domains (Mabe & West, 1982; Zell & Krizan, 2014, who report a mean correlation of roughly .3; figure from memory). Several items ask for exactly the self-knowledge that the related performance facet says people lack (section 2.3).
- **Social desirability.** Items are transparent and every keyed-positive item describes a virtue. Students sit them in a programme that promotes these skills and discuss them with a coach. Balanced keying controls acquiescence, not desirability.
- **Reference-group effect.** People rate themselves against the people around them (Heine et al., 2002). An international cohort that starts with one reference group and ends comparing itself with Hult peers can show self-rated change with no behaviour change, or no change despite real change.
- **Response shift.** Students who learn what good collaboration or reasoning looks like raise their standard, which can lower end-of-programme self-ratings (Howard, 1980; audit D-5). The retrospective items were added for this, but see P-7.

For evaluation, self-report change should be reported as change in self-perception, never as change in skill, and always beside the task results.

### P-7 (Medium). The retrospective "then" items cannot be compared with anything

The then-test design asks for a retrospective rating of the start on the **same items** as the end rating, so the two share a frame of reference. Here:

- each retrospective item ("At the start of the programme, I was good at ...") is a single global skill judgement, while the facet scores are means of specific behaviour statements on an agreement scale: different stems, different content, different scale meaning;
- there is no matching "now" item ("I am good at ...") in the end sitting;
- three items are double-barrelled: CO-SR-R04 (sharing and asking), CO-SR-R05 (organising and doing my share on time), CO-SR-R06 (disagreements and feedback); CT-SR-R08 has three objects (numbers, samples and chance).

Then-tests are also biased by recall and by people's implicit theories that a programme must have changed them (Ross, 1989; Hill & Betz, 2005).

**Recommendation (D-71).** Either add a "now" item with identical wording beside each retrospective item and split the double-barrelled ones, or present the retrospective items as a reflection prompt and exclude them from evaluation.

### P-8 (Medium). Behaviour statements on an agreement scale

Most self-report items describe how often the student does something ("I give teammates specific feedback about their work"), but the scale asks how much they agree. Agreement with a frequency statement mixes frequency, importance and endorsement of the value. Behaviourally anchored and frequency scales (as in CATME) are the usual format for such items.

**Recommendation (D-72).** Pilot a frequency scale (Never to Always, every point labelled) for behaviour items, or reword them as characteristics if agreement is kept.

### P-9 (Medium). Reverse-worded items in a second-language population

Half the items are keyed negatively, many by describing the low pole of a behaviour ("I rarely ask how or why something happens"). Reverse-worded items tend to form a separate method factor and are misread more often by people answering in a second language and in some cultural groups (for example Wong, Rindfleisch & Burroughs, 2003). Balanced keying is right, but the pilot's one-factor omega will understate reliability if a wording factor exists.

**Recommendation.** In the pilot, fit a model with a method factor for negatively keyed items, and check in cognitive interviews (R-6) that each negative item is understood. Prefer low-pole items written without negation words ("rarely", "not", "without").

---

## 2. Self-report items

### 2.1 Collaboration (CO-SR)

**Comparators.** CATME-B (Ohland et al., 2012): behaviourally anchored self and peer ratings on contributing to the team's work, interacting with teammates, keeping the team on track, expecting quality, and having relevant knowledge and skills. Voice behaviour scale (Van Dyne & LePine, 1998). Teamwork KSA Test (Stevens & Campion, 1994, 1999), which is an SJT rather than a self-report.

**Coverage against CATME.** CO2 maps to "contributing" and "keeping the team on track". CO1 maps partly to "interacting with teammates". CO3 maps partly to "interacting" and to voice. Nothing covers "expecting quality" or "having relevant knowledge and skills"; the construct definition excludes neither, so this is a choice to record, not a defect.

| Item | Issue |
|---|---|
| CO-SR-A07 | Double-barrelled: says so **and** gives a reason |
| CO-SR-B05 | Conditional premise ("If I cannot finish my part on time"): a student who always finishes on time has no true answer and may pick the midpoint or "Strongly agree" |
| CO-SR-B06 | Keyed negative for CO2, but redoing a teammate's work without comment is also a face-saving politeness strategy in some cultures; valence and facet (CO2 or CO3) are both arguable |
| CO-SR-A08, B07 | CO3 combines voice (speaking up) and accepting decisions (not reopening them). These are opposite pulls: a student who voices concerns strongly may also keep arguing. Expect CO3 to split into two factors or to have low item-rest correlations |
| CO-SR-B02 | "Accept the first idea ... before everyone has spoken" reads as a decision-process item more than information sharing (CO1) |

### 2.2 Curiosity (CU-SR)

**Comparators.** Epistemic curiosity, interest and deprivation types (Litman, 2008; Litman & Spielberger, 2003). Five-Dimensional Curiosity Scale (Kashdan et al., 2018), whose deprivation sensitivity and joyous exploration dimensions are closest to CU1 and CU3. Curiosity and Exploration Inventory-II (Kashdan et al., 2009). Need for Cognition (Cacioppo & Petty, 1982).

**Alignment.** CU1 items are close to deprivation-type curiosity, which suits the information-gap definition (Loewenstein, 1994). CU2 has no close self-report comparator; it is a behavioural habit, and its link with CU-T2 depends on CU-T2 measuring question kind rather than wording (section 3.2). CU3 is closer to openness to experience and to actively open-minded thinking than to curiosity.

| Item | Issue |
|---|---|
| CU-SR-B03 | "I stop looking for information as soon as I have enough for the task" is keyed as low curiosity, but it also describes efficient work. Valence is ambiguous |
| CU-SR-A05 | Long, with an embedded contrast ("such as dates or names, rather than causes"), and reversed in scoring: high reading load |
| CU-SR-B08 | IPIP item about other countries and cultures. In an international cohort expect a ceiling, and responses that depend on the student's own history of moving countries more than on curiosity |
| CU-SR-A09, B09 | About understanding or dismissing other views: overlaps with CT-SR-B03 and with actively open-minded thinking. Discriminant validity between CU3 and CT2 self-report is at risk |

### 2.3 Critical thinking (CT-SR)

**Comparators.** Actively Open-minded Thinking (Stanovich & West, 1997; a 7-item version by Haran, Ritov & Mellers, 2013). Critical Thinking Disposition Scale (Sosu, 2013). Need for Cognition. The California Critical Thinking Disposition Inventory is proprietary and is not suggested.

**Main issue: items that ask for self-knowledge the facet says people lack.**

| Item | Issue |
|---|---|
| CT-SR-A04, B04 | Asks students to report their own myside bias. People see bias in others more than in themselves (the bias blind spot; Pronin, Lin & Ross, 2002), and myside bias is largely unrelated to cognitive ability (Stanovich, West & Toplak, 2013). Expect low variance and no relation to performance |
| CT-SR-A06 | "I am more confident in my answers than the evidence supports": an overconfident person by definition does not know this. CT-T3 measures the same thing directly; a correlation near zero should be expected, not read as a failure of CT-T3 |
| CT-SR-A02 | "Treat a conclusion as proven when it seems likely" needs the distinction CT1 measures in order to be understood |
| CT-SR-B03 | Stating a view so its supporters would accept it is a demanding ideal; highly desirable and likely to be over-endorsed |

The facet-parallel structure (CT1 to CT4 in both self-report and tasks) is the right structure for a multitrait-multimethod test (P-2).

### 2.4 Creativity (CR-SR)

**Comparators.** Runco Ideational Behavior Scale (Runco, Plucker & Lim, 2001), closest to CR1 to CR3. Kaufman Domains of Creativity Scale (Kaufman, 2012). Short Scale of Creative Self (Karwowski, 2012), for creative self-efficacy. Self-rated creativity is known to relate only modestly to divergent-thinking performance (reviewed by Silvia et al., 2012; reviewer's confidence in the exact strength is low).

| Item | Issue |
|---|---|
| CR-SR-A02, B01, B02 | Fluency self-estimates need a comparison ("quickly", "many", "in a short time") that the student has no basis for |
| CR-SR-A06, B06 | Require knowing other people's ideas |
| CR-SR-B07 | Abstract wording ("turn a vague situation into a specific problem"); likely to be read in different ways in cognitive interviews |
| CR-SR-A08 | "I work only on the problems that I am given": in many course and work settings this is expected, so low scores may reflect context, not problem finding |

### 2.5 Communication (CM-SR)

**Comparators.** Validated self-reports of **written** clarity are scarce. Writing self-efficacy scales (for example Bruning et al., 2013: ideation, conventions, self-regulation) are the nearest; self-perceived communication competence scales (McCroskey & McCroskey, 1988) are mainly oral. Reviewer's confidence in this comparator set is moderate.

The items are concrete and behavioural, which is a strength.

| Item | Issue |
|---|---|
| CM-SR-B02 | "People often misunderstand what I mean": depends on how much feedback the student gets and on whether they attribute misunderstanding to language. Likely DIF by language background |
| CM-SR-B05 | Near-tautology (formal tone for a formal reader); expect a ceiling |
| CM-SR-A02 | Very specific checking habit; few students do it deliberately, so expect a floor; the item also teaches the habit |
| CM-SR-A06 | Mixing registers is often unnoticed by the writer; same insight problem as CT-SR-A06 |

---

## 3. Tasks

### 3.1 Collaboration

**CO-T1 situational judgement test.** Comparators: the Teamwork KSA Test (Stevens & Campion, 1999), and the SJT literature on instructions and scoring. Findings:

- "How effective is this response?" is a knowledge instruction. Knowledge-instruction SJTs correlate more with cognitive ability than "what would you do" instructions (McDaniel et al., 2007). CO-T1 will measure knowledge of effective team behaviour, not tendency; the result text should say so.
- Distance scoring of rating-format SJTs is affected by each person's elevation and scatter; standardising each person's ratings before comparing them with the key has improved validity and reduced group differences in published work (McDaniel, Psotka, Legree, Yost & Weekley, 2011). This bears directly on D-38; the evidence favours standardising, or scoring the rank order.
- Keys from an expert panel are standard. The panel should include people who have worked in multicultural teams, because the effectiveness of, for example, asking a quiet member directly (CO-T1-A01) is itself culturally variable. Record panel agreement per option and drop low-agreement options, not only items.

**CO-T2 hidden profile.** Comparators: the hidden-profile paradigm (Stasser & Titus, 1985; meta-analysis by Lu, Yuan & McLeod, 2012) and the PISA 2015 collaborative problem-solving assessment, which used computer agents with a stated framework (shared understanding, appropriate action, team organisation). Findings:

- With agents that never volunteer, that answer every question and that accept only the best option, the task has a deterministic optimal strategy: ask everyone about everything. Asking is free, so `elicitedProportion` and `pooling` reward thoroughness, not judgement about whom to ask. In real hidden profiles the difficulty is that discussion drifts to shared information and that others do not know what is unshared; these agents remove both.
- The strategy is disclosed after an assessment (P-1). The task can work once as a behavioural sample; as a repeated measure it becomes a memory test.
- One case, one binary decision (P-3).
- Compared with PISA, only "establishing shared understanding" is covered; "team organisation" (CO2) has no behavioural measure, as `docs/CONSTRUCTS.md` already states.

**Suggestions.** Make asking costly (a turn limit or time), have agents repeat shared facts unless steered, and add a second case per form. Report CO-T2 as a behavioural sample in a controlled exercise, as the results note already does.

### 3.2 Curiosity

**CU-T1 information seeking.** Comparator: Kang et al. (2009), who measured curiosity as willingness to pay a real cost (tokens with an alternative use, or waiting) for an answer, against self-rated curiosity and confidence.

- The cost here is a fixed budget of six unlocks out of sixteen, with no alternative use for a token and no waiting. Spending all six is free; the only choice is which six. The task therefore measures whether choices follow the student's own curiosity ratings, not how much effort they will spend to close a gap.
- The "gap" is defined partly by the student's own curiosity rating, so `gapAdvantage` measures consistency between stated curiosity and choice. A student who rates every question low (an incurious student) gets no score, rather than a low one. The construct is consistency, not level.
- Knowledge rating 1 ("Nothing") counts as a gap. In the information-gap account curiosity needs some knowledge, and Kang et al. found curiosity highest at intermediate confidence. D-32 is provisional; the pilot should test rating 1 separately.
- The questions draw on psychology, economics and politics findings that some students will have studied. Knowledge ratings will vary by programme of study, which is acceptable because they are self-rated, but the base rate of gaps will differ systematically.

**Suggestion.** Introduce a real cost (a waiting time per unlock, or tokens convertible to something else), and report the number of unlocks bought as the level measure beside `gapAdvantage`.

**CU-T2 question generation.** Comparators: the asking activity of the Torrance Tests of Creative Thinking (verbal), scored for fluency; question taxonomies that distinguish deep from shallow questions (Graesser & Person, 1994).

- The count of questions is a fluency score in English under time pressure (P-5).
- `explanatoryProportion` is decided by opening words. The rule set is transparent and the documentation states its limits honestly, but it is trivially learnable and practice teaches it (P-1). Planned manual review (D-34) does not exist.
- One scenario per form (P-3).

**Suggestion.** Score a sample of lines against a published deep-question scheme by two raters in the pilot, and report rule-to-rater agreement before `explanatoryProportion` is used for evaluation.

**CU3 has no task.** Openness to the unfamiliar is self-report only, as decided. For programme evaluation it is therefore a self-perception measure only.

### 3.3 Critical thinking

**CT-T1 selection task.** Comparators: the Wason selection-task literature; the Comprehensive Assessment of Rational Thinking (Stanovich, West & Toplak, 2016) for a broader reasoning battery.

- **Matching bias.** People tend to select the cards named in the rule, whatever the negations (Evans & Lynch, 1973). For the pattern "If P then not Q" (for example CT-T1-A02, "If the number is 3, then the letter is not M"), the matching answer (3 and M) is the correct answer. Those items are solved by a non-logical heuristic and will look easy; items with a negated antecedent will look hard for the same reason. Balancing negation patterns stops a fixed pattern scoring well, but it makes item difficulty a function of matching, not of reasoning.
- **Abstract floor.** Abstract versions are solved by a small minority of undergraduates in most studies. With four all-or-nothing abstract items, most students will score 0 on the abstract sub-score.
- **Deontic is a different process.** Deontic versions are often explained by pragmatic or social-contract schemas (Cheng & Holyoak, 1985; Cosmides, 1989), so the deontic sub-score measures something closer to applying familiar rules than to logical reasoning. Reporting them separately is right; calling both "logical reasoning" is not.
- Trainability (P-1).

**Suggestion.** Report matching-consistent items separately in the pilot; consider adding conditional inference or belief-bias syllogism items, which are less trainable by a single explanation and have a wider difficulty range.

**CT-T2 argument evaluation.** Comparators: the structure of Watson-Glaser, the Halpern Critical Thinking Assessment and the Cornell Critical Thinking Test (all proprietary; not to be copied, and none was). The items reviewed are clear and well keyed. Issues are length (8 items of 6 types) and that perspective-taking rests on two items (P-4).

**CT-T3 calibration and revision.** Comparators: the under/overconfidence component of Adult Decision-Making Competence (Bruine de Bruin, Parker & Fischhoff, 2007), which uses knowledge items with 50% to 100% confidence in the same way; the item-selection critique of overconfidence research (Gigerenzer, Hoffrage & Kleinbölting, 1991; Juslin, 1994).

- **Item selection creates overconfidence.** Six of ten items per form are "harder" items such as Venus's day and year, Greenland and the Congo, and Rome and New York, which are chosen because intuition misleads. Overconfidence measured on selected, misleading items is largely a property of the item set (the hard-easy effect). Mean `overconfidence` can be compared between sittings only on the same items; its level means little.
- **Revision measures reading, not updating.** On every revision item the evidence is true and points to the correct answer; for CT-T3-A04 it states both latitudes, which answers the question outright. A student who simply adopts whatever the evidence says scores the maximum `revisionGain`. The task never tests whether a student resists weak, irrelevant or misleading evidence, which is half of "appropriate revision" in the construct definition.
- **Knowledge confound.** Accuracy depends on general knowledge of astronomy and geography; Brier score mixes knowledge and calibration.

**Suggestion (D-73).** Add non-diagnostic and misleading evidence items, scored for appropriate non-revision; decompose the Brier score into calibration and resolution parts for group analysis.

**CT-T4 statistical reasoning.** Comparators: the probabilistic reasoning subtests of the Comprehensive Assessment of Rational Thinking; the Berlin Numeracy Test (Cokely et al., 2012). The base-rate items use natural frequencies ("90 out of every 100"), which make such problems much easier than probability formats (Gigerenzer & Hoffrage, 1995). That is a reasonable design choice but means the task measures reasoning under facilitation. Numeracy will be a strong confound; a brief numeracy measure in the pilot would show how much (P-2).

### 3.4 Creativity

**Comparators.** The alternate-uses task and its scoring literature: subjective top-two scoring (Silvia et al., 2008); the review of divergent-thinking scoring by Reiter-Palmon et al. (2019); automated semantic distance (Beaty & Johnson, 2021, SemDis).

- **Originality has no empirical basis yet.** The frequency tables are author estimates. Frequency-based originality also depends on the size of the norming sample. Until pilot norms exist the originality score is an opinion encoded as a table.
- **Fluency confound.** Mean points per idea (as here) avoids the worst of the summed-originality confound, but becomes unstable for students with few ideas.
- **Flexibility by keyword.** A category is assigned by keyword match in a 12-category taxonomy written for the tool, with no "Other". Validity of the assignment against human raters is unknown.
- **One object per form** (P-3).
- **Coaching** through "kinds not tried" (P-1).

**Suggestion.** In the pilot, have two trained raters score a sample of responses for originality (subjective scoring) and category, and report agreement with the automated scores before the automated scores are used for evaluation. If a semantic-distance model can ship as a static file, compare it too, as `docs/CONSTRUCTS.md` already allows.

**CR-T2 problem finding.** Problem construction research (for example Reiter-Palmon and colleagues) scores the quality of problem statements, not their number. CR-T2 counts problems and scores them against a provisional table; it is closer to a consequences or ideational fluency task than to problem construction. Reviewer's confidence in this comparator is moderate.

### 3.5 Communication

**Comparators.** Indirect (multiple-choice editing) and direct (rated writing) measures of writing. Indirect measures correlate with direct writing but measure editing knowledge and reading more than production.

- CM-T1 and CM-T2 are well built: single-dimension pairs, unmarked passages, keys balanced across positions, a shortening distractor. They measure recognition of clarity problems.
- **The productive task is unscored.** CM-T3 has no score, so for programme evaluation Communication is measured only receptively. The construct ("conveying meaning in writing") is about production. Until coach scoring of CM-T3 exists with inter-rater reliability, the Communication result should be named "recognising clear writing".
- CM-T2 facets rest on two items each (P-4).
- English reading confound (P-5), despite the deliberate choice of receptive tasks.

**Suggestion.** Plan a coach-scoring study of CM-T3 with two raters per rewrite on the existing checklist, and report agreement (for example weighted kappa or ICC) per checklist point.

---

## 4. Comparator instruments

These are suggested as **anchors for validity evidence**, not as replacements. Access terms must be checked for each (R-25); "public domain" is stated only where the reviewer is confident.

| Skill | Instrument | What it measures | Relation to this tool | Access (to check) |
|---|---|---|---|---|
| Collaboration | CATME-B (Ohland et al., 2012) | Behaviourally anchored peer and self ratings, five team-member dimensions | Criterion for CO-SR, CO-T1, CO-T2; the planned CO-T3 | Free to educational institutions through its own platform; terms to check |
| Collaboration | Teamwork KSA Test (Stevens & Campion, 1999) | Teamwork knowledge by SJT | Convergent for CO-T1 | Commercial; check |
| Collaboration | Voice behaviour scale (Van Dyne & LePine, 1998) | Speaking up with suggestions and concerns | Convergent for CO3 voice items | Published items; check |
| Collaboration | PISA 2015 CPS framework | Collaborative problem solving with computer agents | Design comparator for CO-T2 | Framework public; items released in part |
| Curiosity | Epistemic Curiosity, I-type and D-type (Litman, 2008) | Interest and deprivation curiosity | Convergent for CU1, CU-T1 | Published items; check |
| Curiosity | Five-Dimensional Curiosity Scale (Kashdan et al., 2018) | Five curiosity dimensions | Convergent for CU1, CU3 | Licence check already required by `docs/CONSTRUCTS.md` |
| Curiosity | Curiosity and Exploration Inventory-II (Kashdan et al., 2009) | Stretching and embracing | Convergent for CU1, CU3 | Check |
| Curiosity, critical thinking | Need for Cognition, short form (Cacioppo, Petty & Kao, 1984) | Enjoyment of effortful thinking | Convergent for CU and CT self-reports; discriminant check | Widely used in research; check |
| Critical thinking | Actively Open-minded Thinking (Stanovich & West, 1997; Haran et al., 2013) | Disposition to weigh evidence against one's own view | Convergent for CT2, CT3 self-report and CU3 (discriminant) | Published items; check |
| Critical thinking | Critical Thinking Disposition Scale (Sosu, 2013) | Critical openness, reflective scepticism | Convergent for CT-SR | Published items; check |
| Critical thinking | A-DMC (Bruine de Bruin et al., 2007) | Decision-making competence, including under/overconfidence | Convergent for CT-T3, CT-T4 | Research use; check |
| Critical thinking | Berlin Numeracy Test (Cokely et al., 2012) | Statistical numeracy | Convergent or covariate for CT-T4 | Free for research; check |
| Critical thinking | CART (Stanovich et al., 2016) | Rational thinking battery | Design comparator for CT-T1, CT-T3, CT-T4 | Check |
| Creativity | Runco Ideational Behavior Scale (Runco et al., 2001) | Self-reported ideation | Convergent for CR-SR | Published items; check |
| Creativity | K-DOCS (Kaufman, 2012) | Creativity across five domains | Discriminant (domain creativity is out of scope) | Published items; check |
| Creativity | Short Scale of Creative Self (Karwowski, 2012) | Creative self-efficacy and identity | Convergent for CR-SR | Check |
| Communication | Writing self-efficacy (Bruning et al., 2013) | Self-efficacy for ideation, conventions, self-regulation | Convergent for CM-SR | Check |
| All | IPIP scales (Goldberg et al., 2006) | Big Five and VIA-aligned scales | Discriminant check against personality (out of scope for every skill) | Public domain |
| All | A short social desirability measure | Socially desirable responding | Discriminant check for every self-report | Choose one with checked terms |

---

## 5. Recommendations in priority order

| # | Recommendation | For | Raised as |
|---|---|---|---|
| 1 | Stop the tool teaching scored strategies to evaluation cohorts before the end sitting, or record and model practice exposure | P-1 | D-69 |
| 2 | Add convergent, discriminant and criterion validity to the pilot with the anchors in section 4 | P-2 | D-70 |
| 3 | Collect an English reading measure and a reasoning or numeracy measure in the pilot | P-5 | D-75 |
| 4 | Two or more stimuli per form for CR-T1, CR-T2, CU-T2 and CO-T2 | P-3 | Pilot design, with D-70 |
| 5 | Report programme change at task level for cohorts only; no facet-level or individual evaluation claims | P-4 | Already the rule (CLAUDE.md); restated |
| 6 | Retrospective items: same wording as a matched "now" item, single-barrelled, or excluded from evaluation | P-7 | D-71 |
| 7 | Frequency scale for behaviour items, piloted against the agreement scale | P-8 | D-72 |
| 8 | CT-T3: add non-diagnostic and misleading evidence; treat level of overconfidence as item-set dependent | 3.3 | D-73 |
| 9 | CT-T1: analyse matching-consistent items separately; consider adding conditional inference or belief-bias items | 3.3 | D-74 |
| 10 | CO-T1: standardise ratings within person or score rank order (evidence for D-38) | 3.1 | D-38 (existing) |
| 11 | CU-T1: add a real cost; report unlocks bought as a level measure | 3.2 | With D-32 (existing) |
| 12 | Revise or confirm the self-report items listed in section 2 in cognitive interviews | 2 | R-24 |

---

## References

From memory; to be checked (R-25).

- Beaty, R. E., & Johnson, D. R. (2021). Automating creativity assessment with SemDis. *Behavior Research Methods, 53*, 757–780.
- Bruine de Bruin, W., Parker, A. M., & Fischhoff, B. (2007). Individual differences in adult decision-making competence. *Journal of Personality and Social Psychology, 92*(5), 938–956.
- Bruning, R., Dempsey, M., Kauffman, D. F., McKim, C., & Zumbrunn, S. (2013). Examining dimensions of self-efficacy for writing. *Journal of Educational Psychology, 105*(1), 25–38.
- Cacioppo, J. T., & Petty, R. E. (1982). The need for cognition. *Journal of Personality and Social Psychology, 42*(1), 116–131.
- Cacioppo, J. T., Petty, R. E., & Kao, C. F. (1984). The efficient assessment of need for cognition. *Journal of Personality Assessment, 48*(3), 306–307.
- Campbell, D. T., & Fiske, D. W. (1959). Convergent and discriminant validation by the multitrait-multimethod matrix. *Psychological Bulletin, 56*(2), 81–105.
- Cheng, P. W., & Holyoak, K. J. (1985). Pragmatic reasoning schemas. *Cognitive Psychology, 17*(4), 391–416.
- Cokely, E. T., Galesic, M., Schulz, E., Ghazal, S., & Garcia-Retamero, R. (2012). Measuring risk literacy: The Berlin Numeracy Test. *Judgment and Decision Making, 7*(1), 25–47.
- Cosmides, L. (1989). The logic of social exchange. *Cognition, 31*(3), 187–276.
- Evans, J. St. B. T., & Lynch, J. S. (1973). Matching bias in the selection task. *British Journal of Psychology, 64*(3), 391–397.
- Gigerenzer, G., & Hoffrage, U. (1995). How to improve Bayesian reasoning without instruction: Frequency formats. *Psychological Review, 102*(4), 684–704.
- Gigerenzer, G., Hoffrage, U., & Kleinbölting, H. (1991). Probabilistic mental models. *Psychological Review, 98*(4), 506–528.
- Goldberg, L. R., et al. (2006). The international personality item pool and the future of public-domain personality measures. *Journal of Research in Personality, 40*(1), 84–96.
- Graesser, A. C., & Person, N. K. (1994). Question asking during tutoring. *American Educational Research Journal, 31*(1), 104–137.
- Haran, U., Ritov, I., & Mellers, B. A. (2013). The role of actively open-minded thinking in information acquisition, accuracy, and calibration. *Judgment and Decision Making, 8*(3), 188–201.
- Heine, S. J., Lehman, D. R., Peng, K., & Greenholtz, J. (2002). What's wrong with cross-cultural comparisons of subjective Likert scales? The reference-group effect. *Journal of Personality and Social Psychology, 82*(6), 903–918.
- Hill, L. G., & Betz, D. L. (2005). Revisiting the retrospective pretest. *American Journal of Evaluation, 26*(4), 501–517.
- Howard, G. S. (1980). Response-shift bias: A problem in evaluating interventions with pre/post self-reports. *Evaluation Review, 4*(1), 93–106.
- Juslin, P. (1994). The overconfidence phenomenon as a consequence of informal experimenter-guided selection of almanac items. *Organizational Behavior and Human Decision Processes, 57*(2), 226–246.
- Kang, M. J., et al. (2009). The wick in the candle of learning. *Psychological Science, 20*(8), 963–973.
- Karwowski, M. (2012). Did curiosity kill the cat? Relationship between trait curiosity, creative self-efficacy and creative personal identity. *Europe's Journal of Psychology, 8*(4), 547–558. (Reviewer's confidence that this is the source of the short scale is moderate.)
- Kashdan, T. B., et al. (2009). The curiosity and exploration inventory-II. *Journal of Research in Personality, 43*(6), 987–998.
- Kashdan, T. B., et al. (2018). The five-dimensional curiosity scale. *Journal of Research in Personality, 73*, 130–149.
- Kaufman, J. C. (2012). Counting the muses: Development of the Kaufman Domains of Creativity Scale (K-DOCS). *Psychology of Aesthetics, Creativity, and the Arts, 6*(4), 298–308.
- Litman, J. A. (2008). Interest and deprivation factors of epistemic curiosity. *Personality and Individual Differences, 44*(7), 1585–1595.
- Litman, J. A., & Spielberger, C. D. (2003). Measuring epistemic curiosity and its diversive and specific components. *Journal of Personality Assessment, 80*(1), 75–86.
- Loewenstein, G. (1994). The psychology of curiosity. *Psychological Bulletin, 116*(1), 75–98.
- Lu, L., Yuan, Y. C., & McLeod, P. L. (2012). Twenty-five years of hidden profiles in group decision making: A meta-analysis. *Personality and Social Psychology Review, 16*(1), 54–75.
- Mabe, P. A., & West, S. G. (1982). Validity of self-evaluation of ability: A review and meta-analysis. *Journal of Applied Psychology, 67*(3), 280–296.
- McCroskey, J. C., & McCroskey, L. L. (1988). Self-report as an approach to measuring communication competence. *Communication Research Reports, 5*(2), 108–113.
- McDaniel, M. A., Hartman, N. S., Whetzel, D. L., & Grubb, W. L. (2007). Situational judgment tests, response instructions, and validity: A meta-analysis. *Personnel Psychology, 60*(1), 63–91.
- McDaniel, M. A., Psotka, J., Legree, P. J., Yost, A. P., & Weekley, J. A. (2011). Toward an understanding of situational judgment item validity and group differences. *Journal of Applied Psychology, 96*(2), 327–336.
- Ohland, M. W., et al. (2012). The Comprehensive Assessment of Team Member Effectiveness. *Academy of Management Learning & Education, 11*(4), 609–630.
- Pronin, E., Lin, D. Y., & Ross, L. (2002). The bias blind spot. *Personality and Social Psychology Bulletin, 28*(3), 369–381.
- Reiter-Palmon, R., Forthmann, B., & Barbot, B. (2019). Scoring divergent thinking tests: A review and systematic framework. *Psychology of Aesthetics, Creativity, and the Arts, 13*(2), 144–152.
- Ross, M. (1989). Relation of implicit theories to the construction of personal histories. *Psychological Review, 96*(2), 341–357.
- Runco, M. A., Plucker, J. A., & Lim, W. (2001). Development and psychometric integrity of a measure of ideational behavior. *Creativity Research Journal, 13*(3–4), 393–400.
- Silvia, P. J., et al. (2008). Assessing creativity with divergent thinking tasks: Exploring the reliability and validity of new subjective scoring methods. *Psychology of Aesthetics, Creativity, and the Arts, 2*(2), 68–85.
- Silvia, P. J., Wigert, B., Reiter-Palmon, R., & Kaufman, J. C. (2012). Assessing creativity with self-report scales: A review and empirical evaluation. *Psychology of Aesthetics, Creativity, and the Arts, 6*(1), 19–34.
- Sosu, E. M. (2013). The development and psychometric validation of a Critical Thinking Disposition Scale. *Thinking Skills and Creativity, 9*, 107–119.
- Stanovich, K. E., & West, R. F. (1997). Reasoning independently of prior belief and individual differences in actively open-minded thinking. *Journal of Educational Psychology, 89*(2), 342–357.
- Stanovich, K. E., West, R. F., & Toplak, M. E. (2013). Myside bias, rational thinking, and intelligence. *Current Directions in Psychological Science, 22*(4), 259–264.
- Stanovich, K. E., West, R. F., & Toplak, M. E. (2016). *The rationality quotient*. MIT Press.
- Stasser, G., & Titus, W. (1985). Pooling of unshared information in group decision making. *Journal of Personality and Social Psychology, 48*(6), 1467–1478.
- Stevens, M. J., & Campion, M. A. (1994). The knowledge, skill, and ability requirements for teamwork. *Journal of Management, 20*(2), 503–530.
- Stevens, M. J., & Campion, M. A. (1999). Staffing work teams: Development and validation of a selection test for teamwork settings. *Journal of Management, 25*(2), 207–228.
- Van Dyne, L., & LePine, J. A. (1998). Helping and voice extra-role behaviors. *Academy of Management Journal, 41*(1), 108–119.
- Wong, N., Rindfleisch, A., & Burroughs, J. E. (2003). Do reverse-worded items confound measures in cross-cultural consumer research? *Journal of Consumer Research, 30*(1), 72–91.
- Zell, E., & Krizan, Z. (2014). Do people have insight into their abilities? A metasynthesis. *Perspectives on Psychological Science, 9*(2), 111–125.
