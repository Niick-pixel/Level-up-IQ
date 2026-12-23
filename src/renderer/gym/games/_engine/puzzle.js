// One screen for puzzles you solve step by step, on a grid or drawn freely: undo, start over,
// check, show the solution, keyboard and mouse. A game supplies pure functions; a state is never
// changed in place, so undo is just the previous state.
//
//   make(rng, d) → p                 the puzzle          init(p) → state
//   size(p) → [cols, rows]           a grid, or          draw(p, s, act, { d, say, redraw, done }) → node   anything else
//   cell(p, s, i) → { cls, text, arms, label }           arms: '' or some of 'UDLR' (lines to the edges)
//   tap(p, s, i) / alt(p, s, i) → state                  click or Enter / right click or X
//   digit(p, s, i, n) → state, digits(p) → how many      number keys and pad (0 clears)
//   rect(p, s, a, b) / step(p, s, a, b) → state          drag a box / drag from cell to neighbour
//   keys(p, s, letter) → state                           other keys
//   key(p, s, name) → state                              arrows for games without a cursor
//   solved(p, s) → bool, over?(p, s) → text when stuck, wrong?(p, s) → cells to mark
//   answer?(p) → state               shown by "Show solution"
//   lost(p, s) → text                the game is over and lost
//   once: true                       no undo and no start over (guessing games)
//   best?(p) → fewest moves; otherwise par(p) → seconds
import { h, fill } from '../../../ui/dom.js';
import { clock, clamp01 } from './common.js';

/** How well it went: fewest moves if the puzzle knows them, otherwise time against par. */
export function scorePuzzle({ solved, d, seconds, moves, best = null, par = 120, checks = 0 }) {
  if (!solved) return { score: 0, accuracy: 0, performance: 0 };
  const how = best ? Math.min(1, best / Math.max(1, moves)) : Math.min(1, par / Math.max(1, seconds));
  const performance = clamp01(Math.max(0.3, 0.55 + 0.45 * how - Math.max(0, checks) * 0.06));
  return { score: Math.round(performance * 400 * (1 + d / 5)), accuracy: 1, performance };
}

const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function puzzleGame(G) {
  return {
    meta: G.meta,
    start(root, ctx) {
      const d = ctx.difficulty; const p = G.make(ctx.rng, d); const time = clock();
      let past = []; let s = G.init(p); let done = false; let paused = false; let checks = 0; let cur = 0; let from = null; let dragged = false; let marks = new Set(); let end = 0;
      const [cols, rows] = G.size ? G.size(p) : [0, 0]; const px = Math.max(30, Math.min(G.big || 66, Math.floor((G.room || 580) / Math.max(cols, rows, 1))));
      const msg = h('div', { class: 'g-msg', 'aria-live': 'polite' }); const count = h('span', { class: 'muted small' });
      const cells = Array.from({ length: cols * rows }, (_, i) => h('button', { type: 'button', class: 'pz-cell', tabindex: '-1',
        onpointerdown: (e) => { if (e.button) return; from = i; dragged = false; e.currentTarget.releasePointerCapture?.(e.pointerId); },
        onpointerenter: () => { if (from === null || from === i || done || paused) return; if (G.step) { dragged = true; const n = G.step(p, s, from, i); if (n) { act(n); from = i; } } else if (G.rect) { dragged = true; preview(from, i); } },
        onpointerup: () => { if (from !== null && from !== i && G.rect) act(G.rect(p, s, from, i)); from = null; },
        onclick: () => { if (dragged) { dragged = false; return; } cur = i; act(G.tap?.(p, s, i)); },
        oncontextmenu: (e) => { e.preventDefault(); cur = i; act(G.alt?.(p, s, i)); } }));
      const board = G.size ? h('div', { class: `pz-board ${G.cls || ''}`, tabindex: '0', role: 'group', 'aria-label': `${G.meta.name}, ${cols} by ${rows}. Arrow keys move, Enter acts.`, style: { gridTemplateColumns: `repeat(${cols}, ${px}px)`, gridAutoRows: `${px}px`, fontSize: `${Math.round(px * 0.44)}px` } }, cells) : h('div', { class: `pz-free ${G.cls || ''}`, tabindex: '0', role: 'group', 'aria-label': G.meta.name });
      const n = G.digits?.(p) || 0;
      const btn = (label, fn) => h('button', { class: 'btn small', type: 'button', onclick: () => { fn(); board.focus(); } }, label);
      const undo = btn('Undo', back); const again = btn('Start over', () => { if (!done && past.length) { past.push(s); s = G.init(p); marks.clear(); draw(); } });
      const check = G.wrong ? btn('Check', () => { if (done) return; checks++; marks = new Set(G.wrong(p, s)); say(marks.size ? `${marks.size} marked: ${marks.size === 1 ? 'it breaks' : 'they break'} a rule.` : 'Nothing wrong so far.', marks.size ? 'bad' : 'ok'); draw(); }) : null;
      const show = G.answer ? btn('Show solution', () => { if (done || ctx.hints.lockedFor() > 0) return; s = G.answer(p); marks.clear(); finish(false, 'This is the solution.'); }) : null;
      const pad = n ? h('div', { class: 'pz-pad' }, Array.from({ length: n + 1 }, (_, k) => btn(k === n ? 'Clear' : String(k + 1), () => act(G.digit(p, s, cur, k === n ? 0 : k + 1))))) : null;
      const note = h('div', { class: 'pz-note' }); const extra = h('div', { class: 'row pz-extra' });
      const giveUp = G.answer ? null : btn('Give up', () => { if (!done && ctx.hints.lockedFor() <= 0) finish(false, 'Not this time.'); });
      root.append(h('div', { class: 'g-center pz' }, note, board, pad, extra, h('div', { class: 'row pz-tools' }, G.once ? null : undo, G.once ? null : again, check, show, giveUp, count), msg));
      const say = (t, cls = '') => { msg.textContent = t || ''; msg.className = `g-msg ${cls}`; };
      const act = (next) => { if (done || paused || !next || next === s) return; past.push(s); s = next; marks.clear(); say(''); draw(); if (G.solved(p, s)) finish(true, G.won?.(p, s, past.length) || 'Solved!'); else if (G.lost?.(p, s)) { const last = G.answer?.(p); if (last) s = last; finish(false, G.lost(p, s) || 'Not this time.'); } else { const stuck = G.over?.(p, s); if (stuck) say(stuck, 'bad'); } };
      function back() { if (done || G.once || !past.length) return; s = past.pop(); marks.clear(); say(''); draw(); }
      function preview(a, b) { const box = new Set(boxCells(cols, a, b)); cells.forEach((c, i) => c.classList.toggle('pre', box.has(i))); }
      function draw() {
        cells.forEach((el, i) => {
          const c = G.cell(p, s, i); el.className = `pz-cell ${c.cls || ''}${i === cur ? ' cur' : ''}${marks.has(i) ? ' bad' : ''}`;
          fill(el, [...(c.arms || '')].map((a) => h('i', { class: `arm ${a}` })), c.corner ? h('small', {}, c.corner) : null, c.text ?? null, c.notes ? h('em', {}, c.notes) : null);
          if (c.tone != null) el.style.setProperty('--tone', typeof c.tone === 'string' ? c.tone : TONES[c.tone % TONES.length]); else el.style.removeProperty('--tone');
          el.setAttribute('aria-label', `Row ${Math.floor(i / cols) + 1}, column ${(i % cols) + 1}: ${c.label ?? c.text ?? 'empty'}`);
        });
        if (G.draw) { const key = board.contains(document.activeElement) ? document.activeElement.dataset.k : null; fill(board, G.draw(p, s, act, { d, say, redraw: draw, done })); if (key) (board.querySelector(`[data-k="${key}"]`) || board).focus({ preventScroll: true }); }
        fill(note, G.note?.(p, s) ?? null); fill(extra, G.extra?.(p, s, act) ?? null); undo.disabled = done || !past.length;
        const best = G.best?.(p); count.textContent = best ? `${past.length} moves · can be done in ${best}` : '';
      }
      function finish(ok, text) {
        done = true; clearInterval(tick); draw(); say(text, ok ? 'ok' : ''); board.classList.add('done');
        const r = (G.score || scorePuzzle)({ solved: ok, d, seconds: time.ms() / 1000, moves: past.length, best: G.best?.(p), par: G.par?.(p, d), checks, p, s });
        end = setTimeout(() => ctx.onFinish({ ...r, timeMs: time.ms(), difficulty: d }), ok ? 1100 : 2600); time.pause();
      }
      const lock = () => { const left = Math.ceil(ctx.hints.lockedFor() / 1000); for (const [b, t] of [[show, 'Show solution'], [giveUp, 'Give up']]) if (b) { b.disabled = done || left > 0; b.textContent = left > 0 ? `${t} (${left}s)` : t; } };
      const tick = setInterval(lock, 250); lock();
      const onKey = (e) => {
        if (paused || done || e.altKey || e.metaKey || e.target.closest?.('input, textarea, select, dialog')) return;
        if (e.ctrlKey) { if (e.key.toLowerCase() === 'z') { e.preventDefault(); back(); } return; }
        const v = DIR[e.key];
        if (v && G.key) { e.preventDefault(); act(G.key(p, s, e.key.slice(5).toLowerCase())); return; }
        if (G.keys && !v) { const next = G.keys(p, s, e.key.toLowerCase()); if (next) { e.preventDefault(); act(next); return; } }
        if (!cols) return;
        if (v) { e.preventDefault(); const x = (cur % cols) + v[0]; const y = Math.floor(cur / cols) + v[1]; if (x < 0 || y < 0 || x >= cols || y >= rows) return; const to = y * cols + x; if (e.shiftKey && G.step) act(G.step(p, s, cur, to)); cur = to; if (from !== null && G.rect) { draw(); preview(from, cur); } else draw(); return; }
        if (/^[0-9]$/.test(e.key) && n && Number(e.key) <= n) { e.preventDefault(); act(G.digit(p, s, cur, Number(e.key))); return; }
        if ((e.key === 'Backspace' || e.key === 'Delete') && n) { e.preventDefault(); act(G.digit(p, s, cur, 0)); return; }
        const onButton = e.target.closest?.('button:not(.pz-cell), a');
        if ((e.key === 'Enter' || e.key === ' ') && !onButton) { e.preventDefault(); if (G.rect && !G.tapOnly?.(p, s, cur)) { if (from === null) { from = cur; preview(cur, cur); } else { const a = from; from = null; act(G.rect(p, s, a, cur)); } } else act(G.tap?.(p, s, cur)); } else if (e.key.toLowerCase() === 'x' && G.alt) act(G.alt(p, s, cur));
      };
      const up = () => { if (from !== null && dragged) { from = null; draw(); } else if (!G.rect) from = null; };
      document.addEventListener('keydown', onKey); document.addEventListener('pointerup', up); draw(); board.focus({ preventScroll: true });
      return {
        pause() { paused = true; time.pause(); root.style.visibility = 'hidden'; },
        resume() { paused = false; if (!done) time.resume(); root.style.visibility = ''; },
        destroy() { done = true; clearInterval(tick); clearTimeout(end); document.removeEventListener('keydown', onKey); document.removeEventListener('pointerup', up); },
      };
    },
  };
}

/** Line and area colours that stay apart for most kinds of colour vision (Okabe–Ito and two more). */
export const TONES = ['#56b4e9', '#e69f00', '#009e73', '#cc79a7', '#f0e442', '#d55e00', '#7a86ff', '#9ad17b', '#c9b8a8', '#4fd0c6'];
export const boxCells = (cols, a, b) => { const [x1, x2] = [a % cols, b % cols].sort((m, k) => m - k); const [y1, y2] = [Math.floor(a / cols), Math.floor(b / cols)].sort((m, k) => m - k); const out = []; for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) out.push(y * cols + x); return out; };
