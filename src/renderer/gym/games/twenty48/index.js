import { meta, N, generate, init, move, solved, stuck, scoreRound } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';

export { meta };
export const game = puzzleGame({
  meta, make: generate, init, solved, key: move, score: scoreRound, cls: 'tiles', big: 112, room: 470, size: () => [N, N],
  cell: (p, s, i) => ({ cls: s.b[i] ? `v${Math.min(11, Math.log2(s.b[i]))}` : '', text: s.b[i] ? String(s.b[i]) : null }),
  note: (p, s) => `Reach ${p.target} · ${s.points} points`, over: (p, s) => (stuck(s) ? 'No moves left. Undo, start over, or give up.' : null),
});
export const start = game.start;
