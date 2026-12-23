import { meta, makeQuestions } from './logic.js';
import { quizGame } from '../_engine/quiz.js';
import { svg } from '../_engine/draw.js';

export { meta };
const draw = (net, marks, u, label) => { const w = Math.max(...net.map((c) => c[0])) + 1; const h = Math.max(...net.map((c) => c[1])) + 1; return svg([w * u + 4, h * u + 4], net.flatMap(([x, y], i) => [['rect', { x: 2 + x * u, y: 2 + y * u, width: u, height: u, class: 'pf-sheet' }], marks ? ['text', { x: 2 + (x + 0.5) * u, y: 2 + (y + 0.5) * u, 'text-anchor': 'middle', 'dominant-baseline': 'central', style: `font-size:${u * 0.55}px` }, marks[i]] : null]), label); };
export const game = quizGame({ meta, makeQuestions, render: (q) => (q.net ? draw(q.net, q.marks, 54, `A net with the marks ${q.marks.join(' ')}`) : null), renderOption: (q, k) => (q.nets ? draw(q.nets[k], null, 24, `Pattern ${k + 1}`) : q.options[k]) });
export const start = game.start;
