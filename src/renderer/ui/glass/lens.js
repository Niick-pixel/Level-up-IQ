// Real refraction: an SVG displacement map bends whatever is behind the element.
//   glass(el, { rim, depth, blur })  → attaches a lens that follows the element's size
// At most six lens or frost surfaces should be on screen at once (surfaces() counts them).
import { lensShape, lensPixels } from '../../../shared/lens-map.js';
import { level, onQuality } from './quality.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs, ...kids) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
};
const defs = svg('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' });
document.body.prepend(defs);

const cache = new Map(); // "w×h×r×…" → filter id (oldest first)
const live = new Map(); // element → options
let clarity = 0.6; // 0: milky, 1: as clear as text allows
let serial = 0;

function mapUrl(w, h, radius, shape) {
  const step = Math.max(w, h) > 260 ? 2 : 1;
  const { W, H, data } = lensPixels(w, h, radius, shape, step);
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  c.getContext('2d').putImageData(new ImageData(data, W, H), 0, 0);
  return c.toDataURL();
}

/** How clear the glass is, 0 to 1 (Settings, Appearance). */
export function setClarity(x) {
  if (x === clarity) return;
  clarity = x;
  live.forEach((_o, el) => (el.isConnected ? paint(el) : release(el)));
}

function filterFor(w, h, radius, opts) {
  const blur = Math.round(opts.blur * (opts.zoom ? 1 : 1.9 - 1.5 * clarity) * 10) / 10;
  const shape = lensShape(w, h, opts);
  const key = [w, h, radius, shape.rim, shape.depth, shape.zoom, blur].join();
  if (cache.has(key)) return cache.get(key);
  const id = `lens-${++serial}`;
  const box = { x: 0, y: 0, width: w, height: h };
  const bend = (scale, result) => svg('feDisplacementMap', { in: 'soft', in2: 'map', scale, xChannelSelector: 'R', yChannelSelector: 'G', result });
  const only = (from, row, result) => svg('feColorMatrix', { in: from, type: 'matrix', values: [0, 1, 2].map((i) => (i === row ? [0, 1, 2].map((j) => (j === row ? 1 : 0)).join(' ') : '0 0 0') + ' 0 0').join(' ') + ' 0 0 0 1 0', result });
  const s = 2 * shape.peak;
  // red bends a little more than blue: the thin colour fringe at a real glass edge
  defs.append(svg('filter', { id, ...box, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' },
    svg('feImage', { href: mapUrl(w, h, radius, shape), ...box, preserveAspectRatio: 'none', result: 'map' }),
    svg('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: blur, result: 'soft' }),
    bend(s, 'dr'), only('dr', 0, 'r'),
    bend(s * 0.94, 'dg'), only('dg', 1, 'g'),
    bend(s * 0.88, 'db'), only('db', 2, 'b'),
    svg('feBlend', { in: 'r', in2: 'g', mode: 'screen', result: 'rg' }),
    svg('feBlend', { in: 'rg', in2: 'b', mode: 'screen' })));
  cache.set(key, id);
  if (cache.size > 48) { // drop the oldest one nobody is using
    const used = new Set([...live.values()].map((o) => o.id));
    for (const [k, old] of cache) if (!used.has(old)) { defs.querySelector(`#${old}`)?.remove(); cache.delete(k); break; }
  }
  return id;
}

function paint(el) {
  const o = live.get(el);
  if (!o) return;
  if (level() !== 'full') { o.id = null; el.style.backdropFilter = ''; return; } // the stylesheet's blur, or nothing
  const w = el.offsetWidth; const h = el.offsetHeight;
  if (w < 8 || h < 8) return;
  o.id = filterFor(w, h, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, o);
  el.style.backdropFilter = `url(#${o.id}) saturate(1.5)`;
}

let waiting = null;
const sizes = new ResizeObserver((entries) => {
  // the first size paints at once; while dragging a window edge, wait until it settles
  const first = entries.filter((e) => !live.get(e.target)?.id);
  first.forEach((e) => paint(e.target));
  if (first.length === entries.length) return;
  clearTimeout(waiting);
  waiting = setTimeout(() => live.forEach((_o, el) => (el.isConnected ? paint(el) : release(el))), 120);
});

export function release(el) {
  sizes.unobserve(el);
  live.delete(el);
}

export function glass(el, { rim = 24, depth = 11, blur = 2.2, zoom = 0 } = {}) {
  el.classList.add('lens');
  live.set(el, { rim, depth, blur, zoom, id: null });
  sizes.observe(el);
  return el;
}

onQuality(() => live.forEach((_o, el) => (el.isConnected ? paint(el) : release(el))));

/** Lens and frost surfaces on screen right now (the budget is six). */
export function surfaces() {
  return [...document.querySelectorAll('.lens, .frost')].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  }).length;
}

// The light on the edge comes from where the pointer is.
let pointer = null;
addEventListener('pointermove', (e) => {
  const first = !pointer;
  pointer = e;
  if (!first) return;
  requestAnimationFrame(() => {
    const { clientX: x, clientY: y } = pointer;
    pointer = null;
    for (const el of live.keys()) {
      if (!el.isConnected) { release(el); continue; }
      const r = el.getBoundingClientRect();
      el.style.setProperty('--lx', `${Math.round(x - r.left)}px`);
      el.style.setProperty('--ly', `${Math.round(y - r.top)}px`);
      el.style.setProperty('--light', `${Math.round((Math.atan2(y - r.top - r.height / 2, x - r.left - r.width / 2) * 180) / Math.PI + 90)}deg`);
    }
  });
}, { passive: true });
