// Life, put together: what Today shows, what quick capture saves, what reminds you and how hard.
const { Plans, LEVELS, TIME } = require('./plans');
const { Day } = require('./day');
const { Notes } = require('./notes');
const { Maps } = require('./maps');
const { Goals } = require('./goals');
const { Focus } = require('./focus');
const { Morning } = require('./morning');
const { Projects } = require('./projects');
const { Dates } = require('./dates');
const { Reviews } = require('./reviews');
const { NewYear } = require('./new-year');
const { decide, waterBehind } = require('./nags');
const { parseLine, parseDump } = require('./capture');
const { at: momentOf } = require('../core/alarms/schedule');
const { addDays, keyOf, isDate, cleanRule, occursOn, weekday, weekStart } = require('../../shared/recurrence.js');
const { TODAY } = require('../../shared/look.js');
const { learn, estimate, usualDay, timeLeft, dayLoad, minutesOf } = require('../../shared/realistic.js');

const HOUR = 3600 * 1000;
const ME = { name: '', wake: '07:00', bed: '23:00', bedLevel: 'quiet', waterLevel: 'quiet', closeOut: '21:00', reviewDay: 0, reviewAt: '18:00', nagEvery: 10, captureKey: 'CommandOrControl+Shift+Space', gymTick: false };
const TILES = ['hero', 'meds', 'plan', 'dump', 'water', 'habits', 'list', 'sleep', 'move', 'reading', 'checkin', 'streaks', 'line', 'year'];
const FIRST = [['hero', 20, 0], ['meds', 20, 0], ['plan', 10, 14], ['dump', 5, 7], ['water', 5, 7], ['habits', 5, 7], ['list', 5, 7]];
/** 2.0 had three sizes; since 2.2 a tile has a width (of 20) and a height in rows. */
const OLD = { S: [5, 7], M: [7, 7], L: [10, 14] };
const sized = (t) => { const [w, h] = OLD[t.size] || [5, 7]; const n = (v, d, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d); return ['hero', 'meds'].includes(t.id) ? { id: t.id, w: n(t.w, 20, 5, 20), h: n(t.h, 0, 0, 40) } : { id: t.id, w: n(t.w, w, 4, 20), h: n(t.h, h, 0, 40) }; };
const str = (v, n = 200) => (typeof v === 'string' ? v.slice(0, n) : '');

class LifeSpace {
  /** @param {{ life: LifeDb, meds: Meds, now?: () => number, changed?: () => void }} deps */
  constructor({ life, meds, now = Date.now, changed = () => {}, onFocusTime = () => {} }) {
    Object.assign(this, { life, meds, now, changed });
    this.plans = new Plans(life, { now });
    this.day = new Day(life, { now });
    this.notes = new Notes(life, { now });
    this.maps = new Maps(life, { now });
    this.goals = new Goals(life, this.plans, { now });
    this.focus = new Focus(life, { now, onTime: (s) => { this.changed(); onFocusTime(s); }, complete: (s) => this.#focusDone(s) });
    this.morning = new Morning(life, { plans: this.plans, day: this.day, me: () => this.me(), now });
    this.projects = new Projects(life, this.plans, { now, notes: this.notes, maps: this.maps });
    this.dates = new Dates(life, { now });
    this.reviews = new Reviews(life, { plans: this.plans, day: this.day, now, history: (a, b) => this.history(a, b) });
    this.newYear = new NewYear(this);
    this.calendars = null; // your real calendar, if there is one (see main.js)
    this.version = 0;
  }

  /** What your real calendar says, if you added one. Read-only. */
  events(from, to) { return this.calendars?.between(from, to) || []; }

  /** Finishing a focus session can tick the task it was about. If the task is gone, that's fine. */
  #focusDone({ kind, ref_id: ref, ref_date: on }) {
    try {
      if (kind === 'plan') this.plans.setDone(ref, on);
      else if (kind === 'list') this.day.editItem(ref, { done: true });
      else if (kind === 'task') this.projects.editTask(ref, { done: true });
      else if (kind === 'top') this.day.setTop(on, Number(ref), { done: true });
    } catch (err) { console.error('focus:', err.message); }
  }

  touch() { this.version++; this.cache = null; this.changed(); }

  me() { return { ...ME, ...this.life.getSetting('me', {}) }; }

  setMe(p) {
    const me = this.me();
    if ('name' in p) me.name = str(p.name, 60).trim();
    for (const k of ['wake', 'bed']) if (k in p) { if (!TIME.test(p[k])) throw new Error('That isn’t a time.'); me[k] = p[k]; }
    if ('closeOut' in p) me.closeOut = TIME.test(p.closeOut || '') ? p.closeOut : null;
    if ('bedLevel' in p && LEVELS.includes(p.bedLevel)) { if (p.bedLevel === 'never' && me.bedLevel !== 'never') this.#arm('bed'); me.bedLevel = p.bedLevel; }
    if ('waterLevel' in p && ['quiet', 'nudge', 'nag'].includes(p.waterLevel)) me.waterLevel = p.waterLevel;
    if ('reviewDay' in p) me.reviewDay = p.reviewDay === null ? null : Math.min(6, Math.max(0, Math.round(Number(p.reviewDay)) || 0));
    if ('reviewAt' in p && TIME.test(p.reviewAt || '')) me.reviewAt = p.reviewAt;
    if ('nagEvery' in p) me.nagEvery = Math.min(120, Math.max(5, Math.round(Number(p.nagEvery)) || 10));
    if ('gymTick' in p) me.gymTick = Boolean(p.gymTick);
    if ('captureKey' in p) me.captureKey = str(p.captureKey, 60);
    this.life.setSetting('me', me);
    this.touch();
    return me;
  }

  // --- Today

  layout() {
    const saved = this.life.getSetting('today', null); const start = this.#start();
    const list = (Array.isArray(saved) ? saved : start === 'all' ? TODAY : FIRST.map(([id, w, h]) => ({ id, w, h }))).filter((t) => TILES.includes(t.id));
    if (!list.some((t) => t.id === 'meds')) list.splice(1, 0, { id: 'meds', w: 20, h: 0 }); // never hidden; empty without medicine
    return list.map(sized);
  }

  /** Who already used Today keeps their own until they say so. A new install starts with everything. */
  #start() {
    let s = this.life.getSetting('todayStart', null); if (s) return s;
    s = Array.isArray(this.life.getSetting('today', null)) || ['plans', 'habits', 'list_items', 'metrics'].some((t) => this.life.db.prepare(`SELECT 1 FROM ${t} LIMIT 1`).get()) ? 'own' : 'all';
    this.life.setSetting('todayStart', s); return s;
  }

  /** Whether Today should show the offer of everything on one screen: 'new', 'trying' or null. */
  offer() { const o = this.life.getSetting('todayOffer', null); return this.#start() === 'all' ? null : !o ? 'new' : o.trying ? 'trying' : null; }

  /** try: everything at once, yours is kept. keep, back: what you decided. no: not now. */
  todayAll(what) {
    const o = this.life.getSetting('todayOffer', null);
    if (what === 'try') { this.life.setSetting('todayOffer', { trying: true, was: this.life.getSetting('today', null) }); this.life.setSetting('today', TODAY); } else if (what === 'back' && o && 'was' in o) { this.life.setSetting('today', o.was); this.life.setSetting('todayOffer', { trying: false }); } else if (what === 'keep' && o) this.life.setSetting('todayOffer', { ...o, trying: false }); else if (what === 'no') this.life.setSetting('todayOffer', { trying: false }); else throw new Error('There’s nothing to put back.');
    this.touch(); return this.layout();
  }

  setLayout(list) {
    if (!Array.isArray(list)) throw new Error('Unexpected layout.');
    const seen = new Set();
    const clean = list.filter((t) => TILES.includes(t?.id) && !seen.has(t.id) && seen.add(t.id)).map(sized);
    this.life.setSetting('today', clean);
    this.touch();
    return this.layout();
  }

  today(day = this.day.today()) {
    const now = this.now();
    const plans = this.plans.between(day, day);
    const list = this.day.list(day);
    const sent = list.filter((x) => x.sent_to === day);
    const top = this.day.topThree(day); const habits = this.day.habits(day);
    const things = [...plans.map((p) => p.doneAt), ...sent.map((x) => x.done_at), ...top.filter((t) => t.text).map((t) => t.doneAt), ...habits.filter((h) => (h.rule.freq === 'times' ? h.done : h.due)).map((h) => h.done)]; // “three times a week” counts on the days you do it
    const hm = `${String(new Date(now).getHours()).padStart(2, '0')}:${String(new Date(now).getMinutes()).padStart(2, '0')}`;
    const metric = (k) => this.day.metric(day, k);
    const week = [...Array(7)].map((_, i) => addDays(day, i - 6));
    const nums = this.day.metrics(week[0], day);
    return {
      date: day, me: this.me(), goals: this.day.goals(), layout: this.layout(), tiles: TILES,
      share: things.length ? things.filter(Boolean).length / things.length : null, things: things.length, offer: this.offer(), off: this.day.offOn(day), forgotten: this.#forgotten(day),
      next: plans.find((p) => !p.doneAt && p.time && p.time >= hm) || null,
      plans, sent, top, left: this.plans.between(addDays(day, -7), addDays(day, -1)).filter((p) => !p.doneAt && !p.repeats), list: list.filter((x) => !x.sent_to),
      stuck: [...list.filter((x) => x.postponed >= 3 && !x.done_at).map((x) => ({ kind: 'list', id: x.id, title: x.text, n: x.postponed })), ...plans.filter((p) => p.postponed >= 3 && !p.doneAt).map((p) => ({ kind: 'plan', id: p.id, date: p.date, title: p.title, n: p.postponed }))],
      water: metric('water') || 0, waterBehind: this.#waterBehind(day), sleep: metric('sleep_min'), move: metric('move_min') || 0, mood: metric('mood'), energy: metric('energy'),
      sleepWeek: week.map((d) => ({ date: d, value: nums.find((x) => x.kind === 'sleep_min' && x.date === d)?.value ?? null })),
      habits, reading: this.day.reading(day), counters: this.day.counters(), line: this.day.line(day), lines: this.day.recentLines(day),
      year: this.day.year(Number(day.slice(0, 4))), inBed: this.life.getSetting('inBed', null) === this.#night(), closed: this.life.getSetting('closedOut', null) === day, nags: this.waiting(),
      canUndo: this.plans.undos.length > 0, focus: this.focus.current(),
      load: this.load(day), events: this.events(day, day), dates: this.dates.list(day).filter((x) => x.days >= 0).slice(0, 12), tasks: this.projects.next(day).filter((t) => t.planned !== day), byPlan: this.projects.byPlan(), review: this.reviews.due(day, this.me().reviewDay), three: this.reviews.three(weekStart(day)),
    };
  }

  // --- how much a day can hold

  /** What your finished sessions and days say. Worked out again only when something changed. */
  #learned() {
    const today = this.day.today(); if (this.known?.version === this.version && this.known.today === today) return this.known;
    const learned = learn(this.life.db.prepare('SELECT title, planned_min, ms FROM focus_sessions WHERE finished = 1 ORDER BY started_at DESC LIMIT 400').all());
    const per = {}; for (const p of this.plans.between(addDays(today, -60), addDays(today, -1))) if (p.doneAt) per[p.on] = (per[p.on] || 0) + (estimate({ title: p.title, min: p.durationMin }, learned).min || 0);
    this.known = { version: this.version, today, learned, usual: usualDay(Object.values(per)) };
    return this.known;
  }

  /** The numbers a page needs to say whether a day is too full: see shared/realistic.js. */
  load(day = this.day.today()) {
    const { learned, usual } = this.#learned(); const me = this.me(); const today = this.day.today(); const d = new Date(this.now());
    const busy = this.events(day, day).filter((e) => e.busy && !e.allDay).map((e) => [minutesOf(e.time), minutesOf(e.time) + e.durationMin]);
    const done = this.plans.between(day, day).filter((p) => p.doneAt).reduce((a, p) => a + (estimate({ title: p.title, min: p.durationMin }, learned).min || 0), 0);
    return { learned, usual, done, left: timeLeft({ now: day === today ? d.getHours() * 60 + d.getMinutes() : 0, wake: me.wake, bed: me.bed, busy }) };
  }

  /** A line or a note from this day a month, half a year, or some years ago. */
  memories(day = this.day.today()) {
    const [y, m, d] = day.split('-').map(Number); const at = (yy, mm) => { const t = new Date(Date.UTC(yy, mm - 1, 1)); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`; };
    const when = [['A month ago', at(y, m - 1)], ['Six months ago', at(y, m - 6)], ...Array.from({ length: 20 }, (_, i) => [i ? `${i + 1} years ago` : 'A year ago', at(y - i - 1, m)])];
    return when.map(([say, date]) => {
      const from = momentOf(date, '00:00'); const n = this.life.db.prepare("SELECT id, title, body FROM notes WHERE trim(body) <> '' AND (daily_date = ? OR (daily_date IS NULL AND created_at >= ? AND created_at < ?)) ORDER BY daily_date IS NULL, created_at LIMIT 1").get(date, from, momentOf(addDays(date, 1), '00:00'));
      return { when: say, date, line: this.day.line(date), note: n ? { id: n.id, ...this.notes.short(n) } : null };
    }).filter((x) => x.line || x.note);
  }

  /** A stuck thing, made small enough to start: ten or fifteen minutes, today. */
  smaller({ kind, id, date, title, keep }) {
    const day = this.day.today(); const t = str(title, 200).trim(); if (!t) throw new Error('What’s the first small step?');
    if (kind === 'plan') { const p = this.plans.between(date, date).find((x) => x.id === id); if (!p) throw new Error('That plan isn’t here any more.'); if (keep && t !== p.title) this.day.addToList(p.title); this.plans.edit(id, date, { title: t, date: day, durationMin: 15, fresh: true }, 'all'); } else { const x = this.day.list(day).find((y) => y.id === id); if (!x) throw new Error('That isn’t on the list any more.'); if (keep && t !== x.text) this.day.addToList(x.text); this.day.editItem(id, { text: t, sendTo: day, fresh: true }); }
  }

  // --- week and year

  week(start) {
    const days = [...Array(7)].map((_, i) => addDays(start, i)); const end = days[6]; const today = this.day.today();
    const plans = this.plans.between(start, end);
    const doses = this.meds ? days.flatMap((d) => this.meds.day(d).map((x) => ({ date: d, time: x.local?.slice(11) || null, name: x.name, state: x.answer?.type || (x.at <= this.now() ? 'open' : 'later'), late: x.answer?.type === 'taken' && !x.asNeeded ? Math.max(0, Math.round((x.answer.takenAt - x.at) / 60000)) : null, asNeeded: Boolean(x.asNeeded), due: x.at <= this.now() }))) : [];
    const nums = this.day.metrics(start, end); const of = (k) => nums.filter((n) => n.kind === k).map((n) => n.value); const sum = (xs) => xs.reduce((a, b) => a + b, 0);
    const past = days.filter((d) => d <= today);
    let due = 0; let did = 0; const off = this.day.off(); const short = days.some((d) => off.has(d));
    for (const h of this.life.db.prepare('SELECT * FROM habits WHERE archived_at IS NULL').all()) {
      const rule = JSON.parse(h.rule_json); const from = keyOf(new Date(h.created_at));
      const done = new Set(this.life.db.prepare('SELECT date FROM habit_log WHERE habit_id = ? AND date BETWEEN ? AND ?').all(h.id, start, end).map((r) => r.date));
      if (rule.freq === 'times') { if (past.length && from <= end) { const n = Math.min(rule.times, done.size); due += short ? n : rule.times; did += n; } } else { const on = past.filter((d) => occursOn(rule, from < start ? from : start, d) && (done.has(d) || (d >= from && !off.has(d)))); due += on.length; did += on.filter((d) => done.has(d)).length; }
    }
    const must = doses.filter((d) => !d.asNeeded && d.due);
    return {
      days, today, plans, doses, me: this.me(), events: this.events(start, end), dates: this.dates.between(start, end), off: Object.fromEntries(days.filter((d) => off.has(d)).map((d) => [d, this.day.offOn(d)])), three: this.reviews.three(start), byPlan: this.projects.byPlan(),
      load: Object.fromEntries(days.filter((d) => d >= today).map((d) => { const l = this.load(d); const open = plans.filter((p) => p.on === d && !p.doneAt).map((p) => ({ title: p.title, min: p.durationMin })); return [d, dayLoad({ items: open, ...l })]; })),
      numbers: {
        plans: [plans.filter((p) => p.doneAt).length, plans.filter((p) => p.on <= today).length], habits: [did, due], sleep: of('sleep_min').length ? sum(of('sleep_min')) / of('sleep_min').length : null, move: sum(of('move_min')), water: of('water').length ? sum(of('water')) / of('water').length : null,
        pages: this.life.db.prepare('SELECT coalesce(sum(pages), 0) n FROM reading_log WHERE date BETWEEN ? AND ?').get(start, end).n, doses: [must.filter((d) => d.state === 'taken' && d.late <= 30).length, must.length],
      },
    };
  }

  yearPage(y) { return { season: this.newYear.year() === y || this.newYear.year() === y + 1 ? { year: this.newYear.year(), done: this.life.getSetting('newYear', {}).done === this.newYear.year() } : null, carry: this.toCarry(y).map((g) => g.title), ...this.day.year(y), paths: this.goals.shares(y), today: this.day.today(), wheels: this.day.wheels(), heat: this.day.heat(y), next: this.life.db.prepare('SELECT 1 FROM years WHERE year = ?').get(y + 1) ? y + 1 : null }; }

  /** Last year's open goals that this year doesn't have yet. */
  toCarry(y) { const had = new Set(this.day.year(y).goals.map((g) => g.title.toLowerCase())); return this.day.year(y - 1).goals.filter((g) => !g.done_at && !had.has(g.title.toLowerCase())); }

  /** Starts a year. Open goals can come along as copies, with the steps still open; last year stays as it is. Returns what undoStartYear() needs. */
  startYear(y, { carry = false } = {}) {
    const old = this.day.year(y - 1); const now = this.day.year(y); const made = []; const known = Boolean(this.life.db.prepare('SELECT 1 FROM years WHERE year = ?').get(y)); let main = false;
    this.day.startYear(y);
    if (carry) this.life.tx(() => {
      for (const g of this.toCarry(y).slice(0, Math.max(0, 5 - now.goals.length))) {
        const id = this.day.saveGoal(y, { title: g.title, nextAction: g.next_action }); made.push(id); this.goals.copyOpen(g.id, id, y);
        if (g.id === old.mainGoalId && !now.mainGoalId) { this.day.setMainGoal(y, id); main = true; }
      }
    });
    this.touch();
    return { year: y, goals: made, main, known };
  }

  undoStartYear({ year, goals = [], main, known }) {
    const y = Math.round(Number(year));
    this.life.tx(() => {
      for (const id of goals.slice(0, 5)) this.life.db.prepare('DELETE FROM goal_steps WHERE goal_id = (SELECT id FROM goals WHERE id = ? AND year = ?)').run(str(id, 60), y);
      for (const id of goals.slice(0, 5)) this.life.db.prepare('DELETE FROM goals WHERE id = ? AND year = ?').run(str(id, 60), y);
      if (main) this.day.setMainGoal(y, null);
      if (!known) this.life.db.prepare('DELETE FROM years WHERE year = ? AND word IS NULL AND NOT EXISTS (SELECT 1 FROM goals WHERE goals.year = years.year)').run(y);
    });
    this.touch();
  }

  /** Yesterday, when nothing at all was noted although you usually do. */
  #forgotten(today) {
    const y = addDays(today, -1); if (this.life.getSetting('letGo', null) === y || this.day.offOn(y)) return null;
    const some = (a, b) => ['metrics', 'habit_log', 'daily_line', 'plan_done'].some((t) => this.life.db.prepare(`SELECT 1 FROM ${t} WHERE date BETWEEN ? AND ? LIMIT 1`).get(a, b));
    return some(y, y) || !some(addDays(y, -14), addDays(y, -1)) ? null : y;
  }

  /** "It's fine as it is": don't ask about this day again. */
  letGo(d) { this.life.setSetting('letGo', str(d, 10)); this.touch(); }

  /** One day in short, for the heatmap, and everything needed to fill it in afterwards. */
  dayView(d) {
    const metric = (k) => this.day.metric(d, k); const today = this.day.today();
    return { date: d, today, off: this.day.offOn(d), goals: this.day.goals(), mood: metric('mood'), energy: metric('energy'), habitList: this.day.habits(d).filter((x) => x.done || (d >= x.since && (x.due || this.day.offOn(d)))), plans: this.plans.between(d, d), habits: this.life.db.prepare('SELECT h.name FROM habit_log l JOIN habits h ON h.id = l.habit_id WHERE l.date = ? ORDER BY h.position').all(d).map((r) => r.name), list: this.life.db.prepare('SELECT text FROM list_items WHERE done_at >= ? AND done_at < ? ORDER BY done_at').all(momentOf(d, '00:00'), momentOf(addDays(d, 1), '00:00')).map((r) => r.text), top: this.day.topThree(d).filter((t) => t.text), line: this.day.line(d), water: metric('water'), sleep: metric('sleep_min'), move: metric('move_min'), pages: this.life.db.prepare('SELECT coalesce(sum(pages), 0) n FROM reading_log WHERE date = ?').get(d).n };
  }

  // --- Me and search

  /** Every noted number by day, plus the share of habits done. Medicine is left out on purpose. */
  trends(days = 90) {
    const to = this.day.today(); const n = Math.min(400, Math.max(7, Math.round(Number(days)) || 90)); const from = addDays(to, 1 - n);
    const out = {}; const at = (d) => (out[d] ||= {}); const off = this.day.off();
    for (const r of this.day.metrics(from, to)) at(r.date)[r.kind] = r.value;
    const habits = this.life.db.prepare('SELECT * FROM habits WHERE archived_at IS NULL').all().map((h) => ({ rule: JSON.parse(h.rule_json), start: keyOf(new Date(h.created_at)), done: new Set(this.life.db.prepare('SELECT date FROM habit_log WHERE habit_id = ? AND date BETWEEN ? AND ?').all(h.id, from, to).map((r) => r.date)) })).filter((h) => h.rule.freq !== 'times');
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const due = habits.filter((h) => h.done.has(d) || (!off.has(d) && d >= h.start && occursOn(h.rule, h.start, d)));
      if (due.length && (d < to || due.every((h) => h.done.has(d)))) at(d).habits = due.filter((h) => h.done.has(d)).length / due.length; // today isn't over
    }
    return { from, to, days: out, goals: this.day.goals() };
  }

  /**
   * Every day of a stretch, for Home, the calendar, the score and "what affects what":
   * { 'YYYY-MM-DD': { sleep_min?, water?, ..., habits?, plans?: [done, all], done } }. No medicine in it.
   */
  history(from, to) {
    const today = this.day.today(); const end = to > today ? today : to;
    const span = Math.round((Date.parse(`${today}T12:00Z`) - Date.parse(`${from}T12:00Z`)) / 86400000) + 1;
    const t = this.trends(Math.max(7, span)); const out = {};
    const at = (d) => (out[d] ||= { done: 0 });
    for (const [d, v] of Object.entries(t.days)) if (d >= from && d <= end) Object.assign(at(d), v);
    if (from <= end) for (const p of this.plans.between(from, end)) { const o = at(p.on); o.plans ||= [0, 0]; o.plans[1]++; if (p.doneAt) { o.plans[0]++; o.done++; } }
    const count = (sql, ...a) => { for (const r of this.life.db.prepare(sql).all(...a)) if (r.d >= from && r.d <= end) at(r.d).done += r.n; };
    count('SELECT date d, count(*) n FROM habit_log GROUP BY date');
    count('SELECT date d, count(*) n FROM top_three WHERE done_at IS NOT NULL GROUP BY date');
    for (const r of this.life.db.prepare('SELECT done_at FROM list_items WHERE done_at IS NOT NULL').all()) { const d = keyOf(new Date(r.done_at)); if (d >= from && d <= end) at(d).done++; }
    return { from, to: end, today, days: out, goals: t.goals };
  }

  /** The Home page: today, a year of days, and the goals with their paths. */
  home() { const d = this.today(); const y = Number(d.date.slice(0, 4)); return { ...d, newYear: this.newYear.offer(), history: this.history(addDays(d.date, -364), d.date), paths: this.goals.shares(y), minutes: this.focus.page().days, memories: this.memories(d.date), projects: this.projects.list(d.date) }; }

  calendar(month) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('That isn’t a month.');
    const from = `${month}-01`; const to = addDays(addDays(from, 31).slice(0, 8) + '01', -1); const today = this.day.today();
    const ahead = {}; for (const p of to > today ? this.plans.between(from > today ? from : addDays(today, 1), to) : []) ahead[p.on] = (ahead[p.on] || 0) + 1;
    return { month, from, to, ...this.history(from, to), to, ahead, events: this.events(from, to).reduce((o, e) => { o[e.date] = (o[e.date] || 0) + 1; return o; }, {}), dates: this.dates.between(from, to), year: this.history(addDays(today, -364), today).days, me: this.me() };
  }

  /** Searches everything in Life. Accents and capitals don't matter. */
  find(q) {
    const fold = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const words = fold(str(q, 200)).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const has = (s) => { const f = fold(s); return words.every((w) => f.includes(w)); };
    const all = (sql) => this.life.db.prepare(sql).all(); const out = []; const today = this.day.today();
    const add = (rows, make, max = 6) => out.push(...rows.slice(0, max).map(make));
    add(all('SELECT id, title, start_date AS date, rule_json FROM plans WHERE deleted_at IS NULL ORDER BY start_date DESC').filter((r) => has(r.title)), (r) => {
      const next = r.rule_json ? this.plans.between(today, addDays(today, 40)).find((p) => p.id === r.id)?.on : null; // the next time, not the first one ever
      return { label: r.title, kind: `Plan, ${next || r.date}`, href: `#/life/plan?view=week&from=${next || r.date}` };
    });
    add(all('SELECT text, done_at FROM list_items ORDER BY created_at DESC').filter((r) => !r.done_at && has(r.text)), (r) => ({ label: r.text, kind: 'The List', href: '#/life/today' }));
    add(all('SELECT id, name FROM habits WHERE archived_at IS NULL').filter((r) => has(r.name)), (r) => ({ label: r.name, kind: 'Habit', href: `#/life/habit/${r.id}` }));
    add(all('SELECT id, title, why FROM projects WHERE deleted_at IS NULL ORDER BY done_at IS NOT NULL, position').filter((r) => has(`${r.title} ${r.why || ''}`)), (r) => ({ label: r.title, kind: 'Project', href: `#/life/projects/${r.id}` }));
    add(all('SELECT t.title, t.project_id, p.title AS project FROM project_tasks t JOIN projects p ON p.id = t.project_id WHERE p.deleted_at IS NULL AND t.done_at IS NULL').filter((r) => has(r.title)), (r) => ({ label: r.title, kind: `Task, ${r.project}`, href: `#/life/projects/${r.project_id}` }));
    add(this.dates.list(today).filter((r) => has(r.title)), (r) => ({ label: r.title, kind: `Date, ${r.next}`, href: `#/life/plan?view=month&m=${r.next.slice(0, 7)}` }));
    add(this.events(today, addDays(today, 370)).filter((e, i, a) => has(e.title) && a.findIndex((x) => x.title === e.title) === i), (e) => ({ label: e.title, kind: `${e.calendar}, ${e.date}`, href: `#/life/plan?view=week&from=${e.date}` }), 4);
    add(all('SELECT title, next_action, year FROM goals ORDER BY year DESC').filter((r) => has(`${r.title} ${r.next_action || ''}`)), (r) => ({ label: r.title, kind: `Goal, ${r.year}`, href: `#/life/year?y=${r.year}` }));
    add(this.notes.list({ q }), (n) => ({ label: n.title || n.preview || 'Untitled', kind: 'Note', href: `#/life/notes?id=${n.id}` }), 8);
    add(all('SELECT n.id, n.text, m.year, x.project_id FROM map_nodes n JOIN maps m ON m.id = n.map_id LEFT JOIN project_maps x ON x.map_id = m.id WHERE n.parent_id IS NOT NULL').filter((r) => has(r.text)), (r) => ({ label: r.text, kind: r.year ? `Map, ${r.year}` : 'Map of a project', href: r.year ? `#/life/notes?view=map&y=${r.year}&node=${r.id}` : `#/life/projects/${r.project_id}/map?node=${r.id}` }));
    if (this.meds) add(this.meds.list().filter((m) => has(m.name)), (m) => ({ label: m.name, kind: 'Medicine', href: '#/life/meds' }));
    return out;
  }

  /** What a note can be linked to. */
  linkable(q) {
    const today = this.day.today(); const f = str(q, 100).toLowerCase(); const seen = new Set();
    const goals = this.day.year(Number(today.slice(0, 4))).goals.map((g) => ({ kind: 'goal', id: g.id, title: g.title, when: 'Goal' }));
    const plans = this.plans.between(addDays(today, -14), addDays(today, 60)).filter((p) => !seen.has(p.id) && seen.add(p.id)).map((p) => ({ kind: 'plan', id: p.id, title: p.title, when: p.on }));
    const projects = this.projects.list(today).filter((p) => !p.doneAt).map((p) => ({ kind: 'project', id: p.id, title: p.title, when: 'Project' }));
    return [...projects, ...goals, ...plans].filter((x) => x.title.toLowerCase().includes(f)).slice(0, 40);
  }

  // --- capture

  parse(text) { return parseLine(str(text, 500), { now: new Date(this.now()) }); }

  dump(text) { return parseDump(str(text, 20000), { now: new Date(this.now()) }); }

  /** Saves what the preview shows, after you've seen it. Medicine only ever becomes a draft. */
  save(items) {
    const n = { plan: 0, repeat: 0, habit: 0, medicine: 0, list: 0 };
    const made = [];
    for (const x of (Array.isArray(items) ? items : []).slice(0, 200)) {
      if (x.kind === 'plan' || x.kind === 'repeat') made.push(['plan', this.addPlan({ ...x, rule: x.kind === 'repeat' ? x.rule : null })]);
      else if (x.kind === 'habit') made.push(['habit', this.day.addHabit({ name: x.title, rule: x.rule })]);
      else if (x.kind === 'medicine') { if (!this.meds) throw new Error('Medicine isn’t available right now.'); made.push(['medicine', this.meds.save(draftOf(x)).id]); } else if (x.kind === 'list') made.push(['list', this.day.addToList(x.title)]);
      else throw new Error('Unknown kind.');
      n[x.kind]++;
    }
    this.touch();
    return { n, made };
  }

  addPlan(x) { const id = this.plans.create(x); if (x.annoy === 'never') this.#arm(`plan:${id}`); this.touch(); return id; }

  editPlan(id, day, patch, scope) {
    const nid = this.plans.edit(id, day, patch, ['one', 'following', 'all'].includes(scope) ? scope : 'all');
    if (['annoy', 'time', 'date', 'rule'].some((k) => k in patch)) this.#arm(`plan:${nid}`);
    this.touch();
    return nid;
  }

  removePlan(id, day, scope) { this.plans.remove(id, day, ['one', 'following', 'all'].includes(scope) ? scope : 'all'); this.touch(); }

  addHabit(x) { const id = this.day.addHabit(x); this.#arm(`habit:${id}`); this.touch(); return id; }

  editHabit(id, x) { this.day.editHabit(id, x); this.#arm(`habit:${id}`); this.touch(); }

  /** "Trained N minutes" from Gym, for habits you linked to it. Off unless you turn it on. */
  trained(minutes) { if (this.me().gymTick && this.day.trained(minutes)) this.touch(); }

  /** The day "Plan tomorrow" closes: until 04:00 that's still yesterday, so "tomorrow" is the day that has just begun. */
  closing() { const d = this.day.today(); return new Date(this.now()).getHours() < 4 ? addDays(d, -1) : d; }

  /** What that dialog shows: what's still open, and tomorrow's three as they are now. */
  closePage() { const day = this.closing(); const to = addDays(day, 1); return { date: day, to, late: day !== this.day.today(), plans: this.plans.between(day, day).filter((p) => !p.doneAt), sent: this.day.list(this.day.today()).filter((x) => x.sent_to === day && !x.done_at), top: this.day.topThree(to).map((t) => t.text) }; }

  /** The one-minute close-out: what to do with today's leftovers, and tomorrow's Top 3. */
  closeOut({ plans = [], sent = [], top = [], date = null }) {
    const day = isDate(date) && date <= this.day.today() && date >= addDays(this.day.today(), -1) ? date : this.closing(); const to = addDays(day, 1); // the day the dialog was opened for
    for (const p of plans) { if (p.what === 'tomorrow') this.plans.postpone(p.id, p.date, to); else if (p.what === 'done') this.plans.setDone(p.id, p.date); else if (p.what === 'drop') this.plans.remove(p.id, p.date, 'one'); }
    for (const x of sent) this.day.editItem(x.id, x.what === 'done' ? { done: true } : { sendTo: null });
    top.slice(0, 3).forEach((t, i) => { if (typeof t === 'string') this.day.setTop(to, i + 1, { text: str(t, 200) }); }); // null: that box wasn't touched
    this.life.setSetting('closedOut', day);
    this.touch();
  }

  // --- reminders, levels 1 to 3

  #night() { const d = new Date(this.now()); if (d.getHours() < 12) d.setDate(d.getDate() - 1); return keyOf(d); } // 01:00 still belongs to last night

  #waterBehind(day) { const me = this.me(); return day === this.day.today() ? waterBehind({ now: this.now(), had: this.day.metric(day, 'water') || 0, goal: this.day.goals().water, wake: me.wake, bed: me.bed }) : 0; }

  /** Everything that may remind you today, whatever its level. */
  #items() {
    const now = this.now(); const day = this.day.today(); const me = this.me();
    const end = momentOf(addDays(day, 1), '00:00');
    const out = [];
    const plans = this.plans.between(day, day);
    for (const p of plans) if (p.time && !p.doneAt && p.annoy !== 'never') out.push({ key: `plan:${p.id}|${p.date}|${p.time}`, level: p.annoy, at: momentOf(day, p.time), until: end, title: p.title, body: `Planned for ${p.time}.`, done: ['plan', p.id, p.date] });
    for (const h of this.day.habits(day)) if (h.due && !h.done && h.remindAt && h.annoy !== 'never') out.push({ key: `habit:${h.id}|${day}`, level: h.annoy, at: momentOf(day, h.remindAt), until: end, title: h.name, body: h.run.n > 1 ? `Your ${h.run.n}-${h.run.unit} run is waiting.` : 'Today’s habit.', done: ['habit', h.id, day] });
    const behind = this.#waterBehind(day);
    if (behind >= 2) out.push({ key: `water|${day}`, level: me.waterLevel, at: now, until: end, every: 45, title: `${behind} glasses behind`, body: 'Drink one now?', done: ['water', 1, day] });
    const night = this.#night();
    if (this.life.getSetting('inBed', null) !== night && me.bedLevel !== 'never') {
      let bed = momentOf(night, me.bed); if (new Date(bed).getHours() < 12) bed = momentOf(addDays(night, 1), me.bed);
      const late = Math.floor((now - bed) / 60000);
      out.push({ key: `down|${night}`, level: me.bedLevel === 'quiet' ? 'quiet' : 'nudge', at: bed - 30 * 60000, until: bed, ignoreQuiet: true, title: 'Phone down soon', body: `Bedtime is at ${me.bed}.`, done: ['bed', night, day] });
      out.push({ key: `bed|${night}`, level: me.bedLevel, at: bed, until: bed + 3 * HOUR, ignoreQuiet: true, title: late >= 30 ? `${late} minutes past bedtime` : 'Bedtime', body: late >= 30 ? 'Tomorrow starts now. Screen off.' : 'Screen off, phone away.', done: ['bed', night, day] });
    }
    const used = plans.length || this.day.topThree(day).some((t) => t.text) || this.day.list(day).some((x) => x.sent_to === day);
    if (me.closeOut && used && this.life.getSetting('closedOut', null) !== day) out.push({ key: `close|${day}`, level: 'nag', at: momentOf(day, me.closeOut), until: end, once: 2, every: 30, title: 'Plan tomorrow', body: 'One minute, and tomorrow starts easier.', done: ['close', null, day] });
    const seen = this.life.getSetting('datesSeen', {}); const nine = momentOf(day, '09:00'); const late = (t) => (now >= t ? now : t); // the PC may start later than that
    for (const x of this.dates.list(day)) {
      if (x.remindDays === null || x.days < 0 || x.days > x.remindDays) continue;
      const key = `date:${x.id}|${x.next}|${x.days ? 'soon' : 'today'}`; if (seen[key]) continue;
      out.push({ key, level: 'nudge', at: late(nine), until: x.days ? momentOf(x.next, '00:00') : end, title: x.days ? `${x.title}, ${x.days === 1 ? 'tomorrow' : `in ${x.days} days`}` : `Today: ${x.title}`, body: new Date(`${x.next}T12:00`).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' }), done: ['date', key, day] });
    }
    if (me.reviewDay !== null && weekday(day) === me.reviewDay) { const w = this.reviews.due(day, me.reviewDay); if (w) out.push({ key: `review|${w}`, level: 'nudge', at: late(momentOf(day, me.reviewAt)), until: end, title: 'Your weekly review', body: 'Five minutes: what went well, what slipped, and three things for next week.', done: ['review', w, day] }); }
    return out;
  }

  /** Called every half minute: what to say now. */
  tick({ quietStart, quietEnd }) {
    const items = this.#items(); const log = this.life.getSetting('nags', {}); const now = this.now();
    const every = this.me().nagEvery;
    let next = {}; const say = [];
    for (const it of items) { const r = decide({ items: [it], log, now, everyMin: it.every || every, quietStart, quietEnd }); say.push(...r.say); next = { ...next, ...r.log }; }
    if (JSON.stringify(next) !== JSON.stringify(log)) { this.life.setSetting('nags', next); this.changed(); }
    return say;
  }

  /** What's reminding you right now, for the page. */
  waiting() {
    const log = this.life.getSetting('nags', {}); const now = this.now();
    return this.#items().filter((i) => log[i.key]?.n && !(log[i.key].snoozed > now) && now >= i.at && now < i.until).map(({ key, title, body, done }) => ({ key, title, body, done }));
  }

  snoozeNag(key, minutes = 30) {
    const log = this.life.getSetting('nags', {});
    log[str(key, 120)] = { ...(log[key] || { n: 0, last: 0 }), snoozed: this.now() + Math.min(240, Math.max(5, Number(minutes) || 30)) * 60000 };
    this.life.setSetting('nags', log); this.touch();
  }

  /** "Got it" on a date's reminder. */
  dateSeen(key) { const now = this.day.today(); const seen = Object.fromEntries(Object.entries(this.life.getSetting('datesSeen', {})).filter(([k]) => (k.split('|')[1] || '') >= now)); seen[str(key, 120)] = 1; this.life.setSetting('datesSeen', seen); this.touch(); }

  inBed() { this.life.setSetting('inBed', this.#night()); this.touch(); }

  // --- "Never stop": plans, habits and bedtime that use the medicine alarm

  /** From now on, so choosing it at noon doesn't ring for this morning. */
  #arm(id) { const a = this.life.getSetting('armed', {}); a[id] = this.now(); this.life.setSetting('armed', a); }

  neverCount() {
    return this.life.db.prepare("SELECT count(*) n FROM plans WHERE annoy = 'never' AND deleted_at IS NULL").get().n + this.life.db.prepare("SELECT count(*) n FROM habits WHERE annoy = 'never' AND archived_at IS NULL").get().n + (this.me().bedLevel === 'never' ? 1 : 0);
  }

  #neverItems() {
    const minute = Math.floor(this.now() / 60000);
    if (this.cache?.minute === minute) return this.cache;
    const from = addDays(this.day.today(), -2); const to = addDays(from, 10);
    const armed = this.life.getSetting('armed', {});
    const groups = new Map(); const names = new Map(); const done = new Set();
    const off = Object.fromEntries(this.life.db.prepare('SELECT date, created_at FROM days_off').all().map((r) => [r.date, r.created_at])); // one that already rang keeps ringing until it's answered
    const add = (id, name, key, at, local, isDone) => { names.set(id, name); if (!groups.has(id)) groups.set(id, []); groups.get(id).push({ key, at, local }); if (isDone) done.add(key); };
    for (const p of this.plans.between(from, to)) if (p.annoy === 'never' && p.time) add(`plan:${p.id}`, p.title, `plan:${p.id}|${p.date}|${p.time}`, momentOf(p.on, p.time), `${p.on} ${p.time}`, p.doneAt);
    for (const h of this.life.db.prepare("SELECT * FROM habits WHERE annoy = 'never' AND archived_at IS NULL AND remind_at IS NOT NULL").all()) {
      const rule = cleanRule(JSON.parse(h.rule_json)); const start = keyOf(new Date(h.created_at));
      for (let d = from; d <= to; d = addDays(d, 1)) if ((rule?.freq === 'times' ? d >= start : occursOn(rule, start, d)) && !(off[d] < momentOf(d, h.remind_at))) add(`habit:${h.id}`, h.name, `habit:${h.id}|${d}|${h.remind_at}`, momentOf(d, h.remind_at), `${d} ${h.remind_at}`, Boolean(this.life.db.prepare('SELECT 1 FROM habit_log WHERE habit_id = ? AND date = ?').get(h.id, d)));
    }
    const me = this.me();
    if (me.bedLevel === 'never') for (let d = from; d <= to; d = addDays(d, 1)) { let t = momentOf(d, me.bed); if (new Date(t).getHours() < 12) t = momentOf(addDays(d, 1), me.bed); add('bed:', 'Bedtime', `bed:|${d}|${me.bed}`, t, `${keyOf(new Date(t))} ${me.bed}`, this.life.getSetting('inBed', null) === d); }
    this.cache = {
      minute, names, done,
      schedules: [...groups].map(([id, doses]) => ({ id, medicine_id: id, kind: 'list', from_at: armed[id === 'bed:' ? 'bed' : id] ?? 0, to_at: null, doses: doses.sort((a, b) => a.at - b.at) })),
      events: this.life.db.prepare('SELECT * FROM item_alarms ORDER BY seq').all().map((r) => ({ ...r })),
    };
    return this.cache;
  }

  /** Joins the medicine alarm's source, so one alarm and one window handle everything. */
  joinAlarm(meds) {
    const mine = (id) => String(id).includes(':');
    return {
      ...meds,
      schedules: () => [...meds.schedules(), ...this.#neverItems().schedules],
      events: () => {
        const c = this.#neverItems();
        const known = c.events.filter((e) => c.names.has(e.medicine_id)); // deleted or turned down: nothing left to ring for
        const closed = [...c.done].map((key) => ({ id: `done ${key}`, dose_key: key, medicine_id: key.split('|')[0], type: 'taken', at: 0, taken_at: 0 }));
        return [...meds.events(), ...known, ...closed];
      },
      describe: (d) => (mine(d.medicine_id) ? { item: true, name: this.#neverItems().names.get(d.medicine_id) || 'Something you deleted', strength: null, amount: null, instructions: null } : meds.describe(d)),
      findDose: (key) => {
        if (!mine(key.split('|')[0])) return meds.findDose?.(key);
        for (const x of this.#neverItems().schedules) { const d = x.doses.find((y) => y.key === key); if (d) return { ...d, schedule_id: x.id, medicine_id: x.medicine_id }; }
        return null;
      },
      add: (ev) => {
        if (!mine(ev.medicine_id)) { meds.add(ev); return; }
        this.life.db.prepare('INSERT OR IGNORE INTO item_alarms (id, dose_key, medicine_id, schedule_id, due_at, due_local, type, at, taken_at, reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(ev.id, ev.dose_key, ev.medicine_id, ev.schedule_id ?? null, ev.due_at ?? null, ev.due_local ?? null, ev.type, ev.at, ev.taken_at ?? null, ev.reason ?? null);
        const [id, date] = ev.dose_key.split('|'); const [kind, ref] = id.split(':');
        if (ev.type === 'taken' || ev.type === 'undone') {
          const on = ev.type === 'taken';
          if (kind === 'plan') this.plans.setDone(ref, date, on, { silent: true }); else if (kind === 'habit') this.day.setHabit(ref, date, on); else this.life.setSetting('inBed', on ? date : null);
        }
        this.touch();
      },
    };
  }
}

/** A medicine as read from a typed line, ready for the form. */
function draftOf(x) {
  const m = x.medicine || {}; const rule = x.rule; const times = m.times?.length ? m.times : x.time ? [x.time] : ['08:00'];
  const kind = rule?.freq === 'hours' ? 'every_n_hours' : rule?.freq === 'weekly' ? 'weekdays' : rule?.freq === 'daily' && rule.every > 1 ? 'every_n_days' : 'daily';
  return {
    active: false, name: str(x.title, 80) || str(m.name, 80) || 'Medicine without a name', strength: m.strength,
    schedule: { kind, times, days: rule?.days?.length ? rule.days : [weekday(isDate(x.date) ? x.date : keyOf(new Date()))], n: rule?.every, hours: rule?.every, first: times[0], amount: m.amount, instructions: m.instructions, valid_from: x.date, valid_to: x.until || null },
  };
}

module.exports = { LifeSpace, TILES, FIRST, draftOf };
