// Percent sprint: percentages the way you meet them: discounts, tips, rises, shares.

export const meta = {
  id: 'percent-sprint',
  name: 'Percent sprint',
  blurb: 'Discounts, tips and rises, worked out in your head.',
  howTo: ['Type the answer and press Enter.', 'Every answer is a whole number, or has one decimal at most.'],
  skills: ['math'],
  durationRange: [60, 240],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const COUNT = 10;
const STEP = [[10, 50], [10, 25, 50], [10, 20, 25, 50], [5, 10, 15, 20, 25, 75], [5, 15, 30, 35, 40, 60], [12, 15, 35, 45, 55, 65], [8, 12, 18, 35, 45, 85], [6, 14, 18, 22, 36, 48], [7, 13, 17, 23, 37, 64], [9, 13, 17, 27, 43, 68]];
const tidy = (x) => Math.round(x * 1000) / 1000;
/** An amount for which p percent has at most one decimal. */
export function amountFor(rng, p, d) { const top = [100, 200, 200, 400, 600, 600, 800, 900, 900, 990][d - 1]; for (;;) { const a = rng.int(2, top / 10) * 10; if (Number.isInteger(tidy((a * p) / 10))) return a; } }
const KINDS = [
  (r, p, a) => ({ prompt: `What is ${p} % of ${a}?`, answer: (a * p) / 100, explain: `${a} × ${p} ÷ 100` }),
  (r, p, a) => ({ prompt: `A coat costs $${a}. It is ${p} % off. What do you pay?`, answer: a - (a * p) / 100, explain: `${p} % of ${a} is ${tidy((a * p) / 100)}; take it off ${a}` }),
  (r, p, a) => ({ prompt: `The bill is $${a} and you tip ${p} %. What is the total?`, answer: a + (a * p) / 100, explain: `${p} % of ${a} is ${tidy((a * p) / 100)}; add it to ${a}` }),
  (r, p, a) => ({ prompt: `${tidy((a * p) / 100)} out of ${a}: how many percent is that?`, answer: p, explain: `${tidy((a * p) / 100)} ÷ ${a} × 100` }),
  (r, p, a) => ({ prompt: `After a rise of ${p} % the rent is $${tidy(a + (a * p) / 100)}. What was it before?`, answer: a, explain: `Divide by ${tidy(1 + p / 100)}, not “take off ${p} %”` }),
  (r, p, a) => ({ prompt: `${tidy((a * p) / 100)} is ${p} % of what number?`, answer: a, explain: `${tidy((a * p) / 100)} ÷ ${p} × 100` }),
];
export function makeItems(rng, d) { const kinds = d <= 2 ? 2 : d <= 4 ? 4 : 6; return Array.from({ length: COUNT }, (_, i) => { const p = rng.pick(STEP[d - 1]); const a = amountFor(rng, p, d); const q = KINDS[(i + rng.int(0, 1)) % kinds](rng, p, a); const answer = tidy(q.answer); return { ...q, answer, answerText: String(answer), inputmode: 'decimal', check: (t) => Math.abs(Number(t.replace(/[$%\s]/g, '').replace(',', '.')) - answer) < 0.001 }; }); }
