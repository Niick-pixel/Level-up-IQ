// Constellations: name a star pattern, drawn from real star positions.
import { SKY } from '../_data/stars.js';
import { pickTiered } from '../_engine/tiered.js';

export const meta = {
  id: 'constellations',
  name: 'Constellations',
  blurb: 'Real star patterns. Which constellation is it?',
  howTo: ['Name the star pattern. Brighter stars are drawn larger, and north is up.', 'From level 5 other stars are shown as well; from level 8 the lines are gone.', 'After the answer the lines appear.'],
  skills: ['knowledge', 'spatial'],
  durationRange: [60, 240],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

export { SKY }; export const COUNT = 9; export const looks = (d) => ({ rest: d >= 5, lines: d < 8 });
export const makeQuestions = (rng, d) => pickTiered(rng, SKY, d, COUNT).map((c) => { const others = pickTiered(rng, SKY.filter((o) => o !== c), d, 9); const say = (o) => `${o.name}, ${o.picture}`; const options = rng.shuffle([say(c), ...rng.shuffle(others).slice(0, 3).map(say)]); const top = c.stars.reduce((a, b) => (b[2] < a[2] ? b : a)); return { sky: c, looks: looks(d), prompt: 'Which constellation is this?', options, answer: options.indexOf(say(c)), explain: `${say(c)}. Its brightest star has magnitude ${top[2]} (the smaller, the brighter).` }; });
