// Hitori: shade cells so that no number repeats in a row or column. Shaded cells never touch
// side by side, and the rest stays in one piece.
import { near, connected } from '../_engine/grid.js';

export const meta = {
  id: 'hitori',
  name: 'Hitori',
  blurb: 'Shade the extra numbers until nothing repeats in any row or column.',
  howTo: ['Click: shade, then keep (dot), then empty.', 'No number may appear twice among the open cells of a row or column.', 'Shaded cells never share a side. All open cells stay connected.'],
  skills: ['logic'],
  durationRange: [90, 420],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const sizeFor = (d) => [5, 5, 5, 6, 6, 6, 7, 7, 8, 8][d - 1];

/** Up to `max` shadings that follow every rule. Gives up (null) after too many steps. */
export function solutions(num, n, max = 2, cap = 60000) {
  const nb = near(n); const s = new Array(n * n).fill(0); const out = []; let steps = 0;
  const twins = num.map((v, i) => { const t = []; for (let k = 0; k < n; k++) { const r = i - (i % n) + k; const c = (i % n) + k * n; if (r !== i && num[r] === v) t.push(r); if (c !== i && num[c] === v) t.push(c); } return t; });
  const go = (i) => {
    if (out.length >= max || ++steps > cap) return;
    if (i === n * n) { if (connected(nb, (k) => !s[k])) out.push(s.slice()); return; }
    if (!twins[i].some((t) => t < i && !s[t])) { s[i] = 0; go(i + 1); }
    if (twins[i].length && !nb[i].some((j) => j < i && s[j])) { s[i] = 1; if (i % n !== n - 1 || connected(nb, (k) => k > i || !s[k])) go(i + 1); s[i] = 0; }
  };
  go(0); return steps > cap ? null : out;
}

export function generate(rng, d) {
  const n = sizeFor(d); const nb = near(n);
  for (;;) {
    const s = new Array(n * n).fill(0); for (const i of rng.shuffle([...Array(n * n).keys()]).slice(0, Math.floor(n * n * 0.6))) if (!nb[i].some((j) => s[j])) { s[i] = 1; if (!connected(nb, (k) => !s[k])) s[i] = 0; }
    const rows = rng.shuffle([...Array(n).keys()]); const cols = rng.shuffle([...Array(n).keys()]); const sym = rng.shuffle([...Array(n).keys()].map((x) => x + 1)); const num = s.map((_, i) => sym[(rows[Math.floor(i / n)] + cols[i % n]) % n]);
    s.forEach((on, i) => { if (!on) return; const open = []; for (let k = 0; k < n; k++) { const r = i - (i % n) + k; const c = (i % n) + k * n; if (!s[r]) open.push(num[r]); if (!s[c]) open.push(num[c]); } num[i] = rng.pick(open); });
    const all = solutions(num, n); if (all?.length === 1) return { n, num, shade: all[0] };
  }
}

export function wrong(p, s) {
  const { n, num } = p; const nb = near(n); const bad = new Set();
  s.forEach((v, i) => { if (v === 1 && nb[i].some((j) => s[j] === 1)) bad.add(i); if (v === 2) for (let k = 0; k < n; k++) for (const j of [i - (i % n) + k, (i % n) + k * n]) if (j !== i && s[j] === 2 && num[j] === num[i]) bad.add(i); });
  return [...bad];
}
export function solved(p, s) {
  const { n, num } = p; const nb = near(n); if (s.some((v, i) => v === 1 && nb[i].some((j) => s[j] === 1)) || !connected(nb, (i) => s[i] !== 1)) return false;
  return !s.some((v, i) => v !== 1 && Array.from({ length: n }, (_, k) => [i - (i % n) + k, (i % n) + k * n]).flat().some((j) => j !== i && s[j] !== 1 && num[j] === num[i]));
}
