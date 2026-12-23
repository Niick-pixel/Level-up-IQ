// Prime or not: is this number prime? The ones that aren't have no obvious factor.

export const meta = {
  id: 'prime-or-not',
  name: 'Prime or not',
  blurb: 'Is it a prime number? Quick, but careful.',
  howTo: ['Left arrow: prime. Right arrow: not prime.', 'Watch out for 51, 57 and 91.'],
  skills: ['math', 'attention'],
  durationRange: [40, 120],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const TRIALS = 24;
export const top = (d) => [20, 30, 50, 80, 100, 150, 200, 300, 450, 700][d - 1];
export const limitMs = (d) => 5500 + d * 350;
export const factor = (n) => { for (let k = 2; k * k <= n; k++) if (n % k === 0) return k; return n; };
export const isPrime = (n) => n > 1 && factor(n) === n;
export function makeTrials(rng, d) {
  const all = Array.from({ length: top(d) - 1 }, (_, i) => i + 2); const primes = all.filter(isPrime); const sly = all.filter((n) => !isPrime(n) && (d <= 2 || n % 2) && (d <= 4 || n % 5)); let last = 0;
  return rng.shuffle(Array.from({ length: TRIALS }, (_, i) => i % 2 === 0)).map((yes) => { let n; do n = rng.pick(yes ? primes : sly); while (n === last); last = n; return { n }; });
}
export const expect = (t) => (isPrime(t.n) ? 0 : 1);
