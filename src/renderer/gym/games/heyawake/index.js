import { meta, generate, wrong, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { borders, put } from '../_engine/grid.js';

export { meta };
export const game = puzzleGame({
  meta, make: generate, wrong, solved, cls: 'areas', size: (p) => [p.n, p.n], init: (p) => new Array(p.n * p.n).fill(0), par: (p) => p.n * p.n * 4,
  cell: (p, s, i) => { const c = p.room.indexOf(p.room[i]) === i ? p.clue[p.room[i]] : null; return { cls: `${['', 'shade', 'keep'][s[i]]}${borders(p.room, p.n, i)}`, corner: c != null ? String(c) : null, label: `${['open', 'shaded', 'kept open'][s[i]]}, room ${p.room[i] + 1}${p.clue[p.room[i]] != null ? `, needs ${p.clue[p.room[i]]}` : ''}` }; },
  tap: (p, s, i) => put(s, i, (s[i] + 1) % 3), alt: (p, s, i) => put(s, i, s[i] === 2 ? 0 : 2), answer: (p) => p.shade.slice(),
});
export const start = game.start;
