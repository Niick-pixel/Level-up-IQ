// Spot the typo: one word in the text is spelled wrong. Click it.
import { pickTiered } from '../_engine/tiered.js';

export const meta = {
  id: 'spot-typo',
  name: 'Spot the typo',
  blurb: 'One word is spelled wrong. Can you see it?',
  howTo: ['Read the text and click the word that is spelled wrong.', 'Higher levels show more sentences at once.', 'You see the right spelling afterwards.'],
  skills: ['language', 'attention'],
  durationRange: [60, 240],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

// level | sentence with [right|wrong]
const TEXT = `1|We will meet again [tomorrow/tommorow] at the station.
1|She [received/recieved] a letter from her aunt.
1|It was [definitely/definately] the best soup of the year.
1|Please keep the two piles [separate/seperate].
1|He has a [really/realy] good memory for faces.
1|My best [friend/freind] lives across the street.
1|I don’t [believe/beleive] a word of it.
1|The shop is open [until/untill] eight o’clock.
1|They went on holiday [together/togather] last summer.
1|Her [address/adress] is on the back of the card.
1|What a [beautiful/beautifull] garden you have.
1|The film was better than I had [thought/thougt].
1|We need two more chairs and a [table/tabel].
1|He is good at [writing/writting] short letters.
2|The hotel had [accommodation/accomodation] for forty guests.
2|It isn’t [necessary/neccessary] to bring anything.
2|An unusual storm [occurred/occured] in the night.
2|The [government/goverment] promised new trains.
2|I would [recommend/reccomend] the small museum by the harbour.
2|The [restaurant/restaraunt] closes on Mondays.
2|She was too [embarrassed/embarassed] to ask again.
2|His [knowledge/knowlege] of birds is astonishing.
2|The [calendar/calandar] on the wall shows last year.
2|They live in a quiet [neighbourhood/neigbourhood] near the park.
2|The report was on time, to our [surprise/suprise].
2|The committee found the [argument/arguement] weak.
2|Every [business/buisness] in town sent a card.
2|There was a strange [rhythm/rythm] in his steps.
2|The [library/libary] lends out umbrellas as well.
2|I have never seen such a [foreign/foriegn] looking coin.
3|The [conscientious/consciencious] clerk checked every page twice.
3|A small [millennium/millenium] clock stood on the shelf.
3|Her manner was [supercilious/supersilious] but her advice was good.
3|The [lieutenant/leiutenant] folded the map without a word.
3|He plays the violin with great [perseverance/perseverence].
3|A rare [phenomenon/phenomonon] lit up the northern sky.
3|The two versions differ in [negligible/negligable] details.
3|The old [liaison/liason] between the two offices had ended.
3|The lecture was a [privilege/priviledge] to attend.
3|They signed the [questionnaire/questionaire] and left.
3|The doctor suspected an [inoculation/innoculation] error.
3|The guide spoke of the [Mediterranean/Mediterranian] coast with love.
3|It was a [harassed/harrassed] looking crowd that reached the gate.
3|An [accidentally/accidentaly] deleted file caused the delay.
3|The [connoisseur/connoiseur] tasted the cheese and sighed.
3|The judge would not [reconsider/reconsidder] the earlier ruling.`;
export const LINES = TEXT.split('\n').map((l) => { const [level, text] = l.split('|'); const [, right, wrong] = text.match(/\[(.+)\/(.+)\]/); return { level: Number(level), right, wrong, text }; });
export const together = (d) => (d <= 3 ? 1 : d <= 6 ? 2 : 3); export const COUNT = 8;
const say = (l, wrong) => l.text.replace(/\[.+\]/, wrong ? l.wrong : l.right).split(' ');
export function makeRounds(rng, d) { const lines = pickTiered(rng, LINES, d, COUNT); const rest = rng.shuffle(LINES.filter((l) => !lines.includes(l) && l.level <= Math.max(2, lines[0].level))); return lines.map((l, k) => { const mates = Array.from({ length: together(d) - 1 }, (_, i) => rest[(k * 2 + i) % rest.length]); const all = rng.shuffle([l, ...mates]); const words = all.flatMap((x) => say(x, x === l)); const at = words.findIndex((w) => w.includes(l.wrong)); return { words, at, right: l.right }; }); }
