// Melody memory: two short tunes. Is the second one the same? Higher up it may start on another note
// and still count as the same tune.

export const meta = {
  id: 'melody-memory',
  name: 'Melody memory',
  blurb: 'Two short tunes: is the second one the same as the first?',
  howTo: ['Listen to both tunes.', 'Say whether they are the same. From level 7 the second one starts higher or lower: only the shape counts.', 'With sounds off, the notes are drawn instead.'],
  skills: ['memory', 'attention'],
  durationRange: [60, 180],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const COUNT = 10; export const notesFor = (d) => [4, 4, 5, 5, 6, 7, 6, 7, 8, 9][d - 1]; export const beatMs = (d) => 430 - d * 14; const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
export const hz = (semi) => 261.63 * 2 ** (semi / 12);
export function makeRounds(rng, d) {
  const n = notesFor(d); const same = rng.shuffle(Array.from({ length: COUNT }, (_, i) => i % 2 === 0));
  return same.map((yes) => { const a = [rng.int(2, 6)]; while (a.length < n) { const v = a.at(-1) + rng.pick([-3, -2, -1, -1, 1, 1, 2, 3]); if (v >= 0 && v < SCALE.length) a.push(v); } const b = a.slice(); if (!yes) { const i = rng.int(1, n - 1); let v; do v = a[i] + rng.pick(d <= 3 ? [-3, 3, -4, 4] : d <= 6 ? [-2, 2] : [-1, 1, -2, 2]); while (v < 0 || v >= SCALE.length); b[i] = v; } const key = d >= 7 ? rng.pick([-5, -3, 2, 4, 5]) : 0; return { same: yes, first: a.map((v) => SCALE[v]), second: b.map((v) => SCALE[v] + key), key, beat: beatMs(d), at: a.findIndex((v, i) => v !== b[i]) }; });
}
