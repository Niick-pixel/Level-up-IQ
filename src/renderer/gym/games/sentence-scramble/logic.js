// Sentence scramble: put mixed-up words back into a sentence.
import { pickTiered } from '../_engine/tiered.js';

export const meta = {
  id: 'sentence-scramble',
  name: 'Sentence scramble',
  blurb: 'Put the words back into one good sentence.',
  howTo: ['Click the words in order. Click a placed word to take it back.', 'The first word has its capital letter, the last one its full stop.', 'Other orders that are just as good count too.'],
  skills: ['language'],
  durationRange: [60, 240],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

// level | sentence | other orders that are right as well
const TEXT = `1|My sister lost her keys on the bus.
1|The old dog sleeps under the kitchen table.
1|We drank hot tea because it was cold.
1|He forgot to water the plants again.
1|Nobody knew who had opened the window.
1|The last train leaves at half past ten.
1|She sings louder than anyone I know.
1|Please put the milk back in the fridge.
1|They built a small boat out of wood.
1|The baker gave us bread that was still warm.
1|I would rather walk than wait for the bus.
1|The cat watched the rain from the window.|The cat from the window watched the rain.
2|The letter that arrived this morning was addressed to our neighbour.
2|Few people realise how much sleep they really need.|Few people really realise how much sleep they need.
2|If you had asked me earlier I could have helped.
2|The museum was so crowded that we left after an hour.
2|She kept reading although her eyes were closing.
2|What surprised me most was how quiet the city felt.
2|He spoke as if nothing had ever happened.
2|The bridge they built last year is already closed.
2|Hardly anyone noticed that the clock had stopped.
2|You learn more by asking questions than by giving answers.|You learn more by giving answers than by asking questions.
2|The recipe calls for less sugar than you would think.
2|It took us three days to find out who was right.
3|Not until the lights came on did we see the damage.
3|The more carefully you listen the less you need to say.|The less carefully you listen the more you need to say.
3|Had they known about the storm they would have stayed home.
3|What cannot be measured is too often treated as unimportant.|What is too often treated as unimportant cannot be measured.
3|Rarely does a plan survive its first meeting with reality.
3|The man whose car we borrowed wants it back by noon.
3|Whoever left the gate open should apologise to the farmer.
3|No sooner had we sat down than the phone rang.|No sooner had the phone rang than we sat down.
3|It is easier to admire patience than it is to practise it.|It is easier to practise patience than it is to admire it.
3|Only when the noise stopped did I notice how tired I was.
3|Those who explain things simply have usually understood them best.|Those who have understood things best usually explain them simply.
3|The painting he sold for almost nothing now hangs in Vienna.`;
export const SENTENCES = TEXT.split('\n').map((l) => { const [level, ...ways] = l.split('|'); return { level: Number(level), ways }; });
export function makeRounds(rng, d) { return pickTiered(rng, SENTENCES, d, 5).map(({ ways }) => { const words = ways[0].split(' '); let mixed; do mixed = rng.shuffle(words.map((_, i) => i)); while (mixed.every((v, i) => v === i)); return { ways, words, mixed }; }); }
/** Every order that is accepted; otherwise the share of neighbours that are right. */
export function grade(ways, text) { const plain = (x) => x.replace(/\./g, ''); if (ways.some((w) => plain(w) === plain(text))) return 1; const a = ways[0].split(' '); const b = text.split(' '); let ok = 0; for (let i = 1; i < b.length; i++) if (a.some((w, k) => k && w === b[i] && a[k - 1] === b[i - 1])) ok++; return Math.min(0.8, (ok / (a.length - 1)) * 0.8); }
