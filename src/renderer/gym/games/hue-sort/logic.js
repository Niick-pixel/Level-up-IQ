// Hue sort: tiles between two fixed ends, mixed up. Put them in order so that the colour runs smoothly.

export const meta = {
  id: 'hue-sort',
  name: 'Hue sort',
  blurb: 'Swap tiles until the colours run smoothly from end to end.',
  howTo: ['Click two tiles to swap them. Tiles with a dot are fixed.', 'Every row runs smoothly from its left end to its right end.', 'Not a good game if you see few colours: skip it without worry.'],
  skills: ['attention'],
  durationRange: [45, 300],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => ({ rows: [1, 1, 2, 2, 2, 3, 3, 3, 4, 4][d - 1], cols: [6, 7, 7, 8, 8, 8, 9, 9, 9, 10][d - 1], span: [150, 130, 120, 110, 95, 90, 80, 70, 62, 55][d - 1] });
export function generate(rng, d) {
  const { rows, cols, span } = setup(d); const colours = []; const base = rng.int(0, 359); for (let r = 0; r < rows; r++) { const h0 = (base + r * Math.round(360 / rows)) % 360; const back = rng.chance(0.5); for (let c = 0; c < cols; c++) { const k = back ? cols - 1 - c : c; colours.push([(h0 + (k * span) / (cols - 1)) % 360, 0.12, 0.72].map((v) => Math.round(v * 100) / 100)); } }
  const fixed = colours.map((_, i) => i % cols === 0 || i % cols === cols - 1); const free = colours.map((_, i) => i).filter((i) => !fixed[i]); let mixed; do mixed = rng.shuffle(free); while (mixed.filter((v, i) => v === free[i]).length > free.length / 5); const start = colours.map((_, i) => i); free.forEach((i, k) => { start[i] = mixed[k]; }); return { rows, cols, colours, fixed, start };
}
export const init = (p) => ({ at: p.start.slice(), sel: -1 });
export function tap(p, s, i) { if (p.fixed[i]) return null; if (s.sel < 0) return { ...s, sel: i }; if (s.sel === i) return { ...s, sel: -1 }; const at = s.at.slice(); [at[i], at[s.sel]] = [at[s.sel], at[i]]; return { at, sel: -1 }; }
export const solved = (p, s) => s.at.every((v, i) => v === i);
