// Quarto: sixteen pieces, four features, and the other side chooses the piece you must place.
import { bestMove, WIN } from '../_engine/negamax.js';

export const meta = {
  id: 'quarto',
  name: 'Quarto',
  blurb: 'You place the piece the computer gives you, then choose one for it.',
  howTo: ['Every piece is tall or short, light or dark, round or square, solid or hollow.', 'Place the piece you were given, then pick the next one for the computer.', 'Four in a row that share any one feature win, whoever placed them.'],
  skills: ['strategy', 'logic'],
  durationRange: [90, 600],
  difficultyRange: [1, 10],
  offline: true,
  lang: [],
};

export const LINES = [...[0, 1, 2, 3].flatMap((k) => [[0, 1, 2, 3].map((x) => k * 4 + x), [0, 1, 2, 3].map((y) => y * 4 + k)]), [0, 5, 10, 15], [3, 6, 9, 12]]; const OF = Array.from({ length: 16 }, (_, i) => LINES.filter((l) => l.includes(i)));
/** Pieces are 0..15; each bit is one feature. Four share a feature if one bit is the same in all. */
export const share = (list) => { let on = 15; let off = 15; for (const p of list) { if (p < 0) return false; on &= p; off &= ~p; } return Boolean(on || off); };
export const initial = (rng) => { const hand = rng.int(0, 15); return { b: new Array(16).fill(-1), left: [...Array(16).keys()].filter((x) => x !== hand), hand, p: 1, won: 0 }; };
export const wins = (b, at) => OF[at].some((l) => share(l.map((c) => b[c])));
export function moves(s) { if (s.won || s.hand < 0) return []; const out = []; for (let at = 0; at < 16; at++) if (s.b[at] < 0) { const b = s.b.slice(); b[at] = s.hand; if (wins(b, at)) return [{ at, give: -1 }]; if (!s.left.length) out.push({ at, give: -1 }); else for (const give of s.left) out.push({ at, give }); } return out; }
/** For you every move is allowed, also the ones that miss a win. */
export const allMoves = (s) => { if (s.won || s.hand < 0) return []; const out = []; for (let at = 0; at < 16; at++) if (s.b[at] < 0) { const b = s.b.slice(); b[at] = s.hand; if (wins(b, at) || !s.left.length) out.push({ at, give: -1 }); else for (const give of s.left) out.push({ at, give }); } return out; };
export const play = (s, m) => { const b = s.b.slice(); b[m.at] = s.hand; return { b, left: s.left.filter((x) => x !== m.give), hand: m.give, p: 3 - s.p, won: wins(b, m.at) ? s.p : 0 }; };
export const winner = (s) => s.won || (s.hand < 0 ? 0 : null); export const tree = { moves, play, evaluate: () => 0, over: (s) => (s.won ? -WIN + 16 - s.left.length : s.hand < 0 ? 0 : null) };
export function ai(s, d, rng) { const n = s.left.length; const depth = d <= 2 ? 1 : d <= 5 ? 2 : n > 10 ? 2 : n > 7 ? 3 : d <= 7 ? 4 : 12; return bestMove({ ...tree, moves: (t) => { const m = moves(t); return t === s ? rng.shuffle(m) : m; } }, s, depth, { rng, slip: [0.6, 0.45, 0.3, 0.2, 0.1, 0.05, 0, 0, 0, 0][d - 1], budget: d >= 8 ? 60000 : 25000 }).move; }
