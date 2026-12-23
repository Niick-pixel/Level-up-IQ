// What tends to come together in your own numbers. Careful on purpose: at least 21 days where both
// were noted, a clear enough link, and never a word about causes.
export const MIN_DAYS = 21;
export const PAIRS = [['sleep_min', 'mood'], ['sleep_min', 'energy'], ['move_min', 'mood'], ['move_min', 'energy'], ['water', 'energy'], ['habits', 'mood']];
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Ranks, ties share the middle one. */
function ranks(xs) {
  const order = xs.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]); const out = [];
  for (let i = 0; i < order.length;) { let j = i; while (j < order.length && order[j][0] === order[i][0]) j++; for (let k = i; k < j; k++) out[order[k][1]] = (i + j - 1) / 2; i = j; }
  return out;
}
export function rankCorrelation(xs, ys) {
  const a = ranks(xs); const b = ranks(ys); const ma = mean(a); const mb = mean(b);
  let ab = 0; let aa = 0; let bb = 0;
  a.forEach((v, i) => { ab += (v - ma) * (b[i] - mb); aa += (v - ma) ** 2; bb += (b[i] - mb) ** 2; });
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}

/** days: { 'YYYY-MM-DD': { sleep_min?, mood?, ... } } → { found: [...], waiting: [...] } */
export function patterns(days) {
  const found = []; const waiting = [];
  for (const [x, y] of PAIRS) {
    const both = Object.values(days).filter((d) => d[x] != null && d[y] != null);
    if (both.length < MIN_DAYS) { waiting.push({ x, y, n: both.length }); continue; }
    const r = rankCorrelation(both.map((d) => d[x]), both.map((d) => d[y]));
    // Six pairs are checked at once, so each has to pass a stricter line than usual (about 1 in 120 by luck).
    if (Math.abs(r) < 2.65 / Math.sqrt(both.length - 1)) continue;
    const at = median(both.map((d) => d[x])); const high = both.filter((d) => d[x] >= at); const low = both.filter((d) => d[x] < at);
    if (high.length < 5 || low.length < 5) continue;
    const [a, b] = [mean(high.map((d) => d[y])), mean(low.map((d) => d[y]))];
    if (Math.sign(a - b) !== Math.sign(r)) continue;
    found.push({ x, y, n: both.length, at, high: a, low: b, r });
  }
  return { found: found.sort((a, b) => Math.abs(b.r) - Math.abs(a.r)), waiting };
}
