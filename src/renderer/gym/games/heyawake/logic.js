// Heyawake: rooms say how many of their cells are shaded. Shaded cells never touch, open cells stay
// connected, and no straight open line runs through more than two rooms.
import { near, connected, rectangles } from '../_engine/grid.js';

export const meta = {
  id: 'heyawake',
  name: 'Heyawake',
  blurb: 'Shade cells room by room, without cutting the open ones apart.',
  howTo: ['A number says how many cells in that room are shaded.', 'Shaded cells never share a side, and all open cells stay connected.', 'A straight line of open cells may not pass through more than two rooms.', 'Click: shade, then dot, then empty.'],
  skills: ['logic'],
  durationRange: [120, 480],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const sizeFor = (d) => [5, 5, 6, 6, 6, 7, 7, 7, 8, 8][d - 1];

/** Does a run of open cells ending at i (along `step`) touch three rooms? */
function longLine(room, s, i, n, step) { const seen = new Set(); let x = step === 1 ? i % n : Math.floor(i / n); for (let j = i; x >= 0; j -= step, x--) { if (s[j] === 1) return false; seen.add(room[j]); if (seen.size > 2) return true; } return false; }

export function solutions(p, max = 2, cap = 40000, rng = null) {
  const { n, room, clue } = p; const nb = near(n); const s = new Array(n * n).fill(0); const out = []; let steps = 0; const have = clue.map(() => 0); const left = clue.map((_, k) => room.filter((r) => r === k).length);
  const go = (i) => {
    if (out.length >= max || ++steps > cap) return;
    if (i === n * n) { if (connected(nb, (k) => !s[k])) out.push(s.slice()); return; }
    const r = room[i]; left[r]--;
    for (const v of rng?.chance(0.45) ? [0, 1] : [1, 0]) { if (v && nb[i].some((j) => j < i && s[j])) continue; const got = have[r] + v; if (clue[r] != null && (got > clue[r] || got + left[r] < clue[r])) continue; s[i] = v; if (!v && (longLine(room, s, i, n, 1) || longLine(room, s, i, n, n))) continue; if (v && i % n > 1 && !connected(nb, (k) => k > i || !s[k])) { s[i] = 0; continue; } have[r] = got; go(i + 1); have[r] = got - v; s[i] = 0; }
    left[r]++;
  };
  go(0); return steps > cap ? null : out;
}

export function generate(rng, d) {
  const n = sizeFor(d);
  for (;;) {
    const room = new Array(n * n); const rects = rectangles(rng, n, n, n <= 6 ? 6 : 9, 2); rects.forEach(([x, y, a, b], k) => { for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) room[j * n + i] = k; });
    const blank = { n, room, clue: rects.map(() => null) }; const s = solutions(blank, 1, 4000, rng)?.[0]; if (!s) continue; // any legal shading, found at random
    const p = { n, room, shade: s, clue: rects.map((_, k) => room.reduce((a, r, i) => a + (r === k && s[i] ? 1 : 0), 0)) };
    if (solutions(p)?.length !== 1) continue;
    // harder levels say less, as long as one answer remains
    let hide = Math.round((rects.length * (d - 1)) / 16); for (const k of rng.shuffle(rects.map((_, j) => j))) { if (!hide) break; const old = p.clue[k]; p.clue[k] = null; if (solutions(p)?.length === 1) hide--; else p.clue[k] = old; }
    return p;
  }
}
export function valid(p, s) {
  const { n, room } = p; const nb = near(n); const on = (i) => s[i] === 1;
  return !s.some((v, i) => on(i) && nb[i].some(on)) && connected(nb, (i) => !on(i)) && !s.some((_, i) => !on(i) && (longLine(room, s, i, n, 1) || longLine(room, s, i, n, n)));
}
export const solved = (p, s) => valid(p, s) && p.clue.every((c, k) => c == null || p.room.reduce((a, r, i) => a + (r === k && s[i] === 1 ? 1 : 0), 0) === c);
export function wrong(p, s) { const nb = near(p.n); const over = p.clue.map((c, k) => c != null && p.room.reduce((a, r, i) => a + (r === k && s[i] === 1 ? 1 : 0), 0) > c); return s.flatMap((v, i) => (v === 1 && (over[p.room[i]] || nb[i].some((j) => s[j] === 1)) ? [i] : [])); }
