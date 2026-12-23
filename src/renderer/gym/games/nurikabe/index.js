import { meta, generate, wrong, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { put } from '../_engine/grid.js';

export { meta };
const free = (p, s, i, v) => (p.clue[i] ? s : put(s, i, v));
export const game = puzzleGame({
  meta, make: generate, wrong, solved, size: (p) => [p.n, p.n], init: (p) => new Array(p.n * p.n).fill(0), par: (p) => p.n * p.n * 4,
  cell: (p, s, i) => ({ cls: `${['', 'shade', 'keep'][s[i]]}${p.clue[i] ? ' clue' : ''}`, text: p.clue[i] ? String(p.clue[i]) : null, label: p.clue[i] ? `island of ${p.clue[i]}` : ['empty', 'sea', 'island'][s[i]] }),
  tap: (p, s, i) => free(p, s, i, (s[i] + 1) % 3), alt: (p, s, i) => free(p, s, i, s[i] === 2 ? 0 : 2), answer: (p) => p.sea.slice(),
});
export const start = game.start;
