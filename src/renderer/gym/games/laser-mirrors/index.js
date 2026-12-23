import { meta, generate, beam, lit, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { put } from '../_engine/grid.js';
import { svg } from '../_engine/draw.js';

export { meta };
const EDGE = [[50, 0], [100, 50], [50, 100], [0, 50]];
export const game = puzzleGame({
  meta, make: generate, solved, cls: 'laser', size: (p) => [p.n, p.n], init: (p) => p.start.slice(), par: (p) => p.start.filter(Boolean).length * 8, answer: (p) => p.answer.slice(),
  tap: (p, s, i) => (s[i] ? put(s, i, 3 - s[i]) : null), note: (p, s) => `${lit(p, s).length} of ${p.gems.length} gems lit. The beam comes in from the left, in row ${p.from[1] + 1}.`,
  cell: (p, s, i) => { const runs = beam(p, s).filter((b) => b.i === i); const gem = p.gems.includes(i); const parts = [...runs.map((b) => ['path', { d: `M${EDGE[(b.from + 2) % 4]}L50 50L${EDGE[b.to]}`, class: 'beam' }]), s[i] ? ['path', { d: s[i] === 1 ? 'M18 82L82 18' : 'M18 18L82 82', class: 'mirror' }] : null, gem ? ['path', { d: 'M50 26L74 50L50 74L26 50Z', class: `gem${runs.length ? ' on' : ''}` }] : null, i === p.from[1] * p.n ? ['path', { d: 'M0 34L16 50L0 66Z', class: 'gem on' }] : null];
    return { text: svg([100, 100], parts, '', { width: '100%', height: '100%', 'aria-hidden': 'true', role: 'presentation' }), label: `${s[i] ? `mirror ${s[i] === 1 ? 'rising' : 'falling'}` : gem ? 'gem' : 'empty'}${runs.length ? ', lit' : ''}` }; },
});
export const start = game.start;
