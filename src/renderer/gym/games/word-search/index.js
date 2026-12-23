import { meta, generate, init, tap, mark, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { h } from '../../../ui/dom.js';

export { meta };
export const game = puzzleGame({
  meta, make: generate, init, tap, rect: mark, tapOnly: () => true, solved, once: true, cls: 'wsrch', big: 42, room: 540, size: (p) => [p.n, p.n], par: (p) => Object.keys(p.at).length * (p.n + 3), answer: (p) => ({ found: Object.keys(p.at), from: -1 }),
  note: (p, s) => h('div', { class: 'ws-list' }, h('b', {}, p.theme), Object.keys(p.at).sort().map((w) => { const has = s.found.includes(w); return h('span', { class: has ? 'got' : '' }, p.blind && !has ? `${w.length} letters` : w); })),
  cell: (p, s, i) => { const w = s.found.findIndex((x) => p.at[x].includes(i)); return { text: p.grid[i].toUpperCase(), cls: `${w >= 0 ? 'hit' : ''}${s.from === i ? ' sel' : ''}`, tone: w >= 0 ? w : null, label: `${p.grid[i]}${w >= 0 ? ', found' : ''}` }; },
});
export const start = game.start;
