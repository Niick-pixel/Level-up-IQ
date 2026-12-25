// The small things of a day: The List, Top 3, water, sleep, moving, mood, habits, reading, counters,
// the one line, and the year card.
const crypto = require('crypto');
const { cleanRule, occursOn, addDays, isDate, keyOf, weekStart } = require('../../shared/recurrence.js');
const { habitStats } = require('../../shared/habit-stats.js');
const { LEVELS, TIME } = require('./plans');

const DAY = 86400000;
const LIMITS = { water: [0, 40], sleep_min: [0, 1440], move_min: [0, 1440], mood: [1, 5], energy: [1, 5] };
const MILESTONES = [1, 3, 7, 14, 21, 30, 60, 90, 120, 180, 270, 365, 500, 730, 1000, 1500, 2000];
const GOALS = { water: 8, sleepMin: 480, moveMin: 30, pages: 20 };
const AREAS = ['body', 'mind', 'work', 'money', 'love', 'family', 'fun', 'growth'];
const text = (v, max, ask) => { const s = String(v ?? '').trim().slice(0, max); if (!s && ask) throw new Error(ask); return s; };
const date = (v) => { if (!isDate(v)) throw new Error('That isn’t a date.'); return v; };

class Day {
  constructor(life, { now = Date.now } = {}) { this.life = life; this.db = life.db; this.now = now; }

  #q(sql) { return this.db.prepare(sql); }

  today() { return keyOf(new Date(this.now())); }

  goals() { return { ...GOALS, ...this.life.getSetting('goals', {}) }; }

  setGoals(patch) {
    const g = this.goals();
    for (const [k, lo, hi] of [['water', 1, 30], ['sleepMin', 180, 900], ['moveMin', 5, 600], ['pages', 1, 500]]) if (k in patch) { const n = Math.round(Number(patch[k])); if (!(n >= lo && n <= hi)) throw new Error(`Choose a number from ${lo} to ${hi}.`); g[k] = n; }
    this.life.setSetting('goals', g);
    return g;
  }

  // --- numbers

  metric(day, kind) { return this.#q('SELECT value FROM metrics WHERE date = ? AND kind = ?').get(day, kind)?.value ?? null; }

  setMetric(day, kind, value) {
    const lim = LIMITS[kind];
    if (!lim) throw new Error('Unknown number.');
    date(day);
    if (value === null) { this.#q('DELETE FROM metrics WHERE date = ? AND kind = ?').run(day, kind); return null; }
    const v = Math.min(lim[1], Math.max(lim[0], Math.round(Number(value))));
    if (!Number.isFinite(v)) throw new Error('That isn’t a number.');
    this.#q('INSERT INTO metrics VALUES (?, ?, ?, ?) ON CONFLICT(date, kind) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at').run(day, kind, v, this.now());
    return v;
  }

  addMetric(day, kind, by) { return this.setMetric(day, kind, (this.metric(day, kind) || 0) + Number(by)); }

  metrics(from, to) { return this.#q('SELECT date, kind, value FROM metrics WHERE date BETWEEN ? AND ? ORDER BY date').all(from, to).map((r) => ({ ...r })); }

  // --- The List

  #comeBack(day) { this.#q('UPDATE list_items SET sent_to = NULL, postponed = postponed + 1 WHERE sent_to < ? AND done_at IS NULL').run(day); }

  /** Things sent to a day that came and went return here, counted as put off once more. */
  list(day = this.today()) {
    this.#comeBack(day);
    const since = new Date(this.now()).setHours(0, 0, 0, 0);
    return this.#q('SELECT * FROM list_items WHERE done_at IS NULL OR done_at >= ? ORDER BY done_at IS NOT NULL, position').all(since).map((r) => ({ ...r }));
  }

  addToList(t, { sendTo = null } = {}) {
    const id = crypto.randomUUID();
    const pos = this.#q('SELECT max(position) m FROM list_items').get().m ?? 0;
    this.#q('INSERT INTO list_items VALUES (?, ?, ?, 0, NULL, ?, ?)').run(id, text(t, 500, 'Type something first.'), pos + 1, sendTo ? date(sendTo) : null, this.now());
    return id;
  }

  editItem(id, patch) {
    this.#comeBack(this.today()); // so a day that passed is counted even if nobody looked
    const cur = this.#q('SELECT * FROM list_items WHERE id = ?').get(id);
    if (!cur) throw new Error('That isn’t on the list any more.');
    const n = { text: 'text' in patch ? text(patch.text, 500, 'Type something first.') : cur.text, sent_to: 'sendTo' in patch ? (patch.sendTo ? date(patch.sendTo) : null) : cur.sent_to, done_at: 'done' in patch ? (patch.done ? this.now() : null) : cur.done_at, postponed: patch.fresh ? 0 : cur.postponed, position: Number.isFinite(patch.position) ? patch.position : cur.position };
    this.#q('UPDATE list_items SET text = ?, sent_to = ?, done_at = ?, postponed = ?, position = ? WHERE id = ?').run(n.text, n.sent_to, n.done_at, n.postponed, n.position, id);
  }

  /** Returns the row, so it can be put back. */
  removeItem(id) { const r = this.#q('SELECT * FROM list_items WHERE id = ?').get(id); this.#q('DELETE FROM list_items WHERE id = ?').run(id); return r ? { ...r } : null; }

  restoreItem(r) { this.#q('INSERT OR IGNORE INTO list_items (id, text, position, postponed, done_at, sent_to, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(String(r.id).slice(0, 60), text(r.text, 500, 'Empty.'), Number(r.position) || 0, Math.max(0, Math.round(Number(r.postponed)) || 0), r.done_at ? Number(r.done_at) : null, r.sent_to && isDate(r.sent_to) ? r.sent_to : null, Number(r.created_at) || this.now()); }

  // --- Top 3

  topThree(day) { const rows = this.#q('SELECT * FROM top_three WHERE date = ?').all(day); return [1, 2, 3].map((slot) => { const r = rows.find((x) => x.slot === slot); return { slot, text: r?.text || '', doneAt: r?.done_at || null }; }); }

  setTop(day, slot, patch) {
    date(day);
    if (![1, 2, 3].includes(slot)) throw new Error('There are three.');
    const cur = this.#q('SELECT * FROM top_three WHERE date = ? AND slot = ?').get(day, slot);
    const t = 'text' in patch ? text(patch.text, 200) : cur?.text || '';
    if (!t) { this.#q('DELETE FROM top_three WHERE date = ? AND slot = ?').run(day, slot); return; }
    this.#q('INSERT INTO top_three (date, slot, text, done_at) VALUES (?, ?, ?, ?) ON CONFLICT(date, slot) DO UPDATE SET text = excluded.text, done_at = excluded.done_at').run(day, slot, t, 'done' in patch ? (patch.done ? this.now() : null) : cur?.done_at ?? null);
  }

  // --- habits

  addHabit(input) {
    const id = crypto.randomUUID();
    const pos = this.#q('SELECT max(position) m FROM habits').get().m ?? 0;
    this.#q('INSERT INTO habits (id, name, rule_json, annoy, gym_minutes, position, created_at, archived_at, remind_at, small) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)').run(id, ...Object.values(this.#habit(input)).slice(0, 4), pos + 1, this.now(), this.#habit(input).remind_at, this.#habit(input).small);
    return id;
  }

  #habit(x) {
    const h = { name: text(x.name, 120, 'What’s the habit?'), rule_json: JSON.stringify(cleanRule(x.rule) || { freq: 'daily', every: 1 }), annoy: LEVELS.includes(x.annoy) ? x.annoy : 'quiet', gym_minutes: x.gymMinutes ? Math.min(600, Math.max(1, Math.round(Number(x.gymMinutes)) || 0)) || null : null, remind_at: TIME.test(x.remindAt || '') ? x.remindAt : null, small: text(x.small, 120) || null };
    if (h.annoy !== 'quiet' && !h.remind_at) throw new Error('Choose a time, so it knows when to remind you.');
    return h;
  }

  editHabit(id, x) { const h = this.#habit(x); this.#q('UPDATE habits SET name = ?, rule_json = ?, annoy = ?, gym_minutes = ?, remind_at = ?, small = ? WHERE id = ?').run(...Object.values(h), id); }

  archiveHabit(id, on = true) { this.#q('UPDATE habits SET archived_at = ? WHERE id = ?').run(on ? this.now() : null, id); }

  /** small: only the smaller version was done. The day counts, and it's remembered as a small one. */
  setHabit(id, day, on, small = false) {
    date(day);
    if (on && small) this.#q('INSERT OR IGNORE INTO habit_small VALUES (?, ?)').run(id, day); else this.#q('DELETE FROM habit_small WHERE habit_id = ? AND date = ?').run(id, day);
    if (on) this.#q('INSERT OR IGNORE INTO habit_log VALUES (?, ?, ?)').run(id, day, this.now());
    else this.#q('DELETE FROM habit_log WHERE habit_id = ? AND date = ?').run(id, day);
  }

  // --- days off

  /** The days off as a Set of dates. */
  off() { return new Set(this.#q('SELECT date FROM days_off').all().map((r) => r.date)); }

  offOn(day) { const r = this.#q('SELECT why FROM days_off WHERE date = ?').get(day); return r ? { why: r.why } : null; }

  /** Days in a row with the same reason are one entry, newest first. */
  daysOff() {
    const out = [];
    for (const r of this.#q('SELECT * FROM days_off ORDER BY date').all()) { const l = out.at(-1); if (l && l.why === r.why && addDays(l.to, 1) === r.date) { l.to = r.date; l.days++; } else out.push({ from: r.date, to: r.date, why: r.why, days: 1 }); }
    return out.reverse();
  }

  /** Returns which days weren't off before (or had another reason), so exactly that can be taken back. */
  addDaysOff(from, to, why = '') {
    date(from); date(to); if (to < from) throw new Error('The last day is before the first.'); if (addDays(from, 365) < to) throw new Error('A year at a time is the limit.');
    const w = text(why, 60); const added = []; let days = 0;
    this.life.tx(() => { for (let d = from; d <= to; d = addDays(d, 1)) { days++; const had = this.offOn(d); if (had && (!w || had.why === w)) continue; added.push({ date: d, was: had ? had.why : null }); this.#q('INSERT INTO days_off VALUES (?, ?, ?) ON CONFLICT(date) DO UPDATE SET why = excluded.why').run(d, w, this.now()); } });
    return { days, added };
  }

  putBackDaysOff(added) { this.life.tx(() => { for (const x of (Array.isArray(added) ? added : []).slice(0, 400)) { date(x?.date); if (typeof x.was === 'string') this.#q('UPDATE days_off SET why = ? WHERE date = ?').run(text(x.was, 60), x.date); else this.#q('DELETE FROM days_off WHERE date = ?').run(x.date); } }); }

  dropDaysOff(from, to) { return Number(this.#q('DELETE FROM days_off WHERE date BETWEEN ? AND ?').run(date(from), date(to)).changes); }

  habits(day = this.today()) {
    const off = this.off();
    return this.#q('SELECT * FROM habits WHERE archived_at IS NULL ORDER BY position').all().map((r) => {
      const rule = JSON.parse(r.rule_json);
      const done = new Set(this.#q('SELECT date FROM habit_log WHERE habit_id = ?').all(r.id).map((x) => x.date));
      const start = [keyOf(new Date(r.created_at)), ...done].sort()[0];
      const week = [...Array(7)].map((_, i) => addDays(weekStart(day), i)).filter((d) => done.has(d)).length;
      return { id: r.id, name: r.name, rule, annoy: r.annoy, gymMinutes: r.gym_minutes, remindAt: r.remind_at, small: r.small, didSmall: Boolean(r.small && this.#q('SELECT 1 FROM habit_small WHERE habit_id = ? AND date = ?').get(r.id, day)), done: done.has(day), due: isDue(rule, start, day) && !off.has(day), since: start, week, last7: [...Array(7)].map((_, i) => done.has(addDays(day, i - 6))), run: runOf(rule, start, done, day, off) };
    });
  }

  /** Everything one habit's page needs. */
  habitPage(id, today = this.today()) {
    const r = this.#q('SELECT * FROM habits WHERE id = ?').get(id); if (!r) throw new Error('That habit isn’t here any more.');
    const rule = JSON.parse(r.rule_json); const done = this.#q('SELECT date FROM habit_log WHERE habit_id = ? ORDER BY date').all(id).map((x) => x.date); const small = this.#q('SELECT date FROM habit_small WHERE habit_id = ? ORDER BY date').all(id).map((x) => x.date);
    const start = [keyOf(new Date(r.created_at)), ...done].sort()[0]; const set = new Set(done); const off = this.off();
    return { id, name: r.name, rule, annoy: r.annoy, gymMinutes: r.gym_minutes, remindAt: r.remind_at, small: r.small, archived: Boolean(r.archived_at), today, start, days: done, smallDays: small, done: set.has(today), due: isDue(rule, start, today) && !off.has(today), offDays: [...off], run: runOf(rule, start, set, today, off), stats: habitStats({ rule, start, done, small, today, off: [...off] }) };
  }

  /** The optional link with Gym: habits you asked to be ticked after N minutes of training. */
  trained(minutes, day = this.today()) {
    let n = 0;
    for (const h of this.habits(day)) if (h.gymMinutes && !h.done && minutes >= h.gymMinutes) { this.setHabit(h.id, day, true); n++; }
    return n;
  }

  // --- reading

  reading(day = this.today()) {
    const b = this.#q('SELECT * FROM books WHERE finished_at IS NULL ORDER BY rowid DESC LIMIT 1').get();
    const sum = (from) => this.#q('SELECT coalesce(sum(pages), 0) n FROM reading_log WHERE date BETWEEN ? AND ?').get(from, day).n;
    return { book: b ? { ...b } : null, today: sum(day), week: sum(weekStart(day)), finished: this.#q('SELECT * FROM books WHERE finished_at IS NOT NULL ORDER BY finished_at DESC LIMIT 20').all().map((x) => ({ ...x })) };
  }

  addBook(x) { const id = crypto.randomUUID(); this.#q('INSERT INTO books VALUES (?, ?, ?, ?, 0, NULL)').run(id, text(x.title, 200, 'Which book?'), text(x.author, 120) || null, x.pages ? Math.min(20000, Math.max(1, Math.round(Number(x.pages)) || 1)) : null); return id; }

  read(id, pages, day = this.today()) {
    const b = this.#q('SELECT * FROM books WHERE id = ?').get(id);
    if (!b) throw new Error('That book isn’t here any more.');
    const had = this.#q('SELECT pages FROM reading_log WHERE book_id = ? AND date = ?').get(id, day)?.pages || 0;
    const by = Math.max(-had, Math.min(Math.round(Number(pages)) || 0, b.pages ? b.pages - b.current_page : 5000)); // never below today's, never past the end
    this.life.tx(() => {
      this.#q('INSERT INTO reading_log VALUES (?, ?, ?) ON CONFLICT(book_id, date) DO UPDATE SET pages = excluded.pages').run(id, day, had + by);
      this.#q('UPDATE books SET current_page = max(0, current_page + ?) WHERE id = ?').run(by, id);
    });
    return by;
  }

  finishBook(id, on = true) { this.#q('UPDATE books SET finished_at = ? WHERE id = ?').run(on ? this.now() : null, id); }

  // --- "days since"

  counters() {
    return this.#q('SELECT * FROM counters ORDER BY rowid').all().map((c) => {
      const slips = this.#q('SELECT at FROM counter_slips WHERE counter_id = ? ORDER BY at').all(c.id).map((s) => s.at);
      const marks = [c.started_at, ...slips]; const days = (a, b) => Math.max(0, Math.floor((b - a) / DAY));
      const current = days(marks.at(-1), this.now());
      return { id: c.id, name: c.name, current, best: Math.max(current, ...marks.slice(1).map((m, i) => days(marks[i], m))), next: MILESTONES.find((m) => m > current) || current + 500, slips: slips.length };
    });
  }

  addCounter(name) { const id = crypto.randomUUID(); this.#q('INSERT INTO counters VALUES (?, ?, ?)').run(id, text(name, 120, 'Days since what?'), this.now()); return id; }

  slip(id) { const at = this.now(); this.#q('INSERT INTO counter_slips VALUES (?, ?, NULL)').run(id, at); return at; }

  unslip(id, at) { this.#q('DELETE FROM counter_slips WHERE counter_id = ? AND at = ?').run(id, Number(at)); }

  removeCounter(id) { this.#q('DELETE FROM counters WHERE id = ?').run(id); }

  // --- the line, the year

  line(day) { return this.#q('SELECT text FROM daily_line WHERE date = ?').get(day)?.text || ''; }

  setLine(day, t) { date(day); const s = text(t, 400); if (s) this.#q('INSERT INTO daily_line VALUES (?, ?) ON CONFLICT(date) DO UPDATE SET text = excluded.text').run(day, s); else this.#q('DELETE FROM daily_line WHERE date = ?').run(day); }

  recentLines(day, n = 5) { return this.#q('SELECT date, text FROM daily_line WHERE date < ? ORDER BY date DESC LIMIT ?').all(day, n).map((r) => ({ ...r })); }

  setWord(y, word) { this.#q('INSERT INTO years (year, word) VALUES (?, ?) ON CONFLICT(year) DO UPDATE SET word = excluded.word').run(Number(y), text(word, 60) || null); }

  saveGoal(y, x) {
    const t = text(x.title, 200, 'What’s the goal?'); const next = text(x.nextAction, 200) || null;
    if (x.id) { this.#q('UPDATE goals SET title = ?, next_action = ?, done_at = CASE WHEN ? THEN coalesce(done_at, ?) ELSE NULL END WHERE id = ?').run(t, next, x.done ? 1 : 0, this.now(), x.id); return x.id; }
    const { n, m } = this.#q('SELECT count(*) n, max(position) m FROM goals WHERE year = ?').get(Number(y));
    if (n >= 5) throw new Error('Five goals is the limit. Finish or remove one first.');
    const id = crypto.randomUUID();
    this.#q('INSERT INTO goals VALUES (?, ?, ?, ?, NULL, ?)').run(id, Number(y), t, next, (m ?? 0) + 1);
    return id;
  }

  /** Returns what's needed to put it back with restoreGoal(). */
  removeGoal(id) { const g = this.#q('SELECT * FROM goals WHERE id = ?').get(id); this.#q('DELETE FROM goals WHERE id = ?').run(id); return g ? { ...g } : null; }

  restoreGoal(g) { this.#q('INSERT OR IGNORE INTO goals VALUES (?, ?, ?, ?, ?, ?)').run(String(g.id).slice(0, 60), Number(g.year), text(g.title, 200, 'Empty.'), text(g.next_action, 200) || null, g.done_at ? Number(g.done_at) : null, Number(g.position) || 0); }

  setMainGoal(y, id) { this.#q('INSERT INTO years (year, main_goal_id) VALUES (?, ?) ON CONFLICT(year) DO UPDATE SET main_goal_id = excluded.main_goal_id').run(Number(y), id || null); }

  // --- the wheel and the heatmap

  /** One snapshot a month: { '2026-12': { body: 6, ... } }, oldest first. */
  wheels() { const out = {}; for (const r of this.#q('SELECT * FROM wheel ORDER BY month').all()) (out[r.month] ||= {})[r.area] = r.score; return out; }

  setWheel(month, scores) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('That isn’t a month.');
    this.life.tx(() => {
      for (const area of AREAS) if (scores[area] != null) {
        const v = Math.round(Number(scores[area]) * 2) / 2;
        if (!(v >= 0 && v <= 10)) throw new Error('Scores go from 0 to 10.');
        this.#q('INSERT INTO wheel VALUES (?, ?, ?) ON CONFLICT(month, area) DO UPDATE SET score = excluded.score').run(month, area, v);
      }
    });
  }

  /** How much was done on each day of a year. Medicine isn't counted: it isn't an achievement. */
  heat(y) {
    const a = `${y}-01-01`; const b = `${y}-12-31`; const out = {};
    const add = (d) => { if (d >= a && d <= b) out[d] = (out[d] || 0) + 1; };
    for (const r of this.#q('SELECT date FROM plan_done WHERE date BETWEEN ? AND ?').all(a, b)) add(r.date);
    for (const r of this.#q('SELECT date FROM habit_log WHERE date BETWEEN ? AND ?').all(a, b)) add(r.date);
    for (const r of this.#q('SELECT date FROM top_three WHERE done_at IS NOT NULL AND date BETWEEN ? AND ?').all(a, b)) add(r.date);
    for (const r of this.#q('SELECT done_at FROM list_items WHERE done_at IS NOT NULL').all()) add(keyOf(new Date(r.done_at)));
    return out;
  }

  startYear(y) { this.#q('INSERT OR IGNORE INTO years (year) VALUES (?)').run(y); }

  year(y) {
    const r = this.#q('SELECT * FROM years WHERE year = ?').get(y);
    const goals = this.#q('SELECT * FROM goals WHERE year = ? ORDER BY position').all(y).map((g) => ({ ...g }));
    return { year: y, word: r?.word || '', mainGoalId: r?.main_goal_id || null, goals, main: goals.find((g) => g.id === r?.main_goal_id) || goals.find((g) => !g.done_at) || null };
  }
}

const isDue = (rule, start, day) => rule.freq === 'times' || occursOn(rule, start, day);

/** How long it's been going: days it was due, or weeks for "N times a week". Today still open doesn't break it, and neither does a day off. */
function runOf(rule, start, done, day, off = new Set()) {
  let n = 0;
  if (rule.freq === 'times') {
    const met = (w) => [...Array(7)].filter((_, i) => done.has(addDays(w, i))).length >= rule.times;
    let w = weekStart(day);
    if (met(w)) n++;
    const rest = (x) => [...Array(7)].some((_, i) => off.has(addDays(x, i))); // a short week waits: it doesn't count and doesn't break anything
    for (w = addDays(w, -7); w >= addDays(start, -7) && (met(w) || rest(w)); w = addDays(w, -7)) if (met(w)) n++;
    return { n, unit: 'week' };
  }
  for (let d = day; d >= start; d = addDays(d, -1)) {
    if (done.has(d)) n++; // an extra day counts too
    else if (occursOn(rule, start, d) && d !== day && !off.has(d)) break;
  }
  return { n, unit: 'day' };
}

module.exports = { Day, runOf, GOALS, MILESTONES };
