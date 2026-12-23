// Small glass components shared by both spaces. Each returns a plain element.
import { h, add } from './dom.js';
import { icon } from './icons.js';
import { floatGlass, SHEET } from './liquid/use.js';

/** Moves a .thumb under the active child. Call again when the choice or the size changes. */
export function slideThumb(box, thumb, active) {
  if (!active) { thumb.style.opacity = '0'; return; }
  const first = !thumb.dataset.placed;
  if (first) thumb.style.transition = 'none';
  thumb.style.opacity = '1';
  thumb.style.width = `${active.offsetWidth}px`;
  thumb.style.translate = `${active.offsetLeft}px 0`;
  if (first && active.offsetWidth) { thumb.dataset.placed = '1'; requestAnimationFrame(() => { thumb.style.transition = ''; }); }
}

/** A choice of a few options. Arrow keys move it. options: [[value, label]] */
export function segmented({ label, options, value, onChange }) {
  const thumb = h('span', { class: 'thumb', 'aria-hidden': 'true' });
  const box = h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': label });
  const buttons = options.map(([v, text]) => h('button', { type: 'button', role: 'radio', onclick: () => pick(v, true) }, text));
  function pick(v, tell) {
    value = v;
    buttons.forEach((b, i) => {
      const on = options[i][0] === v;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    slideThumb(box, thumb, buttons[options.findIndex(([o]) => o === v)]);
    if (tell) onChange?.(v);
  }
  box.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const i = (options.findIndex(([o]) => o === value) + d + options.length) % options.length;
    pick(options[i][0], true);
    buttons[i].focus();
  });
  box.append(thumb, ...buttons);
  new ResizeObserver(() => pick(value, false)).observe(box);
  box.set = (v) => pick(v, false);
  return box;
}

export const iconButton = (name, label, onclick, attrs = {}) => h('button', { class: 'icon-btn', type: 'button', 'aria-label': label, title: label, onclick, ...attrs }, icon(name));

/** An on/off switch with a word on it. */
export const pill = (label, onclick, { cls = '', ic = null, ...attrs } = {}) => h('button', { class: `btn small ${cls}`.trim(), type: 'button', onclick, ...attrs }, ic ? icon(ic) : null, label);

export const checkCircle = (label, checked, onchange) => h('input', { type: 'checkbox', class: 'check', 'aria-label': label, checked: Boolean(checked), onchange: (e) => onchange?.(e.target.checked) });

/** A progress ring. ring.set(0..1) animates it. */
export function ring(value, label, ...inside) {
  const NS = 'http://www.w3.org/2000/svg';
  const R = 44; const C = 2 * Math.PI * R;
  const circle = (cls) => { const c = document.createElementNS(NS, 'circle'); for (const [k, v] of Object.entries({ class: cls, cx: 50, cy: 50, r: R })) c.setAttribute(k, v); return c; };
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 100 100');
  s.setAttribute('aria-hidden', 'true');
  const val = circle('value');
  val.setAttribute('stroke-dasharray', C);
  s.append(circle('track'), val);
  const el = h('div', { class: 'ring', role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100 }, s, h('div', {}, inside));
  el.set = (x) => {
    const p = Math.min(1, Math.max(0, x));
    val.setAttribute('stroke-dashoffset', C * (1 - p));
    val.style.opacity = p ? 1 : 0;
    el.setAttribute('aria-valuenow', Math.round(p * 100));
  };
  el.set(value);
  return el;
}

/** The last days as dots, oldest first. */
export const dots = (days, label) => h('span', { class: 'dots', role: 'img', 'aria-label': label }, days.map((on, i) => h('i', { class: [on && 'on', i === days.length - 1 && 'today'].filter(Boolean).join(' ') || null })));

export function slider({ label, min, max, step = 1, value, onInput }) {
  const el = h('input', { type: 'range', class: 'slider', 'aria-label': label, min, max, step, value });
  const fill = () => el.style.setProperty('--at', `${((el.value - min) / (max - min)) * 100}%`);
  el.addEventListener('input', () => { fill(); onInput?.(Number(el.value)); });
  fill();
  return el;
}

/** A glass dialog. build(close) returns its content. Resolves with whatever close() was given. */
export function sheet(build, { cls = '', label } = {}) {
  return new Promise((done) => {
    const el = h('dialog', { class: `sheet lg-sheet ${cls}`.trim(), 'aria-label': label });
    const close = (value) => { result = value; el.close(); };
    let result;
    add(el, build(close));
    el.addEventListener('close', () => { g.destroy(); el.remove(); done(result); });
    el.addEventListener('pointerdown', (e) => { if (e.target === el) { const r = el.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(); } });
    document.body.append(el);
    el.showModal();
    const g = floatGlass(el, SHEET); g.appear();
  });
}

/** Nothing to show yet: one line and one thing to do. */
export const nothing = (text, action = null) => h('div', { class: 'nothing' }, h('p', {}, text), action);
export const goTo = (label, href) => h('a', { class: 'btn small', href }, label);
