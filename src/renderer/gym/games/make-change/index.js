import { meta, generate, init, add, total, money, solved } from './logic.js';
import { puzzleGame, scorePuzzle } from '../_engine/puzzle.js';
import { h } from '../../../ui/dom.js';

export { meta };
export const game = puzzleGame({
  meta, make: generate, init, solved, note: (p, s) => `${Math.min(s.at + 1, p.rounds.length)} of ${p.rounds.length} · ${s.used} pieces so far, ${p.best} is the fewest for all`,
  score: ({ p, s, d, solved: ok, seconds }) => scorePuzzle({ solved: ok, d, seconds, moves: s.used, best: p.best }),
  draw: (p, s, act, { say }) => { const r = p.rounds[Math.min(s.at, p.rounds.length - 1)]; const piece = (c, fn, label) => h('button', { type: 'button', class: `coin${c >= 100 ? ' bill' : ''}`, 'aria-label': `${label} ${money(c)}`, onclick: fn }, money(c));
    return h('div', { class: 'till' }, h('h3', { class: 'quiz-prompt' }, `It costs ${money(r.price)}. They pay with ${money(r.paid)}.`), h('div', { class: 'till-hand' }, s.hand.length ? s.hand.map((c, i) => piece(c, () => act({ ...s, hand: s.hand.filter((_, k) => k !== i) }), 'Take back')) : h('span', { class: 'muted' }, 'Your hand is empty')), h('p', { class: 'muted' }, `In your hand: ${money(total(s)) }`), h('div', { class: 'till-row' }, r.coins.map((c) => piece(c, () => { const n = add(p, s, c); if (n) act(n); else say('That is more than you owe them.', 'bad'); }, 'Give')))); },
});
export const start = game.start;
