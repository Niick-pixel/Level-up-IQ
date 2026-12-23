import { meta, makeRounds, SURE, credit, report, score } from './logic.js';
import { roundsGame, choices } from '../_engine/rounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
const said = new WeakMap(); // the answers of one game, kept by its list of results
export const game = roundsGame({ meta, makeRounds, score, wait: 1700, play(box, r, t) {
  const list = said.get(t.results) || []; said.set(t.results, list);
  const ask = h('h3', { class: 'quiz-prompt' }, r.q);
  fill(box, ask, choices(t, r.options, (i) => t.after(120, () => fill(box, ask, h('p', { class: 'hs-pick' }, `Your answer: ${r.options[i]}`), h('p', { class: 'muted' }, 'How sure are you?'), choices(t, SURE.map((s) => `${s} %`), (k) => { const right = i === r.answer; list.push({ sure: SURE[k], right }); const last = t.index === t.total - 1; t.done(credit(SURE[k], right), `${right ? 'Right' : `No: ${r.options[r.answer]}`}. You were ${SURE[k]} % sure.${last ? ` ${report(list).text}` : ''}`, last ? 6000 : undefined); })))));
} });
export const start = game.start;
