import { meta, AT, initial, moves, play, winner, ai, has } from './logic.js';
import { versusGame } from '../_engine/versus.js';
import { svg } from '../_engine/draw.js';
import { h } from '../../../ui/dom.js';

export { meta };
const U = 70; const c = (v) => 28 + v * U; const ring = (r) => ['rect', { x: c(r), y: c(r), width: (6 - 2 * r) * U, height: (6 - 2 * r) * U }]; const lines = () => svg([476, 476], [ring(0), ring(1), ring(2), ['path', { d: `M${c(3)} ${c(0)}V${c(2)}M${c(3)} ${c(4)}V${c(6)}M${c(0)} ${c(3)}H${c(2)}M${c(4)} ${c(3)}H${c(6)}` }]], '', { width: 476, height: 476, 'aria-hidden': 'true' });
// sel: { from, to } while choosing: first a piece (or -1 when placing), then a point, then a piece to take
export const game = versusGame({ meta, initial, moves, play, winner, ai, cls: 'mor', share: (s) => 1 - (has(s, 2) + s.hand[2]) / 9,
  note: (s, ui) => { if (!ui.mine) return 'The computer is thinking…'; if (ui.sel?.to !== undefined) return 'A mill! Click a piece of the computer to take it.'; return s.hand[1] ? `Place a piece. ${s.hand[1]} left in your hand.` : ui.sel ? 'Now click where it goes.' : `Move a piece${has(s, 1) === 3 ? ': you may jump anywhere' : ''}.`; },
  draw: (s, ui) => { const sel = ui.sel || {}; const from = s.hand[1] ? -1 : sel.from; const click = (i) => { if (sel.to !== undefined) { ui.act(ui.moves.find((m) => m.from === from && m.to === sel.to && m.take === i)); return; } if (from !== -1 && s.b[i] === 1) { ui.select(ui.moves.some((m) => m.from === i) ? { from: i } : null); return; } const fit = ui.moves.filter((m) => m.from === from && m.to === i); if (!fit.length) return; if (fit[0].take < 0) ui.act(fit[0]); else ui.select({ from, to: i }); };
    const can = (i) => (sel.to !== undefined ? ui.moves.some((m) => m.from === from && m.to === sel.to && m.take === i) : (from !== undefined && ui.moves.some((m) => m.from === from && m.to === i)) || (from !== -1 && ui.moves.some((m) => m.from === i)));
    return h('div', { class: 'mor-b' }, lines(), AT.map(([x, y], i) => { let v = s.b[i]; if (sel.to !== undefined) { if (i === sel.to) v = 1; if (i === sel.from) v = 0; } const hint = v === 0 && from !== undefined && sel.to === undefined && can(i); return h('button', { type: 'button', 'data-k': i, class: `mor-p${v ? ` p${v}` : ''}${sel.from === i ? ' sel' : ''}${hint ? ' can' : ''}${sel.to !== undefined && can(i) ? ' take' : ''}${ui.last?.to === i ? ' last' : ''}`, disabled: !ui.mine || !can(i), style: { left: `${c(x)}px`, top: `${c(y)}px` }, 'aria-label': `Row ${y + 1}, column ${x + 1}: ${['empty', 'your piece', 'computer’s piece'][v]}`, onclick: () => click(i) }); })); },
});
export const start = game.start;
