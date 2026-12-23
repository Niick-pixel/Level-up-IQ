// Backgammon: race fifteen checkers home, hit the ones that stand alone. No doubling cube.

export const meta = {
  id: 'backgammon',
  name: 'Backgammon',
  blurb: 'Race your checkers home, and hit the ones that stand alone.',
  howTo: ['You are light and move towards the bottom right. The dice roll by themselves.', 'Click a checker, then where it goes. A single checker can be hit and must start again.', 'When all fifteen are in the last quarter, take them off. First to empty the board wins.'],
  skills: ['strategy', 'math'],
  durationRange: [240, 1200],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

// pts[i] > 0: your checkers, < 0: the computer's. You move from 23 down to 0 and off; the computer moves up.
export const OFF = 99; export const BAR = -1; const SETUP = [[23, 2], [12, 5], [7, 3], [5, 5]];
export function initial(rng) { const pts = new Array(24).fill(0); for (const [i, n] of SETUP) { pts[i] = n; pts[23 - i] = -n; } const roll = () => rng.int(1, 6); let first; do first = [roll(), roll()]; while (first[0] === first[1]); const rolls = Array.from({ length: 400 }, () => [roll(), roll()]); return { pts, bar: [0, 0, 0], off: [0, 0, 0], p: first[0] > first[1] ? 1 : 2, dice: first.slice().sort((a, b) => b - a), rolls, k: 0, rolled: first }; }
const sign = (p) => (p === 1 ? 1 : -1); const own = (s, i, p) => Math.max(0, s.pts[i] * sign(p));
export const allHome = (s, p) => { if (s.bar[p]) return false; for (let i = 0; i < 24; i++) if (own(s, i, p) && (p === 1 ? i > 5 : i < 18)) return false; return true; };
/** Single steps with one die, without looking at the rest of the roll. */
export function steps(s, die) { const { p } = s; const out = []; const open = (i) => own(s, i, 3 - p) < 2; if (s.bar[p]) { const to = p === 1 ? 24 - die : die - 1; if (open(to)) out.push({ from: BAR, to, die }); return out; } const home = allHome(s, p); for (let i = 0; i < 24; i++) { if (!own(s, i, p)) continue; const to = p === 1 ? i - die : i + die; if (to >= 0 && to < 24) { if (open(to)) out.push({ from: i, to, die }); } else if (home) { const need = p === 1 ? i + 1 : 24 - i; let behind = false; if (die > need) for (let j = 0; j < 24; j++) if (own(s, j, p) && (p === 1 ? j > i : j < i)) behind = true; if (die === need || !behind) out.push({ from: i, to: OFF, die }); } } return out; }
export function step(s, m) { const { p } = s; const pts = s.pts.slice(); const bar = s.bar.slice(); const off = s.off.slice(); if (m.from === BAR) bar[p]--; else pts[m.from] -= sign(p); if (m.to === OFF) off[p]++; else if (pts[m.to] === -sign(p)) { pts[m.to] = sign(p); bar[3 - p]++; } else pts[m.to] += sign(p); const dice = s.dice.slice(); dice.splice(dice.indexOf(m.die), 1); return { ...s, pts, bar, off, dice }; }
const depth = (s) => { let best = 0; for (const die of new Set(s.dice)) for (const m of steps(s, die)) { best = Math.max(best, 1 + depth(step(s, m))); if (best === s.dice.length) return best; } return best; };
/** Legal steps: as many dice as possible must be used, and the larger one if only one can. */
export function moves(s) { if (winner(s) !== null) return []; const list = [...new Set(s.dice)].flatMap((die) => steps(s, die)); if (!list.length) return [{ pass: true }]; if (s.dice.length === 1) return list; const all = list.map((m) => [m, 1 + depth(step(s, m))]); const most = Math.max(...all.map((x) => x[1])); let ok = all.filter((x) => x[1] === most).map((x) => x[0]); if (most === 1 && s.dice.length === 2) { const big = Math.max(...ok.map((m) => m.die)); ok = ok.filter((m) => m.die === big); } return ok; }
const turn = (s) => { const [a, b] = s.rolls[s.k % s.rolls.length]; return { ...s, p: 3 - s.p, k: s.k + 1, rolled: [a, b], dice: a === b ? [a, a, a, a] : [a, b].sort((x, y) => y - x) }; };
export function play(s, m) { if (m.pass) return turn(s); const t = step(s, m); return t.dice.length && t.off[t.p] < 15 ? t : t.off[t.p] === 15 ? t : turn(t); }
export const winner = (s) => (s.off[1] === 15 ? 1 : s.off[2] === 15 ? 2 : null);
export const pips = (s, p) => { let n = s.bar[p] * 25; for (let i = 0; i < 24; i++) n += own(s, i, p) * (p === 1 ? i + 1 : 24 - i); return n; };
/** How good a position is for player p, after p has moved. */
export function rate(s, p) { const q = 3 - p; let v = (pips(s, q) - pips(s, p)) * 1 + s.off[p] * 4 + s.bar[q] * 12 - s.bar[p] * 12; const far = (i) => (p === 1 ? i : 23 - i); let row = 0; const contact = s.bar[q] || [...Array(24).keys()].some((i) => own(s, i, p) && [...Array(24).keys()].some((j) => own(s, j, q) && far(j) < far(i)));
  for (let k = 0; k < 24; k++) { const i = p === 1 ? k : 23 - k; const n = own(s, i, p); if (n >= 2) { row++; v += k < 6 ? 5 : k < 12 ? 3 : k > 17 ? 3 : 1; if (row >= 3) v += row * 1.5; if (n > 4) v -= n - 4; } else { row = 0; if (n === 1 && contact) { let danger = 0; for (let g = 1; g <= 11; g++) { const j = p === 1 ? i - g : i + g; if (j >= 0 && j < 24 && own(s, j, q)) danger += g <= 6 ? 11 + g : 4; } if (s.bar[q] && k < 6) danger += 11; v -= (danger / 36) * (5 + (24 - k) * 0.55); } } } return v; }
/** The best way to play the whole roll; returns its first step. */
export function ai(s, d, rng) { const first = moves(s); if (first.length === 1) return first[0]; const seen = new Set(); let best = null; const noise = [26, 18, 13, 10, 7, 5, 3, 1.5, 0.5, 0][d - 1]; const go = (t, head) => { const ms = t.p === s.p && t.k === s.k ? moves(t) : []; if (!ms.length || ms[0].pass || !t.dice.length) { const v = rate(t, s.p) + (noise ? rng.next() * noise : 0); if (!best || v > best.v) best = { v, m: head }; return; } for (const m of ms) { const u = step(t, m); const key = `${u.pts}|${u.bar}|${u.off}|${u.dice}`; if (seen.has(key)) continue; seen.add(key); go(u, head || m); } }; go(s, null); return best?.m || first[0]; }
