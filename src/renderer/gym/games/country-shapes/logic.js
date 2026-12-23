// Country outlines: name a country by its shape alone. Shapes: Natural Earth (public domain).

export const meta = {
  id: 'country-shapes',
  name: 'Country outlines',
  blurb: 'Name a country by its shape alone. No map around it.',
  howTo: ['Look at the outline and pick the country.', 'All shapes are drawn at the same size, with north at the top.', 'Higher levels bring smaller and lesser-known countries.'],
  skills: ['knowledge', 'spatial'],
  durationRange: [60, 180],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

export const COUNT = 10; const KNOWN = 'IT FR ES GB US CA AU BR IN CN JP MX AR CL EG ZA TR GR NO SE FI RU DE NZ ID SA VN CU PT IE'.split(' ');
export const box = (d) => { const n = d.match(/-?\d+(\.\d+)?/g).map(Number); let x1 = 1e9; let y1 = 1e9; let x2 = -1e9; let y2 = -1e9; for (let i = 0; i < n.length; i += 2) { x1 = Math.min(x1, n[i]); x2 = Math.max(x2, n[i]); y1 = Math.min(y1, n[i + 1]); y2 = Math.max(y2, n[i + 1]); } return [x1, y1, x2 - x1, y2 - y1]; };
/** Far-away islands would make the mainland tiny, so only the largest piece and what lies near it are drawn. */
export function mainland(d) { const parts = d.split(/(?=M)/).filter(Boolean).map((p) => ({ p, b: box(p) })).sort((a, b) => b.b[2] * b.b[3] - a.b[2] * a.b[3]); const [x, y, w, h] = parts[0].b; const m = Math.max(w, h) * 0.45; return parts.filter(({ b }) => b[0] + b[2] > x - m && b[0] < x + w + m && b[1] + b[3] > y - m && b[1] < y + h + m).map((q) => q.p).join(''); }
export function makeQuestions(rng, d, { shapes, info }) { const name = new Map(info.map((c) => [c.iso2, c])); const all = shapes.filter((s) => name.has(s.iso2) && s.d.length > 90).map((s) => ({ ...s, c: name.get(s.iso2), known: KNOWN.includes(s.iso2) })); const big = all.slice().sort((a, b) => b.d.length - a.d.length); const pool = d <= 3 ? all.filter((s) => s.known) : big.slice(0, d <= 6 ? 90 : 160).filter((s) => d <= 6 || !s.known);
  return rng.shuffle(pool).slice(0, COUNT).map((s) => { const near = rng.shuffle((d <= 3 ? pool : all).filter((o) => o !== s)).sort((a, b) => (d >= 4 ? Number(b.c.continent === s.c.continent) - Number(a.c.continent === s.c.continent) : 0)).slice(0, 3); const options = rng.shuffle([s.c.name, ...near.map((o) => o.c.name)]); return { iso2: s.iso2, d: mainland(s.d), prompt: 'Which country is this?', options, answer: options.indexOf(s.c.name), explain: `${s.c.name}, ${s.c.continent}. Capital: ${s.c.capital}.` }; }); }
