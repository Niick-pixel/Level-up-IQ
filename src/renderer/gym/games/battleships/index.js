import { meta, generate, wrong, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { put } from '../_engine/grid.js';
import { h } from '../../../ui/dom.js';

export { meta };
// The board has one more row and column than the sea: the counts. Inner cell ↔ board cell:
const inner = (p, i) => { const w = p.n + 1; const x = i % w; const y = Math.floor(i / w); return x < p.n && y < p.n ? y * p.n + x : -1; };
const used = (p, s, row, k) => s.filter((v, i) => v === 1 && (row ? Math.floor(i / p.n) : i % p.n) === k).length;
const set = (p, s, i, f) => { const j = inner(p, i); return j < 0 || p.given[j] ? s : put(s, j, f(s[j])); };
export const game = puzzleGame({
  meta, make: generate, solved, cls: 'sea', size: (p) => [p.n + 1, p.n + 1], init: (p) => p.given.slice(), par: (p) => p.n * p.n * 3.5,
  wrong: (p, s) => wrong(p, s).map((j) => Math.floor(j / p.n) * (p.n + 1) + (j % p.n)),
  cell: (p, s, i) => {
    const j = inner(p, i); const w = p.n + 1; const x = i % w; const y = Math.floor(i / w);
    if (j < 0) { if (x === p.n && y === p.n) return { cls: 'blank' }; const row = x === p.n; const k = row ? y : x; const want = (row ? p.rows : p.cols)[k]; const got = used(p, s, row, k); return { cls: `tally${got === want ? ' ok' : got > want ? ' over' : ''}`, text: String(want), label: `${row ? 'row' : 'column'} holds ${want}, ${got} placed` }; }
    const on = (k) => k >= 0 && s[k] === 1; const n = p.n; const sides = s[j] === 1 ? `${j % n && on(j - 1) ? ' jl' : ''}${j % n < n - 1 && on(j + 1) ? ' jr' : ''}${on(j - n) ? ' jt' : ''}${on(j + n) ? ' jb' : ''}` : '';
    return { cls: `${['', 'ship', 'water'][s[j]]}${sides}${p.given[j] ? ' given' : ''}`, label: ['empty', 'ship', 'water'][s[j]] };
  },
  tap: (p, s, i) => set(p, s, i, (v) => (v + 1) % 3), alt: (p, s, i) => set(p, s, i, (v) => (v === 2 ? 0 : 2)), answer: (p) => p.ships.map((v) => (v ? 1 : 2)),
  note: (p) => h('span', { class: 'fleet' }, 'Fleet: ', p.fleet.map((l) => h('span', { class: 'fl', 'aria-label': `a ship of ${l}` }, Array.from({ length: l }, () => h('i', {}))))),
});
export const start = game.start;
