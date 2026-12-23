// "What affects what": your days sorted into groups, and how the rest of the day went in each.
// Says how many days are behind every number, and doesn't call anything a pattern below five.
import { weekday } from './recurrence.js';

export const FEW = 5;
const range = (k, edges, names) => ({ key: k, of: (d) => (d[k] == null ? null : edges.filter((e) => d[k] >= e).length), names });
export const CAUSES = [
  { id: 'sleep', name: 'Sleep', ...range('sleep_min', [360, 420], ['Under 6 h', '6 to 7 h', '7 h or more']) },
  { id: 'move', name: 'Moving', ...range('move_min', [10, 30], ['Under 10 min', '10 to 30 min', '30 min or more']) },
  { id: 'water', name: 'Water', ...range('water', [4, 7], ['Under 4 glasses', '4 to 6 glasses', '7 or more']) },
  { id: 'energy', name: 'Energy', ...range('energy', [3, 4], ['Low (1–2)', 'Okay (3)', 'High (4–5)']) },
  { id: 'day', name: 'Day of the week', key: 'date', of: (d) => ([0, 6].includes(weekday(d.date)) ? 1 : 0), names: ['Monday to Friday', 'Weekend'] },
];
export const OUTCOMES = [
  { id: 'mood', name: 'Mood', key: 'mood', max: 5, say: (v) => v.toFixed(1) },
  { id: 'energy', name: 'Energy', key: 'energy', max: 5, say: (v) => v.toFixed(1) },
  { id: 'habits', name: 'Habits', key: 'habits', max: 1, say: (v) => `${Math.round(v * 100)} %` },
  { id: 'done', name: 'Things done', key: 'done', max: null, say: (v) => v.toFixed(1) },
];

/** days: { 'YYYY-MM-DD': {...} } → [{ id, name, n, rows: [{ name, n, avg, few }], enough, gap }] */
export function buckets(days, outcome) {
  const list = Object.entries(days).map(([date, d]) => ({ date, ...d })).filter((d) => d[outcome.key] != null);
  return CAUSES.filter((c) => c.key !== outcome.key).map((c) => {
    const rows = c.names.map((name) => ({ name, n: 0, sum: 0 })); let n = 0;
    for (const d of list) { const i = c.of(d); if (i === null) continue; rows[i].n++; rows[i].sum += d[outcome.key]; n++; }
    const out = rows.map((r) => ({ name: r.name, n: r.n, avg: r.n ? r.sum / r.n : null, few: r.n < FEW }));
    const [a, b] = [out[0], out.at(-1)]; const enough = !a.few && !b.few;
    return { id: c.id, name: c.name, n, rows: out, enough, gap: enough ? b.avg - a.avg : null };
  });
}
