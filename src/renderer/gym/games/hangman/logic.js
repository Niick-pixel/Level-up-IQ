// Hangman, without the gallows: a flower loses a petal for every wrong letter.
import { THEMES } from '../_data/themes.js';

export const meta = {
  id: 'hangman',
  name: 'Hangman',
  blurb: 'Guess the word letter by letter before the flower loses its petals.',
  howTo: ['Click letters or type them.', 'Each wrong letter costs one petal.', 'The theme is shown on the lower levels.'],
  skills: ['language'],
  durationRange: [30, 180],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

export const setup = (d) => ({ petals: d <= 3 ? 8 : d <= 7 ? 7 : 6, theme: d <= 6 });
const RARE = (w) => new Set(w).size / w.length + [...w].filter((c) => 'jqxzvkwyfb'.includes(c)).length * 0.25 - w.length * 0.03;
export function generate(rng, d) { const { petals, theme } = setup(d); const all = Object.entries(THEMES).flatMap(([t, l]) => l.filter((w) => w.length >= 5).map((w) => ({ w, t }))).sort((a, b) => RARE(a.w) - RARE(b.w)); const size = Math.floor(all.length / 3); const from = Math.floor(((d - 1) / 9) * (all.length - size)); const x = rng.pick(all.slice(from, from + size)); return { word: x.w, theme: theme ? x.t : null, petals }; }
export const init = () => ({ tried: '' }); export const guess = (p, s, c) => (/^[a-z]$/.test(c) && !s.tried.includes(c) ? { tried: s.tried + c } : null);
export const misses = (p, s) => [...s.tried].filter((c) => !p.word.includes(c)).length; export const solved = (p, s) => [...p.word].every((c) => s.tried.includes(c)); export const lost = (p, s) => misses(p, s) >= p.petals;
