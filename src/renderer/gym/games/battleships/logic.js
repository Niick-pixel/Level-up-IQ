// Battleships (the puzzle): a hidden fleet, and how many cells of it lie in each row and column.
import { around } from '../_engine/grid.js';

export const meta = {
  id: 'battleships',
  name: 'Battleships puzzle',
  blurb: 'Find the hidden fleet from the counts along the edges.',
  howTo: ['The numbers say how many ship cells each row and column holds.', 'Ships never touch, not even at a corner.', 'Click: ship, then water, then empty.'],
  skills: ['logic'],
  durationRange: [90, 420],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => (d <= 3 ? { n: 6, fleet: [3, 2, 2, 1, 1] } : d <= 6 ? { n: 7, fleet: [4, 3, 2, 2, 1, 1] } : { n: 8, fleet: [4, 3, 3, 2, 2, 1, 1] });
const lay = (n, len, across, i) => Array.from({ length: len }, (_, k) => i + k * (across ? 1 : n));
const fits = (n, len, across, i) => (across ? (i % n) + len <= n : Math.floor(i / n) + len <= n);

export function solutions(p, max = 2, cap = 60000) {
  const { n, fleet, rows, cols, given } = p; const ar = around(n); const s = new Array(n * n).fill(0); const out = new Set(); let steps = 0; const r = rows.slice(); const c = cols.slice(); const mustShip = given.flatMap((g, i) => (g === 1 ? [i] : []));
  const go = (k, from) => {
    if (out.size >= max || ++steps > cap) return; if (k === fleet.length) { if (mustShip.every((i) => s[i])) out.add(s.join('')); return; }
    const len = fleet[k]; const spots = n * n * 2;
    for (let q = from; q < spots; q++) {
      const across = q < n * n; const i = q % (n * n); if ((len === 1 && !across) || !fits(n, len, across, i)) continue; const cells = lay(n, len, across, i);
      if (cells.some((j) => given[j] === 2 || s[j] || ar[j].some((a) => s[a])) || (across ? r[Math.floor(i / n)] < len || cells.some((j) => c[j % n] < 1) : c[i % n] < len || cells.some((j) => r[Math.floor(j / n)] < 1))) continue;
      cells.forEach((j) => { s[j] = 1; r[Math.floor(j / n)]--; c[j % n]--; }); go(k + 1, fleet[k + 1] === len ? q + 1 : 0); cells.forEach((j) => { s[j] = 0; r[Math.floor(j / n)]++; c[j % n]++; });
    }
  };
  go(0, 0); return steps > cap ? null : [...out].map((x) => [...x].map(Number));
}

export function generate(rng, d) {
  const { n, fleet } = setup(d); const ar = around(n);
  for (;;) {
    const s = new Array(n * n).fill(0); let ok = true;
    for (const len of fleet) { const spots = rng.shuffle([...Array(n * n * 2).keys()]).filter((q) => fits(n, len, q < n * n, q % (n * n))); const at = spots.map((q) => lay(n, len, q < n * n, q % (n * n))).find((cells) => cells.every((j) => !s[j] && !ar[j].some((a) => s[a]))); if (!at) { ok = false; break; } at.forEach((j) => { s[j] = 1; }); }
    if (!ok) continue;
    const sum = (f) => Array.from({ length: n }, (_, k) => s.reduce((a, v, i) => a + (v && f(i) === k ? 1 : 0), 0)); const p = { n, fleet, rows: sum((i) => Math.floor(i / n)), cols: sum((i) => i % n), given: new Array(n * n).fill(0), ships: s };
    // show a few cells until only one answer is left (more on easy levels)
    const order = rng.shuffle([...Array(n * n).keys()]); let extra = Math.max(0, 4 - d);
    for (const i of order) { const all = solutions(p); if (all?.length === 1) { if (!extra) return p; extra--; } p.given[i] = s[i] ? 1 : 2; }
  }
}
export const lengths = (n, s) => { const seen = new Set(); const out = []; s.forEach((v, i) => { if (v !== 1 || seen.has(i)) return; let len = 0; const down = s[i + n] === 1; for (let j = i; j < s.length && s[j] === 1; j += down ? n : 1) { seen.add(j); len++; if (!down && j % n === n - 1) break; } out.push(len); }); return out.sort((a, b) => b - a); };
export const wrong = (p, s) => { const ar = around(p.n); const { n } = p; const row = p.rows.map((r, k) => s.filter((v, i) => v === 1 && Math.floor(i / n) === k).length > r); const col = p.cols.map((r, k) => s.filter((v, i) => v === 1 && i % n === k).length > r); return s.flatMap((v, i) => (v === 1 && (row[Math.floor(i / n)] || col[i % n] || ar[i].some((j) => s[j] === 1 && j % n !== i % n && Math.floor(j / n) !== Math.floor(i / n))) ? [i] : [])); };
export const solved = (p, s) => { const { n } = p; return s.filter((v) => v === 1).length === p.fleet.reduce((a, b) => a + b, 0) && !wrong(p, s).length && p.given.every((g, i) => g !== 1 || s[i] === 1) && lengths(n, s).join() === p.fleet.join(); };
