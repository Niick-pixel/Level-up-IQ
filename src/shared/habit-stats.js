// Everything one habit's page says, worked out from the days it was done.
import { addDays, daysBetween, occursOn, weekday, weekStart } from './recurrence.js';

export const ENOUGH = 14; // days it was due before a best weekday or a usual gap means something
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)]; };

/** done, small, off: dates. start: the first day it counts. A day off isn't due, unless you did it anyway. */
export function habitStats({ rule, start, done, small = [], today, off = [] }) {
  const did = new Set(done); const rest = new Set(off); const short = (w) => [...Array(7)].some((_, i) => rest.has(addDays(w, i))); const weekly = rule.freq === 'times'; const span = Math.max(0, daysBetween(start, today)) + 1;
  const days = Array.from({ length: Math.min(span, 3700) }, (_, i) => addDays(today, -i)).reverse();
  const due = days.filter((d) => (weekly || occursOn(rule, start, d)) && (did.has(d) || (d < today && !rest.has(d))));
  const by = [1, 2, 3, 4, 5, 6, 0].map((w) => { const xs = due.filter((d) => weekday(d) === w); return { day: w, due: xs.length, did: xs.filter((d) => did.has(d)).length }; });

  let best = 0;
  if (weekly) { let n = 0; for (let w = weekStart(start); w <= today; w = addDays(w, 7)) { const k = [...Array(7)].filter((_, i) => did.has(addDays(w, i))).length; if (k >= rule.times) best = Math.max(best, ++n); else if (addDays(w, 6) < today && !short(w)) n = 0; } } else { let n = 0; for (const d of days) { if (did.has(d)) best = Math.max(best, ++n); else if (d !== today && !rest.has(d) && occursOn(rule, start, d)) n = 0; } }

  // a gap: how many times in a row it was missed before you came back. The one you may be in now isn't one yet.
  const gaps = []; let miss = 0; let going = false;
  if (!weekly) for (const d of due) { if (did.has(d)) { if (going && miss) gaps.push(miss); going = true; miss = 0; } else miss++; }

  const rate = (xs) => (xs.length ? xs.filter((d) => did.has(d)).length / xs.length : null);
  const share = (from) => (weekly ? weekShare(rule, did, from > start ? from : start, today, short) : rate(due.filter((d) => d >= from)));
  const good = by.filter((x) => x.due >= 2); const at = (x) => x.did / x.due; const top = [...good].sort((a, b) => at(b) - at(a))[0]; const low = [...good].sort((a, b) => at(a) - at(b))[0];
  const clear = due.length >= ENOUGH && good.length > 1 && did.size && at(top) - at(low) >= 0.15;
  return { total: did.size, small: small.filter((d) => did.has(d)).length, due: due.length, best, unit: weekly ? 'week' : 'day', share: share(start), month: share(addDays(today, -29)), by, bestDay: clear ? top.day : null, worstDay: clear ? low.day : null, gap: due.length >= ENOUGH && gaps.length >= 2 ? median(gaps) : null, longest: gaps.length ? Math.max(...gaps) : 0 };
}

function weekShare(rule, did, from, today, short) {
  let have = 0; let want = 0;
  for (let w = weekStart(from); w <= today; w = addDays(w, 7)) { const n = [...Array(7)].filter((_, i) => did.has(addDays(w, i))).length; if ((addDays(w, 6) >= today || short(w)) && n < rule.times) continue; want += rule.times; have += Math.min(n, rule.times); } // this week isn't over, or it had a day off
  return want ? have / want : null;
}
