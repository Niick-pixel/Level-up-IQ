// Repeating dates, as whole local days ("2026-12-22"). No clock times and no time zones in here,
// so daylight saving can't shift anything. Shared by plans, habits and medicine.
//
// A rule: { freq: 'daily' | 'weekly' | 'monthly' | 'yearly', every: 1, days: [0–6, Sunday = 0] }
//   monthly and yearly keep the start date's day; the 31st becomes the last day of a short month
//   { freq: 'times', times: 3 }  "three times a week", on any days (habits only)

const DAY = 86400000;
export const toDay = (key) => Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) / DAY;
export const fromDay = (n) => new Date(n * DAY).toISOString().slice(0, 10);
export const addDays = (key, n) => fromDay(toDay(key) + n);
export const daysBetween = (a, b) => toDay(b) - toDay(a);
export const weekday = (key) => (toDay(key) + 4) % 7; // 1 January 1970 was a Thursday
export const isDate = (key) => /^\d{4}-\d\d-\d\d$/.test(String(key)) && Number.isFinite(toDay(key)) && fromDay(toDay(key)) === key;
export const keyOf = (d) => `${String(d.getFullYear()).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Monday of that week. */
export const weekStart = (key) => addDays(key, -((weekday(key) + 6) % 7));

const lastOfMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m: 1–12

/** Keeps only what we understand; returns null for "doesn't repeat". */
export function cleanRule(rule) {
  if (!rule || typeof rule !== 'object') return null;
  if (rule.freq === 'times') return { freq: 'times', times: Math.max(1, Math.min(7, Math.round(Number(rule.times) || 1))) };
  if (!['daily', 'weekly', 'monthly', 'yearly'].includes(rule.freq)) return null;
  const out = { freq: rule.freq, every: Math.max(1, Math.min(366, Math.round(Number(rule.every) || 1))) };
  if (rule.freq === 'weekly') {
    const days = [...new Set((Array.isArray(rule.days) ? rule.days : []).map(Number))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort((a, b) => a - b);
    if (days.length) out.days = days;
  }
  return out;
}

/** Does something that starts on `start` happen on `date`? */
export function occursOn(rule, start, date, until = null) {
  if (date < start || (until && date > until)) return false;
  if (!rule) return date === start;
  const n = daysBetween(start, date);
  const every = rule.every || 1;
  if (rule.freq === 'daily') return n % every === 0;
  if (rule.freq === 'weekly') {
    const days = rule.days?.length ? rule.days : [weekday(start)];
    return days.includes(weekday(date)) && (daysBetween(weekStart(start), weekStart(date)) / 7) % every === 0;
  }
  const [y, m, d] = date.split('-').map(Number);
  const [sy, sm, sd] = start.split('-').map(Number);
  if (d !== Math.min(sd, lastOfMonth(y, m))) return false;
  if (rule.freq === 'monthly') return ((y - sy) * 12 + (m - sm)) % every === 0;
  if (rule.freq === 'yearly') return m === sm && (y - sy) % every === 0;
  return false;
}

/** Every date in [from, to] on which it happens. */
export function occurrences(rule, start, from, to, until = null) {
  const out = [];
  for (let d = from < start ? start : from; d <= to; d = addDays(d, 1)) if (occursOn(rule, start, d, until)) out.push(d);
  return out;
}

/** The first date on or after `from`, or null within ten years. */
export function nextDate(rule, start, from, until = null) {
  let d = from < start ? start : from;
  for (let i = 0; i < 3700; i++, d = addDays(d, 1)) if (occursOn(rule, start, d, until)) return d;
  return null;
}

const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const and = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
/** "Every Monday, Wednesday and Friday" */
export function describeRule(rule, start = null) {
  if (!rule) return 'Once';
  const n = rule.every || 1;
  if (rule.freq === 'times') return rule.times === 1 ? 'Once a week' : `${rule.times} times a week`;
  if (rule.freq === 'daily') return n === 1 ? 'Every day' : n === 2 ? 'Every other day' : `Every ${n} days`;
  if (rule.freq === 'weekly') {
    const days = rule.days?.length ? rule.days : start ? [weekday(start)] : [];
    const s = [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    const key = s.join('');
    const what = key === '1234560' ? 'day' : key === '12345' ? 'weekday' : key === '60' ? 'weekend' : and(s.map((d) => NAMES[d]));
    return n === 1 ? (what === 'weekend' ? 'Every Saturday and Sunday' : `Every ${what || 'week'}`) : `Every ${n} weeks${what ? ` on ${what === 'day' ? 'every day' : what === 'weekday' ? 'weekdays' : what === 'weekend' ? 'Saturday and Sunday' : what}` : ''}`;
  }
  const unit = rule.freq === 'monthly' ? 'month' : 'year';
  const on = start ? (rule.freq === 'monthly' ? ` on day ${+start.slice(8)}` : ` on ${new Date(`${start}T12:00Z`).toLocaleDateString('en', { day: 'numeric', month: 'long', timeZone: 'UTC' })}`) : '';
  return `Every ${n === 1 ? unit : `${n} ${unit}s`}${on}`;
}
