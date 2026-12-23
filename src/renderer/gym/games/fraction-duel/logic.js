// Fraction duel: which of two fractions is larger? Fast, and closer together each level.

export const meta = {
  id: 'fraction-duel',
  name: 'Fraction duel',
  blurb: 'Two fractions. Which one is larger?',
  howTo: ['Left arrow or right arrow: the larger one.', 'Higher levels: closer together and less time.'],
  skills: ['math', 'attention'],
  durationRange: [40, 120],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const TRIALS = 20;
export const gap = (d) => [0.4, 0.3, 0.22, 0.17, 0.13, 0.1, 0.075, 0.055, 0.04, 0.028][d - 1];
export const limitMs = (d) => 9000 - d * 450;
export function makeTrials(rng, d) { const top = 5 + d * 2; const one = () => { const b = rng.int(3, top); return [rng.int(1, b - 1), b]; }; return Array.from({ length: TRIALS }, () => { for (;;) { const a = one(); const b = one(); const diff = Math.abs(a[0] / a[1] - b[0] / b[1]); if (a[1] !== b[1] && diff > 0.001 && diff <= gap(d) && diff >= gap(d) / 5) return { a, b }; } }); }
export const expect = (t) => (t.a[0] * t.b[1] > t.b[0] * t.a[1] ? 0 : 1);
