// The morning check-in: one screen, mostly taps. How you are, what the day holds, the three that
// matter, habits and doses. "Start my day" turns it into today's plan.
import { h, fill, toast, plural } from '../ui/dom.js';
import { iconButton, segmented, checkCircle, sheet } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/board.js';
import { act, nice, howLong, loadText } from './forms.js';
import { dayLoad } from '../../shared/realistic.js';
import { face, battery, medCard } from './today.js';
import { dateFacts } from '../../shared/date-facts.js';

const life = window.api.life;
const PARTS = [['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening'], ['any', 'Any time']];
const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240];
const partOf = (time) => (!time ? 'any' : time < '12:00' ? 'morning' : time < '18:00' ? 'afternoon' : 'evening');

// What you picked but didn't start yet stays while the app is open.
let draft = null;

export async function renderMorning(view) {
  let d = await life.morning(); let gone = false;
  if (draft?.date !== d.date) draft = { date: d.date, picks: new Map(), left: new Set(), top: d.top.map((t) => t.text) };
  const { picks, left, top } = draft;
  const f = dateFacts(new Date()); const name = d.me.name ? `, ${d.me.name}` : '';
  const leave = () => { location.hash = '#/life/home'; };

  const start = act(async () => {
    const r = await life.startDay({ picks: [...picks.values()], left: [...left], top });
    draft = null; toast(r.untimed ? `${plural(r.untimed, 'thing')} had no free time left, so ${r.untimed === 1 ? 'it has' : 'they have'} no hour yet.` : r.made ? `${plural(r.made, 'thing')} planned. Have a good day.` : 'Have a good day.', 5000);
    location.hash = '#/life/today';
  });
  const skip = act(async () => { await life.skipMorning(); draft = null; leave(); });
  const go = h('button', { class: 'btn primary big-btn', type: 'button', onclick: start }, 'Start my day', icon('arrow'));

  // --- how you are
  const feel = h('section', { class: 'lg-card m-feel', 'aria-label': 'How are you?' });
  const set = (kind, v) => act(async () => { await life.metric(d.date, kind, v); d[kind === 'sleep_min' ? 'sleep' : kind] = v; drawFeel(); })();
  function drawFeel() {
    const at = document.activeElement?.closest('.m-feel') && document.activeElement.getAttribute('aria-label');
    const base = d.sleep ?? d.goals.sleepMin; const hours = [300, 360, 420, 480, 540];
    const five = (kind, title, words, pic) => h('div', { class: 'five', role: 'group', 'aria-label': title }, h('div', { class: 'label' }, title, d[kind] ? `: ${words[d[kind] - 1].toLowerCase()}` : ''), h('div', {}, words.map((w, i) => h('button', { type: 'button', 'aria-label': `${title}: ${w}`, title: w, 'aria-pressed': String(d[kind] === i + 1), onclick: () => set(kind, d[kind] === i + 1 ? null : i + 1) }, pic(i)))));
    fill(feel, h('h2', {}, 'How are you?'),
      h('div', { class: 'm-sleep' }, h('div', { class: 'row side' }, d.sleep === null ? null : h('div', { class: 'figure' }, `${Math.floor(d.sleep / 60)}:${String(d.sleep % 60).padStart(2, '0')}`), h('div', { class: 'grow' }, h('div', { class: 'label' }, d.sleep === null ? 'How long did you sleep?' : 'hours of sleep')), iconButton('minus', '15 minutes less sleep', () => set('sleep_min', Math.max(0, base - 15))), iconButton('plus', '15 minutes more sleep', () => set('sleep_min', Math.min(1440, base + 15)))),
        h('div', { class: 'row chips' }, hours.map((m) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(d.sleep === m), 'aria-label': `${m / 60} h of sleep`, onclick: () => set('sleep_min', m) }, `${m / 60} h`)))),
      five('mood', 'Mood', ['Awful', 'Low', 'Okay', 'Good', 'Great'], face), five('energy', 'Energy', ['Empty', 'Low', 'Okay', 'High', 'Full'], battery));
    if (at) [...feel.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === at)?.focus();
  }

  // --- the day
  const menu = h('div', { class: 'm-menu', role: 'group', 'aria-label': 'What will you do today?' }); const plan = h('div', { class: 'm-plan' }); const count = h('span', { class: 'label', role: 'status' }); const full = h('p', { class: 'small m-full', role: 'status', hidden: true });
  /** Says so while you're still picking, not at ten in the evening. */
  function weigh() { const items = [...d.plans.filter((p) => !p.doneAt).map((p) => ({ title: p.title, min: p.durationMin })), ...d.left.filter((p) => left.has(p.id)).map((p) => ({ title: p.title, min: p.durationMin })), ...[...picks.values()].map((x) => ({ title: x.name, min: x.min }))]; const t = loadText(dayLoad({ items, ...d.load })); if (full.textContent !== t) full.textContent = t; full.hidden = !t; }
  function drawMenu() {
    const chip = (key, on, text, toggle, cls = '') => h('button', { class: `chip pick-chip ${cls}`, type: 'button', 'data-k': key, 'aria-pressed': String(on), onclick: () => { toggle(); drawMenu(); drawPlan(); menu.querySelector(`[data-k="${CSS.escape(key)}"]`)?.focus(); } }, icon(on ? 'check' : 'plus'), text);
    fill(menu, d.left.map((p) => chip(`left-${p.id}`, left.has(p.id), [p.title, h('span', { class: 'label' }, ` ${nice(p.on)}`)], () => { if (!left.delete(p.id)) left.add(p.id); }, 'old')),
      d.menu.map((x) => chip(x.id, picks.has(x.id), x.name, () => { if (!picks.delete(x.id)) picks.set(x.id, { id: x.id, name: x.name, part: x.part, min: x.min }); })),
      h('button', { class: 'chip', type: 'button', onclick: addOwn }, icon('plus'), 'Something else…'), h('button', { class: 'chip quiet', type: 'button', onclick: editMenu }, 'Edit menu'));
  }
  const at = (x) => { const i = PARTS.findIndex(([p]) => p === x.part); return (by) => { x.part = PARTS[(i + by + PARTS.length) % PARTS.length][0]; drawPlan(); plan.querySelector(`[data-pick="${CSS.escape(x.id)}"] .to`)?.focus(); }; };
  function drawPlan() {
    const n = picks.size + left.size; count.textContent = n ? `${n} picked` : 'Tap what you want to do'; weigh();
    fill(plan, PARTS.map(([p, title]) => {
      const had = d.plans.filter((x) => partOf(x.time) === p); const mine = [...picks.values()].filter((x) => x.part === p);
      return h('div', { class: 'm-part lg-inset' }, h('h3', {}, title),
        h('div', { class: 'items' }, [...d.events.filter((e) => (e.allDay ? 'any' : partOf(e.time)) === p).map((e) => ({ ...e, event: true })), ...had].sort((a, b) => (a.time || '99').localeCompare(b.time || '99')).map((x) => h('div', { class: `item ${x.event ? 'event' : x.doneAt ? 'done' : ''}`, title: x.event ? `${x.title}, from ${x.calendar}` : null }, h('span', { class: 'figure when' }, x.time || ''), h('span', { class: 'name' }, x.title))),
          mine.map((x) => h('div', { class: 'item mine', 'data-pick': x.id }, h('span', { class: 'name' }, x.name),
            h('select', { 'aria-label': `How long: ${x.name}`, onchange: (e) => { x.min = Number(e.target.value); weigh(); } }, [...new Set([...LENGTHS, x.min])].sort((a, b) => a - b).map((m) => h('option', { value: m, selected: m === x.min }, howLong(m)))),
            iconButton('right', `Move ${x.name} to ${PARTS[(PARTS.findIndex(([q]) => q === x.part) + 1) % PARTS.length][1].toLowerCase()}`, () => at(x)(1), { class: 'icon-btn mini to' }))),
          p === 'any' ? d.left.filter((x) => left.has(x.id)).map((x) => h('div', { class: 'item mine' }, h('span', { class: 'name' }, x.title), x.time ? h('span', { class: 'label' }, x.time) : null)) : null,
          had.length + mine.length + (p === 'any' ? left.size : 0) ? null : h('p', { class: 'small muted empty' }, 'Free')));
    }));
  }
  async function addOwn() {
    const text = h('input', { type: 'text', 'aria-label': 'What is it?', placeholder: 'Water the plants', maxlength: 60, autofocus: true }); let part = 'any'; let min = 30; const msg = h('p', { class: 'g-msg bad', hidden: true });
    await sheet((close) => h('form', { onsubmit: async (e) => { e.preventDefault(); try { const id = await life.addActivity({ name: text.value, part, min }); d = await life.morning(); picks.set(id, { id, name: text.value.trim(), part, min }); close(true); drawMenu(); drawPlan(); } catch (err) { msg.textContent = err.message.replace(/^.*?Error: /, ''); msg.hidden = false; } } },
      h('h2', {}, 'Something else'), h('p', { class: 'muted' }, 'It stays in your menu for the next mornings.'), text, h('div', { style: { margin: '14px 0' } }, segmented({ label: 'When', options: PARTS, value: part, onChange: (v) => { part = v; } })),
      h('label', { class: 'row' }, 'About', h('select', { onchange: (e) => { min = Number(e.target.value); } }, LENGTHS.map((m) => h('option', { value: m, selected: m === 30 }, howLong(m))))), msg,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, 'Add'))), { label: 'Something else' });
  }
  async function editMenu() {
    await sheet((close) => { const list = h('div', { class: 'scroll items' }); const back = h('button', { class: 'btn', type: 'button', onclick: act(async () => { await life.restoreMenu(); d = await life.morning(); draw(); }) }, 'Bring back the usual ones');
      const draw = () => { back.hidden = !d.hidden; fill(list, d.menu.map((x) => h('div', { class: 'item' }, h('span', { class: 'name' }, x.name), h('span', { class: 'label' }, `${PARTS.find(([p]) => p === x.part)[1].toLowerCase()}, ${howLong(x.min)}`), iconButton('close', `Take ${x.name} off the menu`, act(async () => { await life.removeActivity(x.id); picks.delete(x.id); d = await life.morning(); draw(); }), { class: 'icon-btn mini' })))); };
      draw(); return [h('h2', {}, 'Your menu'), h('p', { class: 'muted' }, 'What you pick most often comes first. Plans you already made stay.'), list, h('div', { class: 'actions' }, back, h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => close() }, 'Done'))]; }, { label: 'Your menu' });
    drawMenu(); drawPlan();
  }

  // --- the three that matter
  const three = h('section', { class: 'lg-card m-top', 'aria-label': 'The three that matter' });
  function drawTop() {
    const inputs = [0, 1, 2].map((i) => h('div', { class: 'item' }, h('span', { class: 'figure' }, String(i + 1)), h('input', { type: 'text', class: 'plain', value: top[i], placeholder: ['The one that matters most', 'Then this', 'And this'][i], 'aria-label': `Top ${i + 1}`, maxlength: 200, oninput: (e) => { top[i] = e.target.value; } })));
    const ideas = d.ideas.filter((x) => !top.includes(x.text));
    fill(three, h('h2', {}, 'The three that matter'), h('div', { class: 'top3' }, inputs), ideas.length ? h('div', { class: 'row chips m-ideas' }, ideas.slice(0, 5).map((x) => h('button', { class: 'chip', type: 'button', title: `From ${x.from}`, onclick: () => { const i = top.findIndex((t) => !t.trim()); if (i < 0) { toast('All three are taken. Clear one first.'); return; } top[i] = x.text; drawTop(); } }, icon('plus'), h('span', {}, x.text)))) : h('p', { class: 'small muted' }, 'One is enough on a hard day.'));
  }

  // --- habits and doses
  const habits = h('section', { class: 'lg-card m-habits', 'aria-label': 'Habits today' }); const med = medCard();
  function drawHabits() { fill(habits, h('h2', {}, 'Habits today'), d.habits.length ? h('div', { class: 'items' }, d.habits.map((x) => h('div', { class: `item ${x.done ? 'did' : ''}` }, checkCircle(`${x.name}, done today`, x.done, act(async (on) => { await life.habit(x.id, d.date, on); d = { ...await life.morning(), sleep: d.sleep }; drawHabits(); })), h('span', { class: 'name' }, x.name), x.run.n ? h('span', { class: 'label' }, `${plural(x.run.n, x.run.unit)}`) : null))) : h('p', { class: 'small muted' }, 'None due today. You add habits in Today.')); }

  drawFeel(); drawMenu(); drawPlan(); drawTop(); drawHabits();
  view.append(h('div', { class: 'life fills morning' },
    pageHead(`${f.hello.replace(/[.?]$/, '')}${name}${f.hello.slice(-1)}`, `${f.weekday}, ${f.day} ${f.month}. A minute now makes the day easier.`, h('button', { class: 'btn ghost', type: 'button', onclick: skip }, 'Skip today'), go),
    med.el, h('div', { class: 'm-grid' }, feel, h('section', { class: 'lg-card m-day', 'aria-label': 'Your day' }, h('header', { class: 'row' }, h('h2', { class: 'grow' }, 'What will you do today?'), count), menu, full, plan), three, habits)));
  const off = window.api.onLifeChanged(async () => { const n = await life.morning(); if (!gone) { const plans = JSON.stringify(n.plans) !== JSON.stringify(d.plans); d = n; if (plans) drawPlan(); } });
  return () => { gone = true; off(); med.stop(); };
}
