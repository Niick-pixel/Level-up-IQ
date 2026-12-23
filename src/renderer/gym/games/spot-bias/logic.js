// Spot the bias: which habit of the mind is at work?
import { facts } from '../_engine/facts.js';
import { pickTiered } from '../_engine/tiered.js';

export const meta = {
  id: 'spot-bias',
  name: 'Spot the bias',
  blurb: 'A short scene. Which habit of the mind is at work?',
  howTo: ['Read the scene and name the bias in it.', 'A fallacy is a broken argument; a bias is a leaning in how we judge.', 'After each answer you get one way to guard against it.'],
  skills: ['deep-thinking'],
  durationRange: [60, 300],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

export const COUNT = 9; export const SCENES = facts(`1|Ana has watched an hour of a dull film. She stays to the end, “because I already paid”.|Sunk cost effect|Anchoring;Halo effect;Hindsight bias|Money already spent is gone either way. Ask: would I start this now?
1|Ben believes his diet works. He remembers every good week and forgets the others.|Confirmation bias|Anchoring;Status quo bias;Planning fallacy|Look for what would prove you wrong, and count the misses too.
1|After a plane crash in the news, Cora drives instead of flying.|Availability bias|Sunk cost effect;Halo effect;Endowment effect|What comes to mind easily isn’t always common. Look up the rate.
1|A jacket says “was 300, now 120”. Dan finds it cheap without checking other shops.|Anchoring|Availability bias;Bandwagon effect;Hindsight bias|The first number pulls your judgement. Decide what it is worth before you look.
1|After the match Eva says: “I knew all along they would lose.” Before it she had bet on them.|Hindsight bias|Optimism bias;Confirmation bias;Framing effect|Write predictions down before you know the result.
1|Finn buys the phone everybody in the office has, without comparing.|Bandwagon effect|Anchoring;Sunk cost effect;Hindsight bias|Many people choosing it is weak evidence: they may be copying each other as well.
1|A candidate is tall and well dressed. Gita assumes that they are also good at maths.|Halo effect|Availability bias;Planning fallacy;Status quo bias|Judge one quality at a time, on its own evidence.
1|Hugo thinks the essay will take one evening. The last five took four evenings each.|Planning fallacy|Sunk cost effect;Halo effect;Endowment effect|Use how long it took last time, not how long it should take.
1|Ivy keeps the same expensive phone plan for years. Changing takes ten minutes.|Status quo bias|Hindsight bias;Availability bias;Halo effect|Ask: if I had neither, which one would I choose?
2|Jon asks 50 for his old mug, but would pay only 10 for the same mug in a shop.|Endowment effect|Anchoring;Bandwagon effect;Planning fallacy|Owning a thing makes it feel more valuable. Imagine that you don’t own it.
2|“90 % fat-free” sells better than “contains 10 % fat”.|Framing effect|Anchoring;Halo effect;Hindsight bias|Turn the sentence round and see whether you still agree.
2|Losing 100 hurts Kim more than winning 100 pleases them, so they refuse a clearly good bet.|Loss aversion|Sunk cost effect;Optimism bias;Availability bias|Think of many such bets in a row, not of this one.
2|Lea studies successful founders who left school, and concludes that leaving school helps.|Survivorship bias|Halo effect;Hindsight bias;Status quo bias|Ask who is missing: the many who left and failed wrote no books.
2|Max cuts a driver off: “I was late.” Someone cuts Max off: “What a rude person.”|Fundamental attribution error|Confirmation bias;Loss aversion;Anchoring|Give others the excuses you would give yourself.
2|After two weeks of guitar, Nia feels nearly as good as a professional.|Dunning-Kruger effect|Planning fallacy;Endowment effect;Framing effect|Early on you can’t yet see what you can’t do. Ask someone who can.
2|Red has come up five times in roulette. Omar is certain that black is due.|Gambler’s fallacy|Hindsight bias;Survivorship bias;Anchoring|The wheel has no memory. Each spin has the same odds.
2|Pia knows most smokers fall ill more often, but is sure that it won’t happen to her.|Optimism bias|Bandwagon effect;Loss aversion;Halo effect|Start from the rate for people like you, then adjust.
2|Nine kind comments and one nasty one. Raj can think only of the nasty one.|Negativity bias|Optimism bias;Endowment effect;Status quo bias|Bad things weigh more in the mind. Count both sides.
2|An expert explains a method and can’t see why beginners are lost.|Curse of knowledge|Dunning-Kruger effect;Framing effect;Bandwagon effect|Let a beginner explain it back to you.
2|Sam rejects a good idea at once, only because the rival team proposed it.|Reactive devaluation|Anchoring;Hindsight bias;Survivorship bias|Ask what you would think if a friend had said it.
3|A test for a rare illness is positive. Tia thinks she surely has it, though it affects 1 in 10,000.|Base rate neglect|Negativity bias;Loss aversion;Availability bias|With rare things, most positive results can be false alarms.
3|After the worst exam of the year, a stern talk “works”: the next one is better.|Ignoring regression to the mean|Confirmation bias;Sunk cost effect;Halo effect|Extreme results are usually followed by more ordinary ones, talk or no talk.
3|A shelf Uma built herself seems better to her than a nicer one from a shop.|IKEA effect|Halo effect;Anchoring;Survivorship bias|Effort creates affection. Ask a stranger to compare.
3|A small committee spends five minutes on a power plant and an hour on the bicycle shed.|Bikeshedding|Planning fallacy;Groupthink;Status quo bias|Set the time by how much is at stake, not by how easy it is to have a view.
3|Everyone in the meeting has doubts, nobody says so, and the plan goes through.|Groupthink|Bikeshedding;Reactive devaluation;Hindsight bias|Ask everybody to write their doubts down before anyone speaks.
3|Vic judges the holiday by its best day and its last evening, not by the ten days between.|Peak-end rule|Availability bias;Framing effect;Anchoring|Notes made along the way tell a fairer story.
3|Wes learned a new word, and now it seems to be everywhere.|Frequency illusion|Confirmation bias;Hindsight bias;Optimism bias|It was there before. Your attention is what changed.
3|A bad decision happened to end well, so Xia calls it a good decision.|Outcome bias|Hindsight bias;Sunk cost effect;Halo effect|Judge a decision by what was known at the time.
3|A target of 100 calls a day is met, but the calls get shorter and nobody is helped.|Goodhart’s law|Planning fallacy;Bandwagon effect;Outcome bias|When a measure becomes a target, it stops being a good measure.
3|Yan thinks others are biased and sees nothing of the kind in their own judgement.|Bias blind spot|Curse of knowledge;Reactive devaluation;Groupthink|Knowing about biases doesn’t remove them. Checks and habits do.
3|Zoe prefers the option that adds a rule, and nobody suggests removing one.|Additive bias|Status quo bias;IKEA effect;Loss aversion|Always ask what could be taken away.`);
export const makeQuestions = (rng, d) => pickTiered(rng, SCENES, d, COUNT).map((f) => { const options = rng.shuffle([f.a, ...rng.shuffle(f.wrong).slice(0, d <= 2 ? 2 : 3)]); return { prompt: 'Which bias is this?', detail: f.q, options, answer: options.indexOf(f.a), explain: `${f.a}. ${f.why}` }; });
