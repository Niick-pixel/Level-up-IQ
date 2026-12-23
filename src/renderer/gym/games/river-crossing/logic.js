// River crossing: get everyone across. The boat is small and some can't be left alone together.
// Each puzzle is a set of rules; a search finds the fewest crossings (and proves it can be done).

export const meta = {
  id: 'river-crossing',
  name: 'River crossing',
  blurb: 'Get everyone across a river with a boat that is too small.',
  howTo: ['Click someone to step in or out of the boat, then Cross.', 'The rules under the river say who can’t be left together.', 'Fewer crossings score higher.'],
  skills: ['logic'],
  durationRange: [45, 360],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

// who: [name, picture]; rows: who can row; seats: how many fit; bad(side, rower on that side?) → why a bank isn't allowed
const pair = (a, b, why) => (here) => (here.includes(a) && here.includes(b) ? why : null);
const outnumbered = (n) => (here) => { const g = here.filter((x) => x < n).length; const r = here.length - g; return g && r > g ? 'The foxes outnumber the hens there.' : null; };
export const PUZZLES = [
  { id: 'wolf', level: 1, name: 'The wolf, the goat and the cabbage', who: [['Farmer', '🧑‍🌾'], ['Wolf', '🐺'], ['Goat', '🐐'], ['Cabbage', '🥬']], seats: 2, rows: [0], rules: ['Only the farmer can row, with one other.', 'Without the farmer, the wolf eats the goat and the goat eats the cabbage.'], bad: (h) => (h.includes(0) ? null : pair(1, 2, 'The wolf would eat the goat.')(h) || pair(2, 3, 'The goat would eat the cabbage.')(h)) },
  { id: 'fox', level: 1, name: 'The fox, the hen and the grain', who: [['Miller', '🧑‍🍳'], ['Fox', '🦊'], ['Hen', '🐔'], ['Grain', '🌾']], seats: 2, rows: [0], rules: ['Only the miller can row, with one other.', 'Without the miller, the fox eats the hen and the hen eats the grain.'], bad: (h) => (h.includes(0) ? null : pair(1, 2, 'The fox would eat the hen.')(h) || pair(2, 3, 'The hen would eat the grain.')(h)) },
  { id: 'scouts', level: 2, name: 'Two parents, two children', who: [['Parent', '🧔'], ['Parent', '👩'], ['Child', '👦'], ['Child', '👧']], seats: 99, weight: [2, 2, 1, 1], load: 2, rows: [0, 1, 2, 3], rules: ['Everyone can row.', 'The boat carries one adult or two children.'], bad: () => null },
  { id: 'family3', level: 3, name: 'Three grown-ups, two children', who: [['Adult', '🧔'], ['Adult', '👩'], ['Adult', '👴'], ['Child', '👦'], ['Child', '👧']], seats: 99, weight: [2, 2, 2, 1, 1], load: 2, rows: [0, 1, 2, 3, 4], rules: ['Everyone can row.', 'The boat carries one adult or two children.'], bad: () => null },
  { id: 'cat', level: 4, name: 'Dog, cat, mouse and cheese', who: [['You', '🧑'], ['Dog', '🐶'], ['Cat', '🐱'], ['Mouse', '🐭'], ['Cheese', '🧀']], seats: 3, rows: [0], rules: ['Only you can row, with up to two others.', 'Without you: the dog chases the cat, the cat chases the mouse, the mouse eats the cheese.'], bad: (h) => (h.includes(0) ? null : pair(1, 2, 'The dog would chase the cat.')(h) || pair(2, 3, 'The cat would chase the mouse.')(h) || pair(3, 4, 'The mouse would eat the cheese.')(h)) },
  { id: 'hens2', level: 4, name: 'Two hens, two foxes', who: [['Hen', '🐔'], ['Hen', '🐔'], ['Fox', '🦊'], ['Fox', '🦊']], seats: 2, rows: [0, 1, 2, 3], rules: ['Two fit in the boat, and everyone can row.', 'Foxes may never outnumber hens on a bank that has hens.'], bad: outnumbered(2) },
  { id: 'hens3', level: 6, name: 'Three hens, three foxes', who: [['Hen', '🐔'], ['Hen', '🐔'], ['Hen', '🐔'], ['Fox', '🦊'], ['Fox', '🦊'], ['Fox', '🦊']], seats: 2, rows: [0, 1, 2, 3, 4, 5], rules: ['Two fit in the boat, and everyone can row.', 'Foxes may never outnumber hens on a bank that has hens.'], bad: outnumbered(3) },
  { id: 'onerows', level: 8, name: 'Three hens, three foxes, one of which rows', who: [['Hen', '🐔'], ['Hen', '🐔'], ['Hen', '🐔'], ['Rowing fox', '🦊'], ['Fox', '🦊'], ['Fox', '🦊']], seats: 2, rows: [0, 1, 2, 3], rules: ['Two fit in the boat. All hens can row, but only one fox (the first).', 'Foxes may never outnumber hens on a bank that has hens.'], bad: outnumbered(3) },
  { id: 'guards2', level: 5, name: 'Two owners, two shy dogs', who: [['Ana', '👩'], ['Ana’s dog', '🐕'], ['Ben', '👨'], ['Ben’s dog', '🐩']], seats: 2, rows: [0, 1, 2, 3], rules: ['Two fit in the boat, and everyone (dogs too) can row.', 'A dog won’t stay with another owner unless its own owner is there.'], bad: shy(2) },
  { id: 'guards3', level: 7, name: 'Three owners, three shy dogs', who: [['Ana', '👩'], ['Ana’s dog', '🐕'], ['Ben', '👨'], ['Ben’s dog', '🐩'], ['Cleo', '👵'], ['Cleo’s dog', '🐶']], seats: 2, rows: [0, 1, 2, 3, 4, 5], rules: ['Two fit in the boat, and everyone (dogs too) can row.', 'A dog won’t stay with another owner unless its own owner is there.'], bad: shy(3) },
  { id: 'hens4', level: 9, name: 'Four hens, four foxes, a boat for three', who: [...Array.from({ length: 4 }, () => ['Hen', '🐔']), ...Array.from({ length: 4 }, () => ['Fox', '🦊'])], seats: 3, rows: [0, 1, 2, 3, 4, 5, 6, 7], rules: ['Three fit in the boat, and everyone can row.', 'Foxes may never outnumber hens on a bank that has hens.'], bad: outnumbered(4) },
  { id: 'hens5', level: 10, name: 'Five hens, five foxes, a boat for three', who: [...Array.from({ length: 5 }, () => ['Hen', '🐔']), ...Array.from({ length: 5 }, () => ['Fox', '🦊'])], seats: 3, rows: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], rules: ['Three fit in the boat, and everyone can row.', 'Foxes may never outnumber hens on a bank that has hens.'], bad: outnumbered(5) },
];
function shy() { return (here) => { for (const x of here) if (x % 2 && !here.includes(x - 1) && here.some((y) => y % 2 === 0)) return 'A shy dog would be left with another owner.'; return null; }; }

/** state: side of each (0 start, 1 far), where the boat is, who sits in it, crossings so far. */
export const init = (p) => ({ at: p.who.map(() => 0), boat: 0, on: [], trips: 0 });
export function boatOk(p, on) { if (!on.length) return 'Someone has to row.'; if (on.length > p.seats || (p.weight && on.reduce((a, x) => a + p.weight[x], 0) > p.load)) return 'Too heavy for the boat.'; if (!on.some((x) => p.rows.includes(x))) return 'Nobody in the boat can row.'; return null; }
/** Rows across. Returns { state } or { why } when a bank would go wrong. */
export function cross(p, s) {
  const no = boatOk(p, s.on); if (no) return { why: no }; const at = s.at.map((v, i) => (s.on.includes(i) ? 1 - v : v));
  for (const side of [0, 1]) { const why = p.bad(at.flatMap((v, i) => (v === side ? [i] : []))); if (why) return { why }; }
  return { state: { at, boat: 1 - s.boat, on: [], trips: s.trips + 1 } };
}
export const solved = (p, s) => s.at.every((v) => v === 1);
export function fewest(p) {
  const seen = new Set(); let layer = [init(p)]; const groups = []; const add = (from, on) => { if (on.length) groups.push(on); if (on.length < Math.min(p.seats, p.weight ? p.load : 9)) for (let i = from; i < p.who.length; i++) add(i + 1, [...on, i]); }; add(0, []);
  for (let n = 0; layer.length; n++) { const next = []; for (const s of layer) { if (solved(p, s)) return n; for (const on of groups) if (on.every((i) => s.at[i] === s.boat)) { const r = cross(p, { ...s, on }); if (r.state) { const k = r.state.at.join('') + r.state.boat; if (!seen.has(k)) { seen.add(k); next.push(r.state); } } } } layer = next; } return null;
}
export function generate(rng, d) { const near = Math.min(...PUZZLES.map((p) => Math.abs(p.level - d))); const p = rng.pick(PUZZLES.filter((q) => Math.abs(q.level - d) <= Math.max(1, near))); return { ...p, best: fewest(p) }; }
