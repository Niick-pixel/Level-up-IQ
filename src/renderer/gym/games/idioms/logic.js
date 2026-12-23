// Idioms: what do they really mean?
import { pickTiered } from '../_engine/tiered.js';

export const meta = {
  id: 'idioms',
  name: 'Idioms',
  blurb: 'Sayings that don’t mean what they say. What do they mean?',
  howTo: ['Pick the meaning of the saying.', 'On the higher levels you also fill in the missing word.', 'Number keys work too.'],
  skills: ['language', 'knowledge'],
  durationRange: [60, 240],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

// level | saying | meaning | the word that can be left out | three wrong words for it
const TEXT = `1|a piece of cake|something very easy|cake|pie,bread,cheese
1|break the ice|make people feel at ease when they first meet|ice|glass,door,wall
1|under the weather|a little ill|weather|table,clouds,bridge
1|cost an arm and a leg|be very expensive|leg|foot,hand,ear
1|let the cat out of the bag|give away a secret by accident|cat|mouse,bird,fox
1|once in a blue moon|very rarely|blue|red,full,cold
1|hit the sack|go to bed|sack|road,roof,wall
1|spill the beans|tell what should stay secret|beans|soup,milk,peas
1|see eye to eye|agree completely|eye|face,hand,side
1|call it a day|stop working on something|day|night,week,win
1|the last straw|the small thing that makes it all too much|straw|drop,stone,step
1|kill two birds with one stone|get two things done with one action|birds|flies,foxes,fish
2|bite the bullet|do something unpleasant that can’t be avoided|bullet|apple,stone,tongue
2|burn the midnight oil|work late into the night|oil|lamp,wood,candle
2|a red herring|a clue that leads the wrong way|herring|salmon,rabbit,carpet
2|beat around the bush|avoid saying what you mean|bush|tree,house,garden
2|barking up the wrong tree|looking for the answer in the wrong place|tree|hill,wall,door
2|get cold feet|become too nervous to go through with it|feet|hands,ears,knees
2|the ball is in your court|it is your turn to decide|court|garden,hand,field
2|take it with a grain of salt|don’t believe it entirely|salt|sand,sugar,rice
2|sit on the fence|refuse to choose a side|fence|chair,wall,roof
2|a storm in a teacup|a lot of fuss about nothing|teacup|bottle,bucket,bath
2|go the extra mile|do more than is expected|mile|step,hour,yard
2|cut corners|do something badly to save time or money|corners|edges,paper,ropes
2|steal someone’s thunder|take the attention that belongs to someone else|thunder|lightning,shadow,fire
2|a blessing in disguise|bad luck that turns out well|disguise|silence,trouble,hiding
2|throw in the towel|give up|towel|sponge,glove,shirt
2|pull someone’s leg|joke with someone by telling them something untrue|leg|arm,nose,sleeve
3|a pyrrhic victory|a win that costs more than it is worth|pyrrhic|roman,golden,bitter
3|the elephant in the room|the big problem nobody mentions|elephant|tiger,donkey,giant
3|rest on your laurels|stop trying because of past success|laurels|pillows,medals,roses
3|a wild goose chase|a search that was hopeless from the start|goose|horse,fox,rabbit
3|bury the hatchet|make peace|hatchet|sword,arrow,hammer
3|hoist by your own petard|harmed by your own plan against others|petard|anchor,banner,rope
3|jump on the bandwagon|join in because everybody else does|bandwagon|carousel,steamboat,trolley
3|cross the Rubicon|do something that can’t be taken back|Rubicon|Danube,Tiber,Jordan
3|a Gordian knot|a problem solved only by a bold stroke|knot|gate,door,maze
3|keep your powder dry|stay ready and don’t act too soon|powder|matches,boots,letters
3|the sword of Damocles|a danger that hangs over you all the time|sword|hammer,shield,shadow
3|tilt at windmills|fight enemies that don’t exist|windmills|castles,shadows,giants
3|pass the buck|leave the responsibility to someone else|buck|plate,salt,ball
3|make a mountain out of a molehill|treat a small problem as a big one|molehill|pebble,sandpit,snowball
3|a Trojan horse|something harmful that looks like a gift|horse|dog,bull,ship
3|play devil’s advocate|argue the other side to test an idea|advocate|servant,brother,lawyer`;
export const IDIOMS = TEXT.split('\n').map((l) => { const [level, say, means, gap, wrong] = l.split('|'); return { level: Number(level), say, means, gap, wrong: wrong.split(',') }; }); export const COUNT = 10;
export function makeQuestions(rng, d) { return pickTiered(rng, IDIOMS, d, COUNT).map((q, i) => { if (d >= 5 && i % 2) { const options = rng.shuffle([q.gap, ...q.wrong]); const at = q.say.lastIndexOf(q.gap); return { prompt: `${q.say.slice(0, at)}_____${q.say.slice(at + q.gap.length)}`, detail: `It means: ${q.means}.`, options, answer: options.indexOf(q.gap), explain: `“${q.say}”` }; } const options = rng.shuffle([q.means, ...rng.shuffle(IDIOMS.filter((o) => o !== q)).slice(0, d >= 8 ? 4 : 3).map((o) => o.means)]); return { prompt: `“${q.say}”`, options, answer: options.indexOf(q.means) }; }); }
