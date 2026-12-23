import { meta, generate, init, guess, misses, solved, lost } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { svg } from '../_engine/draw.js';
import { h } from '../../../ui/dom.js';

export { meta };
const flower = (n, all) => svg([200, 210], [['path', { d: 'M100 92Q108 150 98 206M100 160Q130 130 150 150Q130 172 100 164', class: 'fl-stem' }], ...Array.from({ length: n }, (_, i) => { const a = (i / all) * 360; return ['ellipse', { cx: 100, cy: 44, rx: 17, ry: 32, transform: `rotate(${a} 100 80)`, class: 'fl-petal' }]; }), ['circle', { cx: 100, cy: 80, r: 20, class: 'fl-eye' }]], `${n} petals left`, { width: 190, height: 200 });
export const game = puzzleGame({
  meta, make: generate, init, solved, lost: (p, s) => (lost(p, s) || s.shown ? `It was “${p.word}”.` : ''), once: true, keys: guess, answer: (p) => ({ tried: p.word, shown: true }), par: () => 45, won: (p, s) => { const m = misses(p, s); return m ? `Right, with ${p.petals - m} petals left.` : 'Right, and not a petal lost!'; }, score: ({ solved: ok, d, p, s }) => { const performance = ok ? 1 - (misses(p, s) / p.petals) * 0.5 : 0; return { score: Math.round(performance * 350 * (1 + d / 5)), accuracy: ok ? 1 : 0, performance }; },
  draw: (p, s, act) => h('div', { class: 'hm' }, flower(Math.max(0, p.petals - (s.shown ? p.petals : misses(p, s))), p.petals), h('div', {}, p.theme ? h('p', { class: 'muted' }, `Theme: ${p.theme}`) : null, h('div', { class: 'hm-word', role: 'img', 'aria-label': [...p.word].map((c) => (s.tried.includes(c) ? c : 'blank')).join(' ') }, [...p.word].map((c) => h('span', {}, s.tried.includes(c) ? c.toUpperCase() : ''))), h('div', { class: 'hm-keys' }, [...'abcdefghijklmnopqrstuvwxyz'].map((c) => h('button', { type: 'button', class: s.tried.includes(c) ? (p.word.includes(c) ? 'in' : 'out') : '', disabled: s.tried.includes(c), onclick: () => act(guess(p, s, c)) }, c.toUpperCase()))))),
});
export const start = game.start;
