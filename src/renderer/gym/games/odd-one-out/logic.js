// Odd one out: many equal tiles, one is a little different. Find it fast.

export const meta = {
  id: 'odd-one-out',
  name: 'Odd one out',
  blurb: 'One tile is a little different from the rest. Find it.',
  howTo: ['All tiles are equal except one.', 'It may be lighter, turned or bigger.', 'Click it. Faster is better, but a wrong click costs more.'],
  skills: ['attention'],
  durationRange: [45, 150],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => ({ n: [3, 4, 4, 5, 5, 6, 6, 7, 7, 8][d - 1], limit: 9000 - d * 250 });
/** How big the difference is: lightness in points, angle in degrees, size in per cent. */
export const gap = (kind, d) => ({ light: 21 - d * 1.5, turn: 34 - d * 2.5, size: 27 - d * 1.9 })[kind];
export function makeRounds(rng, d) { const { n, limit } = setup(d); const kinds = rng.shuffle([...Array(12).keys()].map((i) => ['light', 'turn', 'size'][i % 3])); return kinds.map((kind) => ({ n, limit, kind, at: rng.int(0, n * n - 1), by: gap(kind, d) * (rng.chance(0.5) ? 1 : -1), hue: rng.int(0, 11) * 30, turn: rng.int(0, 3) * 45 })); }
export const credit = (ok, ms, limit) => (ok ? 1 - 0.5 * Math.min(1, Math.max(0, (ms - 1200) / (limit - 1200))) : 0);
