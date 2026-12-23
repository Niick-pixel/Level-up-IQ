// The tab at the edge of the screen in Life: what's next, without leaving the page.
import { h, fill, toast } from '../ui/dom.js';
import { iconButton, checkCircle } from '../ui/kit.js';
import { floatGlass, SHEET } from '../ui/liquid/use.js';
import { icon } from '../ui/icons.js';
import { act } from './forms.js';
import { addText } from './add.js';
import { runningCard, passed, mmss } from './focus.js';
import { medStrip } from './med-strip.js';

export function nowPanel() {
  const life = window.api.life; let open = false; let run = null; let g = null; let stopMeds = null; let focus = null; let visible = false;
  const word = h('span', {}, 'Now');
  const tab = h('button', { class: 'now-tab lg-card', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'now', onclick: () => set(!open) }, icon('panel'), word);
  const panel = h('aside', { class: 'now-panel lg-sheet', id: 'now', 'aria-label': 'What’s next', inert: true });
  document.body.append(tab, panel);
  const next = h('div', { class: 'now-next' }); const meds = h('div', { class: 'now-meds' }); const timer = h('div', {});
  const quick = h('input', { type: 'text', placeholder: 'Add: call Sam 4pm', 'aria-label': 'Add something', maxlength: 300 });
  const form = h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); const t = quick.value.trim(); if (t && await addText(t)) quick.value = ''; }) }, quick, h('button', { class: 'btn', type: 'submit' }, 'Add'));
  fill(panel, h('header', { class: 'row', style: { justifyContent: 'space-between' } }, h('h2', { style: { margin: 0 } }, 'Now'), iconButton('close', 'Close', () => set(false))), h('div', { class: 'now-scroll' }, timer, next, h('h3', {}, 'Medicine'), meds), form);

  async function draw() {
    if (!visible) return;
    const d = await life.today().catch(() => null);
    focus = d?.focus || null; label();
    if (!open || !d) return;
    const todo = d.plans.filter((p) => !p.doneAt); const first = todo[0]; const rest = todo.slice(1, 4);
    run?.stop(); run = focus ? runningCard(focus, { small: true }) : null; fill(timer, run?.el);
    const row = (p) => h('div', { class: 'item' }, checkCircle(`${p.title}, done`, false, act((on) => life.donePlan(p.id, p.date, on))), h('span', { class: 'figure when' }, p.time || '–'), h('span', { class: 'name' }, p.title));
    fill(next, first ? [h('div', { class: 'label' }, 'Next'), h('div', { class: 'now-first' }, h('b', {}, first.title), h('div', { class: 'small muted' }, first.time ? `at ${first.time}` : 'any time today'),
      h('div', { class: 'row', style: { marginTop: '10px' } }, h('button', { class: 'btn small primary', type: 'button', onclick: act(() => life.donePlan(first.id, first.date, true)) }, 'Done'), focus ? null : h('button', { class: 'btn small', type: 'button', onclick: act(async () => { await life.startFocus({ title: first.title, kind: 'plan', refId: first.id, refDate: first.date, plannedMin: first.durationMin || 25 }); toast(`Focus: ${first.durationMin || 25} minutes.`); }) }, 'Focus on it'))), rest.map(row)] : h('p', { class: 'muted' }, d.plans.length ? 'Everything planned for today is done.' : 'Nothing planned for today.'));
  }
  function label() { const t = focus ? mmss(Math.abs(focus.plannedMin * 60000 - passed(focus))) : 'Now'; if (word.textContent !== t) word.textContent = t; tab.classList.toggle('on', Boolean(focus)); }
  function set(on) {
    if (on === open) return;
    open = on; tab.setAttribute('aria-expanded', String(on)); panel.inert = !on; document.body.classList.toggle('now-open', on); if (on) { g?.destroy(); g = floatGlass(panel, SHEET); g.appear(); } else { const old = g; g = null; setTimeout(() => old?.destroy(), 350); }
    if (on) { stopMeds = medStrip(meds, { emptyText: 'Nothing to take today.' }); draw().then(() => quick.focus({ preventScroll: true })); } else { stopMeds?.(); stopMeds = null; run?.stop(); run = null; if (panel.contains(document.activeElement) || document.activeElement === document.body) tab.focus({ preventScroll: true }); }
  }
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  document.addEventListener('pointerdown', (e) => { if (open && !panel.contains(e.target) && !tab.contains(e.target) && !e.target.closest('dialog, .toast')) set(false); });
  window.api.onLifeChanged(() => draw());
  setInterval(() => { if (visible && focus && !document.hidden) label(); }, 1000);
  return { show(on) { visible = on; tab.hidden = !on; panel.hidden = !on; set(false); if (on) draw(); } }; // it closes when you go to another page
}
