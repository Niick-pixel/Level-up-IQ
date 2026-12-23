// Word search: words from one theme hidden in a grid of letters.
import { THEMES } from '../_data/themes.js';

export const meta = {
  id: 'word-search',
  name: 'Word search',
  blurb: 'Find the hidden words of one theme in the grid.',
  howTo: ['Drag over a word, or click its first and its last letter.', 'Words run right and down; higher up also diagonally and backwards.', 'The list shows what is still missing.'],
  skills: ['language', 'attention'],
  durationRange: [60, 420],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]];
export const setup = (d) => ({ n: [8, 9, 10, 10, 11, 12, 12, 13, 13, 14][d - 1], words: [5, 6, 6, 7, 7, 8, 9, 9, 10, 10][d - 1], dirs: d <= 3 ? 2 : d <= 6 ? 4 : 8, blind: d >= 9 });
export function generate(rng, d) {
  const { n, words, dirs, blind } = setup(d); const theme = rng.pick(Object.keys(THEMES)); const pool = THEMES[theme].filter((w) => w.length <= n && w.length > 3).filter((w, _i, all) => !all.some((o) => o !== w && o.includes(w)));
  for (;;) { const grid = new Array(n * n).fill(''); const at = {}; for (const w of rng.shuffle(pool)) { if (Object.keys(at).length === words) break; for (let t = 0; t < 120; t++) { const [dx, dy] = DIRS[rng.int(0, dirs - 1)]; const x = rng.int(0, n - 1); const y = rng.int(0, n - 1); const ex = x + dx * (w.length - 1); const ey = y + dy * (w.length - 1); if (ex < 0 || ey < 0 || ex >= n || ey >= n) continue; const cells = [...w].map((_, i) => (y + dy * i) * n + x + dx * i); if (cells.some((c, i) => grid[c] && grid[c] !== w[i])) continue; cells.forEach((c, i) => { grid[c] = w[i]; }); at[w] = cells; break; } }
    if (Object.keys(at).length < words) continue; // fill with letters of the words themselves: harder than random ones
    const letters = Object.keys(at).join('') + 'aeioulnrst'; for (let i = 0; i < grid.length; i++) if (!grid[i]) grid[i] = rng.pick([...letters]);
    if (Object.keys(at).some((w) => count(grid, n, w) !== 1)) continue; return { n, theme, grid, at, blind }; }
}
export function count(grid, n, w) { let c = 0; for (let i = 0; i < grid.length; i++) if (grid[i] === w[0]) for (const [dx, dy] of DIRS) { const x = i % n; const y = Math.floor(i / n); if ([...w].every((ch, k) => { const a = x + dx * k; const b = y + dy * k; return a >= 0 && b >= 0 && a < n && b < n && grid[b * n + a] === ch; })) c++; } return c; }
export function line(n, a, b) { const dx = (b % n) - (a % n); const dy = Math.floor(b / n) - Math.floor(a / n); const len = Math.max(Math.abs(dx), Math.abs(dy)); if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return []; return Array.from({ length: len + 1 }, (_, i) => (Math.floor(a / n) + Math.sign(dy) * i) * n + (a % n) + Math.sign(dx) * i); }
export const init = () => ({ found: [], from: -1 });
export function mark(p, s, a, b) { const cells = line(p.n, a, b); const word = cells.map((c) => p.grid[c]).join(''); const back = [...word].reverse().join(''); const hit = [word, back].find((w) => p.at[w] && !s.found.includes(w)); return hit ? { found: [...s.found, hit], from: -1 } : { ...s, from: -1 }; }
export const tap = (p, s, i) => (s.from < 0 ? { ...s, from: i } : mark(p, s, s.from, i));
export const solved = (p, s) => s.found.length === Object.keys(p.at).length;
