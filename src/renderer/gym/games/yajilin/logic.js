// Yajilin: a closed loop runs through every cell that is neither shaded nor a clue. An arrow clue
// counts the shaded cells in its direction. Shaded cells never touch side by side.
import { near } from '../_engine/grid.js';

export const meta = {
  id: 'yajilin',
  name: 'Yajilin',
  blurb: 'Shade cells by the arrows, then draw one loop through all the rest.',
  howTo: ['“2 ←” means: two shaded cells to the left of here.', 'Shaded cells never share a side.', 'One single loop passes through every other cell.', 'Click: shade or clear. Drag (or Shift and arrows): draw the loop.'],
  skills: ['logic', 'spatial'],
  durationRange: [120, 480],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const sizeFor = (d) => [4, 4, 5, 5, 5, 6, 6, 6, 7, 7][d - 1];
export const ray = (n, i, dir) => { const out = []; let x = i % n; let y = Math.floor(i / n); const [dx, dy] = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] }[dir]; for (x += dx, y += dy; x >= 0 && y >= 0 && x < n && y < n; x += dx, y += dy) out.push(y * n + x); return out; };

/** Every shading and loop that fits, up to `max`. Loop edges: right[i], down[i]. clues: { cell: { dir, count } } */
export function solutions(n, clues, max = 2, cap = 60000, rng = null) {
  const N = n * n; const shade = new Array(N).fill(0); const right = new Array(N).fill(0); const down = new Array(N).fill(0); const out = []; let steps = 0; const list = Object.entries(clues).map(([i, c]) => ({ c, cells: ray(n, Number(i), c.dir) }));
  const id = new Array(N).fill(0).map((_, i) => i); const root = (a) => { while (id[a] !== a) a = id[a]; return a; };
  const cluesOk = (i) => list.every(({ c, cells }) => { if (c.count == null) return true; let a = 0; let open = 0; for (const j of cells) { if (j <= i) a += shade[j]; else if (!clues[j]) open++; } return a <= c.count && a + Math.ceil(open / 1) >= c.count; });
  let edges = 0; let closed = false;
  const go = (i) => {
    if (out.length >= max || ++steps > cap) return;
    if (i === N) { if (closed) out.push({ shade: shade.slice(), right: right.slice(), down: down.slice() }); return; }
    const x = i % n; const l = x ? right[i - 1] : 0; const u = i >= n ? down[i - n] : 0;
    if (clues[i]) { if (!l && !u) go(i + 1); return; }
    const opts = []; if (!l && !u && !(x && shade[i - 1]) && !(i >= n && shade[i - n])) opts.push([0, 0, 1]);
    if (!closed) for (const [r, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (l + u + r + b === 2 && !(r && x === n - 1) && !(b && i + n >= N) && !(r && clues[i + 1]) && !(b && clues[i + n])) opts.push([r, b, 0]);
    for (const [r, b, sh] of rng ? rng.shuffle(opts) : opts) {
      let joined = null; let shut = false; const keep = [];
      if (!sh) { const join = (a, c) => { const A = root(a); const C = root(c); if (A === C) return false; keep.push(A); id[A] = C; return true; }; if (l) join(i, i - 1); if (u && !join(i, i - n)) shut = true; joined = true; }
      // closing the loop is only right when nothing is left open and no cell after this needs the line
      if (shut) { let openEnds = 0; for (let k = i - x; k < i; k++) if (down[k]) openEnds++; for (let k = i - n + 1; k < i - x; k++) if (k >= 0 && down[k]) openEnds++; if (openEnds) { for (const A of keep.reverse()) id[A] = A; continue; } closed = true; }
      shade[i] = sh; right[i] = r; down[i] = b; edges += r + b; if (cluesOk(i)) go(i + 1); shade[i] = 0; right[i] = 0; down[i] = 0; edges -= r + b; if (shut) closed = false; if (joined) for (const A of keep.reverse()) id[A] = A;
    }
  };
  go(0); return steps > cap ? null : out;
}

export function generate(rng, d) {
  const n = sizeFor(d); const N = n * n;
  for (;;) {
    const spots = []; for (const i of rng.shuffle([...Array(N).keys()]).slice(0, Math.round(N * (d % 2 ? 0.16 : 0.13)) + 1)) spots.push(i);
    const clues = Object.fromEntries(spots.map((i) => [i, { dir: 'R', count: null }])); const s = solutions(n, clues, 1, 6000, rng)?.[0]; if (!s || !s.shade.includes(1)) continue;
    for (const i of spots) { const best = rng.shuffle(['L', 'R', 'U', 'D']).map((dir) => ({ dir, cells: ray(n, i, dir) })).filter((q) => q.cells.length > 1).sort((a, b) => b.cells.length - a.cells.length).slice(0, 3); const q = rng.pick(best); clues[i] = { dir: q.dir, count: q.cells.reduce((a, j) => a + s.shade[j], 0) }; }
    if (solutions(n, clues)?.length === 1) return { n, clues, ...s };
  }
}
const deg = (n, s, i) => (i % n < n - 1 && s.right[i] ? 1 : 0) + (i % n && s.right[i - 1] ? 1 : 0) + (s.down[i] ? 1 : 0) + (i >= n && s.down[i - n] ? 1 : 0);
export function wrong(p, s) { const nb = near(p.n); const bad = s.shade.flatMap((v, i) => (v && (p.clues[i] || deg(p.n, s, i) || nb[i].some((j) => s.shade[j])) ? [i] : [])); for (const [i, c] of Object.entries(p.clues)) if (ray(p.n, Number(i), c.dir).reduce((a, j) => a + s.shade[j], 0) > c.count) bad.push(Number(i)); s.shade.forEach((_, i) => { if (deg(p.n, s, i) > 2) bad.push(i); }); return bad; }
export function solved(p, s) {
  const { n, clues } = p; if (wrong(p, s).length || Object.entries(clues).some(([i, c]) => ray(n, Number(i), c.dir).reduce((a, j) => a + s.shade[j], 0) !== c.count)) return false;
  const line = s.shade.flatMap((v, i) => (!v && !clues[i] ? [i] : [])); if (!line.length || line.some((i) => deg(n, s, i) !== 2)) return false;
  const seen = new Set([line[0]]); const todo = [line[0]]; while (todo.length) { const i = todo.pop(); for (const j of [i % n < n - 1 && s.right[i] && i + 1, i % n && s.right[i - 1] && i - 1, s.down[i] && i + n, i >= n && s.down[i - n] && i - n]) if (j !== false && j !== 0 && j !== undefined && !seen.has(j)) { seen.add(j); todo.push(j); } if (i % n && s.right[i - 1] && i === 1 && !seen.has(0)) { seen.add(0); todo.push(0); } if (i === n && s.down[0] && !seen.has(0)) { seen.add(0); todo.push(0); } }
  return seen.size === line.length;
}
/** Draws or erases the line between neighbours a and b. */
export function step(p, s, a, b) { const [i, j] = a < b ? [a, b] : [b, a]; if (p.clues[a] || p.clues[b] || s.shade[a] || s.shade[b]) return null; const side = j === i + 1 && i % p.n < p.n - 1 ? 'right' : j === i + p.n ? 'down' : null; if (!side) return null; const e = s[side].slice(); e[i] = e[i] ? 0 : 1; return { ...s, [side]: e }; }
export const arms = (n, s, i) => `${i % n && s.right[i - 1] ? 'L' : ''}${s.right[i] ? 'R' : ''}${i >= n && s.down[i - n] ? 'U' : ''}${s.down[i] ? 'D' : ''}`;
