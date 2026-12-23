// 2048: slide the tiles; equal ones join. The computer adds a 2 or a 4 after every move.

export const meta = {
  id: 'twenty48',
  name: '2048',
  blurb: 'Slide the tiles. Equal ones join and double. Reach the target.',
  howTo: ['Arrow keys slide every tile.', 'Two equal tiles that meet become one.', 'Reach the target before the board fills up.'],
  skills: ['math', 'strategy'],
  durationRange: [60, 900],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const N = 4;
export const targetFor = (d) => [64, 128, 128, 256, 256, 512, 512, 1024, 1024, 2048][d - 1];
/** Slides one row to the left. Returns [row, points]. */
export function slideRow(row) { const v = row.filter(Boolean); const out = []; let got = 0; for (let i = 0; i < v.length; i++) { if (v[i] === v[i + 1]) { out.push(v[i] * 2); got += v[i] * 2; i++; } else out.push(v[i]); } while (out.length < row.length) out.push(0); return [out, got]; }
const LINES = { left: (r) => [0, 1, 2, 3].map((c) => r * 4 + c), right: (r) => [3, 2, 1, 0].map((c) => r * 4 + c), up: (c) => [0, 1, 2, 3].map((r) => r * 4 + c), down: (c) => [3, 2, 1, 0].map((r) => r * 4 + c) };
export function slide(b, dir) { const out = b.slice(); let got = 0; for (let k = 0; k < N; k++) { const at = LINES[dir](k); const [row, g] = slideRow(at.map((i) => b[i])); got += g; at.forEach((i, j) => { out[i] = row[j]; }); } return { b: out, got, moved: out.some((v, i) => v !== b[i]) }; }
/** The new tile depends only on the seed and the move number, so undo and replays are fair. */
export function spawn(rng, b, n) { const r = rng.fork(`tile ${n}`); const free = b.flatMap((v, i) => (v ? [] : [i])); if (!free.length) return b; const out = b.slice(); out[r.pick(free)] = r.chance(0.9) ? 2 : 4; return out; }
export const generate = (rng, d) => ({ rng, target: targetFor(d) });
export const init = (p) => ({ b: spawn(p.rng, spawn(p.rng, new Array(16).fill(0), 0), 1), n: 2, points: 0 });
export function move(p, s, dir) { const r = slide(s.b, dir); return r.moved ? { b: spawn(p.rng, r.b, s.n), n: s.n + 1, points: s.points + r.got } : null; }
export const top = (s) => Math.max(...s.b);
export const solved = (p, s) => top(s) >= p.target;
export const stuck = (s) => ['left', 'right', 'up', 'down'].every((dir) => !slide(s.b, dir).moved);
export const scoreRound = ({ p, s, d, solved: ok }) => { const performance = ok ? 1 : Math.max(0, Math.log2(top(s)) - 2) / (Math.log2(p.target) - 2) * 0.6; return { score: s.points * (1 + d / 10), accuracy: ok ? 1 : 0, performance }; };
