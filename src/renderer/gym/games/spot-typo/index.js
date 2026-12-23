import { meta, makeRounds } from './logic.js';
import { roundsGame } from '../_engine/rounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
export const game = roundsGame({ meta, makeRounds, play(box, r, t) {
  let used = false; const ws = r.words.map((w, i) => h('button', { type: 'button', class: 'st-w', onclick: () => { if (used) return; used = true; ws[r.at].classList.add('right'); if (i !== r.at) ws[i].classList.add('wrong'); t.done(i === r.at ? 1 : 0, `${i === r.at ? 'Found. ' : ''}Right is: ${r.right}.`, i === r.at ? 1300 : 2600); } }, w)); fill(box, h('p', { class: 'st-typo' }, ws.flatMap((w) => [w, ' '])));
} });
export const start = game.start;
