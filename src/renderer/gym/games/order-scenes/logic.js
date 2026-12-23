// Order the scenes: pictures pass one by one. Then put them back in order.
import { OBJECTS } from '../_data/emoji.js';

const THINGS = OBJECTS.map((o) => o.glyph);

export const meta = {
  id: 'order-scenes',
  name: 'Order the scenes',
  blurb: 'Pictures pass one by one. Put them back in the right order.',
  howTo: ['Watch the pictures.', 'Then click them in the order you saw them.', 'Tip: make a little story that links each one to the next.'],
  skills: ['memory'],
  durationRange: [60, 180],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => ({ n: 3 + Math.ceil(d * 0.8), ms: 1250 - d * 60 });
export const makeRounds = (rng, d) => Array.from({ length: 4 }, () => { const { n, ms } = setup(d); const list = rng.shuffle(THINGS).slice(0, n); let mixed; do mixed = rng.shuffle(list); while (mixed.join() === list.join()); return { list, mixed, ms }; });
/** Share of neighbours in the right order, so one slip doesn't cost everything. */
export const grade = (list, got) => { if (list.join() === got.join()) return 1; let ok = 0; for (let i = 1; i < got.length; i++) if (list.indexOf(got[i]) === list.indexOf(got[i - 1]) + 1) ok++; return Math.min(0.9, (ok / (list.length - 1)) * 0.8); };
