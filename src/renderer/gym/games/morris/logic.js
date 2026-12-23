// Nine Men's Morris: three in a line (a mill) takes a piece from the other side.
import { bestMove, WIN } from '../_engine/negamax.js';

export const meta = {
  id: 'morris',
  name: 'Nine Men’s Morris',
  blurb: 'Build lines of three to take pieces. A game the Romans already played.',
  howTo: ['First each side places nine pieces, then they move along the lines.', 'Three in a line is a mill: take one piece of the computer.', 'With only three pieces left you may jump anywhere. With two you have lost.'],
  skills: ['strategy'],
  durationRange: [120, 900],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

/** The 24 points on a 7 × 7 grid, ring by ring from the outside, clockwise from the top left. */
export const AT = [0, 1, 2].flatMap((r) => [[r, r], [3, r], [6 - r, r], [6 - r, 3], [6 - r, 6 - r], [3, 6 - r], [r, 6 - r], [r, 3]]);
export const NEXT = AT.map((_, i) => { const r = Math.floor(i / 8); const k = i % 8; const out = [r * 8 + ((k + 1) % 8), r * 8 + ((k + 7) % 8)]; if (k % 2) { if (r > 0) out.push(i - 8); if (r < 2) out.push(i + 8); } return out; });
export const MILLS = [...[0, 1, 2].flatMap((r) => [0, 2, 4, 6].map((k) => [r * 8 + k, r * 8 + k + 1, r * 8 + ((k + 2) % 8)])), ...[1, 3, 5, 7].map((k) => [k, k + 8, k + 16])]; const OF = AT.map((_, i) => MILLS.filter((m) => m.includes(i)));
export const initial = () => ({ b: new Array(24).fill(0), p: 1, hand: [0, 9, 9], quiet: 0 }); export const has = (s, p) => s.b.filter((v) => v === p).length;
const inMill = (b, i) => OF[i].some((m) => m.every((c) => b[c] === b[i])); const takeable = (b, p) => { const all = []; const free = []; for (let i = 0; i < 24; i++) if (b[i] === p) { all.push(i); if (!inMill(b, i)) free.push(i); } return free.length ? free : all; };
export function moves(s) { const { b, p } = s; const out = []; const add = (from, to) => { const c = b.slice(); if (from >= 0) c[from] = 0; c[to] = p; if (inMill(c, to)) for (const take of takeable(c, 3 - p)) out.push({ from, to, take }); else out.push({ from, to, take: -1 }); }; if (s.hand[p]) { for (let i = 0; i < 24; i++) if (!b[i]) add(-1, i); return out; } const fly = has(s, p) === 3; for (let i = 0; i < 24; i++) if (b[i] === p) for (const to of fly ? b.keys() : NEXT[i]) if (!b[to]) add(i, to); return out; }
export function play(s, m) { const b = s.b.slice(); if (m.from >= 0) b[m.from] = 0; b[m.to] = s.p; if (m.take >= 0) b[m.take] = 0; const hand = s.hand.slice(); if (m.from < 0) hand[s.p]--; return { b, p: 3 - s.p, hand, quiet: m.take >= 0 || m.from < 0 ? 0 : s.quiet + 1 }; }
export const winner = (s) => { if (s.quiet >= 60) return 0; if (!s.hand[s.p] && (has(s, s.p) < 3 || !moves(s).length)) return 3 - s.p; return null; };
const evaluate = (s) => { const { p } = s; const q = 3 - p; let v = (has(s, p) + s.hand[p] - has(s, q) - s.hand[q]) * 100; for (const m of MILLS) { let a = 0; let c = 0; for (const i of m) { if (s.b[i] === p) a++; else if (s.b[i]) c++; } if (a === 3) v += 22; else if (a === 2 && !c) v += 14; if (c === 3) v -= 22; else if (c === 2 && !a) v -= 14; } for (let i = 0; i < 24; i++) if (s.b[i]) for (const j of NEXT[i]) if (!s.b[j]) v += s.b[i] === p ? 2 : -2; return v; };
export const tree = { moves, play, evaluate, over: (s) => { const w = winner(s); return w === null ? null : w === 0 ? 0 : w === s.p ? WIN : -WIN; } };
export function ai(s, d, rng) { return bestMove(tree, s, [1, 1, 2, 2, 3, 3, 3, 4, 4, 5][d - 1], { rng, slip: [0.5, 0.35, 0.3, 0.2, 0.16, 0.1, 0.05, 0.02, 0, 0][d - 1], budget: d >= 8 ? 16000 : 7000 }).move; }
