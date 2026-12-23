// The annoyance dial, levels 1 to 3. (Level 4, "Never stop", is the medicine alarm itself.)
// Pure: things to remind you of + what was already said + the time → what to say now.
//
//   quiet  shown in the app only
//   nudge  one notification with a sound
//   nag    again every N minutes, louder each time, until it's done or snoozed; waits in quiet hours
const MIN = 60000;
const LATE = 2 * 60 * MIN; // a nudge this late (the PC was off) is no use any more

const toMin = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
const inQuiet = (now, start, end) => {
  if (!start || !end || start === end) return false;
  const d = new Date(now); const m = d.getHours() * 60 + d.getMinutes(); const a = toMin(start); const b = toMin(end);
  return a < b ? m >= a && m < b : m >= a || m < b;
};

/**
 * items: { key, level, at (ms), title, body, until (ms), once?: max times, loud?: true }
 * log:   { [key]: { n, last, snoozed } }
 * @returns {{ say: { ...item, n, volume }[], log }}
 */
function decide({ items, log, now, everyMin = 10, quietStart, quietEnd }) {
  const next = {}; const say = [];
  const quiet = inQuiet(now, quietStart, quietEnd);
  for (const it of items) {
    const l = log[it.key];
    if (l) next[it.key] = l; // forgotten once the thing is done or its day is over
    if (it.level === 'quiet' || now < it.at || now >= (it.until ?? Infinity)) continue;
    if (l?.last > now + MIN) { next[it.key] = { ...l, last: now }; continue; } // the clock went back
    if (l?.snoozed > now && l.snoozed - now < 24 * 60 * MIN) continue;
    if (quiet && !it.ignoreQuiet) continue;
    const n = l?.n || 0;
    if (n >= (it.level === 'nudge' ? 1 : it.once ?? Infinity)) continue;
    if (!n && it.level === 'nudge' && now - it.at > LATE) continue;
    if (n && now - l.last < everyMin * MIN) continue;
    next[it.key] = { ...l, n: n + 1, last: now, snoozed: null };
    say.push({ ...it, n: n + 1, volume: Math.min(1, (it.level === 'nudge' ? 0.5 : 0.35 + 0.15 * n)) });
  }
  return { say, log: next };
}

/** Glasses you'd have by now, spread over the hours you're awake, minus what you had. */
function waterBehind({ now, had, goal, wake = '07:00', bed = '23:00' }) {
  const d = new Date(now); let m = d.getHours() * 60 + d.getMinutes();
  const a = toMin(wake); let b = toMin(bed); if (b <= a) b += 1440; if (m < a) m += 1440;
  if (m > b) return 0;
  return Math.max(0, Math.floor(goal * Math.min(1, (m - a) / Math.max(60, b - a - 60))) - had);
}

module.exports = { decide, waterBehind, inQuiet, MIN };
