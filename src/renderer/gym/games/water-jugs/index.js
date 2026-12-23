import { meta, generate, init, fillUp, empty, pour, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { h } from '../../../ui/dom.js';

export { meta };
export const game = puzzleGame({
  meta, make: generate, init, solved, best: (p) => p.best, note: (p) => h('b', {}, `Measure exactly ${p.goal} litre${p.goal === 1 ? '' : 's'}`),
  draw: (p, s, act) => h('div', { class: 'jugs' }, p.jugs.map((size, i) => h('div', { class: 'jug-col' },
    h('button', { type: 'button', class: `jug${s.sel === i ? ' sel' : ''}`, style: { height: `${70 + (size / Math.max(...p.jugs)) * 190}px` }, 'aria-label': `Jug of ${size}, holds ${s.j[i]}`, onclick: () => act(s.sel < 0 ? (s.j[i] ? { ...s, sel: i } : null) : s.sel === i ? { ...s, sel: -1 } : { j: pour(p, s.j, s.sel, i), sel: -1 }) }, h('span', { class: 'jug-water', style: { height: `${(s.j[i] / size) * 100}%` } }), h('b', {}, `${s.j[i]} / ${size}`)),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small', disabled: s.j[i] === size, onclick: () => act({ j: fillUp(p, s.j, i), sel: -1 }) }, 'Fill'), h('button', { type: 'button', class: 'btn small', disabled: !s.j[i], onclick: () => act({ j: empty(p, s.j, i), sel: -1 }) }, 'Empty'))))),
});
export const start = game.start;
