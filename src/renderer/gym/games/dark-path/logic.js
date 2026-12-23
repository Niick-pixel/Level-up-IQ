// Path in the dark: a safe path lights up for a moment. Walk it from memory.
import { near } from '../_engine/grid.js';

export const meta = {
  id: 'dark-path',
  name: 'Path in the dark',
  blurb: 'A safe path lights up, then it goes dark. Walk it from memory.',
  howTo: ['Look at the path.', 'Walk it from start to end: arrow keys, or click the next square.', 'A wrong step takes you back to the start.'],
  skills: ['memory', 'spatial'],
  durationRange: [45, 180],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => ({ n: [4, 4, 5, 5, 6, 6, 7, 7, 8, 8][d - 1], len: [5, 6, 7, 8, 10, 11, 13, 15, 17, 20][d - 1], ms: 1500 + [5, 6, 7, 8, 10, 11, 13, 15, 17, 20][d - 1] * 190 });
export function makeRounds(rng, d) { const { n, len, ms } = setup(d); const nb = near(n); return Array.from({ length: 4 }, () => { for (;;) { const p = [rng.int(0, n * n - 1)]; while (p.length < len) { const next = nb[p.at(-1)].filter((c) => !p.includes(c) && nb[c].filter((q) => p.includes(q)).length === 1); if (!next.length) break; p.push(rng.pick(next)); } if (p.length === len) return { n, path: p, ms }; } }); }
export const credit = (slips) => Math.max(0, 1 - slips * 0.25);
