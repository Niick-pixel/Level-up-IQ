// How long things really take. It only uses what your finished focus sessions say: what isn't known
// is counted as unknown, never filled in.
export const SAME = 2; // finished sessions of the same thing before its own time is used
export const ANY = 5; // finished sessions before your guesses as a whole are corrected
export const USUAL = 7; // days with finished plans before "more than you usually finish" means something
const LATELY = 20;

const fold = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const round5 = (m) => Math.max(5, Math.round(m / 5) * 5);
export const minutesOf = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));

/** sessions: finished ones, newest first: [{ title, planned_min, ms }] */
export function learn(sessions) {
  const by = new Map();
  for (const s of sessions) { const k = fold(s.title); if (!by.has(k)) by.set(k, []); if (by.get(k).length < LATELY) by.get(k).push(s.ms / 60000); }
  const last = sessions.slice(0, LATELY).filter((s) => s.planned_min > 0);
  const ratio = last.length >= ANY ? Math.min(3, Math.max(0.5, median(last.map((s) => s.ms / 60000 / s.planned_min)))) : null;
  return { titles: Object.fromEntries([...by].filter(([, xs]) => xs.length >= SAME).map(([k, xs]) => [k, { min: round5(median(xs)), n: xs.length }])), ratio, n: last.length };
}

/** → { min, how: 'same' (this very thing) | 'usual' (your guesses run over) | 'plan' (as planned) | null (nobody knows) } */
export function estimate({ title, min }, learned) {
  const same = Object.hasOwn(learned.titles, fold(title)) ? learned.titles[fold(title)] : null;
  if (same) return { min: same.min, how: 'same', n: same.n };
  if (!min) return { min: null, how: null };
  if (learned.ratio && Math.abs(learned.ratio - 1) >= 0.1) return { min: round5(min * learned.ratio), how: 'usual' };
  return { min, how: 'plan' };
}

/**
 * items: what's still open, [{ title, min }]. left: minutes until bed that aren't taken, or null for another day.
 * usual: what you finish under on four days out of five, or null. done: minutes already finished that day.
 * → { planned, likely, unknown, left, usual, why: null | 'time' | 'usual' }
 */
export function dayLoad({ items, learned, left = null, usual = null, done = 0 }) {
  let planned = 0; let likely = 0; let unknown = 0;
  for (const x of items) { const e = estimate(x, learned); if (e.min === null) unknown++; else likely += e.min; planned += x.min || 0; }
  const why = left !== null && likely > left ? 'time' : usual !== null && likely && likely + done > usual + 30 ? 'usual' : null;
  return { planned, likely, unknown, left, usual, why };
}

/** Minutes finished on each day that had any → what four days out of five stay under. */
export function usualDay(minutes) {
  const xs = minutes.filter((m) => m > 0).sort((a, b) => a - b);
  return xs.length >= USUAL ? xs[Math.min(xs.length - 1, Math.ceil(xs.length * 0.8) - 1)] : null;
}

/** Minutes from now until bed, without what the calendar already takes. busy: [[from, to]] in minutes of the day. */
export function timeLeft({ now, wake, bed, busy = [] }) {
  const w = minutesOf(wake); let end = minutesOf(bed); if (end <= w) end += 1440;
  const from = Math.max(now, w); if (from >= end) return 0;
  let left = end - from; let at = from;
  for (const [a, b] of busy.map(([a, b]) => [Math.max(a, from), Math.min(b, end)]).filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0])) { if (b > at) { left -= b - Math.max(a, at); at = b; } }
  return Math.max(0, left);
}
