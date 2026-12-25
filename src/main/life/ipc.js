// What the Life pages can ask for. Everything that comes in is checked here or in the module it goes to.
const { parseLine } = require('./capture');
const { wakeResult } = require('../core/alarms/windows-helpers');
const { COLOURS, SHAPES } = require('./meds');

/** A QR code as one SVG path, a unit square per dark module. */
function qrPath(text) {
  const qr = require('qrcode-generator')(0, 'M');
  qr.addData(text); qr.make();
  const n = qr.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return { size: n, d };
}

const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const answerOpts = (o) => ({ ...(Number.isFinite(obj(o).at) && { at: o.at }), confirmed: obj(o).confirmed === true });

/** Today, plans, habits and the rest. `space` is null when life.db couldn't be opened. */
function registerSpaceIpc({ ipcMain, space, alarms, capture, saveFile, safety = null }) {
  const on = (name, fn, { quiet = false } = {}) => ipcMain.handle(`life:${name}`, async (_e, ...a) => {
    if (!space) throw new Error('Your Life data couldn’t be opened. Me → Your data has your backups.');
    const r = await fn(...a);
    if (!quiet) { space.touch(); alarms.check(); }
    return r;
  });
  const read = (name, fn) => on(name, fn, { quiet: true });
  const { plans, day } = space || {};
  const id = (v) => str(v, 60);

  read('today', () => ({ ...space.today(), dose: alarms.status().next, never: space.neverCount() }));
  read('parse', (t) => space.parse(t));
  read('dump', (t) => space.dump(t));
  on('save', (items) => { const r = space.save(items); return { ...r, undo: r.made.length === 1 && r.made[0][0] === 'plan' ? plans.last() : null }; });
  on('layout', (l) => space.setLayout(l));
  on('todayAll', (what) => space.todayAll(what));
  on('me', (p) => space.setMe(obj(p)));
  on('goals', (p) => day.setGoals(obj(p)));

  read('plans', (from, to) => plans.between(from, to));
  read('week', (start) => space.week(start));
  read('year', (y) => space.yearPage(Math.round(Number(y))));
  read('day', (d) => space.dayView(d));
  on('wheel', (m, scores) => day.setWheel(str(m, 7), obj(scores)));
  on('startYear', (y, o) => { if (obj(o).carry === true) safety?.(); return space.startYear(Math.round(Number(y)), { carry: obj(o).carry === true }); });
  on('undoStartYear', (x) => space.undoStartYear(obj(x)));
  read('newYear', () => space.newYear.page());
  on('saveNewYear', (x) => { safety?.(); return space.newYear.save(obj(x)); }); // a full copy first
  on('undoNewYear', () => space.newYear.undo());
  on('newYearLater', () => space.newYear.later());
  on('newYearNever', () => space.newYear.never());
  read('closePage', () => space.closePage());
  read('trends', (n) => space.trends(n));
  read('find', (q) => space.find(q));
  read('map', (y) => (obj(y).project ? space.maps.forProject(id(y.project)) : space.maps.forYear(Math.min(2200, Math.max(1900, Math.round(Number(y)) || new Date().getFullYear())))));
  read('saveMap', (i, nodes) => space.maps.save(id(i), nodes)); // only the Maps page shows it, so nothing else redraws
  const { notes } = space || {};
  read('notes', (o) => ({ notes: notes.list({ q: str(obj(o).q), tag: str(obj(o).tag, 60) }), tags: notes.tags() }));
  read('note', (i) => notes.get(id(i)));
  read('addNote', (x) => notes.create(obj(x)));
  read('saveNote', (i, x) => notes.save(id(i), obj(x)));
  read('pinNote', (i, yes) => notes.pin(id(i), yes === true));
  read('dailyNote', (d, t) => notes.daily(d, str(t)));
  read('removeNote', (i) => notes.remove(id(i)));
  read('restoreNote', (n) => notes.restore(obj(n)));
  read('linkNote', (i, k, r) => notes.link(id(i), str(k, 10), id(r)));
  read('unlinkNote', (i, k, r) => notes.unlink(id(i), str(k, 10), id(r)));
  read('notesAbout', (k, r) => notes.about(str(k, 10), id(r)));
  read('linkable', (q) => space.linkable(q));
  read('saveFile', (name, kind, data) => saveFile(str(name, 80), kind, data));
  read('home', () => ({ ...space.home(), dose: alarms.status().next }));
  read('calendar', (m) => space.calendar(str(m, 7)));
  const { goals, focus } = space || {};
  read('path', (i) => ({ ...goals.path(id(i)), today: day.today() }));
  on('addStep', (g, x) => goals.add(id(g), obj(x)));
  on('splitGoal', (g, x) => goals.split(id(g), { ...obj(x), today: day.today() }));
  on('editStep', (i, x) => goals.edit(id(i), obj(x)));
  on('scheduleStep', (i, d) => goals.schedule(id(i), d));
  on('removeStep', (i) => goals.remove(id(i)));
  on('restoreSteps', (rows) => goals.restore(rows));
  const { morning } = space || {};
  read('morning', () => { const m = morning.page(); const had = new Set([...m.top.map((t) => t.text), ...m.ideas.map((x) => x.text)]); return { ...m, load: space.load(m.date), events: space.events(m.date, m.date), ideas: [...m.ideas, ...space.projects.next(m.date).filter((t) => !t.planned && !had.has(t.title)).map((t) => ({ text: t.title, from: t.project }))].slice(0, 10) }; });
  read('morningDue', () => morning.due());
  on('startDay', (x) => morning.start(obj(x)));
  on('skipMorning', () => morning.skip());
  on('addActivity', (x) => morning.addActivity(obj(x)));
  on('removeActivity', (i) => morning.removeActivity(id(i)));
  on('restoreMenu', () => morning.restoreMenu());
  read('focus', () => focus.page());
  on('startFocus', (x) => focus.start(obj(x)));
  on('pauseFocus', () => focus.pause());
  on('resumeFocus', () => focus.resume());
  on('extendFocus', (m) => focus.extend(m));
  on('finishFocus', (x) => focus.finish({ done: obj(x).done === true }));
  on('cancelFocus', () => focus.cancel());
  on('removeFocus', (i) => focus.remove(id(i)));
  on('restoreFocus', (r) => focus.restore(obj(r)));
  on('addPlan', (x) => space.addPlan(obj(x)));
  // each change returns its own number, so "Undo" in a message takes back that one
  on('editPlan', (i, d, patch, scope) => { const pid = space.editPlan(id(i), d, obj(patch), scope); return { id: pid, undo: plans.last() }; });
  on('removePlan', (i, d, scope) => { space.removePlan(id(i), d, scope); return plans.last(); });
  on('donePlan', (i, d, yes) => plans.setDone(id(i), d, yes === true));
  on('postpone', (i, d, to) => { plans.postpone(id(i), d, to); return plans.last(); });
  on('undo', (n) => plans.undo(Number.isInteger(n) ? n : null));

  on('metric', (d, kind, v) => day.setMetric(d, str(kind, 12), v));
  on('addMetric', (d, kind, by) => day.addMetric(d, str(kind, 12), Number(by) || 0));
  on('addItem', (t, o) => day.addToList(t, { sendTo: obj(o).sendTo }));
  on('editItem', (i, p) => day.editItem(id(i), obj(p)));
  on('removeItem', (i) => day.removeItem(id(i)));
  on('restoreItem', (r) => day.restoreItem(obj(r)));
  on('top', (d, slot, p) => day.setTop(d, slot, obj(p)));
  on('addHabit', (x) => space.addHabit(obj(x)));
  on('editHabit', (i, x) => space.editHabit(id(i), obj(x)));
  on('archiveHabit', (i, yes) => day.archiveHabit(id(i), yes !== false));
  on('habit', (i, d, yes, how) => day.setHabit(id(i), d, yes === true, how === 'small'));
  read('habitPage', (i) => day.habitPage(id(i)));
  read('daysOff', () => day.daysOff());
  on('addDaysOff', (a, b, why) => day.addDaysOff(a, b, why));
  on('dropDaysOff', (a, b) => day.dropDaysOff(a, b));
  on('putBackDaysOff', (xs) => day.putBackDaysOff(xs));
  on('letGo', (d) => space.letGo(d));
  on('smaller', (x) => space.smaller(obj(x)));
  const { projects, dates, reviews } = space || {};
  read('projects', () => ({ today: day.today(), goals: day.year(Number(day.today().slice(0, 4))).goals, projects: projects.list(day.today()) }));
  read('project', (i) => ({ ...projects.get(id(i), day.today()), goals: day.year(Number(day.today().slice(0, 4))).goals }));
  read('projectsOf', (g) => projects.ofGoal(id(g), day.today()));
  on('addProject', (x) => projects.create(obj(x)));
  on('editProject', (i, x) => projects.edit(id(i), obj(x)));
  on('removeProject', (i) => projects.remove(id(i)));
  on('restoreProject', (i) => projects.restore(id(i)));
  on('addTask', (p, t) => projects.addTask(id(p), t));
  on('editTask', (i, x) => projects.editTask(id(i), obj(x)));
  on('scheduleTask', (i, d) => projects.scheduleTask(id(i), d));
  on('removeTask', (i) => projects.removeTask(id(i)));
  on('restoreTask', (r) => projects.restoreTask(obj(r)));
  read('dates', () => dates.list(day.today()));
  on('addDate', (x) => dates.add(obj(x)));
  on('editDate', (i, x) => dates.edit(id(i), obj(x)));
  on('removeDate', (i) => dates.remove(id(i)));
  on('restoreDate', (r) => dates.restore(obj(r)));
  read('dateSeen', (k) => space.dateSeen(k));
  read('review', (w) => reviews.page(str(w, 10) || reviews.weekFor(day.today(), space.me().reviewDay ?? 0), day.today()));
  on('saveReview', (x) => reviews.save(obj(x)));
  on('skipReview', (w) => reviews.skip(w));
  on('weekThree', (w, slot, x) => reviews.setThree(w, slot, obj(x)));
  const cal = () => { if (!space.calendars) throw new Error('Calendars aren’t available right now.'); return space.calendars; };
  read('calendars', () => cal().status());
  on('addCalendar', (link, name) => cal().add(str(link, 2000), str(name, 60)));
  on('editCalendar', (i, x) => cal().edit(id(i), obj(x)));
  on('removeCalendar', (i) => cal().remove(id(i)));
  on('refreshCalendars', () => cal().refreshAll());
  on('addBook', (x) => day.addBook(obj(x)));
  on('read', (i, n) => day.read(id(i), n));
  on('finishBook', (i, yes) => day.finishBook(id(i), yes !== false));
  on('addCounter', (n) => day.addCounter(n));
  on('slip', (i) => day.slip(id(i)));
  on('unslip', (i, at) => day.unslip(id(i), at));
  on('removeCounter', (i) => day.removeCounter(id(i)));
  on('line', (d, t) => day.setLine(d, t));
  on('word', (y, w) => day.setWord(y, w));
  on('saveGoal', (y, x) => day.saveGoal(y, obj(x)));
  on('removeGoal', (i) => day.removeGoal(id(i)));
  on('restoreGoal', (g) => day.restoreGoal(obj(g)));
  on('mainGoal', (y, i) => day.setMainGoal(y, i ? id(i) : null));

  on('snoozeNag', (key, m) => space.snoozeNag(str(key, 120), m));
  on('inBed', () => space.inBed());
  on('closeOut', (x) => space.closeOut(obj(x)));
  read('captureKey', () => capture.status());
  on('setCaptureKey', (key) => { const r = capture.setKey(str(key, 60)); if (r.ok || !key) space.setMe({ captureKey: str(key, 60) }); return r; });
}

function registerLifeIpc({ ipcMain, meds, alarms, alarmWindows, helpers, health, isWindows, phone }) {
  const handle = (channel, fn) => ipcMain.handle(channel, (_e, ...args) => fn(...args));
  const page = () => ({
    medicines: meds.list(), today: meds.day(), unconfirmed: (alarms.state?.unconfirmed || []).filter((d) => !d.medicine_id.includes(':')).map((d) => ({ ...d, ...meds.describe(d) })),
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

  // --- phone backup (optional)
  handle('meds:phoneSetUp', (server) => phone.setUp({ server: server == null ? undefined : str(server, 200) }));
  handle('meds:phoneLink', () => { const l = phone.link(); return { ...l, qr: qrPath(l.open) }; });
  handle('meds:phoneTest', () => phone.test());
  handle('meds:phoneHeard', (yes) => phone.heard(yes === true));
  handle('meds:phoneOn', (yes) => phone.turn(yes === true));
  handle('meds:phoneNew', () => phone.renew());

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

module.exports = { registerLifeIpc, registerSpaceIpc };
