// Ultimate tic-tac-toe: nine boards in one. Where you play decides where the other one must play.
import { thinkTree } from '../_engine/mcts.js';

export const meta = {
  id: 'ultimate-ttt',
  name: 'Ultimate tic-tac-toe',
  blurb: 'Nine small boards make one big one. Your move decides where the computer plays.',
  howTo: ['Win three small boards in a row to win the game.', 'The square you choose decides the board the other side must play in next.', 'If that board is finished, they may play anywhere.'],
  skills: ['strategy'],
  durationRange: [90, 480],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

const L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]; export const games = (d) => [30, 70, 130, 220, 350, 550, 850, 1300, 2000, 3000][d - 1];
/** 1 or 2: won, 3: full without a winner, 0: open. */
export const small = (b, k) => { for (const [x, y, z] of L) { const v = b[k * 9 + x]; if (v && v === b[k * 9 + y] && v === b[k * 9 + z]) return v; } for (let i = 0; i < 9; i++) if (!b[k * 9 + i]) return 0; return 3; };
export const initial = () => ({ b: new Array(81).fill(0), w: new Array(9).fill(0), p: 1, go: -1 });
export const winner = (s) => { for (const [x, y, z] of L) if (s.w[x] && s.w[x] < 3 && s.w[x] === s.w[y] && s.w[x] === s.w[z]) return s.w[x]; return s.w.every(Boolean) ? 0 : null; };
/** Moves are 0..80: board × 9 + square. */
export const moves = (s) => { const out = []; if (winner(s) !== null) return out; for (let k = 0; k < 9; k++) if (!s.w[k] && (s.go < 0 || s.go === k)) for (let i = 0; i < 9; i++) if (!s.b[k * 9 + i]) out.push(k * 9 + i); return out; };
export const play = (s, m) => { const b = s.b.slice(); b[m] = s.p; const k = Math.floor(m / 9); const v = small(b, k); let { w } = s; if (v) { w = w.slice(); w[k] = v; } return { b, w, p: 3 - s.p, go: w[m % 9] ? -1 : m % 9 }; };
export function rollout(s, rng) { let t = s; for (;;) { const e = winner(t); if (e !== null) return e; const m = moves(t); t = play(t, m[Math.floor(rng.next() * m.length)]); } }
export async function ai(s, d, rng, think = thinkTree) { return (await think({ moves, play, winner, rollout }, s, games(d), rng))[0].move; }
