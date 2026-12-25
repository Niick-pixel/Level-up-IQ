// The week: drag to move, drag the lower edge to resize, click empty space to create. Everything also
// works with the keyboard: arrows pick a block up and move it, Enter drops it, Esc puts it back.
import { h, fill, toast } from '../ui/dom.js';
import { iconButton } from '../ui/kit.js';
import { toolbar } from '../ui/board.js';
import { icon } from '../ui/icons.js';
import { act, planForm, askScope, undoToast, howLong, nice, loadText, sortSheet } from './forms.js';
import { daysOff, offText } from './off.js';
import { planCard, closePlanCard } from './plan-card.js';
import { motion } from '../ui/motion.js';
import { datesSheet, dateForm, kindIcon } from './dates.js';
import { layoutDay, placeBlock, toMin, toTime } from '../../shared/week-layout.js';
import { addDays, weekStart, keyOf } from '../../shared/recurrence.js';

const life = window.api.life;
const HOUR = 52; // pixels
const px = (min) => (min / 60) * HOUR;
const keyFor = (p) => `${p.id}|${p.date}`;

export function renderWeek(view, params, tabs = null) {
  let start = weekStart(/^\d{4}-\d\d-\d\d$/.test(params?.get('from') || '') ? params.get('from') : keyOf(new Date()));
  let w = null; let moving = null; let focusKey = null; let gone = false; let turn = 0; let sig = '';
  const title = h('h1', { style: { marginBottom: 0 } });
  const say = h('p', { class: 'sr', role: 'status', 'aria-live': 'polite' });
  const heads = h('div', { class: 'wk-heads' }); const cols = h('div', { class: 'wk-cols', tabindex: 0, 'aria-label': 'Week. Arrow keys choose a time, Enter adds a plan there.' }); const scroll = h('div', { class: 'wk-scroll' }, h('div', { class: 'wk-hours', 'aria-hidden': 'true' }, [...Array(23)].map((_, i) => h('span', { style: { top: `${px((i + 1) * 60)}px` } }, `${String(i + 1).padStart(2, '0')}:00`))), cols);
  const nums = h('dl', { class: 'wk-nums' });
  const go = (n) => { closePlanCard(true); start = n === 0 ? weekStart(keyOf(new Date())) : addDays(start, n); sig = ''; draw(); };

  async function commit(p, patch) {
    if ((patch.date ?? p.on) === p.on && (patch.time ?? p.time) === p.time && (patch.durationMin ?? p.durationMin) === p.durationMin) { redraw(); return; }
    try {
      const scope = p.repeats ? await askScope('Move') : 'all';
      if (scope) { const { undo } = await life.editPlan(p.id, p.date, patch, scope); undoToast('Changed.', () => life.undo(undo)); }
    } catch (err) { toast(err.message.replace(/^.*?Error: /, ''), 5000); }
    redraw();
  }

  const edit = (p, el) => planCard(p, el, { back: () => { const k = keyFor(p); (cols.querySelector(`[data-key="${CSS.escape(k)}"]`) || heads.querySelector(`[data-key="${CSS.escape(k)}"]`) || cols).focus({ preventScroll: true }); }, commit });

  // --- typing: "pickleball fri 12pm" is saved first, then a copy of it flies to its day
  const EXAMPLES = ['call mom sat 10am', 'lunch with Sam fri 1pm for 45 min', 'yoga every tue 7am']; const line = h('input', { type: 'text', placeholder: 'Type a plan: pickleball fri 12pm', 'aria-label': 'Type a plan', maxlength: 300 });
  const light = (d) => { const c = heads.children[w.days.indexOf(d) + 1]; if (!c) return; c.classList.add('lit'); setTimeout(() => c.classList.remove('lit'), 1400); };
  function fly(p) {
    const find = () => [cols, heads].map((x) => x.querySelector(`[data-key="${CSS.escape(keyFor(p))}"]`)).find(Boolean); const el = find(); if (!el) return;
    el.scrollIntoView({ block: 'nearest' }); light(p.on);
    const a = line.getBoundingClientRect(); const b = el.getBoundingClientRect(); const copy = h('div', { class: 'wk-fly', 'aria-hidden': 'true', style: { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` } }, p.title); document.body.append(copy);
    const end = () => copy.remove(); if (!motion.run([copy], { translateX: [a.left - b.left, 0], translateY: [a.top - b.top, 0], rotate: [-3, 0], opacity: [0.7, 1], duration: 420, ease: 'outCubic', onComplete: end }, end)) end();
  }
  const type = act(async () => {
    const t = line.value.trim(); if (!t) { line.focus(); return; }
    const r = await life.parse(t); if (r.kind === 'list') { r.kind = 'plan'; r.date = w.today; } // no day: today
    if (r.unsure.length || !['plan', 'repeat'].includes(r.kind)) { if (await sortSheet([r])) line.value = ''; return; }
    const { made, undo } = await life.save([r]); line.value = ''; line.focus(); const id = made[0][1]; await fetchNow();
    let p = w.plans.find((x) => x.id === id); const text = (x) => `${x.title}: ${nice(x.on || x.date)}${x.time ? `, ${x.time}` : ''}.`; say.textContent = text(p || r);
    if (p) { fly(p); undoToast(text(p), () => life.undo(undo)); return; }
    const box = h('span', {}, text(r), ' ', h('button', { class: 'btn small', type: 'button', style: { marginLeft: '10px' }, onclick: async (e) => { e.currentTarget.closest('.toast').remove(); start = weekStart(r.date); await fetchNow(); p = w.plans.find((x) => x.id === id); if (p) fly(p); } }, 'Show it')); undoToast(box, () => life.undo(undo));
  });
  const typing = h('form', { class: 'wk-type', onsubmit: (e) => { e.preventDefault(); type(); } }, line, h('button', { class: 'btn', type: 'submit' }, 'Add'), h('span', { class: 'label' }, 'For example'), EXAMPLES.map((t) => h('button', { class: 'chip', type: 'button', onclick: () => { line.value = t; line.focus(); } }, t)));

  /** A plan without a time, dragged from the top of its day onto an hour (or another day). */
  function dragAny(p, el, e) {
    if (e.button !== 0) return; const [x0, y0] = [e.clientX, e.clientY]; let copy = null; let ghost = null; let to = null; let last = e; const long = p.durationMin || 30;
    const move = (ev) => {
      last = ev; if (!copy && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      if (!copy) { closePlanCard(true); copy = h('div', { class: 'wk-fly held', 'aria-hidden': 'true' }, p.title); document.body.append(copy); ghost = h('div', { class: 'wk-ghost aim', 'aria-hidden': 'true' }, h('span', { class: 't' })); document.body.style.cursor = 'grabbing'; }
      Object.assign(copy.style, { left: `${ev.clientX + 8}px`, top: `${ev.clientY - 12}px` });
      const inside = (x) => { const r = x.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX < r.right; }; const s = scroll.getBoundingClientRect(); const i = [...cols.querySelectorAll('.wk-day')].findIndex(inside); to = null; ghost.remove();
      if (i >= 0 && ev.clientY >= s.top && ev.clientY < s.bottom) { const c = cols.querySelectorAll('.wk-day')[i]; const min = Math.max(0, Math.min(1425, Math.round((((ev.clientY - c.getBoundingClientRect().top) / HOUR) * 60) / 15) * 15)); to = { date: w.days[i], time: toTime(min) }; Object.assign(ghost.style, { top: `${px(min)}px`, height: `${px(Math.min(long, 1440 - min))}px`, left: '2px', width: 'calc(100% - 6px)' }); ghost.firstChild.textContent = toTime(min); c.append(ghost); } else if (i >= 0 && ev.clientY < s.top && ev.clientY > heads.getBoundingClientRect().top) to = { date: w.days[i] };
      aim(to?.date);
    };
    const edge = setInterval(() => { if (!copy) return; const r = scroll.getBoundingClientRect(); const d = last.clientY > r.bottom - 36 ? 12 : last.clientY > r.top && last.clientY < r.top + 36 ? -12 : 0; if (d) { scroll.scrollTop += d; move(last); } }, 16);
    const end = (done) => { clearInterval(edge); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('keydown', esc, true); if (!copy) return; document.body.style.cursor = ''; copy.remove(); ghost.remove(); aim(null); el.dataset.dragged = '1'; setTimeout(() => delete el.dataset.dragged, 50); if (done && to) commit(p, to); };
    const up = () => end(true); const esc = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); end(false); } }; addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('keydown', esc, true);
  }
  /** The day something would land on lights up. */
  const aim = (d) => { [...heads.children].slice(1).forEach((c, i) => c.classList.toggle('aim', w.days[i] === d)); cols.querySelectorAll('.wk-day').forEach((c) => c.classList.toggle('aim', c.dataset.day === d)); };

  // --- one block being moved or resized: `at` is where it would land
  const spot = (m) => `${nice(m.date)}, ${toTime(m.start)} to ${toTime(Math.min(1439, m.start + m.length))}`;
  function lift(p, el) { const s = toMin(p.time); moving = { p, el, date: p.on, start: s, length: Math.min(1440 - s, p.durationMin || 30), resized: false }; closePlanCard(true); el.classList.add('lifted'); const ghost = el.cloneNode(true); ghost.className = 'wk-ghost'; ghost.removeAttribute('tabindex'); ghost.setAttribute('aria-hidden', 'true'); ghost.replaceChildren(); el.parentNode.append(ghost); moving.ghost = ghost; }
  function show() {
    const m = moving; aim(m.date); const col = cols.querySelector(`[data-day="${m.date}"]`);
    if (m.el.parentNode !== col) { const on = document.activeElement === m.el; m.quiet = true; col.append(m.el); if (on) m.el.focus(); m.quiet = false; }
    Object.assign(m.el.style, { top: `${px(m.start)}px`, height: `${px(m.length)}px`, left: '2px', width: 'calc(100% - 6px)' });
    m.el.querySelector('.t').textContent = `${toTime(m.start)}–${toTime(Math.min(1439, m.start + m.length))}`;
  }
  function drop() { const m = moving; moving = null; m.ghost.remove(); aim(null); m.el.classList.remove('lifted', 'sizing'); commit(m.p, { date: m.date, time: toTime(m.start), ...(m.resized && { durationMin: m.length }) }); }
  function cancel() { if (!moving) return; moving.ghost.remove(); aim(null); moving = null; say.textContent = 'Put back.'; redraw(); }

  function dragStart(p, el, e) {
    if (e.button !== 0 || moving) return;
    const resize = e.target.classList.contains('edge-grip'); const x0 = e.clientX; const y0 = e.clientY; const scroll0 = scroll.scrollTop; let on = false; let last = e;
    const base = { start: toMin(p.time), length: p.durationMin || 30 };
    const move = (ev) => {
      last = ev;
      if (!on && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      if (!on) { on = true; lift(p, el); document.body.style.cursor = resize ? 'ns-resize' : 'grabbing'; }
      if (!moving) return;
      const by = ((ev.clientY - y0 + scroll.scrollTop - scroll0) / HOUR) * 60;
      Object.assign(moving, placeBlock(base, resize ? { longer: by } : { by }));
      if (resize) { moving.resized = true; el.classList.add('sizing'); }
      else { const c = [...cols.querySelectorAll('.wk-day')].find((x) => { const r = x.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX < r.right; }); if (c) moving.date = c.dataset.day; }
      show();
    };
    const edge = setInterval(() => { // near the edge the day scrolls along
      if (!on) return;
      const r = scroll.getBoundingClientRect(); const d = last.clientY < r.top + 36 ? -12 : last.clientY > r.bottom - 36 ? 12 : 0;
      if (d) { scroll.scrollTop += d; move(last); }
    }, 16);
    const end = (done) => { clearInterval(edge); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('keydown', esc, true); document.body.style.cursor = ''; if (on) { el.dataset.dragged = '1'; setTimeout(() => delete el.dataset.dragged, 50); if (moving) { if (done) drop(); else cancel(); } } };
    const up = () => end(true); const esc = (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); end(false); } };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('keydown', esc, true);
  }

  function blockKeys(p, el, e) {
    const step = { ArrowUp: [0, -15], ArrowDown: [0, 15], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (step && !e.ctrlKey && !e.altKey) {
      e.preventDefault(); e.stopPropagation();
      if (!moving) lift(p, el);
      const m = moving;
      if (e.shiftKey && step[1]) { Object.assign(m, placeBlock(m, { longer: step[1] })); m.resized = true; } else if (step[1]) Object.assign(m, placeBlock(m, { by: step[1] }));
      else { const d = addDays(m.date, step[0]); if (w.days.includes(d)) m.date = d; }
      show(); el.scrollIntoView({ block: 'nearest' }); say.textContent = `${spot(m)}. Enter drops it, Escape puts it back.`;
    } else if (e.key === 'Enter' && moving) { e.preventDefault(); e.stopPropagation(); focusKey = keyFor(p); drop(); } else if (e.key === 'Escape' && moving) { e.preventDefault(); e.stopPropagation(); focusKey = keyFor(p); cancel(); } else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); edit(p, el); } else if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); focusKey = keyFor(p); act(() => life.donePlan(p.id, p.date, !p.doneAt))(); } else if (e.key === 'Delete') { e.preventDefault(); e.stopPropagation(); remove(p); }
  }
  const remove = act(async (p) => { const scope = p.repeats ? await askScope('Delete') : 'all'; if (scope) { const n = await life.removePlan(p.id, p.date, scope); undoToast('Deleted.', () => life.undo(n)); cols.focus(); } });

  function block({ p, start: s, end, col, cols: n }) {
    if (p.event) return h('div', { class: `wk-block event ${end - s <= 30 ? 'short' : ''}`, title: `${p.title}, from ${p.calendar}${p.where ? `, ${p.where}` : ''}`, style: { top: `${px(s)}px`, height: `${px(end - s)}px`, left: `calc(${(col / n) * 100}% + 2px)`, width: `calc(${100 / n}% - ${n > 1 ? 4 : 6}px)` } }, h('b', {}, p.title), ' ', h('span', { class: 't' }, p.time), h('span', { class: 'sr' }, `, ${nice(p.date)}, from ${p.calendar}`));
    const el = h('div', { class: `wk-block ${p.doneAt ? 'done' : ''} ${end - s <= 30 ? 'short' : ''}`, role: 'button', tabindex: 0, 'data-key': keyFor(p), 'aria-label': `${p.title} ${p.time}, ${nice(p.on)}${p.durationMin ? `, ${howLong(p.durationMin)}` : ''}${p.repeats ? ', repeats' : ''}${p.doneAt ? ', done' : ''}`, 'aria-keyshortcuts': 'ArrowUp ArrowDown Shift+ArrowDown Enter Space Delete',
      style: { top: `${px(s)}px`, height: `${px(end - s)}px`, left: `calc(${(col / n) * 100}% + 2px)`, width: `calc(${100 / n}% - ${n > 1 ? 4 : 6}px)` },
      onclick: (e) => { e.stopPropagation(); if (!el.dataset.dragged) edit(p, el); }, onpointerdown: (e) => dragStart(p, el, e), onkeydown: (e) => blockKeys(p, el, e), onblur: () => { if (moving?.el === el && !moving.quiet && !document.body.style.cursor) cancel(); } },
      h('b', {}, p.title), ' ', h('span', { class: 't' }, p.time), p.repeats ? icon('repeat') : null, h('i', { class: 'edge-grip', 'aria-hidden': 'true' }));
    return el;
  }

  // --- the keyboard's place in empty space
  const cursor = { day: 0, min: 540 }; const mark = h('div', { class: 'wk-cursor', hidden: true, 'aria-hidden': 'true' });
  const create = (date, min) => planForm({ date, time: toTime(min), durationMin: 60 });
  const showCursor = () => { const c = cols.children[cursor.day]; if (!c) return; c.append(mark); mark.hidden = false; mark.style.top = `${px(cursor.min)}px`; mark.scrollIntoView({ block: 'nearest' }); say.textContent = `${nice(w.days[cursor.day])}, ${toTime(cursor.min)}. Enter adds a plan.`; };
  cols.addEventListener('keydown', (e) => {
    if (e.target !== cols) return;
    const d = { ArrowUp: [0, -30], ArrowDown: [0, 30], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (d) { e.preventDefault(); cursor.day = Math.max(0, Math.min(6, cursor.day + d[0])); cursor.min = Math.max(0, Math.min(1410, cursor.min + d[1])); showCursor(); } else if (e.key === 'Enter') { e.preventDefault(); create(w.days[cursor.day], cursor.min); }
  });
  cols.addEventListener('focus', () => { if (cols.matches(':focus-visible')) showCursor(); });
  cols.addEventListener('blur', () => { mark.hidden = true; });

  function nowLine() {
    cols.querySelector('.wk-now')?.remove();
    const d = new Date(); const c = cols.querySelector(`[data-day="${keyOf(d)}"]`);
    if (c) c.append(h('div', { class: 'wk-now', style: { top: `${px(d.getHours() * 60 + d.getMinutes())}px` }, 'aria-hidden': 'true' }));
  }

  const loadMark = (l) => (l?.likely ? h('span', { class: `wk-load ${l.why ? 'full' : ''}`, title: loadText(l) || `About ${howLong(l.likely)} planned` }, l.why ? `${howLong(l.likely)}, too much` : howLong(l.likely)) : null);
  const allDay = (xs) => [...xs.slice(0, 2).map((e) => h('span', { class: 'wk-any event', title: `${e.title}, from ${e.calendar}` }, e.title)), xs.length > 2 ? h('span', { class: 'small muted', title: xs.slice(2).map((e) => e.title).join(', ') }, `and ${xs.length - 2} more`) : null];
  function paint() {
    const [a, b] = [w.days[0], w.days[6]].map((d) => new Date(`${d}T12:00`)); const mon = (d) => d.toLocaleDateString('en', { month: 'long' });
    title.textContent = a.getMonth() === b.getMonth() ? `${a.getDate()} to ${b.getDate()} ${mon(b)}` : `${a.getDate()} ${mon(a)} to ${b.getDate()} ${mon(b)}`;
    fill(heads, h('span', {}), w.days.map((d) => { const x = new Date(`${d}T12:00`); return h('div', { class: d === w.today ? 'today' : '' }, h('div', { class: 'wk-date' }, h('span', { class: 'label' }, x.toLocaleDateString('en', { weekday: 'short' })), h('span', { class: 'figure' }, String(x.getDate())), iconButton('plus', `New plan on ${nice(d)}`, () => planForm({ date: d }), { class: 'icon-btn mini' })), w.off[d] ? h('button', { class: 'wk-off label', type: 'button', onclick: act(() => daysOff(w.today, d)) }, offText(w.off[d])) : null, loadMark(w.load[d]),
      (w.dates[d] || []).map((y) => h('button', { class: 'wk-any date', type: 'button', title: y.title, onclick: act(async () => { const all = await life.dates(); const one = all.find((z) => z.id === y.id); if (one) await dateForm(one); }) }, icon(kindIcon(y.kind)), y.title)), allDay(w.events.filter((e) => e.date === d && e.allDay)),
      w.plans.filter((p) => p.on === d && !p.time).map((p) => h('button', { class: `wk-any ${p.doneAt ? 'done' : ''}`, type: 'button', title: `${p.title}. Drag it onto an hour to give it a time.`, 'data-key': keyFor(p), onclick: (e) => { if (!e.currentTarget.dataset.dragged) edit(p, e.currentTarget); }, onpointerdown: (e) => dragAny(p, e.currentTarget, e) }, p.title))); }));
    fill(cols, w.days.map((d) => h('div', { class: `wk-day ${d === w.today ? 'today' : ''}`, 'data-day': d, onclick: (e) => { if (e.target !== e.currentTarget) return; create(d, Math.max(0, Math.min(1410, Math.floor(((e.clientY - e.currentTarget.getBoundingClientRect().top) / HOUR) * 2) * 30))); } },
      layoutDay([...w.plans.filter((p) => p.on === d), ...w.events.filter((e) => e.date === d && !e.allDay).map((e) => ({ ...e, event: true }))]).map(block),
      w.doses.filter((x) => x.date === d && x.time).map((x) => h('div', { class: `wk-dose ${x.state}`, style: { top: `${px(toMin(x.time))}px` }, title: `${x.time} ${x.name}: ${{ taken: 'taken', skipped: 'skipped', open: 'not answered', later: 'later' }[x.state] || x.state}` })))));
    const n = w.numbers; const of = ([x, y]) => (y ? `${x}/${y}` : null);
    fill(nums, [['Plans', of(n.plans)], ['Habits', of(n.habits)], ['Sleep', n.sleep === null ? null : `${(n.sleep / 60).toFixed(1)} h`], ['Move', n.move ? `${n.move} min` : null], ['Water', n.water === null ? null : `${n.water.toFixed(1)} a day`], ['Pages', n.pages || null], ['Doses on time', of(n.doses)]].map(([k, v]) => h('div', {}, h('dt', { class: 'label' }, k), v === null ? h('dd', { class: 'none' }, 'nothing yet') : h('dd', { class: 'figure' }, String(v)))));
    nowLine();
    if (focusKey) { cols.querySelector(`[data-key="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true }); focusKey = null; }
  }
  /** Reads and shows the week now, whatever else is on its way. */
  const fetchNow = async () => { const mine = ++turn; const next = await life.week(start); if (gone) return; turn = Math.max(turn, mine) + 1; w = next; sig = ''; paint(); };
  const redraw = () => { sig = ''; return draw(); };
  async function draw() {
    const mine = ++turn; const next = await life.week(start);
    if (gone || mine !== turn || moving) return;
    const s = JSON.stringify([next.days, next.today, next.plans, next.doses, next.numbers, next.events, next.dates, next.load]);
    if (s === sig) { nowLine(); return; }
    const kept = document.activeElement?.dataset?.key; if (kept && !focusKey) focusKey = kept;
    sig = s; w = next; paint();
  }

  const keys = (e) => { if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.closest('input, textarea') && !document.querySelector('dialog[open]')) { e.preventDefault(); act(async () => { const x = await life.undo(); toast(x ? `Took back: ${x}.` : 'Nothing to undo.'); })(); } };
  document.addEventListener('keydown', keys);
  view.append(h('div', { class: 'life week fills' }, h('div', { class: 'page-head' }, title, toolbar(tabs, iconButton('left', 'The week before', () => go(-7)), h('button', { class: 'btn small', type: 'button', onclick: () => go(0) }, 'This week'), iconButton('right', 'The week after', () => go(7)), h('button', { class: 'btn small', type: 'button', onclick: () => datesSheet() }, icon('flag'), ' Dates and calendars'))),
    h('section', { class: 'lg-card wk' }, typing, heads, scroll), say, h('section', { class: 'lg-card' }, h('h2', {}, 'The week in numbers'), nums), h('p', { class: 'small muted key-help' }, 'Keyboard: Tab to a plan, arrows move it, Shift+arrows change its length, Space ticks it, Delete removes it, Ctrl+Z undoes.')));
  scroll.scrollTop = px(Math.max(0, start === weekStart(keyOf(new Date())) ? new Date().getHours() - 2 : 7) * 60); // around now
  draw();
  const offs = [window.api.onLifeChanged(draw), window.api.onMedsChanged(draw)]; const timer = setInterval(draw, 30000);
  return () => { closePlanCard(true); gone = true; clearInterval(timer); offs.forEach((f) => f()); document.removeEventListener('keydown', keys); };
}

