// Tangram: the seven classic pieces fill the shape. Shapes are made by joining the pieces edge to edge,
// so each one can be built; any other way that covers it counts too.
import { turned, shift, home } from '../_engine/pieces.js';

export const meta = {
  id: 'tangram',
  name: 'Tangram',
  blurb: 'Build the shape from the seven classic pieces.',
  howTo: ['Drag pieces onto the shape. They snap into place.', 'Right click or R turns a piece. F flips it.', 'Cover the whole shape, with no overlaps.'],
  skills: ['spatial'],
  durationRange: [60, 600],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

const cell = (x, y) => [0, 1, 2, 3].map((q) => `${x},${y},${q}`);
/** The seven pieces as quarter squares: two big triangles, a middle one, two small ones, a square, a slanted one. */
export const TANS = [
  ['0,0,0', '0,0,1', ...cell(1, 0), ...cell(2, 0), '3,0,0', '3,0,3', '1,1,0', '1,1,1', '2,1,0', '2,1,3'],
  ['0,0,0', '0,0,1', ...cell(1, 0), ...cell(2, 0), '3,0,0', '3,0,3', '1,1,0', '1,1,1', '2,1,0', '2,1,3'],
  ['1,0,1', '1,0,2', '0,1,1', '0,1,2', ...cell(1, 1)],
  ['0,0,0', '0,0,1', '1,0,0', '1,0,3'],
  ['0,0,0', '0,0,1', '1,0,0', '1,0,3'],
  ['0,0,1', '0,0,2', '1,0,2', '1,0,3', '0,1,0', '0,1,1', '1,1,0', '1,1,3'],
  ['0,0,0', '0,0,1', '1,0,2', '1,0,3', '1,0,0', '1,0,1', '2,0,2', '2,0,3'],
].map(home);
const COUNT = [3, 4, 4, 5, 5, 6, 6, 7, 7, 7];
const beside = (a) => { const [x, y, q] = a.split(',').map(Number); return [`${x},${y},${(q + 1) % 4}`, `${x},${y},${(q + 3) % 4}`, `${x + [0, 1, 0, -1][q]},${y + [-1, 0, 1, 0][q]},${(q + 2) % 4}`]; };
export function generate(rng, d) {
  const n = COUNT[d - 1]; const use = n === 7 ? [0, 1, 2, 3, 4, 5, 6] : rng.shuffle([0, 1, 2, 3, 4, 5, 6]).slice(0, n).sort((a, b) => a - b); const widest = n <= 4 ? 6 : 8;
  for (;;) {
    const own = new Set(); const at = {}; let ok = true;
    for (const [step, i] of rng.shuffle(use).entries()) {
      let best = null;
      for (let t = 0; t < 40; t++) {
        const rot = rng.int(0, 3); const flip = i === 6 && rng.chance(0.5); const x = step ? rng.int(-4, 8) : 2; const y = step ? rng.int(-4, 8) : 2; const cells = shift(turned(TANS[i], rot, flip), x, y); if (cells.some((c) => own.has(c))) continue;
        const touch = cells.flatMap(beside).filter((c) => own.has(c)).length; if (step && touch < 2) continue; const all = [...own, ...cells].map((c) => c.split(',').map(Number)); const w = Math.max(...all.map((c) => c[0])) - Math.min(...all.map((c) => c[0])) + 1; const hh = Math.max(...all.map((c) => c[1])) - Math.min(...all.map((c) => c[1])) + 1; if (w > widest || hh > widest) continue;
        const good = touch * 2 - (w + hh); if (!best || good > best.good) best = { good, cells, a: { x, y, rot, flip } }; if (!step) break;
      }
      if (!best) { ok = false; break; } best.cells.forEach((c) => own.add(c)); at[i] = best.a;
    }
    if (!ok) continue; const list = [...own]; const p = list.map((c) => c.split(',').map(Number)); const mx = Math.min(...p.map((c) => c[0])); const my = Math.min(...p.map((c) => c[1]));
    return { target: home(list), pieces: use.map((i) => TANS[i]), turn: true, flip: use.includes(6), answer: use.map((i) => ({ ...at[i], x: at[i].x - mx, y: at[i].y - my })), pose: use.map(() => ({ rot: rng.int(0, 3), flip: false })) };
  }
}
