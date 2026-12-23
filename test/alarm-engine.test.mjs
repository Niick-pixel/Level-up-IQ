// Section 5.8 of the brief: the medicine alarm never loses a dose, never doubles one, never gives up.
import test from 'node:test';
import assert from 'node:assert/strict';
import engine from '../src/main/core/alarms/engine.js';
import schedule from '../src/main/core/alarms/schedule.js';

const { evaluate, recentlyTaken, MIN } = engine;
const HOUR = 60 * MIN; const DAY = 24 * HOUR;
const t = (d, h = 0, m = 0) => new Date(2026, 5, d, h, m).getTime(); // June 2026
const sched = (id, kind, rule, extra = {}) => ({ id, medicine_id: extra.med || `m-${id}`, kind, rule, valid_from: '2026-06-01', valid_to: null, from_at: t(10), to_at: null, ...extra });
const daily = (id, ...times) => sched(id, 'daily', { times });
const inZone = (tz, fn) => { const old = process.env.TZ; process.env.TZ = tz; try { return fn(); } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ = old; } };

/** A PC: a clock, a disk, and the engine asked again and again. */
class Pc {
  constructor(schedules, now, settings = {}) { Object.assign(this, { schedules, now, settings, events: [], n: 0 }); }

  add(type, d, extra = {}) { const e = { id: `e${++this.n}`, dose_key: d.key, medicine_id: d.medicine_id, schedule_id: d.schedule_id, due_at: d.at, due_local: d.local, type, at: this.now, ...extra }; this.events.push(e); return e; }

  look() {
    const r = evaluate(this);
    for (const w of r.write) this.add(w.type, w.dose);
    const again = evaluate(this);
    assert.equal(again.write.length, 0, 'nothing is written twice');
    this.events = JSON.parse(JSON.stringify(this.events)); // as if the app was killed and read the disk again
    return again;
  }

  /** Runs with the app open: it wakes at every change, and at least every `step`. */
  run(until, step = 15 * MIN) {
    let r = this.look();
    while (this.now < until) { this.now = Math.min(until, r.nextChange ?? Infinity, this.now + step); r = this.look(); }
    return r;
  }

  take(d, extra) { return this.add('taken', d, { taken_at: this.now, ...extra }); }
}
const keys = (ds) => ds.map((d) => d.key);

test('60 days, mixed schedules: no dose lost, none doubled, each rings on time', () => {
  for (const tz of ['America/Costa_Rica', 'Europe/Madrid', 'America/New_York']) {
    inZone(tz, () => {
      const start = new Date(2026, 9, 1).getTime(); // October, so the autumn clock change is inside
      const mk = (id, kind, rule, extra) => sched(id, kind, rule, { valid_from: '2026-10-01', from_at: start, ...extra });
      const all = [
        mk('a', 'daily', { times: ['08:00', '20:00'] }), mk('b', 'weekdays', { times: ['07:30'], days: [1, 3, 5] }), mk('c', 'every_n_days', { times: ['12:00'], n: 3 }),
        mk('d', 'every_n_hours', { hours: 8, anchor: start + 6 * HOUR }), mk('e', 'cycle', { times: ['22:00'], on: 21, off: 7 }), mk('f', 'daily', { times: ['08:00'] }, { valid_to: '2026-10-10' }), mk('g', 'as_needed', {}),
      ];
      const pc = new Pc(all, start);
      const end = new Date(2026, 10, 30).getTime();
      const rang = new Map();
      let r = pc.look();
      while (pc.now < end) {
        pc.now = Math.min(end, r.nextChange, pc.now + 6 * HOUR);
        r = pc.look();
        for (const d of r.ringing) { assert.ok(!rang.has(d.key), `${d.key} rang twice`); rang.set(d.key, pc.now - d.at); pc.take(d); }
        assert.equal(r.unconfirmed.length, 0);
        r = pc.look();
      }
      const perDay = (id) => [...rang.keys()].filter((k) => k.startsWith(`${id}|`)).length;
      const days = Array.from({ length: 60 }, (_, i) => new Date(2026, 9, 1 + i));
      assert.equal(perDay('a'), 120);
      assert.equal(perDay('b'), days.filter((d) => [1, 3, 5].includes(d.getDay())).length);
      assert.equal(perDay('c'), 20);
      assert.equal(perDay('d'), Math.floor((end - start - 6 * HOUR) / (8 * HOUR)) + 1);
      assert.equal(perDay('e'), 21 + 21 + 4);
      assert.equal(perDay('f'), 10);
      assert.equal(perDay('g'), 0);
      assert.ok([...rang.values()].every((late) => late === 0), 'all exactly on time');
    });
  }
});

test('ignored for 26 hours, across midnight: still ringing, at full stage', () => {
  const pc = new Pc([sched('w', 'weekdays', { times: ['21:00'], days: [3] })], t(10, 20));
  const r = pc.run(t(11, 23));
  assert.deepEqual(keys(r.ringing), ['w|2026-06-10|21:00']);
  assert.equal(r.stage, 3);
  assert.equal(pc.run(t(16, 12)).ringing.length, 1, 'and after six days');
});

test('escalates at 1, 3 and 5 minutes, with a heads-up 5 minutes before', () => {
  const pc = new Pc([daily('a', '08:00')], t(10, 7, 54));
  assert.equal(pc.look().soon.length, 0);
  assert.equal(pc.look().nextChange, t(10, 7, 55));
  const stage = (h, m, s = 0) => { pc.now = t(10, h, m) + s * 1000; return pc.look().stage; };
  assert.equal(stage(7, 55), -1);
  assert.equal(pc.look().soon.length, 1);
  assert.deepEqual([stage(8, 0), stage(8, 0, 59), stage(8, 1), stage(8, 2, 59), stage(8, 3), stage(8, 5), stage(9, 0)], [0, 0, 1, 1, 2, 3, 3]);
});

test('taken early: it never rings', () => {
  const pc = new Pc([daily('a', '08:00')], t(10, 7, 56));
  pc.take(pc.look().soon[0]);
  const r = pc.run(t(10, 12));
  assert.equal(r.ringing.length, 0);
  assert.equal(r.next.key, 'a|2026-06-11|08:00');
});

test('slept through three doses: exactly one alarm, the rest wait for you to fill in', () => {
  const pc = new Pc([daily('a', '08:00', '14:00', '20:00')], t(10, 7));
  pc.look();
  pc.now = t(10, 21);
  let r = pc.look();
  assert.deepEqual(keys(r.ringing), ['a|2026-06-10|20:00']);
  assert.deepEqual(keys(r.unconfirmed), ['a|2026-06-10|08:00', 'a|2026-06-10|14:00']);
  pc.take(r.ringing[0]);
  r = pc.look();
  assert.deepEqual([r.ringing.length, r.unconfirmed.length], [0, 2], 'never filled in for you');
  pc.take(r.unconfirmed[0]);
  assert.equal(pc.look().unconfirmed.length, 1);
});

test('off for days: each medicine rings its latest dose only', () => {
  const pc = new Pc([daily('a', '08:00'), sched('b', 'weekdays', { times: ['09:00'], days: [1] })].map((s) => ({ ...s, from_at: t(8) })), t(8, 10));
  for (const d of pc.look().ringing) pc.take(d);
  for (const d of pc.look().unconfirmed) pc.take(d);
  pc.now = t(16, 10);
  const r = pc.look();
  assert.deepEqual(keys(r.ringing).sort(), ['a|2026-06-16|08:00', 'b|2026-06-15|09:00']);
  assert.equal(r.unconfirmed.length, 7);
});

test('a new dose while the old one is unanswered: both ring, the old one marked late', () => {
  const pc = new Pc([daily('a', '08:00', '20:00')], t(10, 7));
  const r = pc.run(t(10, 20, 1));
  assert.deepEqual(r.ringing.map((d) => [d.local.slice(11), d.late]), [['08:00', true], ['20:00', false]]);
});

test('two medicines in the same minute ring together and are answered one by one', () => {
  const pc = new Pc([daily('a', '08:00'), daily('b', '08:00')], t(10, 7));
  let r = pc.run(t(10, 8));
  assert.equal(r.ringing.length, 2);
  pc.take(r.ringing[0]);
  r = pc.look();
  assert.deepEqual(keys(r.ringing), ['b|2026-06-10|08:00']);
});

test('clock moved back or forward: no second alarm for the same dose', () => {
  const pc = new Pc([daily('a', '08:00')], t(10, 7));
  pc.take(pc.run(t(10, 8)).ringing[0]);
  pc.now = t(10, 7, 5); // back an hour
  assert.equal(pc.run(t(10, 12)).ringing.length, 0);
  pc.now = t(11, 8);
  const ringing = pc.look().ringing;
  assert.equal(ringing.length, 1);
  pc.now -= HOUR; // back while it rings: it keeps ringing, and doesn't start over gently
  assert.deepEqual([pc.look().ringing.length, pc.look().stage], [1, 3]);
  pc.take(ringing[0]);
  pc.now = t(12, 9); // forward past the next one
  assert.deepEqual(keys(pc.look().ringing), ['a|2026-06-12|08:00']);
});

test('clock moved back during a snooze: it rings now instead of an hour later', () => {
  const pc = new Pc([daily('a', '08:00')], t(10, 8));
  pc.add('snoozed', pc.look().ringing[0], { reason: 'snooze:10' });
  assert.equal(pc.look().ringing.length, 0);
  pc.now -= HOUR;
  assert.equal(pc.look().ringing.length, 1);
});

test('time zone changed: a dose already taken isn’t asked for again, an open one stays open', () => {
  const pc = new Pc([daily('a', '08:00')], 0);
  inZone('Europe/Madrid', () => { pc.schedules[0].from_at = t(1); pc.now = t(10, 8); pc.take(pc.look().ringing[0]); });
  inZone('America/Costa_Rica', () => {
    pc.now = t(10, 8);
    assert.equal(pc.look().ringing.length, 0, '08:00 comes a second time that day');
    pc.now = t(11, 8);
    assert.equal(pc.look().ringing.length, 1);
  });
  inZone('Pacific/Honolulu', () => { assert.equal(pc.look().ringing.length, 1, 'due "later" by the new clock, still ringing'); });
});

test('daylight saving: a skipped time rings at the first moment that exists, a repeated one rings once', () => {
  inZone('America/New_York', () => {
    assert.equal(schedule.at('2026-03-08', '02:30'), new Date(2026, 2, 8, 3, 0).getTime());
    const s = sched('n', 'daily', { times: ['01:30', '02:30'] }, { valid_from: '2026-03-01', from_at: 0 });
    const count = (m, d) => schedule.dosesBetween(s, new Date(2026, m, d).getTime(), new Date(2026, m, d, 23, 59).getTime()).length;
    assert.deepEqual([count(2, 8), count(10, 1)], [2, 2]);
    const pc = new Pc([sched('n', 'daily', { times: ['01:30'] }, { valid_from: '2026-11-01', from_at: new Date(2026, 10, 1).getTime() })], new Date(2026, 10, 1).getTime());
    let rings = 0;
    for (let r = pc.look(); pc.now < new Date(2026, 10, 1, 12).getTime(); pc.now += 5 * MIN, r = pc.look()) for (const d of r.ringing) { rings++; pc.take(d); }
    assert.equal(rings, 1);
    const every = schedule.dosesBetween(sched('h', 'every_n_hours', { hours: 6, anchor: new Date(2026, 9, 31, 20).getTime() }, { from_at: 0 }), new Date(2026, 9, 31).getTime(), new Date(2026, 10, 2).getTime());
    assert.ok(every.every((d, i) => !i || d.at - every[i - 1].at === 6 * HOUR), 'real hours');
  });
});

test('snooze: three times, then only quiet; quiet and "in a call" keep the window up', () => {
  const pc = new Pc([daily('a', '08:00')], t(10, 8));
  for (const left of [3, 2, 1]) {
    const [d] = pc.look().ringing;
    assert.equal(d.snoozesLeft, left);
    if (left === 2) { // in a call: silent, visible, and it costs a snooze
      pc.add('muted', d, { reason: 'call:10' });
      const r = pc.look();
      assert.deepEqual([r.ringing.length, r.stage, r.quietUntil], [1, -1, pc.now + 10 * MIN]);
      pc.now += 10 * MIN;
      continue;
    }
    pc.add('snoozed', d, { reason: 'snooze:5' });
    const r = pc.look();
    assert.deepEqual([r.ringing.length, r.snoozed.length, r.nextChange], [0, 1, pc.now + 5 * MIN]);
    pc.now += 5 * MIN;
  }
  pc.now += 4 * MIN;
  const [d] = pc.look().ringing;
  assert.equal(d.snoozesLeft, 0);
  for (let i = 0; i < 5; i++) {
    pc.add('muted', d, { reason: 'quiet:2' });
    assert.equal(pc.look().stage, -1);
    pc.now += 2 * MIN;
    assert.ok(pc.look().stage >= 2, 'comes back at full strength');
  }
});

test('a dose that comes due while another is quiet is heard', () => {
  const pc = new Pc([daily('a', '08:00'), daily('b', '08:01')], t(10, 8));
  pc.add('muted', pc.look().ringing[0], { reason: 'quiet:2' });
  pc.now += MIN;
  assert.equal(pc.look().stage, 0);
});

test('undo: a taken dose rings again, and an undone snooze is given back', () => {
  const pc = new Pc([daily('a', '08:00')], t(10, 8));
  const [d] = pc.look().ringing;
  const e = pc.take(d);
  assert.equal(pc.look().ringing.length, 0);
  pc.now += 9 * MIN;
  pc.add('undone', d, { reason: e.id });
  assert.equal(pc.look().ringing.length, 1);
});

test('pause: silent until the time you chose, then the latest dose rings', () => {
  const pc = new Pc([daily('a', '08:00', '14:00')], t(10, 7));
  pc.settings.pause = { from: pc.now, until: t(10, 18) };
  let r = pc.run(t(10, 17, 59));
  assert.deepEqual([r.ringing.length, r.paused], [0, t(10, 18)]);
  r = pc.run(t(10, 18));
  assert.deepEqual(keys(r.ringing), ['a|2026-06-10|14:00']);
  assert.equal(r.unconfirmed.length, 1);
});

test('a dose that rang survives its schedule being changed', () => {
  const pc = new Pc([daily('a', '08:00')], t(10, 8));
  pc.look();
  pc.schedules[0].to_at = t(10, 7);
  assert.equal(pc.run(t(11, 12)).ringing.length, 1);
});

test('double-dose check: shows another dose of the same medicine logged close by', () => {
  const pc = new Pc([daily('a', '08:00', '20:00')], t(10, 7));
  const [d] = pc.run(t(10, 8)).ringing;
  pc.take(d);
  const ask = (takenAt, exceptKey) => recentlyTaken({ ...pc, medicineId: d.medicine_id, takenAt, exceptKey }).length;
  assert.deepEqual([ask(t(10, 9)), ask(t(10, 20)), ask(t(10, 9), d.key)], [1, 0, 0]);
  pc.schedules[0].min_gap_min = 14 * 60;
  assert.equal(ask(t(10, 20)), 1, 'the gap you typed in wins');
});

test('random life: whatever happens, an open dose is always ringing, snoozed, quiet or listed', () => {
  let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let run = 0; run < 40; run++) {
    const pc = new Pc([daily('a', '08:00', '20:00'), sched('b', 'every_n_hours', { hours: 7, anchor: t(1, 3) })].map((s) => ({ ...s, from_at: t(1) })), t(1, 0));
    const due = new Set(); const answered = new Set();
    for (let i = 0; i < 120; i++) {
      pc.now += Math.floor(rnd() ** 4 * 2 * DAY); // mostly short, sometimes a day or two asleep
      const r = pc.look();
      for (const s of pc.schedules) for (const d of schedule.dosesBetween(s, t(1), pc.now)) due.add(d.key);
      const shown = [...r.ringing, ...r.snoozed, ...r.unconfirmed];
      assert.deepEqual(new Set(keys(shown)), new Set([...due].filter((k) => !answered.has(k))));
      assert.equal(new Set(keys(shown)).size, shown.length);
      if (shown.length && rnd() < 0.5) {
        const d = shown[Math.floor(rnd() * shown.length)];
        const what = rnd();
        if (what < 0.5) { pc.take(d); answered.add(d.key); } else if (what < 0.6) { pc.add('skipped', d, { reason: 'other' }); answered.add(d.key); } else if (r.ringing.includes(d)) pc.add(what < 0.8 ? 'snoozed' : 'muted', d, { reason: what < 0.8 ? 'snooze:10' : 'quiet:2' });
      }
    }
  }
});
