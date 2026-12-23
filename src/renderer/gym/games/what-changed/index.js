import { meta, makeRounds } from './logic.js';
import { roundsGame, study } from '../_engine/rounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
const WHY = { new: 'It was replaced.', move: 'It moved.', turn: 'It was turned upside down.' };
export const game = roundsGame({ meta, makeRounds, play(box, r, t) {
  const board = (cells, pick) => h('div', { class: 'ob-grid', style: { gridTemplateColumns: `repeat(${r.cols}, 78px)` } }, cells.map((c, i) => h('button', { type: 'button', class: `ob${c?.turn ? ' turned' : ''}`, disabled: !pick, 'aria-label': `Place ${i + 1}: ${c ? c.x : 'empty'}`, onclick: () => pick(i) }, c ? h('span', {}, c.x) : null)));
  const blink = () => { fill(box, h('div', { class: 'ob-blank', style: { height: `${Math.ceil(r.before.length / r.cols) * 86}px` } })); t.after(700, ask); };
  const ask = () => { const g = board(r.after, (i) => { const ok = r.hits.includes(i); r.hits.forEach((k) => g.children[k].classList.add('right')); if (!ok) g.children[i].classList.add('wrong'); t.done(ok ? 1 : 0, `${ok ? 'Correct. ' : ''}${WHY[r.kind]}`, 1700); }); fill(box, g, h('p', {}, 'What is different? Click it.')); };
  fill(box, board(r.before, null), study(t, r.ms, blink));
} });
export const start = game.start;
