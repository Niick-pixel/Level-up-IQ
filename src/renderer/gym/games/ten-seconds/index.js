import { meta, makeRounds, credit } from './logic.js';
import { roundsGame } from '../_engine/rounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
export const game = roundsGame({ meta, makeRounds, play(box, r, t) {
  let ms = -1; const face = h('div', { class: 'ten-face' }, `${r.sec} s`); const go = () => { if (ms < 0) { ms = 0; b.textContent = 'Stop (Space)'; face.textContent = r.seen ? '0.0' : '…'; face.classList.add('on'); let k = 0; let next = r.noise ? r.noise[0] : Infinity; t.every((dt) => { ms += dt; if (r.seen) face.textContent = ms < r.seen * 1000 ? (ms / 1000).toFixed(1) : '…'; if (ms > next) { face.classList.toggle('blink'); k = (k + 1) % r.noise.length; next = ms + r.noise[k]; } if (ms > r.sec * 2500) go(); }); return; } const c = credit(ms, r.sec, r.room); face.classList.remove('on', 'blink'); face.textContent = `${(ms / 1000).toFixed(2)} s`; const off = ms / 1000 - r.sec; b.disabled = true; t.done(c, `${Math.abs(off).toFixed(2)} s too ${off < 0 ? 'early' : 'late'}.`, 1800); };
  const b = h('button', { type: 'button', class: 'btn primary', onclick: go }, 'Start (Space)'); fill(box, h('h3', { class: 'quiz-prompt' }, `Stop after exactly ${r.sec} seconds.`), face, b); t.key((e) => { if (e.key === ' ' && !e.repeat) { e.preventDefault(); if (!b.disabled) go(); } }); b.addEventListener('keyup', (e) => { if (e.key === ' ') e.preventDefault(); });
} });
export const start = game.start;
