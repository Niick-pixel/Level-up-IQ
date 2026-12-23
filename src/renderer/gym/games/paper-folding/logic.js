// Paper folding: a square sheet is folded, punched once, and opened again. Where are the holes?

export const meta = {
  id: 'paper-folding',
  name: 'Paper folding',
  blurb: 'A sheet is folded and punched. How does it look unfolded?',
  howTo: ['Follow the folds from left to right, then the punch.', 'Pick the sheet as it looks when opened.', 'Number keys work too.'],
  skills: ['spatial'],
  durationRange: [60, 240],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const N = 4; export const COUNT = 6;
export const folds = (d) => (d <= 2 ? 1 : d <= 6 ? 2 : 3); export const punches = (d) => (d <= 4 ? 1 : 2);
const FOLD = { right: 'left half over to the right', left: 'right half over to the left', down: 'top half down', up: 'bottom half up' };
/** Where each cell of the sheet lies after the folds. box: the part still covered [x1, y1, x2, y2). */
export function fold(state, dir) {
  const [x1, y1, x2, y2] = state.box; const mx = (x1 + x2) / 2; const my = (y1 + y2) / 2; const across = dir === 'left' || dir === 'right';
  const at = state.at.map(([x, y]) => { if (across) { const over = dir === 'right' ? x < mx : x >= mx; return over ? [2 * mx - 1 - x, y] : [x, y]; } const over = dir === 'down' ? y < my : y >= my; return over ? [x, 2 * my - 1 - y] : [x, y]; });
  return { at, box: dir === 'right' ? [mx, y1, x2, y2] : dir === 'left' ? [x1, y1, mx, y2] : dir === 'down' ? [x1, my, x2, y2] : [x1, y1, x2, my] };
}
export const flat = () => ({ at: Array.from({ length: N * N }, (_, i) => [i % N, Math.floor(i / N)]), box: [0, 0, N, N] });
export const holes = (state, spots) => state.at.flatMap(([x, y], i) => (spots.some(([a, b]) => a === x && b === y) ? [i] : []));
export function makeQuestions(rng, d) {
  const out = []; const seen = new Set();
  while (out.length < COUNT) {
    let s = flat(); const steps = [s]; const names = []; while (names.length < folds(d)) { const [x1, y1, x2, y2] = s.box; const can = [...(x2 - x1 > 1 ? ['left', 'right'] : []), ...(y2 - y1 > 1 ? ['up', 'down'] : [])]; const dir = rng.pick(can); s = fold(s, dir); steps.push(s); names.push(dir); }
    const [x1, y1, x2, y2] = s.box; const cells = []; for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) cells.push([x, y]); const spots = rng.shuffle(cells).slice(0, Math.min(punches(d), cells.length - 1) || 1); const right = holes(s, spots); const key = names.join() + right.join(); if (seen.has(key)) continue; seen.add(key);
    // wrong answers: one fold forgotten, a mirror mistake, one hole moved
    const wrong = new Set(); const add = (list) => { const k = [...new Set(list)].sort((a, b) => a - b).join(); if (k !== right.slice().sort((a, b) => a - b).join() && k) wrong.add(k); }; for (const t of steps.slice(0, -1)) add(holes(t, spots)); add(right.map((i) => i - (i % N) + N - 1 - (i % N))); add(right.map((i) => (N - 1 - Math.floor(i / N)) * N + (i % N)));
    for (let t = 0; wrong.size < 12 && t < 200; t++) { const list = right.slice(); list[rng.int(0, list.length - 1)] = rng.int(0, N * N - 1); if (new Set(list).size === list.length) add(list); }
    const picked = [...wrong].slice(0, 3); const more = rng.shuffle([...wrong].slice(3)).slice(0, (d >= 7 ? 5 : 3) - picked.length); const sheets = rng.shuffle([right.slice().sort((a, b) => a - b).join(), ...picked, ...more]); const answer = sheets.indexOf(right.slice().sort((a, b) => a - b).join());
    out.push({ steps: steps.map((t) => t.box), spots, sheets: sheets.map((k) => k.split(',').map(Number)), prompt: 'Which sheet do you get when you unfold it?', options: sheets.map((_, i) => `Sheet ${i + 1}`), answer, explain: `Folded: ${names.map((x) => FOLD[x]).join(', then ')}. Every layer under the punch gets a hole: ${right.length} in all.` });
  }
  return out;
}
