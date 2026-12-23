// Where was it?: things on a board are covered. Say where each one was.
import { OBJECTS } from '../_data/emoji.js';

const THINGS = OBJECTS.map((o) => o.glyph);

export const meta = {
  id: 'where-was-it',
  name: 'Where was it?',
  blurb: 'Things on a board get covered. Where was each one?',
  howTo: ['Look at the board, then press Ready.', 'Everything is covered. Click where the shown thing was.', 'You get three questions about each board.'],
  skills: ['memory', 'spatial'],
  durationRange: [45, 180],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => ({ n: d <= 3 ? 4 : d <= 7 ? 5 : 6, things: 3 + d, ms: (3 + d) * (1300 - d * 45) });
export function makeRounds(rng, d) { const { n, things, ms } = setup(d); return [0, 1, 2].flatMap(() => { const board = new Array(n * n).fill(null); const spots = rng.shuffle([...Array(n * n).keys()]).slice(0, things); rng.shuffle(THINGS).slice(0, things).forEach((x, i) => { board[spots[i]] = x; }); return rng.shuffle(spots).slice(0, 3).map((at, k) => ({ n, board, at, ms, first: k === 0 })); }); }
/** Right next to it is worth a little. */
export const credit = (n, at, i) => { if (i === at) return 1; return Math.max(Math.abs((i % n) - (at % n)), Math.abs(Math.floor(i / n) - Math.floor(at / n))) === 1 ? 0.3 : 0; };
