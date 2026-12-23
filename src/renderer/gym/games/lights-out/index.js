import { meta, generate, press, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';

export { meta };
export const game = puzzleGame({
  meta, make: generate, solved, cls: 'lamps', big: 88, room: 500, size: (p) => [p.n, p.n], init: (p) => p.lights.slice(), best: (p) => p.best,
  cell: (p, s, i) => ({ cls: s[i] ? 'lit' : '', label: s[i] ? 'on' : 'off' }), tap: (p, s, i) => press(p.n, s, i),
});
export const start = game.start;
