import { meta, makeQuestions } from './logic.js';
import { quizGame } from '../_engine/quiz.js';
import { svg } from '../_engine/draw.js';

export { meta };
const r = (m) => Math.max(0.5, 2.3 - m * 0.36);
export const game = quizGame({ meta, makeQuestions, render: (q) => svg([100, 100], [['rect', { x: 0, y: 0, width: 100, height: 100, rx: 4, class: 'sky' }], ['g', { class: q.looks.lines ? 'sky-l' : 'sky-l later' }], ...q.sky.joins.map(([a, b]) => ['path', { d: `M${q.sky.stars[a][0]} ${q.sky.stars[a][1]}L${q.sky.stars[b][0]} ${q.sky.stars[b][1]}`, class: `sky-l${q.looks.lines ? '' : ' later'}` }]), ...(q.looks.rest ? q.sky.rest : []).map(([x, y, m]) => ['circle', { cx: x, cy: y, r: r(m), class: 'star' }]), ...q.sky.stars.map(([x, y, m]) => ['circle', { cx: x, cy: y, r: r(m), class: 'star' }])], 'A pattern of stars', { width: 340, height: 340 }) });
export const start = game.start;
