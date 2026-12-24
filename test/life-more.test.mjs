// 2.7: what changed, memories, dates, stuck things, the weekly review, one habit, a realistic day,
// your real calendar, and projects.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { whatChanged } from '../src/shared/what-changed.js';
import { learn, estimate, dayLoad, usualDay, timeLeft } from '../src/shared/realistic.js';
import { habitStats } from '../src/shared/habit-stats.js';
import { addDays, keyOf } from '../src/shared/recurrence.js';

const require = createRequire(import.meta.url);
const { LifeDb } = require('../src/main/life/db.js');
const { LifeSpace } = require('../src/main/life/space.js');
const { Calendars, address } = require('../src/main/life/calendars.js');
const { readIcs } = require('../src/main/life/ics.js');
const { exportLife, importLife } = require('../src/main/life/transfer.js');
const { Secrets } = require('../src/main/core/secrets.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'forty-'));
function make(t, start = '2026-12-22T10:00') { // a Tuesday
  const c = { t: new Date(start).getTime(), to(x) { this.t = new Date(x).getTime(); } }; const life = new LifeDb(tmp()); const s = new LifeSpace({ life, meds: null, now: () => c.t }); t.after(() => { s.focus.stop(); life.close(); }); return { c, s, life };
}
const T = '2026-12-22';

test('what changed: one sentence, the biggest two, and nothing at all without enough days', () => {
  const days = {}; const set = (from, n, x) => { for (let i = 0; i < n; i++) days[addDays(from, i)] = { done: 0, ...days[addDays(from, i)], ...x }; };
  assert.equal(whatChanged({}, T).text, ''); set(addDays(T, -6), 7, { sleep_min: 400 }); assert.equal(whatChanged(days, T).text, '', 'nothing to compare with');
  set(addDays(T, -34), 28, { sleep_min: 440 }); assert.equal(whatChanged(days, T).text, 'Over the last 7 days you slept 40 minutes less a night than in the weeks before.');
  set(addDays(T, -6), 7, { sleep_min: 435 }); assert.equal(whatChanged(days, T).text, 'Your last 7 days were much like the weeks before.');
  set(addDays(T, -6), 7, { sleep_min: 520, mood: 5 }); set(addDays(T, -34), 28, { mood: 3 }); assert.match(whatChanged(days, T).text, /slept 1 h 20 more a night and felt better than/);
  set(addDays(T, -35), 28, { done: 2 }); set(addDays(T, -7), 7, { done: 4 }); assert.ok(whatChanged(days, T).kinds.length <= 2);
});

test('a realistic day: its own time first, then your guesses as a whole, and unknown stays unknown', () => {
  const s = (title, planned_min, min) => ({ title, planned_min, ms: min * 60000 });
  const few = learn([s('Report', 30, 55), s('report ', 30, 65)]); assert.equal(few.ratio, null);
  assert.deepEqual(estimate({ title: 'REPORT', min: 30 }, few), { min: 60, how: 'same', n: 2 }); assert.deepEqual(estimate({ title: 'Mail', min: 30 }, few), { min: 30, how: 'plan' }); assert.deepEqual(estimate({ title: 'Mail' }, few), { min: null, how: null });
  const many = learn(Array.from({ length: 6 }, (_, i) => s(`t${i}`, 20, 30))); assert.equal(many.ratio, 1.5); assert.deepEqual(estimate({ title: 'Mail', min: 30 }, many), { min: 45, how: 'usual' });
  assert.deepEqual(estimate({ title: 'constructor', min: 10 }, few), { min: 10, how: 'plan' });
  const items = [{ title: 'a', min: 120 }, { title: 'b', min: 60 }, { title: 'c' }];
  assert.deepEqual(dayLoad({ items, learned: many, left: 240 }), { planned: 180, likely: 270, unknown: 1, left: 240, usual: null, why: 'time' });
  assert.equal(dayLoad({ items, learned: many, left: 600, usual: 200 }).why, 'usual'); assert.equal(dayLoad({ items, learned: many, left: 600, usual: 300 }).why, null); assert.equal(dayLoad({ items: [], learned: few, left: 0, done: 900, usual: 60 }).why, null, 'a finished day isn’t too full');
  assert.equal(usualDay([60, 60, 60]), null); assert.equal(usualDay([10, 20, 30, 40, 50, 60, 70, 80, 90, 500]), 80);
  assert.equal(timeLeft({ now: 20 * 60, wake: '07:00', bed: '23:00' }), 180); assert.equal(timeLeft({ now: 20 * 60, wake: '07:00', bed: '01:00' }), 300); assert.equal(timeLeft({ now: 23 * 60 + 30, wake: '07:00', bed: '23:00' }), 0);
  assert.equal(timeLeft({ now: 20 * 60, wake: '07:00', bed: '23:00', busy: [[1200, 1260], [1230, 1290], [600, 660]] }), 90, 'overlapping meetings count once');
});

test('a realistic day in the app: it learns from finished sessions and warns today', (t) => {
  const { c, s } = make(t, '2026-12-22T19:00');
  for (let i = 0; i < 2; i++) { s.focus.start({ title: 'Write report', plannedMin: 30 }); c.t += 80 * 60000; s.focus.finish({ done: true }); } s.touch(); c.to('2026-12-22T21:00');
  s.addPlan({ title: 'Write report', date: T, durationMin: 60 }); s.addPlan({ title: 'Mail', date: T, durationMin: 50 }); const w = s.week('2026-12-21').load; assert.equal(w[T].likely, 130); assert.equal(w[T].left, 120); assert.equal(w[T].why, 'time'); assert.equal(w['2026-12-21'], undefined, 'a day that’s over isn’t judged'); assert.equal(w['2026-12-24'].why, null);
  s.calendars = { between: (a, b) => (a <= T && b >= T ? [{ date: T, time: '21:00', durationMin: 60, busy: true, allDay: false, title: 'Call' }, { date: T, time: null, allDay: true, busy: true, title: 'Trip' }] : []) }; assert.equal(s.today().load.left, 60);
});

test('on this day: lines and notes from a month, six months and years ago', (t) => {
  const { c, s } = make(t); s.day.setLine('2025-12-22', 'Snow.'); s.day.setLine('2026-11-22', 'Quiet.'); s.day.setLine('2026-11-23', 'Not this one.'); c.to('2024-12-22T09:00'); s.notes.create({ title: 'Idea', body: 'A boat' }); s.notes.create({ title: 'Empty', body: ' ' }); c.to('2026-12-22T10:00');
  assert.deepEqual(s.memories().map((x) => [x.when, x.line, x.note?.title]), [['A month ago', 'Quiet.', undefined], ['A year ago', 'Snow.', undefined], ['2 years ago', '', 'Idea']]);
  s.day.setLine('2026-02-28', 'Short month.'); assert.equal(s.memories('2026-03-31')[0].line, 'Short month.'); assert.deepEqual(s.memories('2031-05-05'), []);
});

test('dates that matter: countdowns, birthdays with an age, one reminder even if the PC started late', (t) => {
  const { c, s } = make(t, '2026-12-22T14:30'); const b = s.dates.add({ title: 'Robin', kind: 'birthday', date: '1990-12-25', yearly: true, remindDays: 7 }); s.dates.add({ title: 'Passport', kind: 'renewal', date: '2027-01-10', remindDays: 3 }); s.dates.add({ title: 'Old trip', kind: 'trip', date: '2026-10-01' }); s.dates.add({ title: 'Leap', kind: 'birthday', date: '2024-02-29', yearly: true });
  const list = s.dates.list(T); assert.deepEqual(list.map((x) => [x.title, x.days, x.turns]), [['Robin', 3, 36], ['Passport', 19, null], ['Leap', 68, 3], ['Old trip', -82, null]]);
  const quiet = { quietStart: '22:00', quietEnd: '07:00' }; assert.deepEqual(s.tick(quiet).map((x) => x.title), ['Robin, in 3 days']); c.t += 3600000; assert.deepEqual(s.tick(quiet), [], 'once'); assert.equal(s.waiting().length, 1); s.dateSeen(s.waiting()[0].done[1]); assert.equal(s.waiting().length, 0);
  c.to('2026-12-24T09:05'); assert.deepEqual(s.tick(quiet), []); c.to('2026-12-25T09:01'); assert.deepEqual(s.tick(quiet).map((x) => x.title), ['Today: Robin']);
  assert.deepEqual(s.calendar('2026-12').dates, { '2026-12-25': [{ id: b, title: 'Robin', kind: 'birthday' }] }); assert.throws(() => s.dates.add({ title: 'x', date: '2026-02-30' }), /date/); assert.throws(() => s.dates.add({ title: ' ', date: T }), /What/);
  const r = s.dates.remove(b); assert.equal(s.dates.list(T).length, 3); s.dates.restore(r); assert.equal(s.dates.list(T)[0].id, s.dates.list(T).find((x) => x.title === 'Robin').id);
});

test('stuck things: any move to a later day counts, and small enough to start keeps the whole if you want', (t) => {
  const { c, s } = make(t); const id = s.addPlan({ title: 'Tax return', date: T, durationMin: 120 }); s.plans.edit(id, T, { date: '2026-12-23' }, 'all'); c.to('2026-12-23T10:00'); s.plans.postpone(id, '2026-12-23', '2026-12-24'); c.to('2026-12-24T10:00'); assert.equal(s.today().stuck.length, 0); s.plans.edit(id, '2026-12-24', { date: '2026-12-26' }, 'all'); c.to('2026-12-26T10:00');
  assert.equal(s.today().stuck[0].n, 3); s.smaller({ kind: 'plan', id, date: '2026-12-26', title: 'Open the folder', keep: true }); const d = s.today(); assert.deepEqual(d.plans.map((p) => [p.title, p.durationMin, p.postponed]), [['Open the folder', 15, 0]]); assert.deepEqual(d.list.map((x) => x.text), ['Tax return']); assert.equal(d.stuck.length, 0);
  const far = s.addPlan({ title: 'Later', date: '2027-02-01' }); s.plans.edit(far, '2027-02-01', { date: '2027-02-02' }, 'all'); assert.equal(s.plans.between('2027-02-02', '2027-02-02')[0].postponed, 0, 'arranging the future isn’t putting off');
  const x = d.list[0].id; s.smaller({ kind: 'list', id: x, title: 'Find the papers' }); assert.equal(s.today().sent[0].text, 'Find the papers'); assert.throws(() => s.smaller({ kind: 'list', id: x, title: '' }), /small step/);
});

test('weekly review: due on its day, about the right week, and it moves what slipped', (t) => {
  const { c, s } = make(t, '2026-12-27T17:00'); assert.equal(s.today().review, null, 'nothing to look back on'); const id = s.addPlan({ title: 'Fix bike', date: '2026-12-24' }); s.addPlan({ title: 'Run', date: '2026-12-25' }); const run = s.plans.between('2026-12-25', '2026-12-25')[0]; s.plans.setDone(run.id, run.date); s.touch();
  assert.equal(s.today().review, '2026-12-21'); assert.equal(s.tick({}).some((x) => /weekly review/i.test(x.title)), false); c.to('2026-12-27T21:30'); assert.ok(s.tick({}).some((x) => x.title === 'Your weekly review'));
  const p = s.reviews.page('2026-12-21', '2026-12-27'); assert.deepEqual(p.finished, ['Run']); assert.deepEqual(p.open.map((x) => x.title), ['Fix bike']);
  s.reviews.save({ week: '2026-12-21', well: 'Ran.', slipped: 'Bike', three: ['Bike', '', 'Call mum'], open: [{ id, date: '2026-12-24', what: 'week' }] }); s.touch(); assert.equal(s.today().review, null); assert.equal(s.plans.between('2026-12-28', '2026-12-28')[0].title, 'Fix bike');
  c.to('2026-12-29T10:00'); s.touch(); assert.deepEqual(s.today().three.map((x) => x.text), ['Bike', '', 'Call mum']); s.reviews.setThree('2026-12-28', 1, { done: true }); assert.ok(s.reviews.three('2026-12-28')[0].doneAt); s.reviews.setThree('2026-12-28', 1, { text: 'Boat' }); assert.equal(s.reviews.three('2026-12-28')[0].doneAt, null);
  assert.equal(s.reviews.weekFor('2026-12-29'), '2026-12-21', 'on Tuesday it’s still about last week'); assert.equal(s.reviews.weekFor('2026-12-31'), '2026-12-28'); s.setMe({ reviewDay: null }); assert.equal(s.today().review, null); assert.throws(() => s.reviews.save({ week: '2026-12-22' }), /week/);
});

test('one habit: best run, best weekday, usual gap, and small days count', (t) => {
  const today = '2026-12-31'; const start = '2026-12-01'; const done = Array.from({ length: 31 }, (_, i) => addDays(start, i)).filter((d) => ![0, 6].includes((new Date(`${d}T12:00Z`)).getUTCDay()));
  const r = habitStats({ rule: { freq: 'daily', every: 1 }, start, done, small: ['2026-12-02', '2026-12-05'], today }); assert.equal(r.best, 5); assert.equal(r.gap, 2); assert.equal(r.longest, 2); assert.equal(r.small, 1, 'only days it was done'); assert.ok([1, 2, 3, 4, 5].includes(r.bestDay)); assert.ok([0, 6].includes(r.worstDay)); assert.equal(r.total, 23);
  const few = habitStats({ rule: { freq: 'daily', every: 1 }, start: '2026-12-28', done: ['2026-12-28'], today }); assert.equal(few.bestDay, null); assert.equal(few.gap, null);
  const w = habitStats({ rule: { freq: 'times', times: 2 }, start: '2026-12-07', done: ['2026-12-07', '2026-12-08', '2026-12-14', '2026-12-20', '2026-12-21'], today: '2026-12-22' }); assert.equal(w.best, 2); assert.equal(w.unit, 'week'); assert.equal(w.share, 1);
  const { s } = make(t); const id = s.addHabit({ name: 'Read', rule: { freq: 'daily' }, small: 'One page' }); s.day.setHabit(id, T, true, true); let h = s.today().habits[0]; assert.ok(h.done && h.didSmall && h.run.n === 1); s.day.setHabit(id, T, true); h = s.today().habits[0]; assert.ok(h.done && !h.didSmall, 'the whole thing after all'); s.day.setHabit(id, T, false); assert.equal(s.day.habitPage(id).smallDays.length, 0); assert.equal(s.day.habitPage(id).small, 'One page'); assert.throws(() => s.day.habitPage('x'), /isn’t here/);
});

test('projects: a task on a day ticks both ways, even after the plan moved, and time adds up', (t) => {
  const { c, s } = make(t); const p = s.projects.create({ title: 'Garden shed', why: 'Room for the bikes', due: '2027-03-01' }); const a = s.projects.addTask(p, 'Measure'); const b = s.projects.addTask(p, 'Buy wood'); const plan = s.projects.scheduleTask(a, T);
  assert.equal(s.today().plans[0].title, 'Measure'); assert.deepEqual(s.today().byPlan[plan], { id: p, title: 'Garden shed' }); s.plans.edit(plan, T, { date: '2026-12-23' }, 'all'); s.plans.setDone(plan, '2026-12-23'); assert.ok(s.projects.tasks(p)[0].done); s.projects.editTask(a, { done: false }); assert.equal(s.projects.tasks(p)[0].done, false); assert.equal(s.projects.scheduleTask(a, '2026-12-24'), plan, 'the same plan moves'); assert.equal(s.projects.tasks(p)[0].planned, '2026-12-24');
  s.focus.start({ title: 'Buy wood', kind: 'task', refId: b, plannedMin: 25 }); c.t += 30 * 60000; s.focus.finish({ done: true }); s.focus.start({ title: 'Garden shed', kind: 'project', refId: p }); c.t += 10 * 60000; s.focus.finish(); s.focus.start({ title: 'Measure', kind: 'plan', refId: plan, refDate: '2026-12-24' }); c.t += 5 * 60000; s.focus.finish();
  const g = s.projects.get(p, T); assert.equal(g.minutes, 45); assert.equal(g.done, 1); assert.equal(g.days.at(-1).min, 45); s.projects.editTask(a, { first: true }); const m = s.maps.forProject(p); assert.equal(m.nodes[0].text, 'Garden shed'); s.projects.edit(p, { title: 'Shed' }); assert.equal(s.maps.forProject(p).nodes[0].text, 'Shed'); assert.equal(s.maps.forYear(2026).project, null);
  const n = s.notes.create({ title: 'Prices', link: { kind: 'project', id: p } }); assert.equal(s.projects.get(p, T).notes[0].title, 'Prices'); assert.equal(s.notes.get(n).links[0].href, `#/life/projects/${p}`); assert.deepEqual(s.find('shed').map((x) => x.kind), ['Project']); assert.ok(s.find('measure').some((x) => x.kind === 'Task, Shed'));
  const r = s.projects.removeTask(b); assert.equal(s.projects.tasks(p).length, 1); s.projects.restoreTask(r); assert.equal(s.projects.tasks(p).length, 2); s.projects.remove(p); assert.equal(s.projects.list(T).length, 0); assert.throws(() => s.projects.get(p, T), /isn’t here/); s.projects.restore(p); assert.equal(s.projects.list(T)[0].total, 2);
});

test('goals: a step whose plan moved to another day still finishes', (t) => {
  const { s } = make(t); const g = s.day.saveGoal(2026, { title: 'Write' }); const st = s.goals.add(g, { title: 'Outline', period: '2026-12' }); const p = s.goals.schedule(st, T); s.plans.postpone(p, T, '2026-12-23'); s.plans.setDone(p, '2026-12-23'); assert.ok(s.goals.steps(g)[0].done); assert.equal(s.goals.steps(g)[0].planned, '2026-12-23');
});

test('everything new survives an export and import', (t) => {
  const { s, life } = make(t); const p = s.projects.create({ title: 'Shed' }); s.projects.addTask(p, 'Measure'); s.maps.forProject(p); s.dates.add({ title: 'Trip', date: '2027-01-02' }); s.reviews.setThree('2026-12-21', 1, { text: 'One' }); s.reviews.save({ week: '2026-12-14', well: 'x' }); const h = s.addHabit({ name: 'Read', small: 'A page' }); s.day.setHabit(h, T, true, true);
  const file = path.join(tmp(), 'life.db'); const out = exportLife(life.db); importLife(out, file); const b = new LifeDb(path.dirname(file)); assert.deepEqual(exportLife(b.db).tables, out.tables); b.close();
});

const wrap = (...ev) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'X-WR-CALNAME:Work\\, mostly', ...ev.flatMap((e) => ['BEGIN:VEVENT', ...e, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
const local = (iso) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

test('calendar files: repeats, exceptions, all-day, over midnight, zones, and no private details', async () => {
  const ics = wrap(['UID:a', 'DTSTART:20261221T090000Z', 'DTEND:20261221T093000Z', 'RRULE:FREQ=DAILY;COUNT=6', 'EXDATE:20261223T090000Z', 'SUMMARY:Stand-', ' up', 'DESCRIPTION:secret link https://x', 'ATTENDEE:mailto:someone@example.com', 'BEGIN:VALARM', 'TRIGGER:-PT5M', 'DESCRIPTION:x', 'END:VALARM'], ['UID:a', 'RECURRENCE-ID:20261224T090000Z', 'DTSTART:20261224T110000Z', 'DTEND:20261224T113000Z', 'SUMMARY:Stand-up\\, later'],
    ['UID:b', 'DTSTART;VALUE=DATE:20261224', 'DTEND;VALUE=DATE:20261227', 'SUMMARY:Holiday', 'TRANSP:TRANSPARENT'], ['UID:c', 'DTSTART:20261222T233000', 'DTEND:20261223T010000', 'SUMMARY:Night train'], ['UID:d', 'DTSTART;TZID=America/New_York:20261222T100000', 'DURATION:PT1H', 'SUMMARY:New York', 'LOCATION:Room 4'], ['UID:e', 'DTSTART:20261222T120000Z', 'STATUS:CANCELLED', 'SUMMARY:Gone'], ['UID:f', 'DTSTART:nonsense', 'SUMMARY:Broken'], ['UID:g', 'DTSTART:20100101T100000Z', 'DTEND:20100101T110000Z', 'SUMMARY:Long ago'],
    ['UID:h', 'DTSTART:20150105T100000', 'DTEND:20150105T110000', 'RRULE:FREQ=WEEKLY;BYDAY=TU', 'SUMMARY:Every Tuesday']);
  const r = await readIcs(ics, '2026-12-21', '2026-12-27'); assert.equal(r.name, 'Work, mostly'); const of = (x) => r.events.filter((e) => e.title === x);
  assert.deepEqual(of('Stand-up').map((e) => e.date), ['21', '22', '25', '26'].map((x) => keyOf(new Date(`2026-12-${x}T09:00Z`))).filter((x) => x >= '2026-12-21'));
  assert.equal(of('Stand-up')[0].time, local('2026-12-21T09:00Z')); assert.equal(of('Stand-up, later')[0].time, local('2026-12-24T11:00Z')); assert.deepEqual(of('Holiday').map((e) => [e.date.slice(8), e.allDay, e.busy]), [['24', true, false], ['25', true, false], ['26', true, false]]);
  assert.deepEqual(of('Night train').map((e) => [e.date.slice(8), e.time, e.durationMin]), [['22', '23:30', 30], ['23', '00:00', 60]]); assert.deepEqual([of('New York')[0].time, of('New York')[0].durationMin, of('New York')[0].where], [local('2026-12-22T15:00Z'), 60, 'Room 4']); assert.equal(of('Gone').length + of('Broken').length + of('Long ago').length, 0); assert.deepEqual(of('Every Tuesday').map((e) => [e.date, e.time]), [['2026-12-22', '10:00']]);
  assert.doesNotMatch(JSON.stringify(r), /secret|someone@/); await assert.rejects(readIcs('<html>', '2026-01-01', '2026-01-02'), /doesn’t lead to a calendar/);
});

test('calendar files: ten years of a busy calendar are read quickly', async () => {
  const many = Array.from({ length: 8000 }, (_, i) => [`UID:${i}`, `DTSTART:${addDays('2016-01-01', i % 3900).replaceAll('-', '')}T100000Z`, 'DURATION:PT1H', 'SUMMARY:x']); const daily = Array.from({ length: 20 }, (_, i) => [`UID:r${i}`, 'DTSTART:20160101T100000Z', 'DURATION:PT1H', 'RRULE:FREQ=DAILY', 'SUMMARY:y']);
  const t0 = performance.now(); const r = await readIcs(wrap(...many, ...daily), '2026-10-23', '2027-12-27'); assert.ok(r.events.length > 100); assert.ok(performance.now() - t0 < 6000, `${Math.round(performance.now() - t0)} ms`);
});

test('your real calendar: the link stays secret, mistakes are explained, and what it knew stays', async () => {
  assert.equal(address('webcal://example.com/a.ics'), 'https://example.com/a.ics'); assert.throws(() => address('http://example.com/a.ics'), /https/); assert.throws(() => address('hello'), /whole link/); assert.throws(() => address('https://calendar.google.com/calendar/u/0/r'), /Secret address/);
  const safe = { isEncryptionAvailable: () => true, encryptString: (x) => Buffer.from(x).reverse(), decryptString: (b) => Buffer.from(b).reverse().toString() }; const dir = tmp(); const secrets = new Secrets(dir, safe); let kept = null; const asked = []; let answer = { status: 200, body: wrap(['UID:a', 'DTSTART;VALUE=DATE:20261224', 'SUMMARY:Holiday']) }; let why = null; const c = { t: new Date('2026-12-22T10:00').getTime() };
  const make2 = () => new Calendars({ load: () => kept && JSON.parse(kept), save: (d) => { kept = JSON.stringify(d); }, secrets, allowed: () => why, now: () => c.t, fetch: async (url, o) => { asked.push([url, o.headers]); if (!answer) throw new Error(`net::ERR ${url}`); return { status: answer.status, ok: answer.status === 200, headers: new Headers({ etag: '"1"' }), text: async () => answer.body }; } });
  const cal = make2(); const link = 'https://calendar.example.com/private-abc123/basic.ics'; why = 'Offline mode is on in Settings.'; await assert.rejects(cal.add(link), /Offline/); assert.equal(asked.length, 0); why = null;
  const st = await cal.add(link); assert.equal(st.calendars[0].name, 'Work, mostly'); assert.equal(cal.between('2026-12-24', '2026-12-24')[0].title, 'Holiday'); assert.doesNotMatch(kept + JSON.stringify(st) + fs.readFileSync(path.join(dir, 'secrets.bin'), 'utf8'), /abc123/); await assert.rejects(cal.add(link), /already/);
  const id = st.calendars[0].id; cal.tick(); assert.equal(asked.length, 1, 'fetched a minute ago'); answer = { status: 304 }; c.t += 3600000; await cal.refresh(id); assert.equal(asked.at(-1)[1]['If-None-Match'], '"1"'); assert.equal(cal.status().calendars[0].at, c.t);
  answer = null; await cal.refresh(id); assert.match(cal.status().calendars[0].error, /can’t be reached/); assert.doesNotMatch(JSON.stringify(cal.status()), /abc123/); answer = { status: 404 }; await cal.refresh(id); assert.match(cal.status().calendars[0].error, /new one/); assert.equal(make2().between('2026-12-24', '2026-12-24').length, 1, 'still there after a restart');
  cal.edit(id, { on: false }); assert.equal(cal.between('2026-12-24', '2026-12-24').length, 0); cal.remove(id); assert.equal(secrets.get('calendars'), null); assert.deepEqual(JSON.parse(kept).calendars, []);
});
