// Dates that matter: birthdays, renewals, trips, deadlines. A countdown, and one reminder if you want it.
const crypto = require('crypto');
const { addDays, isDate, daysBetween, nextDate } = require('../../shared/recurrence.js');

const KINDS = ['birthday', 'renewal', 'trip', 'deadline', 'other'];
const LIMIT = 300;

class Dates {
  constructor(life, { now = Date.now } = {}) { this.db = life.db; this.now = now; }

  #q(sql) { return this.db.prepare(sql); }

  #clean(x) {
    const title = String(x.title ?? '').trim().slice(0, 120); if (!title) throw new Error('What’s on that day?');
    if (!isDate(x.date)) throw new Error('That isn’t a date.');
    const n = x.remindDays == null || x.remindDays === '' ? null : Math.min(60, Math.max(0, Math.round(Number(x.remindDays)) || 0));
    return [title, KINDS.includes(x.kind) ? x.kind : 'other', x.date, x.yearly ? 1 : 0, n];
  }

  add(x) {
    const v = this.#clean(x); if (this.#q('SELECT count(*) n FROM important_dates').get().n >= LIMIT) throw new Error(`${LIMIT} dates is the limit.`);
    const id = crypto.randomUUID(); this.#q('INSERT INTO important_dates (id, title, kind, date, yearly, remind_days, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, ...v, this.now()); return id;
  }

  edit(id, x) { this.#q('UPDATE important_dates SET title = ?, kind = ?, date = ?, yearly = ?, remind_days = ? WHERE id = ?').run(...this.#clean(x), id); }

  /** Returns the row, so it can be put back. */
  remove(id) { const r = this.#q('SELECT * FROM important_dates WHERE id = ?').get(id); this.#q('DELETE FROM important_dates WHERE id = ?').run(id); return r ? { ...r } : null; }

  restore(r) { this.#q('INSERT OR IGNORE INTO important_dates (id, title, kind, date, yearly, remind_days, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(String(r.id).slice(0, 60), ...this.#clean({ ...r, remindDays: r.remind_days }), Number(r.created_at) || this.now()); }

  /** What falls between two days: { 'YYYY-MM-DD': [{ id, title, kind }] } */
  between(from, to) {
    const out = {};
    for (const r of this.#q('SELECT * FROM important_dates').all()) for (let d = r.yearly ? nextDate({ freq: 'yearly', every: 1 }, r.date, from) : r.date; d && d <= to; d = r.yearly ? nextDate({ freq: 'yearly', every: 1 }, r.date, addDays(d, 1)) : null) if (d >= from) (out[d] ||= []).push({ id: r.id, title: r.title, kind: r.kind });
    return out;
  }

  /** Every date with the next time it comes round, nearest first; what's over is at the end. */
  list(today) {
    return this.#q('SELECT * FROM important_dates').all().map((r) => {
      const next = r.yearly ? nextDate({ freq: 'yearly', every: 1 }, r.date, today) || r.date : r.date;
      const years = Number(next.slice(0, 4)) - Number(r.date.slice(0, 4));
      return { id: r.id, title: r.title, kind: r.kind, date: r.date, yearly: Boolean(r.yearly), remindDays: r.remind_days, next, days: daysBetween(today, next), turns: r.kind === 'birthday' && r.yearly && years > 0 ? years : null };
    }).sort((a, b) => (a.days < 0) - (b.days < 0) || (a.days < 0 ? b.days - a.days : a.days - b.days) || a.title.localeCompare(b.title));
  }
}
module.exports = { Dates, KINDS };
