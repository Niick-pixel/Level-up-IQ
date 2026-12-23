import { meta, N, isHole, generate, jumps, play, left, solved, scoreRound } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';

export { meta };
export const game = puzzleGame({
  meta, make: generate, solved, cls: 'pegs', big: 70, room: 490, size: () => [N, N], init: (p) => ({ b: p.pegs.slice(), sel: -1 }),
  cell: (p, s, i) => (isHole(i) ? { cls: `hole${s.b[i] ? ' pin' : ''}${s.sel === i ? ' sel' : ''}${s.sel >= 0 && jumps(s.b).some((j) => j[0] === s.sel && j[2] === i) ? ' to' : ''}`, label: s.b[i] ? 'peg' : 'hole' } : { cls: 'blank', label: 'outside' }),
  tap: (p, s, i) => { if (s.b[i]) return { ...s, sel: s.sel === i ? -1 : i }; const j = jumps(s.b).find((x) => x[0] === s.sel && x[2] === i); return j ? { b: play(s.b, j), sel: jumps(play(s.b, j)).some((x) => x[0] === i) ? i : -1 } : null; },
  over: (p, s) => (jumps(s.b).length ? null : `No jumps left, ${left(s.b)} pegs. Undo, or start over.`), note: (p, s) => `${left(s.b)} pegs`,
  score: ({ p, s, d, solved: ok }) => scoreRound({ d, left: left(s.b), start: left(p.pegs), solved: ok }),
});
export const start = game.start;
