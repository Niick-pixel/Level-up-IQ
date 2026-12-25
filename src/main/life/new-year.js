// Setting up a new year: a word, which goals come along, where you stand, the first steps.
// From 15 December to the end of January. Last year is only ever copied from, never changed.
const crypto = require('crypto');
const { isDate, addDays } = require('../../shared/recurrence.js');

const text = (v, n) => String(v ?? '').trim().slice(0, n);

class NewYear {
  constructor(space) { Object.assign(this, { space, life: space.life, db: space.life.db }); this.before = null; }

  #q(sql) { return this.db.prepare(sql); }

  #get() { return { done: null, no: null, later: null, ...this.life.getSetting('newYear', {}) }; }

  #set(patch) { this.life.setSetting('newYear', { ...this.#get(), ...patch }); }

  /** The year to set up, or null outside the season. */
  year(today = this.space.day.today()) { const y = Number(today.slice(0, 4)); const md = today.slice(5); return md >= '12-15' ? y + 1 : md < '02-01' ? y : null; }

  /** What Home shows: the year, and whether it has begun. Null when there's nothing to ask. */
  offer() {
    const today = this.space.day.today(); const y = this.year(today); const s = this.#get();
    if (!y || s.done === y || s.no === y || (s.later && today < s.later)) return null;
    return { year: y, days: Math.max(0, Math.round((Date.parse(`${y}-01-01T12:00Z`) - Date.parse(`${today}T12:00Z`)) / 86400000)) };
  }

  later() { this.#set({ later: addDays(this.space.day.today(), 3) }); this.space.touch(); }

  never() { this.#set({ no: this.year() }); this.space.touch(); }

  page() {
    const { day, goals, projects } = this.space; const today = day.today(); const y = this.year(today); if (!y) return { today, year: null };
    const old = day.year(y - 1); const now = day.year(y); const had = new Set(now.goals.map((g) => g.title.toLowerCase())); const heat = day.heat(y - 1); const wheels = day.wheels(); const month = today.slice(0, 7);
    const months = Object.keys(wheels).filter((m) => m < month); const share = goals.shares(y - 1); const open = projects.list(today).filter((p) => !p.doneAt);
    const best = this.#q("SELECT h.name, count(*) n FROM habit_log l JOIN habits h ON h.id = l.habit_id WHERE l.date BETWEEN ? AND ? GROUP BY h.id ORDER BY n DESC LIMIT 1").get(`${y - 1}-01-01`, `${y - 1}-12-31`);
    return {
      today, year: y, done: this.#get().done === y, month, wheel: wheels[month] || null, before: wheels[months.at(-1)] || null,
      old: {
        word: old.word, days: Object.keys(heat).length, things: Object.values(heat).reduce((a, b) => a + b, 0), habit: best ? { name: best.name, n: best.n } : null, pages: this.#q('SELECT coalesce(sum(pages), 0) n FROM reading_log WHERE date BETWEEN ? AND ?').get(`${y - 1}-01-01`, `${y - 1}-12-31`).n,
        reached: old.goals.filter((g) => g.done_at).map((g) => g.title), mainId: old.mainGoalId,
        open: old.goals.filter((g) => !g.done_at && !had.has(g.title.toLowerCase())).map((g) => ({ id: g.id, title: g.title, next: g.next_action || '', steps: share[g.id]?.total ? share[g.id].total - share[g.id].done : 0, done: share[g.id]?.done || 0, projects: open.filter((p) => p.goal?.id === g.id).map((p) => p.title) })),
      },
      now: { word: now.word, mainId: now.mainGoalId, goals: now.goals.filter((g) => !g.done_at).map((g) => ({ id: g.id, title: g.title, next: g.next_action || '' })), all: now.goals.length },
    };
  }

  #copy(y) {
    const all = (sql, ...a) => this.#q(sql).all(...a).map((r) => ({ ...r }));
    return { year: y, row: this.#q('SELECT * FROM years WHERE year = ?').get(y) || null, goals: all('SELECT * FROM goals WHERE year = ?', y), steps: all('SELECT * FROM goal_steps WHERE goal_id IN (SELECT id FROM goals WHERE year = ?)', y), moved: [], plans: [], bubbles: [], state: this.#get() };
  }

  /**
   * Everything at once. goals: [{ from?: last year's goal, id?: one this year already has, title, next, day?, steps?, projects? }], in order.
   * main: the index of the main goal. map: a bubble for each goal on the year's focus map.
   */
  save({ word, goals = [], main = null, map = false, wheel = null }) {
    const { day, plans } = this.space; const y = this.year(); if (!y) throw new Error('The new year is set up between 15 December and the end of January.');
    const list = goals.slice(0, 5).map((g) => ({ ...g, title: text(g?.title, 200), next: text(g?.next, 200) })).filter((g) => g.title);
    const undo = this.#copy(y); const old = day.year(y - 1).goals; const have = undo.goals; const fresh = list.filter((g) => !have.some((x) => x.id === g.id));
    if (have.length + fresh.length > 5) throw new Error('Five goals is the limit.');
    if (map) this.space.maps.forYear(y); // made on first use, in a step of its own
    const ids = this.life.tx(() => {
      day.startYear(y); day.setWord(y, text(word, 60));
      const made = list.map((g) => {
        const mine = have.find((x) => x.id === g.id); const id = day.saveGoal(y, { id: mine?.id, title: g.title, nextAction: g.next, done: Boolean(mine?.done_at) });
        const from = !mine && old.find((x) => x.id === g.from);
        if (from && g.steps !== false) this.space.goals.copyOpen(from.id, id, y);
        if (from && g.projects) for (const p of this.#q('SELECT id, goal_id FROM projects WHERE goal_id = ? AND deleted_at IS NULL AND done_at IS NULL').all(from.id)) { undo.moved.push({ ...p }); this.#q('UPDATE projects SET goal_id = ? WHERE id = ?').run(id, p.id); }
        return id;
      });
      if (made[main]) day.setMainGoal(y, made[main]);
      if (map) this.#bubbles(y, made, list, undo);
      this.#set({ done: y });
      return made;
    });
    // plans keep their own undo and open their own transaction
    list.forEach((g, i) => { if (g.next && isDate(g.day)) undo.plans.push([plans.create({ title: g.next, date: g.day, goalId: ids[i] }), g.day]); });
    if (wheel) day.setWheel(day.today().slice(0, 7), wheel); // where you stand is a fact about today, so undo leaves it
    this.before = undo; this.space.touch();
    return { year: y, goals: ids };
  }

  #bubbles(y, ids, list, undo) {
    const m = this.space.maps.forYear(y); const root = m.nodes.find((n) => !n.parent); const had = new Set(m.nodes.map((n) => n.text.trim().toLowerCase())); let pos = m.nodes.length;
    ids.forEach((id, i) => { if (had.has(list[i].title.toLowerCase())) return; const node = crypto.randomUUID(); undo.bubbles.push(node); this.#q("INSERT INTO map_nodes (id, map_id, parent_id, text, position, folded, link_kind, link_id) VALUES (?, ?, ?, ?, ?, 0, 'goal', ?)").run(node, m.id, root.id, list[i].title, pos++, id); });
  }

  /** Puts the new year back as it was before save(). Only the last one, while the app is open. */
  undo() {
    const b = this.before; if (!b) throw new Error('There’s nothing to take back any more.');
    const put = (table, r) => { const c = Object.keys(r); this.#q(`INSERT INTO ${table} (${c.join(', ')}) VALUES (${c.map(() => '?').join(', ')})`).run(...Object.values(r)); };
    for (const [id, d] of b.plans) { try { this.space.plans.remove(id, d); } catch { /* already deleted */ } }
    this.life.tx(() => {
      for (const p of b.moved) this.#q('UPDATE projects SET goal_id = ? WHERE id = ?').run(p.goal_id, p.id);
      for (const id of b.bubbles) this.#q('DELETE FROM map_nodes WHERE id = ?').run(id);
      this.#q('DELETE FROM goal_steps WHERE goal_id IN (SELECT id FROM goals WHERE year = ?)').run(b.year); this.#q('DELETE FROM goals WHERE year = ?').run(b.year); this.#q('DELETE FROM years WHERE year = ?').run(b.year);
      if (b.row) put('years', b.row); for (const g of b.goals) put('goals', g); for (const s of b.steps) put('goal_steps', s);
      this.life.setSetting('newYear', b.state);
    });
    this.before = null; this.space.touch();
  }
}

module.exports = { NewYear };
