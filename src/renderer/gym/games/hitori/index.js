import { meta, generate, wrong, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { put } from '../_engine/grid.js';

export { meta };
export const game = puzzleGame({
  meta, make: generate, wrong, solved, size: (p) => [p.n, p.n], init: (p) => new Array(p.n * p.n).fill(0), par: (p) => p.n * p.n * 3,
  cell: (p, s, i) => ({ cls: ['', 'shade', 'keep'][s[i]], text: String(p.num[i]), label: `${p.num[i]}${['', ', shaded', ', kept'][s[i]]}` }),
  tap: (p, s, i) => put(s, i, (s[i] + 1) % 3), alt: (p, s, i) => put(s, i, s[i] === 2 ? 0 : 2), answer: (p) => p.shade.slice(),
});
export const start = game.start;
