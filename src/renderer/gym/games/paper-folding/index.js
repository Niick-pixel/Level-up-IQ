import { meta, N, makeQuestions } from './logic.js';
import { quizGame } from '../_engine/quiz.js';
import { svg } from '../_engine/draw.js';
import { h } from '../../../ui/dom.js';

export { meta };
const U = 24; const frame = ['rect', { x: 2, y: 2, width: N * U, height: N * U, class: 'pf-ghost' }]; const dot = (x, y) => ['circle', { cx: 2 + (x + 0.5) * U, cy: 2 + (y + 0.5) * U, r: 6, class: 'pf-hole' }]; const box = ([a, b, c, e]) => ['rect', { x: 2 + a * U, y: 2 + b * U, width: (c - a) * U, height: (e - b) * U, class: 'pf-sheet' }]; const S = N * U + 4;
export const game = quizGame({
  meta, makeQuestions, render: (q) => h('div', { class: 'pf-steps' }, q.steps.map((b, i) => [i ? h('span', { 'aria-hidden': 'true' }, '→') : null, svg([S, S], [frame, box(b)], i ? `After fold ${i}` : 'The sheet')]), h('span', { 'aria-hidden': 'true' }, '→'), svg([S, S], [frame, box(q.steps.at(-1)), ...q.spots.map(([x, y]) => dot(x, y))], 'Punched')),
  renderOption: (q, k) => svg([S, S], [box([0, 0, N, N]), ...q.sheets[k].map((i) => dot(i % N, Math.floor(i / N)))], `Holes at ${q.sheets[k].map((i) => `row ${Math.floor(i / N) + 1} column ${(i % N) + 1}`).join(', ')}`),
});
export const start = game.start;
