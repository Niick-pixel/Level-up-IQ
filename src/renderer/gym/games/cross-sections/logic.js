// Cross-sections: a flat cut through a solid. The shape of the cut is computed, not looked up.

export const meta = {
  id: 'cross-sections',
  name: 'Cross-sections',
  blurb: 'Cut a solid with one flat slice. What shape is the cut?',
  howTo: ['The dots show where the blade goes through the edges.', 'Pick the shape of the cut, seen straight on.', 'Number keys work too.'],
  skills: ['spatial', 'math'],
  durationRange: [60, 240],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const COUNT = 8;
const ring = (n, r, y, off = 0) => Array.from({ length: n }, (_, k) => { const a = ((k + off) / n) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; }); const loop = (n, a = 0) => Array.from({ length: n }, (_, k) => [a + k, a + ((k + 1) % n)]);
const prism = (n, r = 1, off = 0) => ({ v: [...ring(n, r, -1, off), ...ring(n, r, 1, off)], e: [...loop(n), ...loop(n, n), ...Array.from({ length: n }, (_, k) => [k, k + n])] }); const pyramid = (n, off = 0) => ({ v: [...ring(n, 1.15, -0.9, off), [0, 1.2, 0]], e: [...loop(n), ...Array.from({ length: n }, (_, k) => [k, n])] });
export const SOLIDS = { cube: { name: 'a cube', ...prism(4, Math.SQRT2, 0.5) }, tetra: { name: 'a triangular pyramid', ...pyramid(3, 0.25) }, pyramid: { name: 'a square pyramid', ...pyramid(4, 0.5) }, prism3: { name: 'a triangular prism', ...prism(3, 1.2, 0.25) }, prism6: { name: 'a six-sided prism', ...prism(6, 1.1) }, octa: { name: 'an octahedron', v: [[1.3, 0, 0], [-1.3, 0, 0], [0, 1.3, 0], [0, -1.3, 0], [0, 0, 1.3], [0, 0, -1.3]], e: [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [2, 5], [3, 4], [3, 5]] } };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
/** The cut of a solid by the plane n·x = c: corner points in space, and flat in the plane. */
export function cut(solid, n, c) {
  const u = unit(n); const pts = []; for (const [i, j] of solid.e) { const a = dot(u, solid.v[i]) - c; const b = dot(u, solid.v[j]) - c; if (a * b < 0) { const t = a / (a - b); pts.push(solid.v[i].map((v, k) => v + (solid.v[j][k] - v) * t)); } }
  if (pts.length < 3) return null; const mid = [0, 1, 2].map((k) => pts.reduce((a, p) => a + p[k], 0) / pts.length); const ex = unit(cross(u, Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); const ey = cross(u, ex);
  const flat = pts.map((p) => { const q = p.map((v, k) => v - mid[k]); return { p, x: dot(q, ex), y: dot(q, ey) }; }).sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x)); return { space: flat.map((f) => f.p), flat: flat.map((f) => [f.x, f.y]) };
}
/** Sides and angles of a flat shape, starting-point free: equal for the same shape at any size or turn. */
export function signature(f) { const n = f.length; const side = f.map((p, i) => Math.hypot(f[(i + 1) % n][0] - p[0], f[(i + 1) % n][1] - p[1])); const total = side.reduce((a, b) => a + b, 0); return side.map((s) => s / total); }
export const unlike = (a, b) => { if (a.length !== b.length) return true; const [s, t] = [signature(a), signature(b)]; const area = (f) => Math.abs(f.reduce((acc, p, i) => { const q = f[(i + 1) % f.length]; return acc + p[0] * q[1] - p[1] * q[0]; }, 0) / 2) / f.reduce((acc, p, i) => acc + Math.hypot(f[(i + 1) % f.length][0] - p[0], f[(i + 1) % f.length][1] - p[1]), 0) ** 2; if (Math.abs(area(a) - area(b)) > 0.006) return true; let best = 9; for (const r of [t, t.slice().reverse()]) for (let k = 0; k < r.length; k++) best = Math.min(best, Math.max(...s.map((v, i) => Math.abs(v - r[(i + k) % r.length])))); return best > 0.05; };
const NAME = { 3: 'A triangle', 4: 'A four-sided shape', 5: 'A five-sided shape', 6: 'A six-sided shape', 7: 'A seven-sided shape', 8: 'An eight-sided shape' }; const wellMade = (f) => Math.min(...signature(f)) > 0.06;
export function makeQuestions(rng, d) {
  const names = d <= 3 ? ['cube', 'pyramid', 'prism3'] : d <= 6 ? ['cube', 'pyramid', 'prism3', 'tetra'] : Object.keys(SOLIDS); const tilt = d <= 2 ? [[0, 1, 0], [1, 0, 0], [0, 0, 1], [1, 1, 0]] : null; const random = () => { const id = rng.pick(names); const n = tilt ? rng.pick(tilt) : [rng.int(-3, 3), rng.int(-3, 3), rng.int(-3, 3)]; if (!n.some(Boolean)) return null; const c = (rng.next() - 0.5) * 1.3; const r = cut(SOLIDS[id], n, c); return r && wellMade(r.flat) ? { id, ...r } : null; };
  const out = []; let last = 0; while (out.length < COUNT) {
    const q = random(); if (!q || (q.flat.length === last && rng.chance(0.6))) continue; const wrong = []; for (let t = 0; wrong.length < (d >= 7 ? 4 : 3) && t < 400; t++) { const w = random(); if (w && [q, ...wrong].every((o) => unlike(o.flat, w.flat))) wrong.push(w); } if (wrong.length < 3) continue; last = q.flat.length;
    const all = rng.shuffle([q, ...wrong]); out.push({ solid: q.id, points: q.space, shapes: all.map((w) => w.flat), prompt: `This is ${SOLIDS[q.id].name}. What shape is the cut through the dots?`, options: all.map((w, i) => `${NAME[w.flat.length]} (${i + 1})`), answer: all.indexOf(q), explain: `The blade crosses ${q.flat.length} edges, so the cut has ${q.flat.length} corners. Then compare which sides are long and which are short.` });
  }
  return out;
}
/** A slightly turned view: point in space → point on the page. */
export const view = ([x, y, z]) => { const a = 0.62; const b = 0.42; const X = x * Math.cos(a) + z * Math.sin(a); const Z = -x * Math.sin(a) + z * Math.cos(a); return [X, -(y * Math.cos(b) - Z * Math.sin(b))]; };
