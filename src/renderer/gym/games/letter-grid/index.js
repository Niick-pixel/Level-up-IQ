import { meta, generate, judge, points, missed, walk } from './logic.js';
import { wordHunt } from '../_engine/wordhunt.js';
import { loadDictionary, loadWordPack } from '../_engine/words.js';
import { h } from '../../../ui/dom.js';

export { meta };
const list = (x) => (typeof x === 'string' ? x.split(' ') : x);
export const load = async () => { const [sets, w] = await Promise.all([loadDictionary(), loadWordPack()]); return { sets, common: [...list(w.common3), ...list(w.common4), ...list(w.common5)] }; };
export const game = wordHunt({ meta, load, make: generate, judge, points, missed, draw: (p, word, add, path) => { const on = path.length ? path : (word && walk(p.grid, word)) || []; return h('div', { class: 'lgrid' }, p.grid.map((c, i) => h('button', { type: 'button', class: `lg-c${on.includes(i) ? ' on' : ''}`, disabled: path.includes(i), onclick: () => add(c, i) }, c.toUpperCase()))); } });
export const start = game.start;
