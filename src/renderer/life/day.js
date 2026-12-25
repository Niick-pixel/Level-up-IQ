// One day in short: what was planned, done and noted.
import { h, fill, plural } from '../ui/dom.js';
import { sheet, iconButton, checkCircle } from '../ui/kit.js';
import { addDays } from '../../shared/recurrence.js';
import { daysOff, offText } from './off.js';
import { act, nice, howLong } from './forms.js';
import { feelRows } from './feel.js';

const life = window.api.life;

export async function showDay(date) {
  const d = await life.day(date);
  const bits = [d.sleep !== null && `slept ${(d.sleep / 60).toFixed(1)} h`, d.move && `moved ${d.move} min`, d.water && `${plural(d.water, 'glass', 'glasses')} of water`, d.pages && `${plural(d.pages, 'page')} read`].filter(Boolean);
  const list = (title, xs) => (xs.length ? [h('p', { class: 'label', style: { margin: '14px 0 4px' } }, title), h('ul', { class: 'plain-list' }, xs)] : null);
  await sheet((close) => [h('h2', {}, new Date(`${date}T12:00`).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })), d.off ? h('p', { class: 'muted' }, `${offText(d.off)}.`) : null, d.line ? h('blockquote', {}, d.line) : null,
    list('Top 3', d.top.map((t) => h('li', { class: t.doneAt ? 'done' : '' }, t.text))), list('Plans', d.plans.map((p) => h('li', { class: p.doneAt ? 'done' : '' }, p.time ? `${p.time} ` : '', p.title, p.durationMin ? h('span', { class: 'label' }, ` ${howLong(p.durationMin)}`) : null))), list('Habits', d.habits.map((n) => h('li', { class: 'done' }, n))), list('From The List', d.list.map((n) => h('li', { class: 'done' }, n))),
    bits.length ? h('p', { class: 'muted', style: { marginTop: '14px' } }, `${bits.join(', ')}.`.replace(/^./, (c) => c.toUpperCase())) : null, !d.line && !d.top.length && !d.plans.length && !d.habits.length && !d.list.length && !bits.length ? h('p', { class: 'muted' }, 'Nothing noted that day.') : null,
    h('div', { class: 'actions' }, h('a', { class: 'btn', href: `#/life/plan?view=week&from=${date}`, onclick: () => close() }, 'Open its week'), date < d.today ? h('button', { class: 'btn', type: 'button', onclick: () => { close(); fillDay(date); } }, 'Fill it in') : null, h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => close() }, 'Close'))], { label: nice(date) });
}

/** A day you forgot: sleep, mood, energy, water, habits and its line, for any day before today. Every tap is saved. */
export async function fillDay(date) {
  await sheet((close) => {
    const box = h('div', { class: 'fill-day' }); let x = null; let line = null;
    const keep = async () => { if (x && line && line.value.trim() !== (x.line || '')) await life.line(x.date, line.value); };
    const go = (d) => act(async () => { await keep(); await show(d); })();
    async function show(d) {
      x = await life.day(d); const { today } = x; let water = x.water || 0; const glasses = h('b', { role: 'status' });
      const drink = (by) => act(async () => { water = Math.max(0, Math.min(40, water + by)); await life.metric(d, 'water', water || null); say(); }); const say = () => { glasses.textContent = plural(water, 'glass', 'glasses'); };
      line = h('input', { type: 'text', value: x.line || '', maxlength: 400, placeholder: 'One sentence worth keeping', 'aria-label': 'The day in one line', style: { width: '100%' } });
      const heldBy = document.activeElement?.closest?.('.fill-day')?.querySelector(':focus')?.getAttribute('aria-label');
      fill(box, h('header', { class: 'row' }, iconButton('left', 'The day before', () => go(addDays(d, -1))), h('h2', { class: 'grow' }, d === addDays(today, -1) ? 'Yesterday' : nice(d)), iconButton('right', 'The day after', () => go(addDays(d, 1)), { disabled: addDays(d, 1) >= today })),
        feelRows({ date: d, sleep: x.sleep, mood: x.mood, energy: x.energy, goals: x.goals }),
        h('div', { class: 'row water' }, h('span', { class: 'label grow' }, 'Water'), glasses, iconButton('minus', 'One less glass', drink(-1)), iconButton('plus', 'One more glass', drink(1))),
        x.habitList.length || x.off ? [h('p', { class: 'label', style: { margin: '12px 0 4px' } }, x.off ? `Habits. ${offText(x.off)}, so none was due.` : 'Habits'), h('div', { class: 'items scroll' }, x.habitList.map((p) => h('label', { class: 'item' }, checkCircle(`${p.name}, done that day`, p.done, act((on) => life.habit(p.id, d, on))), h('span', { class: 'name' }, p.name))))] : null,
        h('p', { class: 'label', style: { margin: '12px 0 6px' } }, 'The day in one line'), line); say();
      if (heldBy) [...box.querySelectorAll('[aria-label]')].find((b) => b.getAttribute('aria-label') === heldBy && !b.disabled)?.focus();
    }
    show(date).catch(() => close());
    return h('form', { onsubmit: act(async (e) => { e.preventDefault(); await keep(); close(true); }) }, box, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: act(async () => { await keep(); const d = x.date; const t = x.today; close(); await daysOff(t, d); }) }, 'It was a day off'), h('button', { class: 'btn primary', type: 'submit', autofocus: true }, 'Done')));
  }, { label: 'Fill in a day' });
}

/** Sleep, mood, energy and the day's line in one small dialog, wherever you are. d = { date, sleep, mood, energy, line, goals } */
export async function noteDay(d, at = 'sleep') {
  const line = h('input', { type: 'text', value: d.line || '', maxlength: 400, placeholder: 'One sentence worth keeping', 'aria-label': 'The day in one line', style: { width: '100%' }, autofocus: at === 'line' });
  await sheet((close) => h('form', { onsubmit: act(async (e) => { e.preventDefault(); if (line.value.trim() !== (d.line || '')) await life.line(d.date, line.value); close(true); }) }, h('h2', {}, 'How are you today?'),
    feelRows({ ...d }), h('p', { class: 'label', style: { margin: '14px 0 6px' } }, 'The day in one line'), line,
    h('div', { class: 'actions' }, h('button', { class: 'btn ghost', type: 'button', onclick: act(async () => { if (line.value.trim() !== (d.line || '')) await life.line(d.date, line.value); close(); await fillDay(addDays(d.date, -1)); }) }, 'Yesterday…'), h('button', { class: 'btn primary', type: 'submit' }, 'Done'))), { label: 'How are you today?' });
}
