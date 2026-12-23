// Keeps the alarm running: asks the engine what should be happening, and makes it happen.
//
// It checks at every change the engine names and every 15 seconds anyway, after sleep, unlock and
// start-up. Everything it touches is passed in, so tests can run it, kill it and start it again.
//
// Two rules decide the details:
//   1. Save before the first sound, so a crash resumes the alarm. But if saving fails, ring anyway
//      and say so. A full disk must never cause silence.
//   2. Nothing in here may stop the next check. Every side effect is wrapped.
const { evaluate, readEvents, recentlyTaken, MIN, DEFAULTS } = require('./engine.js');

const CHECK = 15 * 1000;
const BEAT = 5 * 1000; // the window reports this often
const BEAT_LIMIT = 14 * 1000; // after this it counts as dead
const NEAR_DOSE = 30 * MIN; // no updates this close to a dose
const UNDO = 10 * MIN;
const REASONS = ['doctor', 'side-effects', 'ran-out', 'other'];

class AlarmService {
  /**
   * @param {object} deps
   *   source: { schedules(), events(), describe(dose), add(event), settings(), setPause(p) }
   *   window: { show(state), update(state), hide(), restart(), isUp() }
   *   note(dose) heads-up · beep() · keepAwake(on) · flash(on) · volume(on) · active(on) · changed()
   */
  constructor({ now = Date.now, mono = () => performance.now(), id = () => require('crypto').randomUUID(), pace = 1, ...deps }) {
    Object.assign(this, { now, mono, id, pace, deps });
    this.unsaved = []; // events the disk refused; they count, and are tried again at every check
    this.headsUps = new Set();
    this.state = null;
    this.lastCheck = null;
    this.beat = null;
    this.on = {};
    this.test = null;
    this.shownAnswers = []; // "Taken at 08:03" stays in the window for a moment
  }

  start() {
    this.timer = null;
    this.safety = setInterval(() => this.check(), CHECK);
    this.watch = setInterval(() => this.watchdog(), BEAT);
    this.check();
  }

  stop() {
    clearTimeout(this.timer); clearInterval(this.safety); clearInterval(this.watch); clearInterval(this.beeper);
    this.beeper = null;
    for (const k of ['keepAwake', 'volume']) if (this.on[k]) this.#try(k, () => this.deps[k](false));
    this.on = {};
  }

  #try(what, fn) {
    try {
      const r = fn();
      if (r?.catch) r.catch((err) => console.error(`alarm ${what}:`, err));
      return r;
    } catch (err) { console.error(`alarm ${what}:`, err); return undefined; }
  }

  #events() { return this.unsaved.length ? [...this.deps.source.events(), ...this.unsaved] : this.deps.source.events(); }

  #add(ev) {
    const full = { id: this.id(), source: 'pc', at: this.now(), ...ev };
    try { this.deps.source.add(full); } catch (err) { console.error('alarm: could not save', err); this.unsaved.push(full); }
    return full;
  }

  #flush() {
    for (const ev of [...this.unsaved]) {
      try { this.deps.source.add(ev); this.unsaved.splice(this.unsaved.indexOf(ev), 1); } catch { return; }
    }
  }

  #settings() {
    const s = this.deps.source.settings();
    return { maxSnoozes: s.maxSnoozes ?? DEFAULTS.maxSnoozes, pause: s.pause || null, headsUp: DEFAULTS.headsUp / this.pace, stages: DEFAULTS.stages.map((t) => t / this.pace) };
  }

  #evaluate() { return evaluate({ schedules: this.deps.source.schedules(), events: this.#events(), now: this.now(), settings: this.#settings() }); }

  /** The one place where anything is decided. Safe to call at any time, as often as you like. */
  check() {
    clearTimeout(this.timer);
    let wait = CHECK;
    try {
      this.#flush();
      let r = this.#evaluate();
      for (const w of r.write) this.#add({ dose_key: w.dose.key, medicine_id: w.dose.medicine_id, schedule_id: w.dose.schedule_id, due_at: w.dose.at, due_local: w.dose.local, type: w.type });
      if (r.write.length) r = this.#evaluate();
      this.state = r;
      this.lastCheck = this.now();
      this.failed = null;
      this.#act(r);
      if (r.nextChange) wait = Math.min(wait, Math.max(20, r.nextChange - this.now()));
    } catch (err) {
      console.error('alarm check:', err);
      this.failed = err.message; // the Meds page shows it; the last known state keeps ringing
    }
    this.timer = setTimeout(() => this.check(), wait);
    return this.state;
  }

  #act(r) {
    for (const d of r.soon) {
      if (this.headsUps.has(d.key)) continue;
      this.headsUps.add(d.key);
      this.#try('heads-up', () => this.deps.note?.(this.deps.source.describe(d)));
    }
    this.shownAnswers = this.shownAnswers.filter((a) => this.now() < a.until && this.now() >= a.at - MIN);
    const ringing = r.ringing.length > 0 || Boolean(this.test);
    const loud = r.stage >= 0 ? r.stage : this.test ? this.#testStage() : -1;
    if (ringing || this.shownAnswers.length) {
      const view = this.view();
      if (this.on.window) this.#try('window', () => this.deps.window.update(view));
      else { this.beat = this.mono(); this.on.window = true; this.#try('window', () => this.deps.window.show(view)); }
    } else if (this.on.window) { this.on.window = false; this.#try('window', () => this.deps.window.hide()); }
    this.#set('keepAwake', ringing);
    this.#set('active', ringing);
    this.#set('flash', loud >= 1);
    this.#set('volume', loud >= 2);
    if (loud < 0) { clearInterval(this.beeper); this.beeper = null; }
    this.#try('changed', () => this.deps.changed?.());
  }

  #set(name, on) {
    if (Boolean(this.on[name]) === on) return;
    this.on[name] = on;
    this.#try(name, () => this.deps[name]?.(on));
  }

  /** What the alarm window shows. */
  view() {
    const r = this.state;
    const d = (x) => ({ ...x, ...this.deps.source.describe(x) });
    const test = this.test && !r?.ringing.length;
    return {
      now: this.now(),
      doses: test ? [this.test.dose] : (r?.ringing || []).map(d),
      stage: test ? this.#testStage() : r?.stage ?? -1,
      quietUntil: test ? null : r?.quietUntil ?? null,
      canSnooze: !test && Boolean(r?.ringing.length) && r.ringing.every((x) => x.snoozesLeft > 0),
      snoozesLeft: Math.min(...(r?.ringing.map((x) => x.snoozesLeft) || []), Infinity),
      answered: this.shownAnswers,
      unconfirmed: r?.unconfirmed.length || 0,
      unsaved: this.unsaved.length > 0,
      test: Boolean(test),
    };
  }

  // --- the window

  heartbeat({ audio } = {}) {
    this.beat = this.mono();
    this.audioOk = audio !== false;
  }

  /** Every 5 s: is the alarm really on the screen and really making a sound? */
  watchdog() {
    if (!this.on.window) { clearInterval(this.beeper); this.beeper = null; return; }
    const alive = this.mono() - this.beat < BEAT_LIMIT;
    const r = this.state;
    const loud = (r?.stage ?? -1) >= 0 || (this.test && !r?.ringing.length);
    if (!alive) {
      this.beat = this.mono(); // give the new one time to start
      this.#try('restart window', () => this.deps.window.restart(this.view()));
    } else if (r?.ringing.length && this.#try('window', () => this.deps.window.isUp()) === false) {
      this.#try('window', () => this.deps.window.show(this.view())); // closed or minimised: that isn't an answer
    }
    const beep = loud && (!alive || !this.audioOk);
    if (beep && !this.beeper) this.beeper = setInterval(() => this.#try('beep', () => this.deps.beep()), 1000);
    else if (!beep && this.beeper) { clearInterval(this.beeper); this.beeper = null; }
  }

  // --- answers. Each throws a sentence you can read if it can't be done.

  #dose(key) {
    const r = this.state || this.check();
    const known = [...r.ringing, ...r.snoozed, ...r.unconfirmed, ...r.soon].find((d) => d.key === key);
    if (known) return known;
    const old = this.deps.source.findDose?.(key);
    if (!old) throw new Error('That dose isn’t in the list any more.');
    return old;
  }

  #event(d, type, extra) { return this.#add({ dose_key: d.key, medicine_id: d.medicine_id, schedule_id: d.schedule_id, due_at: d.at, due_local: d.local, type, ...extra }); }

  /** Saves "taken", unless the same medicine was logged close by: then it returns { ask } first. */
  taken(key, { at = this.now(), confirmed = false } = {}) {
    const d = this.#dose(key);
    if (readEvents(this.#events()).get(key)?.answer) return { already: true };
    if (at > this.now() + MIN) throw new Error('That time is still to come.');
    if (!confirmed && !d.medicine_id.includes(':')) { // "plan:…" isn't a medicine
      const near = recentlyTaken({ schedules: this.deps.source.schedules(), events: this.#events(), medicineId: d.medicine_id, takenAt: at, exceptKey: key });
      if (near.length) return { ask: near };
    }
    return this.#answered(d, this.#event(d, 'taken', { taken_at: at }));
  }

  /** "As needed" medicine: no due time, just a log entry. */
  takeNow(schedule, { at = this.now(), confirmed = false } = {}) {
    if (at > this.now() + MIN) throw new Error('That time is still to come.');
    const near = recentlyTaken({ schedules: this.deps.source.schedules(), events: this.#events(), medicineId: schedule.medicine_id, takenAt: at });
    if (near.length && !confirmed) return { ask: near };
    const d = { key: `${schedule.id}|need|${this.id()}`, medicine_id: schedule.medicine_id, schedule_id: schedule.id, at: null, local: null };
    return this.#answered(d, this.#event(d, 'taken', { taken_at: at }));
  }

  skip(key, reason) {
    if (!REASONS.includes(reason)) throw new Error('Choose a reason.');
    const d = this.#dose(key);
    if (readEvents(this.#events()).get(key)?.answer) return { already: true };
    return this.#answered(d, this.#event(d, 'skipped', { reason }));
  }

  #answered(d, ev) {
    this.shownAnswers = this.shownAnswers.filter((a) => a.key !== d.key);
    // only for something that was on the alarm screen; elsewhere the page itself shows it
    if (this.on.window) this.shownAnswers.push({ key: d.key, ...this.deps.source.describe(d), type: ev.type, at: ev.at, takenAt: ev.taken_at ?? null, event: ev.id, until: this.now() + 8000 / this.pace });
    this.check();
    if (this.shownAnswers.length) setTimeout(() => this.check(), 8100 / this.pace).unref?.();
    return { event: ev.id, saved: !this.unsaved.length };
  }

  undo(eventId) {
    const e = this.#events().find((x) => x.id === eventId);
    if (!e) throw new Error('Nothing to undo.');
    if (this.#events().some((x) => x.type === 'undone' && x.reason === eventId)) return true;
    if (Math.abs(this.now() - e.at) > UNDO) throw new Error('Undo works for 10 minutes. You can still correct it on the Meds page.');
    return this.#takeBack(e);
  }

  /** From the history: the old entry stays, crossed out, and the dose is open again. */
  correct(eventId) {
    const e = this.#events().find((x) => x.id === eventId && ['taken', 'skipped'].includes(x.type));
    if (!e) throw new Error('Nothing to correct.');
    return this.#takeBack(e);
  }

  #takeBack(e) {
    this.#add({ dose_key: e.dose_key, medicine_id: e.medicine_id, schedule_id: e.schedule_id, due_at: e.due_at, due_local: e.due_local, type: 'undone', reason: e.id });
    this.shownAnswers = this.shownAnswers.filter((a) => a.event !== e.id);
    this.check();
    return true;
  }

  /** Acts on everything that rings right now. */
  snooze(minutes) {
    if (![5, 10].includes(minutes)) throw new Error('Snooze is 5 or 10 minutes.');
    const { ringing } = this.state;
    if (!ringing.length) return false;
    if (!ringing.every((d) => d.snoozesLeft > 0)) throw new Error('No snoozes left for this dose.');
    for (const d of ringing) this.#event(d, 'snoozed', { reason: `snooze:${minutes / this.pace}` });
    this.check();
    return true;
  }

  call() {
    const { ringing } = this.state;
    if (!ringing.every((d) => d.snoozesLeft > 0)) throw new Error('No snoozes left. You can still make it quiet for 2 minutes.');
    for (const d of ringing) this.#event(d, 'muted', { reason: `call:${10 / this.pace}` });
    this.check();
    return true;
  }

  quiet() {
    for (const d of this.state.ringing) this.#event(d, 'muted', { reason: `quiet:${2 / this.pace}` });
    this.check();
    return true;
  }

  // --- the rest of the app

  pauseUntil(until) {
    if (until != null && !(until > this.now() && until - this.now() <= 31 * 24 * 60 * MIN)) throw new Error('Choose a time within the next month.');
    this.deps.source.setPause(until == null ? null : { from: this.now(), until });
    this.check();
    return true;
  }

  /** A real alarm in the real window, going through every stage. It logs nothing. */
  startTest(dose) { this.test = { dose, since: this.now() }; this.check(); }

  endTest() { this.test = null; this.check(); }

  #testStage() { return Math.min(2, Math.floor((this.now() - this.test.since) / 5000)); }

  /** Would restarting now be a risk? Updates ask this. */
  busy() {
    const r = this.check();
    if (!r || this.failed) return true; // if we can't tell, don't
    return r.ringing.length > 0 || r.snoozed.length > 0 || Boolean(r.next && r.next.at - this.now() <= NEAR_DOSE);
  }

  status() {
    const r = this.state;
    return { alive: this.lastCheck != null && !this.failed && Math.abs(this.now() - this.lastCheck) < 2 * CHECK, failed: this.failed || null, unsaved: this.unsaved.length, paused: r?.paused || null, next: r?.next ? { ...r.next, ...this.deps.source.describe(r.next) } : null };
  }
}

module.exports = { AlarmService, REASONS, BEAT };
