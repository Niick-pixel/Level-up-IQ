// A glass of water that sloshes. The surface is a row of springs that pull on their neighbours, so
// a splash at one side travels across and dies out. It only runs while the water is moving.
import { h } from './dom.js';
import { calm } from './glass/quality.js';

const N = 36;

/** @returns {{ el, set(level 0..1) }} */
export function waterGlass(level = 0, label = 'Water') {
  const canvas = h('canvas', {});
  const el = h('div', { class: 'vessel', role: 'img', 'aria-label': label }, canvas);
  const y = new Float32Array(N); const v = new Float32Array(N);
  let shown = level; let target = level; let raf = 0; let t = 0;

  function draw() {
    const dpr = devicePixelRatio || 1;
    const w = el.clientWidth || 108; const hh = el.clientHeight || 136;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(hh * dpr); }
    const c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, hh);
    if (shown < 0.004) return;
    const top = hh - 5 - shown * (hh - 20);
    const line = (depth, lag) => {
      c.beginPath();
      c.moveTo(0, hh);
      for (let i = 0; i < N; i++) c.lineTo((i / (N - 1)) * w, top + depth + (y[(i + lag) % N] * (lag ? 0.6 : 1)));
      c.lineTo(w, hh);
      c.closePath();
    };
    const g = c.createLinearGradient(0, top, 0, hh);
    g.addColorStop(0, '#6fd0ff'); g.addColorStop(1, '#2a6fe0');
    c.globalAlpha = 0.4; c.fillStyle = '#9be1ff'; line(-4, 9); c.fill(); // the far side of the surface
    c.globalAlpha = 0.88; c.fillStyle = g; line(0, 0); c.fill();
    c.globalAlpha = 0.85; c.strokeStyle = '#dff5ff'; c.lineWidth = 1.4; c.beginPath();
    for (let i = 0; i < N; i++) c.lineTo((i / (N - 1)) * w, top + y[i]);
    c.stroke();
    c.globalAlpha = 1;
  }

  function step() {
    t += 1;
    let energy = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < N; i++) {
        const l = y[Math.max(0, i - 1)]; const r = y[Math.min(N - 1, i + 1)];
        v[i] = (v[i] + (l + r - 2 * y[i]) * 0.22 - y[i] * 0.012) * 0.982;
      }
      for (let i = 0; i < N; i++) { y[i] += v[i]; energy += v[i] * v[i] + y[i] * y[i] * 0.01; }
    }
    shown += (target - shown) * 0.09;
    draw();
    raf = energy > 0.02 || Math.abs(target - shown) > 0.002 ? requestAnimationFrame(step) : 0;
  }

  function set(next) {
    const rise = next - target;
    target = Math.min(1, Math.max(0, next));
    if (calm.matches) { shown = target; draw(); return; }
    // pouring pushes the middle down and the sides up; drinking tips it
    for (let i = 0; i < N; i++) v[i] += rise > 0 ? -Math.cos((i / (N - 1) - 0.5) * Math.PI * 2) * 2.6 : (i / (N - 1) - 0.5) * 5;
    if (!raf) raf = requestAnimationFrame(step);
  }
  requestAnimationFrame(draw);
  return { el, set };
}
