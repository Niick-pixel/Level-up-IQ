// Fill a shape with pieces: tangram, pentominoes, block fit. Shapes are sets of atoms, so "does it fit"
// is exact: an atom is a unit square "x,y", or for tangrams a quarter of one "x,y,q" (q: 0 top, 1 right,
// 2 bottom, 3 left, cut along both diagonals). Any arrangement that covers the shape counts.
//   make(rng, d) → { target: atoms[], pieces: atoms[][], turn: bool, flip: bool, answer: placements }
import { h } from '../../../ui/dom.js';
import { node } from './draw.js';
import { puzzleGame, TONES } from './puzzle.js';

const read = (a) => a.split(',').map(Number);
const quarterTurn = ([x, y, q]) => (q === undefined ? [-y - 1, x] : [-y - 1, x, (q + 1) % 4]);
const mirror = ([x, y, q]) => (q === undefined ? [-x - 1, y] : [-x - 1, y, q === 1 ? 3 : q === 3 ? 1 : q]);
export const shift = (list, dx, dy) => list.map((a) => { const [x, y, q] = read(a); return q === undefined ? `${x + dx},${y + dy}` : `${x + dx},${y + dy},${q}`; });
/** Moves a shape so that its top left corner is 0,0. */
export const home = (list) => { const p = list.map(read); return shift(list, -Math.min(...p.map((a) => a[0])), -Math.min(...p.map((a) => a[1]))); };
export function turned(list, rot = 0, flip = false) { let p = list.map(read); if (flip) p = p.map(mirror); for (let k = 0; k < rot % 4; k++) p = p.map(quarterTurn); return home(p.map((a) => a.join())); }
export const size = (list) => { const p = list.map(read); return [Math.max(...p.map((a) => a[0])) + 1, Math.max(...p.map((a) => a[1])) + 1]; };
/** state: { at: [{ x, y, rot, flip } | null], sel } */
export const cellsOf = (p, s, i) => { const a = s.at[i]; return shift(turned(p.pieces[i], a.rot, a.flip), a.x, a.y); };
export function solved(p, s) { if (s.at.some((a) => !a.on)) return false; const all = s.at.flatMap((_, i) => cellsOf(p, s, i)); const want = new Set(p.target); return all.length === want.size && new Set(all).size === all.length && all.every((a) => want.has(a)); }
export const init = (p) => ({ at: p.pieces.map((_, i) => ({ x: 0, y: 0, on: false, ...(p.pose?.[i] || { rot: 0, flip: false }) })), sel: -1 });
export const answerState = (p) => ({ at: p.answer.map((a) => ({ rot: 0, flip: false, ...a, on: true })), sel: -1 });

const outline = (a, u) => { const [x, y, q] = read(a); const c = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]; const pts = q === undefined ? c : [c[q], c[(q + 1) % 4], [x + 0.5, y + 0.5]]; return `M${pts.map((v) => v.map((n) => Math.round(n * u * 10) / 10).join(' ')).join('L')}Z`; };
export const path = (list, u) => list.map((a) => outline(a, u)).join('');

export function piecesGame({ meta, make, par, hint = 'Drag a piece onto the shape.' }) {
  return puzzleGame({
    meta, make, init, solved, answer: answerState, par,
    note: (p) => `${hint}${p.turn ? ' R or right click turns it' : ''}${p.flip ? ', F flips it' : ''}`,
    key: (p, s, dir) => { if (s.sel < 0) return null; const v = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir]; return edit(s, s.sel, (a) => (a.on ? { ...a, x: a.x + v[0], y: a.y + v[1] } : { ...a, on: true })); },
    draw(p, s, act) {
      const [tw, th] = size(p.target); const u = Math.min(64, Math.floor(420 / Math.max(tw, th))); const pad = 1; const W = (tw + pad * 2) * u; const H = (th + pad * 2) * u; const taken = new Map(); s.at.forEach((a, i) => { if (a.on) cellsOf(p, s, i).forEach((c) => taken.set(c, (taken.get(c) || 0) + 1)); });
      const board = node('svg', { viewBox: `${-pad * u} ${-pad * u} ${W} ${H}`, width: W, height: H, class: 'pc-board', role: 'img', 'aria-label': 'The shape to fill' }); board.append(node('path', { d: path(p.target, u), class: `pc-target${p.target[0].split(',').length > 2 ? ' plain' : ''}` }));
      const turn = (i, what) => act(edit(s, i, (a) => (what === 'flip' ? { ...a, flip: !a.flip } : { ...a, rot: (a.rot + 1) % 4 }), i));
      const shape = (i, k) => { const list = turned(p.pieces[i], s.at[i].rot, s.at[i].flip); const g = node('path', { d: path(list, k), class: `pc${s.sel === i ? ' sel' : ''}`, style: `--tone:${TONES[i % TONES.length]}` }); return g; };
      const grab = (e, i) => {
        if (e.button) return; e.preventDefault(); const rect = board.getBoundingClientRect(); const z = rect.width / W; const list = turned(p.pieces[i], s.at[i].rot, s.at[i].flip); const [w, hh] = size(list); const a = s.at[i]; const start = [e.clientX, e.clientY];
        const box = e.currentTarget.getBoundingClientRect(); const off = a.on ? [(e.clientX - rect.left) / z / u - pad - a.x, (e.clientY - rect.top) / z / u - pad - a.y] : [((e.clientX - box.left) / box.width) * w, ((e.clientY - box.top) / box.height) * hh];
        const ghost = node('svg', { class: 'pc-ghost', width: w * u * z, height: hh * u * z, viewBox: `0 0 ${w * u} ${hh * u}` }); ghost.append(shape(i, u)); let on = false; const put = (ev) => { ghost.style.left = `${ev.clientX - off[0] * u * z}px`; ghost.style.top = `${ev.clientY - off[1] * u * z}px`; };
        const move = (ev) => { if (!on && Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) > 4) { on = true; document.body.append(ghost); } if (on) put(ev); };
        const drop = (ev) => { stop(); if (!on) { act({ ...s, sel: s.sel === i ? -1 : i }); return; } const x = Math.round((ev.clientX - rect.left) / z / u - pad - off[0]); const y = Math.round((ev.clientY - rect.top) / z / u - pad - off[1]); const inside = x > -w && y > -hh && x < tw && y < th; act(edit(s, i, (q) => (inside ? { ...q, x, y, on: true } : { ...q, on: false }), i)); };
        const stop = () => { ghost.remove(); document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', drop); document.removeEventListener('pointercancel', stop); };
        document.addEventListener('pointermove', move); document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', stop);
      };
      const menu = (e, i) => { e.preventDefault(); if (p.turn) turn(i, 'turn'); };
      s.at.forEach((a, i) => { if (!a.on) return; const g = node('g', { transform: `translate(${a.x * u} ${a.y * u})`, class: 'pc-on', onpointerdown: (e) => grab(e, i), oncontextmenu: (e) => menu(e, i) }); g.append(shape(i, u)); board.append(g); });
      const over = [...taken].filter(([c, n]) => n > 1 || !p.target.includes(c)).map(([c]) => c); if (over.length) board.append(node('path', { d: path(over, u), class: 'pc-over' }));
      const k = Math.min(u * 0.6, 30); const tray = h('div', { class: 'pc-tray' }, s.at.map((a, i) => { if (a.on) return null; const [w, hh] = size(turned(p.pieces[i], a.rot, a.flip)); const v = node('svg', { width: w * k + 4, height: hh * k + 4, viewBox: `-2 -2 ${w * k + 4} ${hh * k + 4}` }); v.append(shape(i, k)); return h('button', { type: 'button', class: `pc-slot${s.sel === i ? ' sel' : ''}`, 'aria-label': `Piece ${i + 1}${s.sel === i ? ', chosen' : ''}`, 'aria-pressed': String(s.sel === i), onpointerdown: (e) => grab(e, i), oncontextmenu: (e) => menu(e, i), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); act({ ...s, sel: i }); } } }, v); }));
      const b = (label, fn, off) => h('button', { type: 'button', class: 'btn small', disabled: off || s.sel < 0, onclick: fn }, label);
      return h('div', { class: 'pc-wrap' }, board, h('div', { class: 'pc-side' }, tray, h('div', { class: 'row' }, p.turn ? b('Turn (R)', () => turn(s.sel, 'turn')) : null, p.flip ? b('Flip (F)', () => turn(s.sel, 'flip')) : null, b('Put back', () => act(edit(s, s.sel, (a) => ({ ...a, on: false }))), s.sel >= 0 && !s.at[s.sel].on))));
    },
    keys: (p, s, k) => (s.sel < 0 ? null : k === 'r' && p.turn ? edit(s, s.sel, (a) => ({ ...a, rot: (a.rot + 1) % 4 })) : k === 'f' && p.flip ? edit(s, s.sel, (a) => ({ ...a, flip: !a.flip })) : /^[1-9]$/.test(k) && s.at[k - 1] ? { ...s, sel: k - 1 } : null),
  });
}
export const edit = (s, i, fn, sel = s.sel) => ({ at: s.at.map((a, k) => (k === i ? fn(a) : a)), sel });
