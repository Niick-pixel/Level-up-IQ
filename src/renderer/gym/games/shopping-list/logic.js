// Shopping list: read the list once, then take the right things from the shelf.

export const meta = {
  id: 'shopping-list',
  name: 'Shopping list',
  blurb: 'Read the list, then fill the basket from memory.',
  howTo: ['Read the list until you know it, then press Ready.', 'Click everything that was on it. Wrong things cost points.', 'Tip: walk through the shop in your mind.'],
  skills: ['memory'],
  durationRange: [60, 180],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

export const SHELVES = { fruit: ['apples', 'pears', 'bananas', 'grapes', 'lemons', 'oranges', 'plums', 'cherries', 'peaches', 'melon'], vegetables: ['carrots', 'onions', 'potatoes', 'spinach', 'peppers', 'leeks', 'broccoli', 'cucumber', 'mushrooms', 'celery'], bakery: ['bread', 'rolls', 'bagels', 'croissants', 'flour', 'crackers', 'muffins', 'pretzels'], dairy: ['milk', 'butter', 'yoghurt', 'cream', 'cheese', 'eggs', 'cottage cheese', 'sour cream'], pantry: ['rice', 'pasta', 'lentils', 'honey', 'olive oil', 'salt', 'oats', 'peanut butter', 'tea', 'coffee'], house: ['soap', 'candles', 'matches', 'light bulbs', 'sponges', 'toothpaste', 'batteries', 'tissues'] };
export const setup = (d) => ({ n: 4 + d, shelf: 12 + d * 2, ms: (4 + d) * (2300 - d * 90) });
export function makeRounds(rng, d) { const { n, shelf, ms } = setup(d); const all = Object.values(SHELVES).flat(); const used = new Set(); return [0, 1, 2].map((k) => { const list = rng.shuffle(all.filter((x) => !used.has(x))).slice(0, n - (2 - k) % 2); list.forEach((x) => used.add(x));
  // the shelf holds things that are easy to mix up: the same kinds as on the list
  const kinds = Object.values(SHELVES).filter((s) => s.some((x) => list.includes(x))).flat().filter((x) => !list.includes(x)); const extra = [...rng.shuffle(kinds), ...rng.shuffle(all.filter((x) => !list.includes(x) && !kinds.includes(x)))].slice(0, shelf - list.length); return { list, ms, shelf: rng.shuffle([...list, ...extra]) }; }); }
export const grade = (list, basket) => { const right = basket.filter((x) => list.includes(x)).length; return Math.max(0, (right - (basket.length - right)) / list.length); };
