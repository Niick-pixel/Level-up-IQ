import { meta, makeRounds, grade } from './logic.js';
import { roundsGame } from '../_engine/rounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
export const game = roundsGame({ meta, makeRounds, play(box, r, t) {
  const got = []; const stage = h('div', { class: 'os-stage', 'aria-live': 'polite' });
  const ask = () => { const row = h('div', { class: 'os-row' }); const pool = h('div', { class: 'os-row' }); const draw = () => { fill(row, r.list.map((_, i) => h('button', { type: 'button', class: 'ob', disabled: got[i] === undefined, 'aria-label': got[i] ? `${i + 1}: ${got[i]}, take back` : `Place ${i + 1}, empty`, onclick: () => { got.splice(i, 1); draw(); } }, got[i] ? h('span', {}, got[i]) : h('small', {}, String(i + 1))))); fill(pool, r.mixed.filter((x) => !got.includes(x)).map((x) => h('button', { type: 'button', class: 'ob', 'aria-label': x, onclick: () => { got.push(x); draw(); if (got.length === r.list.length) end(); } }, h('span', {}, x)))); };
    const end = () => { const g = grade(r.list, got); [...row.children].forEach((b, i) => { b.disabled = true; b.classList.add(got[i] === r.list[i] ? 'right' : 'wrong'); }); fill(pool, h('p', { class: 'muted' }, 'It was: ', r.list.join(' '))); t.done(g, g === 1 ? 'Correct.' : 'Not quite.', g === 1 ? 1000 : 2600); }; draw(); fill(box, row, h('p', {}, 'Click them in the order you saw them.'), pool); };
  fill(box, stage); r.list.forEach((x, i) => t.after(500 + i * r.ms, () => { stage.textContent = x; t.after(r.ms * 0.82, () => { if (stage.textContent === x) stage.textContent = ''; }); })); t.after(700 + r.list.length * r.ms, ask);
} });
export const start = game.start;
