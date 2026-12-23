// You against the computer, taking turns on a board. You are side 1, the computer is side 2.
//   initial(rng, d) → s, with s.p: whose turn it is
//   moves(s) → move[]   play(s, move) → s   winner(s) → null (going on) | 1 | 2 | 0 (a draw)
//   ai(s, d, rng) → move, or a promise of one
//   draw(s, ui) → node   ui: { mine, moves, act(move), sel, select(x), last, over }
//   note?(s, ui) → text   extra?(s, ui) → node   share?(s) → 0..1, how close a lost game was   end?(s, won) → text
// If the only move is { pass: true }, it is played by itself. Arrow keys jump between buttons.
import { h, fill } from '../../../ui/dom.js';
import { clock } from './common.js';

export const outcome = (won, share, d) => { const performance = won === 1 ? 1 : won === 0 ? 0.6 : 0.1 + 0.3 * Math.min(1, Math.max(0, share || 0)); return { score: Math.round(performance * 500 * (1 + d / 5)), accuracy: won === 1 ? 1 : won === 0 ? 0.5 : 0, performance }; };
/** Moves the focus to the closest button in a direction. */
export function jump(root, from, dir) { const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[dir]; const box = (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }; const [x, y] = box(from); let best = null; for (const e of root.querySelectorAll('button:not([disabled]), [tabindex="0"]')) { if (e === from) continue; const [a, b] = box(e); const along = (a - x) * v[0] + (b - y) * v[1]; const off = Math.abs((a - x) * v[1]) + Math.abs((b - y) * v[0]); if (along < 4) continue; const cost = along + off * 2.5; if (!best || cost < best.cost) best = { e, cost }; } best?.e.focus(); return Boolean(best); }

export function versusGame(G) {
  return { meta: G.meta, start(root, ctx) {
    const d = ctx.difficulty; const time = clock(); let s = G.initial(ctx.rng, d); let last = null; let sel = null; let over = false; let paused = false; let waiting = null; const timers = new Set();
    const note = h('div', { class: 'pz-note', 'aria-live': 'polite' }); const board = h('div', { class: 'vs-board' }); const extra = h('div', { class: 'row pz-extra' }); const msg = h('div', { class: 'g-msg', 'aria-live': 'polite' }); const quit = h('button', { type: 'button', class: 'btn small', onclick: () => { if (!over && ctx.hints.lockedFor() <= 0) finish(2, 'You gave up.'); } }, 'Give up');
    root.append(h('div', { class: `g-center vs ${G.cls || ''}` }, note, board, extra, h('div', { class: 'row pz-tools' }, quit), msg));
    // timers that wait while the game is paused
    const later = (ms, fn) => { const t = { fn }; t.id = setTimeout(() => { timers.delete(t); if (paused) waiting = fn; else fn(); }, ms); timers.add(t); };
    function draw() {
      const mine = s.p === 1 && !over; const ui = { mine, moves: mine ? G.moves(s) : [], act, sel, select: (x) => { if (!mine) return; sel = x; draw(); }, last, over, d }; const key = document.activeElement?.dataset?.k; const had = board.contains(document.activeElement); fill(board, G.draw(s, ui)); fill(extra, G.extra?.(s, ui) ?? null); if (had) (key && board.querySelector(`[data-k="${key}"]:not([disabled])`))?.focus({ preventScroll: true });
      note.textContent = over ? '' : G.note?.(s, ui) ?? (mine ? 'Your turn.' : 'The computer is thinking…');
    }
    function act(m) { if (over || paused || s.p !== 1 || m == null) return; put(m); }
    function put(m) { s = G.play(s, m); last = m; sel = null; msg.textContent = ''; next(); }
    function next() {
      const won = G.winner(s); if (won !== null) { finish(won); return; } draw(); const ms = G.moves(s); if (ms.length === 1 && ms[0].pass) { msg.textContent = s.p === 1 ? 'You can’t move: you pass.' : 'The computer can’t move and passes.'; later(1100, () => { if (!over) put(ms[0]); }); return; }
      if (s.p === 2) later(G.delay ?? 380, () => { Promise.resolve(G.ai(s, d, ctx.rng)).then((m) => { if (over) return; if (paused) waiting = () => put(m); else put(m); }); });
    }
    function finish(won, text) { over = true; time.pause(); draw(); quit.disabled = true; const r = outcome(won, G.share?.(s), d); msg.textContent = text || G.end?.(s, won) || (won === 1 ? 'You win!' : won === 0 ? 'A draw.' : 'The computer wins.'); msg.className = `g-msg ${won === 1 ? 'ok' : won === 2 ? 'bad' : ''}`; later(2200, () => ctx.onFinish({ ...r, timeMs: time.ms(), difficulty: d })); }
    const lock = setInterval(() => { const left = Math.ceil(ctx.hints.lockedFor() / 1000); quit.disabled = over || left > 0; quit.textContent = left > 0 ? `Give up (${left}s)` : 'Give up'; }, 250);
    const onKey = (e) => { if (paused || over || e.ctrlKey || e.metaKey || e.altKey || !e.key.startsWith('Arrow')) return; const at = document.activeElement; const from = board.contains(at) ? at : null; e.preventDefault(); if (from) jump(board, from, e.key); else board.querySelector('button:not([disabled]), [tabindex="0"]')?.focus(); };
    document.addEventListener('keydown', onKey); next();
    return { pause() { paused = true; time.pause(); root.style.visibility = 'hidden'; }, resume() { paused = false; if (!over) time.resume(); root.style.visibility = ''; const f = waiting; waiting = null; f?.(); }, destroy() { over = true; clearInterval(lock); for (const t of timers) clearTimeout(t.id); document.removeEventListener('keydown', onKey); } };
  } };
}
