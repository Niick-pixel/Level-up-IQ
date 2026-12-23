// Shikaku: cut the grid into rectangles, each with one number that says how many cells it has.
import { rectangles } from '../_engine/grid.js';

export const meta = {
  id: 'shikaku',
  name: 'Shikaku',
  blurb: 'Cut the grid into rectangles. Each holds one number: its size.',
  howTo: ['Drag from corner to corner to draw a rectangle.', 'Each rectangle holds exactly one number, and has that many cells.', 'Click a rectangle to remove it. Keyboard: Enter on one corner, Enter on the other.'],
  skills: ['logic', 'spatial'],
  durationRange: [60, 360],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const sizeFor = (d) => [5, 5, 6, 6, 7, 7, 8, 9, 9, 10][d - 1];

/** Ways to cut the grid, up to `max`. */
export function solutions(n, clue, max = 2, cap = 80000) {
  const own = new Array(n * n).fill(-1); const at = clue.flatMap((c, i) => (c ? [i] : [])); let steps = 0; const out = [];
  const fits = at.map((c) => { const v = clue[c]; const cx = c % n; const cy = Math.floor(c / n); const list = []; for (let w = 1; w <= Math.min(n, v); w++) if (v % w === 0 && v / w <= n) { const h = v / w; for (let y = Math.max(0, cy - h + 1); y <= cy && y + h <= n; y++) for (let x = Math.max(0, cx - w + 1); x <= cx && x + w <= n; x++) { const cells = []; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) cells.push(j * n + i); if (cells.filter((k) => clue[k]).length === 1) list.push(cells); } } return list; });
  const go = (left) => {
    if (out.length >= max || ++steps > cap) return; if (!left.length) { if (!own.includes(-1)) out.push(own.slice()); return; }
    let pick = null; let ways = null; for (const k of left) { const w = fits[k].filter((cells) => cells.every((c) => own[c] < 0)); if (!w.length) return; if (!ways || w.length < ways.length) { pick = k; ways = w; } }
    const rest = left.filter((k) => k !== pick); for (const cells of ways) { cells.forEach((c) => { own[c] = pick; }); go(rest); cells.forEach((c) => { own[c] = -1; }); }
  };
  go(at.map((_, k) => k)); return steps > cap ? null : out;
}

export function generate(rng, d) {
  const n = sizeFor(d);
  for (;;) {
    const rects = rectangles(rng, n, n, d <= 4 ? 8 : 12, 2);
    for (let t = 0; t < 6; t++) { const clue = new Array(n * n).fill(0); rects.forEach(([x, y, a, b]) => { clue[rng.int(y, y + b - 1) * n + rng.int(x, x + a - 1)] = a * b; }); const all = solutions(n, clue); if (all?.length === 1) return { n, clue, own: all[0] }; }
  }
}
/** state: for each cell the first cell of its rectangle, or -1. */
export const solved = (p, s) => { const parts = new Map(); s.forEach((r, i) => { if (!parts.has(r)) parts.set(r, []); parts.get(r).push(i); }); return !parts.has(-1) && [...parts.values()].every((c) => { const k = c.filter((i) => p.clue[i]); return k.length === 1 && p.clue[k[0]] === c.length; }); };
export function wrong(p, s) { const parts = new Map(); s.forEach((r, i) => { if (r >= 0) { if (!parts.has(r)) parts.set(r, []); parts.get(r).push(i); } }); return [...parts.values()].flatMap((c) => { const k = c.filter((i) => p.clue[i]); return k.length === 1 && p.clue[k[0]] === c.length ? [] : c; }); }
