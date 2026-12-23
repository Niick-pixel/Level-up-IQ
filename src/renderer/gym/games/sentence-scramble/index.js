import { meta, makeRounds, grade } from './logic.js';
import { roundsGame } from '../_engine/rounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
export const game = roundsGame({ meta, makeRounds, play(box, r, t) {
  const got = []; let open = true; const line = h('div', { class: 'sc-line', 'aria-live': 'polite' }); const pool = h('div', { class: 'sc-pool' }); const ok = h('button', { type: 'button', class: 'btn primary', onclick: () => end() }, 'Done');
  const draw = () => { fill(line, got.map((i, k) => h('button', { type: 'button', class: 'chip', 'aria-label': `${r.words[i]}, take back`, onclick: () => { if (!open) return; got.splice(k, 1); draw(); } }, r.words[i]))); fill(pool, r.mixed.filter((i) => !got.includes(i)).map((i) => h('button', { type: 'button', class: 'chip', onclick: () => { if (!open) return; got.push(i); draw(); if (got.length === r.words.length) ok.focus(); } }, r.words[i]))); ok.disabled = got.length < r.words.length; };
  const end = () => { if (!open || got.length < r.words.length) return; open = false; const g = grade(r.ways, got.map((i) => r.words[i]).join(' ')); if (g < 1) fill(pool, h('p', {}, r.ways[0])); t.done(g, g === 1 ? 'Correct.' : 'It was:', g === 1 ? 900 : 3200); }; draw(); fill(box, line, pool, ok);
} });
export const start = game.start;
