// Broken calculator: only some keys work. Make the number on the display in as few presses as you can.

export const meta = {
  id: 'broken-calculator',
  name: 'Broken calculator',
  blurb: 'Half the keys are broken. Still make the number.',
  howTo: ['Only the bright keys work.', 'Press them to show the target. = is pressed for you.', 'Fewer presses score higher.'],
  skills: ['math', 'logic'],
  durationRange: [45, 300],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => ({ digits: d <= 3 ? 4 : d <= 6 ? 3 : 2, ops: d <= 2 ? ['+', '−'] : d <= 5 ? ['+', '−', '×'] : ['+', '×', '−', '÷'].slice(0, d % 2 ? 3 : 4), max: [30, 60, 99, 120, 200, 250, 350, 500, 750, 999][d - 1], least: [3, 3, 4, 4, 5, 5, 5, 6, 6, 7][d - 1] });
export const CAP = 9999;
export const apply = (a, op, b) => (op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : b && a % b === 0 ? a / b : null);
/** Fewest key presses to show each number: breadth-first over what the calculator can hold. */
export function reach(keys, max, depth) {
  const digits = keys.filter((k) => /\d/.test(k)); const ops = keys.filter((k) => !/\d/.test(k)); const best = new Map(); const nums = new Map(); let layer = digits.filter((x) => x !== '0').map(Number); for (let len = 1; len <= 3; len++) { layer.forEach((v) => { if (!nums.has(v)) nums.set(v, len); }); layer = layer.flatMap((v) => digits.map((x) => v * 10 + Number(x))).filter((v) => v <= max); } if (digits.includes('0')) nums.set(0, 1);
  const by = []; nums.forEach((len, v) => { if (v) (by[len] ||= []).push(v); }); // the display works left to right, like a simple calculator
  for (let n = 1; n <= depth; n++) for (const v of new Set(by[n] || [])) { if (best.has(v)) continue; best.set(v, n); for (const op of ops) nums.forEach((len, b) => { if (n + 1 + len > depth) return; const r = apply(v, op, b); if (r == null || r < 0 || r > CAP || best.has(r)) return; (by[n + 1 + len] ||= []).push(r); }); }
  return best;
}
export function generate(rng, d) {
  const { digits, ops, max, least } = setup(d);
  for (;;) { const keys = [...rng.shuffle([...'0123456789']).slice(0, digits), ...ops]; if (keys.filter((k) => /[2-9]/.test(k)).length < 1) continue; const best = reach(keys, max, least + 3); const ok = [...best].filter(([v, n]) => v > 9 && v <= max && n >= least && n <= least + 2); if (ok.length) { const [target, n] = rng.pick(ok); return { keys, target, best: n }; } }
}
/** state: { shown: finished value so far, op, typed } */
export const init = () => ({ value: null, op: null, typed: '' });
export const display = (s) => (s.op ? (s.typed ? apply(s.value, s.op, Number(s.typed)) : s.value) : s.typed ? Number(s.typed) : 0);
export function press(p, s, k) {
  if (!p.keys.includes(k)) return null;
  if (/\d/.test(k)) return s.typed.length >= 4 ? null : { ...s, typed: s.typed === '0' ? k : s.typed + k };
  if (s.op && !s.typed) return { ...s, op: k }; const v = display(s); return v == null || (!s.op && !s.typed) || Math.abs(v) > CAP ? null : { value: v, op: k, typed: '' };
}
export const solved = (p, s) => display(s) === p.target && Boolean(s.typed);
