// Dots and boxes: close the fourth side of a box and it is yours, and you go again.
import { bestMove, WIN } from '../_engine/negamax.js';

export const meta = {
  id: 'dots-boxes',
  name: 'Dots and Boxes',
  blurb: 'Draw lines, close boxes, and don’t open a chain for the computer.',
  howTo: ['Click between two dots to draw a line.', 'Whoever draws the fourth side of a box owns it and goes again.', 'Most boxes win. Tip: count the chains near the end.'],
  skills: ['strategy'],
  durationRange: [60, 420],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const size = (d) => (d <= 3 ? 3 : d <= 7 ? 4 : 5); const memo = {};
/** Lines 0…: first the flat ones row by row, then the upright ones. Each box knows its four lines. */
export const shape = (n) => (memo[n] ||= (() => { const flat = (n + 1) * n; const boxes = Array.from({ length: n * n }, (_, i) => { const x = i % n; const y = Math.floor(i / n); return [y * n + x, (y + 1) * n + x, flat + y * (n + 1) + x, flat + y * (n + 1) + x + 1]; }); const of = Array.from({ length: flat * 2 }, (_, e) => boxes.flatMap((b, i) => (b.includes(e) ? [i] : []))); return { flat, lines: flat * 2, boxes, of }; })());
export const initial = (_r, d) => { const n = size(d); return { n, e: new Array(shape(n).lines).fill(0), own: new Array(n * n).fill(0), p: 1, left: shape(n).lines }; };
export const sides = (s, b) => shape(s.n).boxes[b].filter((e) => s.e[e]).length; export const moves = (s) => s.e.flatMap((v, i) => (v ? [] : [i]));
export function play(s, i) { const e = s.e.slice(); e[i] = s.p; let own = s.own; let again = false; const t = { ...s, e }; for (const b of shape(s.n).of[i]) if (sides(t, b) === 4) { if (own === s.own) own = own.slice(); own[b] = s.p; again = true; } return { n: s.n, e, own, p: again ? s.p : 3 - s.p, left: s.left - 1 }; }
export const boxes = (s, p) => s.own.filter((o) => o === p).length; export const winner = (s) => (s.left ? null : Math.sign(boxes(s, 1) - boxes(s, 2)) === 1 ? 1 : boxes(s, 1) === boxes(s, 2) ? 0 : 2);
const lead = (s) => (boxes(s, s.p) - boxes(s, 3 - s.p)) * 100; const gives = (s, i) => shape(s.n).of[i].some((b) => sides(s, b) === 2); const takes = (s, i) => shape(s.n).of[i].some((b) => sides(s, b) === 3);
/** In the search only moves that matter: one box to take, else safe ones, else one line of each chain. */
export function useful(s) { const all = moves(s); const take = all.filter((i) => takes(s, i)); const safe = all.filter((i) => !gives(s, i) && !takes(s, i)); if (safe.length > 7) return take.length ? take.slice(0, 1) : safe; if (safe.length) return [...take.slice(0, 1), ...safe]; return all; }
export const tree = { moves: useful, play, evaluate: lead, over: (s) => (s.left ? null : lead(s) + Math.sign(lead(s)) * (WIN / 10)), sameSide: (a, b) => a.p === b.p };
export function ai(s, d, rng) {
  const all = moves(s); const take = all.filter((i) => takes(s, i)); const safe = all.filter((i) => !takes(s, i) && !gives(s, i)); if (rng.chance([0.5, 0.35, 0.22, 0.18, 0.1, 0.05, 0, 0, 0, 0][d - 1])) return rng.pick(all);
  if (d >= 5 && safe.length <= 5) return bestMove(tree, s, d >= 8 ? 14 : 8, { rng, budget: d >= 8 ? 26000 : 9000 }).move; if (take.length) return rng.pick(take); if (safe.length) return rng.pick(safe);
  // every line gives something away: open the shortest chain
  const cost = (i) => { let t = play(s, i); let k = 0; for (;;) { const next = moves(t).find((j) => takes(t, j)); if (next === undefined) return k; t = play(t, next); k++; } }; return all.map((i) => [i, d >= 3 ? cost(i) : 0]).sort((a, b) => a[1] - b[1])[0][0];
}
