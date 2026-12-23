// Line-art covers for the games: one motif for each skill, varied by the game's name, always the
// same for the same game. Returns SVG shapes as [tag, attributes, isAccent], drawn by gym/cover.js.
import { makeRng } from './rng.js';

export const W = 240; export const H = 104;
const f = (n) => Math.round(n * 10) / 10;
const line = (pts, accent = false) => ['path', { d: `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}` }, accent];
const circle = (cx, cy, r, accent = false) => ['circle', { cx: f(cx), cy: f(cy), r: f(r) }, accent];
const rect = (x, y, w, h, rx, accent = false) => ['rect', { x: f(x), y: f(y), width: f(w), height: f(h), rx }, accent];

const MOTIF = {
  // rings closing in on one point
  attention(r) {
    const x = r.int(80, 160); const y = r.int(38, 66); const n = r.int(4, 6);
    return [...Array.from({ length: n }, (_, i) => circle(x + (120 - x) * (i / n) * 0.5, y, 10 + i * r.int(13, 15))), circle(x, y, 3.5, true), line([[x, 6], [x, y - 14]], true), line([[x, y + 14], [x, H - 6]], true)];
  },
  // cards fanned out, one turned up
  memory(r) {
    const n = r.int(5, 7); const up = r.int(1, n - 2); const gap = 176 / (n - 1);
    return Array.from({ length: n }, (_, i) => { const y = 30 + Math.abs(i - (n - 1) / 2) * r.int(2, 5); return ['rect', { x: f(32 + i * gap - 15), y: f(i === up ? y - 14 : y), width: 30, height: 46, rx: 6, transform: `rotate(${f((i - (n - 1) / 2) * 5)} ${f(32 + i * gap)} ${f(y + 23)})` }, i === up]; });
  },
  // a wave and its bars
  math(r) {
    const a = r.int(14, 26); const k = r.pick([1, 1.5, 2, 2.5]); const y = (x) => 52 - a * Math.sin((x / W) * Math.PI * 2 * k) - (x / W - 0.5) * r.at;
    r.at = r.int(-24, 24);
    const pts = Array.from({ length: 61 }, (_, i) => [i * 4, y(i * 4)]);
    return [line([[0, 88], [W, 88]]), ...Array.from({ length: 13 }, (_, i) => line([[18 + i * 17, 88], [18 + i * 17, y(18 + i * 17)]])), line(pts, true)];
  },
  // a grid being solved: a loop through it, cells filled in, or points joined up
  logic(r) {
    const kind = r.pick(['path', 'cells', 'links']);
    const rows = r.int(3, 5); const c = 84 / rows; const cols = Math.floor(208 / c); const x0 = (W - cols * c) / 2; const y0 = 10; const out = [];
    const px = (x) => x0 + x * c; const py = (y) => y0 + y * c;
    if (kind !== 'links') {
      for (let i = 0; i <= cols; i++) out.push(line([[px(i), y0], [px(i), py(rows)]]));
      for (let j = 0; j <= rows; j++) out.push(line([[x0, py(j)], [px(cols), py(j)]]));
    }
    if (kind === 'path') {
      let y = r.int(0, rows); const path = [[0, y]];
      for (let x = 0; x < cols;) { x = Math.min(cols, x + r.int(1, 2)); path.push([x, y]); if (x < cols) { y = r.pick([...Array(rows + 1).keys()].filter((v) => v !== y)); path.push([x, y]); } }
      out.push(line(path.map(([a, b]) => [px(a), py(b)]), true));
    } else if (kind === 'cells') {
      for (let j = 0; j < rows; j++) { let x = r.int(0, 2); while (x < cols - 1) { const w = Math.min(r.int(1, 3), cols - x); out.push(rect(px(x) + 3, py(j) + 3, w * c - 6, c - 6, 3, true)); x += w + r.int(2, 5); } }
    } else {
      const at = []; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (r.chance(0.55)) at.push([i + 0.5, j + 0.5]);
      at.forEach(([x, y]) => { const right = at.find(([a, b]) => b === y && a > x); const down = at.find(([a, b]) => a === x && b > y); const R = c * 0.24;
        for (const [to, hor] of [[right, 1], [down, 0]]) if (to && r.chance(0.6)) out.push(hor ? line([[px(x) + R, py(y)], [px(to[0]) - R, py(y)]], r.chance(0.4)) : line([[px(x), py(y) + R], [px(x), py(to[1]) - R]], r.chance(0.4))); out.push(circle(px(x), py(y), R)); });
      out.push(circle(px(at[0][0]), py(at[0][1]), c * 0.24, true));
    }
    return out;
  },
  // lines of text, one word picked out
  language(r) {
    const out = []; const rows = 5; const hit = r.int(1, 3);
    for (let j = 0; j < rows; j++) {
      let x = 24; let i = 0; const at = r.int(1, 2);
      while (x < 196) { const w = Math.min(r.int(16, 48), 216 - x); out.push(line([[x, 18 + j * 17], [x + w, 18 + j * 17]], j === hit && i === at)); x += w + 10; i += 1; }
    }
    return out;
  },
  // boxes in space
  spatial(r) {
    const s = 17; const out = []; const cols = 7; const hit = r.int(1, cols - 2);
    for (let i = 0; i < cols; i++) {
      const x = 36 + i * 28; const h = r.int(1, 4) * 13; const y = 82 - (i % 2) * 8; const a = i === hit; const w = 13; const d = 7;
      out.push(['path', { d: `M${x - w} ${y - h}l${w} ${d}l${w} ${-d}l${-w} ${-d}zM${x - w} ${y - h}v${h}l${w} ${d}l${w} ${-d}v${-h}M${x} ${y - h + d}v${h}` }, a]);
    }
    return s && out;
  },
  // a board and a move across it
  strategy(r) {
    const out = []; const top = 16; const bot = 96; const x = (u, v) => 120 + (u - 0.5) * (120 + v * 96); const y = (v) => top + (bot - top) * v * (0.62 + 0.38 * v);
    for (let i = 0; i <= 8; i++) { out.push(line([[x(i / 8, 0), y(0)], [x(i / 8, 1), y(1)]])); out.push(line([[x(0, i / 8), y(i / 8)], [x(1, i / 8), y(i / 8)]])); }
    const cell = () => [(r.int(0, 7) + 0.5) / 8, (r.int(0, 2) + 0.5) / 8]; const [u1, v1] = cell(); const u2 = (r.int(0, 7) + 0.5) / 8; const v2 = (r.int(5, 7) + 0.5) / 8;
    return [...out, line([[x(u2, v2), y(v2)], [x(u1, v1), y(v1)]], true), circle(x(u2, v2), y(v2), 5, true), circle(x(u1, v1), y(v1), 3, true)];
  },
  // a globe, tilted
  knowledge(r) {
    const cx = r.int(92, 148); const R = 42; const out = [circle(cx, 52, R)]; const n = 3;
    for (let i = 1; i <= n; i++) out.push(['ellipse', { cx, cy: 52, rx: f((R * i) / (n + 1)), ry: R }, false]);
    for (const k of [-0.6, 0, 0.6]) { const w = R * Math.sqrt(1 - k * k); out.push(line([[cx - w, 52 + k * R], [cx + w, 52 + k * R]])); }
    return [...out.map((x) => [x[0], { ...x[1], transform: `rotate(${r.deg ??= r.int(-28, 28)} ${cx} 52)` }, x[2]]), ['ellipse', { cx, cy: 52, rx: R + 34, ry: r.int(10, 18), transform: `rotate(${r.int(-24, 24)} ${cx} 52)` }, true]];
  },
  // a spiral that ends in a point
  'deep-thinking'(r) {
    const cx = r.int(100, 140); const turns = r.pick([2.5, 3, 3.5]); const dir = r.pick([1, -1]); const from = r.int(0, 6);
    const arm = (k, reach) => Array.from({ length: 90 }, (_, i) => { const t = i / 89; const a = from + dir * t * turns * Math.PI * 2 + k; return [cx + Math.cos(a) * t * reach, 52 + Math.sin(a) * t * reach * 0.44]; });
    return [line(arm(0, 104)), line(arm(Math.PI, 104)), circle(cx, 52, 4, true)];
  },
};

export function cover(meta) {
  const kind = MOTIF[meta.skills[0]] ? meta.skills[0] : 'logic';
  return MOTIF[kind](makeRng(`cover:${meta.id}`));
}
