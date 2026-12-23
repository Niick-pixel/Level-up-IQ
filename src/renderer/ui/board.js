// A page made of cards you can move, resize, hide and add. Each card is a function of the page's
// data; it's only redrawn when its own part changed, and what you're typing stays where it is.
//   cards: { id: { name, part(d), draw(d, keep), actions?(d), w, h, bare?, whole?, must? } }
//   w is in twentieths of the page; h in rows, 0 = as tall as its content. whole: always full width.
import { h, fill } from './dom.js';
import { iconButton } from './kit.js';
import { icon } from './icons.js';
import { motion } from './motion.js';
import { state } from '../state.js';
import { COLS, moveCard, sizeCard } from '../../shared/look.js';

export const ROW = 42; // one row of height, gap included, in px
const narrow = (w) => (w <= 7 ? 10 : COLS);

/** Replaces a card's content but keeps what's being typed, and the cursor. */
function swap(el, content) {
  const typed = new Map([...el.querySelectorAll('[data-keep]')].filter((i) => i === document.activeElement || (i.value !== i.defaultValue && i.closest('form'))).map((i) => [i.dataset.keep, { v: i.value, on: i === document.activeElement, at: i.type === 'text' ? i.selectionStart : null }]));
  const focused = el.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
  fill(el, content);
  for (const i of el.querySelectorAll('[data-keep]')) { const k = typed.get(i.dataset.keep); if (k) { i.value = k.v; if (k.on) { i.focus(); if (k.at !== null) i.setSelectionRange(k.at, k.at); } } }
  if (focused && !el.contains(document.activeElement)) [...el.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === focused)?.focus({ preventScroll: true });
}

/** Where a page's cards are, from settings. Pages with another home (Today) pass their own load and save. */
const stored = (id, first) => ({
  load: () => state.settings.boards[id] || first,
  save: async (list) => { state.settings = await window.api.setSettings({ boards: { [id]: list } }); },
});

export function makeBoard({ id, cards, first, load, save }) {
  const own = stored(id, first); const read = load || own.load; const write = save || own.save;
  const grid = h('div', { class: 'tiles', 'data-board': id }); const panel = h('div', { class: 'board-panel' });
  const el = h('div', { class: 'board' }, panel, grid);
  const boxes = new Map(); let data = null; let editing = false; let arrived = false; let list = [];
  const done = h('button', { class: 'btn small customize', type: 'button', 'aria-pressed': 'false', onclick: () => edit(!editing) }, icon('sliders'), h('span', {}, 'Customize'));

  const tall = new ResizeObserver((entries) => { for (const e of entries) { const c = list.find((x) => x.id === e.target.dataset.tile); if (c) size(e.target, c); } });
  function size(box, c) {
    const T = cards[c.id]; const w = T.whole ? COLS : c.w; const auto = T.whole || !c.h;
    box.style.setProperty('--w', w); box.style.setProperty('--wn', T.whole ? COLS : narrow(w));
    box.classList.toggle('auto', auto);
    if (auto) box.style.gridRowEnd = `span ${Math.ceil(box.offsetHeight) + gap()}`; else box.style.gridRowEnd = `span ${c.h * ROW}`;
  }
  const gap = () => parseFloat(getComputedStyle(grid).columnGap) || 0;

  function box(cid) {
    if (!boxes.has(cid)) {
      const T = cards[cid]; const body = h('div', { class: 'body' }); const side = h('span', { class: 'row side-actions' });
      const s = T.el || h('section', { class: T.bare ? 'slab bare' : 'card slab', 'aria-label': T.name }, T.bare || T.quiet ? null : h('header', {}, h('h2', {}, T.name), side), body);
      s.dataset.tile = cid;
      boxes.set(cid, { el: s, body: T.el ? null : body, side, keep: {}, sig: null });
      tall.observe(s);
    }
    return boxes.get(cid);
  }

  async function put(next) { list = next; draw(); await write(next); }

  function handles(c, i) {
    const T = cards[c.id]; const at = document.activeElement?.getAttribute('aria-label');
    const bar = h('div', { class: 'handles' }, h('span', { class: 'grip', title: 'Drag to move' }, icon('grip')), h('b', { class: 'grow' }, T.name),
      iconButton('left', `Move ${T.name} earlier`, () => put(moveCard(list, c.id, i - 1)), { class: 'icon-btn mini' }), iconButton('right', `Move ${T.name} later`, () => put(moveCard(list, c.id, i + 1)), { class: 'icon-btn mini' }),
      T.must ? null : iconButton('eyeoff', `Hide ${T.name}`, () => put(list.filter((x) => x.id !== c.id)), { class: 'icon-btn mini' }));
    const sizer = T.whole ? null : h('button', { class: 'sizer', type: 'button', 'aria-label': `Size of ${T.name}. Drag, or use the arrow keys.`, title: 'Drag to resize', onpointerdown: (e) => resize(e, c.id),
      onkeydown: (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const now = list.find((x) => x.id === c.id); put(sizeCard(list, c.id, { w: now.w + d[0], h: Math.max(3, (now.h || rows(e.target)) + d[1]) })); } });
    const back = [...bar.querySelectorAll('button'), sizer].find((b) => b && b.getAttribute('aria-label') === at);
    return { bar, sizer, back };
  }
  const rows = (x) => Math.round((x.closest('.slab').offsetHeight + gap()) / ROW);

  function resize(e, cid) {
    e.preventDefault(); e.stopPropagation();
    const slab = box(cid).el; const r = slab.getBoundingClientRect(); const c = list.find((x) => x.id === cid); const col = (grid.clientWidth + gap()) / COLS; const start = c.h || rows(slab);
    const wide = getComputedStyle(slab).getPropertyValue('--narrow').trim() !== '1';
    const move = (ev) => {
      const w = wide ? Math.round((r.width + ev.clientX - e.clientX + gap()) / col) : c.w; const hh = Math.max(3, Math.round(start + (ev.clientY - e.clientY) / ROW));
      const now = list.find((x) => x.id === cid); const next = sizeCard(list, cid, { w, h: hh }); const n = next.find((x) => x.id === cid);
      if (n.w !== now.w || n.h !== now.h) { list = next; size(slab, n); }
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); put(list); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }

  // dragging: the card follows the pointer and the others make room at once
  grid.addEventListener('pointerdown', (e) => {
    const slab = e.target.closest('.slab');
    if (!editing || !slab || e.button || e.target.closest('button')) return;
    e.preventDefault();
    const cid = slab.dataset.tile; const r = slab.getBoundingClientRect(); const [ox, oy] = [e.clientX - r.left, e.clientY - r.top]; let last = 0;
    slab.classList.add('lifted');
    const follow = (ev) => { slab.style.translate = '0 0'; const q = slab.getBoundingClientRect(); slab.style.translate = `${ev.clientX - ox - q.left}px ${ev.clientY - oy - q.top}px`; };
    const move = (ev) => {
      const over = document.elementsFromPoint(ev.clientX, ev.clientY).map((x) => x.closest?.('.slab')).find((x) => x && x !== slab && grid.contains(x));
      if (over && performance.now() - last > 140) { // not back and forth while they pass each other
        last = performance.now();
        const [from, to] = [cid, over.dataset.tile].map((x) => list.findIndex((c) => c.id === x));
        list = moveCard(list, cid, to); if (from < to) over.after(slab); else over.before(slab);
      }
      const edge = document.getElementById('view'); if (ev.clientY > innerHeight - 70) edge.scrollBy(0, 14); else if (ev.clientY < 100) edge.scrollBy(0, -14);
      follow(ev);
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); slab.classList.remove('lifted'); slab.style.translate = ''; put(list); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });

  function draw() {
    if (data === null) return;
    const order = list.map((c, i) => {
      const T = cards[c.id]; const b = box(c.id);
      if (T.draw) {
        const sig = JSON.stringify(T.part ? T.part(data) : 0);
        if (sig !== b.sig) { b.sig = sig; swap(b.body, [T.draw(data, b.keep)].flat(Infinity).filter(Boolean)); if (T.actions) fill(b.side, T.actions(data)); }
      }
      const hs = editing ? handles(c, i) : null;
      b.el.querySelectorAll(':scope > :is(.handles, .sizer)').forEach((x) => x.remove());
      b.el.querySelectorAll(':scope > :is(.body, header)').forEach((x) => { x.inert = editing; });
      if (hs) { b.el.prepend(hs.bar); if (hs.sizer) b.el.append(hs.sizer); hs.back?.focus({ preventScroll: true }); }
      return b.el;
    });
    const label = document.activeElement?.getAttribute('aria-label');
    if (order.length !== grid.childElementCount || order.some((x, i) => grid.children[i] !== x)) grid.replaceChildren(...order);
    if (label && document.activeElement === document.body) [...grid.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === label)?.focus({ preventScroll: true });
    list.forEach((c) => size(box(c.id).el, c));
    grid.classList.toggle('editing', editing);
    const hidden = Object.keys(cards).filter((x) => !list.some((c) => c.id === x));
    fill(panel, editing ? h('div', { class: 'card ask-card' }, h('div', { class: 'grow' }, h('b', {}, 'Make this page yours'), h('div', { class: 'small muted' }, 'Drag a card to move it and its corner to resize it. The arrows and arrow keys work too.')),
      hidden.map((x) => h('button', { class: 'chip', type: 'button', onclick: () => put([...list, { id: x, w: cards[x].w, h: cards[x].h }]) }, icon('plus'), cards[x].name)),
      h('button', { class: 'btn small', type: 'button', onclick: () => put(first) }, 'Start over'), h('button', { class: 'btn small primary', type: 'button', onclick: () => edit(false) }, 'Done')) : null);
    if (!arrived) { arrived = true; motion.settle(order); }
  }

  function edit(on) { editing = on; done.setAttribute('aria-pressed', String(on)); draw(); if (on) panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  const clean = (l) => l.filter((c) => cards[c.id]);
  return {
    el, button: done,
    update(d, layout) { data = d; const next = clean(layout || read()); if (!grid.querySelector('.lifted')) list = next; draw(); },
    get editing() { return editing; },
    stop() { tall.disconnect(); boxes.forEach((b) => b.keep.stop?.()); },
  };
}

/** The top of a page: its name, a line about it, and what you can do. */
export const pageHead = (title, sub, ...actions) => h('header', { class: 'top' }, h('div', { class: 'grow' }, h('h1', {}, title), sub ? h('p', { class: 'muted' }, sub) : null), h('div', { class: 'row pills' }, actions));

/** A key number: a small label, the figure, a line below, and something to look at. */
export const kpi = (label, value, sub, viz = null) => h('div', { class: 'kpi' }, h('div', { class: 'label' }, label), h('div', { class: 'kpi-in' }, h('div', {}, h('div', { class: 'figure' }, value), h('div', { class: 'small muted' }, sub)), viz ? h('div', { class: 'kpi-viz' }, viz) : null));
