// 2.2: scores, patterns, goal paths, focus sessions, the calendar's data, and saved looks.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { lifeScore, gymScore } from '../src/shared/score.js';
import { buckets, OUTCOMES } from '../src/shared/buckets.js';
import { monthsLeft, weeksOf, progress, splitAmount } from '../src/shared/goal-path.js';
import { cleanLook, cleanNav, cleanBoard, cleanSetups, moveCard, sizeCard, NAV, LOOK } from '../src/shared/look.js';
import { fitAccent, contrast } from '../src/shared/colour.js';

const require = createRequire(import.meta.url);
const { LifeDb } = require('../src/main/life/db.js');
const { LifeSpace } = require('../src/main/life/space.js');
const { exportLife, importLife } = require('../src/main/life/transfer.js');
const { Store } = require('../src/main/core/store.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'forty-'));
function make(t, start = '2026-12-22T10:00') {
  const c = { t: new Date(start).getTime() }; const said = []; const dir = tmp(); const life = new LifeDb(dir);
  const s = new LifeSpace({ life, meds: null, now: () => c.t, onFocusTime: (x) => said.push(x.title) });
  t.after(() => { s.focus.stop(); life.close(); });
  return { c, s, life, dir, said };
}
const GOALS = { water: 8, sleepMin: 480, moveMin: 30, pages: 20 };

test('Life score: needs five days and three parts, names the lowest, and never counts medicine', () => {
  assert.equal(lifeScore([{ water: 8, done: 1 }], GOALS).score, null);
  const days = Array.from({ length: 28 }, () => ({ water: 4, sleep_min: 480, plans: [1, 2], habits: 1, done: 3 }));
  const r = lifeScore(days, GOALS); const by = Object.fromEntries(r.parts.map((p) => [p.id, p.value]));
  assert.deepEqual(by, { plans: 50, habits: 100, sleep: 100, water: 50, move: null, showing: 100 });
  assert.equal(r.score, 80); assert.ok(['plans', 'water'].includes(r.low.id));
  assert.doesNotMatch(JSON.stringify(r), /medicin|dose|pill/i);
  assert.equal(lifeScore(days.map(() => ({ sleep_min: 240, done: 0 })), GOALS).parts.find((p) => p.id === 'sleep').value, 0);
});

test('Gym score: rest days cost nothing, growth starts at 50, little data gives no score', () => {
  const skills = ['a', 'b']; const day = (i, on) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}`, games: on ? 2 : 0, ms: on ? 600000 : 0, bySkill: on ? { a: 1 } : {} });
  const args = { goalMinutes: 10, rest: 1, skills, ratings: { a: { r: 1220, history: [['2026-11-01', 1200], ['2026-12-10', 1220]] }, b: { r: 1200, history: [] } }, rounds: Array.from({ length: 20 }, () => ({ accuracy: 0.75 })), retention: null, reviews: 0 };
  const r = gymScore({ ...args, days: Array.from({ length: 28 }, (_, i) => day(i, i % 7 !== 6)) }); const v = Object.fromEntries(r.parts.map((p) => [p.id, p.value]));
  assert.deepEqual(v, { days: 100, time: 100, accuracy: 75, breadth: 50, growth: 60, memory: null });
  assert.equal(gymScore({ ...args, rounds: [], days: [day(0, true)] }).score, null);
});

test('What affects what: counts the days and holds back under five at either end', () => {
  const days = {}; for (let i = 1; i <= 20; i++) days[`2026-11-${String(i).padStart(2, '0')}`] = { sleep_min: i <= 6 ? 300 : 460, mood: i <= 6 ? 2 : 4 };
  const mood = OUTCOMES.find((o) => o.id === 'mood'); const s = buckets(days, mood).find((b) => b.id === 'sleep');
  assert.deepEqual(s.rows.map((r) => [r.n, r.avg]), [[6, 2], [0, null], [14, 4]]); assert.ok(s.enough); assert.equal(s.gap, 2);
  for (const k of ['2026-11-01', '2026-11-02']) delete days[k];
  assert.equal(buckets(days, mood).find((b) => b.id === 'sleep').enough, false);
  assert.ok(!buckets(days, OUTCOMES.find((o) => o.id === 'energy')).some((b) => b.id === 'energy'), 'a thing is never compared with itself');
});

test('goal path maths: months left, weeks of a month, shares and splitting', () => {
  assert.deepEqual(monthsLeft(2026, '2026-11-20'), ['2026-11', '2026-12']); assert.equal(monthsLeft(2027, '2026-11-20').length, 12); assert.deepEqual(monthsLeft(2025, '2026-11-20'), []);
  assert.deepEqual(weeksOf('2026-12'), ['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
  assert.deepEqual(splitAmount(25, 12), [3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2]);
  const p = progress([{ id: 'm', done: false }, { id: 'n', done: true }, { id: 'w', parentId: 'm', done: true }, { id: 'x', parentId: 'm', done: false }]);
  assert.deepEqual(p, { share: 0.75, done: 2, total: 3 }); assert.equal(progress([]).share, null);
});

test('a step sent to a day is done when its plan is done; removing can be undone', (t) => {
  const { s, life } = make(t); const g = s.day.saveGoal(2026, { title: 'Read more' });
  const m = s.goals.add(g, { title: 'Two books', period: '2026-12' }); const w = s.goals.add(g, { title: 'Chapter one', period: '2026-12-21', parentId: m });
  assert.throws(() => s.goals.add(g, { title: 'x', period: '2026-12-22', parentId: m }), /month or a week/); assert.throws(() => s.goals.add(g, { title: 'x', period: '2026-12-21', parentId: w }), /inside a month/);
  const plan = s.goals.schedule(w, '2026-12-22'); assert.equal(s.goals.path(g).share, 0);
  s.plans.setDone(plan, '2026-12-22'); assert.equal(s.goals.path(g).share, 1); assert.equal(s.yearPage(2026).paths[g].share, 1);
  s.plans.setDone(plan, '2026-12-22', false); assert.equal(s.goals.path(g).share, 0);
  s.goals.edit(w, { done: true }); assert.ok(s.plans.between('2026-12-22', '2026-12-22')[0].doneAt, 'and the other way round');
  const rows = s.goals.remove(m); assert.equal(rows.length, 2); assert.equal(s.goals.path(g).total, 0); s.goals.restore(rows); assert.equal(s.goals.path(g).total, 1);
  assert.equal(s.goals.split(g, { total: 3, unit: 'books', today: '2026-12-22' }).length, 1);
  const out = path.join(tmp(), 'copy.db'); importLife(JSON.parse(JSON.stringify(exportLife(life.db))), out); assert.ok(fs.existsSync(out), 'steps travel in an export');
});

test('focus: pauses, survives a restart, ticks its task, and compares plan with reality', (t) => {
  const { c, s, life } = make(t); const item = s.day.addToList('Write the letter');
  s.focus.start({ title: 'Write the letter', plannedMin: 25, kind: 'list', refId: item }); assert.throws(() => s.focus.start({ title: 'Other' }), /already running/);
  c.t += 10 * 60000; s.focus.pause(); c.t += 60 * 60000; assert.equal(s.focus.current().ms, 600000, 'a pause doesn’t count');
  const again = new LifeSpace({ life, meds: null, now: () => c.t }); again.focus.resume(); c.t += 20 * 60000; assert.ok(again.focus.current().over);
  const row = again.focus.finish({ done: true }); again.focus.stop(); assert.equal(row.ms, 30 * 60000); assert.ok(again.day.list().find((x) => x.id === item).done_at);
  const p = again.focus.page(); assert.equal(p.sessions.length, 1); assert.equal(p.days.at(-1).min, 30); assert.equal(p.guess, null, 'five sessions before it judges your guesses');
  s.focus.start({ title: 'Too short' }); c.t += 20000; assert.equal(s.focus.finish(), null); assert.equal(s.focus.page().sessions.length, 1);
});

test('focus: says so once when the planned minutes are over', async (t) => {
  const { c, s, said } = make(t); s.focus.start({ title: 'Quick one', plannedMin: 1 }); c.t += 59990; s.focus.pause(); s.focus.resume();
  await new Promise((r) => setTimeout(r, 60)); assert.deepEqual(said, ['Quick one']); s.focus.pause(); s.focus.resume(); await new Promise((r) => setTimeout(r, 30)); assert.equal(said.length, 1);
});

test('history and calendar: what each day held, plans still ahead, and no medicine', (t) => {
  const { s } = make(t); const p = s.plans.create({ title: 'Walk', date: '2026-12-20' }); s.plans.setDone(p, '2026-12-20'); s.plans.create({ title: 'Later', date: '2026-12-28' }); s.day.setMetric('2026-12-20', 'mood', 4);
  const h = s.addHabit({ name: 'Stretch', rule: { freq: 'daily', every: 1 } }); s.day.setHabit(h, '2026-12-22', true);
  const k = s.calendar('2026-12'); assert.deepEqual(k.days['2026-12-20'], { done: 1, mood: 4, plans: [1, 1] }); assert.equal(k.days['2026-12-22'].done, 1); assert.equal(k.ahead['2026-12-28'], 1); assert.equal(k.to, '2026-12-31');
  assert.equal(s.calendar('2027-02').to, '2027-02-28'); assert.throws(() => s.calendar('2026-13'), /month/); assert.ok(s.home().history.days['2026-12-20']);
});

test('Today: old sizes become widths, and the date and medicine span the page until you change them', (t) => {
  const { s, life } = make(t); life.setSetting('today', [{ id: 'hero', size: 'L' }, { id: 'water', size: 'S' }, { id: 'plan', size: 'L' }]);
  assert.deepEqual(s.layout(), [{ id: 'hero', w: 20, h: 0 }, { id: 'meds', w: 20, h: 0 }, { id: 'water', w: 5, h: 7 }, { id: 'plan', w: 10, h: 14 }]);
  assert.deepEqual(s.setLayout([{ id: 'meds', w: 4, h: 3 }, { id: 'water', w: 99, h: -4 }]), [{ id: 'meds', w: 5, h: 3 }, { id: 'water', w: 20, h: 0 }]);
});

test('looks: odd values fall back, every page stays reachable, setups are checked', () => {
  assert.deepEqual(cleanLook({ accentLife: 'red', backdrop: 'x', clarity: 900, radius: 'a' }), { ...LOOK, clarity: 100 });
  const n = cleanNav({ life: [{ id: 'notes' }, { id: 'today', off: true }, { id: 'notes' }, { id: 'nope' }, { id: 'year', off: true }] });
  assert.deepEqual(n.life.map((x) => x.id).sort(), [...NAV.life].sort()); assert.equal(n.life.find((x) => x.id === 'today').off, false); assert.equal(n.life.find((x) => x.id === 'year').off, true); assert.equal(n.gym.length, NAV.gym.length);
  // from before 2.7: Week and Calendar are Plan now, Maps is part of Notes
  const ids = (l) => cleanNav({ life: l }).life.filter((x) => !x.off).map((x) => x.id); const old = ['calendar', 'home', 'today', 'week', 'focus', 'year', 'maps', 'notes', 'meds', 'me'].map((id) => ({ id }));
  assert.deepEqual(ids(old), ['plan', 'home', 'today', 'focus', 'projects', 'year', 'notes', 'meds', 'me']); assert.ok(ids(old.map((x) => ({ ...x, off: x.id === 'calendar' }))).includes('plan'), 'Week was still in the bar'); assert.ok(!ids(old.map((x) => ({ ...x, off: ['calendar', 'week'].includes(x.id) }))).includes('plan'));
  assert.ok(!ids(old.map((x) => ({ ...x, off: ['maps', 'notes'].includes(x.id) }))).includes('notes')); assert.deepEqual(cleanNav(cleanNav({ life: old })), cleanNav({ life: old }));
  const b = cleanBoard([{ id: 'a', w: 1, h: 3 }, { id: 'a' }, { id: 'b', w: 50 }, { id: '<x>' }]); assert.deepEqual(b, [{ id: 'a', w: 4, h: 3 }, { id: 'b', w: 20, h: 0 }]);
  assert.deepEqual(moveCard(b, 'b', 0).map((x) => x.id), ['b', 'a']); assert.equal(sizeCard(b, 'a', { w: 9 })[0].w, 9);
  assert.equal(cleanSetups([{ name: ' Work ', theme: 'pink' }, { name: '' }, null], ['night']).length, 1);
  const store = new Store(null); store.set({ look: { clarity: 80 } }); store.set({ look: { radius: 60 }, boards: { 'gym-home': [{ id: 'x' }] } }); store.set({ boards: { 'life-home': [{ id: 'y' }] } });
  const s = store.get(); assert.equal(s.look.clarity, 80); assert.equal(s.look.radius, 60); assert.deepEqual(Object.keys(s.boards).sort(), ['gym-home', 'life-home']);
});

test('any accent you choose is made readable, on dark and on light', () => {
  for (const ground of [['#1b1b2e', '#12121e'], ['#ffffff', '#e4e7ec']]) for (const c of ['#000000', '#ffffff', '#ff7a3d', '#ffff00', '#0000ff', '#808080']) { const f = fitAccent(c, ground); for (const g of ground) assert.ok(contrast(f.accent, g) >= 4.5, `${c} on ${g}: ${f.accent}`); assert.ok(contrast(f.ink, f.accent) >= 4.5); }
});
