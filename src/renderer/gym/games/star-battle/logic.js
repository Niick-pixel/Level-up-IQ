// Star Battle: one star (two on the hardest boards) in every row, column and area; stars never touch.
import { near, around, growAreas, connected } from '../_engine/grid.js';

export const meta = {
  id: 'star-battle',
  name: 'Star Battle',
  blurb: 'Put one star in every row, column and area. Stars never touch, not even at a corner.',
  howTo: ['Click: star, then dot, then empty. Right click: dot.', 'Every row, column and outlined area holds the same number of stars.', 'No two stars touch.'],
  skills: ['logic'],
  durationRange: [90, 480],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const sizeFor = (d) => [5, 5, 6, 6, 7, 7, 8, 8, 9, 9][d - 1];

/** All ways to place the stars (up to `max`), one row at a time. */
export function solutions(area, n, max = 2) {
  const out = []; const cols = new Set(); const areas = new Set(); const at = [];
  (function row(y) {
    if (out.length >= max) return; if (y === n) { out.push(at.slice()); return; }
    for (let x = 0; x < n; x++) { const a = area[y * n + x]; if (cols.has(x) || areas.has(a) || (y && Math.abs(at[y - 1] - x) < 2)) continue; cols.add(x); areas.add(a); at.push(x); row(y + 1); at.pop(); cols.delete(x); areas.delete(a); }
  })(0);
  return out;
}

export function generate(rng, d) {
  const n = sizeFor(d); const nb = near(n);
  for (;;) {
    let cols; do cols = rng.shuffle([...Array(n).keys()]); while (cols.some((x, y) => y && Math.abs(cols[y - 1] - x) < 2));
    const stars = cols.map((x, y) => y * n + x); let area = growAreas(rng, nb, stars);
    // while another answer exists, move one of its stars into a neighbouring area
    for (let k = 0; k < 120; k++) {
      const all = solutions(area, n, 3); if (all.length === 1) return { n, area, stars };
      const other = all.find((s) => s.some((x, y) => x !== cols[y])); let moved = false;
      for (const y of rng.shuffle([...Array(n).keys()])) { const c = y * n + other[y]; if (other[y] === cols[y]) continue; const to = rng.shuffle([...new Set(nb[c].map((j) => area[j]))].filter((a) => a !== area[c]));
        for (const a of to) { const next = area.slice(); next[c] = a; if (connected(nb, (i) => next[i] === area[c])) { area = next; moved = true; break; } } if (moved) break; }
      if (!moved) break;
    }
  }
}

/** Stars that break a rule. */
export function wrong(p, s) { const ar = around(p.n); const on = s.flatMap((v, i) => (v === 1 ? [i] : [])); return on.filter((i) => ar[i].some((j) => s[j] === 1) || on.some((j) => j !== i && (p.area[i] === p.area[j] || i % p.n === j % p.n || Math.floor(i / p.n) === Math.floor(j / p.n)))); }
export const solved = (p, s) => s.filter((v) => v === 1).length === p.n && !wrong(p, s).length;
