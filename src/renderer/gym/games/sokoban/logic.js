// Sokoban: push every box onto a goal. Levels are found backwards: from the finished room, boxes are
// pulled away as far as they go, so each one can be solved and its shortest solution is known.
import { near, connected, flood } from '../_engine/grid.js';

export const meta = {
  id: 'sokoban',
  name: 'Sokoban',
  blurb: 'Push all the boxes onto the goals. You can push, never pull.',
  howTo: ['Arrow keys move. Walk into a box to push it.', 'You can’t pull, and you can’t push two at once.', 'Undo as often as you like.'],
  skills: ['logic', 'spatial'],
  durationRange: [45, 600],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => ({ w: d <= 2 ? 6 : d <= 6 ? 7 : 8, hh: d <= 4 ? 6 : 7, boxes: [1, 1, 2, 2, 2, 3, 3, 3, 3, 4][d - 1], least: [3, 5, 7, 9, 12, 13, 16, 19, 22, 24][d - 1] });

function room(rng, w, hh) {
  const wall = Array.from({ length: w * hh }, (_, i) => { const x = i % w; const y = Math.floor(i / w); return x === 0 || y === 0 || x === w - 1 || y === hh - 1; }); const nb = near(w, hh);
  for (const i of rng.shuffle([...Array(w * hh).keys()]).slice(0, Math.round(w * hh * 0.3))) if (!wall[i]) { wall[i] = true; if (!connected(nb, (j) => !wall[j])) wall[i] = false; }
  return wall;
}
/** From the solved room, the position that needs the most pushes. */
export function farthest(wall, w, goals, cap) {
  const nb = near(w, wall.length / w); const N = wall.length; const seen = new Map(); let layer = []; let last = [];
  const add = (boxes, at, depth, list) => { const b = new Set(boxes); const area = flood(nb, at, (j) => !wall[j] && !b.has(j)); const key = `${boxes.join()}/${Math.min(...area)}`; if (seen.has(key)) return; const node = { boxes, area, at, depth }; seen.set(key, node); list.push(node); };
  const start = goals.slice().sort((a, b) => a - b); const free = [...Array(N).keys()].filter((i) => !wall[i] && !start.includes(i)); const did = new Set(); for (const i of free) if (!did.has(i)) { add(start, i, 0, layer); flood(nb, i, (j) => !wall[j] && !start.includes(j)).forEach((j) => did.add(j)); }
  for (let depth = 1; layer.length && seen.size < cap; depth++) {
    const next = []; last = layer;
    for (const node of layer) { const b = new Set(node.boxes); for (const box of node.boxes) for (const dir of [1, -1, w, -w]) { const me = box + dir; const back = me + dir; if (!node.area.has(me) || wall[back] || b.has(back) || back < 0 || back >= N) continue; add(node.boxes.map((x) => (x === box ? me : x)).sort((p, q) => p - q), back, depth, next); } if (seen.size > cap) break; }
    if (seen.size > cap) { return { ...last[0], all: last, complete: true }; } layer = next;
  }
  return { ...last[0], all: last };
}
export function generate(rng, d) {
  const { w, hh, boxes, least } = setup(d); let best = null;
  for (let t = 0; t < 60; t++) {
    const wall = room(rng, w, hh); const nb = near(w, hh); const open = rng.shuffle([...Array(w * hh).keys()].filter((i) => !wall[i])); if (open.length < boxes * 4) continue; const goals = open.slice(0, boxes);
    const far = farthest(wall, w, goals, 2500 * boxes); const pick = rng.pick(far.all.length ? far.all : [far]); if (pick.boxes.some((b) => goals.includes(b) && nb[b].every((j) => wall[j]))) continue;
    const p = { w, hh, wall, goals, boxes: pick.boxes, me: rng.pick([...pick.area]), pushes: pick.depth }; if (!best || p.pushes > best.pushes) best = p; if (p.pushes >= least) return p;
  }
  return best;
}
export const init = (p) => ({ boxes: p.boxes.slice(), me: p.me, pushes: 0 });
export function move(p, s, dir) { const v = { left: -1, right: 1, up: -p.w, down: p.w }[dir]; const to = s.me + v; if (p.wall[to]) return null; if (!s.boxes.includes(to)) return { ...s, me: to }; const next = to + v; if (p.wall[next] || s.boxes.includes(next)) return null; return { boxes: s.boxes.map((b) => (b === to ? next : b)), me: to, pushes: s.pushes + 1 }; }
export const solved = (p, s) => s.boxes.every((b) => p.goals.includes(b));
/** A box in a corner that isn't a goal can never move again. */
export const stuck = (p, s) => s.boxes.some((b) => !p.goals.includes(b) && (p.wall[b - 1] || p.wall[b + 1]) && (p.wall[b - p.w] || p.wall[b + p.w]));
/** Pushes that solve it, found by search (for the tests). */
export function fewest(p) { const nb = near(p.w, p.hh); let layer = [{ boxes: p.boxes.slice().sort((a, b) => a - b), at: p.me }]; const seen = new Set(); for (let depth = 0; layer.length; depth++) { const next = []; for (const q of layer) { if (q.boxes.every((b) => p.goals.includes(b))) return depth; const b = new Set(q.boxes); const area = flood(nb, q.at, (j) => !p.wall[j] && !b.has(j)); const key = `${q.boxes.join()}/${Math.min(...area)}`; if (seen.has(key)) continue; seen.add(key); for (const box of q.boxes) for (const v of [1, -1, p.w, -p.w]) if (area.has(box - v) && !p.wall[box + v] && !b.has(box + v)) next.push({ boxes: q.boxes.map((x) => (x === box ? box + v : x)).sort((m, n) => m - n), at: box }); } layer = next; } return null; }
