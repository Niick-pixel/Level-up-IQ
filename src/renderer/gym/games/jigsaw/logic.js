// Jigsaw: a picture drawn from the seed, cut into tiles and mixed up. Swap tiles until it is whole.

export const meta = {
  id: 'jigsaw',
  name: 'Jigsaw',
  blurb: 'A new picture every time, cut up and shuffled. Put it back together.',
  howTo: ['Click two tiles to swap them.', 'From level 6 tiles are also turned: right click, or R, turns the chosen one.', 'The picture is drawn fresh for each round.'],
  skills: ['spatial', 'attention'],
  durationRange: [45, 480],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => ({ n: [3, 3, 4, 4, 5, 4, 5, 5, 6, 7][d - 1], turns: d >= 6 });
/** The picture: soft hills, a sun, trees and birds, as plain numbers from 0 to 1. */
export function scene(rng) { const hue = rng.int(0, 359); return { hue, warm: (hue + rng.pick([40, 150, 200])) % 360, sun: [0.15 + rng.next() * 0.7, 0.12 + rng.next() * 0.25, 0.07 + rng.next() * 0.06], hills: Array.from({ length: 4 }, (_, k) => ({ base: 0.42 + k * 0.15, a: 0.04 + rng.next() * 0.07, f: 1 + rng.next() * 2.5, p: rng.next() * 6.28 })), trees: Array.from({ length: 26 }, () => [rng.next(), rng.int(1, 3), 0.05 + rng.next() * 0.07]), birds: Array.from({ length: 5 }, () => [rng.next(), 0.05 + rng.next() * 0.3, 0.02 + rng.next() * 0.02]), rings: Array.from({ length: 5 }, () => [rng.next(), 0.85 + rng.next() * 0.13, 0.02 + rng.next() * 0.03]) }; }
export function generate(rng, d) { const { n, turns } = setup(d); const N = n * n; let at; do at = rng.shuffle([...Array(N).keys()]); while (at.filter((v, i) => v === i).length > Math.max(0, n - 3)); return { n, turns, scene: scene(rng), at, rot: at.map(() => (turns ? rng.int(0, 3) : 0)) }; }
export const init = (p) => ({ at: p.at.slice(), rot: p.rot.slice(), sel: -1 });
export function tap(p, s, i) { if (s.sel < 0) return { ...s, sel: i }; if (s.sel === i) return { ...s, sel: -1 }; const at = s.at.slice(); const rot = s.rot.slice(); [at[i], at[s.sel]] = [at[s.sel], at[i]]; [rot[i], rot[s.sel]] = [rot[s.sel], rot[i]]; return { at, rot, sel: -1 }; }
export const turn = (p, s, i) => (p.turns ? { ...s, rot: s.rot.map((r, k) => (k === i ? (r + 1) % 4 : r)) } : null);
export const solved = (p, s) => s.at.every((v, i) => v === i && s.rot[i] === 0);
