// Killer Sudoku: Sudoku with dotted cages that say what their digits add up to.
import { fullGrid } from '../sudoku/logic.js';
import { near } from '../_engine/grid.js';

export const meta = {
  id: 'killer-sudoku',
  name: 'Killer Sudoku',
  blurb: 'Sudoku where outlined cages add up to a number, and nothing repeats inside a cage.',
  howTo: ['Each row, column and 3 by 3 box holds 1 to 9 once.', 'The small number is the sum of its cage. No digit repeats in a cage.', 'Type digits. The Notes button (or N) switches to small notes.'],
  skills: ['logic', 'math'],
  durationRange: [240, 1200],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const givensFor = (d) => [34, 30, 26, 22, 18, 14, 10, 6, 2, 0][d - 1];
const PEERS = Array.from({ length: 81 }, (_, i) => { const r = Math.floor(i / 9); const c = i % 9; const out = new Set(); for (let k = 0; k < 9; k++) { out.add(r * 9 + k); out.add(k * 9 + c); out.add((Math.floor(r / 3) * 3 + Math.floor(k / 3)) * 9 + Math.floor(c / 3) * 3 + (k % 3)); } out.delete(i); return [...out]; });
const BITS = Array.from({ length: 512 }, (_, m) => { let n = 0; for (let k = 0; k < 9; k++) if (m & (1 << k)) n++; return n; });
/** SETS[size][sum] = every set of different digits (as bits) with that size and sum. */
const SETS = Array.from({ length: 10 }, () => ({})); for (let m = 0; m < 512; m++) { let sum = 0; for (let k = 0; k < 9; k++) if (m & (1 << k)) sum += k + 1; (SETS[BITS[m]][sum] ||= []).push(m); }

/** Grids that fit, up to `max`; null when it takes too long to tell. */
export function solutions(cages, givens, max = 2, cap = 3000) {
  const v = new Array(81).fill(0); const can = new Array(81).fill(511); const cageOf = new Array(81); cages.forEach((c, k) => c.cells.forEach((i) => { cageOf[i] = k; })); const sum = cages.map((c) => c.sum); const left = cages.map((c) => c.cells.length); const used = cages.map(() => 0); const out = []; let steps = 0;
  const allowed = (i) => { const k = cageOf[i]; let any = 0; let all = 0; for (const m of SETS[left[k]]?.[sum[k]] || []) if (!(m & used[k])) { any = 1; all |= m; } return any ? can[i] & all : 0; };
  const place = (i, b, undo) => { const dg = Math.log2(b) + 1; v[i] = dg; const k = cageOf[i]; sum[k] -= dg; left[k]--; used[k] |= b; for (const p of PEERS[i]) if (!v[p] && can[p] & b) { can[p] &= ~b; undo.push(p); } };
  const back = (i, b, undo) => { const dg = v[i]; v[i] = 0; const k = cageOf[i]; sum[k] += dg; left[k]++; used[k] &= ~b; for (const p of undo) can[p] |= b; };
  const go = () => {
    if (out.length >= max || ++steps > cap) return; let at = -1; let opts = 0; let few = 10;
    for (let i = 0; i < 81; i++) if (!v[i]) { const a = allowed(i); const n = BITS[a]; if (n < few) { few = n; at = i; opts = a; if (n < 2) break; } }
    if (at < 0) { out.push(v.slice()); return; }
    for (let b = 1; b < 512; b <<= 1) if (opts & b) { const undo = []; place(at, b, undo); go(); back(at, b, undo); }
  };
  givens.forEach((g, i) => { if (g) place(i, 1 << (g - 1), []); }); go(); return steps > cap ? null : out;
}

export function generate(rng, d) {
  const sol = fullGrid(rng); const nb = near(9); const own = new Array(81).fill(-1); const cages = []; const most = d <= 3 ? 3 : d <= 7 ? 4 : 5;
  for (const i of rng.shuffle([...Array(81).keys()])) {
    if (own[i] >= 0) continue; const cells = [i]; own[i] = cages.length; const size = rng.int(2, most);
    while (cells.length < size) { const next = rng.shuffle([...new Set(cells.flatMap((c) => nb[c]))].filter((c) => own[c] < 0 && !cells.some((k) => sol[k] === sol[c]))); if (!next.length) break; own[next[0]] = cages.length; cells.push(next[0]); }
    cages.push({ cells: cells.sort((a, b) => a - b), sum: cells.reduce((a, c) => a + sol[c], 0) });
  }
  const order = rng.shuffle([...Array(81).keys()]); const givens = new Array(81).fill(0); let k = 0; for (; k < givensFor(d); k++) givens[order[k]] = sol[order[k]];
  while (solutions(cages, givens)?.length !== 1) { givens[order[k]] = sol[order[k]]; k++; } // one more digit until only one answer is left
  return { cages, own, givens, solution: sol };
}
export const wrong = (p, s) => s.v.flatMap((x, i) => (x && x !== p.solution[i] ? [i] : []));
export const solved = (p, s) => s.v.every((x, i) => x === p.solution[i]);
export const clash = (p, s, i) => Boolean(s.v[i]) && (PEERS[i].some((j) => s.v[j] === s.v[i]) || p.cages[p.own[i]].cells.some((j) => j !== i && s.v[j] === s.v[i]));
