import { meta, makeRounds, fits, credit } from './logic.js';
import { roundsGame } from '../_engine/rounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
export const game = roundsGame({ meta, makeRounds, play(box, r, t) {
  let es = null; let en = null; let left = r.pairs.length; let slips = 0; let open = true;
  const pick = (side, b, w) => { if (!open) return; if (side === 'es') { es?.b.classList.remove('sel'); es = { b, w }; } else { en?.b.classList.remove('sel'); en = { b, w }; } b.classList.add('sel'); if (!es || !en) return; const [a, c] = [es, en]; es = null; en = null; [a.b, c.b].forEach((x) => x.classList.remove('sel')); if (fits(r, a.w, c.w)) { [a.b, c.b].forEach((x) => { x.disabled = true; x.classList.add('right'); }); t.say(`${a.w} = ${c.w}`, 'ok'); left--; if (!left) { open = false; t.done(credit(slips, r.pairs.length), slips ? `${slips} wrong ${slips === 1 ? 'pair' : 'pairs'}.` : 'All right the first time!'); } } else { slips++; t.say(`${a.w} is not “${c.w}”.`, 'bad'); [a.b, c.b].forEach((x) => { x.classList.add('wrong'); t.after(500, () => x.classList.remove('wrong')); }); } };
  const col = (side, list) => h('div', { class: 'sp-col', lang: side }, list.map((w) => { const b = h('button', { type: 'button', class: 'btn', onclick: () => pick(side, b, w) }, w); return b; })); fill(box, h('div', { class: 'sp' }, col('es', r.left), col('en', r.right)));
} });
export const start = game.start;
