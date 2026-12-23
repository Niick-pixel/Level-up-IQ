import { meta, generate, move, won, goesHome } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { card, slot, dragging, SUITS } from '../_engine/cards.js';
import { h } from '../../../ui/dom.js';

export { meta };
const top = (s, i) => `c${i}:${s.cols[i].length - 1}`;
export const game = puzzleGame({
  meta, make: generate, init: (p) => p.start, solved: (p, s) => won(s), par: (p) => p.ranks * 32,
  note: (p, s) => `${s.home.reduce((a, b) => a + b, 0)} of ${p.ranks * 4} cards home.`,
  draw(p, s, act, { redraw, done }) {
    if (p.for !== s) { p.for = s; p.sel = null; } const go = (from, to) => { const t = move(s, from, to); p.sel = null; if (t) act(t); else redraw(); }; const home = (from) => { const t = move(s, from, 'h'); if (t) act(t); };
    // first click picks a card up, the second one says where; the same card twice sends it home or to a free place
    const click = (from, to) => { if (done) return; if (p.sel === null) { if (from && take(from)) { p.sel = from; redraw(); } return; } if (p.sel === from) { const k = s.free.indexOf(-1); const t = move(s, from, 'h') || (from[0] === 'c' && k >= 0 ? move(s, from, `f${k}`) : null); p.sel = null; if (t) act(t); else redraw(); return; } const t = move(s, p.sel, to); p.sel = null; if (t) act(t); else { if (from && take(from)) p.sel = from; redraw(); } };
    const take = (from) => { if (from[0] === 'f') return [s.free[from[1]]]; const c = s.cols[from[1]].slice(Number(from.slice(3))); const t = c.every((_, i) => !i || move({ ...s, free: [-1, -1, -1, -1], cols: s.cols.map((x, k) => (k === Number(from[1]) ? c : [])) }, `c${from[1]}:0`, `c${(Number(from[1]) + 1) % 8}`)); return t ? c : null; };
    const gap = Math.min(30, Math.floor(330 / Math.max(8, ...s.cols.map((c) => c.length - 1))));
    const wrap = h('div', { class: 'cdeck' }, h('div', { class: 'cd-top' }, s.free.map((c, i) => h('div', { class: 'cd-place', 'data-pile': `f${i}`, 'data-drag': c >= 0 ? `f${i}` : null }, c >= 0 ? card(c, { k: `f${i}`, sel: p.sel === `f${i}`, onclick: () => click(`f${i}`, `f${i}`), onsend: () => home(`f${i}`) }) : slot('', { k: `f${i}`, label: 'free place', onclick: () => click(null, `f${i}`) }))), h('span', { class: 'cd-gap' }), s.home.map((n, q) => h('div', { class: 'cd-place', 'data-pile': 'h' }, n ? card((n - 1) * 4 + q, { k: `h${q}`, onclick: () => click(null, 'h') }) : slot(SUITS[q], { k: `h${q}`, label: `home of ${['spades', 'hearts', 'diamonds', 'clubs'][q]}`, onclick: () => click(null, 'h') })))),
      h('div', { class: 'cd-cols' }, s.cols.map((col, i) => h('div', { class: 'cd-col', 'data-pile': `c${i}`, style: { height: `${106 + Math.max(0, col.length - 1) * gap}px` } }, col.length ? col.map((c, k) => { const el = card(c, { k: `c${i}:${k}`, y: k * gap, sel: p.sel === `c${i}:${k}`, onclick: () => click(`c${i}:${k}`, `c${i}`), onsend: () => home(top(s, i)) }); el.dataset.drag = `c${i}:${k}`; return el; }) : slot('', { k: `c${i}`, label: `empty column ${i + 1}`, onclick: () => click(null, `c${i}`) })))));
    return done ? wrap : dragging(wrap, { take, drop: (from, pile) => { if (pile) go(from, pile[0] === 'h' ? 'h' : pile); else redraw(); } });
  },
  extra(p, s, act) { const send = (t) => { for (let go = true; go;) { go = false; const low = Math.min(...t.home); for (const f of [...t.cols.flatMap((c, i) => (c.length ? [top(t, i)] : [])), ...t.free.flatMap((c, i) => (c >= 0 ? [`f${i}`] : []))]) { const c = f[0] === 'c' ? t.cols[f[1]].at(-1) : t.free[f[1]]; if (!goesHome(t, c) || Math.floor(c / 4) > low + 1) continue; t = move(t, f, 'h'); go = true; break; } } return t; }; const t = send(s); return h('button', { type: 'button', class: 'btn', disabled: t === s, onclick: () => act(t) }, 'Send home what is safe'); },
});
export const start = game.start;
