// Nurikabe: every number is an island of that many white cells; the black sea around them is one
// piece and has no 2×2 pools.
import { near, flood, connected } from '../_engine/grid.js';
import { NURIKABE_7 } from '../_data/nurikabe.js';

export const meta = {
  id: 'nurikabe',
  name: 'Nurikabe',
  blurb: 'Every number is an island of that size. Paint the sea between them.',
  howTo: ['Each number belongs to an island with that many open cells.', 'Islands never touch along a side.', 'The sea is all connected and never fills a 2 by 2 block.', 'Click: sea, then dot, then empty.'],
  skills: ['logic'],
  durationRange: [120, 480],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const sizeFor = (d) => [5, 5, 5, 6, 6, 6, 7, 7, 7, 7][d - 1];
const pool = (s, n, i) => i % n && i >= n && s[i] && s[i - 1] && s[i - n] && s[i - n - 1];

/** Every sea (1 = sea) that fits the numbers, up to `max`; null when it takes too long. */
export function solutions(n, clue, max = 2, cap = 60000) {
  const nb = near(n); const N = n * n; const s = new Array(N).fill(-1); const out = []; let steps = 0; const want = N - clue.reduce((a, c) => a + c, 0);
  const set = (list, i, v) => { if (s[i] === v) return true; if (s[i] !== -1) return false; s[i] = v; list.push(i); return true; };
  // looks at every island and at the sea; fills in what must be, false when something can't be
  const settle = (list) => {
    for (let again = true; again;) {
      again = false; const before = list.length; const seen = new Set(); let sea = 0; for (const v of s) if (v === 1) sea++; if (sea > want) return false;
      const reach = new Array(N).fill(false);
      for (let i = 0; i < N; i++) if (clue[i]) {
        const isle = flood(nb, i, (j) => s[j] === 0); let clues = 0; for (const j of isle) { seen.add(j); if (clue[j]) clues++; } if (clues > 1 || isle.size > clue[i]) return false;
        const rim = new Set(); for (const j of isle) for (const k of nb[j]) if (s[k] === -1) rim.add(k);
        if (isle.size === clue[i]) { for (const k of rim) if (!set(list, k, 1)) return false; } else { if (!rim.size) return false; if (rim.size === 1) { const [k] = rim; if (!set(list, k, 0)) return false; } }
        // how far this island could still grow
        let front = [...isle]; const seenHere = new Set(isle); for (let left = clue[i] - isle.size; left >= 0 && front.length; left--) { const next = []; for (const j of front) { reach[j] = true; for (const k of nb[j]) if (s[k] !== 1 && !seenHere.has(k) && !(clue[k] && k !== i)) { seenHere.add(k); next.push(k); } } front = next; }
        if (seenHere.size < clue[i]) return false;
      }
      for (let i = 0; i < N; i++) { if (s[i] === 0 && !reach[i] && !seen.has(i)) return false; if (s[i] === -1 && !reach[i] && !set(list, i, 1)) return false; }
      for (let i = n + 1; i < N; i++) if (i % n) { const q = [i, i - 1, i - n, i - n - 1]; const black = q.filter((j) => s[j] === 1).length; if (black === 4) return false; if (black === 3) { const k = q.find((j) => s[j] === -1); if (k !== undefined && !set(list, k, 0)) return false; } }
      const one = s.indexOf(1); if (one >= 0) { const all = flood(nb, one, (j) => s[j] !== 0); for (let i = 0; i < N; i++) if (s[i] === 1 && !all.has(i)) return false; }
      again = list.length > before;
    }
    return true;
  };
  const go = () => {
    if (out.length >= max || ++steps > cap) return; const list = [];
    if (settle(list)) { let i = -1; let bestScore = -1; for (let k = 0; k < N; k++) if (s[k] === -1) { const sc = nb[k].filter((j) => s[j] !== -1).length; if (sc > bestScore) { bestScore = sc; i = k; } }
      if (i < 0) { if (s.filter((v) => v === 1).length === want && connected(nb, (k) => s[k] === 1)) out.push(s.slice()); } else for (const v of [0, 1]) { s[i] = v; go(); s[i] = -1; } }
    for (const i of list) s[i] = -1;
  };
  clue.forEach((c, i) => { if (c) s[i] = 0; }); go(); return steps > cap ? null : out;
}

/** A random sea without pools, with one number per island. Usually has several answers. */
export function draft(rng, n, big) {
  const nb = near(n); const N = n * n;
  for (;;) {
    const s = new Array(N).fill(1); for (const i of rng.shuffle([...Array(N).keys()])) { s[i] = 0; if (flood(nb, i, (j) => !s[j]).size > big || !connected(nb, (j) => s[j] === 1)) s[i] = 1; }
    if (s.some((_, i) => pool(s, n, i))) continue;
    const clue = new Array(N).fill(0); const seen = new Set(); for (let i = 0; i < N; i++) if (!s[i] && !seen.has(i)) { const isle = [...flood(nb, i, (j) => !s[j])]; isle.forEach((j) => seen.add(j)); clue[rng.pick(isle)] = isle.length; }
    return clue;
  }
}

/** Small boards are made on the spot. 7 by 7 with one answer is rare, so those come from a bank, turned and mirrored. */
export function generate(rng, d) {
  const n = sizeFor(d);
  if (n < 7) for (;;) { const clue = draft(rng, n, d <= 2 ? 4 : 5); const all = solutions(n, clue, 2, 3000); if (all?.length === 1) return { n, clue, sea: all[0] }; }
  const third = Math.floor(NURIKABE_7.length / 3); const from = d <= 7 ? 0 : d <= 9 ? third : third * 2; let clue = [...NURIKABE_7[rng.int(from, from + third - 1)]].map(Number);
  if (rng.chance(0.5)) clue = clue.map((_, i) => clue[i - (i % n) + n - 1 - (i % n)]); for (let k = rng.int(0, 3); k; k--) clue = clue.map((_, i) => clue[(n - 1 - (i % n)) * n + Math.floor(i / n)]);
  return { n, clue, sea: solutions(n, clue, 1)[0] };
}

export function solved(p, s) {
  const { n, clue } = p; const nb = near(n); const b = s.map((v) => (v === 1 ? 1 : 0)); if (b.some((_, i) => pool(b, n, i)) || !connected(nb, (i) => b[i] === 1)) return false; const seen = new Set();
  for (let i = 0; i < b.length; i++) if (!b[i] && !seen.has(i)) { const isle = [...flood(nb, i, (j) => !b[j])]; isle.forEach((j) => seen.add(j)); const c = isle.filter((j) => clue[j]); if (c.length !== 1 || clue[c[0]] !== isle.length) return false; }
  return b.some(Boolean);
}
export function wrong(p, s) { const { n, clue } = p; const b = s.map((v) => (v === 1 ? 1 : 0)); const nb = near(n); const bad = new Set(); b.forEach((v, i) => { if (v && clue[i]) bad.add(i); if (pool(b, n, i)) [i, i - 1, i - n, i - n - 1].forEach((j) => bad.add(j)); if (clue[i] && !v) { const isle = flood(nb, i, (j) => !b[j]); if (isle.size < clue[i]) bad.add(i); } }); return [...bad]; }
