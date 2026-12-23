// Hex: connect your two sides. There is never a draw: a full board always has exactly one winner.
import { thinkTree } from '../_engine/mcts.js';

export const meta = {
  id: 'hex',
  name: 'Hex',
  blurb: 'Connect your two sides before the computer connects its own.',
  howTo: ['You are blue: join the left side to the right side.', 'The computer is orange and joins top to bottom.', 'Blocking and building are the same thing here. A draw is impossible.'],
  skills: ['strategy', 'spatial'],
  durationRange: [90, 600],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const size = (d) => (d <= 3 ? 6 : d <= 6 ? 7 : d <= 8 ? 8 : 9); export const games = (d) => [60, 120, 220, 350, 550, 800, 1100, 1500, 2000, 2800][d - 1]; const memo = {};
export const near = (n) => (memo[n] ||= Array.from({ length: n * n }, (_, i) => { const x = i % n; const y = Math.floor(i / n); return [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]].map(([a, b]) => [x + a, y + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n).map(([a, b]) => b * n + a); }));
export const initial = (_r, d) => { const n = size(d); return { n, b: new Array(n * n).fill(0), p: 1, left: n * n, won: null }; };
/** Has player p joined its two sides? */
export function joined(b, n, p) { const nb = near(n); const todo = []; const seen = new Uint8Array(n * n); for (let k = 0; k < n; k++) { const i = p === 1 ? k * n : k; if (b[i] === p) { todo.push(i); seen[i] = 1; } } while (todo.length) { const i = todo.pop(); if (p === 1 ? i % n === n - 1 : i >= n * (n - 1)) return true; for (const j of nb[i]) if (b[j] === p && !seen[j]) { seen[j] = 1; todo.push(j); } } return false; }
export const play = (s, i) => { const b = s.b.slice(); b[i] = s.p; return { n: s.n, b, p: 3 - s.p, left: s.left - 1, won: joined(b, s.n, s.p) ? s.p : null }; }; export const winner = (s) => s.won; export const moves = (s) => (s.won ? [] : [...s.b.keys()].filter((i) => !s.b[i]));
export function rollout(s, rng) { const b = s.b.slice(); const free = moves(s); for (let k = free.length; k > 1; k--) { const j = Math.floor(rng.next() * k); [free[k - 1], free[j]] = [free[j], free[k - 1]]; } let p = s.p; for (const i of free) { b[i] = p; p = 3 - p; } return joined(b, s.n, 1) ? 1 : 2; }
export async function ai(s, d, rng, think = thinkTree) { return (await think({ moves, play, winner, rollout }, s, games(d), rng))[0].move; }
