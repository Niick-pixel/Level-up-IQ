import { meta, makeRounds } from './logic.js';
import { roundsGame, study, choices } from '../_engine/rounds.js';
import { h, fill } from '../../../ui/dom.js';

export { meta };
export const game = roundsGame({ meta, makeRounds, play(box, r, t) {
  const ask = () => fill(box, h('h3', { class: 'quiz-prompt' }, r.ask), choices(t, r.options, (i, b) => { b[r.answer].classList.add('right'); if (i !== r.answer) b[i].classList.add('wrong'); t.done(i === r.answer ? 1 : 0, i === r.answer ? 'Correct.' : `It was ${r.options[r.answer]}.`); }));
  if (r.text) fill(box, h('div', { class: 'st-text' }, r.text.map((l) => h('p', {}, l))), study(t, r.ms, ask)); else ask();
} });
export const start = game.start;
