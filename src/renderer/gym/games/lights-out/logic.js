// Lights Out: pressing a light flips it and its neighbours. Turn everything off.
import { near } from '../_engine/grid.js';

export const meta = {
  id: 'lights-out',
  name: 'Lights Out',
  blurb: 'Every press flips a light and its neighbours. Turn them all off.',
  howTo: ['Click a light: it and the lights beside it switch.', 'Turn all lights off in as few presses as you can.'],
  skills: ['logic', 'spatial'],
  durationRange: [30, 240],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => [[3, 2], [3, 4], [4, 4], [4, 6], [5, 5], [5, 7], [5, 9], [5, 12], [6, 10], [6, 15]][d - 1];
export const press = (n, s, i) => { const t = s.slice(); for (const j of [i, ...near(n)[i]]) t[j] ^= 1; return t; };

/** The fewest presses that turn everything off, or null (some patterns can't be). */
export function solve(n, s) {
  const N = n * n; const nb = near(n); const rows = Array.from({ length: N }, (_, i) => { let m = 1n << BigInt(i); for (const j of nb[i]) m |= 1n << BigInt(j); return s[i] ? m | (1n << BigInt(N)) : m; }); const pivot = []; let r = 0;
  for (let c = 0; c < N && r < N; c++) { const k = rows.findIndex((x, i) => i >= r && (x >> BigInt(c)) & 1n); if (k < 0) continue; [rows[r], rows[k]] = [rows[k], rows[r]]; rows.forEach((x, i) => { if (i !== r && (x >> BigInt(c)) & 1n) rows[i] = x ^ rows[r]; }); pivot.push(c); r++; }
  if (rows.slice(r).some((x) => (x >> BigInt(N)) & 1n)) return null;
  const free = [...Array(N).keys()].filter((c) => !pivot.includes(c)); let best = null;
  for (let m = 0; m < 1 << free.length; m++) { const x = new Array(N).fill(0); free.forEach((c, k) => { x[c] = (m >> k) & 1; }); pivot.forEach((c, k) => { let v = Number((rows[k] >> BigInt(N)) & 1n); for (const f of free) if ((rows[k] >> BigInt(f)) & 1n) v ^= x[f]; x[c] = v; }); const cost = x.reduce((a, b) => a + b, 0); if (!best || cost < best.cost) best = { cost, press: x.flatMap((v, i) => (v ? [i] : [])) }; }
  return best;
}
export function generate(rng, d) { const [n, k] = setup(d); for (;;) { let s = new Array(n * n).fill(0); for (const i of rng.shuffle([...Array(n * n).keys()]).slice(0, k)) s = press(n, s, i); const a = solve(n, s); if (a.cost >= Math.max(2, Math.floor(k * 0.6))) return { n, lights: s, best: a.cost, press: a.press }; } }
export const solved = (p, s) => s.every((v) => !v);
