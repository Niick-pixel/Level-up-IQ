// Block fit: blocks of different sizes that can't be turned fill the shape exactly.
import { near, growAreas, flood } from '../_engine/grid.js';
import { home } from '../_engine/pieces.js';

export const meta = {
  id: 'block-fit',
  name: 'Block fit',
  blurb: 'Fit every block into the shape. Blocks can’t be turned.',
  howTo: ['Drag blocks into the shape. They snap to the grid.', 'They keep the direction they have.', 'Every block is needed, with no gaps.'],
  skills: ['spatial', 'logic'],
  durationRange: [45, 420],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => ({ w: [4, 5, 5, 6, 6, 7, 7, 8, 8, 9][d - 1], hh: [4, 4, 5, 5, 6, 6, 7, 7, 8, 8][d - 1], each: [4, 4.4, 4.5, 4.6, 4.6, 4.7, 4.8, 4.8, 5, 5][d - 1], bite: [0, 0, 2, 3, 4, 5, 6, 7, 8, 9][d - 1] });
export function generate(rng, d) {
  const { w, hh, each, bite } = setup(d); const nb = near(w, hh);
  for (;;) {
    // bite some corners and edges off the rectangle, keeping one piece
    const out = new Set(); for (let t = 0; out.size < bite && t < 200; t++) { const i = rng.int(0, w * hh - 1); const edge = i % w === 0 || i % w === w - 1 || i < w || i >= w * (hh - 1) || nb[i].some((j) => out.has(j)); if (!edge || out.has(i)) continue; out.add(i); const s = nb.findIndex((_, k) => !out.has(k)); if (flood(nb, s, (j) => !out.has(j)).size !== w * hh - out.size) out.delete(i); }
    const cells = [...Array(w * hh).keys()].filter((i) => !out.has(i)); const id = new Map(cells.map((c, k) => [c, k])); const sub = cells.map((c) => nb[c].filter((j) => id.has(j)).map((j) => id.get(j)));
    const n = Math.round(cells.length / each); const area = growAreas(rng, sub, rng.shuffle(cells.map((_, k) => k)).slice(0, n)); const groups = Array.from({ length: n }, (_, k) => cells.filter((__, i) => area[i] === k)); if (groups.some((g) => g.length < 2 || g.length > 7)) continue;
    const name = (c) => `${c % w},${Math.floor(c / w)}`; const xs = Math.min(...cells.map((c) => c % w)); const ys = Math.min(...cells.map((c) => Math.floor(c / w)));
    return { target: home(cells.map(name)), pieces: groups.map((g) => home(g.map(name))), turn: false, flip: false, answer: groups.map((g) => ({ x: Math.min(...g.map((c) => c % w)) - xs, y: Math.min(...g.map((c) => Math.floor(c / w))) - ys })) };
  }
}
