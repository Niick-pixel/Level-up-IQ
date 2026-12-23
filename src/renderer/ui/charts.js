// A tiny chart kit for Stats (plain SVG, no library), following the data-viz rules:
// thin marks (bars ≤ 24px with a 4px rounded end, 2px lines), hairline grids, one axis,
// sparing direct labels, a tooltip on hover AND keyboard focus, and a table view for every chart.
// Colours come from the theme (--accent for data, --muted for a comparison series); text always
// uses text colours, never the series colour.
import { h } from './dom.js';

const SVG = 'http://www.w3.org/2000/svg';
export const svg = (tag, attrs = {}, ...kids) => {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, String(v));
  el.append(...kids.flat(Infinity).filter((k) => k != null && k !== false));
  return el;
};

/** Which dates get a name under a line: evenly spread, so they never touch. */
const few = (n, most) => { const step = Math.max(1, Math.ceil((n - 1) / most)); const out = []; for (let i = 0; i < n - 1; i += step) out.push(i); if (out.length > 1 && n - 1 - out.at(-1) < step) out.pop(); return [...out, n - 1]; };

/** Clean tick values from 0 to at least max (1, 2, 2.5 or 5 × 10^n steps). */
export function niceTicks(max, count = 3) {
  if (!(max > 0)) return [0, 1];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const ticks = [];
  for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(Math.round(v * 1000) / 1000);
  if (ticks[ticks.length - 1] < max) ticks.push(Math.round((ticks[ticks.length - 1] + step) * 1000) / 1000);
  return ticks;
}

/** A path for a column with a 4px rounded top and square base. */
function columnPath(x, y, w, hgt, r = 4) {
  if (hgt <= 0) return '';
  const rr = Math.min(r, w / 2, hgt);
  return `M${x},${y + hgt}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + hgt}Z`;
}

function withTooltip(frame) {
  const tip = h('div', { class: 'chart-tip', role: 'status', hidden: true });
  frame.append(tip);
  return {
    show(target, value, label) {
      tip.replaceChildren(h('strong', {}, value), h('span', { class: 'muted small' }, label));
      tip.hidden = false;
      const fr = frame.getBoundingClientRect();
      const r = target.getBoundingClientRect();
      tip.style.left = `${Math.min(fr.width - 150, Math.max(0, r.left - fr.left + r.width / 2 - 60))}px`;
      tip.style.top = `${Math.max(0, r.top - fr.top - 46)}px`;
    },
    hide() { tip.hidden = true; },
  };
}

/** A table view of the same data (always available, so nothing needs hovering). */
function tableToggle(frame, rows, headers) {
  const table = h('table', { class: 'chart-table', hidden: true },
    h('thead', {}, h('tr', {}, headers.map((t) => h('th', {}, t)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, String(c)))))));
  const btn = h('button', { class: 'btn small ghost chart-table-btn', type: 'button', onclick: () => {
    table.hidden = !table.hidden;
    btn.textContent = table.hidden ? 'Show as table' : 'Hide table';
  } }, 'Show as table');
  return h('div', {}, btn, table);
}

/**
 * Columns (one series).
 * @param data  [{ label, value, detail? }]
 * @param o     { height?, format(v) → string, name (for the table header), labelEvery? }
 */
export function columnChart(data, { width = 560, height = 150, format = String, name = 'Value', labelEvery = 1, ariaLabel = 'Column chart', empty = null, table = true } = {}) {
  if (empty && !data.some((d) => d.value > 0)) return h('p', { class: 'muted chart-empty' }, empty);
  const W = width, H = height, padL = 34, padB = 20, padT = 8;
  const max = Math.max(0, ...data.map((d) => d.value));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1] || 1;
  const band = (W - padL) / Math.max(1, data.length);
  const bw = Math.min(24, band * 0.62);
  const y = (v) => padT + (H - padT - padB) * (1 - v / top);
  const frame = h('div', { class: 'chart' });
  const tt = withTooltip(frame);
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart-svg', role: 'img', 'aria-label': ariaLabel },
    ticks.map((t) => [
      svg('line', { x1: padL, x2: W, y1: y(t), y2: y(t), class: t === 0 ? 'axis' : 'grid' }),
      svg('text', { x: padL - 6, y: y(t), class: 'tick', 'text-anchor': 'end', 'dominant-baseline': 'middle' }, format(t)),
    ]),
    data.map((d, i) => {
      const x = padL + band * i + (band - bw) / 2;
      const g = svg('g', { class: 'mark', tabindex: '0', role: 'img', 'aria-label': `${d.label}: ${format(d.value)}` },
        svg('rect', { x: padL + band * i, y: padT, width: band, height: H - padT - padB, class: 'hit' }),
        svg('path', { d: columnPath(x, y(d.value), bw, y(0) - y(d.value)), class: 'col' }),
        i % labelEvery === 0 || i === data.length - 1 ? svg('text', { x: x + bw / 2, y: H - 5, class: 'tick', 'text-anchor': 'middle' }, d.short ?? d.label) : null);
      const show = () => tt.show(g, format(d.value), d.detail || d.label);
      g.addEventListener('pointerenter', show);
      g.addEventListener('focus', show);
      g.addEventListener('pointerleave', tt.hide);
      g.addEventListener('blur', tt.hide);
      return g;
    }));
  frame.prepend(s);
  if (!table) return frame;
  return h('div', {}, frame, tableToggle(frame, data.map((d) => [d.detail || d.label, format(d.value)]), ['', name]));
}

/**
 * A single line over time with a light area wash, an end dot and a crosshair.
 * @param data  [{ label, value }]
 */
export function lineChart(data, { width = 560, height = 150, format = String, name = 'Value', ariaLabel = 'Line chart', table = true, big = false } = {}) {
  const W = width, H = height, padL = 34, padB = 20, padT = 10, padR = 10;
  const max = Math.max(0, ...data.map((d) => d.value));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1] || 1;
  const x = (i) => padL + ((W - padL - padR) * i) / Math.max(1, data.length - 1);
  const y = (v) => padT + (H - padT - padB) * (1 - v / top);
  const pts = data.map((d, i) => [x(i), y(d.value)]);
  const line = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px},${py}`).join('');
  const frame = h('div', { class: 'chart' });
  const tt = withTooltip(frame);
  const cross = svg('line', { y1: padT, y2: H - padB, class: 'crosshair', visibility: 'hidden' });
  const dot = svg('circle', { r: 4, class: 'dot', visibility: 'hidden' });
  const last = pts[pts.length - 1];
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart-svg', role: 'img', 'aria-label': ariaLabel, tabindex: '0' },
    ticks.map((t) => [
      svg('line', { x1: padL, x2: W - padR, y1: y(t), y2: y(t), class: t === 0 ? 'axis' : 'grid' }),
      svg('text', { x: padL - 6, y: y(t), class: 'tick', 'text-anchor': 'end', 'dominant-baseline': 'middle' }, format(t)),
    ]),
    big ? svg('defs', {}, svg('linearGradient', { id: 'wash', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: '0', class: 'wash-0' }), svg('stop', { offset: '1', class: 'wash-1' }))) : null,
    svg('path', { class: big ? 'area big' : 'area', d: `${line}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z` }),
    svg('path', { d: line, class: 'line' }),
    last ? svg('circle', { cx: last[0], cy: last[1], r: 4, class: 'dot' }) : null,
    last ? svg('text', { x: last[0] - 8, y: last[1] - 10, class: 'tick end-label', 'text-anchor': 'end' }, format(data[data.length - 1].value)) : null,
    (big ? few(data.length, Math.min(5, Math.max(1, Math.floor(W / 110)))) : [0, data.length - 1]).map((i) => svg('text', { x: x(i), y: H - 5, class: 'tick', 'text-anchor': i === data.length - 1 && i ? 'end' : i ? 'middle' : 'start' }, data[i]?.label ?? '')),
    cross, dot);
  let focusI = data.length - 1;
  const at = (i) => {
    focusI = Math.max(0, Math.min(data.length - 1, i));
    const [px, py] = pts[focusI];
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', px); dot.setAttribute('cy', py); dot.setAttribute('visibility', 'visible');
    tt.show(dot, format(data[focusI].value), data[focusI].label);
  };
  const off = () => { cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); tt.hide(); };
  s.addEventListener('pointermove', (e) => {
    const r = s.getBoundingClientRect();
    const vx = ((e.clientX - r.left) / r.width) * W;
    at(Math.round(((vx - padL) / (W - padL - padR)) * (data.length - 1)));
  });
  s.addEventListener('pointerleave', off);
  s.addEventListener('focus', () => at(focusI));
  s.addEventListener('blur', off);
  s.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); at(focusI - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); at(focusI + 1); }
  });
  frame.prepend(s);
  if (!table) return frame;
  return h('div', {}, frame, tableToggle(frame, data.map((d) => [d.label, format(d.value)]), ['', name]));
}

/** Draws again whenever its box changes size, so text in a chart never stretches. */
export function fit(draw, { min = 90 } = {}) {
  const el = h('div', { class: 'fit' }); let was = '';
  const ro = new ResizeObserver(() => {
    const w = Math.floor(el.clientWidth); const hh = Math.max(min, Math.floor(el.clientHeight)); const now = `${w}x${hh}`;
    if (w < 40 || now === was) return;
    was = now; el.replaceChildren(draw(w, hh));
  });
  ro.observe(el);
  return el;
}

/** The big one: a running total or a daily value, filled below. data: [{ label, value }] */
export const areaChart = (data, o = {}) => fit((w, hh) => lineChart(data, { ...o, width: w, height: hh, table: false, big: true }), { min: 90 });
export const barsChart = (data, o = {}) => fit((w, hh) => columnChart(data, { ...o, width: w, height: hh, table: false }), { min: 80 });

/** A small line without axes. null = nothing noted. */
export function spark(values, label) {
  const known = values.filter((v) => v !== null);
  if (known.length < 2) return null;
  const W = 128; const H = 46; const lo = Math.min(...known); const span = Math.max(1e-6, Math.max(...known) - lo);
  const x = (i) => 3 + (i / (values.length - 1)) * (W - 6); const y = (v) => H - 5 - ((v - lo) / span) * (H - 10);
  let d = ''; let end = null;
  values.forEach((v, i) => { if (v === null) return; d += `${d ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; end = [x(i), y(v)]; });
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart-svg', role: 'img', 'aria-label': label }, svg('path', { d, class: 'line' }), svg('circle', { cx: end[0], cy: end[1], r: 3.5, class: 'dot' }));
}

/** Seven thin columns. days: [{ label, value }] */
export const weekSpark = (days, label) => {
  const top = Math.max(1, ...days.map((d) => d.value || 0));
  return h('div', { class: 'week-spark', role: 'img', 'aria-label': label }, days.map((d) => h('i', { title: d.label, class: d.value ? null : 'no', style: { height: `${Math.max(6, ((d.value || 0) / top) * 100)}%` } })));
};

/** parts: [{ name, value: 0..100 | null }]. Parts without enough data are drawn at the centre and named in grey. */
export function radarChart(parts, label) {
  const W = 330; const H = 236; const [cx, cy, R] = [W / 2, H / 2, 82];
  const pt = (i, f) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / parts.length; return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f]; };
  const poly = (f) => parts.map((p, i) => pt(i, typeof f === 'function' ? f(p) : f).map((v) => v.toFixed(1)).join()).join(' ');
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'radar', role: 'img', 'aria-label': label }, [0.25, 0.5, 0.75, 1].map((f) => svg('polygon', { class: 'ring', points: poly(f) })),
    svg('polygon', { class: 'area', points: poly((p) => Math.max(0.03, (p.value ?? 0) / 100)) }),
    parts.map((p, i) => { const [x, y] = pt(i, 1.17); return svg('text', { x, y: y + 4, class: p.value === null ? 'faint' : null, 'text-anchor': Math.abs(x - cx) < 6 ? 'middle' : x > cx ? 'start' : 'end' }, p.name); }));
}
