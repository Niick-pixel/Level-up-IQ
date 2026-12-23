// Where the blocks of a day go. Pure, so it can be tested without a screen.
export const SNAP = 15;
export const snap = (min) => Math.round(min / SNAP) * SNAP;
export const toMin = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
export const toTime = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const SHORT = 30; // a plan without a length is drawn as half an hour

/** Overlapping plans share the width. Returns { key, start, end, col, cols } for each timed plan. */
export function layoutDay(plans) {
  const xs = plans.filter((p) => p.time).map((p) => ({ p, start: toMin(p.time), end: Math.min(1440, toMin(p.time) + Math.max(SNAP, p.durationMin || SHORT)) })).sort((a, b) => a.start - b.start || b.end - a.end);
  const out = []; let group = []; let until = -1;
  const close = () => { const cols = Math.max(0, ...group.map((g) => g.col)) + 1; for (const g of group) out.push({ ...g, cols }); group = []; };
  for (const x of xs) {
    if (x.start >= until) { close(); until = -1; }
    let col = 0;
    while (group.some((g) => g.col === col && g.end > x.start)) col++;
    group.push({ ...x, col }); until = Math.max(until, x.end);
  }
  close();
  return out;
}

/** Keeps a moved or resized block inside its day, on the quarter hour. */
export function placeBlock({ start, length }, { by = 0, longer = 0 }) {
  if (longer) return { start, length: Math.max(SNAP, Math.min(1440 - start, snap(length + longer))) }; // the start stays put
  return { start: Math.max(0, Math.min(1440 - length, snap(start + by))), length };
}
