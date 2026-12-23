// FreeCell: all cards are open, four free places, and nearly pure thinking. Every deal here was solved first.
import { fits, rank, suit } from '../_engine/cards.js';

export const meta = {
  id: 'freecell',
  name: 'FreeCell',
  blurb: 'All cards are open. Four free places. It is all planning, no luck.',
  howTo: ['Build columns downwards in alternating colours, and the four suits upwards from the ace.', 'Each free place holds one card. Drag cards, or click one and then its goal.', 'Right click sends a card home. Every deal can be won.'],
  skills: ['strategy', 'logic'],
  durationRange: [120, 1200],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const ranksFor = (d) => (d <= 2 ? 7 : d <= 4 ? 9 : d <= 6 ? 11 : 13);
/** state: cols (last card is on top), free (4 places, -1 empty), home (how many cards of each suit) */
export const deal = (rng, ranks) => { const cards = rng.shuffle([...Array(ranks * 4).keys()]); const cols = Array.from({ length: 8 }, () => []); cards.forEach((c, i) => cols[i % 8].push(c)); return { cols, free: [-1, -1, -1, -1], home: [0, 0, 0, 0] }; };
export const goesHome = (s, c) => s.home[suit(c)] === rank(c); export const won = (s) => s.cols.every((c) => !c.length) && s.free.every((c) => c < 0);
/** The run a card starts: it and everything on it, or null if that isn't in order. */
export const run = (col, i) => { for (let k = i + 1; k < col.length; k++) if (!fits(col[k], col[k - 1])) return null; return col.slice(i); };
export const room = (s, toEmpty) => (s.free.filter((c) => c < 0).length + 1) * 2 ** (s.cols.filter((c) => !c.length).length - (toEmpty ? 1 : 0));
/** Places are 'c3:5' (column 3, card 5), 'f2' (free place), 'h' (home). Returns the new state or null. */
export function move(s, from, to) {
  const col = from[0] === 'c' ? Number(from[1]) : -1; let cards; if (col >= 0) { cards = run(s.cols[col], Number(from.slice(3))); if (!cards?.length) return null; } else { const c = s.free[Number(from[1])]; if (!(c >= 0)) return null; cards = [c]; }
  const t = { cols: s.cols.slice(), free: s.free.slice(), home: s.home.slice() }; if (col >= 0) t.cols[col] = s.cols[col].slice(0, -cards.length); else t.free[Number(from[1])] = -1;
  if (to[0] === 'h') { if (cards.length > 1 || !goesHome(s, cards[0])) return null; t.home[suit(cards[0])]++; return t; }
  if (to[0] === 'f') { const k = Number(to[1]); if (cards.length > 1 || s.free[k] >= 0) return null; t.free[k] = cards[0]; return t; }
  const k = Number(to[1]); if (k === col) return null; const goal = s.cols[k]; if (goal.length && !fits(cards[0], goal.at(-1))) return null; if (cards.length > room(s, !goal.length)) return null; t.cols[k] = [...goal, ...cards]; return t;
}
const code = (s) => `${s.cols.map((c) => c.join()).sort().join('|')}/${s.free.slice().sort((a, b) => a - b)}`;
/** Best-first search with single cards. Returns the list of states to the end, or null after `cap` positions. */
export function solve(start, cap = 2500) {
  const need = (s) => { let v = 0; s.cols.forEach((c) => { c.forEach((x, i) => { v += 4; let under = 0; for (let k = i + 1; k < c.length; k++) if (rank(c[k]) > rank(x)) under++; if (under) v += 1; }); for (let i = 1; i < c.length; i++) if (!fits(c[i], c[i - 1])) v += 1.4; }); s.free.forEach((c) => { if (c >= 0) v += 6; }); for (let q = 0; q < 4; q++) { const c = s.home[q] * 4 + q; for (const col of s.cols) { const i = col.indexOf(c); if (i >= 0) v += (col.length - 1 - i) * 2; } } return v; };
  const heap = []; const push = (n) => { heap.push(n); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].v <= heap[i].v) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }; const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let k = i * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1].v < heap[k].v) k++; if (heap[i].v <= heap[k].v) break; [heap[i], heap[k]] = [heap[k], heap[i]]; i = k; } } return top; };
  const seen = new Set([code(start)]); push({ s: start, v: need(start), up: null, n: 0 });
  for (let step = 0; heap.length && step < cap; step++) { const at = pop(); if (won(at.s)) { const path = []; for (let q = at; q; q = q.up) path.push(q.s); return path.reverse(); } const { s } = at; const from = [...s.cols.flatMap((c, i) => (c.length ? [`c${i}:${c.length - 1}`] : [])), ...s.free.flatMap((c, i) => (c >= 0 ? [`f${i}`] : []))]; const freeAt = s.free.indexOf(-1); const emptyAt = s.cols.findIndex((c) => !c.length);
    const goals = ['h', ...s.cols.flatMap((c, i) => (c.length ? [`c${i}`] : [])), ...(emptyAt >= 0 ? [`c${emptyAt}`] : []), ...(freeAt >= 0 ? [`f${freeAt}`] : [])]; for (const a of from) for (const b of goals) { if (a[0] === 'f' && b[0] === 'f') continue; const t = move(s, a, b); if (!t) continue; const key = code(t); if (seen.has(key)) continue; seen.add(key); push({ s: t, v: need(t) + at.n * 0.12, up: at, n: at.n + 1 }); } }
  return null;
}
export function generate(rng, d) { for (;;) { const start = deal(rng, ranksFor(d)); const path = solve(start); if (path) return { start, ranks: ranksFor(d), steps: path.length - 1 }; } }
