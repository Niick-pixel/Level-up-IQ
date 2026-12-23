import { meta, generate, wrong, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { borders, put } from '../_engine/grid.js';

export { meta };
export const game = puzzleGame({
  meta, make: generate, wrong, solved, cls: 'areas', size: (p) => [p.n, p.n], init: (p) => new Array(p.n * p.n).fill(0), par: (p) => p.n * p.n * 3,
  cell: (p, s, i) => ({ cls: `t${p.area[i] % 4}${borders(p.area, p.n, i)}`, text: ['', '★', '·'][s[i]], label: ['empty', 'star', 'no star'][s[i]] }),
  tap: (p, s, i) => put(s, i, (s[i] + 1) % 3), alt: (p, s, i) => put(s, i, s[i] === 2 ? 0 : 2), answer: (p) => { const s = new Array(p.n * p.n).fill(0); p.stars.forEach((i) => { s[i] = 1; }); return s; },
});
export const start = game.start;
