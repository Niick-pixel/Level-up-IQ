// Today: the one screen of the day. Every tile is a function of today's data; a tile is only redrawn
// when its own part changed, and what you're typing stays where it is.
import { h, fill, toast, plural } from '../ui/dom.js';
import { makeBoard, toolbar } from '../ui/board.js';
import { ring, checkCircle, iconButton, segmented, dots, sheet } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { waterGlass } from '../ui/water.js';
import { medStrip } from './med-strip.js';
import { daysOff, offText } from './off.js';
import { act, planForm, habitForm, sortSheet, undoToast, nice, howLong, loadText } from './forms.js';
import { inDays } from './dates.js';
import { dayLoad, estimate } from '../../shared/realistic.js';
import { openOptions } from './options.js';
import { dateFacts } from '../../shared/date-facts.js';
import { addDays } from '../../shared/recurrence.js';
import { TODAY } from '../../shared/look.js';

const life = window.api.life;
export const NAMES = { hero: 'Date', meds: 'Medicine', plan: 'Today’s plan', dump: 'Clear your head', water: 'Water', habits: 'Habits', list: 'The List', sleep: 'Sleep', move: 'Move', reading: 'Reading', checkin: 'Check-in', streaks: 'Days since', line: 'One line a day', year: 'My year' };
const big = (text, size = 52) => h('div', { class: 'figure', 'data-roll': '1', style: { '--fs': `${size}px` } }, text);
const small = (label, onclick, cls = '') => h('button', { class: `btn small ${cls}`, type: 'button', onclick: act(onclick) }, label);
const none = (text) => h('p', { class: 'muted empty' }, text);

export function dateHero(now = new Date(), d = null) {
  const f = dateFacts(now);
  const next = [d?.next && { at: d.next.time, text: `${d.next.time} ${d.next.title}` }, d?.dose && new Date(d.dose.at).toDateString() === now.toDateString() && { at: d.dose.local.slice(11), text: `${d.dose.local.slice(11)} ${d.dose.name}` }].filter(Boolean).sort((a, b) => (a.at < b.at ? -1 : 1))[0];
  const planned = Boolean(d?.things); const soon = (d?.dates || []).filter((x) => x.days <= 7).slice(0, 2).map((x) => `${x.title}${x.turns ? ` turns ${x.turns}` : ''} ${inDays(x.days)}`).join(', ');
  return h('section', { class: 'lg-card date-hero', 'aria-label': 'Date' },
    h('div', { class: 'figure day' }, String(f.day)),
    h('div', { class: 'when' },
      h('h1', {}, `${f.weekday}, ${f.month}`),
      h('p', { class: 'hello' }, h('span', { class: next ? 'hi' : null }, d?.me.name ? `${f.hello.replace(/[.?]$/, '')}, ${d.me.name}${f.hello.slice(-1)}` : f.hello), next ? ` Next: ${next.text}.` : ''),
      soon ? h('p', { class: 'small soon-dates', style: { margin: '4px 0 0' } }, icon('flag'), ` ${soon}`) : planned ? h('p', { class: 'small muted', style: { margin: '4px 0 0' } }, `${plural(f.left, 'day')} left in ${f.year}`) : null),
    planned ? ring(d.share, 'Done today', h('div', { class: 'figure' }, `${Math.round(d.share * 100)}`, h('small', {}, '%')), h('div', { class: 'label' }, `${Math.round(d.share * d.things)} of ${d.things}`))
      : ring(f.share, `${f.year} so far`, h('div', { class: 'figure' }, String(f.left)), h('div', { class: 'label' }, f.left === 1 ? 'day left' : 'days left')));
}

function top3(d) {
  return h('div', { class: 'top3' }, d.top.map((t) => h('div', { class: `item ${t.doneAt ? 'done' : ''}` }, h('span', { class: 'figure' }, String(t.slot)),
    h('input', { type: 'text', class: 'plain', value: t.text, placeholder: ['The one that matters most', 'Then this', 'And this'][t.slot - 1], 'aria-label': `Top ${t.slot}`, maxlength: 200, 'data-keep': `top${t.slot}`, onchange: act((e) => life.top(d.date, t.slot, { text: e.target.value })), onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } }),
    t.text ? checkCircle(`${t.text}, done`, t.doneAt, act((on) => life.top(d.date, t.slot, { done: on }))) : null)));
}

export const levelMark = (p) => (p.annoy && p.annoy !== 'quiet' ? h('span', { class: `level ${p.annoy}`, title: { nudge: 'Nudge', nag: 'Nag', never: 'Never stop' }[p.annoy] }, icon('bell')) : null);

/** What's still open today, as the realistic-day check wants it. */
const openToday = (d) => [...d.plans.filter((p) => !p.doneAt).map((p) => ({ title: p.title, min: p.durationMin })), ...d.sent.filter((x) => !x.done_at).map((x) => ({ title: x.text }))];
export const todayLoad = (d) => dayLoad({ items: openToday(d), ...d.load });

/** Too much for one day: what can wait? The sum below changes while you choose. */
function makeRoom(d) {
  const plans = d.plans.filter((p) => !p.doneAt); const sent = d.sent.filter((x) => !x.done_at); const what = new Map();
  return sheet((close) => {
    const sum = h('p', { class: 'room-sum', role: 'status' });
    const count = () => { const l = dayLoad({ ...d.load, items: [...plans.filter((p) => !what.get(p.id)).map((p) => ({ title: p.title, min: p.durationMin })), ...sent.filter((x) => !what.get(x.id)).map((x) => ({ title: x.text }))] }); sum.textContent = loadText(l) || (l.likely ? `About ${howLong(Math.max(5, Math.round(l.likely / 5) * 5))} left. That fits.` : 'That fits.'); sum.classList.toggle('full', Boolean(l.why)); };
    const row = (id, title, min, options) => { const e = estimate({ title, min }, d.load.learned); const usual = e.how === 'same' && Math.abs(e.min - (min || 0)) > 4 ? `usually ${howLong(e.min)}` : e.how === 'usual' && Math.abs(e.min - min) > 4 ? `more like ${howLong(e.min)}` : null;
      return h('div', { class: 'item' }, h('span', { class: 'name' }, title, h('span', { class: 'label' }, [min ? `planned ${howLong(min)}` : 'no length', usual].filter(Boolean).join(', '))), segmented({ label: title, options: [['', 'Today'], ...options], value: '', onChange: (v) => { what.set(id, v); count(); } })); };
    count();
    return h('form', { onsubmit: act(async (e) => {
      e.preventDefault();
      for (const p of plans) { const w = what.get(p.id); if (w === 'tomorrow') await life.postpone(p.id, p.date, addDays(d.date, 1)); else if (w === 'list') { await life.addItem(p.title); await life.removePlan(p.id, p.date, 'all'); } }
      for (const x of sent) if (what.get(x.id) === 'list') await life.editItem(x.id, { sendTo: null });
      close(true);
    }) }, h('h2', {}, 'What can wait?'), sum, h('div', { class: 'items scroll' }, plans.map((p) => row(p.id, p.title, p.durationMin, [['tomorrow', 'Tomorrow'], ...(p.repeats ? [] : [['list', 'The List']])])), sent.map((x) => row(x.id, x.text, null, [['list', 'The List']]))),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Leave it'), h('button', { class: 'btn primary', type: 'submit' }, 'Done')));
  }, { cls: 'wide', label: 'Make room' });
}

/** Put off again and again: usually it's too big to start. */
function makeSmaller(s) {
  const step = h('input', { type: 'text', value: s.title, maxlength: 200, 'aria-label': 'The first small step', autofocus: true, onfocus: (e) => e.target.select() }); const keep = h('input', { type: 'checkbox', class: 'switch', checked: true });
  return sheet((close) => h('form', { onsubmit: act(async (e) => { e.preventDefault(); await life.smaller({ kind: s.kind, id: s.id, date: s.date, title: step.value, keep: keep.checked }); close(true); toast('On today’s plan, for a quarter of an hour.', 4000); }) },
    h('h2', {}, 'Make it smaller'), h('p', { class: 'muted' }, 'What’s the first bit, small enough for fifteen minutes? Open the folder, find the number, write one line.'), step, h('label', { class: 'row check-line', style: { marginTop: '12px' } }, keep, 'Keep the whole thing on The List'),
    h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Do that today'))), { label: 'Make it smaller' });
}

/** Low, late, or missed yesterday: then the smaller version is offered. */
const hardDay = (d, x) => (d.mood !== null && d.mood <= 2) || (d.energy !== null && d.energy <= 2) || new Date().getHours() >= 20 || (x.rule.freq === 'daily' && !x.last7.at(-2) && x.last7.some(Boolean));

/** Plans from the last days that are still open. */
const leftOver = (d) => (d.left.length ? h('details', { class: 'left' }, h('summary', {}, `${plural(d.left.length, 'plan')} left from the last days`), d.left.map((p) => h('div', { class: 'item' }, h('span', { class: 'name' }, p.title, h('span', { class: 'label' }, ` ${nice(p.on)}`)), small('Today', () => life.postpone(p.id, p.date, d.date)), small('Done', () => life.donePlan(p.id, p.date, true)), small('Drop', async () => { const n = await life.removePlan(p.id, p.date, 'all'); undoToast('Dropped.', () => life.undo(n)); })))) : null);
const count = (xs, say = '') => (xs.length ? `${xs.filter(Boolean).length} of ${xs.length}${say}` : '');

const TILES = {
  hero: { part: (d) => [d.date, d.share, d.things, d.next, d.dose, d.me.name, d.dates, dateFacts(new Date()).hello], draw: (d) => dateHero(new Date(), d), bare: true },

  plan: {
    icon: 'today', fact: (d) => count([...d.top.filter((t) => t.text).map((t) => t.doneAt), ...d.plans.map((p) => p.doneAt), ...d.sent.map((x) => x.done_at)]),
    part: (d) => [d.plans, d.sent, d.top, d.left, d.events, todayLoad(d).why && loadText(todayLoad(d)), d.byPlan],
    actions: (d) => [h('span', { class: 'low-only' }, iconButton('moon', 'Plan tomorrow', act(() => closeOut())), iconButton('target', 'Goals and reminders', act(openOptions)), iconButton('sliders', 'Customize', () => document.querySelector('.customize').click())), iconButton('plus', 'New plan', () => planForm({ date: d.date }))],
    draw(d) {
      const quick = h('input', { type: 'text', placeholder: 'Add: lunch with Sam 1pm', 'aria-label': 'Add to today', maxlength: 300, 'data-keep': 'quick' });
      const full = loadText(todayLoad(d)); const event = (e) => h('div', { class: 'item event', title: `From ${e.calendar}${e.where ? `, ${e.where}` : ''}` }, icon('calendar'), h('span', { class: 'figure when' }, e.time || ''), h('span', { class: 'name' }, e.title), h('span', { class: 'label' }, e.allDay ? 'all day' : howLong(e.durationMin)));
      const row = (p) => h('div', { class: `item ${p.doneAt ? 'done' : ''}` }, checkCircle(`${p.title}, done`, p.doneAt, act((on) => life.donePlan(p.id, p.date, on))), h('span', { class: 'figure when' }, p.time || ''),
        h('button', { class: 'name', type: 'button', onclick: () => planForm(p) }, p.title, d.byPlan[p.id] ? h('span', { class: 'label' }, ` ${d.byPlan[p.id].title}`) : null), levelMark(p), p.repeats ? h('span', { title: 'Repeats', role: 'img', 'aria-label': 'Repeats' }, icon('repeat')) : null, p.durationMin ? h('span', { class: 'label' }, howLong(p.durationMin)) : null,
        p.doneAt ? null : iconButton('arrow', `Move “${p.title}” to tomorrow`, act(async () => { const n = await life.postpone(p.id, p.date, addDays(d.date, 1)); undoToast('Moved to tomorrow.', () => life.undo(n)); }), { class: 'icon-btn mini' }));
      const sent = (x) => h('div', { class: `item ${x.done_at ? 'done' : ''}` }, checkCircle(`${x.text}, done`, x.done_at, act((on) => life.editItem(x.id, { done: on }))), h('span', { class: 'figure when' }), h('span', { class: 'name' }, x.text), iconButton('undo', `Back to The List: ${x.text}`, act(() => life.editItem(x.id, { sendTo: null })), { class: 'icon-btn mini' }));
      const timed = [...d.plans.map((p) => ({ at: p.time, el: row(p) })), ...d.events.map((e) => ({ at: e.time, el: event(e) }))].sort((a, b) => (a.at || '99').localeCompare(b.at || '99'));
      return [h('div', { class: 'scroll-in' }, top3(d), full ? h('div', { class: 'day-full' }, h('span', { class: 'grow' }, full), small('Make room', () => makeRoom(d))) : null,
        h('div', { class: 'items' }, timed.map((x) => x.el), d.sent.map(sent), timed.length + d.sent.length ? null : none('Nothing planned yet.')), leftOver(d)),
        h('form', { class: 'quick', onsubmit: act(async (e) => {
          e.preventDefault();
          const t = quick.value.trim(); if (!t) return;
          const r = await life.parse(t);
          if (r.kind === 'list') { r.kind = 'plan'; r.date = d.date; } // typed under today, so it's for today
          if (r.unsure.length || !['plan', 'repeat'].includes(r.kind)) { if (await sortSheet([r])) quick.value = ''; return; }
          await life.save([r]); quick.value = '';
          if (r.date !== d.date) toast(`Added for ${nice(r.date)}.`, 4000);
        }) }, quick, h('button', { class: 'btn', type: 'submit' }, 'Add')),
      ];
    },
  },

  dump: {
    icon: 'mic',
    part: () => 0,
    draw() {
      const box = h('textarea', { placeholder: 'One thought per line.\ncall mom sat 10am\ncomprar flores', 'aria-label': 'One thought per line', maxlength: 20000 });
      const hint = h('p', { class: 'small muted', style: { margin: 0 }, hidden: true }, 'Press Win + H and speak. Windows types it here.');
      try { box.value = localStorage.getItem('dump') || ''; } catch { /* starts empty */ }
      box.addEventListener('input', () => { try { localStorage.setItem('dump', box.value); } catch { /* fine */ } });
      const sort = act(async () => {
        const items = await life.dump(box.value);
        if (!items.length) { box.focus(); return; }
        if (await sortSheet(items)) { box.value = ''; try { localStorage.removeItem('dump'); } catch { /* fine */ } }
      });
      box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); sort(); } });
      return [box, hint, h('div', { class: 'row', style: { marginTop: '10px' } }, h('button', { class: 'btn', type: 'button', onclick: sort, title: 'Ctrl+Enter' }, 'Sort it'), iconButton('mic', 'Speak instead of typing', () => { hint.hidden = false; box.focus(); }))];
    },
  },

  water: {
    icon: 'drop', fact: (d) => (d.waterBehind ? `${d.waterBehind} behind` : d.water >= d.goals.water ? 'Goal reached' : `${d.goals.water - d.water} to go`),
    part: (d) => [d.water, d.goals.water, d.waterBehind],
    draw(d, keep) {
      keep.glass ||= waterGlass(d.water / d.goals.water, 'Water');
      keep.glass.set(d.water / d.goals.water);
      return h('div', { class: 'row side drink' }, keep.glass.el, h('div', {}, big(String(d.water), 64), h('div', { class: 'label', style: { margin: '6px 0 10px' } }, `of ${d.goals.water} glasses`),
        h('div', { class: 'row', style: { gap: '4px' } }, iconButton('minus', 'One less glass', act(() => life.addMetric(d.date, 'water', -1))), iconButton('plus', 'One more glass', act(() => life.addMetric(d.date, 'water', 1)))), d.waterBehind ? h('p', { class: 'small', style: { color: 'var(--warn)', margin: '6px 0 0' } }, `${plural(d.waterBehind, 'glass', 'glasses')} behind`) : null));
    },
  },

  habits: {
    icon: 'repeat', fact: (d) => count(d.habits.filter((x) => (x.rule.freq === 'times' ? x.done : x.due)).map((x) => x.done), ' today') || (d.off ? offText(d.off) : ''),
    part: (d) => [d.habits, d.off, d.date, d.mood, d.energy, new Date().getHours() >= 20],
    actions: (d) => [iconButton('pause', 'Days off', act(() => daysOff(d.date))), iconButton('plus', 'New habit', () => habitForm(null, d.date))],
    draw: (d) => (d.habits.length ? h('div', { class: 'items' }, d.habits.toSorted((a, b) => b.due - a.due).map((x) => h('div', { class: `item habit ${x.done ? 'did' : ''} ${x.due ? '' : 'rest'}` }, checkCircle(`${x.name}, done today`, x.done, act((on) => life.habit(x.id, d.date, on))),
      h('a', { class: 'name', href: `#/life/habit/${x.id}` }, x.name, h('span', { class: 'label' }, x.didSmall ? `Smaller version: ${x.small}` : x.rule.freq === 'times' ? `${x.week} of ${x.rule.times} this week` : x.due ? (x.run.n ? `${plural(x.run.n, x.run.unit)} in a row` : 'Today') : d.off ? (x.run.n ? `Day off. ${plural(x.run.n, x.run.unit)} in a row wait` : 'Day off') : 'Not today')), x.small && !x.done && x.due && hardDay(d, x) ? h('button', { class: 'chip', type: 'button', title: `Counts too: ${x.small}`, onclick: act(() => life.habit(x.id, d.date, true, 'small')) }, x.small) : null, levelMark(x), dots(x.last7, `${x.last7.filter(Boolean).length} of the last 7 days`)))) : none('Something small you want to do often.')),
  },

  list: {
    icon: 'list', fact: (d) => { const n = d.list.filter((x) => !x.done_at).length; return n ? `${n} open` : ''; },
    part: (d) => d.list,
    draw(d) {
      const input = h('input', { type: 'text', placeholder: 'Things with no time on them', 'aria-label': 'Add to The List', maxlength: 500, 'data-keep': 'list' });
      return [h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); const t = input.value.trim(); if (!t) return; input.value = ''; await life.addItem(t); }) }, input, h('button', { class: 'btn', type: 'submit' }, 'Add')),
        h('div', { class: 'scroll-in' }, d.list.length ? h('div', { class: 'items' }, d.list.map((x) => h('div', { class: `item ${x.done_at ? 'done' : ''}` }, checkCircle(`${x.text}, done`, x.done_at, act((on) => life.editItem(x.id, { done: on }))), h('span', { class: 'name' }, x.text),
          x.done_at ? null : iconButton('arrow', `Send “${x.text}” to today`, act(() => life.editItem(x.id, { sendTo: d.date })), { class: 'icon-btn mini' }), iconButton('close', `Delete “${x.text}”`, act(async () => { const r = await life.removeItem(x.id); undoToast('Deleted.', () => life.restoreItem(r)); }), { class: 'icon-btn mini' })))) : none('Empty.'))];
    },
  },

  sleep: {
    icon: 'moon', fact: (d) => { const n = d.sleepWeek.map((x) => x.value).filter((v) => v !== null); return n.length > 1 ? `${(n.reduce((a, b) => a + b, 0) / n.length / 60).toFixed(1)} h on average` : ''; },
    part: (d) => [d.sleepWeek, d.goals.sleepMin],
    draw(d) {
      const nights = d.sleepWeek.map((x) => x.value).filter((v) => v !== null); const top = Math.max(d.goals.sleepMin * 1.15, ...nights);
      const by = (n) => act(() => life.metric(d.date, 'sleep_min', (d.sleep ?? d.goals.sleepMin) + n));
      return [h('div', { class: 'nap' }, h('div', { class: 'row side' }, d.sleep === null ? null : big(`${Math.floor(d.sleep / 60)}:${String(d.sleep % 60).padStart(2, '0')}`), h('div', {}, h('div', { class: 'label' }, d.sleep === null ? 'How long did you sleep?' : 'last night'), h('div', { class: 'row', style: { gap: '4px' } }, iconButton('minus', '15 minutes less', by(-15)), d.sleep === null ? small(`${d.goals.sleepMin / 60} h`, by(0)) : null, iconButton('plus', '15 minutes more', by(15))))),
        nights.length ? h('div', { class: 'grow' }, h('div', { class: 'nights', role: 'img', 'aria-label': `The last seven nights: ${d.sleepWeek.map((x) => (x.value === null ? 'no data' : `${(x.value / 60).toFixed(1)} hours`)).join(', ')}`, style: { '--goal': `${(1 - d.goals.sleepMin / top) * 100}%` } }, d.sleepWeek.map((x) => h('i', { title: x.value === null ? nice(x.date) : `${nice(x.date)}: ${(x.value / 60).toFixed(1)} h`, class: x.value === null ? 'no' : null, style: { height: `${((x.value || 0) / top) * 100}%` } }))), h('div', { class: 'night-days label', 'aria-hidden': 'true' }, d.sleepWeek.map((x) => h('span', {}, new Date(`${x.date}T12:00`).toLocaleDateString('en', { weekday: 'narrow' }))))) : null)];
    },
  },

  move: {
    icon: 'gauge', fact: (d) => (d.move >= d.goals.moveMin ? 'Goal reached' : `${d.goals.moveMin - d.move} min to go`),
    part: (d) => [d.move, d.goals.moveMin],
    draw(d) {
      const by = (n) => h('button', { class: 'btn small', type: 'button', 'aria-label': `${n > 0 ? 'Add' : 'Take away'} ${Math.abs(n)} minutes`, onclick: act(() => life.addMetric(d.date, 'move_min', n)) }, n > 0 ? `+${n}` : `−${-n}`);
      return h('div', { class: 'mover' }, h('div', { class: 'mid', style: { width: '132px' } }, ring(d.move / d.goals.moveMin, 'Move', big(String(d.move), 42), h('div', { class: 'label' }, `of ${d.goals.moveMin} min`))), h('div', { class: 'line' }, big(String(d.move), 42), h('div', { class: 'grow' }, h('div', { class: 'label' }, `of ${d.goals.moveMin} min`), h('div', { class: 'meter' }, h('div', { style: { width: `${Math.min(1, d.move / d.goals.moveMin) * 100}%` } })))), h('div', { class: 'row by' }, by(-10), by(-5), by(5), by(10)));
    },
  },

  reading: {
    icon: 'learn', fact: (d) => (!d.reading.book ? '' : d.reading.today >= d.goals.pages ? 'Goal reached' : `${plural(d.goals.pages - d.reading.today, 'page')} to go`),
    part: (d) => [d.reading, d.goals.pages],
    draw(d) {
      const { book, today, week } = d.reading;
      if (!book) {
        const t = h('input', { type: 'text', placeholder: 'Which book?', 'aria-label': 'Book title', maxlength: 200, 'data-keep': 'book' }); const n = h('input', { type: 'number', placeholder: 'Pages', 'aria-label': 'Pages', min: 1, max: 20000, 'data-keep': 'pages', style: { width: '92px' } });
        return h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); await life.addBook({ title: t.value, pages: n.value ? Number(n.value) : null }); }) }, t, n, h('button', { class: 'btn', type: 'submit' }, 'Start'));
      }
      const by = (n) => h('button', { class: 'btn small', type: 'button', 'aria-label': `${n > 0 ? 'Add' : 'Take away'} ${Math.abs(n)} pages`, onclick: act(() => life.read(book.id, n)) }, n > 0 ? `+${n}` : `−${-n}`);
      const end = book.pages && book.current_page >= book.pages;
      return [h('b', {}, book.title), h('p', { class: 'small muted at' }, book.pages ? `Page ${book.current_page} of ${book.pages}` : `Page ${book.current_page}`),
        h('div', { class: 'row side' }, big(String(today)), h('div', { class: 'label' }, `of ${d.goals.pages} pages today`, h('br'), `${week} this week`)),
        h('div', { class: 'row by' }, end ? null : [by(-1), by(1), by(5), by(10)], small('Finished it', async () => { await life.finishBook(book.id); undoToast(`Finished “${book.title}”.`, () => life.finishBook(book.id, false)); }, end ? 'primary' : ''))];
    },
  },

  checkin: {
    icon: 'heart',
    part: (d) => [d.mood, d.energy],
    draw: (d) => [['mood', 'Mood', ['Awful', 'Low', 'Okay', 'Good', 'Great']], ['energy', 'Energy', ['Empty', 'Low', 'Okay', 'High', 'Full']]].map(([kind, name, words]) => h('div', { class: 'five', role: 'group', 'aria-label': name }, h('div', { class: 'label' }, name, d[kind] ? `: ${words[d[kind] - 1].toLowerCase()}` : ''),
      h('div', {}, words.map((w, i) => h('button', { type: 'button', 'aria-label': `${name}: ${w}`, title: w, 'aria-pressed': String(d[kind] === i + 1), onclick: act(() => life.metric(d.date, kind, d[kind] === i + 1 ? null : i + 1)) }, kind === 'mood' ? face(i) : battery(i), h('span', { 'aria-hidden': 'true' }, w)))))),
  },

  streaks: {
    icon: 'flag',
    part: (d) => d.counters,
    draw(d) {
      const input = h('input', { type: 'text', placeholder: 'Days since… no scrolling in bed', 'aria-label': 'New counter', maxlength: 120, 'data-keep': 'counter' });
      return [d.counters.map((c) => h('div', { class: 'counter' }, big(String(c.current), 48), h('div', { class: 'grow' }, h('b', {}, c.name), h('div', { class: 'label' }, `${plural(c.current, 'day')} · next ${c.next} · best ${c.best}`), h('div', { class: 'meter' }, h('div', { style: { width: `${(c.current / c.next) * 100}%` } }))),
        small('Slipped', async () => { const at = await life.slip(c.id); undoToast(`Day one again. Your best, ${plural(c.best, 'day')}, stays.`, () => life.unslip(c.id, at)); }),
        iconButton('close', `Remove “${c.name}”`, act(async () => { if (await sheet((close) => [h('h2', {}, `Remove “${c.name}”?`), h('p', {}, 'Its history goes too.'), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Keep it'), h('button', { class: 'btn danger', type: 'button', onclick: () => close(true) }, 'Remove'))], { label: 'Remove counter' })) await life.removeCounter(c.id); }), { class: 'icon-btn mini' }))),
      h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); if (!input.value.trim()) return; const n = input.value; input.value = ''; await life.addCounter(n); }) }, input, h('button', { class: 'btn', type: 'submit' }, 'Start'))];
    },
  },

  line: {
    icon: 'notes',
    part: (d) => [d.line, d.lines],
    draw: (d) => [h('input', { type: 'text', value: d.line, placeholder: 'One sentence worth remembering', 'aria-label': 'One line about today', maxlength: 400, 'data-keep': 'line', style: { width: '100%' }, onchange: act((e) => life.line(d.date, e.target.value)), onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } }),
      h('div', { class: 'scroll-in' }, h('dl', { class: 'lines' }, d.lines.map((l) => [h('dt', { class: 'label' }, nice(l.date)), h('dd', {}, l.text)])))],
  },

  year: {
    icon: 'year', fact: (d) => String(d.year.year), part: (d) => d.year,
    draw(d) {
      const y = d.year; const g = y.main;
      const next = h('input', { type: 'text', class: 'plain', value: g?.next_action || '', placeholder: 'The next small step', 'aria-label': 'Next action', maxlength: 200, 'data-keep': 'next', onchange: act((e) => life.saveGoal(y.year, { id: g.id, title: g.title, nextAction: e.target.value, done: Boolean(g.done_at) })) });
      const goal = h('input', { type: 'text', placeholder: 'My main goal this year', 'aria-label': 'Main goal', maxlength: 200, 'data-keep': 'goal' });
      return [h('div', { class: 'label' }, `My word for ${y.year}`), h('div', { class: 'scroll-in' }, h('input', { type: 'text', class: 'plain word', value: y.word, placeholder: 'Pick one', 'aria-label': `My word for ${y.year}`, maxlength: 60, 'data-keep': 'word', onchange: act((e) => life.word(y.year, e.target.value)) }),
        g ? [h('b', {}, g.title), h('div', { class: 'row', style: { flexWrap: 'nowrap', gap: '6px' } }, next, g.next_action ? iconButton('arrow', 'Send the next step to today', act(async () => { await life.addItem(g.next_action, { sendTo: d.date }); toast('Added to today.'); }), { class: 'icon-btn mini' }) : null)]
          : h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); await life.saveGoal(y.year, { title: goal.value }); }) }, goal, h('button', { class: 'btn', type: 'submit' }, 'Set')))];
    },
  },
};

const svg = (inner) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'icon'); s.setAttribute('aria-hidden', 'true'); for (const d of inner) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); } return s; };
export const face = (i) => svg(['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', 'M9 9.5v.5', 'M15 9.5v.5', `M8 ${[16.5, 16, 15, 14.2, 13.6][i]} Q12 ${[12.5, 14, 15, 17, 19][i]} 16 ${[16.5, 16, 15, 14.2, 13.6][i]}`]);
export const battery = (i) => svg(['M3 8h16v8H3z', 'M22 11v2', ...(i ? [`M6 12h${[0, 2, 5, 7.5, 10][i]}`] : [])]);

export async function closeOut() {
  const { date, to, late, plans, sent, top } = await life.closePage(); // what's true now, not when the page was drawn
  return sheet((close) => {
    const what = new Map();
    const pick = (key, name, options, value) => { what.set(key, value); return h('div', { class: 'item' }, h('span', { class: 'name' }, name), segmented({ label: name, options, value, onChange: (v) => what.set(key, v) })); };
    const tops = [1, 2, 3].map((n) => h('input', { type: 'text', 'aria-label': `Tomorrow’s top ${n}`, placeholder: ['The one that matters most', 'Then this', 'And this'][n - 1], maxlength: 200, value: top[n - 1], style: { width: '100%', marginBottom: '6px' }, autofocus: n === 1 && !plans.length && !sent.length }));
    return h('form', { onsubmit: act(async (e) => { e.preventDefault(); await life.closeOut({ plans: plans.map((p) => ({ id: p.id, date: p.date, what: what.get(p.id) })), sent: sent.map((x) => ({ id: x.id, what: what.get(x.id) })), date, top: tops.map((t, i) => (t.value.trim() === top[i] ? null : t.value)) }); close(true); toast('Tomorrow is ready. Good night.', 4000); }) },
      h('h2', {}, 'Plan tomorrow'), plans.length + sent.length ? h('p', { class: 'muted' }, late ? 'Still open from yesterday:' : 'Still open today:') : null,
      h('div', { class: 'items scroll' }, plans.map((p) => pick(p.id, p.title, [['tomorrow', 'Tomorrow'], ['done', 'Done'], ['drop', p.repeats ? 'Skip' : 'Drop']], p.repeats ? 'drop' : 'tomorrow')), sent.map((x) => pick(x.id, x.text, [['list', 'The List'], ['done', 'Done']], 'list'))),
      h('p', { class: 'muted', style: { margin: '14px 0 8px' } }, `Three for ${nice(to)}:`), tops,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Later'), h('button', { class: 'btn primary', type: 'submit' }, 'Done')));
  }, { cls: 'wide', label: 'Plan tomorrow' });
}

/** What wants an answer: reminders that are nagging, and things put off three times. */
export function asks(d) {
  const did = (n) => act(async () => { const [kind, a, b] = n.done; if (kind === 'plan') await life.donePlan(a, b, true); else if (kind === 'habit') await life.habit(a, b, true); else if (kind === 'water') await life.addMetric(b, 'water', a); else if (kind === 'bed') await life.inBed(); else if (kind === 'date') await life.dateSeen(a); else if (kind === 'review') location.hash = `#/life/review?week=${a}`; else await closeOut(); });
  const word = { plan: 'Done', habit: 'Done', water: 'Drank one', bed: 'Good night', close: 'Plan it', date: 'Got it', review: 'Start' };
  return [d.nags.map((n) => h('div', { class: 'lg-card ask-card' }, h('div', { class: 'grow' }, h('b', {}, n.title), h('div', { class: 'small muted' }, n.body)), h('button', { class: 'btn small primary', type: 'button', onclick: did(n) }, word[n.done[0]]), n.done[0] === 'date' ? null : n.done[0] === 'review' ? small('Not this week', () => life.skipReview(n.done[1])) : small('In 30 minutes', () => life.snoozeNag(n.key, 30)))),
    d.forgotten ? h('div', { class: 'lg-card ask-card' }, h('div', { class: 'grow' }, h('b', {}, 'Nothing was noted yesterday.'), h('div', { class: 'small muted' }, 'Sleep, water, habits, a line: fill it in, or leave it.')), small('It’s fine', () => life.letGo(d.forgotten)), h('button', { class: 'btn small primary', type: 'button', onclick: act(async () => (await import('./day.js')).fillDay(d.forgotten)) }, 'Fill it in')) : [],
    d.stuck.map((s) => h('div', { class: 'lg-card ask-card' }, h('div', { class: 'grow' }, h('b', {}, s.title), h('div', { class: 'small muted' }, `Put off ${plural(s.n, 'time')}. What do you really want to do with it?`)),
      small('Make it smaller', () => makeSmaller(s)),
      small('Give it a day', async () => { if (s.kind === 'plan') { const p = d.plans.find((x) => x.id === s.id); if (p && await planForm(p)) await life.editPlan(s.id, s.date, { fresh: true }, 'all'); } else if (await planForm({ date: d.date, title: s.title })) await life.removeItem(s.id); }),
      small('Drop it', async () => { if (s.kind === 'plan') { const n = await life.removePlan(s.id, s.date, 'all'); undoToast('Dropped.', () => life.undo(n)); } else { const r = await life.removeItem(s.id); undoToast('Deleted.', () => life.restoreItem(r)); } })))];
}

/** Everything on one screen: you see it first, and yours is a click away until you decide. */
function everything(d) {
  const card = (title, text, ...buttons) => h('div', { class: 'lg-card ask-card', 'data-offer': d.offer }, h('div', { class: 'grow' }, h('b', {}, title), h('div', { class: 'small muted' }, text)), buttons);
  const back = async () => { await life.todayAll('back'); toast('Yours is back.', 3000); };
  if (d.offer === 'new') return card('See your whole day on one screen?', 'All fourteen tiles at once. Look first; your own arrangement is kept until you decide.', small('No thanks', async () => { await life.todayAll('no'); toast('Fine. “Start over” under Customize has it, if you ever want it.', 5000); }), small('Show me', () => life.todayAll('try'), 'primary'));
  if (d.offer === 'trying') return card('This is everything at once.', 'You can still move, resize and hide tiles under Customize.', small('Put mine back', back), small('Keep this', async () => { await life.todayAll('keep'); undoToast('Kept.', back); }, 'primary'));
  return null;
}

/** Today's doses as a card. It's hidden only when there is nothing to take. */
export function medCard(emptyText = null, { home = false } = {}) {
  const body = h('div', { class: 'body' }); const el = h('section', { class: 'lg-card slab', 'aria-label': 'Medicine today' }, home ? h('header', {}, h('h2', {})) : null, body);
  const stop = medStrip(body, { emptyText, home, title: el.querySelector('h2'), onPage: (p) => { el.hidden = body.hidden; if (el.dataset.n !== String(p.today.length)) el.dataset.n = p.today.length; } });
  return { el, stop };
}

const SIZE = { plan: [10, 14], move: [5, 7], line: [7, 7], streaks: [7, 7] };
const CARDS = Object.fromEntries(Object.entries(NAMES).map(([id, name]) => [id, { name, w: ['hero', 'meds'].includes(id) ? 20 : (SIZE[id] || [5])[0], h: id === 'hero' ? 4 : id === 'meds' ? 3 : (SIZE[id] || [0, 7])[1], must: id === 'meds', ...TILES[id] }]));

export function renderToday(view) {
  const nags = h('div', { class: 'asks' });
  let d = null; let gone = false; let turn = 0; let asked = '';
  const { el: strip, stop: stopMeds } = medCard();
  // A dose is never cut off or hidden: when they don't fit beside the date, medicine gets the full width, first of all.
  let dose = 0; const need = () => { for (const x of strip.querySelectorAll('.dose')) { const w = (q) => Math.max(0, ...[...x.querySelectorAll(q)].map((e) => e.scrollWidth)); if (x.offsetWidth) dose = Math.max(dose, w('.label, .figure') + w('b, .muted') + w('.btn') + 66); } return dose || 310; };
  const doses = (o) => { strip.style.setProperty('--dose', `${need() - 10}px`); const n = Number(strip.dataset.n) || 0; const W = board.el.clientWidth; const fit = (w) => Math.floor((W * (W <= 560 ? 1 : W <= 1080 ? (w <= 7 ? 0.5 : 1) : w / 20) - 28) / need()); const rows = (w) => 3 * Math.max(1, Math.ceil(n / Math.max(1, fit(w))));
    return o.w < 20 ? (n <= fit(o.w) ? { h: Math.max(3, o.h) } : { w: 20, h: rows(20), lead: true }) : n < 3 && fit(10) >= n ? { w: 10, h: 3 } : { h: rows(20) }; };
  const plan = (o) => (o.w === 6 && o.h === 11 && (strip.hidden || doses({ w: 6, h: 3 }).lead) ? { h: 14 } : {}); // it takes the room medicine leaves
  const board = makeBoard({ id: 'life-today', cards: { ...CARDS, meds: { ...CARDS.meds, el: strip, size: doses, heir: (o) => (o.w === 6 && (strip.hidden || doses(o).lead) ? 'plan' : null) }, plan: { ...CARDS.plan, size: plan } }, first: TODAY, least: 34, save: act((l) => life.layout(l)) });
  const offer = h('div', { class: 'offer' }); const head = h('div', { class: 'today-pills' }, offer, toolbar(h('button', { class: 'btn small', type: 'button', onclick: act(() => closeOut()) }, 'Plan tomorrow'), h('button', { class: 'btn small', type: 'button', onclick: act(openOptions) }, 'Goals and reminders'), board.button));
  const page = h('div', { class: 'life' }, head, nags, board.el);

  async function draw() {
    const mine = ++turn;
    let next;
    try { next = await life.today(); } catch (err) { if (!gone) { fill(page, dateHero(), h('div', { class: 'lg-card', style: { marginTop: '16px' } }, h('p', { class: 'g-msg bad', style: { margin: 0 } }, err.message.replace(/^.*?Error: /, ''))), strip); } return; }
    if (gone || mine !== turn) return;
    d = next;
    const dense = d.layout.find((t) => t.id === 'hero')?.w < 20; page.classList.toggle('dense', dense);
    // with everything on one screen, what wants an answer goes on top of the plan and takes no room from the rest
    const inPlan = dense && d.layout.some((t) => t.id === 'plan') && !doses({ w: 6, h: 3 }).lead; page.classList.toggle('packed', inPlan); const a = JSON.stringify([d.nags, d.forgotten, d.stuck, d.offer, inPlan]);
    if (a !== asked) { asked = a; fill(nags, asks(d).flat()); if (inPlan) nags.querySelectorAll('.lg-card').forEach((x) => x.classList.replace('lg-card', 'lg-inset')); fill(offer, everything(d)); }
    board.update(d, d.layout);
    const slab = inPlan ? board.el.querySelector('[data-tile="plan"]') : null; if (slab) { if (nags.parentElement !== slab) slab.querySelector(':scope > .body').before(nags); } else if (nags.parentElement !== page) board.el.before(nags);
  }

  const keys = (e) => { if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.closest('input, textarea') && !document.querySelector('dialog[open]')) { e.preventDefault(); act(async () => { const w = await life.undo(); toast(w ? `Took back: ${w}.` : 'Nothing to undo.'); })(); } };
  document.addEventListener('keydown', keys);
  view.append(page);
  draw();
  const offs = [window.api.onLifeChanged(draw), window.api.onMedsChanged(draw)];
  const timer = setInterval(draw, 30 * 1000); // time passes; a new day appears by itself
  return () => { gone = true; clearInterval(timer); stopMeds(); board.stop(); offs.forEach((f) => f()); document.removeEventListener('keydown', keys); };
}
