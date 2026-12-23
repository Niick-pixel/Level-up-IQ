// Number pyramid: each brick is the sum of the two bricks under it.

export const meta = {
  id: 'number-pyramid',
  name: 'Number pyramid',
  blurb: 'Each brick is the sum of the two below it. Fill in the rest.',
  howTo: ['Every brick equals the two bricks under it added together.', 'Type the missing numbers. Tab or Enter goes to the next one.'],
  skills: ['math', 'logic'],
  durationRange: [45, 300],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => ({ rows: d <= 2 ? 4 : d <= 5 ? 5 : d <= 8 ? 6 : 7, max: [6, 9, 9, 12, 15, 12, 15, 20, 15, 25][d - 1], minus: d >= 7 });
/** Bricks from the top: row r starts at r(r+1)/2. */
export const under = (i) => { let r = 0; while (((r + 1) * (r + 2)) / 2 <= i) r++; return [i + r + 1, i + r + 2]; };
/** Does knowing these bricks pin down the whole bottom row? (exact elimination, each brick is a sum of bottom bricks) */
export function settles(rows, known) {
  const total = (rows * (rows + 1)) / 2; const coef = []; for (let i = total - 1; i >= 0; i--) { const base = total - rows; if (i >= base) coef[i] = Array.from({ length: rows }, (_, k) => (k === i - base ? 1 : 0)); else { const [a, b] = under(i); coef[i] = coef[a].map((v, k) => v + coef[b][k]); } }
  const m = known.map((i) => coef[i].slice()); let rank = 0; for (let c = 0; c < rows; c++) { const k = m.findIndex((row, j) => j >= rank && Math.abs(row[c]) > 1e-9); if (k < 0) continue; [m[rank], m[k]] = [m[k], m[rank]]; for (let j = rank + 1; j < m.length; j++) { const f = m[j][c] / m[rank][c]; for (let q = c; q < rows; q++) m[j][q] -= f * m[rank][q]; } rank++; } return rank === rows;
}
export function generate(rng, d) {
  const { rows, max, minus } = setup(d); const total = (rows * (rows + 1)) / 2; const v = new Array(total); for (let i = total - 1; i >= 0; i--) { if (i >= total - rows) v[i] = rng.int(minus ? -Math.floor(max / 3) : 1, max); else { const [a, b] = under(i); v[i] = v[a] + v[b]; } }
  for (;;) { const known = rng.shuffle([...Array(total).keys()]).slice(0, rows); if (known.filter((i) => i >= total - rows).length > Math.max(0, rows - Math.ceil(d / 2) - 1)) continue; if (settles(rows, known)) return { rows, v, known }; }
}
