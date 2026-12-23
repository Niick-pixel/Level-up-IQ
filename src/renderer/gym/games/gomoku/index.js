import { meta, N, initial, moves, play, winner, ai } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { h } from '../../../ui/dom.js';

export { meta };
const end = (v) => (v === 0 ? 0 : v === N - 1 ? 8 : 4);
export const game = versusGame({ meta, initial, moves, play, winner, ai, cls: 'go gm', share: (s) => s.n / 60, draw: (s, ui) => h('div', { class: 'go-grid gomoku' }, s.b.map((v, i) => h('button', { type: 'button', 'data-k': i, class: `go-p x${end(i % N)} y${end(Math.floor(i / N))}${ui.last === i ? ' last' : ''}`, disabled: !ui.mine || Boolean(v), 'aria-label': `Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}: ${['empty', 'black', 'white'][v]}`, onclick: () => ui.act(i) }, v ? h('i', { class: v === 1 ? 'black' : 'white' }) : null))) });
export const start = game.start;
