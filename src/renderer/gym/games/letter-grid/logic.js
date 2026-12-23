// Letter grid: a 4 × 4 field of letters. Words run from letter to neighbouring letter.

export const meta = {
  id: 'letter-grid',
  name: 'Letter grid',
  blurb: 'Find words by moving from letter to neighbouring letter.',
  howTo: ['Each next letter touches the one before, also diagonally.', 'Use every tile once per word. Three letters or more.', 'You have two and a half minutes: reach the goal.'],
  skills: ['language', 'attention'],
  durationRange: [60, 150],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

const DICE = ['aaeegn', 'abbjoo', 'achops', 'affkps', 'aoottw', 'cimotu', 'deilrx', 'delrvy', 'distty', 'eeghnw', 'eeinsu', 'ehrtvw', 'eiosst', 'elrtty', 'himnuq', 'hlnnrz'];
const NB = Array.from({ length: 16 }, (_, i) => [...Array(16).keys()].filter((j) => j !== i && Math.max(Math.abs((i % 4) - (j % 4)), Math.abs(Math.floor(i / 4) - Math.floor(j / 4))) === 1));
/** Can the word be walked on the grid, with no tile twice? Returns the tiles. */
export function walk(grid, w) { const go = (i, k, used) => { if (grid[i] !== w[k]) return null; const u = [...used, i]; if (k === w.length - 1) return u; for (const j of NB[i]) if (!u.includes(j)) { const r = go(j, k + 1, u); if (r) return r; } return null; }; for (let i = 0; i < 16; i++) { const r = go(i, 0, []); if (r) return r; } return null; }
/** data: { sets: { length: Set }, common: string[] } */
export function generate(rng, d, { sets, common }) { const goal = 5 + d; for (;;) { const grid = rng.shuffle(DICE).map((x) => rng.pick([...x])); const vowels = grid.filter((c) => 'aeiou'.includes(c)).length; if (vowels < 5 || vowels > 8 || grid.includes('q')) continue; const known = common.filter((w) => walk(grid, w)); if (known.length < goal + 12 - d) continue; return { grid, sets, known, goal, seconds: 150 }; } }
export const judge = (p, w) => (w.length < 3 ? 'Three letters or more.' : !walk(p.grid, w) ? 'You can’t walk that word here.' : p.sets[w.length]?.has(w) ? '' : 'Not in the word list.');
export const points = (w) => Math.max(1, w.length - 2); export const missed = (p, found) => p.known.filter((w) => !found.includes(w)).sort((a, b) => b.length - a.length);
