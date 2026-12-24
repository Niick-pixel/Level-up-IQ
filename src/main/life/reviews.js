// The weekly review: what went well, what slipped, and three things for the week that comes.
const { addDays, weekStart, weekday, isDate } = require('../../shared/recurrence.js');

const str = (v, n) => String(v ?? '').trim().slice(0, n);
const LATE = 3; // Monday to Wednesday it's still about the week before

class Reviews {
  constructor(life, { plans, day, now = Date.now, history }) { Object.assign(this, { life, plans, day, now, history }); }

  #q(sql) { return this.life.db.prepare(sql); }

  /** The week a review would be about now. on: the weekday you review (0 is Sunday). */
  weekFor(today, on = 0) {
    const w = weekStart(today); const at = addDays(w, (on + 6) % 7);
    return today >= at || (weekday(today) + 6) % 7 >= LATE ? w : addDays(w, -7);
  }

  /** From your review day until Wednesday, if there's something to look back on and you haven't yet. */
  due(today, on) {
    if (on === null) return null;
    const w = this.weekFor(today, on); if (today < addDays(w, (on + 6) % 7) || this.#q('SELECT 1 FROM weekly_reviews WHERE week = ?').get(w) || this.life.getSetting('reviewSkipped', null) === w) return null;
    return Object.values(this.history(w, addDays(w, 6)).days).some((x) => x.done || x.sleep_min || x.mood) ? w : null;
  }

  skip(week) { if (isDate(week)) this.life.setSetting('reviewSkipped', week); }

  three(week) { const rows = this.#q('SELECT * FROM week_three WHERE week = ?').all(week); return [1, 2, 3].map((slot) => { const r = rows.find((x) => x.slot === slot); return { slot, text: r?.text || '', doneAt: r?.done_at || null }; }); }

  setThree(week, slot, { text, done }) {
    if (!isDate(week) || weekStart(week) !== week || ![1, 2, 3].includes(slot)) throw new Error('That isn’t a week.');
    const cur = this.three(week)[slot - 1]; const t = text === undefined ? cur.text : str(text, 200);
    if (!t) { this.#q('DELETE FROM week_three WHERE week = ? AND slot = ?').run(week, slot); return; }
    this.#q('INSERT INTO week_three VALUES (?, ?, ?, ?) ON CONFLICT(week, slot) DO UPDATE SET text = excluded.text, done_at = excluded.done_at').run(week, slot, t, done === undefined ? (t === cur.text ? cur.doneAt : null) : done ? this.now() : null);
  }

  page(week, today) {
    const w = isDate(week) ? weekStart(week) : weekStart(today); const end = addDays(w, 6); const r = this.#q('SELECT * FROM weekly_reviews WHERE week = ?').get(w);
    const plans = this.plans.between(w, end); const h = this.history(w, end).days; const before = this.history(addDays(w, -7), addDays(w, -1)).days;
    const lines = this.#q('SELECT date, text FROM daily_line WHERE date BETWEEN ? AND ? ORDER BY date').all(w, end).map((x) => ({ ...x }));
    return {
      week: w, to: end, next: addDays(w, 7), today, doneAt: r?.done_at || null, well: r?.well || '', slipped: r?.slipped || '', set: this.three(w).filter((t) => t.text), three: this.three(addDays(w, 7)), days: h, before,
      finished: [...new Set([...plans.filter((p) => p.doneAt).map((p) => p.title), ...Array.from({ length: 7 }, (_, i) => this.day.topThree(addDays(w, i)).filter((t) => t.doneAt).map((t) => t.text)).flat()])], lines,
      open: plans.filter((p) => !p.doneAt && !p.repeats && p.on <= today).map((p) => ({ id: p.id, date: p.date, on: p.on, title: p.title, n: p.postponed })),
      earlier: this.#q('SELECT week FROM weekly_reviews ORDER BY week DESC LIMIT 60').all().map((x) => x.week),
    };
  }

  /** open: [{ id, date, what: 'week' (into next week) | 'list' | 'done' | 'drop' | 'leave' }] */
  save({ week, well, slipped, three = [], open = [] }) {
    if (!isDate(week) || weekStart(week) !== week) throw new Error('That isn’t a week.');
    const next = addDays(week, 7); const today = this.day.today();
    for (const p of open.slice(0, 200)) {
      if (p.what === 'week') this.plans.postpone(p.id, p.date, next > today ? next : today);
      else if (p.what === 'list') { const x = this.plans.between(p.date, p.date).find((y) => y.id === p.id); if (x) { this.day.addToList(x.title); this.plans.remove(p.id, p.date, 'all'); } } else if (p.what === 'done') this.plans.setDone(p.id, p.date); else if (p.what === 'drop') this.plans.remove(p.id, p.date, 'all');
    }
    this.life.tx(() => {
      this.#q('INSERT INTO weekly_reviews VALUES (?, ?, ?, ?) ON CONFLICT(week) DO UPDATE SET well = excluded.well, slipped = excluded.slipped').run(week, str(well, 4000), str(slipped, 4000), this.now());
      three.slice(0, 3).forEach((t, i) => this.setThree(next, i + 1, { text: t }));
    });
  }
}
module.exports = { Reviews };
