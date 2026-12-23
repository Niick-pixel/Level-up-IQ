// Spelling hive: seven letters, one in the middle that every word needs.

export const meta = {
  id: 'spelling-hive',
  name: 'Spelling hive',
  blurb: 'Seven letters. Find words that all use the one in the middle.',
  howTo: ['Make words of four letters or more. Letters can be used again.', 'Every word needs the letter in the middle.', 'One word uses all seven: find it for extra points.'],
  skills: ['language'],
  durationRange: [90, 600],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

export const PANGRAMS = 'painter captain blanket kitchen machine picture journey weather complain fragile bravely dolphin thunder walking friendly playing central monthly rainbow blacken imagine country chapter cabinet formula general history hundred holiday jumping lantern manager neutral organic orchard outline package patient plastic problem process product quickly railway shelter soldier stadium storage surface teacher thought trading traffic triangle trouble uncover vampire victory village volcano warning workday younger'.split(' ').filter((w) => new Set(w).size === 7);
export const uses = (letters, w) => [...w].every((c) => letters.includes(c));
/** data: { words: string[] of 4 to 9 letters, common: Set } */
export function generate(rng, d, { words, common }) {
  for (;;) { const pan = rng.pick(PANGRAMS); const set = [...new Set(pan)]; const fit = words.filter((w) => uses(set, w)); const ok = set.map((c) => ({ c, all: fit.filter((w) => w.includes(c)), known: fit.filter((w) => w.includes(c) && common.has(w)) })).filter((x) => x.known.length >= 9 && x.all.length >= 40); if (!ok.length) continue; const x = rng.pick(ok); return { mid: x.c, outer: rng.shuffle(set.filter((c) => c !== x.c)), pan, valid: new Set([...x.all, pan]), known: x.known, goal: 5 + d * 2, seconds: 0 }; }
}
export const judge = (p, w) => (w.length < 4 ? 'Four letters or more.' : !uses([p.mid, ...p.outer], w) ? 'That uses other letters.' : !w.includes(p.mid) ? `It needs the ${p.mid.toUpperCase()}.` : p.valid.has(w) ? '' : 'Not in the word list.');
export const points = (w) => (new Set(w).size === 7 ? 10 : w.length - 3);
export const missed = (p, found) => [p.pan, ...p.known].filter((w, i, a) => !found.includes(w) && a.indexOf(w) === i);
