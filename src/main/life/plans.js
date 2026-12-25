// Plans: once or repeating, with changes to single days. A repeating plan is one row; what differs on
// a date is in plan_changes, and what was done is in plan_done, both under the original date.
//
// Every change can be undone: the rows it touches are copied first.
const crypto = require('crypto');
const { occursOn, cleanRule, isDate, addDays, daysBetween, weekday, nextDate, keyOf } = require('../../shared/recurrence.js');

const LEVELS = ['quiet', 'nudge', 'nag', 'never'];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const UNDO_LIMIT = 100;

const title = (v) => { const s = String(v ?? '').trim().slice(0, 300); if (!s) throw new Error('What is it?'); return s; };
const date = (v) => { if (!isDate(v)) throw new Error('That isn’t a date.'); return v; };
const time = (v) => (v == null || v === '' ? null : TIME.test(v) ? v : (() => { throw new Error('That isn’t a time.'); })());
const mins = (v) => { if (v == null || v === '') return null; const n = Math.round(Number(v)); if (!(n >= 5 && n <= 1440)) throw new Error('A plan lasts from 5 minutes to 24 hours.'); return n; };
const level = (v) => (LEVELS.includes(v) ? v : 'quiet');

class Plans {
  constructor(life, { now = Date.now } = {}) { this.life = life; this.db = life.db; this.now = now; this.undos = []; this.count = 0; }

  #q(sql) { return this.db.prepare(sql); }

  #row(id) { const r = this.#q('SELECT * FROM plans WHERE id = ? AND deleted_at IS NULL').get(id); if (!r) throw new Error('That plan isn’t here any more.'); return { ...r, rule: r.rule_json ? JSON.parse(r.rule_json) : null }; }

  // --- undo

  #copy(ids) {
    return ids.map((id) => ({
      id, plan: this.#q('SELECT * FROM plans WHERE id = ?').get(id) || null,
      changes: this.#q('SELECT * FROM plan_changes WHERE plan_id = ? ORDER BY date').all(id), done: this.#q('SELECT * FROM plan_done WHERE plan_id = ? ORDER BY date').all(id),
    }));
  }

  #insert(table, row) { const c = Object.keys(row); this.#q(`INSERT INTO ${table} (${c.join(', ')}) VALUES (${c.map(() => '?').join(', ')})`).run(...Object.values(row)); }

  /** Runs a change as one step that undo() can take back. `ids`: every plan it may touch or create. */
  #change(what, ids, fn) {
    const before = this.#copy(ids);
    const out = this.life.tx(fn);
    this.undos.push({ n: ++this.count, what, before, after: this.#copy(ids) });
    if (this.undos.length > UNDO_LIMIT) this.undos.shift();
    return out;
  }

  /** The number of the last change, for a message that can take back that one and no other. */
  last() { return this.undos.at(-1)?.n ?? null; }

  /** The newest change, or change `n`: that one only if its plans still are as it left them. */
  undo(n = null) {
    const at = n === null ? this.undos.length - 1 : this.undos.findIndex((x) => x.n === n);
    const u = this.undos[at];
    if (!u) { if (n === null) return null; throw new Error('That was already taken back.'); }
    if (n !== null && JSON.stringify(this.#copy(u.after.map((x) => x.id))) !== JSON.stringify(u.after)) throw new Error('That plan has changed since. Press Ctrl+Z in Today or the week to go back step by step.');
    this.undos.splice(at, 1);
    this.life.tx(() => {
      for (const b of u.before) {
        this.#q('DELETE FROM plans WHERE id = ?').run(b.id);
        if (!b.plan) continue;
        this.#insert('plans', b.plan);
        for (const c of b.changes) this.#insert('plan_changes', c);
        for (const d of b.done) this.#insert('plan_done', d);
      }
    });
    return u.what;
  }

  // --- reading

  /** Everything that happens from one date to another, in order. */
  between(from, to) {
    date(from); date(to);
    if (daysBetween(from, to) > 800) throw new Error('That’s too long a stretch.');
    const plans = this.#q('SELECT * FROM plans WHERE deleted_at IS NULL AND start_date <= ? OR id IN (SELECT plan_id FROM plan_changes WHERE new_date BETWEEN ? AND ?)').all(to, from, to).filter((p) => p.deleted_at === null);
    const by = (rows) => { const m = new Map(); for (const r of rows) m.set(`${r.plan_id}|${r.date}`, r); return m; };
    const changes = by(this.#q('SELECT * FROM plan_changes').all());
    const done = by(this.#q('SELECT * FROM plan_done').all());
    const out = [];
    const add = (p, rule, day, c) => out.push({
      id: p.id, date: day, on: c?.new_date || day, time: c && c.new_time !== null ? c.new_time || null : p.start_time, durationMin: c?.new_duration ?? p.duration_min,
      title: p.title, notes: p.notes, annoy: p.annoy, goalId: p.goal_id, postponed: p.postponed, repeats: Boolean(rule), rule, until: p.until, startDate: p.start_date, moved: Boolean(c), doneAt: done.get(`${p.id}|${day}`)?.done_at || null,
    });
    for (const p of plans) {
      const rule = p.rule_json ? JSON.parse(p.rule_json) : null;
      for (let d = from < p.start_date ? p.start_date : from; d <= to; d = addDays(d, 1)) {
        if (!rule && d > p.start_date) break;
        if (!occursOn(rule, p.start_date, d, p.until)) continue;
        const c = changes.get(`${p.id}|${d}`);
        if (c?.cancelled || (c?.new_date && (c.new_date < from || c.new_date > to))) continue;
        add(p, rule, d, c);
      }
      // moved into this stretch from outside it
      for (const c of changes.values()) if (c.plan_id === p.id && !c.cancelled && c.new_date && c.new_date >= from && c.new_date <= to && (c.date < from || c.date > to)) add(p, rule, c.date, c);
    }
    return out.sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : (a.time || '').localeCompare(b.time || '') || a.title.localeCompare(b.title)));
  }

  // --- changing

  create(input) {
    const id = crypto.randomUUID();
    const rule = cleanRule(input.rule);
    const start = date(input.date);
    const row = {
      id, title: title(input.title), start_date: rule ? nextDate(rule.freq === 'weekly' ? { ...rule, every: 1 } : rule, start, start) || start : start, start_time: time(input.time), duration_min: mins(input.durationMin),
      rule_json: rule ? JSON.stringify(rule) : null, until: rule && input.until ? date(input.until) : null, annoy: level(input.annoy), goal_id: input.goalId ? String(input.goalId).slice(0, 60) : null, notes: input.notes ? String(input.notes).slice(0, 5000) : null, created_at: this.now(), deleted_at: null, postponed: 0,
    };
    if (row.annoy !== 'quiet' && !row.start_time) throw new Error('Give it a time first, so it knows when to remind you.');
    this.#change('add', [id], () => this.#insert('plans', row));
    return id;
  }

  setDone(id, day, on = true, { silent = false } = {}) {
    this.#row(id); date(day);
    const run = () => {
      if (on) this.#q('INSERT OR IGNORE INTO plan_done VALUES (?, ?, ?)').run(id, day, this.now());
      else this.#q('DELETE FROM plan_done WHERE plan_id = ? AND date = ?').run(id, day);
    };
    if (!silent) { this.#change(on ? 'done' : 'not done', [id], run); return; }
    // an answered alarm isn't a step to undo, and undoing an older step mustn't lose the answer
    run(); const [{ done }] = this.#copy([id]); const row = done.find((d) => d.date === day);
    for (const u of this.undos) for (const c of [...u.before, ...u.after]) if (c.id === id && c.plan) c.done = [...c.done.filter((d) => d.date !== day), ...(row ? [row] : [])].sort((a, b) => a.date.localeCompare(b.date));
  }

  /**
   * Changes one plan. For a repeating one, scope says how much of it: 'one', 'following' or 'all'.
   * patch: { title, date, time, durationMin, rule, until, annoy, notes, goalId } (only what changes)
   */
  edit(id, day, patch, scope = 'all') {
    const p = this.#row(id); date(day);
    const has = (k) => Object.hasOwn(patch, k);
    if (!p.rule) scope = 'all';
    const seen = this.#q('SELECT * FROM plan_changes WHERE plan_id = ? AND date = ?').get(id, day);
    const to = has('date') ? date(patch.date) : null;
    const next = {
      title: has('title') ? title(patch.title) : p.title, start_time: has('time') ? time(patch.time) : p.start_time, duration_min: has('durationMin') ? mins(patch.durationMin) : p.duration_min,
      annoy: has('annoy') ? level(patch.annoy) : p.annoy, notes: has('notes') ? (patch.notes ? String(patch.notes).slice(0, 5000) : null) : p.notes, goal_id: has('goalId') ? patch.goalId || null : p.goal_id,
    };
    if (next.annoy !== 'quiet' && !next.start_time) throw new Error('Give it a time first, so it knows when to remind you.');

    if (scope === 'one') {
      if (['title', 'annoy', 'notes', 'goalId', 'rule'].some((k) => has(k) && JSON.stringify(patch[k] ?? null) !== JSON.stringify({ title: p.title, annoy: p.annoy, notes: p.notes, goalId: p.goal_id, rule: p.rule }[k] ?? null))) {
        // more than a move: this day becomes a plan of its own
        const nid = crypto.randomUUID();
        return this.#change('change', [id, nid], () => {
          this.#insert('plans', { id: nid, ...next, start_time: has('time') ? next.start_time : seen?.new_time ?? p.start_time, start_date: to || seen?.new_date || day, rule_json: null, until: null, created_at: this.now(), deleted_at: null, postponed: 0 });
          this.#q('UPDATE plan_done SET plan_id = ?, date = ? WHERE plan_id = ? AND date = ?').run(nid, to || seen?.new_date || day, id, day);
          this.#q('INSERT INTO plan_changes (plan_id, date, cancelled) VALUES (?, ?, 1) ON CONFLICT(plan_id, date) DO UPDATE SET cancelled = 1').run(id, day);
          return nid;
        });
      }
      return this.#change('move', [id], () => {
        this.#q('INSERT INTO plan_changes (plan_id, date, new_date, new_time, new_duration, cancelled) VALUES (?, ?, ?, ?, ?, 0) ON CONFLICT(plan_id, date) DO UPDATE SET new_date = excluded.new_date, new_time = excluded.new_time, new_duration = excluded.new_duration, cancelled = 0')
          .run(id, day, to ? (to === day ? null : to) : seen?.new_date ?? null, has('time') ? next.start_time ?? '' : seen?.new_time ?? null, has('durationMin') ? next.duration_min : seen?.new_duration ?? null);
        return id;
      });
    }

    const shown = seen?.new_date || day; // where it was dragged from
    const delta = to ? daysBetween(p.rule ? shown : p.start_date, to) : 0;
    let rule = has('rule') ? cleanRule(patch.rule) : p.rule;
    if (rule?.freq === 'weekly' && delta && !has('rule')) rule = { ...rule, days: (rule.days || [weekday(p.start_date)]).map((d) => (((d + delta) % 7) + 7) % 7).sort((a, b) => a - b) };
    const until = has('until') ? (patch.until ? date(patch.until) : null) : p.until && delta ? addDays(p.until, delta) : p.until;

    if (scope === 'following' && day > p.start_date) {
      const nid = crypto.randomUUID();
      return this.#change('change', [id, nid], () => {
        const from = addDays(day, delta);
        this.#insert('plans', { id: nid, ...next, start_date: rule ? nextDate(rule.freq === 'weekly' ? { ...rule, every: 1 } : rule, from, from) || from : from, rule_json: rule ? JSON.stringify(rule) : null, until: rule ? until : null, created_at: this.now(), deleted_at: null, postponed: 0 });
        this.#carry(id, nid, day, delta);
        this.#q('UPDATE plans SET until = ? WHERE id = ?').run(addDays(day, -1), id);
        return nid;
      });
    }
    return this.#change('change', [id], () => {
      const start = addDays(p.start_date, delta);
      const first = has('rule') && rule ? nextDate(rule.freq === 'weekly' ? { ...rule, every: 1 } : rule, start, start) || start : start;
      this.#q('UPDATE plans SET title = ?, start_time = ?, duration_min = ?, annoy = ?, notes = ?, goal_id = ?, start_date = ?, rule_json = ?, until = ? WHERE id = ?')
        .run(next.title, next.start_time, next.duration_min, next.annoy, next.notes, next.goal_id, first, rule ? JSON.stringify(rule) : null, rule ? until : null, id);
      if (seen) this.#q('DELETE FROM plan_changes WHERE plan_id = ? AND date = ?').run(id, day); // it follows the series again
      if (delta) this.#carry(id, id, '0000-01-01', delta);
      if (delta > 0 && !p.rule && !rule && p.start_date <= keyOf(new Date(this.now()))) this.#q('UPDATE plans SET postponed = postponed + 1 WHERE id = ?').run(id); // dragged to a later day: put off too
      if (patch.fresh) this.#q('UPDATE plans SET postponed = 0 WHERE id = ?').run(id);
      return id;
    });
  }

  /** What was changed or done on single days moves along with the series. */
  #carry(from, to, since, delta) {
    for (const table of ['plan_changes', 'plan_done']) {
      const rows = this.#q(`SELECT * FROM ${table} WHERE plan_id = ? AND date >= ?`).all(from, since);
      this.#q(`DELETE FROM ${table} WHERE plan_id = ? AND date >= ?`).run(from, since);
      for (const r of rows) this.#insert(table, { ...r, plan_id: to, date: addDays(r.date, delta) });
    }
  }

  remove(id, day, scope = 'all') {
    const p = this.#row(id); date(day);
    this.#change('delete', [id], () => {
      if (p.rule && scope === 'one') this.#q('INSERT INTO plan_changes (plan_id, date, cancelled) VALUES (?, ?, 1) ON CONFLICT(plan_id, date) DO UPDATE SET cancelled = 1').run(id, day);
      else if (p.rule && scope === 'following' && day > p.start_date) this.#q('UPDATE plans SET until = ? WHERE id = ?').run(addDays(day, -1), id);
      else this.#q('UPDATE plans SET deleted_at = ? WHERE id = ?').run(this.now(), id);
    });
  }

  /** Put off to another day. The third time, the app asks what you really want. */
  postpone(id, day, to) {
    const p = this.#row(id); date(to);
    if (p.rule) return this.edit(id, day, { date: to }, 'one');
    return this.#change('put off', [id], () => { this.#q('UPDATE plans SET start_date = ?, postponed = postponed + 1 WHERE id = ?').run(to, id); return id; });
  }
}

module.exports = { Plans, LEVELS, TIME };
