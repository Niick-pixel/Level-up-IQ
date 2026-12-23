// Count the crowd: people walk into a house and out again. How many are still inside?

export const meta = {
  id: 'count-crowd',
  name: 'Count the crowd',
  blurb: 'People go into the house and leave it again. How many are inside?',
  howTo: ['Watch who goes in on the left and who comes out on the right.', 'Keep the number in your head.', 'At the end, say how many are inside.'],
  skills: ['attention', 'memory'],
  durationRange: [45, 180],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => ({ moves: 5 + d, ms: 1500 - d * 95, group: d <= 2 ? 1 : d <= 6 ? 2 : 3, both: d >= 6 });
export function makeRounds(rng, d) { const s = setup(d); return Array.from({ length: 5 }, () => { let inside = rng.int(0, Math.min(4, d)); const from = inside; const moves = []; for (let k = 0; k < s.moves; k++) { const out = inside && rng.chance(0.45) ? rng.int(1, Math.min(s.group, inside)) : 0; const come = !out || (s.both && rng.chance(0.5)) ? rng.int(1, s.group) : 0; inside += come - out; moves.push({ in: come, out }); } return { from, moves, ms: s.ms, answer: inside }; }); }
