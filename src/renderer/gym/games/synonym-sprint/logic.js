// Synonym sprint: which word means nearly the same? Against the clock.
import { pickTiered } from '../_engine/tiered.js';

export const meta = {
  id: 'synonym-sprint',
  name: 'Synonym sprint',
  blurb: 'Which word means nearly the same? Be quick.',
  howTo: ['Pick the word closest in meaning.', 'One of the wrong ones is often the opposite.', 'Number keys are faster.'],
  skills: ['language'],
  durationRange: [45, 150],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

// word, synonym, opposite, another tempting one, level
export const SETS = `happy glad sad tired 1|begin start finish wait 1|quick fast slow loud 1|silent quiet noisy dark 1|large big small round 1|difficult hard easy strange 1|angry furious calm hungry 1|ancient old modern distant 1|brave courageous cowardly proud 1|wealthy rich poor famous 1|repair mend break replace 1|reply answer ask repeat 1|error mistake success problem 1|gather collect scatter count 1|odd strange usual even 1|vanish disappear appear shrink 1|garbage rubbish treasure basket 1|humid damp dry warm 1|select choose reject sort 1|permit allow forbid pretend 1
abundant plentiful scarce heavy 2|candid frank secretive sweet 2|diligent hardworking lazy delicate 2|fragile delicate sturdy tiny 2|hinder obstruct help follow 2|novel new familiar written 2|obsolete outdated current stubborn 2|reluctant unwilling eager relaxed 2|tranquil peaceful chaotic clear 2|vivid bright dull lively 2|weary tired rested careful 2|adequate sufficient lacking equal 2|blunt dull sharp wide 2|concise brief wordy precise 2|deceive mislead enlighten disappoint 2|genuine authentic fake generous 2|hazardous dangerous safe foggy 2|imitate copy invent insult 2|mandatory compulsory optional manual 2|prosper flourish fail propose 2|rigid stiff flexible harsh 2|solitary lone sociable silent 2|summit peak base meeting 2|trivial unimportant vital funny 2
alleviate relieve worsen lift 3|ambiguous unclear definite ambitious 3|benevolent kind cruel wealthy 3|capricious fickle steady spacious 3|clandestine secret open noisy 3|ephemeral fleeting lasting ghostly 3|exacerbate worsen soothe exaggerate 3|frugal thrifty wasteful fragile 3|garrulous talkative silent angry 3|impeccable flawless faulty stubborn 3|laconic terse wordy lazy 3|meticulous painstaking careless mighty 3|nefarious wicked noble nervous 3|obstinate stubborn yielding hidden 3|placate appease anger place 3|quell suppress incite question 3|reticent reserved outspoken thoughtful 3|sagacious wise foolish aged 3|taciturn silent chatty tactful 3|ubiquitous omnipresent rare unique 3|verbose wordy brief loud 3|zealous fervent indifferent jealous 3|lucid clear muddled lively 3|austere severe lavish southern 3`.split(/\||\n/).map((l) => { const [word, same, opposite, tempt, level] = l.trim().split(' '); return { word, same, opposite, tempt, level: Number(level) }; });
export const COUNT = 14; export const seconds = (d) => 9.5 - d * 0.5;
export function makeQuestions(rng, d) { return pickTiered(rng, SETS, d, COUNT).map((q) => { const others = SETS.filter((o) => o.word !== q.word); const options = rng.shuffle([q.same, q.opposite, q.tempt, ...(d >= 6 ? [rng.pick(others.filter((o) => ![q.same, q.opposite, q.tempt].includes(o.same))).same] : [])]); return { prompt: q.word, detail: 'means nearly the same as', options, answer: options.indexOf(q.same), explain: `${q.word} = ${q.same}; the opposite is ${q.opposite}.` }; }); }
