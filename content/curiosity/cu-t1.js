// Information-seeking items for Curiosity (CU-T1, facet CU1; docs/CONSTRUCTS.md section 2). DRAFT.
//
// Each item is a question with a short answer. The student first rates, for every question, how
// much they already know about the answer and how curious they are about it (1 to 5 each). They
// then spend a limited budget of tokens (6 per form, 2 in practice) to unlock the answers they
// choose. Choices are scored against the student's own ratings (docs/SCORING.md, Curiosity tasks),
// never against any author label of "novelty" (audit A-2, B-3).
//
// Facts. Every answer was written for this tool and checked on 29 November 2026 against the
// sources in `sources`, through web searches whose results quoted or summarised those sources;
// the full texts were not opened from the build environment. A person must confirm every answer
// against its sources before the items are used (docs/OPEN-DECISIONS.md R-14). Figures the search
// could not confirm were left out of the answers. No legacy Information Gap topic text is reused
// (audit A-3): none of the prototype's fifteen topics appears here.
//
// Contested questions (`contested: true`) say in the answer that the question is contested or
// debated, and cite at least two sources on different sides (audit A-3; checked by
// tests/curiosity.test.mjs). Political questions are factual and non-partisan, and none depends on
// one country's institutions (docs/REVIEW-CHECKLIST.md, section 3).
//
// Item fields (src/skills/curiosity/seek.js, seek-score.js; docs/ITEM-BANK.md):
//   domain      business, psychology, economics, politics, science, history, language or health;
//               shown above the question
//   question    the question, rated before any answer is seen
//   answer      plain text, at most 110 words, shown when unlocked
//   contested   true if researchers disagree about the answer
//   sources     [{ ref, url }]: the reference and a page that gives or describes it (url may be
//               null for a book)
//   checked     date the answer was checked against the sources
//
// Forms A and B are parallel: 16 questions each, with the same domains (3 business, 3 psychology,
// 3 economics, 3 politics, and 1 each of science, history, language and health) and 5 contested
// questions each, in the same domains (business, psychology, economics, politics, history). The
// rating order is shuffled per sitting.

const CHECKED = '2026-11-29';
const s = (ref, url = null) => ({ ref, url });
const item = (id, domain, question, answer, sources, contested = false) => ({
  id, status: 'draft', domain, question, answer, contested, sources, checked: CHECKED,
});

export const DOMAINS = Object.freeze({
  business: 'Business',
  psychology: 'Psychology',
  economics: 'Economics',
  politics: 'Politics',
  science: 'Science',
  history: 'History',
  language: 'Language',
  health: 'Health',
});

export const formA = [
  item('CU-T1-A01', 'business',
    'Why do so many prices end in .99?',
    'One tested reason is the left-digit effect. When people compare prices, they pay most attention to the first digit. In experiments by Thomas and Morwitz (2005), a price such as 2.99 was judged much lower than 3.00, although the difference is one cent. The effect appeared only when the first digit changed, as in 2.99 against 3.00. It was also found with numbers that were not prices.',
    [s('Thomas, M., & Morwitz, V. (2005). Penny wise and pound foolish: The left-digit effect in price cognition. Journal of Consumer Research, 32(1), 54-64. doi:10.1086/429600', 'https://ideas.repec.org/a/oup/jconrs/v32y2005i1p54-64.html')]),
  item('CU-T1-A02', 'business',
    'Do companies that are first into a new market usually win?',
    'Many business books say so, but the evidence is contested. Earlier studies found that market pioneers kept larger market shares. Golder and Tellis (1993) argued that those studies left out pioneers that had failed and disappeared. Using historical records of about 500 brands in 50 product categories, they found that almost half of the pioneers failed. Researchers still debate how large any first-mover advantage is, and it seems to depend on the market.',
    [s('Golder, P. N., & Tellis, G. J. (1993). Pioneer advantage: Marketing logic or marketing legend? Journal of Marketing Research, 30(2), 158-170.', 'https://www.jstor.org/stable/3172825'),
      s('Tuck School of Business, Dartmouth: "Data speaks volumes, if you know how to listen" (on Golder\'s historical method)', 'https://tuck.dartmouth.edu/news/articles/data-speaks-volumes-if-you-know-how-to-listen')], true),
  item('CU-T1-A03', 'business',
    'Why do people value furniture they have built themselves?',
    'Norton, Mochon and Ariely (2012) called this the IKEA effect. In their experiments, people who assembled IKEA boxes, folded origami or built Lego sets were willing to pay more for their own creations than for identical items they had not built. The effect disappeared when people failed to finish, or built something and then took it apart. Effort seems to increase value mainly when it ends in success.',
    [s('Norton, M. I., Mochon, D., & Ariely, D. (2012). The IKEA effect: When labor leads to love. Journal of Consumer Psychology, 22(3), 453-460. doi:10.1016/j.jcps.2011.08.002', 'https://papers.ssrn.com/abstract=1777100')]),
  item('CU-T1-A04', 'psychology',
    'Do we remember unfinished tasks better than finished ones?',
    'In the 1920s, Bluma Zeigarnik reported that people remembered interrupted tasks better than completed ones. This "Zeigarnik effect" is often repeated, but it is contested: later studies have found it hard to replicate. A meta-analysis by Ghibellini and Meier (2025) found no general memory advantage for unfinished tasks. It did find a general tendency to go back to interrupted tasks and finish them, which is known as the Ovsiankina effect.',
    [s('Ghibellini and Meier (2025). Interruption, recall and resumption: A meta-analysis of the Zeigarnik and Ovsiankina effects. Humanities and Social Sciences Communications, 12. doi:10.1057/s41599-025-05000-w', 'https://doi.org/10.1057/s41599-025-05000-w'),
      s('Zeigarnik effect: overview of the original studies and later replications', 'https://en.wikipedia.org/wiki/Zeigarnik_effect')], true),
  item('CU-T1-A05', 'psychology',
    'Is reading your notes again the best way to revise?',
    'Usually not. In a study by Roediger and Karpicke (2006), students read short passages about science. Some then read them again; others tried to write down what they remembered. On a test five minutes later, reading again gave better recall. On tests two days and one week later, the students who had practised recalling remembered more. Trying to recall information strengthens memory more than reading it again. This is called the testing effect.',
    [s('Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term retention. Psychological Science, 17(3), 249-255. doi:10.1111/j.1467-9280.2006.01693.x', 'https://pubmed.ncbi.nlm.nih.gov/16507066/')]),
  item('CU-T1-A06', 'psychology',
    'Do other people notice our mistakes and appearance as much as we think?',
    'Usually they notice much less. Gilovich, Medvec and Savitsky (2000) asked students to wear a T-shirt they found embarrassing into a room of other students. Afterwards, the students who wore it estimated how many people had noticed the shirt. Their estimates were much higher than the number who really noticed it. The researchers called this the spotlight effect: we overestimate how much others pay attention to us.',
    [s('Gilovich, T., Medvec, V. H., & Savitsky, K. (2000). The spotlight effect in social judgment: An egocentric bias in estimates of the salience of one\'s own actions and appearance. Journal of Personality and Social Psychology, 78(2), 211-222.', 'https://www.kellogg.northwestern.edu/academics-research/research/detail/2000/the-spotlight-effect-in-social-judgment-an-egocentric-bias/')]),
  item('CU-T1-A07', 'economics',
    'Why do central banks raise interest rates when prices are rising quickly?',
    'Higher interest rates make borrowing more expensive and saving more rewarding, so households and firms tend to spend less. When spending slows, businesses are less able to raise their prices, and inflation falls. Higher rates can also raise the value of the currency, which makes imported goods cheaper. The effect is slow: the Bank of England says it usually takes up to two years to work fully.',
    [s('Bank of England: "How do higher interest rates help to lower inflation?"', 'https://www.bankofengland.co.uk/explainers/how-do-higher-interest-rates-help-to-lower-inflation')]),
  item('CU-T1-A08', 'economics',
    'Are shared resources, such as fishing grounds, always overused?',
    'In 1968 Garrett Hardin argued that they tend to be: each user gains from taking more, while the cost is shared by everyone. He called this the "tragedy of the commons". Elinor Ostrom studied communities, from irrigation systems to fisheries and mountain pastures, that managed shared resources well, using their own rules and checking each other\'s use. In 2009 she became the first woman to receive the Nobel memorial prize in economics.',
    [s('Hardin, G. (1968). The tragedy of the commons. Science, 162(3859), 1243-1248.'),
      s('Ostrom, E. (1990). Governing the Commons: The Evolution of Institutions for Collective Action. Cambridge University Press.'),
      s('The Sveriges Riksbank Prize in Economic Sciences in Memory of Alfred Nobel 2009', 'https://www.nobelprize.org/prizes/economic-sciences/2009/summary/'),
      s('Econlib: Elinor Ostrom', 'https://www.econlib.org/library/Enc/bios/Ostrom.html')]),
  item('CU-T1-A09', 'economics',
    'Does raising the minimum wage reduce the number of jobs?',
    'Simple theory predicts that it does, but the evidence is contested. Card and Krueger (1994) compared fast-food restaurants in a US state where the minimum wage rose with restaurants in a neighbouring state where it did not, and found no fall in jobs. Neumark and Wascher (2000), using payroll records, found a fall. A large later study of many increases (Cengiz and others, 2019) found that the number of low-wage jobs stayed about the same. Economists still disagree.',
    [s('Card, D., & Krueger, A. B. (1994). Minimum wages and employment: A case study of the fast-food industry in New Jersey and Pennsylvania. American Economic Review, 84(4), 772-793.', 'https://www.nber.org/papers/w4509'),
      s('Neumark, D., & Wascher, W. The effect of New Jersey\'s minimum wage increase on fast-food employment: A re-evaluation using payroll records. NBER Working Paper 5224; published as a comment in American Economic Review, 90(5), 2000.', 'https://www.nber.org/papers/w5224'),
      s('Cengiz, D., Dube, A., Lindner, A., & Zipperer, B. (2019). The effect of minimum wages on low-wage jobs. Quarterly Journal of Economics, 134(3), 1405-1454.', 'https://www.nber.org/papers/w25434')], true),
  item('CU-T1-A10', 'politics',
    'Why do parties in two-party elections often move towards the centre?',
    'One explanation starts from the median voter theorem, set out by Duncan Black in 1948. If voters can be placed along one line from left to right, and each prefers the option closest to them, the position of the voter in the middle cannot be beaten in a majority vote. Anthony Downs (1957) argued that parties competing for votes therefore have a reason to move towards the middle. Both arguments rest on strong assumptions that real elections often do not meet.',
    [s('Black, D. (1948). On the rationale of group decision-making. Journal of Political Economy, 56(1), 23-34.'),
      s('Downs, A. (1957). An Economic Theory of Democracy. Harper.'),
      s('Median voter theorem: overview and history', 'https://en.wikipedia.org/wiki/Median_voter_theorem')]),
  item('CU-T1-A11', 'politics',
    'Why do some countries have two main political parties while others have many?',
    'Maurice Duverger observed in the 1950s that elections where the candidate with the most votes in each district wins tend to produce two main parties, while proportional representation allows many. Voters avoid wasting votes on small parties, and small parties win few seats. This is called Duverger\'s law, but it is a tendency, not a rule: Riker (1982) noted that Canada and India kept several strong parties under this voting system.',
    [s('Riker, W. H. (1982). The two-party system and Duverger\'s law: An essay on the history of political science. American Political Science Review, 76(4), 753-766.', 'https://www.cambridge.org/core/journals/american-political-science-review/article/twoparty-system-and-duvergers-law-an-essay-on-the-history-of-political-science/3CA289C649AFCB8D4CC8F430FC292CC3'),
      s('Duverger\'s law: overview', 'https://en.wikipedia.org/wiki/Duverger%27s_law')]),
  item('CU-T1-A12', 'politics',
    'Why have established democracies rarely fought wars against each other?',
    'Many researchers accept the pattern, but its explanation is contested. Michael Doyle (1986), drawing on the philosopher Immanuel Kant, linked it to what democracies share: representative government, respect for rights, and economic ties. Sebastian Rosato (2003) argued that these explanations do not hold up when examined closely. Doyle and others replied that Rosato treats separately reasons that work together, and misreads theories that only claim what is likely. The debate continues.',
    [s('Doyle, M. W. (1986). Liberalism and world politics. American Political Science Review, 80(4), 1151-1169.'),
      s('Rosato, S. (2003). The flawed logic of democratic peace theory. American Political Science Review, 97(4), 585-602.', 'https://www.belfercenter.org/publication/flawed-logic-democratic-peace-theory'),
      s('Doyle, M. W. Three pillars of the liberal peace. American Political Science Review (a reply to Rosato).', 'https://www.cambridge.org/core/journals/american-political-science-review/article/abs/three-pillars-of-the-liberal-peace/B704A7319ADFE0208E0B3D0FFB30A860')], true),
  item('CU-T1-A13', 'science',
    'Why is the sky blue?',
    'Sunlight contains all colours. As it passes through the air, the tiny gas molecules scatter short wavelengths, such as blue, much more strongly than long wavelengths, such as red. This is called Rayleigh scattering. The scattered blue light reaches our eyes from every part of the sky. Violet light is scattered even more, but our eyes are more sensitive to blue, so the sky looks blue.',
    [s('NASA Space Place: "Why is the sky blue?"', 'https://spaceplace.nasa.gov/blue-sky/en/'),
      s('Royal Museums Greenwich: "Why is the sky blue?"', 'https://www.rmg.co.uk/stories/space-astronomy/why-sky-blue')]),
  item('CU-T1-A14', 'history',
    'Why are the letters on a keyboard in the order QWERTY?',
    'The layout comes from typewriters of the 1870s. A popular story says it was chosen to stop the machine\'s metal arms from jamming, and that a better layout, Dvorak, failed only because everyone already knew QWERTY. Paul David (1985) used it as an example of a market locked into a worse standard. Liebowitz and Margolis (1990) found almost no reliable evidence that Dvorak is faster. The history, and the lesson drawn from it, remain disputed.',
    [s('David, P. A. (1985). Clio and the economics of QWERTY. American Economic Review, 75(2), 332-337.'),
      s('Liebowitz, S. J., & Margolis, S. E. (1990). The fable of the keys. Journal of Law and Economics, 33(1), 1-25.', 'https://personal.utdallas.edu/~liebowit/keys1.html')], true),
  item('CU-T1-A15', 'language',
    'Why do so many languages have a word like "mama" for mother?',
    'Unrelated languages often use sounds such as "ma", "pa" and "ta" in words for parents. Murdock (1959) documented this pattern across many languages. The linguist Roman Jakobson argued that these are among the first sounds babies make, so adults link a baby\'s early syllables to the parents. The pattern is common but not universal: in many Australian languages, "mama" means father, not mother.',
    [s('Murdock, G. P. (1959). Cross-language parallels in parental kin terms. Anthropological Linguistics, 1, 1-5.', 'https://hraf.yale.edu/documents/745'),
      s('Jakobson, R. (1962). Why "mama" and "papa"? In Selected Writings I: Phonological Studies. Mouton.'),
      s('Hendery, R., & McConvell, P. Mama and papa in Indigenous Australia.', 'https://researchers.westernsydney.edu.au/en/publications/mama-and-papa-in-indigenous-australia/')]),
  item('CU-T1-A16', 'health',
    'Why does the body raise its temperature when we are ill?',
    'Fever is controlled by the brain, which raises the body\'s target temperature in response to infection. It is not only a side effect. Fever is found in many animals, including cold-blooded ones, which move to warmer places when infected. Research reviewed by Evans, Repasky and Fisher (2015) shows that higher temperatures help several parts of the immune system to work. Fever also has costs, and a very high fever can be dangerous.',
    [s('Evans, S. S., Repasky, E. A., & Fisher, D. T. (2015). Fever and the thermal regulation of immunity: The immune system feels the heat. Nature Reviews Immunology, 15(6), 335-349. doi:10.1038/nri3843', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4786079')]),
];

export const formB = [
  item('CU-T1-B01', 'business',
    'Why might a shop offer a product that almost nobody buys?',
    'Adding a clearly worse option can change how people choose between the others. Huber, Payne and Puto (1982) showed that adding an option that is worse in every way than one product, but not worse than another, makes people more likely to choose the product it is worse than. This is called the decoy effect. It breaks a basic rule of rational choice: adding an option nobody wants should not change choices between the rest.',
    [s('Huber, J., Payne, J. W., & Puto, C. (1982). Adding asymmetrically dominated alternatives: Violations of regularity and the similarity hypothesis. Journal of Consumer Research, 9(1), 90-98. doi:10.1086/208899', 'https://econpapers.repec.org/RePEc:oup:jconrs:v:9:y:1982:i:1:p:90-98')]),
  item('CU-T1-B02', 'business',
    'Do companies with more diverse leaders make more profit?',
    'This is contested. Reports by the consultancy McKinsey found that companies with more ethnically diverse executive teams were more likely to be more profitable. Green and Hand (2024) repeated the analysis with public data on large US companies and found no statistically significant link. They also argued that the direction may be reversed: successful firms may be the ones that diversify. A correlation alone cannot show that diversity causes profit, or that it does not.',
    [s('Green, J., & Hand, J. R. M. (2024). McKinsey\'s Diversity Matters/Delivers/Wins results revisited. Econ Journal Watch, 21(1), 5-34.', 'https://econjwatch.org/articles/mckinsey-s-diversity-matters-delivers-wins-results-revisited'),
      s('McKinsey & Company (2020). Diversity Wins: How Inclusion Matters.')], true),
  item('CU-T1-B03', 'business',
    'Why do brainstorming groups often produce fewer ideas than the same number of people working alone?',
    'Diehl and Stroebe (1987) tested three explanations: people leaving the work to others, fear of being judged, and "production blocking". In a group only one person can speak at a time, so the others wait, and they forget or hold back ideas. Their experiments showed that production blocking explained most of the loss. Writing ideas down separately before sharing them is one way to reduce it.',
    [s('Diehl, M., & Stroebe, W. (1987). Productivity loss in brainstorming groups: Toward the solution of a riddle. Journal of Personality and Social Psychology, 53(3), 497-509.', 'https://www.uni-muenster.de/imperia/md/content/psyifp/aeechterhoff/wintersemester2011-12/seminarthemenfelderdersozialpsychologie/08_diehl_stoebe_productivityloss-brainstorming_jpsp1987.pdf')]),
  item('CU-T1-B04', 'psychology',
    'Can standing in a confident pose change your hormones?',
    'This is contested. A 2010 study by Carney, Cuddy and Yap reported that briefly holding "power poses" raised testosterone and lowered cortisol. A larger replication by Ranehill and others (2015), with 200 participants, found no effect on either hormone, although people did report feeling more powerful. In 2016 Dana Carney, the first author of the original study, said she no longer believed the effects were real. Some researchers still defend a narrower claim about feelings.',
    [s('Ranehill, E., and others (2015). Assessing the robustness of power posing. Psychological Science.', 'https://www.zne.uzh.ch/dam/jcr:e5fc4c3c-d50e-4aa9-96ab-4389e426d20d/Psychological%20Science-2015-Ranehill-0956797614553946.pdf'),
      s('Carney, D. R. (2016). My position on "power poses".', 'https://faculty.haas.berkeley.edu/dana_carney/pdf_my%20position%20on%20power%20poses.pdf'),
      s('Power posing: overview of the original study, replications and responses', 'https://en.wikipedia.org/wiki/Power_posing')], true),
  item('CU-T1-B05', 'psychology',
    'Can people do two tasks at once as well as one?',
    'Usually not. When people switch from one task to another, they are slower, and usually make more mistakes, just after the switch. This is called the switch cost. Monsell (2003) reviewed this research: the cost becomes smaller when people have time to prepare for the switch, but it does not disappear. What feels like doing two things at once is often fast switching between them, and each switch has a cost.',
    [s('Monsell, S. (2003). Task switching. Trends in Cognitive Sciences, 7(3), 134-140. doi:10.1016/S1364-6613(03)00028-7', 'https://pubmed.ncbi.nlm.nih.gov/12639695/')]),
  item('CU-T1-B06', 'psychology',
    'How much do other people\'s answers change what we say we see?',
    'In Solomon Asch\'s experiments in the 1950s, a student had to say which of three lines was the same length as another line. The answer was obvious, but the other people in the room, who were working with the researcher, sometimes all gave the same wrong answer. Many participants went along with the group at least once, while about a quarter never did. His report described independence as well as conformity.',
    [s('Asch, S. E. (1956). Studies of independence and conformity: I. A minority of one against a unanimous majority. Psychological Monographs, 70(9).'),
      s('The Psychologist (British Psychological Society): "The line between conformity and resistance"', 'https://www.bps.org.uk/psychologist/line-between-conformity-and-resistance')]),
  item('CU-T1-B07', 'economics',
    'Why do people often want more to sell something than they would pay to buy it?',
    'Kahneman, Knetsch and Thaler (1990) gave coffee mugs to half of the participants at random and let them trade. Standard theory predicted that about half of the mugs would change hands, but far fewer did: owners asked much more than buyers were willing to pay. Owning an object seems to make it more valuable to us. This is called the endowment effect.',
    [s('Kahneman, D., Knetsch, J. L., & Thaler, R. H. (1990). Experimental tests of the endowment effect and the Coase theorem. Journal of Political Economy, 98(6), 1325-1348.', 'https://ideas.repec.org/a/ucp/jpolec/v98y1990i6p1325-48.html')]),
  item('CU-T1-B08', 'economics',
    'Why can trade help a country that is better at producing everything?',
    'David Ricardo (1817) used the example of England and Portugal producing cloth and wine. In his example, Portugal needed less labour for both goods. Both countries could still gain if Portugal made more wine, where its advantage was largest, England made more cloth, and they traded. What matters is the relative cost of each good, not the absolute cost. This is the principle of comparative advantage.',
    [s('Ricardo, D. (1817). On the Principles of Political Economy and Taxation, chapter 7, On foreign trade.'),
      s('Comparative advantage: Ricardo\'s example', 'https://en.wikipedia.org/wiki/Comparative_advantage')]),
  item('CU-T1-B09', 'economics',
    'Does more money make people happier?',
    'This has been debated. Kahneman and Deaton (2010) found that day-to-day happiness rose with income but levelled off above a certain income. Killingsworth (2021), using a different method, found no such levelling off. In 2023 the two sides worked together and found that both results can be true: for the least happy people, happiness stops rising above a certain income, while for most others it keeps rising. The answer depends on who is asked and how happiness is measured.',
    [s('Kahneman, D., & Deaton, A. (2010). High income improves evaluation of life but not emotional well-being. PNAS, 107(38), 16489-16493.'),
      s('Killingsworth, M. A. (2021). Experienced well-being rises with income, even above $75,000 per year. PNAS, 118(4).'),
      s('Killingsworth, M. A., Kahneman, D., & Mellers, B. (2023). Income and emotional well-being: A conflict resolved. PNAS, 120(10). doi:10.1073/pnas.2208661120', 'https://doi.org/10.1073/pnas.2208661120')], true),
  item('CU-T1-B10', 'politics',
    'Why do people vote when one vote almost never decides the result?',
    'Anthony Downs (1957) pointed out that, for a voter who only counts personal costs and benefits, the effort of voting usually outweighs the tiny chance of changing the result. This puzzle is often called the paradox of voting. Riker and Ordeshook (1968) proposed that people also gain something from the act of voting itself, such as the sense of having done their duty as citizens. Researchers still debate how well this explains why people vote.',
    [s('Downs, A. (1957). An Economic Theory of Democracy. Harper.'),
      s('Riker, W. H., & Ordeshook, P. C. (1968). A theory of the calculus of voting. American Political Science Review, 62(1), 25-42.', 'https://www.cambridge.org/core/journals/american-political-science-review/article/abs/theory-of-the-calculus-of-voting/F32A6F556750C8207E920CE9D0850A2E')]),
  item('CU-T1-B11', 'politics',
    'Why do organisations that start out democratic often end up run by a small group?',
    'Robert Michels (1911) studied European socialist parties. He argued that every large organisation needs leaders and full-time staff, who gain knowledge and control that ordinary members lack. He called this the "iron law of oligarchy". Later researchers found exceptions: Seymour Martin Lipset and colleagues (1956) studied a trade union that stayed democratic. Whether the "law" holds generally is still discussed.',
    [s('Britannica: Political Parties: A Sociological Study of the Oligarchical Tendencies of Modern Democracy', 'https://www.britannica.com/topic/Political-Parties-A-Sociological-Study-of-the-Oligarchical-Tendencies-of-Modern-Democracy'),
      s('Iron law of oligarchy: overview, including Lipset, Trow and Coleman, Union Democracy (1956)', 'https://en.wikipedia.org/wiki/Iron_law_of_oligarchy')]),
  item('CU-T1-B12', 'politics',
    'Do economic sanctions make governments change their policies?',
    'The evidence is contested. A large study by Hufbauer, Schott and Elliott (1990) counted 40 successes in 115 cases, about a third. Robert Pape (1997) re-examined the 40 successes and argued that only 5 stood up, so sanctions worked less than 5 per cent of the time. Elliott replied that the study asked whether sanctions contributed to an outcome, not whether they alone caused it. The answer depends partly on how success is defined.',
    [s('Pape, R. A. (1997). Why economic sanctions do not work. International Security, 22(2), 90-136.', 'https://muse.jhu.edu/article/446841/summary'),
      s('Hufbauer, G. C., Schott, J. J., & Elliott, K. A. (1990). Economic Sanctions Reconsidered (2nd ed.). Institute for International Economics.'),
      s('Pape, R. A. (1998). Why economic sanctions still do not work. International Security, 23(1), 66-77 (reply to Elliott, 1998).', 'https://www.belfercenter.org/publication/why-economic-sanctions-still-do-not-work')], true),
  item('CU-T1-B13', 'science',
    'Why does ice float on water?',
    'Most substances are denser as solids than as liquids, but water is unusual. When water freezes, hydrogen bonds hold its molecules in an open, regular pattern, with more space between them than in the liquid. As a result, ice is about 9 per cent less dense than liquid water, so it floats. This is why lakes freeze from the top down, and fish can survive in the water below the ice.',
    [s('USGS Water Science School: "Water density"', 'https://www.usgs.gov/special-topics/water-science-school/science/water-density'),
      s('LibreTexts Chemistry: "Structure of ice"', 'https://chem.libretexts.org/Bookshelves/Introductory_Chemistry/Introductory_Chemistry_(CK-12)/15%3A_Water/15.02%3A_Structure_of_Ice')]),
  item('CU-T1-B14', 'history',
    'Did the people of Easter Island (Rapa Nui) destroy their own society by cutting down the forests?',
    'A well-known account, made popular by Jared Diamond\'s book Collapse (2005), says that cutting down the forests led to a population crash before Europeans arrived in 1722. Newer studies dispute this. DiNapoli and others (2021) found signs of a stable population, not a collapse, before European contact, and a 2024 study argued that the population never grew to an unsustainable size. Not all specialists accept these conclusions, so the question is still debated.',
    [s('Binghamton University: "Resilience, not collapse: What the Easter Island myth gets wrong" (on DiNapoli and others, 2021)', 'https://www.binghamton.edu/news/story/3155/resilience-not-collapse-what-the-easter-island-myth-gets-wrong'),
      s('Columbia Climate School: "Study challenges popular idea that Easter Islanders committed ecocide" (on Davis and others, 2024)', 'https://news.climate.columbia.edu/2024/06/21/study-challenges-popular-idea-that-easter-islanders-committed-ecocide'),
      s('Scientific American: "Rethinking Easter Island\'s historic collapse"', 'https://www.scientificamerican.com/article/rethinking-easter-islands-historic-collapse/'),
      s('Diamond, J. (2005). Collapse: How Societies Choose to Fail or Succeed. Viking.')], true),
  item('CU-T1-B15', 'language',
    'Why can we sometimes nearly, but not quite, remember a word?',
    'This is called the "tip of the tongue" state. Brown and McNeill (1966) read people definitions of rare words. When people could not find the word, they could often still say some of its letters, how many syllables it had and where its stress fell. This suggests that our memory of a word\'s sound is stored in parts, and that we can reach some parts without the whole word.',
    [s('Brown, R., & McNeill, D. (1966). The "tip of the tongue" phenomenon. Journal of Verbal Learning and Verbal Behavior, 5, 325-337.', 'https://bibbase.org/network/publication/brown-mcneill-thetipofthetonguephenomenon-1966')]),
  item('CU-T1-B16', 'health',
    'Why do onions make us cry?',
    'When an onion is cut, its cells break and substances that were kept apart mix. Enzymes then turn sulphur compounds into a gas that irritates the eyes, and the eyes respond with tears. Imai and others (2002) showed that the last step needs a separate enzyme, which they named lachrymatory-factor synthase. Before that, scientists thought one enzyme, alliinase, did all the work.',
    [s('Imai, S., and others (2002). An onion enzyme that makes the eyes water. Nature, 419, 685. doi:10.1038/419685a', 'https://pubmed.ncbi.nlm.nih.gov/12384686/')]),
];

export const practice = [
  item('CU-T1-P01', 'science',
    'Why do we have leap years?',
    'The Earth takes about 365.24 days to go round the Sun, a little more than 365 days. Without an extra day, the calendar would slowly drift against the seasons. Adding a day every four years corrects slightly too much, so the calendar used in most countries skips the leap day in years ending in 00, unless the year can be divided by 400. So 1900 was not a leap year, but 2000 was.',
    [s('Royal Museums Greenwich: "Which years are leap years, and can you have leap seconds?"', 'https://www.rmg.co.uk/stories/time/which-years-are-leap-years-can-you-have-leap-seconds'),
      s('Scientific American: "Why do we have a leap year anyway?"', 'https://www.scientificamerican.com/article/why-do-we-have-a-leap-year-anyway/')]),
  item('CU-T1-P02', 'psychology',
    'Are people less likely to help in an emergency when others are present?',
    'In experiments by Darley and Latane (1968), participants heard another person, over an intercom, apparently having a seizure. Of those who believed they were the only listener, 85 per cent went to help; of those who believed four others could also hear, 31 per cent did. The researchers called this diffusion of responsibility. The work was inspired by reports that 38 people saw a murder in New York in 1964 without helping; later research showed that those reports were exaggerated.',
    [s('Darley, J. M., & Latane, B. (1968). Bystander intervention in emergencies: Diffusion of responsibility. Journal of Personality and Social Psychology, 8(4), 377-383.', 'https://www.britannica.com/topic/bystander-effect'),
      s('Manning, R., Levine, M., & Collins, A. (2007). The Kitty Genovese murder and the social psychology of helping: The parable of the 38 witnesses. American Psychologist, 62(6), 555-562.', 'https://eprints.lancs.ac.uk/id/eprint/3591/')]),
  item('CU-T1-P03', 'science',
    'How do honeybees tell each other where to find food?',
    'Karl von Frisch discovered that a bee returning from food far from the hive performs a "waggle dance" on the honeycomb. The direction of the dance\'s straight run shows the direction of the food compared with the direction of the Sun, and the dance also signals how far away the food is. Von Frisch shared the 1973 Nobel Prize in Physiology or Medicine for his work on animal behaviour.',
    [s('The Nobel Prize in Physiology or Medicine 1973: press release', 'https://www.nobelprize.org/prizes/medicine/1973/press-release/'),
      s('von Frisch, K. (1973). Decoding the language of the bee. Nobel lecture.', 'https://www.nobelprize.org/uploads/2018/06/frisch-lecture.pdf')]),
  item('CU-T1-P04', 'psychology',
    'Can a random number change our estimates?',
    'Tversky and Kahneman (1974) spun a wheel of fortune that stopped at 10 or at 65, then asked people to estimate the percentage of African countries in the United Nations. People who had seen 10 gave a median estimate of 25 per cent; those who had seen 65 gave 45 per cent. The number was clearly irrelevant, but it still pulled the estimates towards it. This is called anchoring.',
    [s('Tversky, A., & Kahneman, D. (1974). Judgment under uncertainty: Heuristics and biases. Science, 185(4157), 1124-1131. doi:10.1126/science.185.4157.1124'),
      s('Anchoring effect: overview', 'https://en.wikipedia.org/wiki/Anchoring_effect')]),
  item('CU-T1-P05', 'science',
    'Why do we always see the same side of the Moon?',
    'The Moon spins once on its axis in the same time as it takes to go once around the Earth, so the same side always faces us. This is called tidal locking: early in the Moon\'s history, the Earth\'s gravity slowed its spin until the two times matched. Most large moons in the solar system are locked to their planets in the same way. Because of a slight wobble, we can see about 59 per cent of the Moon\'s surface over time.',
    [s('NASA Science: "Tidal locking"', 'https://science.nasa.gov/moon/tidal-locking/'),
      s('Astronomy: "Why does the same side of the Moon always face Earth?"', 'https://www.astronomy.com/science/why-does-the-same-side-of-the-moon-always-face-earth/')]),
  item('CU-T1-P06', 'business',
    'Why do phone networks and social media become more valuable as more people join?',
    'A telephone is only useful if the people you want to call also have one. Katz and Shapiro (1985) called this a network externality, now often called a network effect: each new user makes the product more valuable to the users it already has. This helps to explain why, in some markets, one product or platform can come to dominate.',
    [s('Katz, M. L., & Shapiro, C. (1985). Network externalities, competition, and compatibility. American Economic Review, 75(3), 424-440.', 'https://consortiuminfo.org/metalibrary/network-externalities-competition-and-compatibility/')]),
];
