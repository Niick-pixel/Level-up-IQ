import { meta, makeQuestions, box } from './logic.js';
import { quizGame } from '../_engine/quiz.js';
import { loadPack } from '../_engine/common.js';
import { svg } from '../_engine/draw.js';

export { meta };
const load = async () => { const [m, c] = await Promise.all([loadPack('world-map'), loadPack('countries')]); return { shapes: m.countries, info: c.countries }; };
export const game = quizGame({ meta, load, makeQuestions, render: (q) => { const [x, y, w, hh] = box(q.d); const s = Math.max(w, hh); const el = svg([300, 300], [['path', { d: q.d, class: 'land', 'stroke-width': s / 260 }]], 'The outline of a country', { width: 300, height: 300 }); el.setAttribute('viewBox', `${x + w / 2 - s * 0.53} ${y + hh / 2 - s * 0.53} ${s * 1.06} ${s * 1.06}`); return el; } });
export const start = game.start;
