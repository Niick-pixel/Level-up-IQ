// Plans, the things of a day, reminders and "Never stop".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import lifeDb from '../src/main/life/db.js';
import spaceModule from '../src/main/life/space.js';
import medsModule from '../src/main/life/meds.js';
import nags from '../src/main/life/nags.js';
import engine from '../src/main/core/alarms/engine.js';

const T = (d, h = 0, m = 0) => new Date(2026, 5, d, h, m).getTime(); // 10 June 2026 is a Wednesday
const D = (d) => `2026-06-${String(d).padStart(2, '0')}`;
function space(t, start = T(10, 9)) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-life-'));
  const life = new lifeDb.LifeDb(dir); t.after(() => life.close());
  const clock = { t: start }; const now = () => clock.t;
  const meds = new medsModule.Meds({ getLife: () => life, dir, now });
  return Object.assign(new spaceModule.LifeSpace({ life, meds, now }), { clock });
}
const week = (s, a = 8, b = 14) => s.plans.between(D(a), D(b)).map((p) => `${p.on.slice(8)} ${p.time || '--'} ${p.title}${p.doneAt ? ' ✓' : ''}`);
const wk = (...days) => ({ freq: 'weekly', every: 1, days });

test('plans: once, repeating, done, and delete', (t) => {
  const s = space(t);
  const a = s.addPlan({ title: 'Dentist', date: D(11), time: '15:00', durationMin: 45 });
  const g = s.addPlan({ title: 'Gym', date: D(8), time: '07:00', rule: wk(1, 3, 5) });
  s.plans.setDone(g, D(8));
  assert.deepEqual(week(s), ['08 07:00 Gym ✓', '10 07:00 Gym', '11 15:00 Dentist', '12 07:00 Gym']);
  s.plans.remove(a, D(11)); s.plans.remove(g, D(10), 'one');
  assert.deepEqual(week(s), ['08 07:00 Gym ✓', '12 07:00 Gym']);
  s.plans.remove(g, D(12), 'following');
  assert.deepEqual(week(s, 8, 30), ['08 07:00 Gym ✓']);
  s.plans.undo(); s.plans.undo(); s.plans.undo();
  assert.deepEqual(week(s), ['08 07:00 Gym ✓', '10 07:00 Gym', '11 15:00 Dentist', '12 07:00 Gym']);
  assert.throws(() => s.addPlan({ title: ' ', date: D(1) }), /What is it/);
  assert.throws(() => s.addPlan({ title: 'x', date: '2026-02-31' }), /date/);
  assert.throws(() => s.addPlan({ title: 'x', date: D(1), annoy: 'nag' }), /time first/);
});

test('moving one, this and following, or all of a repeating plan; and undo gives it back', (t) => {
  const s = space(t);
  const g = s.addPlan({ title: 'Gym', date: D(1), time: '07:00', durationMin: 60, rule: wk(1, 3, 5) });
  s.plans.setDone(g, D(3));
  const before = week(s, 1, 21);
  s.editPlan(g, D(10), { date: D(11), time: '18:00' }, 'one');
  assert.deepEqual(week(s), ['08 07:00 Gym', '11 18:00 Gym', '12 07:00 Gym']);
  assert.deepEqual(s.plans.between(D(11), D(11)).map((p) => [p.date, p.durationMin, p.moved]), [[D(10), 60, true]], 'known by its original date');
  s.editPlan(g, D(10), { durationMin: 90 }, 'one'); // a second change keeps the first
  assert.deepEqual(s.plans.between(D(11), D(11)).map((p) => [p.time, p.durationMin]), [['18:00', 90]]);
  s.plans.undo(); s.plans.undo();
  assert.deepEqual(week(s, 1, 21), before);

  s.editPlan(g, D(10), { date: D(11), time: '08:00' }, 'following');
  assert.deepEqual(week(s, 1, 14), ['01 07:00 Gym', '03 07:00 Gym ✓', '05 07:00 Gym', '08 07:00 Gym', '11 08:00 Gym', '13 08:00 Gym']);
  s.plans.undo();
  s.editPlan(g, D(10), { date: D(9), time: '06:30' }, 'all');
  assert.deepEqual(week(s, 1, 12), ['02 06:30 Gym ✓', '04 06:30 Gym', '07 06:30 Gym', '09 06:30 Gym', '11 06:30 Gym']);
  s.plans.undo();
  assert.deepEqual(week(s, 1, 21), before);

  const one = s.editPlan(g, D(12), { title: 'Swim' }, 'one');
  assert.notEqual(one, g);
  assert.deepEqual(week(s), ['08 07:00 Gym', '10 07:00 Gym', '12 07:00 Swim']);
  s.plans.undo();
  assert.deepEqual(week(s, 1, 21), before);
});

test('a day moved out of the week it belongs to shows where it went', (t) => {
  const s = space(t);
  const g = s.addPlan({ title: 'Call', date: D(5), time: '10:00', rule: wk(5) });
  s.editPlan(g, D(12), { date: D(15) }, 'one');
  assert.deepEqual([week(s), week(s, 15, 21)], [[], ['15 10:00 Call', '19 10:00 Call']]);
});

test('Undo in a message takes back that change and no other', (t) => {
  const s = space(t); const at = (id) => week(s, 1, 21).find((x) => x.includes(id));
  const a = s.addPlan({ title: 'Aaa', date: D(8), time: '10:00' }); const b = s.addPlan({ title: 'Bbb', date: D(9), time: '10:00' });
  s.editPlan(a, D(8), { date: D(10) }); const n = s.plans.last(); s.editPlan(b, D(9), { time: '12:00' });
  s.plans.undo(n); assert.deepEqual([at('Aaa'), at('Bbb')], ['08 10:00 Aaa', '09 12:00 Bbb'], 'the newer change stays');
  assert.throws(() => s.plans.undo(n), /already/);
  s.editPlan(a, D(8), { time: '11:00' }); const m = s.plans.last(); s.editPlan(a, D(8), { title: 'Aaa long' });
  assert.throws(() => s.plans.undo(m), /changed since/); assert.equal(at('Aaa'), '08 11:00 Aaa long');
  // an answered alarm isn't a step, and going back a step keeps the answer
  s.plans.setDone(a, D(8), true, { silent: true }); assert.equal(s.plans.undo(), 'change');
  assert.equal(at('Aaa'), '08 11:00 Aaa ✓');
});

test('"Plan tomorrow" keeps the three you had, and knows which day tomorrow is after midnight', (t) => {
  const s = space(t, T(10, 21)); s.day.setTop(D(11), 1, { text: 'Write' }); s.day.setTop(D(11), 2, { text: 'Call' }); s.day.setTop(D(11), 1, { done: true });
  const p = s.closePage(); assert.deepEqual([p.date, p.to, p.top], [D(10), D(11), ['Write', 'Call', '']]);
  s.closeOut({ date: p.date, top: [null, '', 'Rest'] });
  assert.deepEqual(s.day.topThree(D(11)).map((x) => [x.text, Boolean(x.doneAt)]), [['Write', true], ['', false], ['Rest', false]]);
  s.clock.t = T(11, 0, 20); assert.deepEqual([s.closePage().date, s.closePage().to], [D(10), D(11)], 'twenty past midnight is still that evening');
  s.closeOut({ date: D(10), top: ['Early'] }); assert.equal(s.day.topThree(D(11))[0].text, 'Early'); assert.equal(s.day.topThree(D(12))[0].text, '');
  s.clock.t = T(11, 4); assert.equal(s.closePage().to, D(12));
});

test('The List: sent to today, comes back when the day passes, and asks after three times', (t) => {
  const s = space(t);
  const id = s.day.addToList('Fix the shelf');
  for (let d = 10; d < 13; d++) { s.clock.t = T(d, 9); s.day.editItem(id, { sendTo: D(d) }); assert.equal(s.today().sent.length, 1); }
  s.clock.t = T(13, 9);
  const day = s.today();
  assert.deepEqual([day.sent.length, day.list[0].postponed, day.stuck[0].title], [0, 3, 'Fix the shelf']);
  s.day.editItem(id, { fresh: true });
  assert.equal(s.today().stuck.length, 0);
  s.day.editItem(id, { done: true });
  assert.equal(s.today().list.length, 1, 'stays today, crossed out, so it can be undone');
  s.clock.t = T(14, 9);
  assert.equal(s.today().list.length, 0);
  const row = s.day.removeItem(id); s.day.restoreItem(row);
  assert.equal(s.life.db.prepare('SELECT count(*) n FROM list_items').get().n, 1);
});

test('habits: runs over days, chosen days and "N times a week"', (t) => {
  const s = space(t, T(1, 9));
  const day = s.day.addHabit({ name: 'Stretch' }); const mwf = s.day.addHabit({ name: 'Run', rule: wk(1, 3, 5) }); const x2 = s.day.addHabit({ name: 'Read', rule: { freq: 'times', times: 2 } });
  for (const d of [1, 2, 4, 5, 6, 7, 8, 9]) s.day.setHabit(day, D(d), true);
  for (const d of [1, 3, 5, 8]) s.day.setHabit(mwf, D(d), true);
  for (const d of [1, 2, 9]) s.day.setHabit(x2, D(d), true);
  s.clock.t = T(10, 9);
  const run = () => s.day.habits().map((h) => [h.run.n, h.run.unit, h.done, h.due]);
  assert.deepEqual(run(), [[6, 'day', false, true], [4, 'day', false, true], [1, 'week', false, true]], 'today still open doesn’t break it');
  s.day.setHabit(x2, D(10), true);
  assert.equal(run()[2][0], 2);
  assert.deepEqual(s.day.habits()[0].last7, [true, true, true, true, true, true, false]);
  s.clock.t = T(11, 9);
  assert.deepEqual(run().map((r) => r[0]), [0, 0, 2], 'a missed day does');
  s.day.editHabit(day, { name: 'Stretch', gymMinutes: 20 });
  s.trained(30); assert.equal(s.day.habits()[0].done, false, 'the link with Gym is off at first');
  s.setMe({ gymTick: true }); s.trained(10); assert.equal(s.day.habits()[0].done, false);
  s.trained(20); assert.equal(s.day.habits()[0].done, true);
});

test('numbers, reading, counters, Top 3 and the line', (t) => {
  const s = space(t);
  assert.equal(s.day.addMetric(D(10), 'water', 1), 1); assert.equal(s.day.addMetric(D(10), 'water', -5), 0);
  assert.throws(() => s.day.setMetric(D(10), 'steps', 1), /Unknown/);
  s.day.setMetric(D(10), 'mood', 9); assert.equal(s.today().mood, 5);
  const b = s.day.addBook({ title: 'A book', pages: 30 });
  s.day.read(b, 25); s.day.read(b, 25); assert.equal(s.day.reading().book.current_page, 30);
  s.day.read(b, -100); assert.deepEqual([s.day.reading().book.current_page, s.day.reading().today], [0, 0]);
  const c = s.day.addCounter('No scrolling in bed');
  s.clock.t = T(20, 9); let x = s.day.counters()[0]; assert.deepEqual([x.current, x.next], [10, 14]);
  const at = s.day.slip(c); s.clock.t = T(23, 9); x = s.day.counters()[0]; assert.deepEqual([x.current, x.best, x.slips], [3, 10, 1]);
  s.day.unslip(c, at); assert.equal(s.day.counters()[0].current, 13);
  s.day.setTop(D(23), 1, { text: 'Ship it' }); s.day.setTop(D(23), 1, { done: true });
  s.addPlan({ title: 'Walk', date: D(23) });
  assert.equal(s.today().share, 0.5);
  s.day.setLine(D(22), 'Good day'); assert.equal(s.day.recentLines(D(23))[0].text, 'Good day');
});

test('capture: every kind lands in its place, medicine only as a draft', (t) => {
  const s = space(t);
  const r = s.save(s.dump('dentist tomorrow 3pm\ngym every mon wed fri 7am\nmeditate every day\npastilla Samplex 50 mg todos los días 8am\nbuy milk'));
  assert.deepEqual(r.n, { plan: 1, repeat: 1, habit: 1, medicine: 1, list: 1 });
  const [m] = s.meds.list();
  assert.deepEqual([m.name, m.status, m.next, m.schedule.times], ['Samplex', 'draft', null, ['08:00']]);
});

test('nudge says it once; nag repeats, louder, until done or snoozed, and waits in quiet hours', () => {
  const say = (o) => nags.decide({ log: {}, everyMin: 10, ...o });
  const it = { key: 'k', level: 'nudge', at: T(10, 9), until: T(11) };
  let r = say({ items: [it], now: T(10, 9) }); assert.equal(r.say.length, 1);
  assert.equal(say({ items: [it], now: T(10, 10), log: r.log }).say.length, 0);
  assert.equal(say({ items: [it], now: T(10, 13) }).say.length, 0, 'four hours late is no use');
  const nag = { ...it, level: 'nag' }; let log = {}; const vol = [];
  for (let m = 0; m <= 60; m++) { r = say({ items: [nag], now: T(10, 9, m), log }); log = r.log; vol.push(...r.say.map((x) => x.volume)); }
  assert.equal(vol.length, 7); assert.ok(vol.every((v, i) => !i || v >= vol[i - 1]) && vol.at(-1) === 1);
  log.k.snoozed = T(10, 10, 30); assert.equal(say({ items: [nag], now: T(10, 10, 20), log }).say.length, 0);
  assert.equal(say({ items: [nag], now: T(10, 10, 31), log }).say.length, 1);
  assert.equal(say({ items: [nag], now: T(10, 23), quietStart: '22:00', quietEnd: '07:00' }).say.length, 0);
  assert.equal(say({ items: [{ ...nag, level: 'quiet' }], now: T(10, 9) }).say.length, 0);
  assert.equal(say({ items: [], now: T(10, 9), log }).log.k, undefined, 'done: forgotten');
  assert.equal(nags.waterBehind({ now: T(10, 15), had: 1, goal: 8 }), 3);
  assert.equal(nags.waterBehind({ now: T(10, 6), had: 0, goal: 8 }), 0);
});

test('the day’s reminders: water, bedtime past midnight, and planning tomorrow', (t) => {
  const s = space(t, T(10, 15));
  s.setMe({ waterLevel: 'nag', bedLevel: 'nag', bed: '23:30' });
  assert.match(s.tick({})[0].title, /glasses behind/);
  assert.equal(s.today().nags.length, 1);
  s.day.setMetric(D(10), 'water', 8); assert.equal(s.tick({}).length, 0);
  s.clock.t = T(10, 21, 5); assert.equal(s.tick({}).length, 0, 'nothing planned today, so no close-out');
  s.addPlan({ title: 'Walk', date: D(10), time: '18:00' });
  assert.equal(s.tick({})[0].title, 'Plan tomorrow');
  s.closeOut({ plans: [{ id: s.today().plans[0].id, date: D(10), what: 'tomorrow' }], top: ['Write'] });
  assert.equal(s.tick({}).length, 0);
  assert.deepEqual([s.today(D(11)).plans[0].postponed, s.today(D(11)).top[0].text], [1, 'Write']);
  s.clock.t = T(10, 23, 1); assert.equal(s.tick({ quietStart: '22:00', quietEnd: '07:00' })[0].title, 'Phone down soon');
  s.clock.t = T(11, 0, 10); assert.equal(s.tick({})[0].title, '40 minutes past bedtime');
  s.inBed(); s.clock.t = T(11, 0, 30); assert.equal(s.tick({}).length, 0);
});

test('"Never stop" uses the medicine alarm: it rings until done, from either side, and never touches dose history', (t) => {
  const s = space(t, T(10, 12));
  const src = s.joinAlarm(s.meds.source());
  const look = () => { const r = engine.evaluate({ schedules: src.schedules(), events: src.events(), now: s.clock.t }); for (const w of r.write) src.add({ id: `r${Math.random()}`, dose_key: w.dose.key, medicine_id: w.dose.medicine_id, schedule_id: w.dose.schedule_id, due_at: w.dose.at, due_local: w.dose.local, type: w.type, at: s.clock.t }); return r; };
  const id = s.addPlan({ title: 'Leave for the airport', date: D(10), time: '09:00', annoy: 'never', rule: { freq: 'daily', every: 1 } });
  assert.equal(look().ringing.length, 0, 'set at noon: not for this morning');
  s.clock.t = T(11, 9); let r = look();
  assert.deepEqual([r.ringing.length, src.describe(r.ringing[0]).name], [1, 'Leave for the airport']);
  s.clock.t = T(11, 10); assert.equal(look().ringing.length, 1);
  s.plans.setDone(id, D(11)); s.touch(); assert.equal(look().ringing.length, 0, 'ticked on Today: the alarm stops');
  s.clock.t = T(12, 9); r = look();
  src.add({ id: 'x', dose_key: r.ringing[0].key, medicine_id: r.ringing[0].medicine_id, type: 'taken', at: s.clock.t, taken_at: s.clock.t });
  assert.equal(look().ringing.length, 0);
  assert.ok(s.plans.between(D(12), D(12))[0].doneAt, 'answered in the alarm: ticked on Today');
  s.clock.t = T(13, 9); assert.equal(look().ringing.length, 1);
  s.plans.remove(id, D(13)); s.touch(); assert.equal(look().ringing.length, 0, 'deleted: nothing to ring for');
  assert.equal(s.life.doseEvents().length, 0);
  assert.equal(s.neverCount(), 0);
});

test('Today for someone who already had one: it changes only when you say so, and back again', (t) => {
  const s = space(t); s.day.addToList('From before'); assert.equal(s.layout().length, 7); assert.equal(s.today().offer, 'new'); const own = s.setLayout([{ id: 'water', w: 5, h: 7 }, { id: 'meds' }]);
  s.todayAll('try'); assert.deepEqual([s.layout().length, s.today().offer], [14, 'trying']); s.todayAll('back'); assert.deepEqual(s.layout(), own); assert.equal(s.today().offer, null);
  const u = space(t); u.day.addToList('From before'); u.layout(); u.todayAll('try'); u.todayAll('keep'); assert.deepEqual([u.layout().length, u.today().offer], [14, null]); u.todayAll('back'); assert.equal(u.layout().length, 7, 'Undo after Keep'); assert.throws(() => space(t).todayAll('back'));
});

test('Done today counts plans and the habits due today, not the ones that rest', (t) => {
  const s = space(t); const d = s.day.today(); s.addPlan({ title: 'Walk', date: d }); const a = s.day.addHabit({ name: 'Read', rule: { freq: 'daily' } }); const b = s.day.addHabit({ name: 'Gym', rule: { freq: 'times', times: 3 } });
  assert.deepEqual([s.today().things, s.today().share], [2, 0]); s.day.setHabit(a, d, true); assert.deepEqual([s.today().things, s.today().share], [2, 0.5]); s.day.setHabit(b, d, true); assert.equal(s.today().things, 3);
});

test('Today’s tiles: all at first, medicine can’t be hidden, odd layouts are cleaned', (t) => {
  const s = space(t);
  assert.equal(s.layout().length, 14);
  assert.deepEqual(s.setLayout([{ id: 'water', size: 'XL' }, { id: 'water' }, { id: 'nope' }, { id: 'list', size: 'S' }]), [{ id: 'water', w: 5, h: 7 }, { id: 'meds', w: 20, h: 0 }, { id: 'list', w: 5, h: 7 }]);
  assert.deepEqual(s.setLayout([{ id: 'meds' }, { id: 'plan', w: 99, h: 1 }]).find((x) => x.id === 'plan').w, 20);
});
