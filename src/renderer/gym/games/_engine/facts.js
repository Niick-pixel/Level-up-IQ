// Fact quizzes from plain text tables.
//   facts: "level|question|answer|wrong;wrong;wrong|why"      table: "level|a|b|why", asked in either direction
import { pickTiered } from './tiered.js';

export const facts = (text) => text.trim().split('\n').map((l) => { const [level, q, a, wrong, why] = l.split('|'); return { level: Number(level), q, a, wrong: wrong.split(';'), why }; });
export const table = (text) => text.trim().split('\n').map((l) => { const [level, a, b, why] = l.split('|'); return { level: Number(level), a, b, why }; });
export const askFacts = (rng, list, d, n) => pickTiered(rng, list, d, n).map((f) => { const options = rng.shuffle([f.a, ...rng.shuffle(f.wrong).slice(0, 3)]); return { prompt: f.q, options, answer: options.indexOf(f.a), explain: f.why }; });
/** kinds: [{ from: 'a', to: 'b', ask: (row) => text, detail? }]; wrong answers come from the same column, close levels first. */
export function askTable(rng, rows, d, n, kinds, wrong = 3) {
  return pickTiered(rng, rows, d, n).map((r, i) => { const k = kinds[i % kinds.length]; const seen = new Set([r[k.to]]); const others = rng.shuffle(rows.filter((o) => o !== r && o[k.from] !== r[k.from])).sort((x, y) => Math.abs(x.level - r.level) - Math.abs(y.level - r.level)).filter((o) => !seen.has(o[k.to]) && seen.add(o[k.to])); const options = rng.shuffle([r[k.to], ...rng.shuffle(others.slice(0, 12)).slice(0, wrong).map((o) => o[k.to])]); return { row: r, prompt: k.ask(r), detail: k.detail?.(r), options, answer: options.indexOf(r[k.to]), explain: r.why || `${r.a}: ${r.b}` }; });
}
