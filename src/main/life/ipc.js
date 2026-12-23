// What the Life pages can ask for. Everything that comes in is checked here or in the module it goes to.
const { parseLine } = require('./capture');
const { wakeResult } = require('../core/alarms/windows-helpers');
const { COLOURS, SHAPES } = require('./meds');

const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const answerOpts = (o) => ({ ...(Number.isFinite(obj(o).at) && { at: o.at }), confirmed: obj(o).confirmed === true });

function registerLifeIpc({ ipcMain, meds, alarms, alarmWindows, helpers, health, isWindows }) {
  const handle = (channel, fn) => ipcMain.handle(channel, (_e, ...args) => fn(...args));
  const page = () => ({
    medicines: meds.list(), today: meds.day(), unconfirmed: (alarms.state?.unconfirmed || []).map((d) => ({ ...d, ...meds.describe(d) })),
    open: [...(alarms.state?.ringing || []), ...(alarms.state?.snoozed || [])].map((d) => d.key),
    status: alarms.status(), settings: meds.settings(), colours: COLOURS, shapes: SHAPES, isWindows,
  });

  handle('meds:page', page);
  handle('meds:health', health);
  handle('meds:save', (input) => { const m = meds.save(obj(input)); alarms.check(); return m; });
  handle('meds:setStatus', (id, status) => { const m = meds.setStatus(str(id, 60), str(status, 10)); alarms.check(); return m; });
  handle('meds:removeDraft', (id) => meds.removeDraft(str(id, 60)));
  handle('meds:taken', (key, o) => alarms.taken(str(key, 120), answerOpts(o)));
  handle('meds:skip', (key, reason) => alarms.skip(str(key, 120), str(reason, 20)));
  handle('meds:takeNow', (id, o) => {
    const s = meds.current(str(id, 60));
    if (s?.kind !== 'as_needed') throw new Error('This medicine has set times. Use the dose in today’s list.');
    return alarms.takeNow(s, answerOpts(o));
  });
  handle('meds:undo', (event) => alarms.undo(str(event, 60)));
  handle('meds:correct', (event) => alarms.correct(str(event, 60)));
  handle('meds:history', (o) => meds.history({ medicineId: str(obj(o).medicineId, 60) || null, before: Number(obj(o).before) || Infinity, limit: 100 }));
  handle('meds:pauseUntil', (t) => alarms.pauseUntil(t == null ? null : Number(t)));
  handle('meds:settings', async (patch) => {
    const p = obj(patch);
    const next = meds.setSettings(Object.fromEntries(['maxSnoozes', 'volumeCap', 'volumeAssist', 'wake'].filter((k) => k in p).map((k) => [k, p[k]])));
    if ('wake' in p) await helpers.planWake(true);
    alarms.check();
    return next;
  });
  /** One line → a filled-in form. Nothing is saved. */
  handle('meds:parse', (text) => {
    const r = parseLine(str(text, 300));
    if (r.kind === 'medicine') return r;
    return { ...r, kind: 'medicine', medicine: { name: r.title, strength: null, amount: null, instructions: null, times: r.time ? [r.time] : [] } };
  });

  // --- checks you can run
  handle('meds:testAlarm', () => { alarms.startTest({ key: 'test', name: 'Test alarm', strength: null, amount: 'Gentle, then louder, then harsh', instructions: null, at: Date.now(), late: false, snoozesLeft: 0 }); return true; });
  handle('meds:heardIt', (yes) => { meds.setSettings({ soundTestedAt: yes === true ? Date.now() : null }); return true; });
  handle('meds:readVolume', () => helpers.volume.get());
  handle('meds:wakeTest', async () => {
    const planned = Date.now() + 2 * 60 * 1000;
    await helpers.wake.set([planned]);
    helpers.testingWake = { planned, resumed: null };
    meds.setSettings({ wakeTest: { planned, resumed: null, pending: true } });
    helpers.wake.sleep().catch((err) => console.error('sleep:', err.message)); // resolves after waking up
    return true;
  });
  helpers.onResume = () => {
    const t = helpers.testingWake;
    if (!t) return;
    helpers.testingWake = null;
    meds.setSettings({ wakeTest: { at: Date.now(), ...wakeResult({ planned: t.planned, resumed: Date.now() }) } });
    helpers.planWake(true);
  };

  // --- the alarm's own window: only it may use these
  ipcMain.on('alarm:beat', (e, v) => { if (e.sender === alarmWindows.window?.webContents) alarms.heartbeat({ audio: obj(v).audio !== false }); });
  ipcMain.handle('alarm:answer', (e, what, ...a) => {
    if (!alarmWindows.owns(e.sender)) throw new Error('Not allowed.');
    if (alarms.view().test) { if (what === 'taken') alarms.endTest(); return true; }
    switch (what) {
      case 'taken': return alarms.taken(str(a[0], 120), answerOpts(a[1]));
      case 'skip': return alarms.skip(str(a[0], 120), str(a[1], 20));
      case 'undo': return alarms.undo(str(a[0], 60));
      case 'snooze': return alarms.snooze(Number(a[0]));
      case 'call': return alarms.call();
      case 'quiet': return alarms.quiet();
      default: throw new Error('Unknown answer.');
    }
  });
}

module.exports = { registerLifeIpc };
