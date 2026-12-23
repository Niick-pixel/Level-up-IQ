// Ten seconds exactly: feel the time. No clock.

export const meta = {
  id: 'ten-seconds',
  name: 'Ten seconds exactly',
  blurb: 'Start, feel the time pass, and stop at exactly the right moment.',
  howTo: ['Press Space or the button to start, and again to stop.', 'There is no clock to look at.', 'From level 5 the times change, and something tries to distract you.'],
  skills: ['attention'],
  durationRange: [45, 150],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const makeRounds = (rng, d) => (d <= 4 ? [10, 10, 10, 10] : rng.shuffle([10, 10, rng.int(5, 8), rng.int(12, 16)])).map((sec) => ({ sec, seen: d <= 2 ? 3 : 0, noise: d >= 5 ? Array.from({ length: 40 }, () => rng.int(200, 1400 - d * 40)) : null, room: 0.34 - d * 0.02 }));
/** 1 within 1 %, then falling to 0 at the edge of the room. */
export const credit = (ms, sec, room) => { const off = Math.abs(ms / 1000 - sec) / sec; return off <= 0.01 ? 1 : Math.max(0, 1 - off / room); };
