// The path of a goal: steps by month, smaller steps by week. A week's step can be sent to a day as a
// plan; finishing that plan finishes the step.
const crypto = require('crypto');
const { isDate, weekStart } = require('../../shared/recurrence.js');
const { MONTH, progress, splitAmount, monthsLeft, weeksOf } = require('../../shared/goal-path.js');

const text = (v) => { const s = String(v ?? '').trim().slice(0, 200); if (!s) throw new Error('What’s the step?'); return s; };
const COLS = 'id, goal_id, parent_id, period, title, done_at, plan_id, plan_date, position';

class Goals {
  constructor(life, plans, { now = Date.now } = {}) { Object.assign(this, { life, db: life.db, plans, now }); }

  #q(sql) { return this.db.prepare(sql); }

  #goal(id) { const g = this.#q('SELECT * FROM goals WHERE id = ?').get(id); if (!g) throw new Error('That goal isn’t here any more.'); return { ...g }; }

  steps(goalId) {
    return this.#q(`SELECT s.*, p.deleted_at AS gone, p.id AS there, (SELECT done_at FROM plan_done d WHERE d.plan_id = s.plan_id AND d.date = p.start_date) AS plan_done, p.start_date AS plan_on
      FROM goal_steps s LEFT JOIN plans p ON p.id = s.plan_id WHERE s.goal_id = ? ORDER BY s.period, s.position`).all(goalId)
      .map((r) => { const linked = Boolean(r.plan_id && r.there && r.gone === null); return { id: r.id, parentId: r.parent_id, period: r.period, title: r.title, done: Boolean(r.done_at || (linked && r.plan_done)), planned: linked ? r.plan_on : null }; });
  }

  path(id) { const goal = this.#goal(id); const steps = this.steps(id); return { goal, steps, ...progress(steps) }; }

  /** Every goal of a year with its progress, for Home and the Year page. */
  shares(year) { return Object.fromEntries(this.#q('SELECT id FROM goals WHERE year = ?').all(Number(year)).map((g) => [g.id, progress(this.steps(g.id))])); }

  add(goalId, { title, period, parentId = null }) {
    this.#goal(goalId);
    const parent = parentId ? this.#q('SELECT * FROM goal_steps WHERE id = ? AND goal_id = ?').get(parentId, goalId) : null;
    if (parentId && (!parent || parent.parent_id)) throw new Error('Weeks go inside a month.');
    if (parent ? !(isDate(period) && weekStart(period) === period) : !MONTH.test(period)) throw new Error('That isn’t a month or a week.');
    if (this.#q('SELECT count(*) n FROM goal_steps WHERE goal_id = ?').get(goalId).n >= 200) throw new Error('That’s a lot of steps. Finish or remove some first.');
    const id = crypto.randomUUID();
    const pos = this.#q('SELECT max(position) m FROM goal_steps WHERE goal_id = ?').get(goalId).m ?? 0;
    this.#q(`INSERT INTO goal_steps (${COLS}) VALUES (?, ?, ?, ?, ?, NULL, NULL, NULL, ?)`).run(id, goalId, parentId, period, text(title), pos + 1);
    return id;
  }

  /** "24 books" → one step for each month that's left. */
  split(goalId, { total, unit, today }) {
    const g = this.#goal(goalId); const n = Math.round(Number(total)); const months = monthsLeft(g.year, today);
    if (!months.length) throw new Error('That year is over.');
    if (!(n >= 1 && n <= 100000)) throw new Error('How many? Choose a number from 1 to 100,000.');
    const what = text(unit).slice(0, 60); const each = splitAmount(n, months.length);
    return this.life.tx(() => months.flatMap((m, i) => (each[i] ? [this.add(goalId, { title: `${each[i]} ${what}`, period: m })] : [])));
  }

  edit(id, { title, done }) {
    const s = this.#q('SELECT * FROM goal_steps WHERE id = ?').get(id); if (!s) throw new Error('That step isn’t here any more.');
    if (title !== undefined) this.#q('UPDATE goal_steps SET title = ? WHERE id = ?').run(text(title), id);
    if (done !== undefined) {
      this.#q('UPDATE goal_steps SET done_at = ? WHERE id = ?').run(done ? this.now() : null, id);
      const plan = s.plan_id && this.#q('SELECT start_date d FROM plans WHERE id = ? AND deleted_at IS NULL').get(s.plan_id);
      if (plan) this.plans.setDone(s.plan_id, plan.d, Boolean(done));
    }
  }

  /** Puts a step on a day, as a plan. */
  schedule(id, day) {
    const s = this.#q('SELECT * FROM goal_steps WHERE id = ?').get(id); if (!s) throw new Error('That step isn’t here any more.');
    if (!isDate(day)) throw new Error('That isn’t a date.');
    const plan = this.plans.create({ title: s.title, date: day, goalId: s.goal_id });
    this.#q('UPDATE goal_steps SET plan_id = ?, plan_date = ? WHERE id = ?').run(plan, day, id);
    return plan;
  }

  /** Copies what's still open to a goal of another year: the first month with something open becomes January, and so on. Plans stay where they are. */
  copyOpen(from, to, year) {
    const all = this.steps(from); const kids = (s) => all.filter((k) => k.parentId === s.id);
    const open = all.filter((s) => !s.parentId && (kids(s).length ? kids(s).some((k) => !k.done) : !s.done)); const months = [...new Set(open.map((s) => s.period))].sort();
    for (const s of open) {
      const month = `${year}-${String(Math.min(12, months.indexOf(s.period) + 1)).padStart(2, '0')}`; const weeks = weeksOf(month); const left = kids(s).filter((k) => !k.done); const was = [...new Set(left.map((k) => k.period))].sort();
      const id = this.add(to, { title: s.title, period: month });
      for (const k of left) this.add(to, { title: k.title, period: weeks[Math.min(weeks.length - 1, was.indexOf(k.period))], parentId: id });
    }
  }

  /** Returns the rows, so they can be put back. */
  remove(id) { const rows = this.#q('SELECT * FROM goal_steps WHERE id = ? OR parent_id = ?').all(id, id).map((r) => ({ ...r })); this.#q('DELETE FROM goal_steps WHERE id = ? OR parent_id = ?').run(id, id); return rows; }

  restore(rows) {
    for (const r of (Array.isArray(rows) ? rows : []).slice(0, 200)) this.#q(`INSERT OR IGNORE INTO goal_steps (${COLS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(String(r.id).slice(0, 60), String(r.goal_id).slice(0, 60), r.parent_id ?? null, String(r.period).slice(0, 10), text(r.title), r.done_at ?? null, r.plan_id ?? null, r.plan_date ?? null, Number(r.position) || 0);
  }
}

module.exports = { Goals };
