// The alarm's edges with the rest of the app: updates, helpers, the check-in at midnight, privacy.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const { Volume, Wake, runner, wakeResult } = require('../src/main/core/alarms/windows-helpers');
const { Reminders } = require('../src/main/gym/reminders');

function withUpdater(hold, fn) {
  const calls = []; const on = {};
  const autoUpdater = { on: (e, f) => { on[e] = f; }, checkForUpdates: async () => {}, quitAndInstall: () => calls.push('install') };
  const load = Module._load;
  Module._load = function (id, ...rest) { return id === 'electron-updater' ? { autoUpdater } : load.call(this, id, ...rest); };
  try {
    const { createUpdater } = require('../src/main/core/updater');
    const u = createUpdater({ app: { isPackaged: true }, getSettings: () => ({}), onChange: () => {}, hold });
    on['update-downloaded']({ version: '9.9.9' });
    fn(u, calls, autoUpdater);
  } finally { Module._load = load; }
}

test('an update that is ready doesn’t install while an alarm rings or a dose is close', () => {
  let near = true;
  withUpdater(() => near, (u, calls, auto) => {
    assert.equal(u.install(), false);
    u.beforeQuit();
    assert.deepEqual([calls.length, auto.autoInstallOnAppQuit], [0, false], 'not on quitting either');
    near = false;
    u.beforeQuit();
    assert.equal(auto.autoInstallOnAppQuit, true);
    assert.equal(u.install(), true);
    assert.equal(calls.length, 1);
  });
});

test('volume: remembers the first level, never touches headsets, puts it back once', async () => {
  let saved = null; let now = { level: 0.2, muted: true, headset: false }; const ran = [];
  const v = new Volume({ load: () => saved, save: (x) => { saved = x; }, run: async (_s, a) => { ran.push(a.join(' ')); return a[0] === 'get' ? now : null; } });
  await v.raise(60); await v.raise(60);
  assert.deepEqual(saved, { level: 20, muted: true });
  assert.equal(ran.filter((r) => r.startsWith('raise')).length, 1);
  await v.restore(); await v.restore();
  assert.deepEqual([ran.filter((r) => r.startsWith('restore')), saved], [['restore -Level 20 -Muted 1'], null]);
  now = { level: 0.2, muted: false, headset: true };
  await v.raise(60);
  assert.equal(saved, null);
});

test('wake: at most 20 times, only when they changed, and the test result is honest', async () => {
  const ran = [];
  const w = new Wake({ name: 'Mind Gym wake', exe: 'x.exe', run: async (_s, a) => { ran.push(a); } });
  const times = Array.from({ length: 30 }, (_, i) => Date.now() + i * 3600000);
  await w.set(times); await w.set(times);
  assert.equal(ran.length, 1);
  assert.equal(ran[0][4].split(',').length, 20);
  await w.set([]);
  assert.equal(ran[1][0], 'clear');
  assert.equal(wakeResult({ planned: 0, resumed: 30000 }).ok, true);
  assert.match(wakeResult({ planned: 0, resumed: 20 * 60000 }).text, /didn’t wake up/);
  assert.match(wakeResult({ planned: 90000, resumed: -30000 }).text, /something else/);
  await assert.rejects(runner({ platform: 'linux', scripts: '' })('volume.ps1', ['get']), /only works on Windows/);
});

test('a 23:50 mandatory check-in still unanswered at midnight keeps asking until you train', () => {
  let now = new Date(2026, 5, 10, 23, 50).getTime(); let trained = 0;
  const s = { dailyReminder: true, reminderTimes: ['10:00', '23:50'], reminderDays: [3], checkinMandatory: true, checkinMinutes: 5, snoozeMinutes: 10, maxSnoozes: 2 };
  const r = new Reminders(null, { now: () => now, dateKey: (t) => new Date(t).toDateString(), getSettings: () => s, todayMs: () => trained });
  assert.equal(r.tick().fire.time, '23:50');
  now += 11 * 60000; // 00:01, a day without reminders of its own
  assert.deepEqual(r.tick().fire, { time: '23:50', mandatory: true, repeat: true });
  assert.equal(r.status().due.time, '23:50');
  assert.equal(r.tick().fire, null, 'not more often than before');
  r.snooze('23:50');
  assert.equal(r.status().due.snoozesLeft, 1);
  now += 11 * 60000;
  assert.ok(r.tick().fire);
  trained = 5 * 60000;
  now += 11 * 60000;
  assert.equal(r.tick().fire, null);
  assert.equal(r.status().due, null);
});

test('the alarm window has no other powers, and the alarm code can’t time out a dose', () => {
  const read = (...p) => fs.readFileSync(path.join(__dirname, '..', 'src', ...p), 'utf8');
  assert.deepEqual([...read('alarm-preload.js').matchAll(/ipcRenderer\.\w+\('([^']+)'/g)].map((m) => m[1]), ['alarm:state', 'alarm:beat', 'alarm:answer']);
  assert.match(read('renderer', 'alarm', 'index.html'), /connect-src 'none'/);
  assert.ok(!/require\('electron'\)/.test(read('main', 'core', 'alarms', 'engine.js') + read('main', 'core', 'alarms', 'service.js') + read('main', 'core', 'alarms', 'schedule.js')));
  assert.ok(!/anime|motion/.test(read('renderer', 'alarm', 'alarm.js')), 'the alarm never depends on an animation');
});
