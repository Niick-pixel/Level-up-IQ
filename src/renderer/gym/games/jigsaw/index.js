import { meta, generate, init, tap, turn, solved } from './logic.js';
import { puzzleGame } from '../_engine/puzzle.js';
import { h } from '../../../ui/dom.js';

export { meta };
const SIZE = 640;
function paint(q) {
  const c = document.createElement('canvas'); c.width = SIZE; c.height = SIZE; const g = c.getContext('2d'); const col = (hue, s, l) => `hsl(${hue} ${s}% ${l}%)`; const sky = g.createLinearGradient(0, 0, 0, SIZE * 0.7); sky.addColorStop(0, col(q.hue, 55, 30)); sky.addColorStop(1, col(q.warm, 80, 76)); g.fillStyle = sky; g.fillRect(0, 0, SIZE, SIZE);
  const [sx, sy, sr] = q.sun.map((v) => v * SIZE); const glow = g.createRadialGradient(sx, sy, sr, sx, sy, sr * 5); glow.addColorStop(0, 'rgba(255,240,200,.6)'); glow.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = glow; g.fillRect(0, 0, SIZE, SIZE); g.fillStyle = '#fff4d6'; g.beginPath(); g.arc(sx, sy, sr, 0, 7); g.fill();
  const y = (k, x) => { const t = q.hills[k]; return (t.base + Math.sin(x * t.f * 6.28 + t.p) * t.a) * SIZE; };
  q.hills.forEach((t, k) => { g.fillStyle = col((q.hue + k * 14) % 360, 38, 52 - k * 11); g.beginPath(); g.moveTo(0, SIZE); for (let x = 0; x <= 64; x++) g.lineTo((x / 64) * SIZE, y(k, x / 64)); g.lineTo(SIZE, SIZE); g.fill(); for (const [x, on, r] of q.trees) if (on === k) { const px = x * SIZE; const py = y(k, x); const hh = r * SIZE * 1.6; g.fillStyle = col((q.warm + 40) % 360, 45, 30 - k * 3); g.beginPath(); g.moveTo(px, py - hh); g.lineTo(px + hh * 0.32, py + 4); g.lineTo(px - hh * 0.32, py + 4); g.fill(); } });
  g.lineWidth = 4; g.strokeStyle = 'rgba(20,20,40,.75)'; for (const [x, v, r] of q.birds) { g.beginPath(); g.arc((x - r) * SIZE, v * SIZE, r * SIZE, 3.5, 6); g.stroke(); g.beginPath(); g.arc((x + r * 0.9) * SIZE, v * SIZE, r * SIZE, 3.4, 5.9); g.stroke(); }
  for (const [x, v, r] of q.rings) { g.fillStyle = col(q.warm, 85, 70); g.beginPath(); g.arc(x * SIZE, v * SIZE, r * SIZE, 0, 7); g.fill(); g.fillStyle = col(q.hue, 60, 30); g.beginPath(); g.arc(x * SIZE, v * SIZE, r * SIZE * 0.4, 0, 7); g.fill(); } return c.toDataURL('image/jpeg', 0.9);
}
export const game = puzzleGame({
  meta, make: (rng, d) => { const p = generate(rng, d); return { ...p, src: paint(p.scene) }; }, init, solved, tap, alt: turn, cls: 'jig', big: 180, room: 540, size: (p) => [p.n, p.n], par: (p) => p.n * p.n * (p.turns ? 9 : 6), answer: (p) => ({ at: p.at.map((_, i) => i), rot: p.at.map(() => 0), sel: -1 }),
  keys: (p, s, k) => (k === 'r' && s.sel >= 0 ? turn(p, s, s.sel) : null),
  cell: (p, s, i) => { const v = s.at[i]; const k = 100 / (p.n - 1); return { cls: s.sel === i ? 'sel' : '', label: `tile ${v + 1}${s.rot[i] ? `, turned ${s.rot[i] * 90}°` : ''}`, text: h('span', { class: 'jig-tile', style: { backgroundImage: `url(${p.src})`, backgroundSize: `${p.n * 100}% ${p.n * 100}%`, backgroundPosition: `${(v % p.n) * k}% ${Math.floor(v / p.n) * k}%`, transform: `rotate(${s.rot[i] * 90}deg)` } }) }; },
});
export const start = game.start;
