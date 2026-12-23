// When doses are due. Pure: no clock, no Electron, no storage.
//
// Fixed times follow the clock on the wall, so 08:00 stays 08:00 after a flight or a clock change.
// "Every N hours" counts real hours from its first dose, so neither can squeeze two doses together.
//
// Each dose has a key that never depends on the time zone ("s1|2026-06-10|08:00", "s2|+14"), so the
// same dose is recognised after any change to the clock, and can't be asked for twice.
//
// schedule: { id, medicine_id, kind, rule, valid_from, valid_to, from_at, to_at }
//   daily         { times: ['08:00'] }          weekdays      { times, days: [1, 3, 5] }
//   every_n_days  { times, n }                  every_n_hours { hours, anchor: ms of the first dose }
//   cycle         { times, on: 21, off: 7 }     as_needed     {}  (never due)
//   list          no rule but `doses`: worked out elsewhere (plans and habits set to "Never stop")
const { addDays, daysBetween, weekday, keyOf } = require('../../../shared/recurrence.js');

const HOUR = 3600 * 1000;

/** A wall-clock time as a moment. In an hour the clock skips, the first moment that exists. */
function at(date, time) {
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  let t = new Date(y, m - 1, d, h, min).getTime();
  const want = h * 60 + min;
  const mins = (ms) => { const x = new Date(ms); return keyOf(x) === date ? x.getHours() * 60 + x.getMinutes() : -1; };
  if (mins(t) !== want) while (mins(t - 60000) > want) t -= 60000;
  return t;
}
const localOf = (ms) => { const d = new Date(ms); return `${keyOf(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

function dayCounts(s, date) {
  if (date < s.valid_from || (s.valid_to && date > s.valid_to)) return false;
  const n = daysBetween(s.valid_from, date);
  switch (s.kind) {
    case 'daily': return true;
    case 'weekdays': return s.rule.days.includes(weekday(date));
    case 'every_n_days': return n % s.rule.n === 0;
    case 'cycle': return n % (s.rule.on + s.rule.off) < s.rule.on;
    default: return false;
  }
}

/** Every dose due in [from, to], oldest first: { key, at, local, schedule_id, medicine_id } */
function dosesBetween(s, from, to) {
  const out = [];
  const lo = Math.max(from, s.from_at ?? -Infinity);
  const hi = s.to_at == null ? to : Math.min(to, s.to_at - 1);
  if (hi < lo || s.kind === 'as_needed') return out;
  if (s.kind === 'list') return s.doses.filter((d) => d.at >= lo && d.at <= hi).map((d) => ({ ...d, schedule_id: s.id, medicine_id: s.medicine_id }));
  const add = (key, ms, local) => { if (ms >= lo && ms <= hi) out.push({ key: `${s.id}|${key}`, at: ms, local, schedule_id: s.id, medicine_id: s.medicine_id }); };
  if (s.kind === 'every_n_hours') {
    const step = s.rule.hours * HOUR;
    for (let k = Math.max(0, Math.ceil((lo - s.rule.anchor) / step)); s.rule.anchor + k * step <= hi; k++) {
      const ms = s.rule.anchor + k * step;
      const local = localOf(ms);
      if (s.valid_to && local.slice(0, 10) > s.valid_to) break;
      add(`+${k}`, ms, local);
    }
    return out;
  }
  let last = addDays(keyOf(new Date(hi)), 1);
  if (s.valid_to && s.valid_to < last) last = s.valid_to;
  let first = addDays(keyOf(new Date(lo)), -1);
  if (first < s.valid_from) first = s.valid_from;
  for (let d = first; d <= last; d = addDays(d, 1)) {
    if (dayCounts(s, d)) for (const t of s.rule.times) add(`${d}|${t}`, at(d, t), `${d} ${t}`);
  }
  return out.sort((a, b) => a.at - b.at);
}

/** The next dose after `now`, or null within about 14 months. */
function nextDose(s, now) {
  if (s.kind === 'list') return s.doses.filter((d) => d.at > now).map((d) => ({ ...d, schedule_id: s.id, medicine_id: s.medicine_id }))[0] || null;
  if (s.kind === 'as_needed' || (s.to_at != null && s.to_at <= now) || (s.valid_to && now > at(addDays(s.valid_to, 2), '00:00'))) return null;
  for (let from = now + 1, span = 2 * 24 * HOUR; span < 420 * 24 * HOUR; from += span, span *= 4) {
    const [d] = dosesBetween(s, from, from + span);
    if (d) return d;
  }
  return null;
}

/** The shortest time between two of its doses, in ms (null if it isn't regular). */
function shortestGap(s) {
  if (s.kind === 'as_needed' || s.kind === 'list') return null;
  if (s.kind === 'every_n_hours') return s.rule.hours * HOUR;
  const m = s.rule.times.map((t) => +t.slice(0, 2) * 60 + +t.slice(3)).sort((a, b) => a - b);
  return Math.min(...m.map((x, i) => (i + 1 < m.length ? m[i + 1] - x : m[0] + 1440 - x))) * 60000;
}

module.exports = { at, localOf, dosesBetween, nextDose, shortestGap, HOUR };
