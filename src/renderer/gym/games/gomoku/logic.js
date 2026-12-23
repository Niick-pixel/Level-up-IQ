// Gomoku: five in a row on a large board.
import { bestMove, WIN } from '../_engine/negamax.js';

export const meta = {
  id: 'gomoku',
  name: 'Gomoku',
  blurb: 'Five in a row, on a board big enough to set traps.',
  howTo: ['You are black and start. Place a stone on any crossing.', 'Five of your stones in a row win: across, down or diagonally.', 'Make two threats at once: only one can be blocked.'],
  skills: ['strategy'],
  durationRange: [90, 600],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const N = 13; const A = N * N; const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
const WIN5 = []; const THRU = Array.from({ length: A }, () => []); for (let i = 0; i < A; i++) for (const [dx, dy] of DIRS) { const x = i % N; const y = Math.floor(i / N); const ex = x + dx * 4; const ey = y + dy * 4; if (ex < 0 || ex >= N || ey < 0 || ey >= N) continue; const l = [0, 1, 2, 3, 4].map((k) => (y + dy * k) * N + x + dx * k); l.forEach((c) => THRU[c].push(WIN5.length)); WIN5.push(l); }
const VALUE = [0, 1, 12, 120, 1500, 0]; // how much a line of five with 1..4 stones of one colour is worth
export const initial = () => ({ b: new Array(A).fill(0), p: 1, n: 0, won: 0 });
export const play = (s, i) => { const b = s.b.slice(); b[i] = s.p; const won = THRU[i].some((k) => WIN5[k].every((c) => b[c] === s.p)) ? s.p : 0; return { b, p: 3 - s.p, n: s.n + 1, won }; };
export const winner = (s) => s.won || (s.n === A ? 0 : null); export const moves = (s) => (s.won ? [] : [...s.b.keys()].filter((i) => !s.b[i]));
/** How good a point is for player p: what it builds plus what it stops. */
export function worth(b, i, p) { let v = 0; for (const k of THRU[i]) { let own = 0; let other = 0; for (const c of WIN5[k]) { if (b[c] === p) own++; else if (b[c]) other++; } if (!other) v += own === 4 ? 100000 : VALUE[own + 1]; if (!own && other) v += other === 4 ? 20000 : VALUE[other + 1] * 0.8; } return v; }
export function ranked(s) { if (!s.n) return [Math.floor(A / 2)]; const near = new Set(); s.b.forEach((v, i) => { if (!v) return; const x = i % N; const y = Math.floor(i / N); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const a = x + dx; const c = y + dy; if (a >= 0 && c >= 0 && a < N && c < N && !s.b[c * N + a]) near.add(c * N + a); } }); return [...near].map((i) => [i, worth(s.b, i, s.p)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]); }
const evaluate = (s) => { let v = 0; for (const l of WIN5) { let a = 0; let c = 0; for (const i of l) { if (s.b[i] === s.p) a++; else if (s.b[i]) c++; } if (a && !c) v += VALUE[a] * 1.3; else if (c && !a) v -= VALUE[c]; } return v; };
export const tree = { moves: (s) => ranked(s).slice(0, 7), play, evaluate, over: (s) => (s.won ? -WIN + s.n : s.n === A ? 0 : null) };
export const setup = (d) => ({ depth: [1, 1, 1, 2, 2, 2, 3, 3, 4, 4][d - 1], slip: [0.55, 0.4, 0.28, 0.25, 0.16, 0.08, 0.05, 0, 0, 0][d - 1], budget: d >= 9 ? 2600 : 1400 });
export function ai(s, d, rng) { const { depth, slip, budget } = setup(d); return bestMove(tree, s, depth, { rng, slip, budget }).move; }
