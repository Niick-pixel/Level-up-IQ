// Water jugs: fill, empty and pour until one jug holds exactly the amount asked for.

export const meta = {
  id: 'water-jugs',
  name: 'Water jugs',
  blurb: 'Measure an exact amount with jugs that have no marks.',
  howTo: ['Click a jug, then another one to pour. Or fill it, or empty it.', 'Get exactly the asked amount in any jug.', 'Fewer steps score higher.'],
  skills: ['logic', 'math'],
  durationRange: [30, 240],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const init = (p) => ({ j: p.jugs.map(() => 0), sel: -1 });
const key = (j) => j.join();
export const fillUp = (p, j, i) => j.map((v, k) => (k === i ? p.jugs[i] : v));
export const empty = (p, j, i) => j.map((v, k) => (k === i ? 0 : v));
export const pour = (p, j, a, b) => { const n = Math.min(j[a], p.jugs[b] - j[b]); return j.map((v, k) => (k === a ? v - n : k === b ? v + n : v)); };
export const nexts = (p, j) => j.flatMap((_, a) => [fillUp(p, j, a), empty(p, j, a), ...j.map((__, b) => (a === b ? j : pour(p, j, a, b)))]).filter((n) => key(n) !== key(j));
/** Fewest steps to every amount that can be measured: { amount: steps }. */
export function distances(jugs) { const p = { jugs }; const seen = new Set([key(jugs.map(() => 0))]); let layer = [jugs.map(() => 0)]; const at = {}; for (let n = 0; layer.length; n++) { const next = []; for (const j of layer) { for (const v of j) at[v] ??= n; for (const m of nexts(p, j)) if (!seen.has(key(m))) { seen.add(key(m)); next.push(m); } } layer = next; } return at; }
const STEPS = [[2, 3], [3, 4], [4, 5], [5, 6], [6, 6], [6, 8], [7, 9], [8, 10], [9, 12], [10, 20]];
export function generate(rng, d) {
  const [lo, hi] = STEPS[d - 1];
  for (;;) { const three = d >= 5 && d <= 8 && rng.chance(0.5); const top = d <= 3 ? 9 : d <= 7 ? 13 : 17; const jugs = [...new Set(Array.from({ length: three ? 3 : 2 }, () => rng.int(2, top)))].sort((a, b) => b - a); if (jugs.length < 2) continue; const at = distances(jugs); const ok = Object.entries(at).filter(([v, n]) => n >= lo && n <= hi && Number(v) > 0); if (ok.length) { const [v, n] = rng.pick(ok); return { jugs, goal: Number(v), best: n }; } }
}
export const solved = (p, s) => s.j.includes(p.goal);
