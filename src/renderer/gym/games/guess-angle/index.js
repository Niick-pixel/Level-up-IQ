import { meta, makeItems, shape } from './logic.js';
import { inputGame } from '../_engine/input.js';
import { svg } from '../_engine/draw.js';

export { meta };
export const game = inputGame({ meta, makeItems, render: (q) => { const s = shape(q); return svg([300, 220], [['path', { d: s.arms, class: 'ln thick' }], ['path', { d: s.arc, class: 'ln accent' }]], 'An angle'); } });
export const start = game.start;
