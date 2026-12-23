// Life's Home: where things stand, in one look. Today is for doing; this is for seeing.
import { h, plural } from '../ui/dom.js';
import { ring, segmented, checkCircle, iconButton, pill } from '../ui/kit.js';
import { makeBoard, pageHead, kpi } from '../ui/board.js';
import { areaChart, spark, weekSpark } from '../ui/charts.js';
import { scoreCard } from '../ui/score.js';
import { act, nice, howLong, planForm } from './forms.js';
import { medCard, closeOut } from './today.js';
import { affects } from './affects.js';
import { runningCard, startForm } from './focus.js';
import { showDay } from './day.js';
import { lifeScore } from '../../shared/score.js';
import { addDays, weekStart } from '../../shared/recurrence.js';
import { dateFacts } from '../../shared/date-facts.js';

const life = window.api.life;
const last = (d, n) => Array.from({ length: n }, (_, i) => { const date = addDays(d.date, i + 1 - n); return { date, ...d.history.days[date] }; });
const short = (date) => new Date(`${date}T12:00`).toLocaleDateString('en', { weekday: 'short' });
const level = (n) => (!n ? 0 : n < 3 ? 1 : n < 5 ? 2 : n < 8 ? 3 : 4);
export const scoreOf = (d) => lifeScore(last(d, 28).map(({ date, ...x }) => x), d.goals);

const TRENDS = {
  done: { name: 'Things done', sum: true, say: (v) => plural(Math.round(v), 'thing') }, habits: { name: 'Habits', of: (v) => v * 100, say: (v) => `${Math.round(v)} %` },
  sleep_min: { name: 'Sleep', of: (v) => v / 60, say: (v) => `${v.toFixed(1)} h` }, mood: { name: 'Mood', say: (v) => `${v} of 5` },
};

const CARDS = {
  done: { name: 'Done today', w: 5, h: 4, quiet: true, part: (d) => [d.share, d.things], draw: (d) => kpi('Done today', d.things ? [`${Math.round(d.share * 100)}`, h('small', {}, ' %')] : '–', d.things ? `${Math.round(d.share * d.things)} of ${plural(d.things, 'thing')}` : 'Nothing planned yet', ring(d.share || 0, 'Done today')) },
  sleep: { name: 'Sleep', w: 5, h: 4, quiet: true, part: (d) => [d.sleep, last(d, 14).map((x) => x.sleep_min), d.goals.sleepMin], draw(d) { const diff = d.sleep === null ? 0 : d.sleep - d.goals.sleepMin;
    return kpi('Last night', d.sleep === null ? '–' : [`${Math.floor(d.sleep / 60)}:${String(d.sleep % 60).padStart(2, '0')}`, h('small', {}, ' h')], d.sleep === null ? h('a', { href: '#/life/today' }, 'Note it in Today') : !diff ? 'Right on your goal' : `${howLong(Math.abs(diff))} ${diff > 0 ? 'over' : 'under'} your goal`, spark(last(d, 14).map((x) => x.sleep_min ?? null), 'Sleep, last 14 nights')); } },
  water: { name: 'Water', w: 5, h: 4, quiet: true, part: (d) => [d.water, d.goals.water, d.waterBehind], draw: (d) => h('div', { class: 'kpi' }, h('div', { class: 'row', style: { justifyContent: 'space-between', flexWrap: 'nowrap' } }, h('span', { class: 'label' }, 'Water'), h('span', { class: 'row', style: { gap: 0, margin: '-8px -8px -10px 0' } }, iconButton('minus', 'One less glass', act(() => life.addMetric(d.date, 'water', -1)), { class: 'icon-btn mini' }), iconButton('plus', 'One more glass', act(() => life.addMetric(d.date, 'water', 1)), { class: 'icon-btn mini' }))),
    h('div', {}, h('div', { class: 'row', style: { justifyContent: 'space-between', flexWrap: 'nowrap' } }, h('div', { class: 'figure' }, String(d.water), h('small', {}, ` of ${d.goals.water}`)), h('div', { class: 'small muted' }, d.waterBehind ? `${plural(d.waterBehind, 'glass', 'glasses')} behind` : d.water >= d.goals.water ? 'Goal reached' : 'On track')), h('div', { class: 'cups', role: 'img', 'aria-label': `${d.water} of ${d.goals.water} glasses` }, Array.from({ length: Math.max(d.goals.water, Math.min(d.water, 20)) }, (_, i) => h('i', { class: i < d.water ? 'on' : null }))))) },
  habits: { name: 'Habits this week', w: 5, h: 4, quiet: true, part: (d) => last(d, 7).map((x) => x.habits), draw(d) { const w = last(d, 7); const known = w.filter((x) => x.habits != null);
    return kpi('Habits, last 7 days', known.length ? [`${Math.round((known.reduce((a, x) => a + x.habits, 0) / known.length) * 100)}`, h('small', {}, ' %')] : '–', known.length ? 'of what was due' : h('a', { href: '#/life/today' }, 'Add one in Today'), known.length ? weekSpark(w.map((x) => ({ label: `${nice(x.date)}: ${x.habits == null ? 'nothing due' : `${Math.round(x.habits * 100)} %`}`, value: x.habits })), 'Habits, last seven days') : null); } },

  trend: { name: 'Over time', w: 13, h: 9, part: (d) => [d.history.days, d.date],
    actions: () => { let n = '90'; try { n = localStorage.getItem('home.days') || n; } catch { /* fine */ } return segmented({ label: 'Time', options: [['30', '30 days'], ['90', '90 days'], ['365', 'A year']], value: n, onChange: (v) => { try { localStorage.setItem('home.days', v); } catch { /* fine */ } dispatchEvent(new Event('home:trend')); } }); },
    draw(d, keep) {
      let kind = 'done'; try { kind = TRENDS[localStorage.getItem('home.trend')] ? localStorage.getItem('home.trend') : kind; } catch { /* fine */ }
      const box = h('div', { class: 'trend-box' }); const head = h('div', { class: 'trend-sum' });
      const paint = () => {
        let n = 90; try { n = Number(localStorage.getItem('home.days')) || 90; } catch { /* fine */ }
        const T = TRENDS[kind]; const firstNoted = Object.keys(d.history.days).sort()[0] || d.date; const all = last(d, n).filter((x) => x.date >= firstNoted); let sum = 0;
        const data = all.filter((x) => T.sum || x[kind] != null).map((x) => ({ label: nice(x.date), value: T.sum ? (sum += x.done || 0) : T.of ? T.of(x[kind]) : x[kind] }));
        const avg = data.length ? data.reduce((a, x) => a + x.value, 0) / data.length : 0;
        head.replaceChildren(h('span', { class: 'figure' }, data.length ? T.say(T.sum ? sum : T.of ? avg : Math.round(avg * 10) / 10) : '–'), h('span', { class: 'label' }, T.sum ? `added up over ${plural(data.length, 'day')}` : `on average, ${plural(data.length, 'day')} noted`));
        box.replaceChildren(data.length > 1 ? areaChart(data, { format: T.sum ? String : T.of ? (v) => String(Math.round(v * 10) / 10) : String, ariaLabel: `${T.name}. Arrow keys read a day.` }) : h('p', { class: 'muted chart-empty' }, 'This fills in as you use Forty. Two noted days are enough for a line.'));
      };
      if (keep.off) removeEventListener('home:trend', keep.off); keep.off = () => box.isConnected && paint(); keep.stop = () => removeEventListener('home:trend', keep.off); addEventListener('home:trend', keep.off);
      paint();
      return h('div', { class: 'trend-card' }, h('div', { class: 'row', style: { justifyContent: 'space-between' } }, head, h('div', { class: 'row chips' }, Object.entries(TRENDS).map(([id, T]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(id === kind), onclick: (e) => { kind = id; try { localStorage.setItem('home.trend', id); } catch { /* fine */ } for (const c of e.currentTarget.parentElement.children) c.setAttribute('aria-pressed', String(c === e.currentTarget)); paint(); } }, T.name)))), box);
    } },
  week: { name: 'This week', w: 7, h: 9, part: (d) => [d.date, last(d, 14)], actions: () => h('a', { class: 'btn small ghost', href: '#/life/week' }, 'Open'), draw(d) {
    const from = weekStart(d.date); const days = Array.from({ length: 7 }, (_, i) => { const date = addDays(from, i); return { date, ahead: date > d.date, ...d.history.days[date] }; }); const top = Math.max(1, ...days.map((x) => x.done || 0));
    const plans = days.reduce((a, x) => [a[0] + (x.plans?.[0] || 0), a[1] + (x.plans?.[1] || 0)], [0, 0]); const before = Array.from({ length: 7 }, (_, i) => d.history.days[addDays(from, i - 7)]?.done || 0).reduce((a, b) => a + b, 0); const now = days.reduce((a, x) => a + (x.done || 0), 0);
    return [h('div', { class: 'trend-sum' }, h('span', { class: 'figure' }, plural(now, 'thing')), h('span', { class: 'label' }, `done. ${plans[1] ? `${plans[0]} of ${plural(plans[1], 'plan')} kept. ` : ''}${before} last week`)),
      h('div', { class: 'week-bars' }, days.map((x) => h('button', { type: 'button', class: `${x.date === d.date ? 'today' : ''} ${x.ahead ? 'ahead' : ''}`, title: `${nice(x.date)}: ${x.ahead ? 'still to come' : `${x.done || 0} done`}`, onclick: act(() => showDay(x.date)) }, h('span', { class: 'figure' }, x.ahead ? '' : `${x.done || 0} `), h('i', { style: { height: `${((x.done || 0) / top) * 100}%` } }), h('span', { class: 'label' }, short(x.date)))))]; } },

  plan: { name: 'Today’s plan', w: 5, h: 9, part: (d) => [d.plans, d.top], actions: (d) => iconButton('plus', 'New plan', () => planForm({ date: d.date })), draw: (d) => {
    const rows = [...d.top.filter((t) => t.text).map((t) => ({ t: t.text, at: String(t.slot), on: t.doneAt, set: (v) => life.top(d.date, t.slot, { done: v }) })), ...d.plans.map((p) => ({ t: p.title, at: p.time || '–', on: p.doneAt, set: (v) => life.donePlan(p.id, p.date, v) }))];
    return rows.length ? h('div', { class: 'items' }, rows.map((r) => h('div', { class: `item ${r.on ? 'done' : ''}` }, checkCircle(`${r.t}, done`, r.on, act(r.set)), h('span', { class: 'figure when' }, r.at), h('span', { class: 'name' }, r.t)))) : [h('p', { class: 'muted' }, 'Nothing planned yet.'), h('a', { class: 'btn small', href: '#/life/today' }, 'Plan it in Today')]; } },
  score: { name: 'Forty score', w: 5, h: 9, part: (d) => scoreOf(d), draw: (d) => scoreCard(scoreOf(d)) },
  streaks: { name: 'Habit by habit', w: 5, h: 9, part: (d) => d.habits, draw: (d) => (d.habits.length ? h('div', { class: 'habit-rows' }, h('div', { class: 'habit-row label', 'aria-hidden': 'true' }, h('span', {}), last(d, 7).map((x) => h('span', {}, short(x.date)[0]))),
    d.habits.map((x) => h('div', { class: 'habit-row', role: 'img', 'aria-label': `${x.name}: ${x.last7.filter(Boolean).length} of the last 7 days` }, h('span', { class: 'name' }, x.name), x.last7.map((on) => h('i', { class: on ? 'on' : null }))))) : [h('p', { class: 'muted' }, 'Something small you want to do often.'), h('a', { class: 'btn small', href: '#/life/today' }, 'Add one in Today')]) },
  goals: { name: 'Goals', w: 5, h: 9, part: (d) => [d.year, d.paths], actions: () => h('a', { class: 'btn small ghost', href: '#/life/year' }, 'Year'), draw: (d) => (d.year.goals.length ? h('div', { class: 'goal-list' }, d.year.goals.map((g) => { const p = d.paths[g.id]; const at = g.done_at ? 1 : p?.share ?? 0;
    return h('a', { class: `goal-mini ${g.done_at ? 'done' : ''}`, href: `#/life/year/goal/${g.id}` }, h('span', { class: 'row', style: { justifyContent: 'space-between', flexWrap: 'nowrap' } }, h('b', {}, g.title), h('span', { class: 'figure' }, g.done_at || p?.total ? `${Math.round(at * 100)} %` : '')), h('span', { class: 'meter' }, h('div', { style: { width: `${at * 100}%` } })), h('span', { class: 'small muted' }, g.done_at ? 'Reached' : p?.total ? `${p.done} of ${plural(p.total, 'step')}` : 'No path yet. Split it into months')); })) : [h('p', { class: 'muted' }, 'What would make this a good year?'), h('a', { class: 'btn small', href: '#/life/year' }, 'Set a goal')]) },
  heat: { name: 'Last 20 weeks', w: 10, h: 6, part: (d) => [d.date, last(d, 146)], draw(d) { const from = addDays(weekStart(d.date), -19 * 7); const days = Array.from({ length: 140 }, (_, i) => addDays(from, i));
    return h('div', { class: 'heat heat-20', role: 'group', 'aria-label': 'The last 20 weeks' }, days.map((x) => { const n = d.history.days[x]?.done || 0; return h('button', { type: 'button', tabindex: x === d.date ? 0 : -1, class: `l${level(n)} ${x > d.date ? 'ahead' : ''} ${x === d.date ? 'today' : ''}`, title: `${nice(x)}: ${x > d.date ? 'still to come' : `${n} done`}`, 'aria-label': `${nice(x)}, ${n} done`, disabled: x > d.date, onclick: act(() => showDay(x)) }); })); } },
  affects: { name: 'What affects what', w: 20, h: 8, part: (d) => d.history.days, draw: (d) => affects(d.history.days) },
  focus: { name: 'Focus', w: 7, h: 9, part: (d) => [d.focus && { ...d.focus, ms: 0, at: 0 }, d.focus ? 0 : [d.plans, d.top, d.sent, d.list]], actions: () => h('a', { class: 'btn small ghost', href: '#/life/focus' }, 'Open'), draw(d, keep) { keep.run?.stop(); keep.stop = () => keep.run?.stop(); keep.run = d.focus ? runningCard(d.focus, { small: true }) : null; return keep.run ? keep.run.el : startForm(d, { few: 3 }); } },
  mood: { name: 'Mood', w: 5, h: 4, quiet: true, part: (d) => last(d, 14).map((x) => x.mood), draw(d) { const m = last(d, 14).map((x) => x.mood ?? null); const known = m.filter((x) => x !== null); return kpi('Mood, two weeks', known.length ? (known.reduce((a, b) => a + b, 0) / known.length).toFixed(1) : '–', known.length ? `of 5, from ${plural(known.length, 'day')}` : 'Note it in Today’s check-in', spark(m, 'Mood, last 14 days')); } },
};
const FIRST = [['done', 5, 4], ['sleep', 5, 4], ['water', 5, 4], ['habits', 5, 4], ['meds', 20, 3], ['trend', 10, 7], ['plan', 5, 7], ['score', 5, 7], ['week', 8, 7], ['streaks', 6, 7], ['goals', 6, 7]].map(([id, w, x]) => ({ id, w, h: x }));

/** Until it's done, the morning check-in stays one click away. */
function morningPill() { const b = pill('Morning check-in', () => { location.hash = '#/life/morning'; }); b.hidden = true; life.morningDue().then((on) => { b.hidden = !on; }).catch(() => {}); return b; }

export async function renderHome(view) {
  const med = medCard(); let d = null; let gone = false;
  const board = makeBoard({ id: 'life-home', cards: { ...CARDS, meds: { name: 'Medicine', w: 20, h: 3, whole: true, el: med.el } }, first: FIRST });
  const f = dateFacts(new Date()); const title = h('div', {}); const page = h('div', { class: 'life home' }, title, board.el);
  view.append(page);
  async function draw() {
    const next = await life.home(); if (gone) return;
    const named = next.me.name; const say = `${f.hello.replace(/[.?]$/, '')}${named ? `, ${named}` : ''}${f.hello.slice(-1)}`;
    if (!d) title.replaceChildren(pageHead(`${f.weekday}, ${f.day} ${f.month}`, say, morningPill(), pill('Plan tomorrow', () => closeOut(d)), pill('Open Today', () => { location.hash = '#/life/today'; }), board.button));
    d = next; board.update(d);
  }
  try { await draw(); } catch (err) { page.replaceChildren(h('h1', {}, 'Home'), h('p', { class: 'g-msg bad' }, String(err.message).replace(/^.*?Error: /, '')), med.el); } // medicine still works without life.db's other parts
  const redraw = () => { if (!gone) draw().catch((err) => console.error(err)); };
  const offs = [window.api.onLifeChanged(redraw), window.api.onMedsChanged(redraw)]; const timer = setInterval(redraw, 60 * 1000);
  return () => { gone = true; clearInterval(timer); med.stop(); board.stop(); offs.forEach((x) => x()); };
}
