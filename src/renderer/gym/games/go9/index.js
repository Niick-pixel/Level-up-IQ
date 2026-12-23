import { meta, N, initial, moves, play, winner, ai, count, lead } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { h } from '../../../ui/dom.js';

export { meta };
const name = (i) => `${'ABCDEFGHJ'[i % N]}${N - Math.floor(i / N)}`;
export const game = versusGame({
  meta, initial, moves, play, winner, ai, cls: 'go', share: (s) => count(s.b)[1] / 81, end: (s, won) => { const c = count(s.b); return `${won === 1 ? 'You win' : 'The computer wins'}: you ${c[1]}, computer ${c[2]} + ${s.komi} for going second.`; },
  note: (s, ui) => `${ui.mine ? (s.passes ? 'The computer passed. Pass too to count, or play on.' : 'Your turn.') : 'The computer is thinking…'} Captured: you ${s.taken[1]}, computer ${s.taken[2]}.`,
  draw: (s, ui) => h('div', { class: 'go-grid' }, s.b.map((v, i) => h('button', { type: 'button', 'data-k': i, class: `go-p x${i % N} y${Math.floor(i / N)}${[20, 24, 40, 56, 60].includes(i) ? ' star' : ''}${ui.last === i ? ' last' : ''}`, disabled: !ui.moves.includes(i), 'aria-label': `${name(i)}: ${['empty', 'black', 'white'][v]}`, onclick: () => ui.act(i) }, v ? h('i', { class: v === 1 ? 'black' : 'white' }) : null))),
  extra: (s, ui) => h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', disabled: !ui.mine, onclick: () => ui.act(-1) }, 'Pass'), h('span', { class: 'muted small' }, `If it ended now: ${lead(s) > 0 ? 'you' : 'the computer'} by ${Math.abs(lead(s))}`)),
});
export const start = game.start;
