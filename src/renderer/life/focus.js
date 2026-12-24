// Focus: pick one thing, start a timer, and see how long it really took.
import { h, fill, plural, toast } from '../ui/dom.js';
import { ring, segmented, pill, iconButton } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { barsChart } from '../ui/charts.js';
import { pageHead } from '../ui/board.js';
import { act, undoToast, nice, howLong } from './forms.js';

const life = window.api.life;
const MINUTES = [15, 25, 45, 60, 90];
export const passed = (s) => s.ms + (s.runningSince ? Date.now() - s.at : 0);
export const mmss = (ms) => { const t = Math.max(0, Math.round(ms / 1000)); const m = Math.floor(t / 60); return `${m}:${String(t % 60).padStart(2, '0')}`; };

/** What you could work on: today's plans, your three, what you sent to today, and The List. */
export const tasksOf = (d) => [
  ...d.plans.filter((p) => !p.doneAt).map((p) => ({ title: p.title, kind: 'plan', refId: p.id, refDate: p.date, min: p.durationMin, from: p.time || 'Today' })),
  ...(d.tasks || []).map((t) => ({ title: t.title, kind: 'task', refId: t.id, from: t.project })),
  ...d.top.filter((t) => t.text && !t.doneAt).map((t) => ({ title: t.text, kind: 'top', refId: String(t.slot), refDate: d.date, from: `Top ${t.slot}` })),
  ...d.sent.filter((x) => !x.done_at).map((x) => ({ title: x.text, kind: 'list', refId: x.id, from: 'Today' })),
  ...d.list.filter((x) => !x.done_at).map((x) => ({ title: x.text, kind: 'list', refId: x.id, from: 'The List' })),
];

/** The running session. Ticks by itself; stop() ends the ticking. */
export function runningCard(s, { small = false } = {}) {
  const time = h('div', { class: 'figure focus-time' }); const line = h('div', { class: 'label', role: 'status' });
  const r = ring(0, 'Focus', time, line); const plan = s.plannedMin * 60000;
  const finish = (done) => act(async () => { const row = await life.finishFocus({ done }); toast(row ? `${row.title}: ${howLong(Math.max(1, Math.round(row.ms / 60000)))}, planned ${howLong(row.planned_min)}.` : 'Under a minute, so it wasn’t saved.', 5000); });
  const tick = () => { const ms = passed(s); const left = plan - ms; r.set(ms / plan); time.textContent = mmss(Math.abs(left)); const say = !s.runningSince ? 'paused' : left >= 0 ? `left of ${howLong(s.plannedMin)}` : 'over'; if (line.textContent !== say) line.textContent = say; };
  tick(); const timer = setInterval(tick, 500);
  const el = h('div', { class: `focus-now ${small ? 'small-focus' : ''}` }, r, h('div', { class: 'focus-side' }, h('b', { class: 'focus-title' }, s.title),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: finish(true) }, s.kind && s.kind !== 'project' ? 'Done, tick it' : 'Done'), h('button', { class: 'btn', type: 'button', onclick: act(() => (s.runningSince ? life.pauseFocus() : life.resumeFocus())) }, s.runningSince ? 'Pause' : 'Go on'),
      pill('+5 min', act(() => life.extendFocus(5))), pill('Stop here', finish(false), { cls: 'ghost' }))));
  return { el, stop: () => clearInterval(timer) };
}

/** Choose a task and minutes. */
export function startForm(d, { few = 6 } = {}) {
  const tasks = tasksOf(d); let pick = null; let min = 25;
  const name = h('input', { type: 'text', placeholder: tasks.length ? 'Or something else' : 'What will you work on?', 'aria-label': 'What will you work on?', maxlength: 200, 'data-keep': 'focus-name', oninput: () => { pick = null; mark(); } });
  const mins = segmented({ label: 'Minutes', options: MINUTES.map((m) => [m, `${m}`]), value: 25, onChange: (m) => { min = m; } });
  const rows = tasks.slice(0, few).map((t) => h('button', { class: 'task-pick lg-inset', type: 'button', 'aria-pressed': 'false', onclick: () => { pick = pick === t ? null : t; name.value = ''; if (pick?.min) { min = MINUTES.reduce((a, b) => (Math.abs(b - t.min) < Math.abs(a - t.min) ? b : a)); mins.set(min); } mark(); } }, h('span', { class: 'grow' }, t.title), h('span', { class: 'label' }, t.from)));
  const mark = () => rows.forEach((b, i) => b.setAttribute('aria-pressed', String(tasks[i] === pick)));
  const go = act(async (e) => { e.preventDefault(); const t = name.value.trim() ? { title: name.value } : pick; if (!t) { name.focus(); toast('Pick something, or write it down.'); return; } await life.startFocus({ title: t.title, kind: t.kind, refId: t.refId, refDate: t.refDate, plannedMin: min }); });
  return h('form', { class: 'focus-form', onsubmit: go }, rows.length ? h('div', { class: 'task-list' }, rows) : null, name, h('div', { class: 'row' }, mins, h('span', { class: 'label' }, 'minutes'), h('button', { class: 'btn primary', type: 'submit' }, icon('play'), 'Start')));
}

export async function renderFocus(view) {
  const page = h('div', { class: 'life focus-page' }); const main = h('section', { class: 'lg-card focus-main', 'aria-label': 'Focus session' }); const side = h('section', { class: 'lg-card' }); const chart = h('section', { class: 'lg-card focus-chart' });
  page.append(pageHead('Focus', 'One thing at a time. It pauses by itself when the PC sleeps or Forty is closed.'), h('div', { class: 'focus-grid' }, main, side, chart)); view.append(page);
  let gone = false; let run = null; let sig = '';
  async function draw() {
    const [f, d] = await Promise.all([life.focus(), life.today()]); if (gone) return;
    const now = JSON.stringify([f.current && { ...f.current, ms: 0, at: 0 }, f.sessions, f.current ? 0 : tasksOf(d)]); if (now === sig) return; sig = now;
    run?.stop(); run = f.current ? runningCard(f.current) : null;
    const typed = main.querySelector('input[type="text"]')?.value;
    fill(main, run ? run.el : [h('h2', {}, 'What now?'), startForm(d, { few: 9 })]);
    if (typed && !run) main.querySelector('input[type="text"]').value = typed;
    const total = f.sessions.reduce((a, s) => a + s.ms, 0);
    fill(side, h('h2', {}, 'Today'), h('div', { class: 'figure', style: { fontSize: '52px', lineHeight: 1 } }, howLong(Math.round(total / 60000))), h('div', { class: 'label', style: { marginBottom: '10px' } }, f.sessions.length ? `in ${plural(f.sessions.length, 'session')}` : 'No sessions yet.'),
      f.sessions.map((s) => { const real = s.ms / 60000; const top = Math.max(real, s.planned_min);
        return h('div', { class: 'session' }, h('div', { class: 'item' }, h('span', { class: 'name' }, s.finished ? h('span', { class: 'ok-mark', title: 'Finished' }, icon('check')) : null, s.title), iconButton('close', `Remove “${s.title}”`, act(async () => { const r = await life.removeFocus(s.id); undoToast('Removed.', () => life.restoreFocus(r)); }), { class: 'icon-btn mini' })),
          h('div', { class: 'versus', role: 'img', 'aria-label': `${Math.round(real)} minutes, planned ${s.planned_min}` }, h('i', { class: 'plan', style: { width: `${(s.planned_min / top) * 100}%` } }), h('i', { class: 'real', style: { width: `${(real / top) * 100}%` } })), h('div', { class: 'small muted' }, `${howLong(Math.max(1, Math.round(real)))}, planned ${howLong(s.planned_min)}`)); }),
      h('p', { class: 'small muted', style: { margin: '14px 0 0' } }, f.guess === null ? `Your guesses: after five finished sessions you’ll see whether things take longer than you think, and Today counts with it. ${f.judged} so far.` : Math.abs(f.guess - 1) < 0.1 ? 'Your guesses are close: things take about as long as you plan.' : `Things take you about ${Math.round(Math.abs(f.guess - 1) * 100)} % ${f.guess > 1 ? 'longer' : 'less time'} than you plan (last ${f.judged}).`));
    fill(chart, h('h2', {}, 'Focused minutes, two weeks'), f.days.some((x) => x.min) ? barsChart(f.days.map((x) => ({ label: nice(x.date), short: x.date.slice(8), value: x.min })), { format: (v) => `${v} min`, ariaLabel: 'Focused minutes per day, last two weeks' }) : h('p', { class: 'muted' }, 'Your first session shows up here.'));
  }
  await act(draw)();
  const off = window.api.onLifeChanged(draw);
  return () => { gone = true; run?.stop(); off(); };
}
