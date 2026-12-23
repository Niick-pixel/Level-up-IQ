// Stop signal: answer the arrows fast, but hold back when the stop sign comes. The sign comes later each time
// you manage to stop and earlier when you don't, so everybody ends up stopping about half the time.

export const meta = {
  id: 'stop-signal',
  name: 'Stop signal',
  blurb: 'Answer the arrows fast, but hold back when the stop sign appears.',
  howTo: ['Press the arrow key that matches the arrow.', 'If a red ring appears, don’t press anything.', 'Don’t wait for it: slow answers don’t count.'],
  skills: ['attention'],
  durationRange: [60, 150],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const setup = (d) => ({ trials: 32, limit: 1150 - d * 50, first: 160 + d * 8 });
export function makeRounds(rng, d) { const { trials, limit, first } = setup(d); let stops; do stops = rng.shuffle(Array.from({ length: trials }, (_, i) => i < trials / 4)); while (stops[0] || stops.some((s, i) => s && stops[i + 1] && stops[i + 2])); return stops.map((stop) => ({ right: rng.chance(0.5), stop, wait: 450 + rng.int(0, 500), limit, first })); }
/** The delay of the next stop sign: 40 ms later after a success, 40 ms earlier after a miss. */
export const nextDelay = (rounds, got, first) => { let ms = first; got.forEach((g, i) => { if (rounds[i].stop) ms += g ? 40 : -40; }); return Math.max(60, Math.min(500, ms)); };
export const perform = (rounds, got) => { const rate = (stop) => { const x = got.filter((_, i) => rounds[i].stop === stop); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : 0; }; const go = rate(false); const stop = rate(true); return { go, stop, performance: go * 0.6 + Math.min(1, stop / 0.6) * 0.4 }; };
