// Monte Carlo tree search: plays many quick random games from here and leans towards the moves that win.
// The same idea made computers good at Go. For Go, Hex and Ultimate tic-tac-toe.
//   g: moves(s), play(s, m), winner(s) → null | 1 | 2 | 0, and rollout(s, rng) → winner of a random game
/** Best move after `n` random games. The result depends only on the seed, never on the speed of the PC. */
export function* searchTree(g, state, n, rng) {
  const node = (s, move, up) => ({ s, move, up, kids: [], todo: null, seen: 0, won: 0 }); const root = node(state, null, null);
  for (let i = 0; i < n; i++) {
    let at = root; let end = g.winner(at.s);
    while (end === null) { at.todo ||= rng.shuffle(g.moves(at.s)); if (at.todo.length) { const m = at.todo.pop(); const kid = node(g.play(at.s, m), m, at); at.kids.push(kid); at = kid; end = g.winner(at.s); break; } let best = null; let top = -1; const log = Math.log(at.seen + 1); for (const k of at.kids) { const v = k.won / k.seen + 0.9 * Math.sqrt(log / k.seen); if (v > top) { top = v; best = k; } } at = best; end = g.winner(at.s); }
    const won = end === null ? g.rollout(at.s, rng) : end; for (let k = at; k; k = k.up) { k.seen++; if (k.up) k.won += won === 0 ? 0.5 : won === k.up.s.p ? 1 : 0; }
    if (i % 24 === 23) yield null;
  }
  return root.kids.slice().sort((a, b) => b.seen - a.seen).map((k) => ({ move: k.move, seen: k.seen, rate: k.won / k.seen }));
}
export function runTree(...a) { const it = searchTree(...a); for (;;) { const r = it.next(); if (r.done) return r.value; } }
/** The same, in small pieces, so that the window never freezes. */
export function thinkTree(...a) { const it = searchTree(...a); return new Promise((ok) => { const go = () => { const t0 = performance.now(); for (;;) { const r = it.next(); if (r.done) { ok(r.value); return; } if (performance.now() - t0 > 9) break; } setTimeout(go, 0); }; go(); }); }
