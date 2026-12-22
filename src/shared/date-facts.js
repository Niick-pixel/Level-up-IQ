// What the date hero on Today says at a given moment.
const DAY = 24 * 3600 * 1000;
const midnight = (y, m, d) => Date.UTC(y, m, d); // whole days, whatever the clocks do

/** Pure: what the hero says at a moment. */
export function dateFacts(now) {
  const y = now.getFullYear();
  const day = Math.round((midnight(y, now.getMonth(), now.getDate()) - midnight(y, 0, 1)) / DAY) + 1;
  const total = Math.round((midnight(y + 1, 0, 1) - midnight(y, 0, 1)) / DAY);
  const hour = now.getHours();
  return {
    day: now.getDate(),
    weekday: now.toLocaleDateString('en', { weekday: 'long' }),
    month: now.toLocaleDateString('en', { month: 'long' }),
    year: y,
    left: total - day,
    share: day / total,
    hello: hour < 5 ? 'Still up?' : hour < 12 ? 'Good morning.' : hour < 18 ? 'Good afternoon.' : 'Good evening.',
  };
}
