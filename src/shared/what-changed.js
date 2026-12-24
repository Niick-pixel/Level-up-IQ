// One sentence about the last seven days against the four weeks before them. It says something only
// when there are enough days on both sides and the difference is big enough to notice.
import { addDays } from './recurrence.js';

const NOW = 7; const BEFORE = 28; const FEW = 4; const BASE = 8;
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const time = (m) => (m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`);

// least: the smallest difference worth a word. today: counts today too, because it's noted once and not still growing.
const KINDS = [
  { id: 'sleep_min', least: 15, today: true, say: (d) => `slept ${time(Math.round(Math.abs(d) / 5) * 5)} ${d > 0 ? 'more' : 'less'} a night` },
  { id: 'move_min', least: 8, say: (d) => `moved ${Math.round(Math.abs(d))} minutes ${d > 0 ? 'more' : 'less'} a day` },
  { id: 'water', least: 1, say: (d) => `drank ${count(Math.round(Math.abs(d)), 'glass', 'glasses')} ${d > 0 ? 'more' : 'less'} a day` },
  { id: 'mood', least: 0.5, today: true, say: (d) => `felt ${d > 0 ? 'better' : 'lower'}` },
  { id: 'habits', least: 0.12, say: (d, now) => `kept ${d > 0 ? 'more' : 'fewer'} of your habits (${Math.round(now * 100)} %)` },
];

/** days: { 'YYYY-MM-DD': { sleep_min?, mood?, habits?, done } } → { text, kinds }, text '' while there's too little to compare. */
export function whatChanged(days, today) {
  const span = (from, n) => Array.from({ length: n }, (_, i) => days[addDays(from, i)] || null);
  const found = []; let compared = 0;
  for (const k of KINDS) {
    const start = addDays(today, k.today ? 1 - NOW : -NOW);
    const now = span(start, NOW).map((x) => x?.[k.id]).filter((v) => v != null); const old = span(addDays(start, -BEFORE), BEFORE).map((x) => x?.[k.id]).filter((v) => v != null);
    if (now.length < FEW || old.length < BASE) continue;
    compared++; const d = mean(now) - mean(old);
    if (Math.abs(d) >= k.least) found.push({ id: k.id, by: Math.abs(d) / k.least, text: k.say(d, mean(now)) });
  }
  const first = Object.keys(days).filter((d) => days[d].done).sort()[0];
  if (first && first <= addDays(today, -NOW - 14)) { // things done: whole weeks, so today isn't in it yet
    const from = first > addDays(today, -NOW - BEFORE) ? first : addDays(today, -NOW - BEFORE); const n = Math.round((Date.parse(addDays(today, -NOW)) - Date.parse(from)) / 86400000);
    const sum = (xs) => xs.reduce((a, x) => a + (x?.done || 0), 0); const now = sum(span(addDays(today, -NOW), NOW)); const old = (sum(span(from, n)) / n) * NOW; const d = Math.round(now - old); const least = Math.max(3, old * 0.2);
    compared++; if (Math.abs(d) >= least) found.push({ id: 'done', by: Math.abs(d) / least, text: `finished ${count(Math.abs(d), d > 0 ? 'more thing' : 'fewer thing', d > 0 ? 'more things' : 'fewer things')}` });
  }
  if (!compared) return { text: '', kinds: [] };
  const top = found.sort((a, b) => b.by - a.by).slice(0, 2);
  return { text: top.length ? `Over the last 7 days you ${top.map((x) => x.text).join(' and ')} than in the weeks before.` : 'Your last 7 days were much like the weeks before.', kinds: top.map((x) => x.id) };
}
