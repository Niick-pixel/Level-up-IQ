import { meta, initial, moves, play, winner, ai } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { h } from '../../../ui/dom.js';

export { meta };
const X = ['', '✕', '◯', '–'];
export const game = versusGame({ meta, initial, moves, play, winner, ai, cls: 'uttt', share: (s) => s.w.filter((w) => w === 1).length / 3, note: (s, ui) => (ui.mine ? `You are ✕. ${s.go < 0 ? 'Play anywhere.' : 'Play in the bright board.'}` : 'The computer is thinking…'),
  draw: (s, ui) => h('div', { class: 'ut' }, s.w.map((w, k) => h('div', { class: `ut-b${w ? ` w${w}` : ''}${!w && ui.mine && (s.go < 0 || s.go === k) ? ' go' : ''}` }, Array.from({ length: 9 }, (_, i) => { const m = k * 9 + i; return h('button', { type: 'button', 'data-k': m, class: `v${s.b[m]}${ui.last === m ? ' last' : ''}`, disabled: !ui.moves.includes(m), 'aria-label': `Board ${k + 1}, square ${i + 1}: ${['empty', 'you', 'computer'][s.b[m]]}`, onclick: () => ui.act(m) }, X[s.b[m]]); }), w ? h('b', {}, X[w]) : null))) });
export const start = game.start;
