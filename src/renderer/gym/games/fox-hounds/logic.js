// Fox and hounds: four hounds that only move forward try to corner one fox.
import { bestMove, WIN } from '../_engine/negamax.js';

export const meta = {
  id: 'fox-hounds',
  name: 'Fox and Hounds',
  blurb: 'You lead four hounds. Corner the fox before it slips past.',
  howTo: ['Your hounds move one step diagonally, only upwards.', 'The fox moves one step diagonally in any direction, and starts.', 'You win if the fox can’t move. It wins if it reaches the bottom row. Played well, the hounds always win.'],
  skills: ['strategy'],
  durationRange: [45, 300],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const initial = (rng) => ({ fox: rng.pick([1, 3, 5, 7]), dogs: [56, 58, 60, 62], p: 2, n: 0 });
const steps = (i, dys) => { const x = i % 8; const y = Math.floor(i / 8); const out = []; for (const dy of dys) for (const dx of [-1, 1]) if (x + dx >= 0 && x + dx < 8 && y + dy >= 0 && y + dy < 8) out.push((y + dy) * 8 + x + dx); return out; };
export function moves(s) { const full = (i) => i === s.fox || s.dogs.includes(i); return s.p === 2 ? steps(s.fox, [1, -1]).filter((i) => !full(i)).map((to) => ({ from: s.fox, to })) : s.dogs.flatMap((from) => steps(from, [-1]).filter((i) => !full(i)).map((to) => ({ from, to }))); }
export const play = (s, m) => (s.p === 2 ? { ...s, fox: m.to, p: 1, n: s.n + 1 } : { ...s, dogs: s.dogs.map((c) => (c === m.from ? m.to : c)).sort((a, b) => a - b), p: 2, n: s.n + 1 });
export const winner = (s) => (s.fox >= 56 ? 2 : moves(s).length ? null : 3 - s.p);
/** Steps the fox still needs if the hounds stood still; 20 if it is shut in. */
export function escape(s) { const dogs = new Set(s.dogs); let layer = [s.fox]; const seen = new Set(layer); for (let n = 0; layer.length; n++) { const next = []; for (const i of layer) { if (i >= 56) return n; for (const j of steps(i, [1, -1])) if (!dogs.has(j) && !seen.has(j)) { seen.add(j); next.push(j); } } layer = next; } return 20; }
const evaluate = (s) => { const v = -escape(s) * 10 + moves({ ...s, p: 2 }).length * 3; return s.p === 2 ? v : -v; }; export const tree = { moves, play, evaluate, over: (s) => { const w = winner(s); return w === null ? null : w === s.p ? WIN - s.n : -WIN + s.n; } };
export function ai(s, d, rng) { return bestMove(tree, s, [1, 1, 2, 3, 3, 5, 5, 7, 9, 11][d - 1], { rng, slip: [0.45, 0.3, 0.2, 0.15, 0.08, 0.04, 0, 0, 0, 0][d - 1], budget: 24000 }).move; }
