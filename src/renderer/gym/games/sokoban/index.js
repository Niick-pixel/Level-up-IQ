import { meta, generate, init, move, solved, stuck } from './logic.js';
import { puzzleGame, scorePuzzle } from '../_engine/puzzle.js';
import { h } from '../../../ui/dom.js';

export { meta };
export const game = puzzleGame({
  meta, make: generate, init, solved, cls: 'soko', big: 68, room: 540, size: (p) => [p.w, p.hh], key: move,
  cell: (p, s, i) => { const goal = p.goals.includes(i); const box = s.boxes.includes(i); return { cls: `${p.wall[i] ? 'wall' : ''}${goal ? ' sk-goal' : ''}`, text: box ? h('span', { class: `box${goal ? ' in' : ''}` }) : s.me === i ? h('span', { class: 'me' }) : null, label: p.wall[i] ? 'wall' : `${box ? 'box' : s.me === i ? 'you' : 'floor'}${goal ? ' on a goal' : ''}` }; },
  tap: (p, s, i) => { const v = i - s.me; const dir = { [-1]: 'left', 1: 'right', [-p.w]: 'up', [p.w]: 'down' }[v]; return dir ? move(p, s, dir) : null; },
  over: (p, s) => (stuck(p, s) ? 'A box is stuck in a corner. Undo, or start over.' : null), note: (p, s) => `${s.pushes} pushes · can be done in ${p.pushes}`,
  score: ({ p, s, d, solved: ok, seconds }) => scorePuzzle({ solved: ok, d, seconds, moves: s.pushes, best: p.pushes }),
});
export const start = game.start;
