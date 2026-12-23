// Prompts for the 2.4 deep-thinking exercises. Written for this app.
const list = (text) => text.trim().split('\n').map((l) => { const [level, ...rest] = l.split('|'); return { level: Number(level), rest }; });
export const PROBLEMS = list(`1|You keep going to bed later than you planned.
1|The kitchen is untidy again two days after a big clean.
1|You often arrive five minutes late.
1|You start books and rarely finish them.
1|Your phone is in your hand before you notice it.
1|You buy vegetables and throw a part of them away.
1|You mean to exercise, and most weeks you don’t.
2|A shop has many visitors and few of them buy.
2|A group project is always finished in the last night.
2|People in a team keep asking the same question.
2|A football team plays well and loses in the last ten minutes.
2|A new road was built, and the traffic jam came back within two years.
2|Pupils know the formula and can’t use it in a new problem.
2|A café has a long queue although half its seats are empty.
3|A hospital buys more beds and the waiting time stays the same.
3|A good law is passed and almost nobody follows it.
3|A company hires more people and delivers later.
3|A city’s buses lose passengers every year, although there are more buses.
3|Food is thrown away in a country where some people go hungry.
3|A safe machine still causes accidents.
3|Experts agree on a danger for years and nothing is done.`).map(({ level, rest }) => ({ level, q: rest[0] }));
export const PLANS = list(`1|You decide to learn a language in six months.
1|You plan to save a tenth of your money every month.
1|You promise to run a 10 km race in spring.
1|You want to read twenty books this year.
1|You start getting up an hour earlier, from tomorrow.
1|You organise a birthday party for thirty people, outdoors.
2|You move to another city for a new job.
2|You open a small online shop with a friend.
2|You study for a hard exam that is ten weeks away.
2|You renovate a flat while living in it.
2|Your team replaces the tool that everybody uses every day.
2|You plan a three-week trip through four countries.
3|A town bans cars from its centre.
3|A school replaces marks with written feedback.
3|You leave a safe job to start a company.
3|A hospital moves all of its records to a new system over one weekend.
3|A city wants to run on renewable power within ten years.
3|A museum plans to double its visitors in two years.`).map(({ level, rest }) => ({ level, q: rest[0] }));
export const EXPERIMENTS = list(`1|The ship of Theseus|Every plank of a ship is replaced, one by one. Is it still the same ship? And if someone builds a second ship from the old planks, which one is the original?|Does your answer also work for a person, a river, a football club?
1|The experience machine|Robert Nozick’s machine could give you any life you like. It would feel completely real, but none of it would be true. Would you plug in for good?|What does your answer say about what you want besides feeling good?
1|The trolley|A runaway tram will hit five people. You can turn it onto a side track, where it will hit one. Do you? And would you push someone off a bridge to stop it?|If your two answers differ, what makes the difference?
1|The drowning child|Peter Singer asks: you would ruin your shoes to save a child in a pond. Do you owe the same to a child far away whom the price of those shoes could save?|Does distance matter? Does it matter that others could help too?
1|The ring of Gyges|In Plato’s story a ring makes its wearer invisible. Would you still act fairly if nobody could ever find out?|What keeps you fair: the rules, other people’s eyes, or something else?
2|The veil of ignorance|John Rawls asks you to design a society without knowing who you will be in it: rich or poor, healthy or ill. Which rules do you choose?|Which rule of today would you change first from behind the veil?
2|Mary’s room|Mary knows every physical fact about colour, but has lived in a black-and-white room. She steps out and sees red for the first time. Does she learn anything new?|If yes, what kind of thing is it that she didn’t know?
2|The Chinese room|John Searle imagines a person who follows a rule book to answer letters in a language they don’t understand. The answers are perfect. Does anyone, or anything, understand the language?|What would convince you that a machine understands?
2|The violinist|Judith Jarvis Thomson: you wake up connected to a stranger who needs your body for nine months to live. May you disconnect yourself?|Which of your reasons is about rights, and which about kindness?
2|The survival lottery|John Harris: one healthy person, chosen by lot, could save five patients who need organs. More people would live. Why does this seem wrong?|Can you name the rule it breaks without saying “it just is”?
2|The infinite monkeys|Monkeys typing at random for ever would sooner or later write any book you like. Would they have written it?|What does it take to be an author?
3|Newcomb’s problem|A nearly perfect predictor has put a million in a closed box only if it expects you to take that box alone. A second box, open, holds a thousand. Do you take one or both?|The money is already there or not. Does that settle it?
3|The teleporter|A machine scans you, destroys your body, and builds an exact copy on Mars with all your memories. Is it a journey, or a death? What if the original isn’t destroyed?|What has to continue for it to be you?
3|The repugnant conclusion|Derek Parfit: is a huge number of lives barely worth living better than a small number of wonderful ones, if the total happiness is larger?|Which step of the argument would you refuse?
3|Twin Earth|On a planet just like ours, what people call “water” is a different substance that looks and tastes the same. Do they mean the same thing by “water” as we do?|Is meaning in the head, or in the world?
3|The simulation argument|Nick Bostrom: if civilisations can run many detailed simulations of the past, most minds like yours might be simulated. How sure are you that yours isn’t?|If you were told that it is a simulation, what would you do differently tomorrow?
3|Sleeping Beauty|A coin is tossed. Heads: you are woken once. Tails: you are woken twice, and forget the first time. You wake up. How likely is heads?|Try to defend both answers, one half and one third.`).map(({ level, rest: [name, q, then] }) => ({ level, name, q, then }));
