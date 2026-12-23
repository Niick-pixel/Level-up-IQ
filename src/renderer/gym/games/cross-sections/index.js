import { meta, SOLIDS, makeQuestions, view } from './logic.js';
import { quizGame } from '../_engine/quiz.js';
import { svg } from '../_engine/draw.js';

export { meta };
const r1 = (n) => Math.round(n * 10) / 10; const at = (p) => { const [x, y] = view(p); return [r1(150 + x * 72), r1(125 + y * 72)]; };
const flat = (f, label) => { const xs = f.map((p) => p[0]); const ys = f.map((p) => p[1]); const k = 72 / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); const mx = (Math.max(...xs) + Math.min(...xs)) / 2; const my = (Math.max(...ys) + Math.min(...ys)) / 2; return svg([96, 96], [['path', { d: `M${f.map(([x, y]) => [r1(48 + (x - mx) * k), r1(48 + (y - my) * k)].join(' ')).join('L')}Z`, class: 'pf-sheet' }]], label); };
export const game = quizGame({ meta, makeQuestions, render: (q) => svg([300, 250], [...SOLIDS[q.solid].e.map(([a, b]) => ['path', { d: `M${at(SOLIDS[q.solid].v[a])}L${at(SOLIDS[q.solid].v[b])}`, class: 'ln' }]), ...q.points.map((p) => ['circle', { cx: at(p)[0], cy: at(p)[1], r: 6, class: 'pf-hole' }])], SOLIDS[q.solid].name), renderOption: (q, k) => flat(q.shapes[k], q.options[k]) });
export const start = game.start;
