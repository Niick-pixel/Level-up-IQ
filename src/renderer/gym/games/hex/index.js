import { meta, initial, moves, play, winner, ai } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { h } from '../../../ui/dom.js';

export { meta };
export const game = versusGame({ meta, initial, moves, play, winner, ai, cls: 'hexg', share: (s) => 1 - s.left / s.b.length, note: (s, ui) => (ui.mine ? 'Your turn: join left and right (blue).' : 'The computer is thinking…'),
  draw: (s, ui) => { const { n } = s; const W = 58; return h('div', { class: 'hex-field', style: { width: `${(n + (n - 1) / 2) * W + 24}px`, height: `${n * 50 + 40}px` } }, h('span', { class: 'hx-side l' }), h('span', { class: 'hx-side r' }), s.b.map((v, i) => { const x = i % n; const y = Math.floor(i / n); const edge = `${x === 0 || x === n - 1 ? ' blue' : ''}${y === 0 || y === n - 1 ? ' orange' : ''}`; return h('button', { type: 'button', 'data-k': i, class: `hx${v ? ` p${v}` : ''}${edge}${ui.last === i ? ' last' : ''}`, disabled: !ui.mine || Boolean(v), style: { left: `${12 + (x + y / 2) * W}px`, top: `${8 + y * 50}px` }, 'aria-label': `Row ${y + 1}, column ${x + 1}: ${['empty', 'blue, yours', 'orange'][v]}`, onclick: () => ui.act(i) }); })); } });
export const start = game.start;
