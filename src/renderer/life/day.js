// One day in short: what was planned, done and noted.
import { h, plural } from '../ui/dom.js';
import { sheet } from '../ui/kit.js';
import { nice, howLong } from './forms.js';

const life = window.api.life;

export async function showDay(date) {
  const d = await life.day(date);
  const bits = [d.sleep !== null && `slept ${(d.sleep / 60).toFixed(1)} h`, d.move && `moved ${d.move} min`, d.water && `${plural(d.water, 'glass', 'glasses')} of water`, d.pages && `${plural(d.pages, 'page')} read`].filter(Boolean);
  const list = (title, xs) => (xs.length ? [h('p', { class: 'label', style: { margin: '14px 0 4px' } }, title), h('ul', { class: 'plain-list' }, xs)] : null);
  await sheet((close) => [h('h2', {}, new Date(`${date}T12:00`).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })), d.line ? h('blockquote', {}, d.line) : null,
    list('Top 3', d.top.map((t) => h('li', { class: t.doneAt ? 'done' : '' }, t.text))), list('Plans', d.plans.map((p) => h('li', { class: p.doneAt ? 'done' : '' }, p.time ? `${p.time} ` : '', p.title, p.durationMin ? h('span', { class: 'label' }, ` ${howLong(p.durationMin)}`) : null))), list('Habits', d.habits.map((n) => h('li', { class: 'done' }, n))),
    bits.length ? h('p', { class: 'muted', style: { marginTop: '14px' } }, `${bits.join(', ')}.`.replace(/^./, (c) => c.toUpperCase())) : null, !d.line && !d.top.length && !d.plans.length && !d.habits.length && !bits.length ? h('p', { class: 'muted' }, 'Nothing noted that day.') : null,
    h('div', { class: 'actions' }, h('a', { class: 'btn', href: `#/life/plan?view=week&from=${date}`, onclick: () => close() }, 'Open its week'), h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => close() }, 'Close'))], { label: nice(date) });
}
