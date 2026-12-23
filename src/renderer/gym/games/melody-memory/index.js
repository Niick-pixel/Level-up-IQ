import { meta, makeRounds, hz } from './logic.js';
import { roundsGame, choices } from '../_engine/rounds.js';
import { pitch } from '../../../ui/sounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
export const game = roundsGame({ meta, makeRounds, play(box, r, t) {
  const rows = [r.first, r.second].map((m) => h('div', { class: 'ml-row' }, m.map((s) => h('i', { style: { '--b': `${Math.round(((s + 6) / 28) * 76)}px` } })))); const show = !t.sound;
  const run = (k, then) => { const m = k ? r.second : r.first; m.forEach((s, i) => t.after(i * r.beat, () => { if (t.sound) pitch(hz(s), r.beat / 1000); const dots = [...rows[k].children]; dots.forEach((x, j) => x.classList.toggle('on', j === i)); if (show) dots[i].classList.add('seen'); })); t.after(m.length * r.beat + 350, () => { [...rows[k].children].forEach((x) => x.classList.remove('on', 'seen')); then(); }); };
  const ask = () => { box.append(choices(t, ['Same tune', 'Different'], (i, b) => { const ok = (i === 0) === r.same; b[r.same ? 0 : 1].classList.add('right'); if (!ok) b[i].classList.add('wrong'); rows.forEach((x) => x.classList.add('open')); if (!r.same) rows[1].children[r.at].classList.add('odd'); t.done(ok ? 1 : 0, r.same ? 'The same tune.' : `Note ${r.at + 1} was different.`, 1900); })); };
  fill(box, h('div', { class: 'ml' }, h('span', { class: 'muted small' }, 'First'), rows[0], h('span', { class: 'muted small' }, `Second${r.key ? ' (starts on another note)' : ''}`), rows[1])); t.after(500, () => run(0, () => t.after(500, () => run(1, ask))));
} });
export const start = game.start;
