// Today: the one screen of the day. Every tile is a function of today's data; a tile is only redrawn
// when its own part changed, and what you're typing stays where it is.
import { h, fill, toast, plural } from '../ui/dom.js';
import { motion } from '../ui/motion.js';
import { ring, checkCircle, iconButton, segmented, dots, sheet } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { waterGlass } from '../ui/water.js';
import { medStrip } from './med-strip.js';
import { act, planForm, habitForm, sortSheet, undoToast, nice, howLong } from './forms.js';
import { openOptions } from './options.js';
import { dateFacts } from '../../shared/date-facts.js';
import { addDays } from '../../shared/recurrence.js';

const life = window.api.life;
export const NAMES = { hero: 'Date', meds: 'Medicine', plan: 'Today’s plan', dump: 'Clear your head', water: 'Water', habits: 'Habits', list: 'The List', sleep: 'Sleep', move: 'Move', reading: 'Reading', checkin: 'Check-in', streaks: 'Days since', line: 'One line a day', year: 'My year' };
const big = (text, size = 52) => h('div', { class: 'figure', style: { fontSize: `${size}px`, lineHeight: 0.9 } }, text);
const small = (label, onclick, cls = '') => h('button', { class: `btn small ${cls}`, type: 'button', onclick: act(onclick) }, label);
const none = (text) => h('p', { class: 'muted empty' }, text);

export function dateHero(now = new Date(), d = null) {
  const f = dateFacts(now);
  const next = [d?.next && { at: d.next.time, text: `${d.next.time} ${d.next.title}` }, d?.dose && new Date(d.dose.at).toDateString() === now.toDateString() && { at: d.dose.local.slice(11), text: `${d.dose.local.slice(11)} ${d.dose.name}` }].filter(Boolean).sort((a, b) => (a.at < b.at ? -1 : 1))[0];
  const planned = Boolean(d?.things);
  return h('section', { class: 'frost date-hero', 'aria-label': 'Date' },
    h('div', { class: 'figure day' }, String(f.day)),
    h('div', { class: 'when' },
      h('h1', {}, `${f.weekday}, ${f.month}`),
      h('p', { class: 'hello' }, d?.me.name ? `${f.hello.replace(/[.?]$/, '')}, ${d.me.name}${f.hello.slice(-1)}` : f.hello, next ? ` Next: ${next.text}.` : ''),
      planned ? h('p', { class: 'small muted', style: { margin: '4px 0 0' } }, `${plural(f.left, 'day')} left in ${f.year}`) : null),
    planned ? ring(d.share, 'Done today', h('div', { class: 'figure' }, `${Math.round(d.share * 100)}`), h('div', { class: 'label' }, '% done'))
      : ring(f.share, `${f.year} so far`, h('div', { class: 'figure' }, String(f.left)), h('div', { class: 'label' }, f.left === 1 ? 'day left' : 'days left')));
}

function top3(d) {
  return h('div', { class: 'top3' }, d.top.map((t) => h('div', { class: `item ${t.doneAt ? 'done' : ''}` }, h('span', { class: 'figure' }, String(t.slot)),
    h('input', { type: 'text', class: 'plain', value: t.text, placeholder: ['The one that matters most', 'Then this', 'And this'][t.slot - 1], 'aria-label': `Top ${t.slot}`, maxlength: 200, 'data-keep': `top${t.slot}`, onchange: act((e) => life.top(d.date, t.slot, { text: e.target.value })), onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } }),
    t.text ? checkCircle(`${t.text}, done`, t.doneAt, act((on) => life.top(d.date, t.slot, { done: on }))) : null)));
}

export const levelMark = (p) => (p.annoy && p.annoy !== 'quiet' ? h('span', { class: `level ${p.annoy}`, title: { nudge: 'Nudge', nag: 'Nag', never: 'Never stop' }[p.annoy] }, icon('bell')) : null);

const TILES = {
  hero: { part: (d) => [d.date, d.share, d.next, d.dose, d.me.name, dateFacts(new Date()).hello], draw: (d) => dateHero(new Date(), d), bare: true },

  plan: {
    part: (d) => [d.plans, d.sent, d.top, d.left],
    actions: (d) => iconButton('plus', 'New plan', () => planForm({ date: d.date })),
    draw(d) {
      const quick = h('input', { type: 'text', placeholder: 'Add: lunch with Sam 1pm', 'aria-label': 'Add to today', maxlength: 300, 'data-keep': 'quick' });
      const row = (p) => h('div', { class: `item ${p.doneAt ? 'done' : ''}` }, checkCircle(`${p.title}, done`, p.doneAt, act((on) => life.donePlan(p.id, p.date, on))), h('span', { class: 'figure when' }, p.time || '–'),
        h('button', { class: 'name', type: 'button', onclick: () => planForm(p) }, p.title), levelMark(p), p.repeats ? h('span', { title: 'Repeats', role: 'img', 'aria-label': 'Repeats' }, icon('repeat')) : null, p.durationMin ? h('span', { class: 'label' }, howLong(p.durationMin)) : null,
        p.doneAt ? null : iconButton('arrow', `Move “${p.title}” to tomorrow`, act(async () => { await life.postpone(p.id, p.date, addDays(d.date, 1)); undoToast('Moved to tomorrow.', () => life.undo()); }), { class: 'icon-btn mini' }));
      const sent = (x) => h('div', { class: `item ${x.done_at ? 'done' : ''}` }, checkCircle(`${x.text}, done`, x.done_at, act((on) => life.editItem(x.id, { done: on }))), h('span', { class: 'figure when' }, '–'), h('span', { class: 'name' }, x.text), iconButton('undo', `Back to The List: ${x.text}`, act(() => life.editItem(x.id, { sendTo: null })), { class: 'icon-btn mini' }));
      return [top3(d),
        h('div', { class: 'items' }, d.plans.map(row), d.sent.map(sent), d.plans.length + d.sent.length ? null : none('Nothing planned yet.')),
        h('form', { class: 'quick', onsubmit: act(async (e) => {
          e.preventDefault();
          const t = quick.value.trim(); if (!t) return;
          const r = await life.parse(t);
          if (r.kind === 'list') { r.kind = 'plan'; r.date = d.date; } // typed under today, so it's for today
          if (r.unsure.length || !['plan', 'repeat'].includes(r.kind)) { if (await sortSheet([r])) quick.value = ''; return; }
          await life.save([r]); quick.value = '';
          if (r.date !== d.date) toast(`Added for ${nice(r.date)}.`, 4000);
        }) }, quick, h('button', { class: 'btn', type: 'submit' }, 'Add')),
        d.left.length ? h('details', { class: 'left' }, h('summary', {}, `${plural(d.left.length, 'plan')} left from the last days`), d.left.map((p) => h('div', { class: 'item' }, h('span', { class: 'name' }, p.title, h('span', { class: 'label' }, ` ${nice(p.on)}`)), small('Today', () => life.postpone(p.id, p.date, d.date)), small('Done', () => life.donePlan(p.id, p.date, true)), small('Drop', async () => { await life.removePlan(p.id, p.date, 'all'); undoToast('Dropped.', () => life.undo()); })))) : null];
    },
  },

  dump: {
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
    part: (d) => [d.water, d.goals.water, d.waterBehind],
    draw(d, keep) {
      keep.glass ||= waterGlass(d.water / d.goals.water, 'Water');
      keep.glass.set(d.water / d.goals.water);
      return h('div', { class: 'row side' }, keep.glass.el, h('div', {}, big(String(d.water), 64), h('div', { class: 'label', style: { margin: '6px 0 10px' } }, `of ${d.goals.water} glasses`),
        h('div', { class: 'row', style: { gap: '4px' } }, iconButton('minus', 'One less glass', act(() => life.addMetric(d.date, 'water', -1))), iconButton('plus', 'One more glass', act(() => life.addMetric(d.date, 'water', 1)))), d.waterBehind ? h('p', { class: 'small', style: { color: 'var(--warn)', margin: '6px 0 0' } }, `${plural(d.waterBehind, 'glass', 'glasses')} behind`) : null));
    },
  },

  habits: {
    part: (d) => [d.habits, d.date],
    actions: (d) => iconButton('plus', 'New habit', () => habitForm(null, d.date)),
    draw: (d) => (d.habits.length ? h('div', { class: 'items' }, d.habits.toSorted((a, b) => b.due - a.due).map((x) => h('div', { class: `item habit ${x.done ? 'did' : ''} ${x.due ? '' : 'rest'}` }, checkCircle(`${x.name}, done today`, x.done, act((on) => life.habit(x.id, d.date, on))),
      h('button', { class: 'name', type: 'button', onclick: () => habitForm(x, d.date) }, x.name, h('span', { class: 'label' }, x.rule.freq === 'times' ? `${x.week} of ${x.rule.times} this week` : x.due ? (x.run.n ? `${plural(x.run.n, x.run.unit)} in a row` : 'Today') : 'Not today')), levelMark(x), dots(x.last7, `${x.last7.filter(Boolean).length} of the last 7 days`)))) : none('Something small you want to do often.')),
  },

  list: {
    part: (d) => d.list,
    draw(d) {
      const input = h('input', { type: 'text', placeholder: 'Things with no time on them', 'aria-label': 'Add to The List', maxlength: 500, 'data-keep': 'list' });
      return [h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); const t = input.value.trim(); if (!t) return; input.value = ''; await life.addItem(t); }) }, input, h('button', { class: 'btn', type: 'submit' }, 'Add')),
        d.list.length ? h('div', { class: 'items' }, d.list.map((x) => h('div', { class: `item ${x.done_at ? 'done' : ''}` }, checkCircle(`${x.text}, done`, x.done_at, act((on) => life.editItem(x.id, { done: on }))), h('span', { class: 'name' }, x.text),
          x.done_at ? null : iconButton('arrow', `Send “${x.text}” to today`, act(() => life.editItem(x.id, { sendTo: d.date })), { class: 'icon-btn mini' }), iconButton('close', `Delete “${x.text}”`, act(async () => { const r = await life.removeItem(x.id); undoToast('Deleted.', () => life.restoreItem(r)); }), { class: 'icon-btn mini' })))) : none('Empty.')];
    },
  },

  sleep: {
    part: (d) => [d.sleepWeek, d.goals.sleepMin],
    draw(d) {
      const nights = d.sleepWeek.map((x) => x.value).filter((v) => v !== null); const top = Math.max(d.goals.sleepMin * 1.15, ...nights);
      const by = (n) => act(() => life.metric(d.date, 'sleep_min', (d.sleep ?? d.goals.sleepMin) + n));
      return [h('div', { class: 'row side' }, big(d.sleep === null ? '–' : `${Math.floor(d.sleep / 60)}:${String(d.sleep % 60).padStart(2, '0')}`), h('div', {}, h('div', { class: 'label' }, d.sleep === null ? 'How long did you sleep?' : 'last night'), h('div', { class: 'row', style: { gap: '4px' } }, iconButton('minus', '15 minutes less', by(-15)), d.sleep === null ? small(`${d.goals.sleepMin / 60} h`, by(0)) : null, iconButton('plus', '15 minutes more', by(15))))),
        nights.length ? h('div', { class: 'nights', role: 'img', 'aria-label': `The last seven nights: ${d.sleepWeek.map((x) => (x.value === null ? 'no data' : `${(x.value / 60).toFixed(1)} hours`)).join(', ')}`, style: { '--goal': `${(1 - d.goals.sleepMin / top) * 100}%` } }, d.sleepWeek.map((x) => h('i', { title: x.value === null ? nice(x.date) : `${nice(x.date)}: ${(x.value / 60).toFixed(1)} h`, class: x.value === null ? 'no' : null, style: { height: `${((x.value || 0) / top) * 100}%` } }))) : null,
        nights.length > 1 ? h('p', { class: 'small muted', style: { margin: '8px 0 0' } }, `${(nights.reduce((a, b) => a + b, 0) / nights.length / 60).toFixed(1)} h on average over ${nights.length} nights`) : null];
    },
  },

  move: {
    part: (d) => [d.move, d.goals.moveMin],
    draw(d) {
      const by = (n) => h('button', { class: 'btn small', type: 'button', 'aria-label': `${n > 0 ? 'Add' : 'Take away'} ${Math.abs(n)} minutes`, onclick: act(() => life.addMetric(d.date, 'move_min', n)) }, n > 0 ? `+${n}` : `−${-n}`);
      return [h('div', { class: 'mid', style: { width: '132px' } }, ring(d.move / d.goals.moveMin, 'Move', big(String(d.move), 42), h('div', { class: 'label' }, `of ${d.goals.moveMin} min`))), h('div', { class: 'row', style: { justifyContent: 'center', gap: '6px', marginTop: '10px' } }, by(-10), by(-5), by(5), by(10))];
    },
  },

  reading: {
    part: (d) => [d.reading, d.goals.pages],
    draw(d) {
      const { book, today, week } = d.reading;
      if (!book) {
        const t = h('input', { type: 'text', placeholder: 'Which book?', 'aria-label': 'Book title', maxlength: 200, 'data-keep': 'book' }); const n = h('input', { type: 'number', placeholder: 'Pages', 'aria-label': 'Pages', min: 1, max: 20000, 'data-keep': 'pages', style: { width: '92px' } });
        return h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); await life.addBook({ title: t.value, pages: n.value ? Number(n.value) : null }); }) }, t, n, h('button', { class: 'btn', type: 'submit' }, 'Start'));
      }
      const by = (n) => h('button', { class: 'btn small', type: 'button', 'aria-label': `${n > 0 ? 'Add' : 'Take away'} ${Math.abs(n)} pages`, onclick: act(() => life.read(book.id, n)) }, n > 0 ? `+${n}` : `−${-n}`);
      const end = book.pages && book.current_page >= book.pages;
      return [h('b', {}, book.title), h('p', { class: 'small muted' }, book.pages ? `Page ${book.current_page} of ${book.pages}` : `Page ${book.current_page}`),
        h('div', { class: 'row side' }, big(String(today)), h('div', { class: 'label' }, `of ${d.goals.pages} pages today`, h('br'), `${week} this week`)),
        h('div', { class: 'row', style: { gap: '6px', marginTop: '12px' } }, end ? null : [by(-1), by(1), by(5), by(10)], small('Finished it', async () => { await life.finishBook(book.id); undoToast(`Finished “${book.title}”.`, () => life.finishBook(book.id, false)); }, end ? 'primary' : ''))];
    },
  },

  checkin: {
    part: (d) => [d.mood, d.energy],
    draw: (d) => [['mood', 'Mood', ['Awful', 'Low', 'Okay', 'Good', 'Great']], ['energy', 'Energy', ['Empty', 'Low', 'Okay', 'High', 'Full']]].map(([kind, name, words]) => h('div', { class: 'five', role: 'group', 'aria-label': name }, h('div', { class: 'label' }, name, d[kind] ? `: ${words[d[kind] - 1].toLowerCase()}` : ''),
      h('div', {}, words.map((w, i) => h('button', { type: 'button', 'aria-label': `${name}: ${w}`, title: w, 'aria-pressed': String(d[kind] === i + 1), onclick: act(() => life.metric(d.date, kind, d[kind] === i + 1 ? null : i + 1)) }, kind === 'mood' ? face(i) : battery(i)))))),
  },

  streaks: {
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
    part: (d) => [d.line, d.lines],
    draw: (d) => [h('input', { type: 'text', value: d.line, placeholder: 'One sentence worth remembering', 'aria-label': 'One line about today', maxlength: 400, 'data-keep': 'line', style: { width: '100%' }, onchange: act((e) => life.line(d.date, e.target.value)), onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } }),
      h('dl', { class: 'lines' }, d.lines.map((l) => [h('dt', { class: 'label' }, nice(l.date)), h('dd', {}, l.text)]))],
  },

  year: {
    part: (d) => d.year,
    draw(d) {
      const y = d.year; const g = y.main;
      const next = h('input', { type: 'text', class: 'plain', value: g?.next_action || '', placeholder: 'The next small step', 'aria-label': 'Next action', maxlength: 200, 'data-keep': 'next', onchange: act((e) => life.saveGoal(y.year, { id: g.id, title: g.title, nextAction: e.target.value, done: Boolean(g.done_at) })) });
      const goal = h('input', { type: 'text', placeholder: 'My main goal this year', 'aria-label': 'Main goal', maxlength: 200, 'data-keep': 'goal' });
      return [h('div', { class: 'label' }, `My word for ${y.year}`), h('input', { type: 'text', class: 'plain word', value: y.word, placeholder: 'Pick one', 'aria-label': `My word for ${y.year}`, maxlength: 60, 'data-keep': 'word', onchange: act((e) => life.word(y.year, e.target.value)) }),
        g ? [h('b', {}, g.title), h('div', { class: 'row', style: { flexWrap: 'nowrap', gap: '6px' } }, next, g.next_action ? iconButton('arrow', 'Send the next step to today', act(async () => { await life.addItem(g.next_action, { sendTo: d.date }); toast('Added to today.'); }), { class: 'icon-btn mini' }) : null)]
          : h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); await life.saveGoal(y.year, { title: goal.value }); }) }, goal, h('button', { class: 'btn', type: 'submit' }, 'Set'))];
    },
  },
};

const svg = (inner) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'icon'); s.setAttribute('aria-hidden', 'true'); for (const d of inner) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); } return s; };
const face = (i) => svg(['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', 'M9 9.5v.5', 'M15 9.5v.5', `M8 ${[16.5, 16, 15, 14.2, 13.6][i]} Q12 ${[12.5, 14, 15, 17, 19][i]} 16 ${[16.5, 16, 15, 14.2, 13.6][i]}`]);
const battery = (i) => svg(['M3 8h16v8H3z', 'M22 11v2', ...(i ? [`M6 12h${[0, 2, 5, 7.5, 10][i]}`] : [])]);

/** Replaces a tile's content but keeps what's being typed, and the cursor. */
function swap(el, content) {
  const typed = new Map([...el.querySelectorAll('[data-keep]')].filter((i) => i === document.activeElement || (i.value !== i.defaultValue && i.closest('form'))).map((i) => [i.dataset.keep, { v: i.value, on: i === document.activeElement, at: i.type === 'text' ? i.selectionStart : null }]));
  const focused = el.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
  fill(el, content);
  for (const i of el.querySelectorAll('[data-keep]')) { const k = typed.get(i.dataset.keep); if (k) { i.value = k.v; if (k.on) { i.focus(); if (k.at !== null) i.setSelectionRange(k.at, k.at); } } }
  if (focused && !el.contains(document.activeElement)) [...el.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === focused)?.focus({ preventScroll: true });
}

function closeOut(d) {
  const plans = d.plans.filter((p) => !p.doneAt); const sent = d.sent.filter((x) => !x.done_at);
  return sheet((close) => {
    const what = new Map();
    const pick = (key, name, options, value) => { what.set(key, value); return h('div', { class: 'item' }, h('span', { class: 'name' }, name), segmented({ label: name, options, value, onChange: (v) => what.set(key, v) })); };
    const tops = [1, 2, 3].map((n) => h('input', { type: 'text', 'aria-label': `Tomorrow’s top ${n}`, placeholder: ['The one that matters most', 'Then this', 'And this'][n - 1], maxlength: 200, style: { width: '100%', marginBottom: '6px' }, autofocus: n === 1 && !plans.length && !sent.length }));
    return h('form', { onsubmit: act(async (e) => { e.preventDefault(); await life.closeOut({ plans: plans.map((p) => ({ id: p.id, date: p.date, what: what.get(p.id) })), sent: sent.map((x) => ({ id: x.id, what: what.get(x.id) })), top: tops.map((t) => t.value) }); close(true); toast('Tomorrow is ready. Good night.', 4000); }) },
      h('h2', {}, 'Plan tomorrow'), plans.length + sent.length ? h('p', { class: 'muted' }, 'Still open today:') : null,
      h('div', { class: 'items scroll' }, plans.map((p) => pick(p.id, p.title, [['tomorrow', 'Tomorrow'], ['done', 'Done'], ['drop', p.repeats ? 'Skip' : 'Drop']], p.repeats ? 'drop' : 'tomorrow')), sent.map((x) => pick(x.id, x.text, [['list', 'The List'], ['done', 'Done']], 'list'))),
      h('p', { class: 'muted', style: { margin: '14px 0 8px' } }, 'Tomorrow’s three:'), tops,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Later'), h('button', { class: 'btn primary', type: 'submit' }, 'Done')));
  }, { cls: 'wide', label: 'Plan tomorrow' });
}

/** What wants an answer: reminders that are nagging, and things put off three times. */
function asks(d) {
  const did = (n) => act(async () => { const [kind, a, b] = n.done; if (kind === 'plan') await life.donePlan(a, b, true); else if (kind === 'habit') await life.habit(a, b, true); else if (kind === 'water') await life.addMetric(b, 'water', a); else if (kind === 'bed') await life.inBed(); else closeOut(d); });
  const word = { plan: 'Done', habit: 'Done', water: 'Drank one', bed: 'Good night', close: 'Plan it' };
  return [d.nags.map((n) => h('div', { class: 'card ask-card' }, h('div', { class: 'grow' }, h('b', {}, n.title), h('div', { class: 'small muted' }, n.body)), h('button', { class: 'btn small primary', type: 'button', onclick: did(n) }, word[n.done[0]]), small('In 30 minutes', () => life.snoozeNag(n.key, 30)))),
    d.stuck.map((s) => h('div', { class: 'card ask-card' }, h('div', { class: 'grow' }, h('b', {}, s.title), h('div', { class: 'small muted' }, `Put off ${plural(s.n, 'time')}. What do you really want to do with it?`)),
      small('Do it now', async () => { if (s.kind === 'list') await life.editItem(s.id, { sendTo: d.date, fresh: true }); else await life.editPlan(s.id, s.date, { date: d.date, fresh: true }, 'all'); }),
      small('Schedule it', async () => { if (s.kind === 'plan') { const p = d.plans.find((x) => x.id === s.id); if (p && await planForm(p)) await life.editPlan(s.id, s.date, { fresh: true }, 'all'); } else if (await planForm({ date: d.date, title: s.title })) await life.removeItem(s.id); }),
      small('Delete it', async () => { if (s.kind === 'plan') { await life.removePlan(s.id, s.date, 'all'); undoToast('Deleted.', () => life.undo()); } else { const r = await life.removeItem(s.id); undoToast('Deleted.', () => life.restoreItem(r)); } })))];
}

export function renderToday(view) {
  const nags = h('div', { class: 'asks' }); const grid = h('div', { class: 'tiles' });
  const page = h('div', { class: 'life' }, nags, grid);
  const boxes = new Map(); let d = null; let arranging = false; let gone = false; let turn = 0; let asked = ''; let arrived = false;
  const strip = h('section', { class: 'card slab', 'data-tile': 'meds', 'aria-label': 'Medicine today' });
  const stopMeds = medStrip(strip);

  const save = act((l) => life.layout(l));
  const move = (id, to) => { const l = d.layout.filter((t) => t.id !== id); l.splice(to, 0, d.layout.find((t) => t.id === id)); return save(l); };
  function handles(t, i) {
    return h('div', { class: 'handles' }, h('span', { class: 'grip', title: 'Drag to move' }, icon('grip')), h('b', { class: 'grow' }, NAMES[t.id]),
      iconButton('left', `Move ${NAMES[t.id]} earlier`, () => move(t.id, Math.max(0, i - 1)), { class: 'icon-btn mini' }), iconButton('right', `Move ${NAMES[t.id]} later`, () => move(t.id, i + 1), { class: 'icon-btn mini' }),
      ['hero', 'meds'].includes(t.id) ? null : segmented({ label: `Size of ${NAMES[t.id]}`, options: [['S', 'S'], ['M', 'M'], ['L', 'L']], value: t.size, onChange: (size) => save(d.layout.map((x) => (x.id === t.id ? { ...x, size } : x))) }),
      t.id === 'meds' ? null : iconButton('eyeoff', `Hide ${NAMES[t.id]}`, () => save(d.layout.filter((x) => x.id !== t.id)), { class: 'icon-btn mini' }));
  }

  function box(t) {
    if (t.id === 'meds') return { el: strip, body: null };
    if (!boxes.has(t.id)) {
      const T = TILES[t.id]; const body = h('div', { class: 'body' }); const side = h('span', {});
      const el = h('section', { class: T.bare ? 'slab bare' : 'card slab', 'data-tile': t.id, 'aria-label': NAMES[t.id] }, T.bare ? null : h('header', {}, h('h2', {}, NAMES[t.id]), side), body);
      boxes.set(t.id, { el, body, side, keep: {}, sig: null });
    }
    return boxes.get(t.id);
  }

  async function draw() {
    const mine = ++turn;
    let next;
    try { next = await life.today(); } catch (err) { if (!gone) { fill(page, dateHero(), h('div', { class: 'card', style: { marginTop: '16px' } }, h('p', { class: 'g-msg bad', style: { margin: 0 } }, err.message.replace(/^.*?Error: /, ''))), strip); } return; }
    if (gone || mine !== turn) return;
    d = next;
    const order = d.layout.map((t, i) => {
      const b = box(t); const T = TILES[t.id];
      b.el.dataset.size = ['hero', 'meds'].includes(t.id) ? 'full' : t.size;
      if (T) {
        const sig = JSON.stringify(T.part(d));
        if (sig !== b.sig) { b.sig = sig; swap(b.body, [T.draw(d, b.keep)].flat(Infinity).filter(Boolean)); if (T.actions) fill(b.side, T.actions(d)); }
      }
      b.el.querySelector(':scope > .handles')?.remove();
      b.el.draggable = arranging;
      if (arranging) b.el.prepend(handles(t, i));
      return b.el;
    });
    if (order.length !== grid.childElementCount || order.some((el, i) => grid.children[i] !== el)) { const f = document.activeElement; grid.replaceChildren(...order); if (grid.contains(f)) f.focus(); }
    const a = JSON.stringify([d.nags, d.stuck, arranging && d.layout]);
    if (a !== asked) {
      asked = a;
      fill(nags, asks(d).flat(), arranging ? h('div', { class: 'card ask-card' }, h('div', { class: 'grow' }, h('b', {}, 'Arrange your tiles'), h('div', { class: 'small muted' }, 'Drag them, or use the arrows. Medicine always stays.')), d.tiles.filter((id) => !d.layout.some((t) => t.id === id)).map((id) => h('button', { class: 'chip', type: 'button', onclick: () => save([...d.layout, { id, size: 'S' }]) }, icon('plus'), NAMES[id])), h('button', { class: 'btn small primary', type: 'button', onclick: () => { arranging = false; draw(); } }, 'Done')) : null);
    }
    foot.hidden = arranging;
    if (!arrived) { arrived = true; motion.settle(order); }
  }

  let dragged = null;
  grid.addEventListener('dragstart', (e) => { dragged = e.target.closest('.slab')?.dataset.tile; e.dataTransfer.effectAllowed = 'move'; });
  grid.addEventListener('dragover', (e) => { if (dragged) e.preventDefault(); });
  grid.addEventListener('drop', (e) => { const to = e.target.closest('.slab')?.dataset.tile; if (dragged && to && to !== dragged) { e.preventDefault(); move(dragged, d.layout.findIndex((t) => t.id === to)); } dragged = null; });
  const keys = (e) => { if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.closest('input, textarea') && !document.querySelector('dialog[open]')) { e.preventDefault(); act(async () => { const w = await life.undo(); toast(w ? `Took back: ${w}.` : 'Nothing to undo.'); })(); } };
  document.addEventListener('keydown', keys);

  const foot = h('div', { class: 'row foot' }, h('button', { class: 'btn small', type: 'button', onclick: () => { arranging = true; draw(); view.scrollTo({ top: 0, behavior: 'smooth' }); } }, 'Arrange tiles'), h('button', { class: 'btn small', type: 'button', onclick: act(openOptions) }, 'Goals and reminders'), h('button', { class: 'btn small', type: 'button', onclick: () => d && closeOut(d) }, 'Plan tomorrow'));
  page.append(foot);
  view.append(page);
  draw();
  const offs = [window.api.onLifeChanged(draw), window.api.onMedsChanged(draw)];
  const timer = setInterval(draw, 30 * 1000); // time passes; a new day appears by itself
  return () => { gone = true; clearInterval(timer); stopMeds(); offs.forEach((f) => f()); document.removeEventListener('keydown', keys); };
}

