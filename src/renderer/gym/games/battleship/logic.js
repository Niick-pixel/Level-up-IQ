// Battleship: find the hidden fleet before the computer finds yours.

export const meta = {
  id: 'battleship',
  name: 'Battleship',
  blurb: 'Find the hidden fleet before the computer finds yours.',
  howTo: ['Your ships are placed for you: shuffle them until you like it.', 'Take turns shooting. A hit is marked, a sunk ship is shown.', 'Ships never touch each other, not even at the corners.'],
  skills: ['strategy', 'logic'],
  durationRange: [90, 480],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const N = 9; const A = N * N; export const FLEET = [5, 4, 3, 3, 2];
export function place(rng) { for (;;) { const ships = []; const near = new Set(); let ok = true; for (const len of FLEET) { let put = null; for (let t = 0; t < 80 && !put; t++) { const down = rng.chance(0.5); const x = rng.int(0, down ? N - 1 : N - len); const y = rng.int(0, down ? N - len : N - 1); const cells = Array.from({ length: len }, (_, k) => (y + (down ? k : 0)) * N + x + (down ? 0 : k)); if (!cells.some((c) => near.has(c))) put = cells; } if (!put) { ok = false; break; } ships.push(put); for (const c of put) around(c).forEach((j) => near.add(j)); } if (ok) return ships; } }
export const around = (c) => { const x = c % N; const y = Math.floor(c / N); const out = []; for (let b = y - 1; b <= y + 1; b++) for (let a = x - 1; a <= x + 1; a++) if (a >= 0 && b >= 0 && a < N && b < N) out.push(b * N + a); return out; };
/** fleet[1] is yours, fleet[2] the computer's; shot[p]: where p has shot. */
export const initial = (rng) => ({ p: 1, placing: 0, plans: Array.from({ length: 24 }, () => place(rng)), fleet: [null, null, place(rng)], shot: [null, [], []] });
export const mine = (s) => s.fleet[1] || s.plans[s.placing % s.plans.length];
export const moves = (s) => (s.fleet[1] ? [...Array(A).keys()].filter((i) => !s.shot[s.p].includes(i)) : ['shuffle', 'start']);
export function play(s, m) { if (m === 'shuffle') return { ...s, placing: s.placing + 1 }; if (m === 'start') return { ...s, fleet: [null, mine(s), s.fleet[2]] }; const shot = s.shot.slice(); shot[s.p] = [...shot[s.p], m]; return { ...s, shot, p: 3 - s.p }; }
export const sunk = (s, p) => s.fleet[3 - p].filter((ship) => ship.every((c) => s.shot[p].includes(c))); export const winner = (s) => (!s.fleet[1] ? null : sunk(s, 1).length === FLEET.length ? 1 : sunk(s, 2).length === FLEET.length ? 2 : null);
/** The computer knows only its hits, misses and sunk ships: it counts in how many ways the rest can still lie. */
export function chances(s) { const shot = new Set(s.shot[2]); const down = sunk(s, 2); const dead = new Set(down.flat().flatMap(around)); const hits = s.shot[2].filter((c) => s.fleet[1].some((f) => f.includes(c)) && !down.some((f) => f.includes(c))); const left = FLEET.slice(); down.forEach((f) => left.splice(left.indexOf(f.length), 1)); const v = new Array(A).fill(0);
  for (const len of left) for (let i = 0; i < A; i++) for (const [dx, dy] of [[1, 0], [0, 1]]) { const x = i % N; const y = Math.floor(i / N); if (x + dx * (len - 1) >= N || y + dy * (len - 1) >= N) continue; const cells = Array.from({ length: len }, (_, k) => i + k * (dx + dy * N)); if (cells.some((c) => dead.has(c) || (shot.has(c) && !hits.includes(c)))) continue; const on = cells.filter((c) => hits.includes(c)).length; if (hits.length && !on) continue; const w = on ? 40 ** on : 1; for (const c of cells) if (!shot.has(c)) v[c] += w; } return v; }
export function ai(s, d, rng) { const all = moves(s); const v = chances(s); const top = Math.max(...v); if (!top || rng.chance([0.75, 0.55, 0.42, 0.32, 0.24, 0.16, 0.1, 0.05, 0, 0][d - 1])) return rng.pick(all); return rng.pick(all.filter((c) => v[c] >= top * (d >= 8 ? 0.98 : 0.8))); }
