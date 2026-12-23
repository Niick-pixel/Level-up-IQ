// Drives the aurora behind everything. It moves about twelve times a second, and stops when nobody
// benefits: window hidden or unfocused, on battery, during a game, or with reduced motion.
import { paintAurora, hexToRgb } from '../../../shared/aurora.js';
import { calm, level, onQuality } from './quality.js';

const W = 96; const H = 60; const FRAME_MS = 80;
const canvas = Object.assign(document.createElement('canvas'), { id: 'aurora', width: W, height: H });
canvas.setAttribute('aria-hidden', 'true');
const ctx = canvas.getContext('2d');
const img = ctx.createImageData(W, H);
const why = new Set(); // reasons to stand still
let palette = null;
let clock = 40; // seconds of aurora time; starts mid-drift
let timer = 0;
let fixed = null; // dev gallery: a fixed hour

export function readPalette() {
  const s = getComputedStyle(document.documentElement);
  const c = (n) => hexToRgb(s.getPropertyValue(n));
  palette = { base: c('--bg'), blobs: [c('--blob-1'), c('--blob-2'), c('--blob-3')], ribbon: c('--ribbon') };
  draw();
}

function draw() {
  if (!palette) return;
  const d = new Date();
  paintAurora(img.data, W, H, palette, clock, fixed ?? d.getHours() + d.getMinutes() / 60);
  ctx.putImageData(img, 0, 0);
}

function run() {
  const moving = !['still', 'plain'].includes(document.documentElement.dataset.backdrop) && !why.size && !calm.matches && level() !== 'off';
  if (moving && !timer) timer = setInterval(() => { clock += FRAME_MS / 1000; draw(); }, FRAME_MS);
  if (!moving && timer) { clearInterval(timer); timer = 0; }
}

/** still('game', true) stops the motion until still('game', false). */
export function still(reason, on) {
  if (on) why.add(reason); else why.delete(reason);
  run();
}
export const refresh = run;
export const auroraState = () => ({ moving: Boolean(timer), stoppedBy: [...why] });
export function setHour(hour) { fixed = hour; draw(); }

/** Ripples: fine lines behind everything, so that the glass has something to bend. Never moves. */
function rings() {
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg');
  s.id = 'rings'; s.setAttribute('viewBox', '0 0 1600 1000'); s.setAttribute('preserveAspectRatio', 'xMidYMid slice'); s.setAttribute('aria-hidden', 'true');
  for (const [cx, cy, n, step] of [[250, -60, 17, 58], [1420, 960, 15, 64]]) for (let i = 1; i <= n; i++) {
    const c = document.createElementNS(NS, 'circle');
    for (const [k, v] of Object.entries({ cx, cy, r: i * step + i * i * 0.9, 'stroke-width': i % 4 ? 1.4 : 5, opacity: (1 - (i / n) * 0.6).toFixed(2) })) c.setAttribute(k, v);
    s.append(c);
  }
  return s;
}

export function startAurora() {
  // grain hides the faint steps that an 8-bit screen shows in slow dark gradients
  const g = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const gc = g.getContext('2d'); const gi = gc.createImageData(128, 128);
  for (let i = 0; i < gi.data.length; i += 4) { const v = Math.random() * 255; gi.data.set([v, v, v, 255], i); }
  gc.putImageData(gi, 0, 0);
  const grain = Object.assign(document.createElement('div'), { id: 'grain' });
  grain.setAttribute('aria-hidden', 'true');
  grain.style.backgroundImage = `url(${g.toDataURL()})`;
  document.body.prepend(canvas, rings(), grain);
  readPalette();
  document.addEventListener('visibilitychange', () => still('hidden', document.hidden));
  calm.addEventListener('change', run);
  onQuality(run);
  setInterval(draw, 5 * 60 * 1000); // even standing still, it follows the time of day
  run();
}
