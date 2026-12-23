import { meta, N, FLEET, initial, moves, play, winner, ai, sunk, mine } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { h } from '../../../ui/dom.js';

export { meta };
const spot = (i) => `${'ABCDEFGHI'[i % N]}${Math.floor(i / N) + 1}`;
const field = (title, cells) => h('figure', { class: 'bs' }, h('figcaption', {}, title), h('div', { class: 'bs-grid' }, cells));
export const game = versusGame({ meta, initial, moves, play, winner, ai, cls: 'bsg', delay: 520, share: (s) => (s.fleet[1] ? s.fleet[2].flat().filter((c) => s.shot[1].includes(c)).length / 17 : 0),
  note: (s, ui) => (!s.fleet[1] ? 'This is your fleet. Shuffle it, or start.' : ui.mine ? `Your shot. Sunk: ${sunk(s, 1).length} of ${FLEET.length}, lost: ${sunk(s, 2).length}.` : 'The computer aims…'),
  draw: (s, ui) => { const own = mine(s); const down = s.fleet[1] ? sunk(s, 1).flat() : []; const theirs = Array.from({ length: N * N }, (_, i) => { const shot = s.shot[1].includes(i); const hit = shot && s.fleet[2].flat().includes(i); return h('button', { type: 'button', 'data-k': i, class: `bs-c${hit ? ' hit' : shot ? ' miss' : ''}${down.includes(i) ? ' sunk' : ''}${ui.over && s.fleet[2].flat().includes(i) ? ' ship' : ''}`, disabled: !ui.mine || !s.fleet[1] || shot, 'aria-label': `${spot(i)}: ${hit ? 'hit' : shot ? 'miss' : 'unknown'}`, onclick: () => ui.act(i) }); }); const ours = Array.from({ length: N * N }, (_, i) => { const shot = s.shot[2].includes(i); const ship = own.flat().includes(i); return h('span', { class: `bs-c${ship ? ' ship' : ''}${shot ? (ship ? ' hit' : ' miss') : ''}${s.shot[2].at(-1) === i ? ' last' : ''}` }); }); return h('div', { class: 'bs-both' }, field('Computer’s waters', theirs), field('Your fleet', ours)); },
  extra: (s, ui) => (s.fleet[1] ? null : h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', onclick: () => ui.act('shuffle') }, 'Shuffle'), h('button', { type: 'button', class: 'btn primary', onclick: () => ui.act('start') }, 'Start'))) });
export const start = game.start;
