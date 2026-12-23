// Medicines, their schedules and the dose history. The alarm in core/alarms reads them through
// source(), and never needs to know what a medicine is.
//
// A copy of the active schedules is kept in alarms.json, so the alarm still rings if life.db can't
// be opened. It's rewritten after every change.
const crypto = require('crypto');
const path = require('path');
const { readJson, writeJson, appendJsonl, readJsonl } = require('../core/json-file');
const { dosesBetween, nextDose, at: momentOf, localOf } = require('../core/alarms/schedule');
const { readEvents } = require('../core/alarms/engine');
const { isDate, addDays, keyOf } = require('../../shared/recurrence.js');

const DAY = 24 * 3600 * 1000;
const COLOURS = ['white', 'cream', 'yellow', 'orange', 'pink', 'red', 'purple', 'blue', 'green', 'brown', 'grey'];
const SHAPES = ['round', 'oval', 'capsule', 'square', 'drops', 'inhaler', 'injection', 'other'];
const KINDS = ['daily', 'weekdays', 'every_n_days', 'every_n_hours', 'cycle', 'as_needed'];

const text = (v, max) => { const s = typeof v === 'string' ? v.trim().slice(0, max) : ''; return s || null; };
const whole = (v, lo, hi, what) => { const n = Number(v); if (!Number.isInteger(n) || n < lo || n > hi) throw new Error(`${what} has to be a whole number from ${lo} to ${hi}.`); return n; };
const amountOf = (v, what) => { if (v === null || v === undefined || v === '') return null; const n = Number(v); if (!Number.isFinite(n) || n < 0 || n > 100000) throw new Error(`${what} isn’t a number.`); return n; };

/** How many units one dose uses, if the amount says so ("2 tablets" → 2, "1/2 tablet" → 0.5). */
function units(amount) {
  const m = /^\s*(\d+)\s*\/\s*(\d+)|^\s*(\d+(?:[.,]\d+)?)|^\s*(half|media|medio)\b|^\s*(one|a|una?)\b/i.exec(amount || '');
  if (!m) return null;
  if (m[1]) return Number(m[2]) ? Number(m[1]) / Number(m[2]) : null;
  if (m[3]) return Number(m[3].replace(',', '.'));
  return m[4] ? 0.5 : 1;
}

function cleanSchedule(x, now, { draft = false } = {}) {
  if (!KINDS.includes(x?.kind)) throw new Error('Choose how often.');
  const valid_from = isDate(x.valid_from) ? x.valid_from : keyOf(new Date(now));
  const valid_to = x.valid_to ? (isDate(x.valid_to) ? x.valid_to : null) : null;
  if (x.valid_to && !valid_to) throw new Error('The end date isn’t a date.');
  if (valid_to && valid_to < valid_from) throw new Error('The end date is before the start date.');
  const amount = text(x.amount, 80);
  if (!amount && !draft) throw new Error('How much is one dose? For example “1 tablet”.');
  const rule = {};
  if (!['every_n_hours', 'as_needed'].includes(x.kind)) {
    rule.times = [...new Set(Array.isArray(x.times) ? x.times : [])].filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)).sort();
    if (!rule.times.length) throw new Error('Add at least one time.');
    if (rule.times.length > 24) throw new Error('That’s more than 24 times a day.');
  }
  if (x.kind === 'weekdays') {
    rule.days = [...new Set(x.days || [])].map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
    if (!rule.days.length) throw new Error('Choose at least one day.');
  } else if (x.kind === 'every_n_days') rule.n = whole(x.n, 2, 90, 'The number of days');
  else if (x.kind === 'cycle') { rule.on = whole(x.on, 1, 90, 'Days on'); rule.off = whole(x.off, 1, 90, 'Days off'); } else if (x.kind === 'every_n_hours') {
    rule.hours = whole(x.hours, 1, 72, 'The number of hours');
    rule.first = /^([01]\d|2[0-3]):[0-5]\d$/.test(x.first) ? x.first : null;
    if (!rule.first) throw new Error('When is the first dose?');
    rule.anchor = momentOf(valid_from, rule.first);
  }
  return { kind: x.kind, rule, amount: amount || '', instructions: text(x.instructions, 120), valid_from, valid_to, min_gap_min: x.min_gap_min ? whole(x.min_gap_min, 1, 7 * 1440, 'The gap in minutes') : null };
}

class Meds {
  /** @param {{ getLife: () => LifeDb|null, dir: string, now?: () => number }} deps */
  constructor({ getLife, dir, now = Date.now }) {
    Object.assign(this, { getLife, now });
    this.copyFile = path.join(dir, 'alarms.json');
    this.journal = path.join(dir, 'doses.jsonl');
    this.reload();
  }

  get life() { return this.getLife(); }

  #need() { if (!this.life) throw new Error('The Life database isn’t open, so this can’t be changed right now.'); return this.life; }

  reload() {
    if (this.life) {
      this.meds = this.life.db.prepare('SELECT * FROM medicines ORDER BY created_at, id').all().map((m) => ({ ...m }));
      this.scheds = this.life.db.prepare('SELECT * FROM med_schedules ORDER BY from_at, id').all().map(({ rule_json, ...s }) => ({ ...s, rule: JSON.parse(rule_json) }));
      this.log = this.life.doseEvents();
      if (this.meds.length || this.scheds.length) writeJson(this.copyFile, { medicines: this.meds, schedules: this.scheds, settings: this.#stored() });
    } else {
      const copy = readJson(this.copyFile, { medicines: [], schedules: [] });
      this.meds = copy.medicines || []; this.scheds = copy.schedules || []; this.copySettings = copy.settings || {};
      this.log = readJsonl(this.journal).filter((e) => e?.id && e.dose_key);
    }
    this.byId = new Map(this.meds.map((m) => [m.id, m]));
    this.bySched = new Map(this.scheds.map((s) => [s.id, s]));
  }

  #stored() { return this.life ? { maxSnoozes: 3, volumeAssist: false, volumeCap: 60, wake: false, soundTestedAt: null, wakeTest: null, pause: null, ...this.life.getSetting('alarm', {}) } : { maxSnoozes: 3, ...this.copySettings }; }

  settings() { return this.#stored(); }

  setSettings(patch) {
    const cur = this.#stored();
    const next = { ...cur };
    if ('maxSnoozes' in patch) next.maxSnoozes = whole(patch.maxSnoozes, 0, 10, 'Snoozes');
    if ('volumeCap' in patch) next.volumeCap = whole(patch.volumeCap, 10, 100, 'The volume');
    for (const k of ['volumeAssist', 'wake']) if (k in patch) next[k] = Boolean(patch[k]);
    for (const k of ['soundTestedAt', 'wakeTest', 'pause']) if (k in patch) next[k] = patch[k];
    this.#need().setSetting('alarm', next);
    this.reload();
    return next;
  }

  /** What the alarm engine reads. */
  source() {
    return {
      schedules: () => this.scheds,
      events: () => this.log,
      settings: () => this.settings(),
      setPause: (pause) => this.setSettings({ pause }),
      describe: (d) => this.describe(d),
      findDose: (key) => this.findDose(key),
      add: (ev) => {
        if (this.life) this.life.addDoseEvent(ev);
        else appendJsonl(this.journal, ev, { sync: true }); // merged into life.db the next time it opens
        this.log.push(ev);
      },
    };
  }

  describe(d) {
    const m = this.byId.get(d.medicine_id);
    const s = this.bySched.get(d.schedule_id);
    return { name: m?.name || 'A medicine you removed', strength: m?.strength || null, colour: m?.colour || null, shape: m?.shape || null, amount: s?.amount || null, instructions: s?.instructions || null };
  }

  /** Any dose from the last days or the coming one, by key: to fill in or correct from the page. */
  findDose(key) {
    const ev = this.log.find((e) => e.dose_key === key);
    if (ev) return { key, medicine_id: ev.medicine_id, schedule_id: ev.schedule_id, at: ev.due_at, local: ev.due_local };
    const s = this.bySched.get(String(key).split('|')[0]);
    return s ? dosesBetween(s, this.now() - 40 * DAY, this.now() + DAY).find((d) => d.key === key) || null : null;
  }

  // --- editing

  /** Creates or changes a medicine. Only `active: true` makes it ring; anything else stays a draft. */
  save(input) {
    const life = this.#need();
    const now = this.now();
    const name = text(input?.name, 80);
    if (!name) throw new Error('What’s it called?');
    const old = input.id ? this.byId.get(input.id) : null;
    if (input.id && !old) throw new Error('That medicine isn’t here any more.');
    const row = {
      id: old?.id || crypto.randomUUID(), name, strength: text(input.strength, 40), form: null,
      colour: COLOURS.includes(input.colour) ? input.colour : null, shape: SHAPES.includes(input.shape) ? input.shape : null, notes: text(input.notes, 2000),
      stock: amountOf(input.stock, 'The stock'), refill_at: amountOf(input.refill_at, 'The refill warning'),
      status: input.active ? 'active' : old && old.status !== 'draft' ? old.status : 'draft', created_at: old?.created_at || now,
    };
    row.stock_at = row.stock === null ? null : old && this.stockLeft(old) === row.stock ? old.stock_at : now;
    if (row.stock !== null && row.stock_at === old?.stock_at) row.stock = old.stock; // unchanged on the form: keep counting from where it was
    const next = cleanSchedule(input.schedule, now, { draft: row.status === 'draft' });
    const current = old && this.current(old.id);
    const same = current && JSON.stringify([current.kind, current.rule, current.amount, current.instructions, current.valid_from, current.valid_to, current.min_gap_min]) === JSON.stringify([next.kind, next.rule, next.amount, next.instructions, next.valid_from, next.valid_to, next.min_gap_min]);
    life.tx(() => {
      const cols = Object.keys(row);
      life.db.prepare(`INSERT INTO medicines (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')}) ON CONFLICT(id) DO UPDATE SET ${cols.slice(1).map((c) => `${c} = excluded.${c}`).join(', ')}`).run(...Object.values(row));
      if (!same || row.status !== old?.status) {
        const from = this.#close(row.id, now);
        this.#open(row.id, next, row.status === 'active' ? from : now, row.status === 'active' ? null : now);
      }
    });
    this.reload();
    return this.get(row.id);
  }

  /** Switches the current schedule off. Returns when the next may start: after any dose already taken early. */
  #close(medicineId, now) {
    let from = now;
    const answered = readEvents(this.log);
    for (const s of this.scheds.filter((x) => x.medicine_id === medicineId && x.to_at == null)) {
      for (const d of dosesBetween(s, now, now + DAY)) if (answered.get(d.key)?.answer) from = Math.max(from, d.at + 1);
      this.life.db.prepare('UPDATE med_schedules SET to_at = ? WHERE id = ?').run(now, s.id);
    }
    return from;
  }

  #open(medicineId, s, from, to) {
    this.life.db.prepare('INSERT INTO med_schedules (id, medicine_id, kind, rule_json, amount, instructions, valid_from, valid_to, min_gap_min, from_at, to_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(crypto.randomUUID(), medicineId, s.kind, JSON.stringify(s.rule), s.amount, s.instructions, s.valid_from, s.valid_to, s.min_gap_min, from, to);
  }

  /** pause, resume or end. The history always stays. */
  setStatus(id, status) {
    const m = this.byId.get(id);
    if (!m) throw new Error('That medicine isn’t here any more.');
    if (!['active', 'paused', 'ended'].includes(status)) throw new Error('Unknown state.');
    const life = this.#need();
    const now = this.now();
    if (m.status === 'draft') throw new Error('Check the draft first.');
    const s = this.latest(id);
    life.tx(() => {
      const from = this.#close(id, now);
      if (status === 'active' && s) this.#open(id, s, from, null);
      life.db.prepare('UPDATE medicines SET status = ? WHERE id = ?').run(status, id);
    });
    this.reload();
    return this.get(id);
  }

  /** Only a draft can be deleted: it never rang, so there's no history to keep. */
  removeDraft(id) {
    const life = this.#need();
    if (this.byId.get(id)?.status !== 'draft') throw new Error('Only a draft can be deleted. You can end a medicine instead, and its history stays.');
    life.tx(() => { life.db.prepare('DELETE FROM med_schedules WHERE medicine_id = ?').run(id); life.db.prepare('DELETE FROM medicines WHERE id = ?').run(id); });
    this.reload();
    return true;
  }

  // --- reading

  current(id) { return this.scheds.find((s) => s.medicine_id === id && s.to_at == null) || null; }

  latest(id) { return this.current(id) || this.scheds.filter((s) => s.medicine_id === id).at(-1) || null; }

  /** Counted from what was taken since you typed the number, so undo puts a tablet back. */
  stockLeft(m) {
    if (m.stock === null || m.stock === undefined) return null;
    let left = m.stock;
    for (const d of readEvents(this.log).values()) {
      if (d.medicine_id === m.id && d.answer?.type === 'taken' && d.answer.at >= m.stock_at) left -= units(this.bySched.get(d.schedule_id)?.amount) ?? 0;
    }
    return Math.max(0, Math.round(left * 100) / 100);
  }

  get(id) {
    const m = this.byId.get(id);
    if (!m) return null;
    const { rule, ...s } = this.latest(id) || { rule: {} };
    const left = this.stockLeft(m);
    const cur = this.current(id);
    return { ...m, stockLeft: left, refill: left !== null && m.refill_at !== null && left <= m.refill_at, schedule: { ...s, ...rule }, next: cur ? nextDose(cur, this.now()) : null, last: this.history({ medicineId: id, limit: 1, answered: true })[0] || null };
  }

  list() { return this.meds.map((m) => this.get(m.id)); }

  /** One calendar day for the strip: every dose, with what happened to it. */
  day(date = keyOf(new Date(this.now()))) {
    const from = momentOf(date, '00:00'); const to = momentOf(addDays(date, 1), '00:00') - 1;
    const known = readEvents(this.log);
    const out = new Map();
    for (const s of this.scheds) for (const d of dosesBetween(s, from, to)) out.set(d.key, d);
    for (const k of known.values()) if ((k.at >= from && k.at <= to) || (k.at == null && k.answer?.taken_at >= from && k.answer.taken_at <= to)) out.set(k.key, { key: k.key, at: k.at ?? k.answer?.taken_at, local: k.local ?? (k.answer ? localOf(k.answer.taken_at) : null), schedule_id: k.schedule_id, medicine_id: k.medicine_id, asNeeded: k.at == null });
    return [...out.values()].map((d) => ({ ...d, ...this.describe(d), ...this.#outcome(known.get(d.key)) })).filter((d) => !(d.asNeeded && !d.answer)).sort((a, b) => a.at - b.at);
  }

  #outcome(k) { const a = k?.answer; return { rang: k?.rang ?? null, unconfirmed: Boolean(k?.unconfirmed && !a), answer: a ? { type: a.type, at: a.at, takenAt: a.taken_at, reason: a.reason, event: a.id } : null }; }

  /** Newest first. Corrected entries are listed too, marked as taken back. */
  history({ medicineId = null, limit = 200, before = Infinity, answered = false } = {}) {
    const undone = new Set(this.log.filter((e) => e.type === 'undone').map((e) => e.reason));
    return this.log
      .filter((e) => ['taken', 'skipped'].includes(e.type) && (!medicineId || e.medicine_id === medicineId) && e.at < before && !(answered && undone.has(e.id)))
      .map((e) => ({ event: e.id, key: e.dose_key, medicine_id: e.medicine_id, type: e.type, at: e.at, takenAt: e.taken_at, due: e.due_local, dueAt: e.due_at, reason: e.reason, takenBack: undone.has(e.id), ...this.describe(e) }))
      .sort((a, b) => b.at - a.at).slice(0, limit);
  }
}

module.exports = { Meds, units, cleanSchedule, COLOURS, SHAPES, KINDS };
