import { meta, generate, wrong, solved } from './logic.js';
import { puzzleGame, boxCells } from '../_engine/puzzle.js';
import { borders } from '../_engine/grid.js';

export { meta };
const clear = (s, ids) => s.map((v) => (ids.has(v) ? -1 : v));
export const game = puzzleGame({
  meta, make: generate, wrong, solved, cls: 'areas', size: (p) => [p.n, p.n], init: (p) => new Array(p.n * p.n).fill(-1), par: (p) => p.n * p.n * 2.5,
  cell: (p, s, i) => ({ cls: `${s[i] >= 0 ? `boxed${borders(s, p.n, i)}` : ''}${p.clue[i] ? ' clue' : ''}`, text: p.clue[i] ? String(p.clue[i]) : null, label: `${p.clue[i] || 'empty'}${s[i] >= 0 ? ', in a rectangle' : ''}` }),
  rect: (p, s, a, b) => { const box = boxCells(p.n, a, b); if (box.length < 2) return s; const next = clear(s, new Set(box.map((i) => s[i]).filter((v) => v >= 0))); box.forEach((i) => { next[i] = Math.min(...box); }); return next; },
  tap: (p, s, i) => (s[i] < 0 ? s : clear(s, new Set([s[i]]))), tapOnly: (p, s, i) => s[i] >= 0,
  answer: (p) => p.own.map((k) => p.own.indexOf(k)),
});
export const start = game.start;
