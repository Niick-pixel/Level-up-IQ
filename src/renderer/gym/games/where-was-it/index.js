import { meta, makeRounds, credit } from './logic.js';
import { roundsGame, study } from '../_engine/rounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
export const game = roundsGame({ meta, makeRounds, play(box, r, t) {
  const grid = (open, pick) => h('div', { class: 'ob-grid', style: { gridTemplateColumns: `repeat(${r.n}, 74px)` } }, r.board.map((x, i) => h('button', { type: 'button', class: `ob${open ? '' : ' covered'}`, disabled: !pick, 'aria-label': `Row ${Math.floor(i / r.n) + 1}, column ${(i % r.n) + 1}${open && x ? `: ${x}` : ''}`, onclick: () => pick(i) }, open && x ? h('span', {}, x) : null)));
  const ask = () => { const g = grid(false, (i) => { const c = credit(r.n, r.at, i); g.children[r.at].classList.add('right'); g.children[r.at].append(h('span', {}, r.board[r.at])); if (i !== r.at) g.children[i].classList.add('wrong'); [...g.children].forEach((b) => { b.disabled = true; }); t.done(c, c === 1 ? 'Correct.' : c ? 'Right next to it.' : 'It was somewhere else.', 1500); }); fill(box, h('p', { class: 'ww-ask' }, 'Where was ', h('span', {}, r.board[r.at]), '?'), g); };
  if (r.first) fill(box, h('p', { class: 'ww-ask' }, 'Remember where everything is.'), grid(true, null), study(t, r.ms, ask)); else ask();
} });
export const start = game.start;
