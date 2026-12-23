// Numberlink: join each pair with a line; the lines never cross and together fill the whole grid.
import { near } from '../_engine/grid.js';

export const meta = {
  id: 'numberlink',
  name: 'Numberlink',
  blurb: 'Join the pairs. Lines never cross, and every cell gets used.',
  howTo: ['Drag from a number to draw its line. Drag back to shorten it.', 'Join every pair. Lines never cross or share a cell.', 'Every cell must be part of a line.', 'Keyboard: Shift and arrows draw. Enter clears a line.'],
  skills: ['logic', 'spatial'],
  durationRange: [60, 420],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const sizeFor = (d) => [5, 5, 6, 6, 7, 7, 8, 8, 9, 10][d - 1];

/** One path through every cell, stirred at random, then cut into pieces: each piece is a pair and its line. */
export function generate(rng, d) {
  const n = sizeFor(d); const nb = near(n); const N = n * n; let path = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) path.push(y * n + (y % 2 ? n - 1 - x : x));
  for (let k = 0; k < N * 25; k++) { if (rng.chance(0.5)) path.reverse(); const end = path[N - 1]; const to = rng.pick(nb[end].filter((j) => j !== path[N - 2])); const at = path.indexOf(to); path = [...path.slice(0, at + 1), ...path.slice(at + 1).reverse()]; }
  const pairs = Math.max(4, Math.round(n * (d <= 4 ? 1 : 0.85))); let cuts;
  do { cuts = [0, ...rng.shuffle([...Array(N - 1).keys()].map((x) => x + 1)).slice(0, pairs - 1).sort((a, b) => a - b), N]; } while (cuts.some((c, i) => i && c - cuts[i - 1] < 3));
  const lines = cuts.slice(1).map((c, i) => path.slice(cuts[i], c)); const ends = new Array(N).fill(-1); lines.forEach((l, k) => { ends[l[0]] = k; ends[l.at(-1)] = k; }); return { n, ends, lines };
}

/** state: one list of cells per pair, drawn from either end. */
export const init = (p) => p.lines.map(() => []);
export const lineAt = (p, s, i) => { const k = s.findIndex((l) => l.includes(i)); return k >= 0 ? k : p.ends[i]; };
const whole = (p, l) => l.length > 1 && p.ends[l[0]] >= 0 && p.ends[l.at(-1)] === p.ends[l[0]];

/** Draws from a to its neighbour b. */
export function step(p, s, a, b) {
  if (!near(p.n)[a].includes(b)) return null; const k = lineAt(p, s, a); if (k < 0) return null; let line = s[k];
  if (!line.length || (p.ends[a] === k && line.at(-1) !== a && !(line[0] === a && line.length === 1))) line = [a]; else line = line.slice(0, line.indexOf(a) + 1);
  if (line.at(-2) === b) line = line.slice(0, -1); else { if (line.includes(b)) line = line.slice(0, line.indexOf(b) + 1); else { if (whole(p, line) || (p.ends[b] >= 0 && p.ends[b] !== k)) return null; line = [...line, b]; } }
  return s.map((l, j) => (j === k ? line : l.includes(b) ? l.slice(0, l.indexOf(b)) : l));
}
export const clearLine = (p, s, i) => { const k = lineAt(p, s, i); return k < 0 || !s[k].length ? s : s.map((l, j) => (j === k ? [] : l)); };
export const solved = (p, s) => s.every((l) => whole(p, l)) && s.reduce((a, l) => a + l.length, 0) === p.n * p.n;
/** Which edges of cell i its line runs through. */
export const arms = (p, s, i) => { const l = s.find((x) => x.includes(i)); if (!l) return ''; const at = l.indexOf(i); return [l[at - 1], l[at + 1]].filter((j) => j !== undefined).map((j) => (j === i - 1 ? 'L' : j === i + 1 ? 'R' : j < i ? 'U' : 'D')).join(''); };
