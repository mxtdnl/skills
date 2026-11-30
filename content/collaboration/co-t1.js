// Situational judgement items for Collaboration (CO-T1, facets CO1 to CO3; docs/CONSTRUCTS.md
// section 1). DRAFT.
//
// Each item is a short situation in a student project group with four possible responses. The
// student rates how effective each response would be, from 1 (not effective) to 4 (very
// effective). Scenarios mix Hult-style settings (multicultural teams, online work across time
// zones) and generic ones, as the owner decided (docs/CONSTRUCTS.md, Collaboration decisions).
// People are described by role ("a teammate"), not by name, so that no name signals a culture.
//
// Keys. An SJT has no answer that is correct by logic: its key is the effectiveness rating that an
// expert panel gives each response. The panel, its size and the keying rule are for Hult to decide
// (docs/OPEN-DECISIONS.md D-4). Until keys are supplied, every key is "PLACEHOLDER: expert key"
// and the task is not scored (src/skills/collaboration/sjt-score.js). A supplied key replaces the
// string with a number from 1 to 4 (for example, the panel mean).
//
// Item fields (docs/ITEM-BANK.md, Collaboration task item fields):
//   facet     CO1, CO2 or CO3
//   setting   "hult" (Hult-style group work) or "generic"
//   scenario  the situation, at most 70 words
//   options   four { text, key }, in content order (shown shuffled per sitting)
//   considerations  practice only: points to think about, shown after the ratings; never a key
//
// Forms A and B are parallel: item n on each form has the same facet and setting and a situation
// of the same kind with a different surface. This is the author's judgement, to be checked in the
// pilot (R-15).

const KEY = 'PLACEHOLDER: expert key';
const sjt = (id, facet, setting, scenario, options, extra = {}) => ({
  id, status: 'draft', facet, setting, scenario,
  options: options.map((text) => ({ text, key: KEY })),
  ...extra,
});

export const formA = [
  sjt('CO-T1-A01', 'CO1', 'hult',
    'Your project team has five members from four countries. Two members speak most of the time in meetings. One member, who is new to studying in English, has not said anything in three meetings. Today the team must choose a topic for its report.',
    [
      'Before the team decides, ask the quiet member directly what they think about the topics.',
      'Suggest that everyone writes down their preferred topic and one reason, and that the team then reads them in turn.',
      'Go with the topic the two most active members prefer, because the team needs to decide today.',
      'After the meeting, send the quiet member a message to ask whether everything is all right.',
    ]),
  sjt('CO-T1-A02', 'CO1', 'generic',
    'Your team is planning a survey for a group assignment. You find an article that shows a problem with the type of question the team plans to use. The team has already written most of the questions, and the deadline is in four days.',
    [
      'Share the article with the team now and explain the problem briefly.',
      'Say nothing, because changing the questions now would delay the work.',
      'Change the questions you wrote yourself, and leave the others as they are.',
      'Mention the article at the end of the next meeting, if there is time.',
    ]),
  sjt('CO-T1-A03', 'CO1', 'hult',
    'Your team is choosing between two companies to study for a case project. One teammate was an intern at one of the companies last summer. Nobody has asked them about it, and they have not mentioned it.',
    [
      'Ask the teammate what they learned during the internship that could help the team decide.',
      'Choose the other company, so that the teammate\'s experience does not give the team a one-sided view.',
      'Let the teammate make the decision alone, because they know the company best.',
      'Look for information about both companies online and bring it to the next meeting.',
    ]),
  sjt('CO-T1-A04', 'CO2', 'generic',
    'At the first meeting for a six-week group project, everyone agrees that the topic is interesting. The meeting ends without anyone saying who will do what. A week later, nobody has started.',
    [
      'Send the team a list of the main tasks, suggest who could do each one and by when, and ask for changes.',
      'Start doing the whole project yourself, so that it gets done.',
      'Wait for someone else to organise the work, because you do not want to seem bossy.',
      'Ask the lecturer to give each member a task.',
    ]),
  sjt('CO-T1-A05', 'CO2', 'hult',
    'Your team works online because its members live in three time zones. The only time everyone can meet is early in the morning for some members and late in the evening for others. Two members often miss meetings and then ask what was decided.',
    [
      'Suggest writing short notes after every meeting, and changing the meeting time each week so that everyone shares the inconvenience.',
      'Tell the two members that they must attend, whatever the time is for them.',
      'Stop holding meetings and let each member work alone.',
      'Explain again what was decided each time the two members ask.',
    ]),
  sjt('CO-T1-A06', 'CO2', 'generic',
    'You agreed to finish your part of the group report by Friday. On Wednesday you are ill, and you realise that you will not be able to finish on time.',
    [
      'Tell the team now what you have done and when you expect to finish, and ask whether someone can help with one part.',
      'Work through the night to finish on time, without telling anyone.',
      'Hand in what you have on Friday, without explaining.',
      'Wait until Friday to see how much you finish, then tell the team.',
    ]),
  sjt('CO-T1-A07', 'CO2', 'hult',
    'Your team divided the work for a presentation. One teammate sends their slides the night before, and they are much weaker than the rest. The teammate worked hard but misunderstood what the brief asked for.',
    [
      'Contact the teammate that evening, explain what the brief asked for, and offer to improve the slides together.',
      'Rewrite the teammate\'s slides yourself, without telling them.',
      'Present the slides as they are, because they are the teammate\'s responsibility.',
      'Tell the lecturer that the teammate did not do their part properly.',
    ]),
  sjt('CO-T1-A08', 'CO3', 'generic',
    'In a team meeting, the group is about to agree on a plan for its project. You think the plan will take much longer than the time the team has, but everyone else seems happy with it.',
    [
      'Say that you are worried about the time, explain why, and suggest a quick way to check before the team agrees.',
      'Agree with the plan, then tell one teammate about your concern after the meeting.',
      'Say nothing now, and raise the problem later if the team runs out of time.',
      'Refuse to agree until the team accepts your plan instead.',
    ]),
  sjt('CO-T1-A09', 'CO3', 'hult',
    'In meetings, a teammate often makes jokes about the accents of other team members. Some members laugh. One member has become quieter and has missed the last two meetings.',
    [
      'Speak to the teammate privately, explain the effect the jokes are having, and ask them to stop.',
      'Ignore it, because the jokes are not meant to hurt anyone.',
      'Make a similar joke about the teammate, so that they see how it feels.',
      'Contact the member who has become quieter, to ask how they are and whether they want to talk about it.',
    ]),
  sjt('CO-T1-A10', 'CO3', 'generic',
    'After a long discussion, the team agreed to use a design that you did not prefer. Two days later, a teammate who also disagreed asks you to help them reopen the decision at the next meeting. Nothing new has happened since the decision.',
    [
      'Explain that the team has decided, and suggest that the two of you help to make the agreed design work.',
      'Agree to reopen the decision, because you both think the other design is better.',
      'Agree to help, but secretly work on your preferred design in case the agreed one fails.',
      'Tell the teammate that you will support them, then say nothing at the meeting.',
    ]),
];

export const formB = [
  sjt('CO-T1-B01', 'CO1', 'hult',
    'In your multicultural project team, decisions are usually made quickly by the members who speak first. One member often has good ideas in the team\'s written work but rarely speaks in meetings. The team is about to choose how to present its findings.',
    [
      'Before the team decides, invite that member by name to give their view.',
      'Suggest that each member adds a short idea to the team\'s shared document before the team decides.',
      'Let the members who spoke first decide, because the team is short of time.',
      'After the meeting, tell the member that they should speak more in meetings.',
    ]),
  sjt('CO-T1-B02', 'CO1', 'generic',
    'Your team is writing a report that uses figures from a government website. You notice that the website changed its figures last week, and the team is still using the old ones. The report is due in three days.',
    [
      'Tell the team now, and share the link to the new figures.',
      'Say nothing, because the difference is probably small.',
      'Update the figures in the sections you wrote, and leave the rest.',
      'Mention it in the team chat after the report has been submitted.',
    ]),
  sjt('CO-T1-B03', 'CO1', 'hult',
    'Your team is planning a marketing campaign for students in another country. One teammate grew up in that country, but the team has written most of the plan without asking for their view.',
    [
      'Ask the teammate what they think of the plan, and which parts might not work in that country.',
      'Do not ask them, so that they do not feel they must speak for their whole country.',
      'Let the teammate rewrite the plan alone, because they know the country best.',
      'Find articles about students in that country and bring them to the next meeting.',
    ]),
  sjt('CO-T1-B04', 'CO2', 'generic',
    'Your team has a group presentation in three weeks. Everyone has said that they will help with everything, but nobody has a clear task, and the shared document is still empty.',
    [
      'Suggest dividing the presentation into parts, with one person responsible for each part and a date for a first draft, and ask the team to agree.',
      'Write the whole presentation yourself, to be safe.',
      'Wait for someone else to take the lead.',
      'Ask the lecturer to give each member a task.',
    ]),
  sjt('CO-T1-B05', 'CO2', 'hult',
    'In your team, two members have part-time jobs and one lives an hour from the campus. Meetings are often cancelled at short notice, and the work is falling behind.',
    [
      'Suggest agreeing the tasks and deadlines in writing, working in a shared document between meetings, and keeping meetings short.',
      'Tell the members with jobs that the project must come first.',
      'Do the work of the members who cannot come to meetings.',
      'Keep trying to arrange meetings until a time is found that suits everyone.',
    ]),
  sjt('CO-T1-B06', 'CO2', 'generic',
    'You promised to collect the data for your team\'s project by Monday. On Saturday, you find that the website you planned to use is not working, and you do not know when it will work again.',
    [
      'Tell the team now, explain the problem, and suggest one or two other sources.',
      'Wait until Monday in case the website starts working again.',
      'Estimate the figures yourself so that the team can continue.',
      'Tell the team on Monday that you could not do it.',
    ]),
  sjt('CO-T1-B07', 'CO2', 'hult',
    'Your team divided the sections of a group essay. When you put the sections together two days before the deadline, you see that one teammate\'s section uses a different referencing style and repeats material from another section.',
    [
      'Contact the teammate, explain the two problems, and suggest fixing them together or sharing out the changes.',
      'Fix their section yourself, without saying anything.',
      'Submit the essay as it is, because each section is its writer\'s responsibility.',
      'Email the lecturer to say that the teammate\'s section is poor.',
    ]),
  sjt('CO-T1-B08', 'CO3', 'generic',
    'Your team is choosing a research question. Everyone is enthusiastic about one question, but you think it would be very hard to find data for it. The team is about to vote.',
    [
      'Before the vote, say that you are worried about finding data, explain why, and suggest a quick check before the team decides.',
      'Vote for the question, then tell a friend outside the team that it is a poor choice.',
      'Say nothing, and see whether the team finds data.',
      'Tell the team that you will not take part unless they choose another question.',
    ]),
  sjt('CO-T1-B09', 'CO3', 'hult',
    'In meetings, one member often interrupts others, especially members who speak English as a second language, and finishes their sentences for them. Two members have told you privately that they find this frustrating.',
    [
      'Speak to the member privately, describe what you have noticed and its effect, and ask them to let others finish.',
      'Do nothing, because the member is trying to help.',
      'Interrupt the member in the next meeting, so that they see how it feels.',
      'Suggest to the two members that they raise it with the member themselves.',
    ]),
  sjt('CO-T1-B10', 'CO3', 'generic',
    'Two days after the team chose a structure for its report that you did not prefer, a teammate who also disagreed suggests that the two of you write your sections in your preferred structure anyway. Nothing new has happened since the decision.',
    [
      'Explain that the team has decided, and suggest that you both use the agreed structure.',
      'Agree, because you both think your structure is better.',
      'Use the agreed structure, but also write a second version in your preferred structure, just in case.',
      'Agree with the teammate, then use the agreed structure without telling them.',
    ]),
];

export const practice = [
  sjt('CO-T1-P01', 'CO1', 'generic',
    'You were the only member of your team at a lecture where the lecturer changed the length allowed for the group report. The team is meeting tomorrow to plan the report.',
    [
      'Tell the team about the change at the start of tomorrow\'s meeting, or in the team chat before it.',
      'Wait to see whether anyone asks about the length.',
      'Tell only the member who is organising the report.',
      'Plan your own section to the new length, and say nothing.',
    ],
    { considerations: 'Think about who needs the information and when. The team is about to plan, so information that changes the plan is most useful before planning starts, and to everyone at once.' }),
  sjt('CO-T1-P02', 'CO2', 'hult',
    'A teammate has not answered the team\'s messages for a week. Their part of the project is due in five days. You do not know why they have not answered.',
    [
      'Send the teammate a short personal message to ask how they are and whether their part is on track.',
      'Start doing their part yourself, without telling them.',
      'Complain about the teammate in the team chat.',
      'Wait until the due date to see whether their part arrives.',
    ],
    { considerations: 'Think about what you do not know yet: there may be a good reason for the silence. A response that finds out early, and keeps the person involved, leaves the team time to adjust the plan.' }),
  sjt('CO-T1-P03', 'CO3', 'generic',
    'A teammate shares a draft of their section. It contains several factual errors that could lower the team\'s mark.',
    [
      'Tell the teammate directly which points look wrong, show where you found the correct information, and ask what they think.',
      'Correct the errors yourself without saying anything.',
      'Tell the rest of the team that the teammate\'s work is careless.',
      'Say nothing, because it is their section.',
    ],
    { considerations: 'Think about the work and the relationship together. Feedback is more useful when it is specific, given to the person concerned, and leaves room for them to respond.' }),
];
