// Klondike, the solitaire most people simply call Solitaire. Only deals that were won in a trial game are used.
import { fits, rank, suit } from '../_engine/cards.js';

export const meta = {
  id: 'klondike',
  name: 'Klondike',
  blurb: 'The classic solitaire. Every deal here can be won.',
  howTo: ['Build columns downwards in alternating colours, and the four suits upwards from the ace.', 'Only a king may go into an empty column. Click the stock to turn cards.', 'Drag cards, or click one and then its goal. Right click sends a card home. From level 6 you turn three cards at once.'],
  skills: ['strategy'],
  durationRange: [120, 900],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const turnBy = (d) => (d <= 5 ? 1 : 3);
/** state: cols [{ down, up }], stock and waste (last is on top), home (cards of each suit) */
export function deal(rng) { const c = rng.shuffle([...Array(52).keys()]); const cols = Array.from({ length: 7 }, (_, i) => ({ down: c.splice(0, i), up: c.splice(0, 1) })); return { cols, stock: c, waste: [], home: [0, 0, 0, 0] }; }
export const won = (s) => s.home.every((n) => n === 13); export const goesHome = (s, c) => s.home[suit(c)] === rank(c);
export function turn(s, by) { if (!s.stock.length) return s.waste.length ? { ...s, stock: s.waste.slice().reverse(), waste: [] } : null; const n = Math.min(by, s.stock.length); return { ...s, stock: s.stock.slice(0, -n), waste: [...s.waste, ...s.stock.slice(-n).reverse()] }; }
/** Places: 'c3:1' (column 3, open card 1), 'w' (waste), 'h2' (home of suit 2), as goals 'c3' and 'h'. */
export function move(s, from, to) {
  const t = { ...s, cols: s.cols.slice() }; let cards; if (from[0] === 'w') { if (!s.waste.length) return null; cards = [s.waste.at(-1)]; t.waste = s.waste.slice(0, -1); } else if (from[0] === 'h') { const q = Number(from[1]); if (!s.home[q] || to[0] === 'h') return null; cards = [(s.home[q] - 1) * 4 + q]; t.home = s.home.slice(); t.home[q]--; } else { const i = Number(from[1]); const k = Number(from.slice(3)); const c = s.cols[i]; cards = c.up.slice(k); if (!cards.length) return null; const up = c.up.slice(0, k); const down = c.down.slice(); if (!up.length && down.length) up.push(down.pop()); t.cols[i] = { down, up }; }
  if (to[0] === 'h') { if (cards.length > 1 || !goesHome(s, cards[0])) return null; t.home = s.home.slice(); t.home[suit(cards[0])]++; return t; }
  const j = Number(to[1]); if (from[0] === 'c' && Number(from[1]) === j) return null; const g = s.cols[j].up; if (g.length ? !fits(cards[0], g.at(-1)) : rank(cards[0]) !== 12) return null; t.cols[j] = { down: s.cols[j].down, up: [...g, ...cards] }; return t;
}
/** One quick game played by simple rules with some luck. True if it was won. */
export function trial(start, by, rng) { let s = start; let idle = 0; for (let n = 0; n < 700; n++) { if (won(s)) return n; const opts = []; const low = Math.min(...s.home); const froms = [...s.cols.flatMap((c, i) => c.up.map((_, k) => `c${i}:${k}`)), 'w']; for (const f of froms) { const c = f === 'w' ? s.waste.at(-1) : s.cols[f[1]].up[Number(f.slice(3))]; if (c === undefined) continue; const first = f[0] === 'c' && f.slice(3) === '0'; const h = move(s, f, 'h'); if (h) opts.push([rank(c) <= low + 1 ? 100 : 40, h]); if (f[0] === 'c' && !first) continue; if (first && !s.cols[f[1]].down.length && rank(c) === 12) continue; for (let j = 0; j < 7; j++) { const t = move(s, f, `c${j}`); if (t) opts.push([first ? 60 + s.cols[f[1]].down.length : 30, t]); if (t && !s.cols[j].up.length) break; } }
  if (opts.length && !(opts.every((o) => o[0] === 30) && rng.chance(0.3))) { opts.sort((a, b) => b[0] - a[0]); const top = opts.filter((o) => o[0] === opts[0][0]); [, s] = rng.chance(0.85) ? rng.pick(top) : rng.pick(opts); idle = 0; continue; } const t = turn(s, by); if (!t || idle++ > 60) return 0; s = t; } return 0; }
export function generate(rng, d) { const by = turnBy(d); for (;;) { const start = deal(rng); for (let k = 0; k < 12; k++) if (trial(start, by, rng)) return { start, by }; } }
/** When every card is open, the rest is only work: play it out. */
export const open = (s) => !s.stock.length && s.waste.length <= 1 && s.cols.every((c) => !c.down.length);
