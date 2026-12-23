import { meta, generate, wrong, solved, step, arms } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { put } from '../_engine/grid.js';

export { meta };
const ARROW = { L: '←', R: '→', U: '↑', D: '↓' }; const WORD = { L: 'left', R: 'right', U: 'above', D: 'below' };
export const game = puzzleGame({
  meta, make: generate, wrong, solved, step, cls: 'nl-lines yaji', size: (p) => [p.n, p.n], par: (p) => p.n * p.n * 5,
  init: (p) => ({ shade: new Array(p.n * p.n).fill(0), right: new Array(p.n * p.n).fill(0), down: new Array(p.n * p.n).fill(0) }),
  cell: (p, s, i) => { const c = p.clues[i]; return c ? { cls: 'clue', text: `${c.count}${ARROW[c.dir]}`, label: `${c.count} shaded to the ${WORD[c.dir]}` } : { cls: s.shade[i] ? 'shade' : '', arms: arms(p.n, s, i), tone: 0, label: s.shade[i] ? 'shaded' : arms(p.n, s, i) ? 'on the loop' : 'empty' }; },
  tap: (p, s, i) => (p.clues[i] || arms(p.n, s, i) ? s : { ...s, shade: put(s.shade, i, s.shade[i] ? 0 : 1) }), answer: (p) => ({ shade: p.shade, right: p.right, down: p.down }),
});
export const start = game.start;
