import { meta, generate } from './logic.js';
import { fillGame } from '../_engine/fill.js';
import { h } from '../../../ui/dom.js';

export { meta };
export const game = fillGame({
  meta, make: generate, par: (p) => p.v.length * 9,
  view(p, field) { let i = 0; return h('div', { class: 'pyramid' }, Array.from({ length: p.rows }, (_, r) => h('div', { class: 'py-row' }, Array.from({ length: r + 1 }, () => { const k = i++; return p.known.includes(k) ? h('span', { class: 'brick given' }, String(p.v[k])) : field(k, { cls: 'brick', answer: p.v[k], label: `Row ${r + 1}` }); })))); },
});
export const start = game.start;
