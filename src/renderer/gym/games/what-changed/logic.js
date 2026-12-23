// What changed?: look at a board of things. It blinks, and something is different.
import { OBJECTS } from '../_data/emoji.js';

const THINGS = OBJECTS.map((o) => o.glyph);

export const meta = {
  id: 'what-changed',
  name: 'What changed?',
  blurb: 'The board blinks. Something is different now: find it.',
  howTo: ['Look at the board, then press Ready.', 'After the blink, click what has changed.', 'Things can be replaced, moved, or turned.'],
  skills: ['memory', 'attention'],
  durationRange: [45, 150],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => ({ cols: d <= 3 ? 4 : d <= 7 ? 5 : 6, rows: d <= 2 ? 2 : d <= 5 ? 3 : 4, fill: 0.75, ms: 5200 + (d <= 5 ? 0 : 1500) - d * 130, kinds: d <= 3 ? ['new'] : d <= 6 ? ['new', 'move'] : ['new', 'move', 'turn'] });
export function makeRounds(rng, d) {
  const { cols, rows, fill, ms, kinds } = setup(d); return Array.from({ length: 6 }, () => {
    const N = cols * rows; const n = Math.max(5, Math.round(N * fill)); const pool = rng.shuffle(THINGS); const spots = rng.shuffle([...Array(N).keys()]); const before = new Array(N).fill(null); spots.slice(0, n).forEach((s, i) => { before[s] = { x: pool[i], turn: false }; }); const after = before.map((c) => (c ? { ...c } : null)); const kind = rng.pick(kinds); const at = rng.pick(spots.slice(0, n)); let hits = [at];
    if (kind === 'new') after[at] = { x: pool[n], turn: false }; else if (kind === 'turn') after[at] = { ...after[at], turn: true }; else { const to = rng.pick(spots.slice(n)); after[to] = after[at]; after[at] = null; hits = [to, at]; } return { cols, before, after, kind, hits, ms };
  });
}
