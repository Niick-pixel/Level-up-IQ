// Names and faces: meet a few people, then say who is who. The faces are drawn from the seed.

export const meta = {
  id: 'names-faces',
  name: 'Names and faces',
  blurb: 'Meet some people, then match every face to its name.',
  howTo: ['Look at the faces and their names.', 'Then pick the right name for each face.', 'Tip: tie the name to one odd detail of the face.'],
  skills: ['memory'],
  durationRange: [60, 180],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const peopleFor = (d) => [3, 4, 4, 5, 6, 6, 7, 8, 9, 10][d - 1]; export const studyMs = (d) => peopleFor(d) * (4200 - d * 180);
export const NAMES = 'Ada Amir Anya Bea Bruno Carla Cem Chloe Dante Dara Elio Emma Farid Freya Gita Hugo Ines Ivan Jada Jonas Kaya Kofi Lena Luca Maya Mateo Nadia Nils Omar Oona Pablo Petra Quinn Rosa Ravi Sana Sven Tara Theo Uma Viktor Wanda Yara Yusuf Zoe Zane'.split(' ');
const SKIN = ['#f6d3b5', '#e8b48c', '#c98d5e', '#9a6440', '#6b4229', '#f3c9a5']; const HAIR = ['#241b17', '#5a3825', '#b06a2c', '#e2b65a', '#8d8d93', '#a63d2b', '#d9d9de'];
/** A face as plain choices. Two faces always differ in at least three of them. */
export const face = (rng) => ({ skin: rng.pick(SKIN), hair: rng.pick(HAIR), style: rng.int(0, 6), wide: rng.int(0, 2), eyes: rng.int(0, 2), brow: rng.int(0, 2), nose: rng.int(0, 2), mouth: rng.int(0, 3), glasses: rng.pick([0, 0, 0, 1, 2]), beard: rng.pick([0, 0, 0, 1, 2]), extra: rng.pick([0, 0, 1, 2, 3]), shirt: rng.pick(['#56b4e9', '#e69f00', '#009e73', '#cc79a7', '#7a86ff', '#d55e00']) });
export const differ = (a, b) => Object.keys(a).filter((k) => k !== 'shirt' && a[k] !== b[k]).length;
export function makeRounds(rng, d) {
  const n = peopleFor(d); const people = []; const names = rng.shuffle(NAMES).slice(0, n); while (people.length < n) { const f = face(rng); if (people.every((p) => differ(p.face, f) >= 4)) people.push({ name: names[people.length], face: f }); }
  return rng.shuffle(people.map((_, i) => i)).map((i, k) => { const others = rng.shuffle(names.filter((x) => x !== names[i])).slice(0, Math.min(d >= 6 ? 5 : 3, n - 1)); const options = rng.shuffle([names[i], ...others]); return { people: k ? null : people, ms: studyMs(d), who: people[i], options, answer: options.indexOf(names[i]) }; });
}
