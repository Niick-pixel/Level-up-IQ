import { meta, generate, init, tap, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';

export { meta };
const css = ([hue, c, l]) => `oklch(${l} ${c} ${hue})`;
export const game = puzzleGame({
  meta, make: generate, init, tap, solved, cls: 'hue', size: (p) => [p.cols, p.rows], big: 78, room: 700, answer: (p) => ({ at: p.start.map((_, i) => i), sel: -1 }), par: (p) => p.rows * p.cols * 6, wrong: (p, s) => s.at.map((v, i) => (v !== i ? i : -1)).filter((i) => i >= 0),
  cell: (p, s, i) => ({ cls: `${p.fixed[i] ? 'fixed' : ''}${s.sel === i ? ' sel' : ''}`, tone: css(p.colours[s.at[i]]), text: p.fixed[i] ? '•' : '', label: `${p.fixed[i] ? 'fixed, ' : ''}hue ${Math.round(p.colours[s.at[i]][0])}` }),
});
export const start = game.start;
