// 2.3: the morning check-in, and pages that never scroll.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pageOut, COLS } from '../src/shared/look.js';

const require = createRequire(import.meta.url);
const { LifeDb } = require('../src/main/life/db.js');
const { LifeSpace } = require('../src/main/life/space.js');
const { freeSlot, MENU } = require('../src/main/life/morning.js');

function open(at = new Date(2026, 4, 12, 7, 30)) { // a Tuesday
  const clock = { t: at.getTime() }; const life = new LifeDb(fs.mkdtempSync(path.join(os.tmpdir(), 'morning-')));
  const space = new LifeSpace({ life, meds: null, now: () => clock.t });
  return { clock, life, space, m: space.morning, day: () => space.day.today(), plans: () => space.plans.between(space.day.today(), space.day.today()) };
}
const pick = (id, more = {}) => { const [i, name, part, min] = MENU.find(([x]) => x === id); return { id: i, name, part, min, ...more }; };

test('a free time is the first gap that is long enough', () => {
  assert.equal(freeSlot([], 480, 720, 60), 480);
  assert.equal(freeSlot([[480, 540]], 480, 720, 60), 540);
  assert.equal(freeSlot([[495, 540]], 480, 720, 30), 540);
  assert.equal(freeSlot([], 487, 720, 30), 495);
  assert.equal(freeSlot([[480, 700]], 480, 720, 30), null);
});

test('it opens in the morning until it is done or skipped, and again the next day', () => {
  const { m, clock } = open(); assert.equal(m.due(), true);
  m.skip(); assert.equal(m.due(), false);
  clock.t += 864e5; assert.equal(m.due(), true);
  m.start({}); assert.equal(m.due(), false);
  assert.equal(open(new Date(2026, 4, 12, 19)).m.due(), false, 'not in the evening');
  assert.equal(open(new Date(2026, 4, 12, 2)).m.due(), false, 'not in the middle of the night');
});

test('picks become plans that do not overlap anything', () => {
  const { space, m, plans, day } = open();
  space.addPlan({ title: 'Dentist', date: day(), time: '08:00', durationMin: 60 });
  assert.deepEqual(m.start({ picks: [pick('exercise'), pick('work'), pick('read'), pick('walk', { part: 'any' })] }), { made: 4, untimed: 0 });
  const timed = plans().filter((p) => p.time).map((p) => [Number(p.time.slice(0, 2)) * 60 + Number(p.time.slice(3)), p.durationMin, p.title]).sort((a, b) => a[0] - b[0]);
  timed.forEach(([at, min], i) => { if (timed[i + 1]) assert.ok(at + min <= timed[i + 1][0], `${timed[i][2]} ends before ${timed[i + 1][2]}`); });
  assert.equal(plans().find((p) => p.title === 'Exercise').time, '09:00');
  assert.ok(plans().find((p) => p.title === 'Read').time >= '18:00');
  assert.equal(plans().find((p) => p.title === 'Walk').time, null);
});

test('nothing is planned in the past, and what has no room gets no time', () => {
  const { m, plans } = open(new Date(2026, 4, 12, 11, 20));
  assert.deepEqual(m.start({ picks: [pick('work'), pick('mail')] }), { made: 2, untimed: 1 });
  assert.equal(plans().find((p) => p.title === 'Deep work').time, null); assert.equal(plans().find((p) => p.title === 'Emails and calls').time, '11:30');
});

test('doing it twice plans nothing twice', () => {
  const { m, plans } = open(); m.start({ picks: [pick('read')] }); m.start({ picks: [pick('read'), pick('rest')] });
  assert.deepEqual(plans().map((p) => p.title).sort(), ['Read', 'Rest']);
});

test('the three, ideas, and what was left', () => {
  const { space, m, clock, day, plans } = open();
  space.addPlan({ title: 'Fix the lamp', date: day() }); space.day.setTop(day(), 1, { text: 'Write the letter' }); space.day.addToList('Buy a plant'); clock.t += 864e5;
  const p = m.page(); assert.deepEqual(p.left.map((x) => x.title), ['Fix the lamp']); assert.deepEqual(p.ideas.map((x) => [x.text, x.from]), [['Write the letter', 'yesterday'], ['Buy a plant', 'The List']]);
  m.start({ left: [p.left[0].id], top: ['Write the letter', '', ''] });
  assert.equal(plans()[0].title, 'Fix the lamp'); assert.equal(space.day.topThree(day())[0].text, 'Write the letter');
  assert.ok(!m.page().ideas.some((x) => x.text === 'Write the letter'), 'what is chosen is not suggested again');
});

test('the menu learns, takes your own, and can be tidied', () => {
  const { m, clock } = open();
  const id = m.addActivity({ name: 'Water the plants', part: 'evening', min: 15 }); assert.equal(m.menu()[0].name, 'Water the plants');
  assert.throws(() => m.addActivity({ name: 'water the plants' }), /already/); assert.throws(() => m.addActivity({ name: ' ' }), /What is it/);
  m.start({ picks: [pick('hobby')] }); clock.t += 7 * 864e5; assert.equal(m.menu()[0].id, 'hobby', 'what you did last Tuesday comes first');
  m.removeActivity('hobby'); m.removeActivity(id); assert.ok(!m.menu().some((x) => x.id === 'hobby' || x.id === id)); m.restoreMenu(); assert.ok(m.menu().some((x) => x.id === 'hobby'));
});

test('a tall card gives up height for a full page, but never more than it can', () => {
  const top = { id: 'a', w: 20, h: 9 }; const at = (min) => pageOut([top, { id: 'b', w: 20, h: 12, min }], 18).map((p) => p.cards.map((c) => c.h));
  assert.deepEqual(at(), [[9, 9]]); assert.deepEqual(at(10), [[9], [12]]);
});

test('cards never overlap, never leave the page, and none gets lost', () => {
  let seed = 7; const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (let round = 0; round < 300; round++) {
    const budget = 5 + rnd(20); const cards = Array.from({ length: 1 + rnd(16) }, (_, i) => ({ id: `c${i}`, w: 4 + rnd(17), h: 3 + rnd(20) })); const pages = pageOut(cards, budget);
    assert.deepEqual(pages.flatMap((p) => p.cards.map((c) => c.id)), cards.map((c) => c.id));
    for (const p of pages) { const used = new Set(); for (const c of p.cards) { assert.ok(c.x >= 0 && c.x + c.w <= COLS && c.y + c.h <= budget && c.h >= 1); for (let x = c.x; x < c.x + c.w; x++) for (let y = c.y; y < c.y + c.h; y++) { assert.ok(!used.has(`${x},${y}`)); used.add(`${x},${y}`); } } }
  }
});
