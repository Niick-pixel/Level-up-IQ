import { meta, generate, solved, wrong } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { put } from '../_engine/grid.js';
import { h } from '../../../ui/dom.js';

export { meta };
const set = (p, s, i, n) => (p.given[i] ? { ...s, at: i } : { v: put(n ? s.v.map((x, j) => (x === n && !p.given[j] ? 0 : x)) : s.v, i, n), at: i });
export const game = puzzleGame({
  meta, make: generate, solved, wrong, big: 92, room: 400, size: (p) => [p.n, p.n], init: (p) => ({ v: p.given.slice(), at: p.given.indexOf(0) }), par: (p) => p.given.filter((x) => !x).length * 25,
  cell: (p, s, i) => ({ cls: `${p.given[i] ? 'clue' : ''}${s.at === i ? ' keep' : ''}`, text: s.v[i] ? String(s.v[i]) : null }), note: (p) => h('b', {}, `Every line adds up to ${p.sum}`),
  tap: (p, s, i) => (s.at === i && s.v[i] && !p.given[i] ? set(p, s, i, 0) : { ...s, at: i }), answer: (p) => ({ v: p.full.slice(), at: -1 }),
  extra: (p, s, act) => p.nums.map((n) => h('button', { type: 'button', class: 'btn small', disabled: s.v.includes(n), onclick: () => act(set(p, s, s.at, n)) }, String(n))),
});
export const start = game.start;
