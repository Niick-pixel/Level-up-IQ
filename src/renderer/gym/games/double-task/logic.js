// Double task: keep the ball on the plate with one hand, and watch the letters at the same time.

export const meta = {
  id: 'double-task',
  name: 'Double task',
  blurb: 'Keep the ball in the middle while you watch the letters.',
  howTo: ['Hold the left and right arrow keys to keep the ball on the bright part.', 'At the same time: press Space when the letter is a vowel (A, E, I, O, U).', 'Both count the same.'],
  skills: ['attention'],
  durationRange: [60, 150],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

const VOWELS = 'AEIOU'; const REST = 'BCDFGHKLMNPRSTVXZ'; export const isVowel = (c) => VOWELS.includes(c);
export const setup = (d) => ({ ms: 24000, every: 1700 - d * 70, shown: 900 - d * 25, zone: 0.3 - d * 0.014, push: 0.28 + d * 0.045 });
export function makeRounds(rng, d) { const s = setup(d); return [0, 1].map(() => { const n = Math.floor((s.ms - 1500) / s.every); const hits = rng.shuffle(Array.from({ length: n }, (_, i) => i < Math.round(n * 0.4))); return { ...s, letters: hits.map((v) => rng.pick([...(v ? VOWELS : REST)])), wind: Array.from({ length: 12 }, (_, i) => (i % 2 ? 1 : -1) * (0.5 + rng.next() * 0.5) * (rng.chance(0.25) ? -1 : 1)) }; }); }
/** The ball: x from -1 to 1, v its speed; keys push, the wind changes every two seconds, and the plate tips away from the middle. */
export function roll(b, dt, keys, wind, push) { const t = dt / 1000; const a = wind * push * 1.6 + b.x * 0.7 + keys * (1.7 + push); let v = (b.v + a * t) * (1 - 0.9 * t); let x = b.x + v * t; if (Math.abs(x) > 1) { x = Math.sign(x); v = 0; } return { x, v }; }
export const grade = (inside, hits, wrong, total) => (inside + Math.max(0, (hits - wrong) / total)) / 2;
