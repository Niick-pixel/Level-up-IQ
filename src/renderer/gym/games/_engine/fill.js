// Number fields to fill in. make(rng, d) → p; view(p, field) → node, where field(key, { answer, label, cls })
// makes one input. Finishes when all fields are right; Check marks the wrong ones.
import { h } from '../../../ui/dom.js';
import { clock } from './common.js';
import { scorePuzzle } from './puzzle.js';

export function fillGame({ meta, make, view, par }) {
  return { meta, start(root, ctx) {
    const p = make(ctx.rng, ctx.difficulty); const time = clock(); const all = []; let done = false; let checks = 0; let end = 0;
    const right = (f) => f.el.value.trim() !== '' && Number(f.el.value.replace('−', '-')) === f.answer;
    const field = (key, { answer, label, cls = '' }) => { const el = h('input', { class: `${cls} fill-in`, inputmode: 'numeric', autocomplete: 'off', 'aria-label': label, maxlength: '6' }); el.addEventListener('input', () => { el.value = el.value.replace(/[^0-9−-]/g, ''); el.classList.remove('wrong'); if (all.every(right)) finish(true); }); el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const i = all.findIndex((f) => f.el === el); (all.slice(i + 1).find((f) => !f.el.value) || all.find((f) => !f.el.value))?.el.focus(); } }); all.push({ key, answer, el }); return el; };
    const msg = h('div', { class: 'g-msg', 'aria-live': 'polite' }); const show = h('button', { type: 'button', class: 'btn small', onclick: () => { if (done || ctx.hints.lockedFor() > 0) return; all.forEach((f) => { f.el.value = String(f.answer); }); finish(false); } }, 'Show solution');
    const check = h('button', { type: 'button', class: 'btn primary', onclick: () => { if (done) return; checks++; const bad = all.filter((f) => f.el.value && !right(f)); bad.forEach((f) => f.el.classList.add('wrong')); msg.textContent = bad.length ? `${bad.length} wrong.` : 'Right so far.'; msg.className = `g-msg ${bad.length ? 'bad' : 'ok'}`; } }, 'Check');
    root.append(h('div', { class: 'g-center' }, view(p, field), h('div', { class: 'row' }, check, show), msg)); all[0]?.el.focus();
    const tick = setInterval(() => { const left = Math.ceil(ctx.hints.lockedFor() / 1000); show.disabled = done || left > 0; show.textContent = left > 0 ? `Show solution (${left}s)` : 'Show solution'; }, 250);
    function finish(solved) { if (done) return; done = true; clearInterval(tick); time.pause(); all.forEach((f) => { f.el.disabled = true; }); msg.textContent = solved ? 'Solved!' : 'This is the solution.'; msg.className = `g-msg ${solved ? 'ok' : ''}`; end = setTimeout(() => ctx.onFinish({ ...scorePuzzle({ solved, d: ctx.difficulty, seconds: time.ms() / 1000, par: par(p), checks }), timeMs: time.ms(), difficulty: ctx.difficulty }), solved ? 1000 : 2600); }
    return { pause() { time.pause(); root.style.visibility = 'hidden'; }, resume() { if (!done) time.resume(); root.style.visibility = ''; }, destroy() { done = true; clearInterval(tick); clearTimeout(end); } };
  } };
}
