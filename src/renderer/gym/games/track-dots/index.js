import { meta, makeRounds, step, W, H, R } from './logic.js';
import { roundsGame } from '../_engine/rounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
export const game = roundsGame({ meta, makeRounds, play(box, r, t) {
  let dots = r.dots; let open = false; const pick = new Set(); const els = dots.map((_, i) => h('button', { type: 'button', class: 'td', tabindex: '-1', 'aria-label': `Dot ${i + 1}`, style: { width: `${R * 2}px`, height: `${R * 2}px` }, onclick: () => { if (!open || pick.has(i)) return; pick.add(i); els[i].classList.add('mine'); if (pick.size === r.mine) end(); } }));
  const draw = () => dots.forEach((o, i) => { els[i].style.transform = `translate(${o.x - R}px, ${o.y - R}px)`; }); const mine = (i) => i < r.mine;
  const end = () => { open = false; const ok = [...pick].filter(mine).length; els.forEach((e, i) => { e.classList.toggle('mine', mine(i)); if (pick.has(i) && !mine(i)) e.classList.add('wrong'); }); t.done(ok / r.mine, `${ok} of ${r.mine}.`, 1500); };
  fill(box, h('div', { class: 'td-field', style: { width: `${W}px`, height: `${H}px` } }, els)); draw(); els.forEach((e, i) => e.classList.toggle('mine', mine(i))); t.say(`These ${r.mine} are yours.`);
  t.after(1900, () => { els.forEach((e) => e.classList.remove('mine')); t.say('Follow them.'); const stop = t.every((dt, total) => { let left = dt; while (left > 0) { dots = step(dots, Math.min(12, left)); left -= 12; } draw(); if (total >= r.ms) { stop(); open = true; els.forEach((e) => e.removeAttribute('tabindex')); t.say(`Click your ${r.mine} dots.`); } }); });
} });
export const start = game.start;
