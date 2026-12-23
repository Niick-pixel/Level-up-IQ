// Peg solitaire: jump one peg over another into a hole; the jumped peg goes. Leave a single peg.
// Boards are made backwards from the last peg, so every one can be solved.

export const meta = {
  id: 'peg-solitaire',
  name: 'Peg solitaire',
  blurb: 'Jump pegs over each other until only one is left.',
  howTo: ['Click a peg, then a hole two steps away with a peg between.', 'The peg you jump over is removed.', 'Leave exactly one peg.'],
  skills: ['logic', 'strategy'],
  durationRange: [60, 600],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const N = 7;
export const isHole = (i) => { const x = i % N; const y = Math.floor(i / N); return (x > 1 && x < 5) || (y > 1 && y < 5); };
export const pegsFor = (d) => [4, 6, 8, 10, 12, 15, 18, 22, 27, 32][d - 1];
const JUMPS = []; for (let i = 0; i < N * N; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = (i % N) + 2 * dx; const y = Math.floor(i / N) + 2 * dy; const to = y * N + x; if (x >= 0 && y >= 0 && x < N && y < N && isHole(i) && isHole(to)) JUMPS.push([i, i + dx + dy * N, to]); }
export const jumps = (s) => JUMPS.filter(([a, m, b]) => s[a] && s[m] && !s[b]);
export const play = (s, [a, m, b]) => { const t = s.slice(); t[a] = 0; t[m] = 0; t[b] = 1; return t; };

export function generate(rng, d) {
  const want = pegsFor(d);
  if (want === 32) return { pegs: Array.from({ length: 49 }, (_, i) => (isHole(i) && i !== 24 ? 1 : 0)), moves: null };
  for (;;) {
    let s = new Array(49).fill(0); s[rng.pick([24, 24, 17, 23, 25, 31, 16, 18, 30, 32])] = 1; const path = [];
    for (let n = 1; n < want; n++) { const back = JUMPS.filter(([a, m, b]) => s[b] && !s[m] && !s[a]); if (!back.length) break; const j = rng.pick(back); s = s.slice(); s[j[0]] = 1; s[j[1]] = 1; s[j[2]] = 0; path.unshift(j); }
    if (path.length === want - 1) return { pegs: s, moves: path };
  }
}
export const left = (s) => s.reduce((a, v) => a + v, 0);
export const solved = (p, s) => left(s.b) === 1;
/** Few pegs left still counts for something. */
export const scoreRound = ({ d, left: n, start, solved: ok }) => { const performance = ok ? 1 : Math.max(0, 0.75 - (n - 1) * 0.12) * (start > n ? 1 : 0); return { score: Math.round(performance * 400 * (1 + d / 5)), accuracy: ok ? 1 : 0, performance }; };
