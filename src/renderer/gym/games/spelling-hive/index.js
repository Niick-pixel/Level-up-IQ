import { meta, generate, judge, points, missed } from './logic.js';
import { wordHunt } from '../_engine/wordhunt.js';
import { loadDictionary, loadWordPack } from '../_engine/words.js';
import { h } from '../../../ui/dom.js';

export { meta };
const list = (x) => (typeof x === 'string' ? x.split(' ') : x);
export const load = async () => { const [d, w] = await Promise.all([loadDictionary(), loadWordPack()]); return { words: [4, 5, 6, 7, 8, 9].flatMap((n) => [...d[n]]), common: new Set([...list(w.common4), ...list(w.common5)]) }; };
const AT = [[1, 0], [0, 1], [2, 1], [0, 3], [2, 3], [1, 4]];
export const game = wordHunt({ meta, load, make: generate, judge, points, missed,
  tools: (p, show) => h('button', { type: 'button', class: 'btn', onclick: () => { p.outer.push(...p.outer.splice(0, 2)); show(); } }, 'Shuffle'),
  draw: (p, _w, add) => h('div', { class: 'hive' }, [[p.mid, [1, 2]], ...p.outer.map((c, i) => [c, AT[i]])].map(([c, [x, y]], i) => h('button', { type: 'button', class: `hive-c${i ? '' : ' mid'}`, style: { left: `${x * 88}px`, top: `${y * 51}px` }, onclick: () => add(c, i) }, c.toUpperCase()))) });
export const start = game.start;
