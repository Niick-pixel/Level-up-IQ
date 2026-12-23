// Rhythm tap: hear a rhythm (and see it flash), then tap it back.

export const meta = {
  id: 'rhythm-tap',
  name: 'Rhythm tap',
  blurb: 'Listen to a rhythm, then tap it back.',
  howTo: ['Listen, or watch the light.', 'Tap it back with Space or the pad.', 'Your own speed is fine: only the pattern of long and short counts.'],
  skills: ['attention', 'memory'],
  durationRange: [45, 150],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const beats = (d) => [4, 4, 5, 5, 6, 6, 7, 8, 9, 10][d - 1]; export const unit = (d) => 300 - d * 12; const PARTS = [[1, 2], [1, 2], [1, 2, 3], [1, 2, 3], [1, 1.5, 2, 3], [1, 1.5, 2, 3], [0.5, 1, 1.5, 2], [0.5, 1, 1.5, 2], [0.5, 1, 1.5, 2, 3], [0.5, 1, 1.5, 2, 3]];
export function makeRounds(rng, d) { return Array.from({ length: 5 }, () => { let gaps; do gaps = Array.from({ length: beats(d) - 1 }, () => rng.pick(PARTS[d - 1])); while (new Set(gaps).size < 2); return { gaps, unit: unit(d) + 60, room: 0.42 - d * 0.015 }; }); }
/** Compares patterns, not speed: both are scaled to the same total length. */
export function grade(gaps, taps, room) { if (taps.length !== gaps.length + 1) return 0; const mine = taps.slice(1).map((t, i) => t - taps[i]); const a = gaps.reduce((x, y) => x + y, 0); const b = mine.reduce((x, y) => x + y, 0); if (b <= 0) return 0; const off = gaps.map((g, i) => Math.abs((mine[i] / b) * a - g) / g); const mean = off.reduce((x, y) => x + y, 0) / off.length; return mean <= room / 3 ? 1 : Math.max(0, 1 - (mean - room / 3) / room); }
