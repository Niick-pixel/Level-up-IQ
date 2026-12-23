import { meta, makeRounds, grade } from './logic.js';
import { roundsGame } from '../_engine/rounds.js';
import { pitch } from '../../../ui/sounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
export const game = roundsGame({ meta, makeRounds, play(box, r, t) {
  let open = false; let now = 0; const taps = []; const n = r.gaps.length + 1; const flash = (f) => { if (t.sound) pitch(f, 0.12, 0.22); pad.classList.add('hit'); t.after(95, () => pad.classList.remove('hit')); };
  const tap = () => { if (!open) return; taps.push(now); flash(520); dots.children[taps.length - 1].classList.add('on'); if (taps.length === n) { open = false; const g = grade(r.gaps, taps, r.room); const a = r.gaps.reduce((x, y) => x + y, 0); const b = taps.at(-1) - taps[0]; const line = (list, sum) => h('div', { class: 'rt-line' }, list.map((x) => h('i', { style: { width: `${(x / sum) * 100}%` } }))); fill(lines, line(r.gaps, a), line(taps.slice(1).map((x, i) => x - taps[i]), b)); t.done(g, g === 1 ? 'Spot on.' : g > 0.5 ? 'Close. Above: the rhythm. Below: yours.' : 'Above: the rhythm. Below: yours.', 2000); } };
  const pad = h('button', { type: 'button', class: 'rt-pad', 'aria-label': 'Tap', onpointerdown: (e) => { e.preventDefault(); tap(); } }); const dots = h('div', { class: 'rt-dots' }, Array.from({ length: n }, () => h('i'))); const lines = h('div', { class: 'rt-lines' }); fill(box, pad, dots, lines); t.every((_dt, total) => { now = total; }); t.key((e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) tap(); } });
  const play = () => { t.say('Listen.'); let at = 500; [0, ...r.gaps].forEach((g) => { at += g * r.unit; t.after(at, () => flash(390)); }); t.after(at + 450, () => { open = true; t.say(`Now you: ${n} taps.`); }); }; play();
} });
export const start = game.start;
