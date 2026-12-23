import { meta, makeRounds } from './logic.js';
import { roundsGame } from '../_engine/rounds.js';
import { h, fill } from '../../../ui/dom.js';
import { svg } from '../_engine/draw.js';

export { meta };
const TONE = ['#56b4e9', '#e69f00', '#009e73', '#cc79a7', '#7a86ff', '#d55e00'];
const person = (k) => svg([24, 44], [['circle', { cx: 12, cy: 9, r: 8, fill: TONE[k % 6] }], ['path', { d: 'M3 43V28Q3 19 12 19T21 28V43Z', fill: TONE[k % 6] }]], '', { width: 30, height: 55, 'aria-hidden': 'true' });
export const game = roundsGame({ meta, makeRounds, play(box, r, t) {
  let k = r.answer; const field = h('div', { class: 'cc-field' }, h('div', { class: 'cc-house' }, svg([200, 170], [['path', { d: 'M100 6L194 70H6Z', class: 'cc-roof' }], ['path', { d: 'M22 70H178V166H22Z', class: 'cc-wall' }]], 'A house'), h('b', {}, String(r.from))));
  // moved by the game's own clock, so a pause really stops everybody
  const walk = (n, cls, ms) => { for (let i = 0; i < n; i++) { const p = h('span', { class: 'cc-p' }, person(k++)); field.append(p); const late = i * 34; const from = cls === 'in' ? -40 - late : 380 - late; const to = cls === 'in' ? 375 - late : 790 - late; const stop = t.every((_dt, total) => { const q = Math.min(1, total / ms); p.style.left = `${from + (to - from) * q}px`; if (q === 1) { stop(); p.remove(); } }); } };
  fill(box, field); t.say(r.from === 1 ? 'One person is inside.' : `${r.from} people are inside.`); t.after(1500, () => { field.querySelector('b').textContent = '?'; t.say(); });
  r.moves.forEach((m, i) => t.after(1700 + i * r.ms, () => { const ms = Math.min(1100, r.ms * 0.92); walk(m.in, 'in', ms); walk(m.out, 'out', ms); }));
  t.after(2000 + r.moves.length * r.ms, () => { const input = h('input', { type: 'text', inputmode: 'numeric', class: 'g-answer', autocomplete: 'off', 'aria-label': 'How many are inside?' }); const send = () => { const v = Number(input.value.trim()); if (!/^\d+$/.test(input.value.trim())) return; input.disabled = true; field.querySelector('b').textContent = String(r.answer); t.done(v === r.answer ? 1 : Math.abs(v - r.answer) === 1 ? 0.3 : 0, v === r.answer ? 'Correct.' : `${r.answer} ${r.answer === 1 ? 'is' : 'are'} inside.`, 1500); }; box.append(h('form', { class: 'row', onsubmit: (e) => { e.preventDefault(); send(); } }, h('span', {}, 'How many are inside?'), input, h('button', { class: 'btn primary', type: 'submit' }, 'OK'))); input.focus(); });
} });
export const start = game.start;
