// Projects: tasks, notes, a map and focus time around one thing you want to finish. A task can be put
// on a day as a plan; ticking either one ticks the other.
const crypto = require('crypto');
const { isDate, addDays } = require('../../shared/recurrence.js');

const text = (v, n, ask) => { const s = String(v ?? '').trim().slice(0, n); if (!s && ask) throw new Error(ask); return s; };
// time spent on it: on its tasks, on the plans they became, or on the project as a whole
const TIME = `SELECT f.date, f.ms FROM focus_sessions f WHERE (f.kind = 'project' AND f.ref_id = ?1)
  OR (f.kind = 'task' AND f.ref_id IN (SELECT id FROM project_tasks WHERE project_id = ?1)) OR (f.kind = 'plan' AND f.ref_id IN (SELECT plan_id FROM project_tasks WHERE project_id = ?1))`;

class Projects {
  constructor(life, plans, { now = Date.now, notes, maps } = {}) { Object.assign(this, { life, db: life.db, plans, now, notes, maps }); }

  #q(sql) { return this.db.prepare(sql); }

  #row(id) { const p = this.#q('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL').get(id); if (!p) throw new Error('That project isn’t here any more.'); return p; }

  #task(id) { const t = this.#q('SELECT * FROM project_tasks WHERE id = ?').get(id); if (!t) throw new Error('That task isn’t here any more.'); return t; }

  tasks(id) {
    return this.#q(`SELECT t.*, p.deleted_at AS gone, p.id AS there, (SELECT done_at FROM plan_done d WHERE d.plan_id = t.plan_id AND d.date = p.start_date) AS plan_done, p.start_date AS plan_on
      FROM project_tasks t LEFT JOIN plans p ON p.id = t.plan_id WHERE t.project_id = ? ORDER BY t.position`).all(id)
      .map((r) => { const linked = Boolean(r.plan_id && r.there && r.gone === null); return { id: r.id, title: r.title, done: Boolean(r.done_at || (linked && r.plan_done)), planned: linked ? r.plan_on : null }; });
  }

  #short(p, today) {
    const tasks = this.tasks(p.id); const time = this.#q(TIME).all(p.id); const since = addDays(today, -6);
    return { id: p.id, title: p.title, why: p.why || '', due: p.due, doneAt: p.done_at, goal: p.goal_id ? { ...(this.#q('SELECT id, title, year FROM goals WHERE id = ?').get(p.goal_id) || {}) } : null,
      total: tasks.length, done: tasks.filter((t) => t.done).length, next: tasks.find((t) => !t.done) || null, minutes: Math.round(time.reduce((a, r) => a + r.ms, 0) / 60000), week: Math.round(time.filter((r) => r.date >= since).reduce((a, r) => a + r.ms, 0) / 60000) };
  }

  list(today) { return this.#q('SELECT * FROM projects WHERE deleted_at IS NULL ORDER BY done_at IS NOT NULL, position').all().map((p) => this.#short(p, today)).map((p) => ({ ...p, goal: p.goal?.id ? p.goal : null })); }

  get(id, today) {
    const p = this.#row(id); const s = this.#short(p, today); const time = this.#q(TIME).all(id); const from = addDays(today, -13);
    const map = this.#q('SELECT map_id AS id FROM project_maps WHERE project_id = ?').get(id);
    return { ...s, goal: s.goal?.id ? s.goal : null, today, tasks: this.tasks(id), notes: this.notes.about('project', id), ideas: map ? this.#q('SELECT count(*) n FROM map_nodes WHERE map_id = ? AND parent_id IS NOT NULL').get(map.id).n : 0,
      days: Array.from({ length: 14 }, (_, i) => { const d = addDays(from, i); return { date: d, min: Math.round(time.filter((r) => r.date === d).reduce((a, r) => a + r.ms, 0) / 60000) }; }) };
  }

  create(x) {
    const id = crypto.randomUUID(); const pos = this.#q('SELECT max(position) m FROM projects').get().m ?? 0;
    this.#q('INSERT INTO projects (id, title, why, goal_id, due, position, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, text(x.title, 120, 'What’s the project?'), text(x.why, 400) || null, x.goalId ? String(x.goalId).slice(0, 60) : null, isDate(x.due) ? x.due : null, pos + 1, this.now());
    return id;
  }

  edit(id, x) {
    const p = this.#row(id); const has = (k) => Object.hasOwn(x, k);
    if (has('due') && x.due && !isDate(x.due)) throw new Error('That isn’t a date.');
    this.#q('UPDATE projects SET title = ?, why = ?, goal_id = ?, due = ?, done_at = ? WHERE id = ?').run(has('title') ? text(x.title, 120, 'What’s the project?') : p.title, has('why') ? text(x.why, 400) || null : p.why, has('goalId') ? (x.goalId ? String(x.goalId).slice(0, 60) : null) : p.goal_id, has('due') ? x.due || null : p.due, has('done') ? (x.done ? p.done_at || this.now() : null) : p.done_at, id);
  }

  /** Its tasks, notes and map stay in the file, so it can always come back. */
  remove(id) { this.#row(id); this.#q('UPDATE projects SET deleted_at = ? WHERE id = ?').run(this.now(), id); }

  restore(id) { this.#q('UPDATE projects SET deleted_at = NULL WHERE id = ?').run(id); }

  addTask(id, title) {
    this.#row(id); const t = text(title, 200, 'What’s the task?');
    if (this.#q('SELECT count(*) n FROM project_tasks WHERE project_id = ?').get(id).n >= 500) throw new Error('500 tasks is the limit. Finish or remove some first.');
    const tid = crypto.randomUUID(); const pos = this.#q('SELECT max(position) m FROM project_tasks WHERE project_id = ?').get(id).m ?? 0;
    this.#q('INSERT INTO project_tasks (id, project_id, title, position, created_at) VALUES (?, ?, ?, ?, ?)').run(tid, id, t, pos + 1, this.now());
    return tid;
  }

  editTask(id, { title, done, first }) {
    const t = this.#task(id);
    if (title !== undefined) this.#q('UPDATE project_tasks SET title = ? WHERE id = ?').run(text(title, 200, 'What’s the task?'), id);
    if (first) this.#q('UPDATE project_tasks SET position = (SELECT min(position) FROM project_tasks WHERE project_id = ?) - 1 WHERE id = ?').run(t.project_id, id);
    if (done !== undefined) {
      this.#q('UPDATE project_tasks SET done_at = ? WHERE id = ?').run(done ? this.now() : null, id);
      const plan = t.plan_id && this.#q('SELECT * FROM plans WHERE id = ? AND deleted_at IS NULL').get(t.plan_id);
      if (plan) this.plans.setDone(t.plan_id, plan.start_date, Boolean(done));
    }
  }

  /** Puts a task on a day, as a plan. If it's planned already, the plan moves. */
  scheduleTask(id, day) {
    const t = this.#task(id); if (!isDate(day)) throw new Error('That isn’t a date.');
    const had = t.plan_id && this.#q('SELECT start_date d FROM plans WHERE id = ? AND deleted_at IS NULL').get(t.plan_id);
    if (had) { this.plans.edit(t.plan_id, had.d, { date: day }, 'all'); return t.plan_id; }
    const plan = this.plans.create({ title: t.title, date: day, goalId: this.#q('SELECT goal_id g FROM projects WHERE id = ?').get(t.project_id).g });
    this.#q('UPDATE project_tasks SET plan_id = ?, plan_date = ? WHERE id = ?').run(plan, day, id);
    return plan;
  }

  removeTask(id) { const t = this.#task(id); this.#q('DELETE FROM project_tasks WHERE id = ?').run(id); return { ...t }; }

  restoreTask(r) { this.#q('INSERT OR IGNORE INTO project_tasks (id, project_id, title, done_at, plan_id, plan_date, position, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(String(r.id).slice(0, 60), String(r.project_id).slice(0, 60), text(r.title, 200, 'Empty.'), r.done_at ?? null, r.plan_id ?? null, r.plan_date ?? null, Number(r.position) || 0, Number(r.created_at) || this.now()); }

  /** The next open task of every project that's going on, for Focus and the morning. */
  next(today) { return this.list(today).filter((p) => !p.doneAt && p.next).map((p) => ({ id: p.next.id, title: p.next.title, planned: p.next.planned, project: p.title, projectId: p.id })); }

  ofGoal(goalId, today) { return this.list(today).filter((p) => p.goal?.id === goalId); }

  /** Which project a plan belongs to: { plan id: { id, title } } */
  byPlan() { return Object.fromEntries(this.#q('SELECT t.plan_id, p.id, p.title FROM project_tasks t JOIN projects p ON p.id = t.project_id WHERE t.plan_id IS NOT NULL AND p.deleted_at IS NULL').all().map((r) => [r.plan_id, { id: r.id, title: r.title }])); }
}
module.exports = { Projects };
