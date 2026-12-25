// One habit: how it's really going, and a smaller version for the days that are hard.
import { h, fill, plural } from '../ui/dom.js';
import { pill, nothing } from '../ui/kit.js';
import { pageHead } from '../ui/board.js';
import { daysOff } from './off.js';
import { act, habitForm, nice, reason } from './forms.js';
import { addDays, weekStart, describeRule } from '../../shared/recurrence.js';
import { ENOUGH } from '../../shared/habit-stats.js';

const life = window.api.life;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pct = (x) => `${Math.round(x * 100)} %`;
const fact = (name, value, sub) => h('div', { class: 'stat-tile lg-inset' }, h('div', { class: 'label' }, name), value === null ? null : h('div', { class: 'figure' }, value), h('div', { class: 'small muted' }, sub));

export async function renderHabit(view, params) {
  const id = params.id; const page = h('div', { class: 'life habit-page' }); view.append(page); let gone = false; let sig = '';
  function paint(d) {
    const s = d.stats; const few = s.due < ENOUGH; const toGo = plural(ENOUGH - s.due, 'day'); const times = d.rule.freq === 'times'; const done = new Set(d.days); const small = new Set(d.smallDays); const off = new Set(d.offDays);
    const from = addDays(weekStart(d.today), -19 * 7); const days = Array.from({ length: 140 }, (_, i) => addDays(from, i));
    const set = (on, less) => act(() => life.habit(id, d.today, on, less ? 'small' : undefined));
    fill(page, h('a', { class: 'back small', href: '#/life/today' }, '← Today'),
      pageHead(d.name, `${describeRule(d.rule, d.start)}, since ${nice(d.start)}.${d.archived ? ' Removed; its history is kept.' : ''}`, d.archived ? null : [pill(d.done ? 'Not done today' : 'Done today', set(!d.done, false)), pill('Days off', act(() => daysOff(d.today))), pill('Change', () => habitForm({ ...d }, d.today))]),
      h('section', { class: 'lg-card' }, h('h2', {}, 'In short'), h('div', { class: 'stat-tiles wide' }, fact('Now', s.total ? plural(d.run.n, d.run.unit) : null, s.total ? 'in a row' : 'not done yet'), fact('Best', s.best ? plural(s.best, s.unit) : null, s.best ? 'in a row' : 'still to come'), fact('Last 30 days', s.month === null ? null : pct(s.month), s.month === null ? 'nothing due yet' : 'of what was due'), fact('In all', String(s.total), s.small ? `times, ${s.small} of them the smaller version` : s.total === 1 ? 'time' : 'times'),
        times ? null : fact('Usual gap', few || s.gap === null ? null : plural(s.gap, 'miss', 'misses'), few ? `shows here in ${toGo}` : s.gap === null ? (s.longest ? `one so far: ${plural(s.longest, 'miss', 'misses')}` : 'none yet') : `in a row; the longest was ${s.longest}`), times ? null : fact('Best day', few || s.bestDay === null ? null : WEEKDAYS[s.bestDay].slice(0, 3), few ? `shows here in ${toGo}` : s.bestDay === null ? 'every day is about the same' : s.worstDay === null ? '' : `hardest on ${WEEKDAYS[s.worstDay]}s`))),
      h('section', { class: 'lg-card' }, h('h2', {}, 'The last 20 weeks'), h('div', { class: 'heat heat-20', role: 'img', 'aria-label': `${d.days.filter((x) => x >= from).length} times in the last 20 weeks` }, days.map((x) => h('i', { class: `${done.has(x) ? (small.has(x) ? 'l2' : 'l4') : off.has(x) ? 'l0 off' : 'l0'} ${x > d.today ? 'ahead' : ''} ${x === d.today ? 'today' : ''}`, title: `${nice(x)}: ${x > d.today ? 'still to come' : done.has(x) ? (small.has(x) ? 'the smaller version' : 'done') : off.has(x) ? 'day off' : 'not done'}` }))), d.smallDays.length ? h('p', { class: 'small muted', style: { margin: '10px 0 0' } }, 'Paler squares are days with the smaller version.') : null, d.offDays.some((x) => x >= from && x <= d.today && !done.has(x)) ? h('p', { class: 'small muted', style: { margin: '6px 0 0' } }, 'Dashed squares are days off. They don’t count against you.') : null),
      h('section', { class: 'lg-card' }, h('h2', {}, 'By day of the week'), times ? h('p', { class: 'muted small' }, 'You do this on any day, so no day is better or worse.') : few ? nothing(`Shows here after ${plural(ENOUGH, 'day')} it was due. ${toGo} to go.`) : s.by.filter((x) => x.due).map((x) => h('div', { class: 'bucket' }, h('div', { class: 'row' }, h('span', { class: 'grow small' }, WEEKDAYS[x.day]), h('span', { class: 'figure' }, pct(x.did / x.due)), h('span', { class: 'label' }, `${x.did}/${x.due}`)), h('div', { class: 'meter' }, h('div', { style: { width: `${(x.did / x.due) * 100}%` } }))))),
      d.archived ? null : h('section', { class: 'lg-card' }, h('h2', {}, 'For the hard days'), d.small ? [h('p', { style: { margin: '0 0 10px' } }, h('b', {}, d.small)), h('div', { class: 'row' }, small.has(d.today) ? h('span', { class: 'label' }, 'Done today. It keeps your run going.') : d.done ? h('span', { class: 'small muted' }, 'You did the whole thing today.') : pill('Did the smaller version', set(true, true)), pill('Change it', () => habitForm({ ...d }, d.today), { cls: 'ghost' }))]
        : nothing('What’s the least that still counts? One page, two minutes, the shoes on. It keeps your run going.', h('button', { class: 'btn small', type: 'button', onclick: () => habitForm({ ...d, askSmall: true }, d.today) }, 'Set a smaller version'))));
  }
  async function draw() {
    let d; try { d = await life.habitPage(id); } catch (err) { if (!gone) fill(page, h('section', { class: 'lg-card' }, nothing(reason(err), h('a', { class: 'btn', href: '#/life/today' }, 'Back to Today')))); return; }
    if (gone) return; const now = JSON.stringify(d); if (now === sig) return; sig = now;
    const label = page.contains(document.activeElement) ? document.activeElement.textContent : null; paint(d); if (label) [...page.querySelectorAll('button')].find((b) => b.textContent === label)?.focus({ preventScroll: true });
  }
  await draw(); const off = window.api.onLifeChanged(() => draw().catch(() => {}));
  return () => { gone = true; off(); };
}
