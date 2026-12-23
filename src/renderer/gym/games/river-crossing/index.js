import { meta, generate, init, cross, solved } from './logic.js';
import { puzzleGame, scorePuzzle } from '../_engine/puzzle.js';
import { h } from '../../../ui/dom.js';

export { meta };
export const game = puzzleGame({
  meta, make: generate, init, solved, note: (p, s) => [h('b', {}, p.name), ` · ${s.trips} crossings · can be done in ${p.best}`],
  score: ({ p, s, d, solved: ok, seconds }) => scorePuzzle({ solved: ok, d, seconds, moves: s.trips, best: p.best }),
  draw: (p, s, act, { say }) => {
    const chip = (i) => h('button', { type: 'button', class: 'rc-who', disabled: s.at[i] !== s.boat, onclick: () => act({ ...s, on: s.on.includes(i) ? s.on.filter((x) => x !== i) : [...s.on, i] }) }, h('span', { 'aria-hidden': 'true' }, p.who[i][1]), p.who[i][0]);
    const bank = (side) => h('div', { class: 'rc-bank', role: 'group', 'aria-label': side ? 'Far bank' : 'Near bank' }, h('span', { class: 'muted small' }, side ? 'Far bank' : 'Near bank'), p.who.map((_, i) => (s.at[i] === side && !s.on.includes(i) ? chip(i) : null)));
    const go = () => { const r = cross(p, s); if (r.why) say(r.why, 'bad'); else act(r.state); };
    return h('div', { class: 'rc' }, bank(0), h('div', { class: `rc-water${s.boat ? ' far' : ''}` }, h('div', { class: 'rc-boat', role: 'group', 'aria-label': 'Boat' }, s.on.length ? s.on.map(chip) : h('span', { class: 'muted small' }, 'Empty boat')), h('button', { type: 'button', class: 'btn primary', onclick: go }, s.boat ? '← Cross back' : 'Cross →')), bank(1), h('ul', { class: 'rc-rules muted small' }, p.rules.map((r) => h('li', {}, r))));
  },
});
export const start = game.start;
