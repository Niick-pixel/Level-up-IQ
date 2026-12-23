// How sure are you? Two answers, and how sure you are. Trains calibration: 80 % sure should be right 8 times in 10.
import { TRIVIA } from '../_data/trivia.js';

export const meta = {
  id: 'how-sure',
  name: 'How sure are you?',
  blurb: 'Answer, and say how sure you are. Being honest scores best.',
  howTo: ['Pick one of two answers, then say how sure you are, from 50 % (a guess) to 99 %.', 'Being right and sure gives most points; being wrong and sure costs most.', 'The scoring can’t be tricked: saying what you really believe is always best.', 'At the end you see how your feeling matched the facts.'],
  skills: ['deep-thinking', 'knowledge'],
  durationRange: [90, 300],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

export const SURE = [50, 60, 70, 80, 90, 99]; export const count = (d) => 9 + Math.min(6, d);
/** Quadratic (Brier) scoring: the credit you can expect is highest when you say what you believe. */
export const credit = (sure, right) => 1 - (right ? 1 - sure / 100 : sure / 100) ** 2;
export function makeRounds(rng, d) { const list = rng.shuffle(TRIVIA).slice(0, count(d)); return list.map((q) => { const right = q.a; const wrong = rng.pick(q.wrong); const options = rng.shuffle([right, wrong]); return { q: q.q, options, answer: options.indexOf(right) }; }); }
export function report(list) { const n = list.length || 1; const sure = Math.round(list.reduce((a, r) => a + r.sure, 0) / n); const right = Math.round((list.filter((r) => r.right).length / n) * 100); const gap = sure - right; return { sure, right, gap, text: `On average you were ${sure} % sure and right ${right} % of the time: ${Math.abs(gap) <= 7 ? 'well matched.' : gap > 0 ? 'surer than you should be.' : 'you know more than you think.'}` }; }
export function score(got, d) { const mean = got.reduce((a, b) => a + b, 0) / got.length; const performance = Math.max(0, Math.min(1, (mean - 0.6) / 0.36)); return { score: Math.round(performance * 600 * (1 + d / 10)), accuracy: got.filter((g) => g >= 0.75).length / got.length, performance }; }
