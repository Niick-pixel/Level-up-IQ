import { meta, TRIES, generate, init, toggle, group, solved, lost } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { h } from '../../../ui/dom.js';

export { meta };
export const game = puzzleGame({
  meta, make: generate, init, solved, once: true, lost: (p, s) => (lost(p, s) || s.shown ? 'These were the groups.' : ''), answer: () => ({ pick: [], done: [0, 1, 2, 3], slips: 0, last: '', shown: true }), score: ({ solved: ok, d, s }) => { const performance = ok ? 1 - s.slips * 0.15 : 0; return { score: Math.round(performance * 400 * (1 + d / 5)), accuracy: ok ? 1 : 0, performance }; },
  note: (p, s) => (s.last || `${TRIES - s.slips} wrong tries left`),
  draw: (p, s, act) => h('div', { class: 'wg' }, s.done.map((g) => h('div', { class: 'wg-done', style: { '--tone': ['#56b4e9', '#e69f00', '#3fbf95', '#cc79a7'][g] } }, h('b', {}, p.groups[g].name), h('span', {}, p.groups[g].words.join(', ')))), h('div', { class: 'wg-grid' }, p.words.filter((w) => !s.done.some((g) => p.groups[g].words.includes(w))).map((w) => h('button', { type: 'button', class: 'wg-w', 'aria-pressed': String(s.pick.includes(w)), onclick: () => act(toggle(p, s, w)) }, w)))),
  extra: (p, s, act) => (solved(p, s) ? null : h('button', { type: 'button', class: 'btn primary', disabled: s.pick.length < 4, onclick: () => act(group(p, s)) }, 'Group')),
});
export const start = game.start;
