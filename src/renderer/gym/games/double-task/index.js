import { meta, makeRounds, roll, isVowel, grade } from './logic.js';
import { roundsGame } from '../_engine/rounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
export const game = roundsGame({ meta, makeRounds, play(box, r, t) {
  let b = { x: 0, v: 0 }; let inside = 0; let hits = 0; let wrong = 0; let cur = -1; let used = true; const down = { l: false, r: false }; const ball = h('i', { class: 'dt-ball' }); const letter = h('div', { class: 'dt-letter', 'aria-live': 'off' }); const total = r.letters.filter(isVowel).length;
  const say = () => { if (used || cur < 0) { wrong++; t.say('Not a vowel.', 'bad'); return; } used = true; if (isVowel(r.letters[cur])) { hits++; t.say('Yes.', 'ok'); } else { wrong++; t.say('Not a vowel.', 'bad'); } };
  const side = (k, label) => h('button', { type: 'button', class: 'btn', onpointerdown: () => { down[k] = true; }, onpointerup: () => { down[k] = false; }, onpointerleave: () => { down[k] = false; } }, label);
  const field = h('div', { class: 'dt-field', tabindex: '0', 'aria-label': 'Plate with a ball', onkeyup: (e) => { if (e.key === 'ArrowLeft') down.l = false; if (e.key === 'ArrowRight') down.r = false; }, onblur: () => { down.l = false; down.r = false; } }, h('div', { class: 'dt-bar' }, h('span', { style: { left: `${50 - r.zone * 50}%`, width: `${r.zone * 100}%` } }), ball));
  fill(box, letter, field, h('div', { class: 'row trial-keys' }, side('l', '←'), h('button', { type: 'button', class: 'btn', onpointerdown: (e) => { e.preventDefault(); say(); } }, 'Vowel! (Space)'), side('r', '→'))); field.focus();
  t.key((e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); down.l = true; } else if (e.key === 'ArrowRight') { e.preventDefault(); down.r = true; } else if (e.key === ' ') { e.preventDefault(); if (!e.repeat) say(); } });
  r.letters.forEach((c, i) => t.after(1200 + i * r.every, () => { cur = i; used = false; letter.textContent = c; t.after(r.shown, () => { if (cur === i) letter.textContent = ''; }); }));
  t.every((dt, now) => { b = roll(b, dt, (down.r ? 1 : 0) - (down.l ? 1 : 0), now < 900 ? 0 : r.wind[Math.floor(now / 2000) % r.wind.length], r.push); ball.style.left = `${50 + b.x * 47}%`; const ok = Math.abs(b.x) <= r.zone; ball.classList.toggle('out', !ok); if (ok) inside += dt; if (now >= r.ms) t.done(grade(inside / now, hits, wrong, total), `On the bright part ${Math.round((inside / now) * 100)} % of the time · ${hits} of ${total} vowels.`, 2600); });
} });
export const start = game.start;
