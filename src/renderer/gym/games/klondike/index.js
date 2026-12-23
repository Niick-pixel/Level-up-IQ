import { meta, generate, move, turn, won, open } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { card, slot, dragging, SUITS } from '../_engine/cards.js';
import { h } from '../../../ui/dom.js';

export { meta };
export const game = puzzleGame({
  meta, make: generate, init: (p) => p.start, solved: (p, s) => won(s), par: () => 420,
  note: (p, s) => `${s.home.reduce((a, b) => a + b, 0)} of 52 cards home · ${s.stock.length} in the stock.`,
  draw(p, s, act, { redraw, done }) {
    if (p.for !== s) { p.for = s; p.sel = null; } const go = (from, to) => { const t = move(s, from, to); p.sel = null; if (t) act(t); else redraw(); }; const home = (from) => { const t = move(s, from, 'h'); if (t) act(t); }; const deal = () => { if (!done) { p.sel = null; act(turn(s, p.by)); } };
    const click = (from, to) => { if (done) return; if (p.sel === null) { if (from) { p.sel = from; redraw(); } return; } if (p.sel === from) { const t = move(s, from, 'h') || s.cols.reduce((a, _, j) => a || move(s, from, `c${j}`), null); p.sel = null; if (t) act(t); else redraw(); return; } const t = to && move(s, p.sel, to); p.sel = null; if (t) act(t); else { if (from) p.sel = from; redraw(); } };
    const take = (from) => (from === 'w' ? s.waste.slice(-1) : from[0] === 'h' ? [(s.home[from[1]] - 1) * 4 + Number(from[1])] : s.cols[from[1]].up.slice(Number(from.slice(3)))); const longest = Math.max(...s.cols.map((c) => c.down.length * 0.45 + c.up.length)); const gap = Math.min(30, Math.floor(330 / Math.max(8, longest))); const small = Math.max(7, Math.round(gap * 0.45)); const shown = s.waste.slice(-Math.min(3, p.by));
    const wrap = h('div', { class: 'cdeck' }, h('div', { class: 'cd-top' }, h('div', { class: 'cd-place' }, s.stock.length ? h('button', { type: 'button', 'data-k': 'stock', class: 'pcard down', 'aria-label': `Stock: turn ${p.by} ${p.by === 1 ? 'card' : 'cards'}`, onclick: deal }) : slot('↻', { k: 'stock', label: 'Turn the waste over', onclick: deal })), h('div', { class: 'cd-place cd-waste', 'data-drag': s.waste.length ? 'w' : null }, shown.map((c, i) => { const last = i === shown.length - 1; const el = card(c, { k: last ? 'w' : `w${i}`, sel: last && p.sel === 'w', onclick: last ? () => click('w', null) : null, onsend: last ? () => home('w') : null }); el.style.left = `${i * 22}px`; return el; })), h('span', { class: 'cd-gap' }), s.home.map((n, q) => h('div', { class: 'cd-place', 'data-pile': 'h', 'data-drag': n ? `h${q}` : null }, n ? card((n - 1) * 4 + q, { k: `h${q}`, sel: p.sel === `h${q}`, onclick: () => click(`h${q}`, 'h') }) : slot(SUITS[q], { k: `h${q}`, label: `home of ${['spades', 'hearts', 'diamonds', 'clubs'][q]}`, onclick: () => click(null, 'h') })))),
      h('div', { class: 'cd-cols' }, s.cols.map((c, i) => h('div', { class: 'cd-col', 'data-pile': `c${i}`, style: { height: `${106 + c.down.length * small + Math.max(0, c.up.length - 1) * gap}px` } }, c.up.length ? [...c.down.map((x, k) => card(x, { y: k * small, down: true })), ...c.up.map((x, k) => { const el = card(x, { k: `c${i}:${k}`, y: c.down.length * small + k * gap, sel: p.sel === `c${i}:${k}`, onclick: () => click(`c${i}:${k}`, `c${i}`), onsend: () => home(`c${i}:${c.up.length - 1}`) }); el.dataset.drag = `c${i}:${k}`; return el; })] : slot('', { k: `c${i}`, label: `empty column ${i + 1}`, onclick: () => click(null, `c${i}`) })))));
    return done ? wrap : dragging(wrap, { take, drop: (from, pile) => { if (pile) go(from, pile[0] === 'h' ? 'h' : pile); else redraw(); } });
  },
  extra(p, s, act) { if (won(s) || !open(s)) return null; const all = () => { let t = s; for (let go = true; go;) { go = false; for (const f of ['w', ...t.cols.map((c, i) => `c${i}:${c.up.length - 1}`)]) { const n = f.endsWith('-1') ? null : move(t, f, 'h'); if (n) { t = n; go = true; break; } } } return t; }; return h('button', { type: 'button', class: 'btn primary', onclick: () => act(all()) }, 'Finish: send everything home'); },
});
export const start = game.start;
