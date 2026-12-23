// Pre-mortem (Gary Klein): imagine the plan has failed, and explain why, before it starts.
import { PLANS } from '../_data/deep.js';

export const meta = {
  id: 'pre-mortem',
  name: 'Pre-mortem',
  blurb: 'The plan has failed. Explain why, before it starts.',
  howTo: ['Imagine that the plan was carried out and went badly wrong.', 'Write down why, as if you were looking back.', 'Then change the plan, so that the likeliest reasons can’t happen.'],
  skills: ['deep-thinking'],
  durationRange: [180, 600],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

const tier = (d) => (d <= 3 ? 1 : d <= 7 ? 2 : 3);
export function makePrompt(rng, d) { const x = rng.pick(PLANS.filter((p) => p.level === tier(d))); const when = rng.pick(['Months later', 'A year later', 'In the end']); return { title: 'Pre-mortem', prompt: `${x.q} ${when} it has clearly failed. What happened?`, steps: ['Write at least five different reasons, as facts in the past: “it failed because…”', 'Mark the likeliest one, and the one that would hurt most.', 'What early sign would you have seen for each of those two?', 'Change the plan: one thing to do before you start, and one rule for when to stop.'], checklist: ['I found reasons of different kinds: people, time, money, luck', 'At least one reason was about my own habits', 'I chose the likeliest and the most harmful, and they aren’t just the first two I wrote', 'I named an early sign that I would really notice', 'The plan is different now from what it was'], minWords: 70 + d * 12 }; }
