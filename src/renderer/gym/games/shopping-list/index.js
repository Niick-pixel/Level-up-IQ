import { meta, makeRounds, grade } from './logic.js';
import { roundsGame, study } from '../_engine/rounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
export const game = roundsGame({
  meta, makeRounds, play(box, r, t) {
    const basket = new Set();
    const shop = () => { const count = h('p', { 'aria-live': 'polite' }, `0 of ${r.list.length} in the basket`); const items = r.shelf.map((x) => h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onclick: (e) => { if (basket.has(x)) basket.delete(x); else if (basket.size < r.list.length) basket.add(x); e.currentTarget.setAttribute('aria-pressed', String(basket.has(x))); count.textContent = `${basket.size} of ${r.list.length} in the basket`; } }, x));
      fill(box, h('h3', { class: 'quiz-prompt' }, 'What was on the list?'), h('div', { class: 'sl-shelf' }, items), count, h('button', { type: 'button', class: 'btn primary', onclick: () => { items.forEach((b, i) => { b.disabled = true; const x = r.shelf[i]; b.classList.add(r.list.includes(x) ? 'good' : basket.has(x) ? 'wrong' : 'no'); }); const g = grade(r.list, [...basket]); const miss = r.list.filter((x) => !basket.has(x)); t.done(g, miss.length ? `Forgotten: ${miss.join(', ')}.` : 'Everything!', 2600); } }, 'Pay')); };
    fill(box, h('ul', { class: 'sl-list' }, r.list.map((x) => h('li', {}, x))), study(t, r.ms, shop));
  },
});
export const start = game.start;
