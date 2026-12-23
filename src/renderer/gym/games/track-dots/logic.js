// Track the dots: a few dots light up, then all look the same and move. Keep your eye on yours.

export const meta = {
  id: 'track-dots',
  name: 'Track the dots',
  blurb: 'A few dots light up, then everything moves. Keep track of yours.',
  howTo: ['Remember the dots that light up.', 'They start to move and all look the same.', 'When they stop, click the ones that were yours.'],
  skills: ['attention'],
  durationRange: [60, 150],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const W = 620; export const H = 380; export const R = 16;
export const setup = (d) => ({ dots: [6, 7, 8, 8, 9, 10, 10, 11, 12, 13][d - 1], mine: [2, 2, 3, 3, 3, 4, 4, 4, 5, 5][d - 1], speed: 70 + d * 15, ms: 4200 + d * 350 });
export function makeRounds(rng, d) { const s = setup(d); return Array.from({ length: 6 }, () => { const dots = []; for (let t = 0; dots.length < s.dots && t < 4000; t++) { const x = rng.int(R + 6, W - R - 6); const y = rng.int(R + 6, H - R - 6); if (dots.every((o) => Math.hypot(o.x - x, o.y - y) > R * 3)) { const a = rng.next() * Math.PI * 2; dots.push({ x, y, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed }); } } return { dots, mine: s.mine, ms: s.ms }; }); }
/** One step of dt ms: walls and dots bounce, so dots never cover each other. */
export function step(dots, dt) {
  const t = dt / 1000; const out = dots.map((o) => ({ ...o, x: o.x + o.vx * t, y: o.y + o.vy * t }));
  for (const o of out) { if (o.x < R) { o.x = R; o.vx = Math.abs(o.vx); } if (o.x > W - R) { o.x = W - R; o.vx = -Math.abs(o.vx); } if (o.y < R) { o.y = R; o.vy = Math.abs(o.vy); } if (o.y > H - R) { o.y = H - R; o.vy = -Math.abs(o.vy); } }
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) { const a = out[i]; const b = out[j]; const dx = b.x - a.x; const dy = b.y - a.y; const q = Math.hypot(dx, dy) || 1; if (q >= R * 2.1) continue; const nx = dx / q; const ny = dy / q; const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (v > 0) { a.vx -= v * nx; a.vy -= v * ny; b.vx += v * nx; b.vy += v * ny; } const push = (R * 2.1 - q) / 2; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push; }
  return out;
}
