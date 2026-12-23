// Laser mirrors: turn the mirrors so that one beam passes through every gem.

export const meta = {
  id: 'laser-mirrors',
  name: 'Laser mirrors',
  blurb: 'Turn the mirrors until the beam goes through every gem.',
  howTo: ['Click a mirror to turn it.', 'The beam bounces off mirrors and passes through gems.', 'Light every gem with one beam.'],
  skills: ['spatial', 'logic'],
  durationRange: [30, 300],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => ({ n: [5, 5, 6, 6, 7, 7, 8, 8, 9, 9][d - 1], bends: [3, 4, 5, 6, 7, 8, 9, 10, 12, 14][d - 1], extra: [0, 1, 2, 3, 3, 4, 5, 6, 7, 8][d - 1], gems: [2, 2, 3, 3, 3, 4, 4, 5, 5, 6][d - 1] });
const V = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up, right, down, left
/** kind 1 is "/", kind 2 is "\". */
export const bounce = (dir, kind) => (kind === 1 ? [1, 0, 3, 2] : [3, 2, 1, 0])[dir];
/** Follows the beam: [{ i, from, to }] with the direction it enters and leaves each cell. */
export function beam(p, m) { const out = []; let [x, y, dir] = p.from; const seen = new Set(); for (;;) { x += V[dir][0]; y += V[dir][1]; if (x < 0 || y < 0 || x >= p.n || y >= p.n) return out; const i = y * p.n + x; const key = i * 4 + dir; if (seen.has(key)) return out; seen.add(key); const from = dir; if (m[i]) dir = bounce(dir, m[i]); out.push({ i, from, to: dir }); } }
export const lit = (p, m) => { const on = new Set(beam(p, m).map((b) => b.i)); return p.gems.filter((g) => on.has(g)); };
export const solved = (p, m) => lit(p, m).length === p.gems.length;
export function generate(rng, d) {
  const { n, bends, extra, gems } = setup(d);
  for (;;) {
    const from = [-1, rng.int(0, n - 1), 1]; const m = new Array(n * n).fill(0); const path = new Set(); let [x, y, dir] = from; let left = bends; let bad = false;
    for (let step = 0; step < 200; step++) { x += V[dir][0]; y += V[dir][1]; if (x < 0 || y < 0 || x >= n || y >= n) break; const i = y * n + x; if (m[i]) { dir = bounce(dir, m[i]); continue; } if (path.has(i)) continue; path.add(i); const away = [x + V[dir][0], y + V[dir][1]]; const wall = away[0] < 0 || away[1] < 0 || away[0] >= n || away[1] >= n; if (left && (wall || rng.chance(0.42))) { m[i] = rng.int(1, 2); dir = bounce(dir, m[i]); left--; } }
    const p = { n, from, gems: [] }; const run = beam(p, m); const cells = [...new Set(run.map((b) => b.i))].filter((i) => !m[i]); if (left > 1 || cells.length < gems + 2) bad = true; if (bad) continue;
    p.gems = rng.shuffle(cells.slice(Math.floor(cells.length / 4))).slice(0, gems); if (p.gems.length < gems) continue; const on = new Set(run.map((b) => b.i)); for (const i of rng.shuffle([...Array(n * n).keys()].filter((c) => !on.has(c) && !m[c])).slice(0, extra)) m[i] = rng.int(1, 2);
    for (let t = 0; t < 20; t++) { const start = m.map((v) => (v ? rng.int(1, 2) : 0)); if (lit(p, start).length <= Math.floor(gems / 3)) return { ...p, answer: m, start }; }
  }
}
