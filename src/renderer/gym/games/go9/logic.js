// Go on a small board. Area scoring: your stones plus the empty points only you surround.
import { thinkTree } from '../_engine/mcts.js';

export const meta = {
  id: 'go9',
  name: 'Go 9×9',
  blurb: 'Surround more of the board than the computer. The oldest board game still played.',
  howTo: ['You are black. Place a stone on any crossing.', 'Stones with no free crossing next to their group are captured.', 'Pass when nothing is left to gain. After two passes in a row, stones and surrounded points are counted.'],
  skills: ['strategy', 'spatial'],
  durationRange: [240, 1200],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const N = 9; const A = N * N; export const NB = Array.from({ length: A }, (_, i) => { const x = i % N; const y = Math.floor(i / N); return [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => b * N + a); });
export const komi = (d) => (d <= 2 ? 0.5 : d <= 5 ? 3.5 : 5.5); export const games = (d) => [40, 80, 140, 220, 320, 450, 650, 900, 1200, 1600][d - 1];
export const initial = (_rng, d) => ({ b: new Array(A).fill(0), p: 1, ko: -1, passes: 0, taken: [0, 0, 0], n: 0, komi: komi(d) });
/** The group of a stone and how many free points it has. */
export function groupOf(b, i) { const c = b[i]; const list = [i]; const seen = new Uint8Array(A); seen[i] = 1; let free = 0; for (let k = 0; k < list.length; k++) for (const j of NB[list[k]]) { if (seen[j]) continue; seen[j] = 1; if (!b[j]) free++; else if (b[j] === c) list.push(j); } return { list, free }; }
/** Puts a stone on b (changes it). Returns the captured points, or null if that is suicide. */
export function put(b, i, c) { b[i] = c; const got = []; for (const j of NB[i]) if (b[j] === 3 - c) { const g = groupOf(b, j); if (!g.free) for (const k of g.list) { b[k] = 0; got.push(k); } } if (!got.length && !groupOf(b, i).free) { b[i] = 0; return null; } return got; }
export function play(s, m) { if (m === -1) return { ...s, p: 3 - s.p, ko: -1, passes: s.passes + 1, n: s.n + 1 }; const b = s.b.slice(); const got = put(b, m, s.p); const taken = s.taken.slice(); taken[s.p] += got.length; const ko = got.length === 1 && groupOf(b, m).list.length === 1 && groupOf(b, m).free === 1 ? got[0] : -1; return { ...s, b, p: 3 - s.p, ko, passes: 0, taken, n: s.n + 1 }; }
export const legal = (s, i) => !s.b[i] && i !== s.ko && put(s.b.slice(), i, s.p) !== null; export const moves = (s) => [...s.b.keys()].filter((i) => legal(s, i)).concat(-1);
export function count(b) { const out = [0, 0, 0]; const seen = new Uint8Array(A); for (let i = 0; i < A; i++) { if (b[i]) { out[b[i]]++; continue; } if (seen[i]) continue; seen[i] = 1; const area = [i]; let edge = 0; for (let k = 0; k < area.length; k++) for (const j of NB[area[k]]) { if (b[j]) edge |= b[j]; else if (!seen[j]) { seen[j] = 1; area.push(j); } } if (edge === 1 || edge === 2) out[edge] += area.length; } return out; }
export const lead = (s) => { const c = count(s.b); return c[1] - c[2] - s.komi; }; export const winner = (s) => (s.passes < 2 && s.n < 240 ? null : lead(s) > 0 ? 1 : 2);
const eye = (b, i, c) => { for (const j of NB[i]) if (b[j] !== c) return false; let bad = 0; const x = i % N; const y = Math.floor(i / N); let off = 0; for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const u = x + dx; const v = y + dy; if (u < 0 || v < 0 || u >= N || v >= N) off = 1; else if (b[v * N + u] === 3 - c) bad++; } return bad + off < 2; };
/** Worth trying: everything except filling your own eyes. */
export const sensible = (s) => { const m = []; for (let i = 0; i < A; i++) if (!s.b[i] && !eye(s.b, i, s.p) && legal(s, i)) m.push(i); return m.length ? m : [-1]; };
export function rollout(s, rng) { const b = s.b.slice(); let p = s.p; let ko = s.ko; let passes = s.passes; const empty = []; for (let i = 0; i < A; i++) if (!b[i]) empty.push(i); for (let n = 0; n < 130 && passes < 2; n++) { let done = false; for (let t = empty.length; t > 0; t--) { const k = Math.floor(rng.next() * t); const i = empty[k]; empty[k] = empty[t - 1]; empty[t - 1] = i; if (b[i] || i === ko || eye(b, i, p)) continue; const got = put(b, i, p); if (!got) continue; const last = empty.pop(); if (last !== i) empty[empty.indexOf(i)] = last; for (const g of got) empty.push(g); ko = got.length === 1 && groupOf(b, i).free === 1 ? got[0] : -1; done = true; break; } passes = done ? 0 : passes + 1; p = 3 - p; } const c = count(b); return c[1] - c[2] - s.komi > 0 ? 1 : 2; }
export const tree = { moves: sensible, play, winner, rollout };
export async function ai(s, d, rng, think = thinkTree) { if (s.passes && lead(s) < 0) return -1; const order = await think(tree, s, games(d), rng); return order[0]?.move ?? -1; }
