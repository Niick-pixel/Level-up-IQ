// A plan's few everyday facts in a small panel next to it. Everything else is one click further, in the full form.
// It isn't a dialog: the week behind it stays in view and usable. Solid, because it lies on a glass card.
import { h, toast } from '../ui/dom.js';
import { act, planForm, askScope, undoToast, howLong } from './forms.js';
import { motion } from '../ui/motion.js';

const life = window.api.life;
let open = null;
/** Closes the panel, if there is one. save: keep what was typed. */
export const closePlanCard = (save = false) => open?.(save);

export function planCard(p, at, { back = () => {}, commit }) {
  closePlanCard(true);
  const title = h('input', { type: 'text', value: p.title, maxlength: 300, 'aria-label': 'What' }); const date = h('input', { type: 'date', value: p.on, 'aria-label': 'Day' }); const time = h('input', { type: 'time', value: p.time || '', 'aria-label': 'Time' });
  const lengths = [15, 30, 45, 60, 75, 90, 120, 180, 240]; if (p.durationMin && !lengths.includes(p.durationMin)) lengths.push(p.durationMin);
  const long = h('select', { 'aria-label': 'How long' }, h('option', { value: '' }, 'No length'), lengths.sort((a, b) => a - b).map((m) => h('option', { value: m, selected: m === p.durationMin }, howLong(m))));
  const now = () => ({ title: title.value.trim() || p.title, date: date.value || p.on, time: time.value || null, durationMin: long.value ? Number(long.value) : null });
  const was = { title: p.title, date: p.on, time: p.time || null, durationMin: p.durationMin || null };
  const patch = () => Object.fromEntries(Object.entries(now()).filter(([k, v]) => v !== was[k]));
  const el = h('form', { class: 'plan-card', role: 'dialog', 'aria-label': `Change “${p.title}”`, onsubmit: (e) => { e.preventDefault(); close(true, true); } }, title, h('div', { class: 'when' }, date, time, long),
    h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', onclick: act(async () => { close(true); await life.donePlan(p.id, p.date, !p.doneAt); }) }, p.doneAt ? 'Not done' : 'Done'),
      h('button', { class: 'btn small danger', type: 'button', onclick: act(async () => { close(false, true); const scope = p.repeats ? await askScope('Delete') : 'all'; if (!scope) return; const n = await life.removePlan(p.id, p.date, scope); undoToast('Deleted.', () => life.undo(n)); }) }, 'Delete'),
      h('button', { class: 'btn small ghost', type: 'button', onclick: () => { const x = now(); close(false); planForm({ ...p, form: x }); } }, 'More…'), h('button', { class: 'btn small primary', type: 'submit' }, 'Save')));

  function close(save, focus = false) {
    if (open !== close) return; open = null; const change = patch(); el.remove(); removeEventListener('pointerdown', outside, true); removeEventListener('resize', gone);
    if (focus) back(); if (save && Object.keys(change).length) commit(p, change);
  }
  const outside = (e) => { if (!el.contains(e.target)) close(true); }; const gone = () => close(true);
  el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(false, true); } });
  open = close; document.body.append(el);
  // to the right of the plan, or to the left when there's no room, and always inside the window
  const r = at.getBoundingClientRect(); const w = el.offsetWidth; const ht = el.offsetHeight; const right = r.right + 10 + w < innerWidth - 8;
  el.style.left = `${right ? r.right + 10 : Math.max(8, r.left - w - 10)}px`; el.style.top = `${Math.max(8, Math.min(innerHeight - ht - 8, r.top - 6))}px`;
  motion.run([el], { opacity: [0, 1], translateX: [right ? -8 : 8, 0], duration: 160 });
  title.focus({ preventScroll: true }); title.select();
  setTimeout(() => { if (open === close) { addEventListener('pointerdown', outside, true); addEventListener('resize', gone); } }); // not the click that opened it
}
