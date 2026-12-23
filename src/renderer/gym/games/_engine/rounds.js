// Games of several short rounds, each with its own little stage: look, wait, answer.
//   makeRounds(rng, d) → rounds[]
//   play(box, round, t) draws one round in `box` and ends it with t.done(credit 0..1, text?)
// t gives timers that stop while the game is paused:
//   t.after(ms, fn), t.every(fn(dt, total)) once per frame, t.key(fn(e)), t.say(text, 'ok' | 'bad'), t.ctx, t.d, t.sound
import { h, clear } from '../../../ui/dom.js';
import { clock, clamp01 } from './common.js';

export function roundsGame({ meta, makeRounds, play, score, wait = 1100 }) {
  return { meta, start(root, ctx) {
    const d = ctx.difficulty; const rounds = makeRounds(ctx.rng, d); const got = []; const time = clock(); let over = false; let paused = false; let timers = []; let keys = []; let frame = 0; let last = 0; let ticks = [];
    const tally = h('div', { class: 'muted small' }); const box = h('div', { class: 'rd-box' }); const msg = h('div', { class: 'g-msg', 'aria-live': 'polite' }); root.append(h('div', { class: 'g-center rd' }, tally, box, msg));
    const say = (text = '', cls = '') => { msg.textContent = text; msg.className = `g-msg ${cls}`; };
    const loop = (now) => { if (over) return; const dt = Math.min(60, now - last); last = now; if (!paused) { for (const x of timers.slice()) { x.left -= dt; if (x.left <= 0 && timers.includes(x)) { timers = timers.filter((y) => y !== x); x.fn(); if (over) return; } } for (const f of ticks.slice()) { f.total += dt; f.fn(dt, f.total); } } frame = requestAnimationFrame(loop); };
    const reset = () => { timers = []; ticks = []; keys = []; };
    function next() {
      reset(); say(); clear(box); const i = got.length; if (i >= rounds.length) return end(); tally.textContent = `${i + 1} / ${rounds.length}`; let open = true;
      const t = { d, ctx, say, index: i, total: rounds.length, results: got, sound: ctx.settings?.gameSounds !== false, after: (ms, fn) => { const x = { left: ms, fn }; timers.push(x); return () => { timers = timers.filter((y) => y !== x); }; }, every: (fn) => { const f = { fn, total: 0 }; ticks.push(f); return () => { ticks = ticks.filter((g) => g !== f); }; }, key: (fn) => keys.push(fn),
        done: (credit, text, pause = wait) => { if (!open) return; open = false; reset(); got.push(clamp01(credit)); say(text ?? (credit >= 0.999 ? 'Correct.' : credit > 0 ? 'Close.' : 'Not this time.'), credit >= 0.999 ? 'ok' : credit > 0 ? '' : 'bad'); timers.push({ left: pause, fn: next }); } };
      play(box, rounds[i], t); return undefined;
    }
    function end() { over = true; time.pause(); const mean = got.reduce((a, b) => a + b, 0) / got.length; const r = score?.(got, d) || { score: Math.round(mean * got.length * 60 * (1 + d / 5)), accuracy: got.filter((g) => g >= 0.999).length / got.length, performance: mean }; ctx.onFinish({ ...r, timeMs: time.ms(), difficulty: d }); }
    const onKey = (e) => { if (paused || over || e.ctrlKey || e.metaKey || e.altKey) return; for (const f of keys.slice()) f(e); };
    document.addEventListener('keydown', onKey); last = performance.now(); frame = requestAnimationFrame(loop); next();
    return { pause() { paused = true; time.pause(); root.style.visibility = 'hidden'; }, resume() { paused = false; if (!over) time.resume(); root.style.visibility = ''; }, destroy() { over = true; cancelAnimationFrame(frame); document.removeEventListener('keydown', onKey); } };
  } };
}

/** "I'm ready" while studying: a button, and the time bar that ends the study by itself. */
export function study(t, ms, onEnd) {
  const bar = h('div', { class: 'g-timefill' }); let ended = false; const go = () => { if (ended) return; ended = true; stop(); onEnd(); }; const stop = t.every((_dt, total) => { bar.style.transform = `scaleX(${Math.max(0, 1 - total / ms)})`; if (total >= ms) go(); });
  const b = h('button', { type: 'button', class: 'btn', onclick: go }, 'Ready'); t.key((e) => { if (e.key === 'Enter' && !ended && e.target !== b) { e.preventDefault(); go(); } }); return h('div', { class: 'rd-study' }, h('div', { class: 'g-timebar' }, bar), b);
}
/** Answer buttons with number keys. pick(index) is called once. */
export function choices(t, list, pick, draw = (x) => x) { let used = false; const go = (i) => { if (used || i < 0 || i >= list.length) return; used = true; buttons.forEach((b) => { b.disabled = true; }); pick(i, buttons); }; const buttons = list.map((x, i) => h('button', { type: 'button', class: 'btn option', onclick: () => go(i) }, h('kbd', {}, String(i + 1)), ' ', draw(x, i))); t.key((e) => { if (/^[1-9]$/.test(e.key)) go(Number(e.key) - 1); }); return h('div', { class: 'options drawn' }, buttons); }
