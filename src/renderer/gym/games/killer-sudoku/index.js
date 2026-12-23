import { meta, generate, wrong, solved, clash } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { put } from '../_engine/grid.js';
import { h } from '../../../ui/dom.js';

export { meta };
export const game = puzzleGame({
  meta, make: generate, wrong, solved, cls: 'killer', big: 60, room: 540, size: () => [9, 9], digits: () => 9, par: (p, d) => 300 + d * 70,
  init: (p) => ({ v: p.givens.slice(), notes: new Array(81).fill(0), small: false }),
  cell: (p, s, i) => {
    const o = p.own; const same = (j, ok) => ok && o[j] === o[i]; const x = i % 9; const cage = p.cages[o[i]];
    const cls = `${same(i - 1, x > 0) ? '' : ' cl'}${same(i + 1, x < 8) ? '' : ' cr'}${same(i - 9, i > 8) ? '' : ' ct'}${same(i + 9, i < 72) ? '' : ' cb'}${x % 3 === 2 && x < 8 ? ' br' : ''}${Math.floor(i / 9) % 3 === 2 && i < 72 ? ' bb' : ''}${p.givens[i] ? ' given' : ''}${clash(p, s, i) ? ' clash' : ''}`;
    const notes = s.v[i] ? '' : [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => s.notes[i] & (1 << n)).join('');
    return { cls, corner: cage.cells[0] === i ? String(cage.sum) : null, text: s.v[i] ? String(s.v[i]) : null, notes, label: `${s.v[i] || 'empty'}, cage of ${cage.sum}` };
  },
  digit: (p, s, i, n) => { if (p.givens[i]) return s; if (s.small && n) return s.v[i] ? s : { ...s, notes: put(s.notes, i, s.notes[i] ^ (1 << n)) }; return { ...s, v: put(s.v, i, s.v[i] === n ? 0 : n), notes: n ? s.notes : put(s.notes, i, 0) }; },
  tap: () => null, alt: (p, s) => ({ ...s, small: !s.small }), answer: (p) => ({ v: p.solution.slice(), notes: new Array(81).fill(0), small: false }),
  extra: (p, s, act) => h('button', { type: 'button', class: 'btn small', 'aria-pressed': String(s.small), onclick: () => act({ ...s, small: !s.small }) }, s.small ? 'Notes: on' : 'Notes: off'),
});
export const start = game.start;
