// The weekly review: five quiet minutes, one question at a time.
import { h, fill, plural, toast } from '../ui/dom.js';
import { segmented, pill, iconButton } from '../ui/kit.js';
import { pageHead } from '../ui/board.js';
import { act, nice } from './forms.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life;
const sum = (days, f) => Object.values(days).reduce((a, x) => a + (f(x) || 0), 0); const mean = (days, k) => { const xs = Object.values(days).map((x) => x[k]).filter((v) => v != null); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; };
const span = (d) => `${nice(d.week)} to ${nice(d.to)}`;

export async function renderReview(view, params) {
  const d = await life.review(params.get('week') || ''); const key = `review.${d.week}`; let gone = false; let step = 0; let saved = null;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* starts fresh */ }
  const x = { well: saved?.well ?? d.well, slipped: saved?.slipped ?? d.slipped, three: saved?.three ?? d.three.map((t) => t.text), open: saved?.open ?? {} };
  const keep = () => { try { localStorage.setItem(key, JSON.stringify(x)); } catch { /* fine */ } };
  const forget = () => { try { localStorage.removeItem(key); } catch { /* fine */ } };
  const card = h('section', { class: 'lg-card review-card', 'aria-live': 'off' }); const names = ['Your week', 'Went well', 'Slipped', 'Next week'];
  const area = (k, label, hint) => h('textarea', { 'aria-label': label, placeholder: hint, maxlength: 4000, autofocus: true, oninput: (e) => { x[k] = e.target.value; keep(); }, onkeydown: (e) => { if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); go(1); } } }, x[k]);
  const num = (name, now, before, say = String) => (now === null ? null : h('div', { class: 'stat-tile lg-inset' }, h('div', { class: 'label' }, name), h('div', { class: 'figure' }, say(now)), h('div', { class: 'small muted' }, before === null ? 'nothing to compare with' : `${say(before)} the week before`)));
  const was = (f) => (Object.values(d.before).some((y) => y.done || y.sleep_min || y.mood) ? f : null);
  const steps = [
    () => [h('h2', {}, 'This is how it went'), h('div', { class: 'stat-tiles wide' }, num('Things done', sum(d.days, (y) => y.done), was(sum(d.before, (y) => y.done))), num('Habits', mean(d.days, 'habits'), mean(d.before, 'habits'), (v) => `${Math.round(v * 100)} %`), num('Sleep', mean(d.days, 'sleep_min'), mean(d.before, 'sleep_min'), (v) => `${(v / 60).toFixed(1)} h`), num('Mood', mean(d.days, 'mood'), mean(d.before, 'mood'), (v) => v.toFixed(1))),
      d.set.length ? [h('h3', {}, 'What you wanted from it'), h('ul', { class: 'plain-list' }, d.set.map((t) => h('li', { class: t.doneAt ? 'done' : '' }, t.text)))] : null,
      d.lines.length ? [h('h3', {}, 'Your lines'), h('dl', { class: 'lines items' }, d.lines.map((l) => [h('dt', { class: 'label' }, nice(l.date)), h('dd', {}, l.text)]))] : null],
    () => [h('h2', {}, 'What went well?'), d.finished.length ? h('p', { class: 'small muted review-done' }, `You finished: ${d.finished.slice(0, 12).join(', ')}${d.finished.length > 12 ? `, and ${d.finished.length - 12} more` : ''}.`) : null, area('well', 'What went well?', 'Small things count.')],
    () => [h('h2', {}, 'What slipped?'), area('slipped', 'What slipped, and why?', 'And why, if you know. No blame.'), d.open.length ? [h('h3', {}, 'Still open'), h('div', { class: 'items' }, d.open.map((p) => h('div', { class: 'item' }, h('span', { class: 'name' }, p.title, h('span', { class: 'label' }, nice(p.on))), segmented({ label: p.title, options: [['week', 'Next week'], ['list', 'The List'], ['done', 'Done'], ['drop', 'Drop'], ['leave', 'Leave']], value: x.open[p.id] || 'leave', onChange: (v) => { x.open[p.id] = v; keep(); } }))))] : null],
    () => [h('h2', {}, 'Three things for next week'), h('p', { class: 'muted' }, `${nice(d.next)} to ${nice(addDays(d.next, 6))}. If only these happen, it was a good week.`), h('div', { class: 'top3' }, [0, 1, 2].map((i) => h('div', { class: 'item' }, h('span', { class: 'figure' }, String(i + 1)), h('input', { type: 'text', class: 'plain', value: x.three[i] || '', maxlength: 200, 'aria-label': `Next week’s ${i + 1}`, placeholder: ['The one that matters most', 'Then this', 'And this'][i], autofocus: i === 0, oninput: (e) => { x.three[i] = e.target.value; keep(); }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); const all = card.querySelectorAll('.top3 input'); (all[i + 1] || card.querySelector('.btn.primary')).focus(); } } }))))],
  ];
  const save = act(async () => { await life.saveReview({ week: d.week, well: x.well, slipped: x.slipped, three: x.three, open: d.open.map((p) => ({ id: p.id, date: p.date, what: x.open[p.id] || 'leave' })) }); forget(); toast('Done. See you next week.', 4000); location.hash = '#/life/home'; });
  function go(by) { const to = step + by; if (to < 0) return; if (to >= steps.length) { save(); return; } step = to; paint(); }
  function paint() {
    if (gone) return;
    fill(card, h('div', { class: 'review-steps', role: 'group', 'aria-label': 'Steps' }, names.map((n, i) => h('button', { type: 'button', class: i < step ? 'past' : '', 'aria-current': i === step ? 'step' : null, onclick: () => { step = i; paint(); } }, h('i', {}), h('span', { class: 'label' }, n)))), h('div', { class: 'review-body' }, steps[step]()),
      h('div', { class: 'actions' }, step ? h('button', { class: 'btn', type: 'button', onclick: () => go(-1) }, 'Back') : null, h('button', { class: 'btn primary', type: 'button', onclick: () => go(1) }, step === steps.length - 1 ? 'Finish' : 'Next')));
    (card.querySelector('.review-body [autofocus]') || card.querySelector('.actions .primary')).focus({ preventScroll: true });
  }
  function read() { // one you finished: to read, or to change
    fill(card, h('div', { class: 'review-body' }, steps[0](), d.well ? [h('h3', {}, 'What went well'), h('p', { class: 'pre' }, d.well)] : null, d.slipped ? [h('h3', {}, 'What slipped'), h('p', { class: 'pre' }, d.slipped)] : null, d.three.some((t) => t.text) ? [h('h3', {}, 'For the week after'), h('ul', { class: 'plain-list' }, d.three.filter((t) => t.text).map((t) => h('li', { class: t.doneAt ? 'done' : '' }, t.text)))] : null), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => { step = 1; paint(); } }, 'Change it')));
  }
  const older = d.earlier.filter((w) => w !== d.week); const to = (w) => { location.hash = `#/life/review?week=${w}`; };
  view.append(h('div', { class: 'life review fills' }, pageHead('Weekly review', `${span(d)}. ${d.doneAt ? 'You looked back on this week.' : 'About five minutes.'}`, iconButton('left', 'The week before', () => to(addDays(d.week, -7))), iconButton('right', 'The week after', () => to(d.next), { disabled: d.next > d.today || null }), older.length ? h('select', { 'aria-label': 'Earlier reviews', onchange: (e) => { if (e.target.value) to(e.target.value); } }, h('option', { value: '' }, 'Earlier reviews'), older.map((w) => h('option', { value: w }, nice(w)))) : null,
    d.doneAt ? null : pill('Not this week', act(async () => { await life.skipReview(d.week); forget(); location.hash = '#/life/home'; }))), card));
  if (d.doneAt && !saved) read(); else paint();
  return () => { gone = true; };
}
