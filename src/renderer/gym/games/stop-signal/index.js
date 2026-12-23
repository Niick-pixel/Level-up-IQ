import { meta, makeRounds, nextDelay, perform } from './logic.js';
import { roundsGame } from '../_engine/rounds.js';
import { buzz } from '../../../ui/sounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
let played = []; // the rounds of the game on screen, for the moving delay
export const game = roundsGame({ meta, makeRounds: (rng, d) => { played = makeRounds(rng, d); return played; }, score: (got, d) => { const p = perform(played, got); return { score: Math.round(p.performance * 600 * (1 + d / 5)), accuracy: got.filter(Boolean).length / got.length, performance: p.performance }; }, play(box, r, t) {
  const sign = h('div', { class: 'ss-sign' }, '+'); let live = false;
  const press = (right) => { if (!live) return; live = false; if (r.stop) t.done(0, 'That was a stop.', 500); else t.done(right === r.right ? 1 : 0, right === r.right ? '' : 'Other way.', 260); };
  const b = (right) => h('button', { type: 'button', class: 'btn', onclick: () => press(right) }, right ? 'Right →' : '← Left');
  fill(box, sign, h('div', { class: 'row trial-keys' }, b(false), b(true))); t.key((e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); if (!e.repeat) press(e.key === 'ArrowRight'); } });
  t.after(r.wait, () => { live = true; sign.textContent = r.right ? '→' : '←'; if (r.stop) t.after(nextDelay(played, t.results, r.first), () => { sign.classList.add('stop'); if (t.sound) buzz(); }); t.after(r.limit, () => { live = false; t.done(r.stop ? 1 : 0, r.stop ? 'Well stopped.' : 'Too slow.', 450); }); });
} });
export const start = game.start;
