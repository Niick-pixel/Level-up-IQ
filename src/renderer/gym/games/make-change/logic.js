// Make change: give back the right money with the fewest notes and coins.

export const meta = {
  id: 'make-change',
  name: 'Make change',
  blurb: 'Give the right change with as few notes and coins as you can.',
  howTo: ['Click notes and coins to add them. Click one in your hand to take it back.', 'Use as few as possible.'],
  skills: ['math'],
  durationRange: [45, 240],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const COINS = [5000, 2000, 1000, 500, 100, 25, 10, 5, 1];
export const money = (c) => (c >= 100 && c % 100 === 0 ? `$${c / 100}` : c < 100 ? `${c}¢` : `$${(c / 100).toFixed(2)}`);
/** Fewest pieces for an amount with these coins (exact, not greedy: some levels lack a coin). */
export function fewest(coins, amount) { const n = new Array(amount + 1).fill(Infinity); n[0] = 0; for (let a = 1; a <= amount; a++) for (const c of coins) if (c <= a && n[a - c] + 1 < n[a]) n[a] = n[a - c] + 1; return n[amount]; }
export const ROUNDS = 5;
export function generate(rng, d) {
  const out = []; while (out.length < ROUNDS) { let coins = d <= 2 ? [1000, 500, 100] : d <= 4 ? [2000, 1000, 500, 100, 25] : COINS.slice(); if (d >= 7) { const miss = rng.pick([25, 5, 500, 10]); coins = coins.filter((c) => c !== miss); }
    const paid = rng.pick(d <= 2 ? [2000, 5000] : d <= 6 ? [1000, 2000, 5000] : [2000, 5000, 10000]); const step = d <= 2 ? 100 : d <= 4 ? 25 : 1; const price = Math.max(step, Math.round(rng.int(Math.floor(paid * 0.2), paid - step) / step) * step); const due = paid - price; const best = fewest(coins, due); if (due > 0 && best >= 2 && best <= 14) out.push({ coins, paid, price, due, best }); }
  return { rounds: out, best: out.reduce((a, r) => a + r.best, 0) };
}
export const init = () => ({ at: 0, hand: [], used: 0 });
export const total = (s) => s.hand.reduce((a, b) => a + b, 0);
export function add(p, s, c) { const r = p.rounds[s.at]; if (s.hand.length >= 40 || total(s) + c > r.due) return null; const hand = [...s.hand, c].sort((a, b) => b - a); return hand.reduce((a, b) => a + b, 0) === r.due ? { at: s.at + 1, hand: [], used: s.used + hand.length } : { ...s, hand }; }
export const solved = (p, s) => s.at >= p.rounds.length;
