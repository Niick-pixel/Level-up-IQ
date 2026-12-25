// Life's Home: where things stand, in one look. Today is for doing; this is for seeing.
import { h, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { ring, segmented, checkCircle, iconButton, pill, nothing, goTo } from '../ui/kit.js';
import { makeBoard, pageHead, kpi } from '../ui/board.js';
import { floatGlass } from '../ui/liquid/use.js';
import { areaChart, spark, weekSpark } from '../ui/charts.js';
import { scoreCard } from '../ui/score.js';
import { act, nice, howLong, planForm } from './forms.js';
import { dateForm, dateRows, datesSheet } from './dates.js';
import { dueText } from './projects.js';
import { state } from '../state.js';
import { medCard, closeOut } from './today.js';
import { affects } from './affects.js';
import { runningCard, startForm } from './focus.js';
import { showDay, noteDay } from './day.js';
import { newYearCard } from './new-year.js';
import { lifeScore } from '../../shared/score.js';
import { addDays, weekStart } from '../../shared/recurrence.js';
import { dateFacts } from '../../shared/date-facts.js';
import { whatChanged } from '../../shared/what-changed.js';

const life = window.api.life;
const last = (d, n) => Array.from({ length: n }, (_, i) => { const date = addDays(d.date, i + 1 - n); return { date, ...d.history.days[date] }; });
const short = (date) => new Date(`${date}T12:00`).toLocaleDateString('en', { weekday: 'short' });
const level = (n) => (!n ? 0 : n < 3 ? 1 : n < 5 ? 2 : n < 8 ? 3 : 4);
export const scoreOf = (d) => lifeScore(last(d, 28).map(({ date, ...x }) => x), d.goals);

// A chart shows up once it means something. Until then the card says what's missing, in one line.
const NIGHTS = 3; const WEEK = 7;
const known = (list) => list.filter((v) => v != null);
const more = (n, one, many) => `${plural(n, one, many)} to go`;
const noSleep = (d) => d.sleep === null; const noHabits = (d) => !known(last(d, 7).map((x) => x.habits)).length;
const span = (d) => { const first = Object.keys(d.history.days).sort()[0]; return first ? Math.round((new Date(`${d.date}T12:00`) - new Date(`${first}T12:00`)) / 86400000) + 1 : 0; };
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } }; const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* fine */ } };
const days = (d) => (span(d) <= 30 ? 30 : Number(read('home.days')) || 90); // the shortest while there's no more than that
const weekDone = (d, back) => Array.from({ length: 7 }, (_, i) => d.history.days[addDays(weekStart(d.date), i - back)]?.done || 0).reduce((a, b) => a + b, 0);
const canDraw = (d, kind) => { const list = last(d, span(d)); return kind === 'done' ? list.filter((x) => x.done).length >= NIGHTS : known(list.map((x) => x[kind])).length >= WEEK; };
const drawable = (d) => Object.keys(TRENDS).find((k) => canDraw(d, k));
const noTrend = (d) => span(d) < WEEK || !drawable(d);

const noteIt = (d, label, at) => h('button', { class: 'btn small', type: 'button', onclick: act(() => noteDay(d, at)) }, label);

const TRENDS = {
  done: { name: 'Things done', sum: true, say: (v) => plural(Math.round(v), 'thing') }, habits: { name: 'Habits', of: (v) => v * 100, say: (v) => `${Math.round(v)} %` },
  sleep_min: { name: 'Sleep', of: (v) => v / 60, say: (v) => `${v.toFixed(1)} h` }, mood: { name: 'Mood', say: (v) => `${v} of 5` },
};

const CARDS = {
  done: { name: 'Done today', w: 5, h: 4, quiet: true, part: (d) => [d.share, d.things], short: (d) => !d.things && noHabits(d), draw: (d) => (d.things ? kpi('Done today', [`${Math.round(d.share * 100)}`, h('small', {}, ' %')], `${Math.round(d.share * d.things)} of ${plural(d.things, 'thing')}`, ring(d.share || 0, 'Done today')) : [h('h2', {}, 'Done today'), nothing('Nothing to tick off yet.', goTo('Open Today', '#/life/today'))]) },
  sleep: { name: 'Sleep', w: 5, h: 4, quiet: true, part: (d) => [d.sleep, last(d, 14).map((x) => x.sleep_min), d.goals.sleepMin], draw(d) { if (noSleep(d)) return [h('h2', {}, 'Last night'), nothing('How long did you sleep?', noteIt(d, 'Note it'))];
    const diff = d.sleep - d.goals.sleepMin; const nights = known(last(d, 14).map((x) => x.sleep_min)).length;
    return kpi('Last night', [`${Math.floor(d.sleep / 60)}:${String(d.sleep % 60).padStart(2, '0')}`, h('small', {}, ' h')], !diff ? 'Right on your goal' : `${howLong(Math.abs(diff))} ${diff > 0 ? 'over' : 'under'} your goal`, nights >= NIGHTS ? spark(last(d, 14).map((x) => x.sleep_min ?? null), 'Sleep, last 14 nights') : h('p', { class: 'small muted soon' }, `Your nights show here. ${more(NIGHTS - nights, 'night')}.`)); } },
  water: { name: 'Water', w: 5, h: 4, quiet: true, part: (d) => [d.water, d.goals.water, d.waterBehind], draw: (d) => h('div', { class: 'kpi' }, h('div', { class: 'row', style: { justifyContent: 'space-between', flexWrap: 'nowrap' } }, h('h2', {}, 'Water'), h('span', { class: 'row', style: { gap: 0, margin: '-8px -8px -10px 0' } }, iconButton('minus', 'One less glass', act(() => life.addMetric(d.date, 'water', -1)), { class: 'icon-btn mini' }), iconButton('plus', 'One more glass', act(() => life.addMetric(d.date, 'water', 1)), { class: 'icon-btn mini' }))),
    h('div', {}, h('div', { class: 'row', style: { justifyContent: 'space-between', flexWrap: 'nowrap' } }, h('div', { class: 'figure' }, String(d.water), h('small', {}, ` of ${d.goals.water}`)), h('div', { class: 'small muted' }, d.waterBehind ? `${plural(d.waterBehind, 'glass', 'glasses')} behind` : d.water >= d.goals.water ? 'Goal reached' : 'On track')), h('div', { class: 'cups', role: 'img', 'aria-label': `${d.water} of ${d.goals.water} glasses` }, Array.from({ length: Math.max(d.goals.water, Math.min(d.water, 20)) }, (_, i) => h('i', { class: i < d.water ? 'on' : null }))))) },
  habits: { name: 'Habits this week', w: 5, h: 4, quiet: true, part: (d) => [last(d, 7).map((x) => x.habits), d.habits.length], short: (d) => !d.things && noHabits(d), draw(d) { if (noHabits(d)) return [h('h2', {}, 'Habits, last 7 days'), d.habits.length ? nothing(d.habits.every((x) => x.run.unit === 'week') ? 'Yours count by the week, not by the day.' : 'Nothing was due yet.', goTo('Open Today', '#/life/today')) : nothing('Something small, often.', goTo('Add a habit', '#/life/today'))];
    const w = last(d, 7); const due = w.filter((x) => x.habits != null);
    return kpi('Habits, last 7 days', [`${Math.round((due.reduce((a, x) => a + x.habits, 0) / due.length) * 100)}`, h('small', {}, ' %')], 'of what was due', due.length >= NIGHTS ? weekSpark(w.map((x) => ({ label: `${nice(x.date)}: ${x.habits == null ? 'nothing due' : `${Math.round(x.habits * 100)} %`}`, value: x.habits })), 'Habits, last seven days') : h('p', { class: 'small muted soon' }, `Your week shows here. ${more(NIGHTS - due.length, 'day')}.`)); } },

  trend: { name: 'Over time', w: 13, h: 9, part: (d) => [d.history.days, d.date], short: noTrend,
    actions: (d) => (span(d) <= 30 ? null : segmented({ label: 'Time', options: [['30', '30 days'], ['90', '90 days'], ['365', 'A year']], value: String(days(d)), onChange: (v) => { write('home.days', v); dispatchEvent(new Event('home:trend')); } })),
    draw(d, keep) {
      if (noTrend(d)) return nothing(span(d) < WEEK ? `Your first week shows here. ${more(WEEK - span(d), 'day')}.` : 'Note a few more days and your line shows here.', goTo('Open Today', '#/life/today'));
      let kind = TRENDS[read('home.trend')] ? read('home.trend') : drawable(d);
      const box = h('div', { class: 'trend-box' }); const head = h('div', { class: 'trend-sum' });
      const paint = () => {
        const n = days(d); const T = TRENDS[kind]; const firstNoted = Object.keys(d.history.days).sort()[0] || d.date; const all = last(d, n).filter((x) => x.date >= firstNoted); let sum = 0;
        const data = all.filter((x) => T.sum || x[kind] != null).map((x) => ({ label: nice(x.date), value: T.sum ? (sum += x.done || 0) : T.of ? T.of(x[kind]) : x[kind] }));
        const avg = data.length ? data.reduce((a, x) => a + x.value, 0) / data.length : 0;
        const busy = all.filter((x) => x.done).length; const line = data.length >= WEEK && (!T.sum || busy >= NIGHTS); head.hidden = !data.length || (T.sum && !sum);
        head.replaceChildren(h('span', { class: 'figure' }, T.say(T.sum ? sum : T.of ? avg : Math.round(avg * 10) / 10)), h('span', { class: 'label' }, T.sum ? `added up over ${plural(data.length, 'day')}` : `on average, ${plural(data.length, 'day')} noted`));
        box.replaceChildren(line ? areaChart(data, { format: T.sum ? String : T.of ? (v) => String(Math.round(v * 10) / 10) : String, ariaLabel: `${T.name}. Arrow keys read a day.` }) : h('p', { class: 'muted chart-empty' }, T.sum ? `A line shows here after ${NIGHTS} days with something done. ${more(NIGHTS - busy, 'day')}.` : `A line shows here after ${WEEK} noted days. ${more(WEEK - data.length, 'day')}.`));
      };
      if (keep.off) removeEventListener('home:trend', keep.off); keep.off = () => box.isConnected && paint(); keep.stop = () => removeEventListener('home:trend', keep.off); addEventListener('home:trend', keep.off);
      paint();
      return h('div', { class: 'trend-card' }, h('div', { class: 'row', style: { justifyContent: 'space-between' } }, head, h('div', { class: 'row chips' }, Object.entries(TRENDS).map(([id, T]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(id === kind), onclick: (e) => { kind = id; write('home.trend', id); for (const c of e.currentTarget.parentElement.children) c.setAttribute('aria-pressed', String(c === e.currentTarget)); paint(); } }, T.name)))), box);
    } },
  week: { name: 'This week', w: 7, h: 9, part: (d) => [d.date, last(d, 14)], short: (d) => !weekDone(d, 0) && !weekDone(d, 7), actions: (d) => (weekDone(d, 0) || weekDone(d, 7) ? h('a', { class: 'btn small ghost', href: '#/life/plan?view=week' }, 'Open') : null), draw(d) {
    if (!weekDone(d, 0) && !weekDone(d, 7)) return nothing('What you finish shows here, day by day.', goTo('Plan the week', '#/life/plan?view=week'));
    const from = weekStart(d.date); const days = Array.from({ length: 7 }, (_, i) => { const date = addDays(from, i); return { date, ahead: date > d.date, ...d.history.days[date] }; }); const top = Math.max(1, ...days.map((x) => x.done || 0));
    const plans = days.reduce((a, x) => [a[0] + (x.plans?.[0] || 0), a[1] + (x.plans?.[1] || 0)], [0, 0]); const before = Array.from({ length: 7 }, (_, i) => d.history.days[addDays(from, i - 7)]?.done || 0).reduce((a, b) => a + b, 0); const now = days.reduce((a, x) => a + (x.done || 0), 0);
    return [h('div', { class: 'trend-sum' }, h('span', { class: 'figure' }, plural(now, 'thing')), h('span', { class: 'label' }, `done. ${plans[1] ? `${plans[0]} of ${plural(plans[1], 'plan')} kept. ` : ''}${before} last week`)),
      h('div', { class: 'week-bars' }, days.map((x) => h('button', { type: 'button', class: `lg-inset ${x.date === d.date ? 'today' : ''} ${x.ahead ? 'ahead' : ''}`, title: `${nice(x.date)}: ${x.ahead ? 'still to come' : `${x.done || 0} done`}`, onclick: act(() => showDay(x.date)) }, h('span', { class: 'figure' }, x.ahead ? '' : `${x.done || 0} `), h('i', { style: { height: `${((x.done || 0) / top) * 100}%` } }), h('span', { class: 'label' }, short(x.date)))))]; } },

  plan: { name: 'Today’s plan', w: 5, h: 9, min: 5, part: (d) => [d.plans, d.top], short: (d) => !d.plans.length && !d.top.some((t) => t.text), actions: (d) => iconButton('plus', 'New plan', () => planForm({ date: d.date })), draw: (d) => {
    const rows = [...d.top.filter((t) => t.text).map((t) => ({ t: t.text, at: String(t.slot), on: t.doneAt, set: (v) => life.top(d.date, t.slot, { done: v }) })), ...d.plans.map((p) => ({ t: p.title, at: p.time || '', on: p.doneAt, set: (v) => life.donePlan(p.id, p.date, v) }))];
    return rows.length ? h('div', { class: 'items' }, rows.map((r) => h('div', { class: `item ${r.on ? 'done' : ''}` }, checkCircle(`${r.t}, done`, r.on, act(r.set)), h('span', { class: 'figure when' }, r.at), h('span', { class: 'name' }, r.t)))) : nothing('Nothing planned yet.', goTo('Plan it in Today', '#/life/today')); } },
  score: { name: 'Forty score', w: 5, h: 9, min: 5, part: (d) => scoreOf(d), short: (d) => scoreOf(d).score === null, draw: (d) => scoreCard(scoreOf(d)) },
  streaks: { name: 'Habit by habit', w: 5, h: 9, part: (d) => d.habits, short: (d) => !d.habits.length, draw: (d) => (d.habits.length ? h('div', { class: 'habit-rows' }, h('div', { class: 'habit-row label', 'aria-hidden': 'true' }, h('span', {}), last(d, 7).map((x) => h('span', {}, short(x.date)[0]))),
    d.habits.map((x) => h('div', { class: 'habit-row', role: 'group', 'aria-label': `${x.name}: ${x.last7.filter(Boolean).length} of the last 7 days` }, h('a', { class: 'name', href: `#/life/habit/${x.id}` }, x.name), x.last7.map((on) => h('i', { class: on ? 'on' : null }))))) : nothing('No habits yet.', goTo('Add one in Today', '#/life/today'))) },
  goals: { name: 'Goals', w: 5, h: 9, part: (d) => [d.year, d.paths], short: (d) => !d.year.goals.length, actions: (d) => !d.year.goals.length ? null : h('a', { class: 'btn small ghost', href: '#/life/year' }, 'Year'), draw: (d) => (d.year.goals.length ? h('div', { class: 'goal-list' }, d.year.goals.map((g) => { const p = d.paths[g.id]; const at = g.done_at ? 1 : p?.share ?? 0;
    return h('a', { class: `goal-mini ${g.done_at ? 'done' : ''}`, href: `#/life/year/goal/${g.id}` }, h('span', { class: 'row', style: { justifyContent: 'space-between', flexWrap: 'nowrap' } }, h('b', {}, g.title), h('span', { class: 'figure' }, g.done_at || p?.total ? `${Math.round(at * 100)} %` : '')), h('span', { class: 'meter' }, h('div', { style: { width: `${at * 100}%` } })), h('span', { class: 'small muted' }, g.done_at ? 'Reached' : p?.total ? `${p.done} of ${plural(p.total, 'step')}` : 'No path yet. Split it into months')); })) : nothing('What do you want this year?', goTo('Set a goal', '#/life/year'))) },
  heat: { name: 'Last 20 weeks', w: 10, h: 6, part: (d) => [d.date, last(d, 146)], draw(d) { const from = addDays(weekStart(d.date), -19 * 7); const days = Array.from({ length: 140 }, (_, i) => addDays(from, i));
    return h('div', { class: 'heat heat-20', role: 'group', 'aria-label': 'The last 20 weeks' }, days.map((x) => { const n = d.history.days[x]?.done || 0; return h('button', { type: 'button', tabindex: x === d.date ? 0 : -1, class: `l${level(n)} ${x > d.date ? 'ahead' : ''} ${x === d.date ? 'today' : ''}`, title: `${nice(x)}: ${x > d.date ? 'still to come' : `${n} done`}`, 'aria-label': `${nice(x)}, ${n} done`, disabled: x > d.date, onclick: act(() => showDay(x)) }); })); } },
  affects: { name: 'What affects what', w: 20, h: 8, part: (d) => d.history.days, draw: (d) => affects(d.history.days) },
  focus: { name: 'Focus', w: 7, h: 9, part: (d) => [d.focus && { ...d.focus, ms: 0, at: 0 }, d.focus ? 0 : [d.plans, d.top, d.sent, d.list]], actions: () => h('a', { class: 'btn small ghost', href: '#/life/focus' }, 'Open'), draw(d, keep) { keep.run?.stop(); keep.stop = () => keep.run?.stop(); keep.run = d.focus ? runningCard(d.focus, { small: true }) : null; return keep.run ? keep.run.el : startForm(d, { few: 3 }); } },
  mood: { name: 'Mood', w: 5, h: 4, quiet: true, part: (d) => last(d, 14).map((x) => x.mood), short: (d) => !known(last(d, 14).map((x) => x.mood)).length, draw(d) { const m = last(d, 14).map((x) => x.mood ?? null); const got = known(m); if (!got.length) return [h('h2', {}, 'Mood, two weeks'), nothing('How are you today?', noteIt(d, 'Note it'))];
    return kpi('Mood, two weeks', (got.reduce((a, b) => a + b, 0) / got.length).toFixed(1), `of 5, from ${plural(got.length, 'day')}`, got.length >= NIGHTS ? spark(m, 'Mood, last 14 days') : null); } },
};
Object.assign(CARDS, {
  dates: { name: 'Coming up', w: 5, h: 5, part: (d) => d.dates, short: (d) => !d.dates.length, actions: (d) => (d.dates.length ? [h('button', { class: 'btn small ghost', type: 'button', onclick: () => datesSheet() }, 'All'), iconButton('plus', 'New date', () => dateForm(), { class: 'icon-btn mini' })] : null), draw: (d) => (d.dates.length ? dateRows(d.dates.slice(0, 8)) : nothing('Count down to birthdays, trips and deadlines.', h('button', { class: 'btn small', type: 'button', onclick: () => dateForm() }, 'Add a date'))) },
  three: { name: 'This week’s three', w: 5, h: 5, part: (d) => [d.three, weekStart(d.date)], draw: (d) => { const week = weekStart(d.date); return h('div', { class: 'top3 flat' }, d.three.map((t) => h('div', { class: `item ${t.doneAt ? 'done' : ''}` }, h('span', { class: 'figure' }, String(t.slot)),
    h('input', { type: 'text', class: 'plain', value: t.text, placeholder: ['The one that matters most', 'Then this', 'And this'][t.slot - 1], 'aria-label': `This week’s ${t.slot}`, maxlength: 200, 'data-keep': `week${t.slot}`, onchange: act((e) => life.weekThree(week, t.slot, { text: e.target.value })), onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } }), t.text ? checkCircle(`${t.text}, done`, t.doneAt, act((on) => life.weekThree(week, t.slot, { done: on }))) : null))); } },
  memory: { name: 'On this day', w: 10, h: 7, part: (d) => d.memories, short: (d) => !d.memories.length, draw: (d) => (d.memories.length ? h('div', { class: 'items memories' }, d.memories.map((m) => h('div', { class: 'memory' }, h('div', { class: 'label' }, `${m.when}, ${new Date(`${m.date}T12:00`).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}`), m.line ? h('p', {}, m.line) : null, m.note ? h('a', { href: `#/life/notes?id=${m.note.id}` }, icon('notes'), ' ', m.note.title || m.note.preview || 'Untitled') : null))) : nothing('Your daily lines and notes come back here after a month, half a year and every year.', noteIt(d, 'Write today’s line', 'line'))) },
  projects: { name: 'Projects', w: 10, h: 7, part: (d) => [d.projects, d.date], short: (d) => !d.projects.some((p) => !p.doneAt), actions: (d) => (d.projects.length ? h('a', { class: 'btn small ghost', href: '#/life/projects' }, 'Open') : null), draw: (d) => { const on = d.projects.filter((p) => !p.doneAt); return on.length ? h('div', { class: 'goal-list' }, on.slice(0, 8).map((p) => h('a', { class: 'goal-mini', href: `#/life/projects/${p.id}` }, h('span', { class: 'row', style: { justifyContent: 'space-between', flexWrap: 'nowrap' } }, h('b', {}, p.title), h('span', { class: 'small muted' }, dueText(p, d.date))), h('span', { class: 'meter' }, h('div', { style: { width: `${p.total ? (p.done / p.total) * 100 : 0}%` } })), h('span', { class: 'small muted' }, p.next ? `Next: ${p.next.title}` : p.total ? 'Every task is done' : 'No tasks yet')))) : nothing('One place for the tasks, notes and time of one thing.', goTo('Start a project', '#/life/projects')); } },
});
const FIRST = [['meds', 20, 4], ['sleep', 5, 4], ['water', 5, 4], ['trend', 10, 14], ['done', 5, 4], ['habits', 5, 4], ['three', 5, 5], ['score', 5, 10], ['dates', 5, 5], ['week', 10, 7], ['streaks', 5, 7], ['goals', 5, 7], ['projects', 10, 7], ['memory', 10, 7]].map(([id, w, x]) => ({ id, w, h: x }));

/** Someone who arranged Home gets the new cards once, after their own. What they hide stays hidden. */
async function offerNew() {
  if (state.settings.homeCards >= 27) return;
  const mine = state.settings.boards['life-home']; const add = ['dates', 'three', 'projects', 'memory'].filter((id) => !mine?.some((c) => c.id === id)).map((id) => FIRST.find((c) => c.id === id));
  state.settings = await window.api.setSettings({ homeCards: 27, ...(mine && { boards: { 'life-home': [...mine, ...add] } }) });
}

const hour = () => new Date().getHours();
/** Until it's done, the morning check-in stays one click away. */
function morningPill() { const b = pill('Morning check-in', () => { location.hash = '#/life/morning'; }, { cls: hour() < 12 ? 'now' : '' }); b.hidden = true; life.morningDue().then((on) => { b.hidden = !on; }).catch(() => {}); return b; }

function reviewPill() { const b = pill('Weekly review', () => { location.hash = '#/life/review'; }, { cls: 'now' }); b.hidden = true; return b; }

export async function renderHome(view) {
  await offerNew().catch(() => {});
  const med = medCard(null, { home: true }); let d = null; let gone = false;
  const board = makeBoard({ id: 'life-home', cards: { ...CARDS, meds: { name: 'Medicine', w: 20, h: 4, el: med.el, size: (c) => (c.w === 20 && med.el.dataset.n < 3 ? { w: 10 } : {}) } }, first: FIRST, surface: 'lg-card', least: 40 }); // one or two doses leave room for a card next to it
  const review = reviewPill(); const bar = h('div', { class: 'toolbar' }, morningPill(), review, pill('Plan tomorrow', act(() => closeOut()), { cls: hour() >= 17 ? 'now' : '' }), pill('Open Today', () => { location.hash = '#/life/today'; }), board.button); let glass = null;
  const title = h('div', {}); const asks = h('div', { class: 'asks' }); let asked = ''; const page = h('div', { class: 'life home' }, title, asks, board.el);
  view.append(page);
  async function draw() {
    const next = await life.home(); if (gone) return;
    const f = dateFacts(new Date()); const day = `${f.weekday}, ${f.day} ${f.month}`; const named = next.me.name; const say = `${f.hello.replace(/[.?]$/, '')}${named ? `, ${named}` : ''}${f.hello.slice(-1)}`;
    if (!d) { title.replaceChildren(pageHead(day, say, bar)); glass = floatGlass(bar); }
    const h1 = title.querySelector('h1'); if (h1.textContent !== day) h1.textContent = day; // past midnight
    const line = [say, whatChanged(next.history.days, next.date).text].filter(Boolean).join(' '); const sub = title.querySelector('.top p'); if (sub.textContent !== line) sub.textContent = line;
    const ask = JSON.stringify(next.newYear); if (ask !== asked) { asked = ask; asks.replaceChildren(...[newYearCard(next.newYear)].filter(Boolean)); }
    review.hidden = !next.review; d = next; board.update(d);
  }
  try { await draw(); } catch (err) { page.replaceChildren(h('h1', {}, 'Home'), h('p', { class: 'g-msg bad' }, String(err.message).replace(/^.*?Error: /, '')), med.el); } // medicine still works without life.db's other parts
  const redraw = () => { if (!gone) draw().catch((err) => console.error(err)); };
  const offs = [window.api.onLifeChanged(redraw), window.api.onMedsChanged(redraw)]; const timer = setInterval(redraw, 60 * 1000);
  return () => { gone = true; clearInterval(timer); med.stop(); board.stop(); glass?.destroy(); offs.forEach((x) => x()); };
}
