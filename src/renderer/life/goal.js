// The path of one goal: months, the weeks inside them, and today. Progress is what you finished.
import { h, fill, plural, toast } from '../ui/dom.js';
import { ring, checkCircle, iconButton, pill } from '../ui/kit.js';
import { pageHead } from '../ui/board.js';
import { act, undoToast, nice } from './forms.js';
import { monthsLeft, weeksOf, stepShare } from '../../shared/goal-path.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life;
const monthName = (m) => new Date(`${m}-15T12:00`).toLocaleDateString('en', { month: 'long' });

export async function renderGoal(view, params) {
  const id = params.id; const page = h('div', { class: 'life goal-page' }); view.append(page); let gone = false; let sig = ''; const open = new Set();
  const adder = (d, period, parentId, text) => { const i = h('input', { type: 'text', placeholder: text, 'aria-label': `${text}, ${parentId ? `week of ${nice(period)}` : monthName(period)}`, maxlength: 200, 'data-key': `${parentId || ''}${period}` });
    return h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); const t = i.value.trim(); if (!t) return; i.value = ''; if (parentId) open.add(parentId); await life.addStep(id, { title: t, period, parentId }); }) }, i, h('button', { class: 'btn small', type: 'submit' }, 'Add')); };
  function step(d, s, kids) {
    const name = h('input', { type: 'text', class: 'plain', value: s.title, 'aria-label': 'Step', maxlength: 200, onchange: act((e) => life.editStep(s.id, { title: e.target.value.trim() || s.title })) });
    return h('div', { class: `step ${s.done ? 'done' : ''}` }, kids.length ? h('span', { class: 'figure step-share' }, `${Math.round(stepShare(s, d.steps) * 100)}%`) : checkCircle(`${s.title}, done`, s.done, act((on) => life.editStep(s.id, { done: on }))), name,
      s.planned ? h('span', { class: 'label' }, nice(s.planned)) : s.done || kids.length ? null : iconButton('arrow', `Plan “${s.title}” for today`, act(async () => { await life.scheduleStep(s.id, d.today); toast('On today’s plan. Ticking it there finishes this step.', 4000); }), { class: 'icon-btn mini' }),
      iconButton('close', `Remove “${s.title}”`, act(async () => { const rows = await life.removeStep(s.id); undoToast('Removed.', () => life.restoreSteps(rows)); }), { class: 'icon-btn mini' }));
  }
  function month(d, m) {
    const tops = d.steps.filter((s) => !s.parentId && s.period === m); const now = d.today.slice(0, 7) === m;
    return h('section', { class: `lg-card month ${now ? 'now' : ''} ${m < d.today.slice(0, 7) ? 'past' : ''}` }, h('header', { class: 'row', style: { justifyContent: 'space-between' } }, h('h2', { style: { margin: 0 } }, monthName(m)), now ? h('span', { class: 'label' }, 'This month') : null),
      tops.map((s) => { const kids = d.steps.filter((k) => k.parentId === s.id); const weeks = weeksOf(m);
        return h('div', { class: 'step-group' }, step(d, s, kids), h('details', { open: open.has(s.id) || (now && kids.length > 0), ontoggle: (e) => (e.target.open ? open.add(s.id) : open.delete(s.id)) }, h('summary', {}, kids.length ? `${kids.filter((k) => k.done).length} of ${plural(kids.length, 'weekly step')}` : 'Split into weeks'),
          weeks.map((w) => h('div', { class: `week-row ${d.today >= w && d.today < addDays(w, 7) ? 'now' : ''}` }, h('div', { class: 'label' }, `Week of ${nice(w).replace(/^\w+, /, '')}`), kids.filter((k) => k.period === w).map((k) => step(d, k, [])), adder(d, w, s.id, 'A step for this week'))))); }),
      adder(d, m, null, tops.length ? 'Another step' : 'A step for this month'));
  }
  function split(d) {
    const n = h('input', { type: 'number', min: 1, max: 100000, placeholder: '24', 'aria-label': 'How many', style: { width: '96px' } }); const u = h('input', { type: 'text', placeholder: 'books', 'aria-label': 'Of what', maxlength: 60, style: { width: '170px' } });
    const left = monthsLeft(d.goal.year, d.today);
    return left.length ? h('form', { class: 'lg-card ask-card', onsubmit: act(async (e) => { e.preventDefault(); await life.splitGoal(id, { total: Number(n.value), unit: u.value }); }) }, h('div', { class: 'grow' }, h('b', {}, 'Is it a number?'), h('div', { class: 'small muted' }, `It’s spread evenly over the ${left.length === 1 ? 'month' : `${left.length} months`} left. You can change every step.`)), n, u, h('button', { class: 'btn', type: 'submit' }, 'Split it')) : null;
  }
  async function draw() {
    const [d, of] = await Promise.all([life.path(id), life.projectsOf(id)]); if (gone) return;
    const now = JSON.stringify([d, of]); if (now === sig) return;
    const a = document.activeElement; const key = page.contains(a) ? a.dataset.key || null : null; const typed = key ? a.value : '';
    if (page.contains(a) && a.classList.contains('plain') && a.value !== a.defaultValue) return; // still typing
    sig = now;
    const months = [...new Set([...d.steps.filter((s) => !s.parentId).map((s) => s.period), ...monthsLeft(d.goal.year, d.today)])].sort();
    fill(page, h('a', { class: 'back small', href: `#/life/year?y=${d.goal.year}` }, `← ${d.goal.year}`),
      pageHead(d.goal.title, d.total ? `${d.done} of ${plural(d.total, 'step')} done` : 'Break it into months, then weeks, then today.', !d.total && !d.goal.done_at ? null : ring(d.goal.done_at ? 1 : d.share || 0, 'Progress', h('div', { class: 'figure' }, d.total ? `${Math.round((d.share || 0) * 100)}` : '–'), h('div', { class: 'label' }, '%')),
        pill(d.goal.done_at ? 'Not reached yet' : 'Goal reached', act(async () => { await life.saveGoal(d.goal.year, { id, title: d.goal.title, nextAction: d.goal.next_action, done: !d.goal.done_at }); }))),
      of.length ? h('div', { class: 'row chips goal-projects' }, h('span', { class: 'small muted' }, of.length === 1 ? 'Its project:' : 'Its projects:'), of.map((p) => h('a', { class: 'chip', href: `#/life/projects/${p.id}` }, p.title, h('span', { class: 'label' }, p.doneAt ? ' finished' : p.total ? ` ${p.done} of ${p.total}` : '')))) : null,
      d.steps.length ? null : split(d), h('div', { class: 'months' }, months.map((m) => month(d, m))));
    if (key) { const i = page.querySelector(`[data-key="${key}"]`); if (i) { i.value = typed; i.focus(); } }
  }
  await draw();
  const off = window.api.onLifeChanged(() => draw().catch(() => {}));
  return () => { gone = true; off(); };
}
