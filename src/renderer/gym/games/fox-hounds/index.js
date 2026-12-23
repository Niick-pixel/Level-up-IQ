import { meta, initial, moves, play, winner, ai, escape } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { h } from '../../../ui/dom.js';

export { meta };
export const game = versusGame({ meta, initial, moves, play, winner, ai, cls: 'fh', share: (s) => Math.min(1, s.n / 24), end: (_s, won) => (won === 1 ? 'The fox is cornered: you win!' : 'The fox got away.'), note: (s, ui) => (ui.mine ? (escape(s) === 20 ? 'Your turn. The fox is shut in.' : 'Your turn: move a hound.') : 'The fox looks for a gap…'),
  draw: (s, ui) => h('div', { class: 'fh-b' }, Array.from({ length: 64 }, (_, i) => { const dark = (i % 8 + Math.floor(i / 8)) % 2 === 1; if (!dark) return h('span', { class: 'fh-l' }); const dog = s.dogs.includes(i); const fox = s.fox === i; const target = ui.sel != null && ui.moves.find((m) => m.from === ui.sel && m.to === i); const can = dog && ui.moves.some((m) => m.from === i); return h('button', { type: 'button', 'data-k': i, class: `fh-d${ui.sel === i ? ' sel' : ''}${target ? ' can' : ''}${ui.last?.to === i ? ' last' : ''}`, disabled: !target && !can, 'aria-label': `Row ${Math.floor(i / 8) + 1}, column ${(i % 8) + 1}: ${dog ? 'hound' : fox ? 'fox' : 'empty'}`, onclick: () => (target ? ui.act(target) : ui.select(ui.sel === i ? null : i)) }, dog ? h('i', { class: 'dog' }, '🐕') : fox ? h('i', { class: 'fox' }, '🦊') : null); })) });
export const start = game.start;
