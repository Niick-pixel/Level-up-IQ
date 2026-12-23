// The alarm running for real: disk, crashes, a dead window, a full disk, sleeping, updates.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import lifeDb from '../src/main/life/db.js';
import medsModule from '../src/main/life/meds.js';
import serviceModule from '../src/main/core/alarms/service.js';

const { LifeDb } = lifeDb; const { Meds, units } = medsModule; const { AlarmService } = serviceModule;
const T = (d, h = 0, m = 0) => new Date(2026, 5, d, h, m).getTime();
const input = (over = {}, schedule = {}) => ({ name: 'Samplex', strength: '50 mg', active: true, ...over, schedule: { kind: 'daily', times: ['08:00', '20:00'], amount: '1 tablet', valid_from: '2026-06-10', ...schedule } });

/** One PC. start() and kill() are the app opening and dying; the folder is the disk. */
class Pc {
  constructor(t, now, { live = true } = {}) {
    this.dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-alarm-'));
    this.calls = []; this.up = false; this.live = live;
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now });
    this.mono = 0;
    t.after(() => { this.kill(); mock.timers.reset(); });
    this.start();
  }

  start({ life = true } = {}) {
    this.life = life ? new LifeDb(this.dir) : null;
    this.meds = new Meds({ getLife: () => this.life, dir: this.dir });
    const log = (name) => (...a) => { this.calls.push([name, ...a]); };
    this.alarm = new AlarmService({
      source: this.meds.source(), mono: () => this.mono,
      window: { show: (v) => { this.up = true; log('show')(v); }, update: log('update'), hide: () => { this.up = false; log('hide')(); }, restart: log('restart'), isUp: () => this.up },
      note: log('note'), beep: log('beep'), keepAwake: log('awake'), flash: log('flash'), volume: log('volume'), active: log('active'),
    });
    this.alarm.start();
  }

  kill() { this.alarm?.stop(); this.life?.close(); this.alarm = this.life = null; this.up = false; }

  /** Awake: timers run. The window sends its heartbeat if it's alive. */
  run(ms) { for (let left = ms; left > 0; left -= 5000) { const step = Math.min(5000, left); this.mono += step; if (this.live) this.alarm.heartbeat({ audio: this.audio }); mock.timers.tick(step); } }

  /** Asleep: the clock moves, nothing runs, then Windows says "resume". */
  sleepUntil(t) { mock.timers.setTime(t); this.alarm.check(); }

  get ringing() { return this.alarm.state.ringing.map((d) => d.local.slice(5)); }

  count(name) { return this.calls.filter(([n]) => n === name).length; }
}
const quiet = (fn) => { const e = console.error; console.error = () => {}; try { return fn(); } finally { console.error = e; } };

test('rings on time, awake and flashing, and stops only when answered', (t) => {
  const pc = new Pc(t, T(10, 7, 50));
  const m = pc.meds.save(input()); pc.alarm.check();
  assert.equal(m.next.local, '2026-06-10 08:00');
  pc.run(6 * 60000);
  assert.equal(pc.count('note'), 1, 'one heads-up');
  assert.equal(pc.up, false);
  pc.run(4 * 60000);
  assert.equal(pc.up, true);
  assert.deepEqual(pc.life.doseEvents().map((e) => e.type), ['rang'], 'on disk before the window was asked to ring');
  assert.ok(pc.calls.some(([n, v]) => n === 'awake' && v === true));
  assert.equal(pc.calls.some(([n]) => n === 'flash'), false);
  pc.run(61000);
  assert.ok(pc.calls.some(([n, v]) => n === 'flash' && v === true));
  assert.equal(pc.calls.some(([n]) => n === 'volume'), false);
  pc.run(121000);
  assert.ok(pc.calls.some(([n, v]) => n === 'volume' && v === true));
  assert.deepEqual(pc.alarm.taken(pc.alarm.state.ringing[0].key).ask, undefined);
  assert.equal(pc.alarm.view().answered[0].type, 'taken');
  assert.ok(pc.calls.some(([n, v]) => n === 'volume' && v === false), 'the volume goes back');
  pc.run(15000);
  assert.equal(pc.up, false);
});

test('killed in every state, it carries on where it was', (t) => {
  const pc = new Pc(t, T(10, 7, 50));
  pc.meds.save(input()); pc.alarm.check();
  const restart = () => { pc.kill(); pc.start(); };
  restart(); // scheduled
  assert.equal(pc.alarm.state.next.local, '2026-06-10 08:00');
  pc.run(10 * 60000 + 200 * 1000);
  restart(); // ringing, harsh
  assert.deepEqual([pc.up, pc.alarm.state.stage], [true, 2]);
  pc.alarm.snooze(10);
  restart(); // snoozed
  assert.deepEqual([pc.up, pc.alarm.state.snoozed.length], [false, 1]);
  pc.run(10 * 60000);
  assert.equal(pc.up, true);
  pc.alarm.call();
  restart(); // muted: visible, silent
  assert.deepEqual([pc.up, pc.alarm.state.stage], [true, -1]);
  const { event } = pc.alarm.taken(pc.alarm.state.ringing[0].key);
  restart(); // taken
  assert.equal(pc.alarm.state.ringing.length, 0);
  pc.alarm.undo(event);
  restart(); // undone
  assert.equal(pc.up, true);
  pc.alarm.skip(pc.alarm.state.ringing[0].key, 'doctor');
  restart(); // skipped
  assert.equal(pc.up, false);
  assert.equal(new Set(pc.life.doseEvents().map((e) => e.dose_key)).size, 1);
});

test('slept through three doses: one alarm on waking, two to fill in', (t) => {
  const pc = new Pc(t, T(10, 7));
  pc.meds.save(input({}, { times: ['08:00', '12:00', '20:00'] })); pc.alarm.check();
  pc.sleepUntil(T(10, 22));
  assert.deepEqual([pc.ringing, pc.alarm.state.unconfirmed.length], [['06-10 20:00'], 2]);
  pc.alarm.taken(pc.alarm.state.unconfirmed[0].key, { at: T(10, 8, 5) });
  assert.equal(pc.alarm.state.unconfirmed.length, 1);
  assert.equal(pc.up, true);
});

test('a window that was closed comes back, a dead one is rebuilt, and silence is covered with beeps', (t) => {
  const pc = new Pc(t, T(10, 7, 59));
  pc.meds.save(input()); pc.alarm.check();
  pc.run(65000);
  pc.up = false; // you closed it
  pc.run(10000);
  assert.equal(pc.up, true, 'back within 10 seconds');
  pc.live = false; // it crashed
  pc.run(20000);
  assert.ok(pc.count('restart') >= 1);
  assert.ok(pc.count('beep') >= 1, 'the PC beeps meanwhile');
  pc.live = true; pc.run(10000);
  const beeps = pc.count('beep'); pc.run(10000);
  assert.equal(pc.count('beep'), beeps, 'and stops once the window sounds again');
  pc.audio = false; pc.run(15000);
  assert.ok(pc.count('beep') > beeps, 'no audio: beeps');
  pc.alarm.quiet(); const n = pc.count('beep'); pc.run(20000);
  assert.equal(pc.count('beep'), n, 'quiet is quiet');
});

test('a disk that refuses to save can’t silence it, and nothing is lost when it recovers', (t) => quiet(() => {
  const pc = new Pc(t, T(10, 7, 59));
  pc.meds.save(input()); pc.alarm.check();
  const real = pc.life.addDoseEvent;
  pc.life.addDoseEvent = () => { throw new Error('disk full'); };
  pc.run(65000);
  assert.equal(pc.up, true);
  assert.equal(pc.alarm.view().unsaved, true, 'and it says so');
  assert.equal(pc.alarm.taken(pc.alarm.state.ringing[0].key).saved, false);
  assert.equal(pc.alarm.state.ringing.length, 0, 'your answer counts');
  pc.life.addDoseEvent = real;
  pc.run(20000);
  assert.deepEqual(pc.life.doseEvents().map((e) => e.type), ['rang', 'taken']);
}));

test('life.db can’t be opened: it still rings, and the answer is merged later', (t) => {
  const pc = new Pc(t, T(10, 7, 50));
  pc.meds.save(input()); pc.alarm.check();
  pc.kill(); pc.start({ life: false });
  pc.run(10 * 60000 + 5000);
  assert.equal(pc.up, true);
  assert.equal(pc.alarm.view().doses[0].name, 'Samplex');
  pc.alarm.taken(pc.alarm.state.ringing[0].key);
  pc.kill(); pc.start();
  assert.equal(pc.alarm.state.ringing.length, 0);
  assert.deepEqual(pc.life.doseEvents().map((e) => e.type), ['rang', 'taken']);
});

test('updates wait: near a dose, while it rings, and while it’s snoozed', (t) => {
  const pc = new Pc(t, T(10, 7));
  pc.meds.save(input()); pc.alarm.check();
  assert.equal(pc.alarm.busy(), false);
  pc.run(31 * 60000); assert.equal(pc.alarm.busy(), true, 'a dose within 30 minutes');
  pc.run(30 * 60000); assert.equal(pc.alarm.busy(), true, 'ringing');
  pc.alarm.snooze(5); assert.equal(pc.alarm.busy(), true, 'snoozed');
  pc.alarm.taken(pc.alarm.state.snoozed[0].key); assert.equal(pc.alarm.busy(), false);
});

test('double dose: asks before saving, and only your yes saves it', (t) => {
  const pc = new Pc(t, T(10, 7, 59));
  pc.meds.save(input({}, { times: ['08:00', '14:00'] })); pc.alarm.check();
  pc.run(65000);
  pc.alarm.taken(pc.alarm.state.ringing[0].key);
  pc.sleepUntil(T(10, 14));
  const late = pc.alarm.state.ringing[0].key;
  pc.alarm.correct(pc.life.doseEvents().find((e) => e.type === 'taken').id);
  pc.alarm.taken(pc.alarm.state.ringing[0].key, { at: T(10, 12) }); // the 08:00 one, really taken at noon
  const r = pc.alarm.taken(late);
  assert.equal(r.ask[0].takenAt, T(10, 12));
  assert.equal(pc.alarm.state.ringing.length, 1, 'nothing saved yet');
  pc.alarm.taken(late, { confirmed: true });
  assert.equal(pc.alarm.state.ringing.length, 0);
});

test('snoozes run out, quiet doesn’t, and undo has a limit', (t) => {
  const pc = new Pc(t, T(10, 8));
  pc.meds.save(input({}, { times: ['08:01'] })); pc.alarm.check();
  pc.run(61000);
  for (let i = 0; i < 3; i++) { pc.alarm.snooze(5); pc.run(5 * 60000 + 1000); }
  assert.throws(() => pc.alarm.snooze(5), /No snoozes left/);
  assert.throws(() => pc.alarm.call(), /No snoozes left/);
  pc.alarm.quiet(); pc.alarm.quiet();
  assert.equal(pc.alarm.view().canSnooze, false);
  assert.throws(() => pc.alarm.skip(pc.alarm.state.ringing[0].key, 'nah'), /reason/);
  const { event } = pc.alarm.taken(pc.alarm.state.ringing[0].key);
  pc.run(11 * 60000);
  assert.throws(() => pc.alarm.undo(event), /10 minutes/);
});

test('drafts never ring; changing the time doesn’t repeat a dose already taken early', (t) => {
  const pc = new Pc(t, T(10, 7, 50));
  const draft = pc.meds.save(input({ active: false }));
  pc.alarm.check(); pc.run(15 * 60000);
  assert.equal(pc.up, false);
  assert.equal(draft.status, 'draft');
  pc.meds.removeDraft(draft.id);
  mock.timers.setTime(T(11, 7, 56));
  const m = pc.meds.save(input()); pc.alarm.check();
  pc.alarm.taken(pc.alarm.state.soon[0].key);
  pc.meds.save({ ...input({ id: m.id }, { instructions: 'with food' }) }); pc.alarm.check();
  pc.run(10 * 60000);
  assert.equal(pc.up, false);
  assert.throws(() => pc.meds.removeDraft(m.id), /Only a draft/);
  pc.meds.setStatus(m.id, 'paused'); pc.sleepUntil(T(11, 21));
  assert.equal(pc.up, false);
  pc.meds.setStatus(m.id, 'active'); pc.alarm.check();
  assert.deepEqual([pc.ringing.length, pc.alarm.state.unconfirmed.length], [0, 0], 'nothing from while it was paused');
});

test('stock counts what was taken, undo puts it back, and it warns in time', (t) => {
  const pc = new Pc(t, T(10, 8));
  const m = pc.meds.save(input({ stock: 5, refill_at: 3 }, { kind: 'as_needed', amount: '2 tablets', min_gap_min: 240 }));
  const s = pc.meds.current(m.id);
  pc.alarm.check();
  const { event } = pc.alarm.takeNow(s);
  assert.deepEqual([pc.meds.get(m.id).stockLeft, pc.meds.get(m.id).refill], [3, true]);
  assert.equal(pc.alarm.takeNow(s).ask.length, 1, 'inside the gap you set');
  pc.alarm.undo(event);
  assert.equal(pc.meds.get(m.id).stockLeft, 5);
  assert.equal(pc.meds.day().length, 0);
  assert.deepEqual(pc.meds.history().map((x) => x.takenBack), [true], 'the entry stays in the history');
  assert.deepEqual(['2 tablets', '1/2 tablet', '0,5 ml', 'media pastilla', 'some drops', '10 drops'].map(units), [2, 0.5, 0.5, 0.5, null, 10]);
});

test('forms: wrong input is refused with a readable sentence', (t) => {
  const pc = new Pc(t, T(10, 8));
  const bad = (i, re) => assert.throws(() => pc.meds.save(i), re);
  bad(input({ name: ' ' }), /called/); bad(input({}, { times: [] }), /one time/); bad(input({}, { times: ['25:00'] }), /one time/);
  bad(input({}, { amount: '' }), /one dose/); bad(input({}, { kind: 'weekdays', days: [] }), /one day/); bad(input({}, { kind: 'cycle', on: 21, off: 0 }), /Days off/);
  bad(input({}, { valid_to: '2026-06-01' }), /before the start/); bad(input({ stock: 'x' }), /stock/); bad(input({}, { kind: 'every_n_hours', hours: 8 }), /first dose/);
  assert.equal(pc.meds.list().length, 0);
});

test('the test alarm reaches every stage and logs nothing; a real dose takes over', (t) => {
  const pc = new Pc(t, T(10, 7, 59));
  pc.meds.save(input()); pc.alarm.check();
  pc.alarm.startTest({ key: 'test', name: 'Test' });
  assert.deepEqual([pc.up, pc.alarm.view().test], [true, true]);
  pc.run(12000);
  assert.equal(pc.alarm.view().stage, 2);
  assert.equal(pc.life.doseEvents().length, 0);
  pc.run(50000);
  assert.deepEqual([pc.alarm.view().test, pc.alarm.view().doses[0].name], [false, 'Samplex']);
  pc.alarm.endTest();
  assert.equal(pc.up, true);
});
