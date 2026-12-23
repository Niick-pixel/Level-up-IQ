// A goal split into months and weeks. Progress is counted from the smallest steps you finished.
import { addDays, weekStart } from './recurrence.js';

export const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
export const monthsLeft = (year, today) => { const from = today.startsWith(String(year)) ? Number(today.slice(5, 7)) : Number(today.slice(0, 4)) > year ? 13 : 1; return Array.from({ length: 13 - from }, (_, i) => `${year}-${String(from + i).padStart(2, '0')}`); };

/** Weeks (their Monday) that start in a month. */
export function weeksOf(month) {
  const out = [];
  for (let d = weekStart(`${month}-07`); d.startsWith(month); d = addDays(d, 7)) out.push(d);
  return out;
}

const share = (step, all) => { const kids = all.filter((s) => s.parentId === step.id); return kids.length ? kids.filter((k) => k.done).length / kids.length : step.done ? 1 : 0; };
/** steps: [{ id, parentId, done }] → { share, done, total } */
export function progress(steps) {
  const tops = steps.filter((s) => !s.parentId); const leaves = steps.filter((s) => !steps.some((k) => k.parentId === s.id));
  return { share: tops.length ? tops.reduce((a, s) => a + share(s, steps), 0) / tops.length : null, done: leaves.filter((s) => s.done).length, total: leaves.length };
}
export const stepShare = share;

/** 24 books over 12 months → 2 each; what doesn't divide goes to the first months. */
export function splitAmount(total, n) {
  const base = Math.floor(total / n); const extra = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}
