// The Forty score: six parts from 0 to 100, and their average. Life and Gym each have their own.
// A part without enough days is left out, never guessed. Medicine is not scored: it isn't an achievement.
export const ENOUGH = 5; // days (or rounds) before a part counts
export const PARTS = 3; // parts before there is a score
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const pct = (x) => Math.round(Math.min(1, Math.max(0, x)) * 100);
const part = (id, name, value, n, why, raise) => ({ id, name, value: n >= ENOUGH && Number.isFinite(value) ? pct(value) : null, n, why, raise });

function result(parts) {
  const known = parts.filter((p) => p.value !== null);
  const low = known.length ? known.reduce((a, b) => (b.value < a.value ? b : a)) : null;
  return { parts, score: known.length >= PARTS ? Math.round(mean(known.map((p) => p.value))) : null, low, known: known.length };
}

/** days: [{ plans: [done, all], habits: 0..1, sleep_min, water, move_min, done }] for the last four weeks. */
export function lifeScore(days, goals) {
  const have = (k) => days.map((d) => d[k]).filter((v) => v != null);
  const planned = days.filter((d) => d.plans?.[1]);
  const first = days.findIndex((d) => Object.keys(d).length > 0); const since = first < 0 ? [] : days.slice(first);
  const reach = (k, goal) => { const v = have(k); return v.length ? mean(v.map((x) => Math.min(1, x / goal))) : NaN; };
  const sleep = have('sleep_min');
  return result([
    part('plans', 'Plans kept', planned.reduce((a, d) => a + d.plans[0], 0) / Math.max(1, planned.reduce((a, d) => a + d.plans[1], 0)), planned.length, 'Plans you finished, out of all you made.', 'Plan less for tomorrow: three things, and one of them small.'),
    part('habits', 'Habits', have('habits').length ? mean(have('habits')) : NaN, have('habits').length, 'Habits done on the days they were due.', 'Keep the easiest habit every day this week, and let the others wait.'),
    part('sleep', 'Sleep', sleep.length ? mean(sleep.map((m) => Math.max(0, 1 - Math.abs(Math.min(m, goals.sleepMin) - goals.sleepMin) / (goals.sleepMin * 0.5)))) : NaN, sleep.length, 'How close your nights came to your goal. Half your goal or less counts as 0.', 'Go to bed 20 minutes earlier for a week, and compare.'),
    part('water', 'Water', reach('water', goals.water), have('water').length, 'Glasses against your goal, on days you noted them.', 'Drink one glass before breakfast.'),
    part('move', 'Moving', reach('move_min', goals.moveMin), have('move_min').length, 'Minutes against your goal, on days you noted them.', 'Take a ten-minute walk at the same time every day.'),
    part('showing', 'Showing up', since.length ? since.filter((d) => d.done || Object.keys(d).length > 0).length / since.length : NaN, since.length, 'Days with anything noted or done.', 'Tick or note one thing a day, even a small one.'),
  ]);
}

/** days: Gym's last 28 days; rounds: the last rounds [{ gameId, accuracy }]; srs: { retention30d }. */
export function gymScore({ days, goalMinutes, rest = 1, skills, ratings, rounds, retention, reviews }) {
  const active = days.filter((d) => d.games || d.reviews); const first = days.findIndex((d) => d.games || d.reviews); const since = first < 0 ? [] : days.slice(first);
  const played = new Set(active.flatMap((d) => Object.keys(d.bySkill || {}))); const n = active.reduce((a, d) => a + d.games, 0);
  const old = days[0]?.date; const change = skills.map((k) => { const h = ratings[k]?.history || []; const before = h.filter(([d]) => d <= old).at(-1) || h[0]; return before && h.length > 1 ? ratings[k].r - before[1] : null; }).filter((x) => x !== null);
  return result([
    part('days', 'Showing up', active.length / Math.max(1, since.length * ((7 - rest) / 7)), since.length, 'Days you trained. Your rest days don’t count against you.', 'Train at the same time every day, even for three minutes.'),
    part('time', 'Time', active.length ? mean(active.map((d) => Math.min(1, d.ms / 60000 / goalMinutes))) : NaN, active.length, 'Minutes against your daily goal, on days you trained.', 'Start with the Daily Mix: it fills your minutes for you.'),
    part('accuracy', 'Accuracy', rounds.length ? mean(rounds.map((r) => r.accuracy)) : NaN, rounds.length, 'How much you got right. Around 75 is ideal: higher can mean it’s too easy.', 'Go one level down in the game you miss most, for three rounds.'),
    part('breadth', 'Variety', played.size / skills.length, n, 'How many of the skills you trained in four weeks.', 'Play three rounds of a skill you haven’t touched this month.'),
    part('growth', 'Growth', change.length ? 0.5 + mean(change) / 200 : NaN, n >= 10 ? change.length * ENOUGH : 0, 'How your ratings moved in four weeks. 50 means no change.', 'Pick your weakest skill and play it on three days this week.'),
    part('memory', 'Memory', retention ?? NaN, reviews, 'Review cards you still knew.', 'Review every day, even five cards: gaps cost the most.'),
  ]);
}
