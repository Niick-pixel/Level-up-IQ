// Pentominoes: fill a rectangle with shapes of five squares, each different.
import { turned, home } from '../_engine/pieces.js';

export const meta = {
  id: 'pentominoes',
  name: 'Pentominoes',
  blurb: 'Fill the rectangle with shapes of five squares.',
  howTo: ['Drag shapes into the rectangle. They snap to the grid.', 'Right click or R turns a shape. F flips it.', 'No gaps, no overlaps.'],
  skills: ['spatial', 'logic'],
  durationRange: [60, 900],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const SHAPES = { F: '1,0 2,0 0,1 1,1 1,2', I: '0,0 0,1 0,2 0,3 0,4', L: '0,0 0,1 0,2 0,3 1,3', N: '1,0 1,1 0,2 1,2 0,3', P: '0,0 1,0 0,1 1,1 0,2', T: '0,0 1,0 2,0 1,1 1,2', U: '0,0 2,0 0,1 1,1 2,1', V: '0,0 0,1 0,2 1,2 2,2', W: '0,0 0,1 1,1 1,2 2,2', X: '1,0 0,1 1,1 2,1 1,2', Y: '1,0 0,1 1,1 1,2 1,3', Z: '0,0 1,0 1,1 1,2 2,2' };
const LIST = Object.fromEntries(Object.entries(SHAPES).map(([k, v]) => [k, home(v.split(' '))]));
const POSES = Object.fromEntries(Object.entries(LIST).map(([k, c]) => { const seen = new Set(); const out = []; for (const flip of [false, true]) for (let rot = 0; rot < 4; rot++) { const t = turned(c, rot, flip); const key = t.slice().sort().join(' '); if (!seen.has(key)) { seen.add(key); out.push({ rot, flip, cells: t.map((a) => a.split(',').map(Number)) }); } } return [k, out]; }));
export const poses = POSES;
export const board = (d) => [[5, 3], [5, 3], [5, 4], [5, 4], [5, 5], [6, 5], [6, 5], [7, 5], [8, 5], [10, 6]][d - 1];
/** Tiles a w × h rectangle with different pentominoes, or null after too many steps. */
export function tile(rng, w, hh, cap) {
  const grid = new Array(w * hh).fill(false); const used = []; const names = Object.keys(LIST); let steps = 0;
  const holes = () => { const seen = grid.slice(); for (let i = 0; i < seen.length; i++) if (!seen[i]) { let n = 0; const todo = [i]; seen[i] = true; while (todo.length) { const c = todo.pop(); n++; const x = c % w; for (const j of [x && c - 1, x < w - 1 && c + 1, c - w, c + w]) if (j !== false && j >= 0 && j < seen.length && !seen[j] && !(j === 0 && !x)) { seen[j] = true; todo.push(j); } } if (n % 5) return true; } return false; };
  const go = () => {
    const at = grid.indexOf(false); if (at < 0) return true; if (++steps > cap) return false; const x = at % w; const y = Math.floor(at / w);
    for (const k of rng.shuffle(names.filter((n) => !used.some((u) => u.k === n)))) for (const pose of rng.shuffle(POSES[k])) { const first = pose.cells.filter((c) => c[1] === 0).sort((a, b) => a[0] - b[0])[0]; const cells = pose.cells.map(([a, b]) => [a - first[0] + x, b + y]); if (cells.some(([a, b]) => a < 0 || a >= w || b >= hh || grid[b * w + a])) continue; cells.forEach(([a, b]) => { grid[b * w + a] = true; }); used.push({ k, x: x - first[0], y, rot: pose.rot, flip: pose.flip }); if (!holes() && go()) return true; used.pop(); cells.forEach(([a, b]) => { grid[b * w + a] = false; }); }
    return false;
  };
  return go() ? used : null;
}
export function generate(rng, d) {
  const [w, hh] = board(d); let used; do used = tile(rng, w, hh, 1500); while (!used); const target = []; for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) target.push(`${x},${y}`); used = rng.shuffle(used);
  return { target, pieces: used.map((u) => LIST[u.k]), names: used.map((u) => u.k), turn: true, flip: true, answer: used.map(({ x, y, rot, flip }) => ({ x, y, rot, flip })), pose: used.map(() => ({ rot: rng.int(0, 3), flip: false })) };
}
