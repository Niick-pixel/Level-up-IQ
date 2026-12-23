import { meta, makeRounds, credit } from './logic.js';
import { roundsGame } from '../_engine/rounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
const WHY = { light: 'Its colour was different.', turn: 'It was turned.', size: 'It had another size.' };
export const game = roundsGame({ meta, makeRounds, score: (got, d) => { const mean = got.reduce((a, b) => a + b, 0) / got.length; return { score: Math.round(mean * got.length * 50 * (1 + d / 5)), accuracy: got.filter(Boolean).length / got.length, performance: mean }; }, play(box, r, t) {
  let ms = 0; const px = Math.min(84, Math.floor(460 / r.n)); const fillBar = h('div', { class: 'g-timefill' });
  const end = (i) => { const c = credit(i === r.at, ms, r.limit); cells[r.at].classList.add('right'); if (i >= 0 && i !== r.at) cells[i].classList.add('wrong'); t.done(c, c ? `Found in ${(ms / 1000).toFixed(1)} s.` : `${i < 0 ? 'Time is up. ' : ''}${WHY[r.kind]}`, c ? 650 : 1500); };
  const cells = Array.from({ length: r.n * r.n }, (_, i) => { const odd = i === r.at ? r.by : 0; const light = 60 + (r.kind === 'light' ? odd : 0); const size = r.kind === 'size' ? 1 + odd / 100 : 1; return h('button', { type: 'button', class: 'odd', 'aria-label': `Row ${Math.floor(i / r.n) + 1}, column ${(i % r.n) + 1}`, onclick: () => end(i) }, h('i', { style: { background: `hsl(${r.hue} 45% ${light}%)`, transform: `rotate(${r.turn + (r.kind === 'turn' ? odd : 0)}deg) scale(${size})` } })); });
  fill(box, h('div', { class: 'odd-grid', style: { gridTemplateColumns: `repeat(${r.n}, ${px}px)`, gridAutoRows: `${px}px` } }, cells), h('div', { class: 'g-timebar' }, fillBar)); t.every((_dt, total) => { ms = total; fillBar.style.transform = `scaleX(${Math.max(0, 1 - total / r.limit)})`; if (total >= r.limit) end(-1); });
} });
export const start = game.start;
