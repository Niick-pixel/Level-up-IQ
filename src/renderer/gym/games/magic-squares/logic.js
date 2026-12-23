// Magic squares: every row, column and diagonal adds up to the same number.

export const meta = {
  id: 'magic-squares',
  name: 'Magic squares',
  blurb: 'Fill the square so that every row, column and diagonal has the same sum.',
  howTo: ['Every number is used once.', 'Rows, columns and both diagonals all add up to the number shown.', 'Type a number, or click one below the square.'],
  skills: ['math', 'logic'],
  durationRange: [45, 420],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => (d <= 5 ? { n: 3, given: [6, 5, 4, 3, 2][d - 1] } : { n: 4, given: [11, 10, 9, 8, 7][d - 6] });
const BASE = { 3: [2, 7, 6, 9, 5, 1, 4, 3, 8], 4: [16, 3, 2, 13, 5, 10, 11, 8, 9, 6, 7, 12, 4, 15, 14, 1] };
export const lines = (n) => [...Array.from({ length: n }, (_, r) => Array.from({ length: n }, (__, c) => r * n + c)), ...Array.from({ length: n }, (_, c) => Array.from({ length: n }, (__, r) => r * n + c)), Array.from({ length: n }, (_, k) => k * n + k), Array.from({ length: n }, (_, k) => k * n + n - 1 - k)];
/** Ways to finish the square, up to max. */
export function solutions(p, max = 2) {
  const { n, given, nums, sum } = p; const L = lines(n); const through = given.map((_, i) => L.filter((l) => l.includes(i))); const s = given.slice(); const left = new Set(nums.filter((x) => !given.includes(x))); const out = [];
  const go = () => { if (out.length >= max) return; let at = -1; let best = 99; for (let i = 0; i < s.length; i++) if (!s[i]) { const open = Math.min(...through[i].map((l) => l.filter((j) => !s[j]).length)); if (open < best) { best = open; at = i; } } if (at < 0) { out.push(s.slice()); return; }
    for (const v of [...left]) { s[at] = v; if (through[at].every((l) => { const e = l.filter((j) => !s[j]).length; const t = l.reduce((a, j) => a + s[j], 0); return e ? t < sum : t === sum; })) { left.delete(v); go(); left.add(v); } s[at] = 0; } };
  go(); return out;
}
export function generate(rng, d) {
  const { n, given } = setup(d); const step = d <= 2 ? 1 : rng.int(1, 3); const add = d <= 2 ? 0 : rng.int(0, 12); let sq = BASE[n].map((v) => v * step + add); const turn = (a) => a.map((_, i) => a[(n - 1 - (i % n)) * n + Math.floor(i / n)]); for (let k = rng.int(0, 3); k; k--) sq = turn(sq); if (rng.chance(0.5)) sq = sq.map((_, i) => sq[i - (i % n) + n - 1 - (i % n)]);
  if (n === 4 && rng.chance(0.5)) { const o = [0, 2, 1, 3]; sq = sq.map((_, i) => sq[o[Math.floor(i / 4)] * 4 + o[i % 4]]); }
  const p = { n, sum: sq.slice(0, n).reduce((a, b) => a + b, 0), nums: sq.slice().sort((a, b) => a - b), full: sq, given: null };
  for (let keep = given; ; keep++) for (let t = 0; t < 25; t++) { const show = new Set(rng.shuffle([...sq.keys()]).slice(0, keep)); p.given = sq.map((v, i) => (show.has(i) ? v : 0)); if (solutions(p).length === 1) return p; }
}
export const solved = (p, s) => s.v.every(Boolean) && new Set(s.v).size === s.v.length && lines(p.n).every((l) => l.reduce((a, i) => a + s.v[i], 0) === p.sum);
export const wrong = (p, s) => lines(p.n).flatMap((l) => (l.every((i) => s.v[i]) && l.reduce((a, i) => a + s.v[i], 0) !== p.sum ? l : []));
