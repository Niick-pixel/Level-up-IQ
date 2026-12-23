// The year: a word, up to five goals, the life wheel month by month, and one square per day.
import { h, fill, toast, plural } from '../ui/dom.js';
import { sheet, checkCircle, iconButton, slider } from '../ui/kit.js';
import { act, undoToast, nice, howLong } from './forms.js';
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
    const low = AREAS.reduce((a, b) => (now[b[0]] < now[a[0]] ? b : a)); const avg = AREAS.reduce((a, [id]) => a + now[id], 0) / 8;
    fill(sum, h('b', { class: 'figure' }, avg.toFixed(1)), ' on average. Lowest: ', h('b', {}, `${low[1]}, ${now[low[0]]}`), '.');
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

async function showDay(date) {
  const d = await life.day(date);
  const bits = [d.sleep !== null && `slept ${(d.sleep / 60).toFixed(1)} h`, d.move && `moved ${d.move} min`, d.water && `${plural(d.water, 'glass', 'glasses')} of water`, d.pages && `${plural(d.pages, 'page')} read`].filter(Boolean);
  const list = (title, xs) => (xs.length ? [h('p', { class: 'label', style: { margin: '14px 0 4px' } }, title), h('ul', { class: 'plain-list' }, xs)] : null);
  await sheet((close) => [h('h2', {}, new Date(`${date}T12:00`).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })), d.line ? h('blockquote', {}, d.line) : null,
    list('Top 3', d.top.map((t) => h('li', { class: t.doneAt ? 'done' : '' }, t.text))), list('Plans', d.plans.map((p) => h('li', { class: p.doneAt ? 'done' : '' }, p.time ? `${p.time} ` : '', p.title, p.durationMin ? h('span', { class: 'label' }, ` ${howLong(p.durationMin)}`) : null))), list('Habits', d.habits.map((n) => h('li', { class: 'done' }, n))),
    bits.length ? h('p', { class: 'muted', style: { marginTop: '14px' } }, `${bits.join(', ')}.`.replace(/^./, (c) => c.toUpperCase())) : null, !d.line && !d.top.length && !d.plans.length && !d.habits.length && !bits.length ? h('p', { class: 'muted' }, 'Nothing noted that day.') : null,
    h('div', { class: 'actions' }, h('a', { class: 'btn', href: `#/life/week?from=${date}`, onclick: () => close() }, 'Open its week'), h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => close() }, 'Close'))], { label: nice(date) });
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
    return h('div', { class: `goal ${g.done_at ? 'done' : ''}` }, checkCircle(`${g.title}, reached`, g.done_at, (on) => save(on)), h('div', { class: 'grow' }, title, next),
      h('button', { class: 'chip', type: 'button', 'aria-pressed': String(d.mainGoalId === g.id), onclick: act(() => life.mainGoal(y, d.mainGoalId === g.id ? null : g.id)) }, 'Main'),
      iconButton('arrow', 'Send the next step to today', act(async () => { if (!next.value.trim()) { next.focus(); toast('Write the next step first.'); return; } await life.addItem(next.value, { sendTo: d.today }); toast('Added to today.'); }), { class: 'icon-btn mini' }),
      iconButton('close', `Remove “${g.title}”`, act(async () => { const old = await life.removeGoal(g.id); undoToast('Removed.', () => life.restoreGoal(old)); }), { class: 'icon-btn mini' }));
  };
  async function copyFor(d, month) {
    const months = Object.keys(d.wheels).filter((m) => m <= month); const wheel = d.wheels[months.at(-1)]; const box = h('textarea', { 'aria-label': 'The text', style: { minHeight: '300px' } }, claudePrompt({ year: y, word: d.word, wheel, before: d.wheels[months.at(-2)], goals: d.goals }));
    await sheet((close) => [h('h2', {}, 'Copy for Claude'), h('p', { class: 'muted' }, 'This is everything that would be copied. Change it if you like. Mind Gym doesn’t send it anywhere, and it never includes medicine or mood.'), box, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Close'), h('button', { class: 'btn primary', type: 'button', onclick: () => { box.focus(); box.select(); if (document.execCommand('copy')) { close(); toast('Copied. Paste it wherever you want.'); } else toast('Press Ctrl+C to copy the selected text.', 5000); } }, 'Copy'))], { cls: 'wide', label: 'Copy for Claude' });
  }
  async function draw() {
    const d = await life.year(y); if (gone) return;
    const now = JSON.stringify({ ...d, wheels: null, months: Object.keys(d.wheels) }); if (now === sig) return; // the wheel keeps itself up to date
    if (page.contains(document.activeElement) && document.activeElement.matches('input[type="text"]') && document.activeElement.value !== document.activeElement.defaultValue) return; // still typing
    sig = now;
    const month = y === thisYear ? d.today.slice(0, 7) : y < thisYear ? `${y}-12` : `${y}-01`; const others = Object.keys(d.wheels).filter((m) => m !== month).reverse(); const prev = others.find((m) => m < month);
    const state = h('span', { class: 'small muted' }, d.wheels[month] ? 'Saved for this month.' : prev ? `Not set this month yet. It starts from ${monthName(prev)}.` : 'Not set yet. Drag the points, or use the sliders.');
    const wheel = wheelPair({ scores: d.wheels[month], before: d.wheels[prev], onSave: act(async (v) => { await life.wheel(month, v); d.wheels[month] = v; state.textContent = 'Saved for this month.'; }) });
    const add = h('input', { type: 'text', placeholder: d.goals.length ? 'Another goal' : 'What would make this a good year?', 'aria-label': 'New goal', maxlength: 200 });
    const total = Object.keys(d.heat).length; const next = y + 1;
    fill(page, h('div', { class: 'year-head' }, h('h1', { class: 'figure' }, String(y)), h('div', { class: 'grow' }, h('div', { class: 'label' }, 'My word for the year'), h('input', { type: 'text', class: 'plain word', value: d.word, placeholder: 'Pick one', 'aria-label': `My word for ${y}`, maxlength: 60, onchange: act((e) => life.word(y, e.target.value)) })),
      h('div', { class: 'row' }, iconButton('left', String(y - 1), () => { location.hash = `#/life/year?y=${y - 1}`; }), y === thisYear ? null : h('a', { class: 'btn small', href: '#/life/year' }, 'This year'), y < thisYear + 1 && (y < thisYear || d.next) ? iconButton('right', String(next), () => { location.hash = `#/life/year?y=${next}`; }) : null, h('button', { class: 'btn small', type: 'button', onclick: () => copyFor(d, month) }, 'Copy for Claude…'))),
    y === thisYear && d.today.slice(5, 7) === '12' && !d.next ? h('div', { class: 'card ask-card', style: { marginBottom: '14px' } }, h('div', { class: 'grow' }, h('b', {}, `${next} is close. Set it up now?`), h('div', { class: 'small muted' }, `A new word and new goals. ${y} stays as it is.`)), d.goals.some((g) => !g.done_at) ? h('button', { class: 'btn small', type: 'button', onclick: act(async () => { await life.startYear(next, { carry: true }); location.hash = `#/life/year?y=${next}`; }) }, 'Take my open goals along') : null, h('button', { class: 'btn small primary', type: 'button', onclick: act(async () => { await life.startYear(next); location.hash = `#/life/year?y=${next}`; }) }, `Set up ${next}`)) : null,
    h('div', { class: 'year-grid' }, h('section', { class: 'card wheel-card' }, h('header', { class: 'row', style: { justifyContent: 'space-between' } }, h('h2', { style: { margin: 0 } }, `Life wheel, ${monthName(month)}`), others.length ? h('label', { class: 'row small' }, 'Compare with', h('select', { onchange: (e) => wheel.compare(d.wheels[e.target.value]) }, h('option', { value: '' }, 'nothing'), others.map((m) => h('option', { value: m, selected: m === prev }, monthName(m))))) : null), h('div', { class: 'wheel-pair' }, wheel.el, h('div', {}, wheel.list, wheel.sum, state))),
      h('section', { class: 'card' }, h('h2', {}, 'Goals'), d.goals.map((g) => goalRow(d, g)), d.goals.length < 5 ? h('form', { class: 'quick', onsubmit: act(async (e) => { e.preventDefault(); if (!add.value.trim()) return; const v = add.value; add.value = ''; await life.saveGoal(y, { title: v }); }) }, add, h('button', { class: 'btn', type: 'submit' }, 'Add')) : h('p', { class: 'small muted' }, 'Five is the limit. Fewer goals get more of you.'))),
    y <= thisYear ? h('section', { class: 'card' }, h('h2', {}, `${plural(total, 'day')} with something done`), heatmap(y, d.heat, d.today)) : null);
  }
  await draw();
  const off = window.api.onLifeChanged(draw);
  return () => { gone = true; off(); };
}
