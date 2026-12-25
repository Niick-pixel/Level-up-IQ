// The year: a word, up to five goals, the life wheel month by month, and one square per day.
import { h, fill, toast, plural } from '../ui/dom.js';
import { sheet, checkCircle, iconButton, slider } from '../ui/kit.js';
import { act, undoToast, nice } from './forms.js';
import { showDay } from './day.js';
import { makeBoard, toolbar } from '../ui/board.js';
import { AREAS, claudePrompt } from '../../shared/claude-prompt.js';
import { addDays, weekday } from '../../shared/recurrence.js';

const life = window.api.life;
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v); e.append(...kids); return e; };
const monthName = (m, o = { month: 'long', year: 'numeric' }) => new Date(`${m}-15T12:00`).toLocaleDateString('en', o);
const point = (i, v, r = 150) => { const a = (i / 8) * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * (v / 10) * r, Math.sin(a) * (v / 10) * r]; };

/** The wheel and its bars, always in step. onSave gets all eight scores. */
export function wheelPair({ scores, before, onSave }) {
  const now = Object.fromEntries(AREAS.map(([id]) => [id, scores?.[id] ?? before?.[id] ?? 5]));
  const area = s('polygon', { class: 'w-area' }); const past = s('polygon', { class: 'w-past' });
  const knobs = AREAS.map(([id, name], i) => s('circle', { class: 'w-knob', r: 9, 'data-area': id, 'aria-hidden': 'true' }, s('title', {}, name)));
  const el = s('svg', { viewBox: '-230 -190 460 380', class: 'wheel', role: 'img' }, ...[2, 4, 6, 8, 10].map((n) => s('circle', { class: 'w-ring', r: n * 15 })), ...AREAS.map((_, i) => { const [x, y] = point(i, 10); return s('line', { class: 'w-ring', x2: x, y2: y }); }), past, area, ...knobs,
    ...AREAS.map(([, name], i) => { const [x, y] = point(i, 10, 172); const t = s('text', { x, y: y + 4, 'text-anchor': Math.abs(x) < 5 ? 'middle' : x > 0 ? 'start' : 'end' }); t.textContent = name; return t; }));
  const sum = h('p', { class: 'wheel-sum' });
  const values = {}; const bars = {};
  const save = () => onSave({ ...now });
  const list = h('div', { class: 'wheel-bars' }, AREAS.map(([id, name]) => {
    values[id] = h('span', { class: 'figure' });
    bars[id] = slider({ label: name, min: 0, max: 10, step: 0.5, value: now[id], onInput: (v) => { now[id] = v; draw(); } });
    bars[id].addEventListener('change', save);
    return h('label', {}, h('span', {}, name), bars[id], values[id]);
  }));
  function draw() {
    area.setAttribute('points', AREAS.map(([id], i) => point(i, now[id]).join()).join(' '));
    AREAS.forEach(([id], i) => { const [x, y] = point(i, now[id]); knobs[i].setAttribute('cx', x); knobs[i].setAttribute('cy', y); values[id].textContent = String(now[id]); if (Number(bars[id].value) !== now[id]) { bars[id].value = now[id]; bars[id].style.setProperty('--at', `${now[id] * 10}%`); } });
    const min = Math.min(...AREAS.map(([id]) => now[id])); const low = AREAS.filter(([id]) => now[id] === min).map(([, n]) => n); const avg = AREAS.reduce((a, [id]) => a + now[id], 0) / 8;
    fill(sum, h('b', { class: 'figure' }, avg.toFixed(1)), ' on average. ', low.length === 8 ? 'All the same.' : ['Lowest: ', h('b', {}, `${low.length > 3 ? `${low.slice(0, 2).join(', ')} and ${low.length - 2} more` : low.length > 1 ? `${low.slice(0, -1).join(', ')} and ${low.at(-1)}` : low[0]}, ${min}`), '.']);
    el.setAttribute('aria-label', `Life wheel. ${AREAS.map(([id, n]) => `${n} ${now[id]}`).join(', ')}. Use the sliders to change it.`);
  }
  const compare = (b) => past.setAttribute('points', b ? AREAS.map(([id], i) => point(i, b[id] ?? 0).join()).join(' ') : '');
  el.addEventListener('pointerdown', (e) => {
    const at = (ev) => { const r = el.getBoundingClientRect(); const k = 460 / r.width; return [(ev.clientX - r.left) * k - 230, (ev.clientY - r.top) * k - 190]; };
    const [x, y] = at(e); if (Math.hypot(x, y) > 172) return;
    const i = Math.hypot(x, y) < 12 && !e.target.dataset?.area ? -1 : e.target.dataset?.area ? AREAS.findIndex(([id]) => id === e.target.dataset.area) : Math.round((Math.atan2(y, x) + Math.PI / 2) / (Math.PI / 4) + 8) % 8;
    if (i < 0) return;
    const [ux, uy] = point(i, 10, 1);
    const move = (ev) => { const [mx, my] = at(ev); now[AREAS[i][0]] = Math.max(0, Math.min(10, Math.round(((mx * ux + my * uy) / 15) * 2) / 2)); draw(); };
    el.setPointerCapture(e.pointerId); move(e); el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', () => { el.removeEventListener('pointermove', move); save(); }, { once: true });
  });
  draw(); compare(before);
  return { el, list, sum, compare, now };
}

function heatmap(y, heat, today) {
  const first = `${y}-01-01`; const lead = (weekday(first) + 6) % 7; const days = [];
  for (let d = first; d.startsWith(`${y}-`); d = addDays(d, 1)) days.push(d);
  const level = (n) => (!n ? 0 : n < 3 ? 1 : n < 5 ? 2 : n < 8 ? 3 : 4);
  let here = days.includes(today) ? today : first;
  const cells = new Map(days.map((d) => [d, h('button', { type: 'button', class: `l${level(heat[d])} ${d > today ? 'ahead' : ''} ${d === today ? 'today' : ''}`, tabindex: d === here ? 0 : -1, title: `${nice(d)}: ${heat[d] ? `${heat[d]} done` : d > today ? 'still to come' : 'nothing noted'}`, 'aria-label': `${nice(d)}, ${heat[d] || 0} done`, onclick: act(() => showDay(d)) })]));
  const grid = h('div', { class: 'heat', role: 'group', 'aria-label': `Every day of ${y}. Arrow keys move, Enter opens a day.` }, [...Array(lead)].map(() => h('span', {})), [...cells.values()]);
  grid.addEventListener('keydown', (e) => { const n = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key]; const to = n && addDays(here, n); if (!n) return; e.preventDefault(); if (cells.has(to)) { cells.get(here).tabIndex = -1; here = to; cells.get(to).tabIndex = 0; cells.get(to).focus(); } });
  const months = h('div', { class: 'heat-months', 'aria-hidden': 'true' }, [...Array(12)].map((_, m) => { const k = `${y}-${String(m + 1).padStart(2, '0')}`; return h('span', { style: { gridColumn: Math.floor((lead + days.indexOf(`${k}-01`)) / 7) + 1 } }, monthName(k, { month: 'short' })); }));
  return h('div', { class: 'heat-wrap' }, months, grid, h('div', { class: 'heat-key label' }, 'Less', [0, 1, 2, 3, 4].map((l) => h('i', { class: `l${l}` })), 'More'));
}

export async function renderYear(view, params) {
  const thisYear = new Date().getFullYear(); const y = Number(params?.get('y')) || thisYear; const page = h('div', { class: 'life year' }); let gone = false; let sig = '';
  view.append(page);
  const goalRow = (d, g) => {
    const title = h('input', { type: 'text', class: 'plain', value: g.title, 'aria-label': 'Goal', maxlength: 200 }); const next = h('input', { type: 'text', class: 'plain', value: g.next_action || '', placeholder: 'The next small step', 'aria-label': `Next step for ${g.title}`, maxlength: 200 });
    const save = (done = Boolean(g.done_at)) => act(() => life.saveGoal(y, { id: g.id, title: title.value.trim() || g.title, nextAction: next.value, done }))();
    title.addEventListener('change', () => save()); next.addEventListener('change', () => save());
    return h('div', { class: `goal ${g.done_at ? 'done' : ''}` }, checkCircle(`${g.title}, reached`, g.done_at, (on) => save(on)), h('div', { class: 'grow' }, title, next, h('a', { class: 'path-link small', href: `#/life/year/goal/${g.id}` }, h('span', { class: 'meter' }, h('div', { style: { width: `${(g.done_at ? 1 : d.paths[g.id]?.share || 0) * 100}%` } })), d.paths[g.id]?.total ? `${d.paths[g.id].done} of ${plural(d.paths[g.id].total, 'step')}` : 'Make a path')),
      h('button', { class: 'chip', type: 'button', 'aria-pressed': String(d.mainGoalId === g.id), onclick: act(() => life.mainGoal(y, d.mainGoalId === g.id ? null : g.id)) }, 'Main'),
      iconButton('arrow', 'Send the next step to today', act(async () => { if (!next.value.trim()) { next.focus(); toast('Write the next step first.'); return; } await life.addItem(next.value, { sendTo: d.today }); toast('Added to today.'); }), { class: 'icon-btn mini' }),
      iconButton('close', `Remove “${g.title}”`, act(async () => { const old = await life.removeGoal(g.id); undoToast('Removed.', () => life.restoreGoal(old)); }), { class: 'icon-btn mini' }));
  };
  async function copyFor(d, month) {
    const months = Object.keys(d.wheels).filter((m) => m <= month); const wheel = d.wheels[months.at(-1)]; const box = h('textarea', { 'aria-label': 'The text', style: { minHeight: '300px' } }, claudePrompt({ year: y, word: d.word, wheel, before: d.wheels[months.at(-2)], goals: d.goals }));
    await sheet((close) => [h('h2', {}, 'Copy for Claude'), h('p', { class: 'muted' }, 'This is everything that would be copied. Change it if you like. Forty doesn’t send it anywhere, and it never includes medicine or mood.'), box, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Close'), h('button', { class: 'btn primary', type: 'button', onclick: () => { box.focus(); box.select(); if (document.execCommand('copy')) { close(); toast('Copied. Paste it wherever you want.'); } else toast('Press Ctrl+C to copy the selected text.', 5000); } }, 'Copy'))], { cls: 'wide', label: 'Copy for Claude' });
  }
  const cards = {
    wheel: { name: 'Life wheel', w: 12, h: 11, quiet: true, part: (d) => [d.month, Object.keys(d.wheels)], draw(d) { // it keeps itself up to date while you drag
      const { month } = d; const others = Object.keys(d.wheels).filter((m) => m !== month).reverse(); const prev = others.find((m) => m < month);
      const state = h('span', { class: 'small muted' }, d.wheels[month] ? 'Saved for this month.' : prev ? `Not set this month yet. It starts from ${monthName(prev)}.` : 'Not set yet. Drag the points, or use the sliders.');
      const wheel = wheelPair({ scores: d.wheels[month], before: d.wheels[prev], onSave: act(async (v) => { await life.wheel(month, v); d.wheels[month] = v; state.textContent = 'Saved for this month.'; }) });
      return [h('header', { class: 'row', style: { justifyContent: 'space-between' } }, h('h2', { style: { margin: 0 } }, `Life wheel, ${monthName(month)}`), others.length ? h('label', { class: 'row small' }, 'Compare with', h('select', { onchange: (e) => wheel.compare(d.wheels[e.target.value]) }, h('option', { value: '' }, 'nothing'), others.map((m) => h('option', { value: m, selected: m === prev }, monthName(m))))) : null), h('div', { class: 'wheel-pair' }, wheel.el, h('div', {}, wheel.list, wheel.sum, state))];
    } },
    goals: { name: 'Goals', w: 8, h: 11, part: (d) => [d.goals, d.mainGoalId, d.paths], draw(d) {
      const add = h('input', { type: 'text', placeholder: d.goals.length ? 'Another goal' : 'What would make this a good year?', 'aria-label': 'New goal', maxlength: 200, 'data-keep': 'goal' });
      return [d.goals.map((g) => goalRow(d, g)), d.goals.length < 5 ? h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); if (!add.value.trim()) return; const v = add.value; add.value = ''; await life.saveGoal(y, { title: v }); }) }, add, h('button', { class: 'btn', type: 'submit' }, 'Add')) : h('p', { class: 'small muted' }, 'Five is the limit. Fewer goals get more of you.')];
    } },
    ...(y <= thisYear ? { heat: { name: 'Every day', w: 20, h: 7, part: (d) => [d.heat, d.today], draw: (d) => [h('p', { class: 'small muted' }, `${plural(Object.keys(d.heat).length, 'day')} with something done`), heatmap(y, d.heat, d.today)] } } : {}),
  };
  const board = makeBoard({ id: 'life-year', cards, first: [['wheel', 12, 12], ['goals', 8, 12], ['heat', 20, 7]].map(([id, w, x]) => ({ id, w, h: x })) });
  const head = h('div', {}); page.append(head, board.el);
  async function draw() {
    const d = await life.year(y); if (gone) return;
    if (page.contains(document.activeElement) && document.activeElement.matches('input[type="text"].plain') && document.activeElement.value !== document.activeElement.defaultValue) return; // still typing
    d.month = y === thisYear ? d.today.slice(0, 7) : y < thisYear ? `${y}-12` : `${y}-01`; const { month } = d; const next = y + 1;
    board.update(d);
    const now = JSON.stringify([d.word, d.next, d.carry, d.goals.length, d.goals.some((g) => !g.done_at)]); if (now === sig) return; sig = now;
    fill(head, h('div', { class: 'year-head' }, h('h1', { class: 'figure' }, String(y)), h('div', { class: 'grow' }, h('div', { class: 'label' }, 'My word for the year'), h('input', { type: 'text', class: 'plain word', value: d.word, placeholder: 'Pick one', 'aria-label': `My word for ${y}`, maxlength: 60, onchange: act((e) => life.word(y, e.target.value)) })),
      toolbar(iconButton('left', String(y - 1), () => { location.hash = `#/life/year?y=${y - 1}`; }), y === thisYear ? null : h('a', { class: 'btn small', href: '#/life/year' }, 'This year'), y < thisYear + 1 && (y < thisYear || d.next) ? iconButton('right', String(next), () => { location.hash = `#/life/year?y=${next}`; }) : null, h('button', { class: 'btn small', type: 'button', onclick: act(async () => copyFor(await life.year(y), month)) }, 'Copy for Claude…'), board.button)),
    fresh(d));
  }
  const carry = (to) => act(async () => { const made = await life.startYear(to, { carry: true }); location.hash = `#/life/year?y=${to}`; undoToast(`${plural(made.goals.length, 'goal')} copied, with the steps still open.`, () => life.undoStartYear(made)); });
  /** December and January: set up the new year. What's here stays as it is. */
  function fresh(d) {
    const dec = d.today.slice(5, 7) === '12' && y === thisYear; const started = d.next; const next = y + 1;
    const card = (title, text, ...buttons) => h('div', { class: 'lg-card ask-card', style: { marginBottom: '14px' } }, h('div', { class: 'grow' }, h('b', {}, title), h('div', { class: 'small muted' }, text)), buttons);
    if (dec && !started) return card(`${next} is close. Set it up now?`, `A new word and new goals. ${y} stays as it is.`, d.goals.some((g) => !g.done_at) ? h('button', { class: 'btn small', type: 'button', onclick: carry(next) }, 'Take my open goals along') : null, h('button', { class: 'btn small primary', type: 'button', onclick: act(async () => { await life.startYear(next); location.hash = `#/life/year?y=${next}`; }) }, `Set up ${next}`));
    if (d.carry.length && d.goals.length < 5 && (d.today.startsWith(`${y}-01`) || d.today.startsWith(`${y - 1}-12`))) return card(`${plural(d.carry.length, 'goal')} from ${y - 1} still open`, `${d.carry.join(', ')}. Copied with the steps still open; ${y - 1} stays as it is.`, h('button', { class: 'btn small primary', type: 'button', onclick: carry(y) }, 'Take them along'));
    return null;
  }
  await draw();
  const off = window.api.onLifeChanged(draw);
  return () => { gone = true; off(); board.stop(); };
}
