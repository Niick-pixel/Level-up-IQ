// Cube nets: fold a flat pattern into a cube in your head.

export const meta = {
  id: 'cube-nets',
  name: 'Cube nets',
  blurb: 'Fold the flat pattern into a cube in your head.',
  howTo: ['Picture the squares folding up into a cube.', 'Say which face ends up where, or which pattern closes.', 'Number keys work too.'],
  skills: ['spatial'],
  durationRange: [60, 240],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const COUNT = 8;
const key = (c) => c.join(); const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** Folds a net: gives each square the direction its face ends up looking, or null when two land on the same side. */
export function foldNet(net) {
  const has = new Map(net.map((c, i) => [key(c), i])); const face = new Array(net.length); const neg = (v) => v.map((x) => -x || 0); const seen = new Set([0]); face[0] = { n: [0, 0, 1], r: [1, 0, 0], d: [0, 1, 0] }; const todo = [0];
  while (todo.length) { const i = todo.pop(); const { n, r, d } = face[i]; D.forEach(([dx, dy], k) => { const j = has.get(key([net[i][0] + dx, net[i][1] + dy])); if (j === undefined || seen.has(j)) return; seen.add(j); todo.push(j); face[j] = k === 0 ? { n: r, r: neg(n), d } : k === 1 ? { n: neg(r), r: n, d } : k === 2 ? { n: d, r, d: neg(n) } : { n: neg(d), r, d: n }; }); }
  return seen.size === net.length && new Set(face.map((f) => key(f.n))).size === net.length ? face.map((f) => f.n) : null;
}
const tidy = (net) => { const x = Math.min(...net.map((c) => c[0])); const y = Math.min(...net.map((c) => c[1])); return net.map(([a, b]) => [a - x, b - y]).sort((p, q) => p[1] - q[1] || p[0] - q[0]); };
export const shapeKey = (net) => { let best = null; let t = net; for (let f = 0; f < 2; f++) { for (let k = 0; k < 4; k++) { t = t.map(([x, y]) => [-y, x]); const s = tidy(t).map(key).join(' '); if (!best || s < best) best = s; } t = t.map(([x, y]) => [-x, y]); } return best; };
/** Every way to join six squares (35 without turns and mirror images); eleven of them fold into a cube. */
export const HEXOMINOES = (() => { let layer = [[[0, 0]]]; for (let n = 1; n < 6; n++) { const next = new Map(); for (const s of layer) for (const [x, y] of s) for (const [dx, dy] of D) { const c = [x + dx, y + dy]; if (s.some((q) => q[0] === c[0] && q[1] === c[1])) continue; const t = tidy([...s, c]); const k = shapeKey(t); if (!next.has(k)) next.set(k, t); } layer = [...next.values()]; } return layer; })();
export const NETS = HEXOMINOES.filter(foldNet); export const DUDS = HEXOMINOES.filter((h) => !foldNet(h));
const MARKS = ['★', '●', '▲', '■', '♥', '✚']; const NAMES = { '★': 'the star', '●': 'the circle', '▲': 'the triangle', '■': 'the square', '♥': 'the heart', '✚': 'the cross' };
const spin = (rng, net) => { let t = net; for (let k = rng.int(0, 3); k; k--) t = t.map(([x, y]) => [-y, x]); if (rng.chance(0.5)) t = t.map(([x, y]) => [-x, y]); return tidy(t); }; const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]].map((v) => v || 0);
export function makeQuestions(rng, d) {
  const kinds = d <= 3 ? ['opposite'] : d <= 5 ? ['opposite', 'closes'] : ['closes', 'right', 'opposite']; const count = d >= 7 ? 5 : 4;
  return Array.from({ length: COUNT }, (_, q) => {
    const kind = kinds[q % kinds.length];
    if (kind === 'closes') { const good = rng.pick(NETS); const nets = rng.shuffle([good, ...rng.shuffle(DUDS).slice(0, count - 1)]); return { nets: nets.map((n) => spin(rng, n)), prompt: 'Which one folds into a cube?', options: nets.map((_x, i) => `Pattern ${i + 1}`), answer: nets.indexOf(good), explain: 'In the others two squares land on the same side, and one side stays open.' }; }
    const net = spin(rng, rng.pick(NETS)); const face = foldNet(net); const marks = rng.shuffle(MARKS);
    if (kind === 'opposite') { const a = rng.int(0, 5); const b = face.findIndex((n) => n.every((v, k) => v === -face[a][k] || (v === 0 && face[a][k] === 0))); const options = rng.shuffle([marks[b], ...rng.shuffle(marks.filter((_x, i) => i !== a && i !== b)).slice(0, count - 1)]); return { net, marks, prompt: `Folded up, which face is opposite ${NAMES[marks[a]]} ${marks[a]}?`, options, answer: options.indexOf(marks[b]), explain: 'Opposite faces are never neighbours in the net: in a straight row they are two apart.' }; }
    // the net is seen from outside, so with a on top and b in front, the right side is fixed
    const top = rng.int(0, 5); const front = rng.pick([...Array(6).keys()].filter((i) => i !== top && face[i].some((v, k) => v && !face[top][k]))); const side = cross(face[front], face[top]); const right = face.findIndex((n) => key(n) === key(side)); const options = rng.shuffle([marks[right], ...rng.shuffle(marks.filter((_x, i) => ![top, front, right].includes(i)))]);
    return { net, marks, prompt: `Fold it with the marks on the outside. With ${marks[top]} on top and ${marks[front]} facing you, what is on the right?`, options, answer: options.indexOf(marks[right]), explain: 'Pick a corner where three faces meet and go round it: the order of the marks stays the same.' };
  });
}
