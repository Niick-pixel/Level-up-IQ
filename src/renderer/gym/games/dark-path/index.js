import { meta, makeRounds, credit } from './logic.js';
import { roundsGame } from '../_engine/rounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
export const game = roundsGame({ meta, makeRounds, play(box, r, t) {
  const { n, path } = r; let at = 0; let slips = 0; let walking = false; const px = Math.min(68, Math.floor(480 / n)); const cells = Array.from({ length: n * n }, (_, i) => h('button', { type: 'button', class: 'dp', 'aria-label': `Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}`, onclick: () => go(i) }));
  const draw = (all) => cells.forEach((c, i) => { const k = path.indexOf(i); c.className = `dp${all && k >= 0 ? ' lit' : ''}${!all && k >= 0 && k <= at ? ' done' : ''}${k === 0 ? ' first' : ''}${k === path.length - 1 ? ' last' : ''}${!all && k === at ? ' me' : ''}`; });
  function go(i) { if (!walking || i === path[at]) return; if (i === path[at + 1]) { at++; draw(false); if (at === path.length - 1) { walking = false; draw(true); t.done(credit(slips), slips ? `There, after ${slips} wrong ${slips === 1 ? 'step' : 'steps'}.` : 'Perfect.'); } return; } const near = Math.abs((i % n) - (path[at] % n)) + Math.abs(Math.floor(i / n) - Math.floor(path[at] / n)) === 1; if (!near) return; slips++; cells[i].classList.add('bad'); walking = false; if (slips >= 4) { draw(true); t.done(0, 'This was the path.', 2000); return; } t.say('Not there. Back to the start.', 'bad'); t.after(650, () => { at = 0; walking = true; draw(false); }); }
  t.key((e) => { const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!v) return; e.preventDefault(); const x = (path[at] % n) + v[0]; const y = Math.floor(path[at] / n) + v[1]; if (x >= 0 && y >= 0 && x < n && y < n) go(y * n + x); });
  fill(box, h('div', { class: 'dp-grid', style: { gridTemplateColumns: `repeat(${n}, ${px}px)`, gridAutoRows: `${px}px` } }, cells)); draw(true); t.say('Remember the path.'); t.after(r.ms, () => { walking = true; draw(false); t.say('Walk it.'); });
} });
export const start = game.start;
