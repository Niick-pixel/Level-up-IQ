// Word groups: sixteen words, four groups of four.
import { THEMES, WORDPLAY } from '../_data/themes.js';

export const meta = {
  id: 'word-groups',
  name: 'Word groups',
  blurb: 'Sixteen words. Find the four groups of four.',
  howTo: ['Pick four words that belong together, then press Group.', 'You may be wrong four times.', 'From level 4 some groups are wordplay: “… fish”, “has teeth”.'],
  skills: ['language', 'logic'],
  durationRange: [60, 360],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

export const TRIES = 4; export const wordplay = (d) => (d <= 3 ? 0 : d <= 5 ? 1 : d <= 7 ? 2 : d <= 9 ? 3 : 4);
export function generate(rng, d) {
  const all = { ...THEMES, ...WORDPLAY }; for (;;) { const names = [...rng.shuffle(Object.keys(WORDPLAY)).slice(0, wordplay(d)), ...rng.shuffle(Object.keys(THEMES))].slice(0, 4); const groups = names.map((n) => ({ name: n, words: [] }));
    // a word may fit only one of the four groups, so there is a single answer
    const own = names.map((n, i) => all[n].filter((w) => names.every((m, j) => j === i || !all[m].includes(w)))); if (own.some((o) => o.length < 4)) continue; groups.forEach((g, i) => { g.words = rng.shuffle(own[i]).slice(0, 4); }); const words = rng.shuffle(groups.flatMap((g) => g.words)); return { groups, words }; }
}
export const init = () => ({ pick: [], done: [], slips: 0, last: '' });
export const toggle = (p, s, w) => (s.pick.includes(w) ? { ...s, pick: s.pick.filter((x) => x !== w) } : s.pick.length < 4 ? { ...s, pick: [...s.pick, w] } : null);
export function group(p, s) { if (s.pick.length < 4) return null; const best = Math.max(...p.groups.map((g) => g.words.filter((w) => s.pick.includes(w)).length)); if (best === 4) return { ...s, pick: [], last: '', done: [...s.done, p.groups.findIndex((g) => g.words.includes(s.pick[0]))] }; return { ...s, slips: s.slips + 1, last: best === 3 ? 'One word away.' : 'Those four don’t belong together.' }; }
export const solved = (p, s) => s.done.length === 4; export const lost = (p, s) => s.slips >= TRIES;
