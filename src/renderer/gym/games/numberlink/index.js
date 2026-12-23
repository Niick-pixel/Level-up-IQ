import { meta, generate, init, step, clearLine, solved, arms, lineAt } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';

export { meta };
export const game = puzzleGame({
  meta, make: generate, init, step, solved, cls: 'nl-lines', size: (p) => [p.n, p.n], par: (p) => p.n * p.n * 1.8, tap: clearLine, answer: (p) => p.lines.map((l) => l.slice()),
  cell: (p, s, i) => { const k = lineAt(p, s, i); return { tone: k >= 0 ? k : null, cls: p.ends[i] >= 0 ? 'end' : '', arms: arms(p, s, i), text: p.ends[i] >= 0 ? h('b', String(p.ends[i] + 1)) : null, label: `${p.ends[i] >= 0 ? `number ${p.ends[i] + 1}` : k >= 0 ? `line ${k + 1}` : 'empty'}` }; },
  note: (p, s) => `${s.reduce((a, l) => a + l.length, 0)} of ${p.n * p.n} cells used`, extra: () => null,
});
function h(t, x) { const e = document.createElement(t); e.textContent = x; return e; }
export const start = game.start;
