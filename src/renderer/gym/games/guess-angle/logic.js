// Guess the angle: judge an angle by eye. Close guesses earn most of the points.

export const meta = {
  id: 'guess-angle',
  name: 'Guess the angle',
  blurb: 'How many degrees is it? Trust your eye.',
  howTo: ['Type your guess in degrees.', 'The closer you are, the more you score.'],
  skills: ['math', 'spatial'],
  durationRange: [45, 180],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const COUNT = 8;
export function makeItems(rng, d) {
  return Array.from({ length: COUNT }, () => { const deg = d <= 2 ? rng.int(2, 17) * 10 : d <= 5 ? rng.int(4, 35) * 5 : rng.int(8, d >= 8 ? 350 : 172); const turn = d <= 3 ? 0 : rng.int(0, 359); const forgive = 16 - d; return { deg, turn, long: d >= 6 ? rng.pick([[1, 0.5], [0.55, 1], [0.8, 0.8]]) : [1, 1], prompt: 'How many degrees?', answerText: `${deg}°`, inputmode: 'numeric', check: (t) => credit(Number(t.replace(/[°\s]/g, '')), deg, forgive) }; });
}
/** Full marks within 2°, none beyond twice the allowance. */
export const credit = (guess, deg, forgive) => { const off = Math.abs(guess - deg); return !Number.isFinite(off) ? 0 : off <= 2 ? 1 : Math.max(0, 1 - (off - 2) / (forgive * 2)) * 0.95; };
/** The two arms and the arc, as SVG paths in a 300 by 220 box. */
export function shape({ deg, turn, long }) { const at = (a, r) => [150 + Math.cos((a * Math.PI) / 180) * r, 110 - Math.sin((a * Math.PI) / 180) * r].map((v) => Math.round(v * 10) / 10); const a = at(turn, 96 * long[0]); const b = at(turn + deg, 96 * long[1]); const p = at(turn, 26); const q = at(turn + deg, 26); return { arms: `M${a}L150 110L${b}`, arc: `M${p}A26 26 0 ${deg > 180 ? 1 : 0} 0 ${q}` }; }
