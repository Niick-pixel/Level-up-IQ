// Thought experiments: famous questions with no answer at the back of the book.
import { EXPERIMENTS } from '../_data/deep.js';

export const meta = {
  id: 'thought-experiments',
  name: 'Thought experiments',
  blurb: 'Famous questions with no answer at the back of the book.',
  howTo: ['Read the scene, take a side and give your reasons.', 'Then argue against yourself as well as you can.', 'You rate your own thinking: there is no right answer here.'],
  skills: ['deep-thinking'],
  durationRange: [180, 600],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

const tier = (d) => (d <= 3 ? 1 : d <= 7 ? 2 : 3);
export function makePrompt(rng, d) { const x = rng.pick(EXPERIMENTS.filter((p) => p.level === tier(d))); return { title: x.name, prompt: x.q, steps: ['Say what you think, in one sentence.', 'Give your two best reasons.', 'Give the best reason against you, as its friends would put it.', x.then], checklist: ['I took a side instead of only listing views', 'My reasons would still work in a case that I haven’t thought of', 'The argument against me is one that its friends would accept', 'I answered the last question directly', 'I can say what would change my mind'], minWords: 70 + d * 12 }; }
