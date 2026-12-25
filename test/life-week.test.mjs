// The week's layout, the year, and what "Copy for Claude" may contain.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import lifeDb from '../src/main/life/db.js';
import spaceModule from '../src/main/life/space.js';
import medsModule from '../src/main/life/meds.js';
import { layoutDay, placeBlock } from '../src/shared/week-layout.js';
import { claudePrompt } from '../src/shared/claude-prompt.js';

function space(t, start) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-week-')); const life = new lifeDb.LifeDb(dir); t.after(() => life.close());
  const clock = { t: start }; const now = () => clock.t; const meds = new medsModule.Meds({ getLife: () => life, dir, now });
  return Object.assign(new spaceModule.LifeSpace({ life, meds, now }), { clock });
}

test('overlapping plans sit side by side; the rest keep the full width', () => {
  const p = (time, durationMin, title) => ({ time, durationMin, title });
  const at = (xs) => layoutDay(xs).map((x) => `${x.p.title}${x.col}/${x.cols}`).sort().join(' ');
  assert.equal(at([p('09:00', 60, 'a'), p('09:30', 60, 'b'), p('10:15', 30, 'c'), p('12:00', 30, 'd')]), 'a0/2 b1/2 c0/2 d0/1');
  assert.equal(at([p('09:00', 60, 'a'), p('10:00', 60, 'b')]), 'a0/1 b0/1');
  assert.equal(at([p('09:00', 60, 'a'), p('09:00', 60, 'b'), p('09:00', 60, 'c')]), 'a0/3 b1/3 c2/3');
  assert.equal(layoutDay([p('23:50', 120, 'late')])[0].end, 1440);
  assert.equal(layoutDay([{ time: null }]).length, 0);
});

test('moving and resizing snap to 15 minutes and stay inside the day', () => {
  assert.deepEqual(placeBlock({ start: 540, length: 60 }, { by: 22 }), { start: 555, length: 60 });
  assert.deepEqual(placeBlock({ start: 540, length: 60 }, { by: -9999 }), { start: 0, length: 60 });
  assert.deepEqual(placeBlock({ start: 1380, length: 60 }, { by: 90 }), { start: 1380, length: 60 });
  assert.deepEqual(placeBlock({ start: 540, length: 60 }, { longer: -500 }), { start: 540, length: 15 });
  assert.deepEqual(placeBlock({ start: 1380, length: 45 }, { longer: 500 }), { start: 1380, length: 60 });
});

test('the week in numbers', (t) => {
  const s = space(t, new Date(2026, 5, 8, 7).getTime()); const D = (d) => `2026-06-${String(d).padStart(2, '0')}`; // Monday
  const h = s.day.addHabit({ name: 'Stretch' }); const h2 = s.day.addHabit({ name: 'Run', rule: { freq: 'times', times: 3 } });
  s.meds.save({ active: true, name: 'Samplex', schedule: { kind: 'daily', times: ['08:00'], amount: '1', valid_from: D(8) } });
  s.clock.t = new Date(2026, 5, 10, 20).getTime(); // Wednesday evening
  const g = s.addPlan({ title: 'Gym', date: D(8), rule: { freq: 'daily' } }); s.plans.setDone(g, D(8));
  s.day.setHabit(h, D(8), true); s.day.setHabit(h, D(9), true); s.day.setHabit(h2, D(9), true);
  s.day.setMetric(D(8), 'sleep_min', 420); s.day.setMetric(D(9), 'sleep_min', 480); s.day.setMetric(D(9), 'move_min', 30);
  const w = s.week(D(8));
  assert.deepEqual([w.numbers.plans, w.numbers.habits, w.numbers.sleep, w.numbers.move, w.numbers.water, w.numbers.doses], [[1, 3], [3, 6], 450, 30, null, [0, 3]]);
  assert.equal(w.doses.length, 7);
  assert.deepEqual(w.doses.map((d) => d.state), ['open', 'open', 'open', 'later', 'later', 'later', 'later']);
});

test('the year: wheel snapshots, five goals, days, and starting the next one', (t) => {
  const s = space(t, new Date(2026, 11, 20, 9).getTime());
  s.day.setWheel('2026-11', { body: 4, mind: 6.26 }); s.day.setWheel('2026-12', { body: 7 });
  assert.deepEqual(s.day.wheels(), { '2026-11': { body: 4, mind: 6.5 }, '2026-12': { body: 7 } });
  assert.throws(() => s.day.setWheel('2026-12', { body: 11 }), /0 to 10/); assert.throws(() => s.day.setWheel('2026-13', {}), /month/);
  for (let i = 1; i <= 5; i++) s.day.saveGoal(2026, { title: `Goal ${i}`, nextAction: i === 1 ? 'Call' : '' });
  assert.throws(() => s.day.saveGoal(2026, { title: 'Six' }), /Five/);
  const [one, two] = s.day.year(2026).goals; s.day.saveGoal(2026, { id: two.id, title: two.title, done: true });
  const gone = s.day.removeGoal(one.id); s.day.restoreGoal(gone); s.day.setMainGoal(2026, one.id);
  assert.equal(s.day.year(2026).main.next_action, 'Call');
  const path = s.goals.add(one.id, { title: '4 lessons', period: '2026-11' }); s.goals.add(one.id, { title: 'Done already', period: '2026-10' }); s.goals.edit(s.goals.steps(one.id)[0].id, { done: true });
  s.goals.add(one.id, { title: '1 lesson', period: '2026-11-09', parentId: path }); s.goals.schedule(s.goals.steps(one.id).find((x) => x.parentId).id, '2026-12-21');
  const made = s.startYear(2027, { carry: true }); assert.deepEqual(s.day.year(2027).goals.map((g) => g.title), ['Goal 1', 'Goal 3', 'Goal 4', 'Goal 5']);
  assert.deepEqual(s.startYear(2027, { carry: true }).goals, [], 'only once'); assert.equal(s.day.year(2027).goals.length, 4);
  const copy = s.day.year(2027).goals[0]; assert.deepEqual(s.goals.steps(copy.id).map((x) => [x.title, x.period, x.planned]), [['4 lessons', '2027-01', null], ['1 lesson', '2027-01-04', null]], 'open steps only, in new months, without the old plan');
  assert.equal(s.day.year(2027).mainGoalId, copy.id, 'the main goal stays the main goal'); assert.equal(s.goals.steps(one.id).length, 3, 'last year stays as it is');
  s.undoStartYear(made); assert.deepEqual([s.day.year(2027).goals.length, s.yearPage(2026).next, s.goals.steps(copy.id).length], [0, null, 0]);
  s.day.saveGoal(2027, { title: 'goal 3' }); s.startYear(2027, { carry: true }); assert.deepEqual(s.day.year(2027).goals.map((g) => g.title), ['goal 3', 'Goal 1', 'Goal 4', 'Goal 5'], 'what the new year already has isn’t copied twice');
  const p = s.addPlan({ title: 'x', date: '2026-12-20' }); s.plans.setDone(p, '2026-12-20'); s.day.setTop('2026-12-20', 1, { text: 'y' }); s.day.setTop('2026-12-20', 1, { done: true });
  assert.deepEqual(s.day.heat(2026), { '2026-12-20': 2 });
  s.day.editItem(s.day.addToList('Posted the letter'), { done: true }); assert.deepEqual([s.dayView('2026-12-20').list, s.dayView('2026-12-19').list], [['Posted the letter'], []]);
  assert.equal(s.yearPage(2026).next, 2027);
});

test('"Copy for Claude" has the wheel and the goals, and nothing else even if it’s handed over', () => {
  const text = claudePrompt({ year: 2026, word: 'Steady', wheel: { body: 3, mind: 7 }, before: { body: 5 }, goals: [{ title: 'Learn the piano', next_action: 'Book a lesson' }], mood: 4, medicines: ['Samplex'], meds: 'Samplex', energy: 2 });
  assert.match(text, /Body: 3 \(was 5\)/); assert.match(text, /starting with body/); assert.match(text, /Learn the piano\. Next step: Book a lesson/);
  assert.ok(!/samplex|mood|energy|medicine/i.test(text));
});

test('setting up the new year: once, as copies, and one undo takes all of it back', (t) => {
  const s = space(t, new Date(2026, 11, 14, 9).getTime()); assert.equal(s.newYear.offer(), null, 'too early'); s.clock.t = new Date(2026, 11, 27, 9).getTime(); assert.deepEqual(s.newYear.offer(), { year: 2027, days: 5 });
  s.newYear.later(); assert.equal(s.newYear.offer(), null); s.clock.t = new Date(2026, 11, 30, 9).getTime(); assert.equal(s.newYear.offer().days, 2);
  const [a, b, c] = ['Piano', 'Run', 'Reached'].map((title) => s.day.saveGoal(2026, { title })); s.day.saveGoal(2026, { id: c, title: 'Reached', done: true }); s.goals.add(a, { title: 'Eight lessons', period: '2026-12' });
  const p = s.projects.create({ title: 'Buy a keyboard', goalId: a }); const own = s.day.saveGoal(2027, { title: 'Garden' }); s.day.setWord(2027, 'Old word');
  const page = s.newYear.page(); assert.deepEqual([page.year, page.old.reached, page.old.open.map((g) => [g.title, g.steps, g.projects]), page.now.goals.map((g) => g.title)], [2027, ['Reached'], [['Piano', 1, ['Buy a keyboard']], ['Run', 0, []]], ['Garden']]);
  const everything = () => JSON.stringify(['years', 'goals', 'goal_steps', 'projects', 'map_nodes', 'plans', 'plan_done'].map((x) => s.life.db.prepare(`SELECT * FROM ${x}${x === 'plans' ? ' WHERE deleted_at IS NULL' : ''} ORDER BY 1`).all())); s.maps.forYear(2027); const before = everything(); const old = JSON.stringify(s.life.db.prepare('SELECT * FROM goals WHERE year = 2026').all());
  s.newYear.save({ word: 'Steady', main: 1, map: true, wheel: { body: 6 }, goals: [{ id: own, title: 'Garden, small', next: '' }, { from: a, title: 'Play one song', next: 'Call Sam', day: '2027-01-04', projects: true }] });
  const y = s.day.year(2027); assert.deepEqual([y.word, y.goals.map((g) => g.title), y.main.title], ['Steady', ['Garden, small', 'Play one song'], 'Play one song']); const song = y.goals[1].id;
  assert.deepEqual([s.goals.steps(song).map((x) => [x.title, x.period]), s.projects.get(p, '2026-12-30').goal.id, s.plans.between('2027-01-04', '2027-01-04').map((x) => [x.title, x.goalId]), s.maps.forYear(2027).nodes.filter((n) => n.linkKind === 'goal').length], [[['Eight lessons', '2027-01']], song, [['Call Sam', song]], 2]);
  assert.equal(JSON.stringify(s.life.db.prepare('SELECT * FROM goals WHERE year = 2026').all()), old); assert.equal(s.newYear.offer(), null, 'done'); assert.equal(b !== a, true);
  s.newYear.undo(); assert.equal(everything(), before); assert.equal(s.day.wheels()['2026-12'].body, 6, 'where you stand stays'); assert.ok(s.newYear.offer());
  assert.throws(() => s.newYear.save({ goals: Array.from({ length: 5 }, (_, i) => ({ title: `G${i}` })) }), /Five/); assert.equal(everything(), before, 'nothing half saved');
  s.clock.t = new Date(2027, 1, 1, 9).getTime(); assert.equal(s.newYear.offer(), null); assert.throws(() => s.newYear.save({}), /January/);
});

test('days off: runs wait, percentages leave them out, and it can be taken back', (t) => {
  const s = space(t, new Date(2026, 5, 1, 7).getTime()); const D = (d) => `2026-06-${String(d).padStart(2, '0')}`; // Monday
  const h = s.day.addHabit({ name: 'Stretch' }); const h3 = s.day.addHabit({ name: 'Run', rule: { freq: 'times', times: 3 } });
  for (const d of [1, 2, 3, 6, 7, 8, 9]) s.day.setHabit(h, D(d), true);
  for (const d of [1, 2, 3, 15, 16, 17]) s.day.setHabit(h3, D(d), true); // the week of the 8th is missed
  s.clock.t = new Date(2026, 5, 9, 20).getTime(); const run = (id = h) => s.day.habits().find((x) => x.id === id).run.n;
  assert.equal(run(), 4);
  const { days, added } = s.day.addDaysOff(D(4), D(5), 'Ill'); s.touch(); assert.equal(days, 2);
  assert.equal(run(), 7); assert.equal(s.day.habitPage(h).stats.best, 7); assert.equal(s.day.habitPage(h).stats.share, 1);
  assert.deepEqual(s.day.daysOff(), [{ from: D(4), to: D(5), why: 'Ill', days: 2 }]);
  assert.deepEqual(s.week(D(1)).numbers.habits, [8, 8]); assert.equal(s.week(D(1)).off[D(4)].why, 'Ill'); assert.equal(s.trends(30).days[D(4)]?.habits, undefined);
  const again = s.day.addDaysOff(D(5), D(6), ''); assert.deepEqual(again.added.map((x) => x.date), [D(6)]); s.day.putBackDaysOff(again.added);
  s.day.setHabit(h, D(4), true); assert.equal(run(), 8); s.day.setHabit(h, D(4), false); // doing it anyway counts
  s.day.putBackDaysOff(added); assert.equal(run(), 4); assert.deepEqual(s.day.daysOff(), []);
  s.clock.t = new Date(2026, 5, 17, 20).getTime(); assert.equal(run(h3), 1); s.day.addDaysOff(D(10), D(10), 'Rest'); assert.equal(run(h3), 2);
  s.day.addDaysOff(D(17), D(17)); assert.equal(s.day.habits().find((x) => x.id === h).due, false); assert.equal(s.today().off.why, '');
  assert.throws(() => s.day.addDaysOff(D(5), D(4)), /before/); assert.throws(() => s.day.addDaysOff('x', D(4)), /date/);
});

test('a forgotten yesterday is asked about once, and can be filled in', (t) => {
  const s = space(t, new Date(2026, 5, 1, 7).getTime()); const D = (d) => `2026-06-${String(d).padStart(2, '0')}`;
  assert.equal(s.today().forgotten, null); // someone new
  const h = s.day.addHabit({ name: 'Stretch' }); s.day.setMetric(D(1), 'water', 4); s.clock.t = new Date(2026, 5, 3, 9).getTime(); s.touch();
  assert.equal(s.today().forgotten, D(2));
  assert.deepEqual(s.dayView(D(2)).habitList.map((x) => x.name), ['Stretch']); assert.deepEqual(s.dayView('2026-05-20').habitList, []);
  s.letGo(D(2)); assert.equal(s.today().forgotten, null); s.life.setSetting('letGo', null);
  s.day.setHabit(h, D(2), true); assert.equal(s.today().forgotten, null); assert.equal(s.dayView(D(2)).habitList[0].done, true);
});

test('a habit alarm that rang before the day off keeps ringing; the next one doesn’t come', (t) => {
  const s = space(t, new Date(2026, 5, 1, 7).getTime()); s.addHabit({ name: 'Stretch', annoy: 'never', remindAt: '08:00' }); const D = (d) => `2026-06-${String(d).padStart(2, '0')}`;
  const keys = () => JSON.stringify(s.joinAlarm({ schedules: () => [] }).schedules()); s.clock.t = new Date(2026, 5, 2, 9).getTime(); s.touch();
  const before = keys(); s.day.addDaysOff(D(2), D(3)); s.touch(); const after = keys();
  assert.ok(before.includes(D(3))); assert.ok(after.includes(D(2))); assert.ok(!after.includes(`|${D(3)}|`)); assert.ok(after.includes(D(4)));
});
