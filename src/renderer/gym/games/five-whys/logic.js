// Five whys: go from a symptom to a cause that you can change.
import { PROBLEMS } from '../_data/deep.js';

export const meta = {
  id: 'five-whys',
  name: 'Five whys',
  blurb: 'Ask “why?” five times, from the symptom down to the cause.',
  howTo: ['Start with the problem and ask why it happens.', 'Ask why again about each answer, five times.', 'End with one small change at the deepest cause you can reach.'],
  skills: ['deep-thinking'],
  durationRange: [180, 600],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

const tier = (d) => (d <= 3 ? 1 : d <= 7 ? 2 : 3);
export function makePrompt(rng, d) { const x = rng.pick(PROBLEMS.filter((p) => p.level === tier(d))); return { title: 'Five whys', prompt: x.q, steps: ['Why does it happen? Write the most likely reason.', 'Why is that so? Do it again until you have five answers.', 'Is there a second chain? Many problems have more than one root.', 'What is the smallest change at the root, and how would you notice that it worked?'], checklist: ['Each “why” explains the line before it, not the problem in general', 'I got past “people are lazy” to something about the situation', 'I checked the chain backwards: if the root were gone, would the problem go too?', 'My last cause is something that somebody can change', 'I named one small change and a sign that it works'], minWords: 60 + d * 10 }; }
