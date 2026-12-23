// Small tools for square grids stored as one array, row by row.
export const near = (w, hh = w) => Array.from({ length: w * hh }, (_, i) => { const x = i % w; const y = Math.floor(i / w); return [x > 0 && i - 1, x < w - 1 && i + 1, y > 0 && i - w, y < hh - 1 && i + w].filter((v) => v !== false); });
export const around = (w, hh = w) => Array.from({ length: w * hh }, (_, i) => { const x = i % w; const y = Math.floor(i / w); const out = []; for (let b = y - 1; b <= y + 1; b++) for (let a = x - 1; a <= x + 1; a++) if ((a !== x || b !== y) && a >= 0 && b >= 0 && a < w && b < hh) out.push(b * w + a); return out; });

/** The cells reached from `start` through cells where pass(i) holds. */
export function flood(nb, start, pass) { const seen = new Set([start]); const todo = [start]; while (todo.length) for (const j of nb[todo.pop()]) if (!seen.has(j) && pass(j)) { seen.add(j); todo.push(j); } return seen; }
/** Are all cells where pass(i) holds connected? */
export function connected(nb, pass) { const first = nb.findIndex((_, i) => pass(i)); if (first < 0) return true; let n = 0; for (let i = 0; i < nb.length; i++) if (pass(i)) n++; return flood(nb, first, pass).size === n; }

/** Splits a grid into connected areas grown from seed cells. */
export function growAreas(rng, nb, seeds) {
  const area = new Array(nb.length).fill(-1); seeds.forEach((c, k) => { area[c] = k; }); let left = nb.length - seeds.length;
  while (left) { const edge = []; for (let i = 0; i < nb.length; i++) if (area[i] >= 0) for (const j of nb[i]) if (area[j] < 0) edge.push([i, j]); const [i, j] = rng.pick(edge); area[j] = area[i]; left--; }
  return area;
}
/** Splits a grid into rectangles no larger than `max`. */
export function rectangles(rng, w, hh, max, min = 2) {
  const out = []; const cut = (x, y, a, b) => {
    if (a * b <= max && (a * b < min * 2 || rng.chance(0.6))) { out.push([x, y, a, b]); return; }
    const ways = []; for (let k = 1; k < a; k++) if (k * b >= min && (a - k) * b >= min) ways.push([k, 0]); for (let k = 1; k < b; k++) if (k * a >= min && (b - k) * a >= min) ways.push([0, k]);
    if (!ways.length) { out.push([x, y, a, b]); return; }
    const [u, v] = rng.pick(ways); if (u) { cut(x, y, u, b); cut(x + u, y, a - u, b); } else { cut(x, y, a, v); cut(x, y + v, a, b - v); }
  }; cut(0, 0, w, hh); return out;
}
/** Class names for thick lines between areas. */
export const borders = (area, w, i) => { const x = i % w; return `${x === 0 || area[i - 1] !== area[i] ? ' el' : ''}${x === w - 1 || area[i + 1] !== area[i] ? ' er' : ''}${i < w || area[i - w] !== area[i] ? ' et' : ''}${i + w >= area.length || area[i + w] !== area[i] ? ' eb' : ''}`; };
export const put = (s, i, v) => { const n = s.slice(); n[i] = v; return n; };
