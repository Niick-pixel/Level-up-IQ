// Life, put together: what Today shows, what quick capture saves, what reminds you and how hard.
const { Plans, LEVELS, TIME } = require('./plans');
const { Day } = require('./day');
const { Notes } = require('./notes');
const { Maps } = require('./maps');
const { Goals } = require('./goals');
const { Focus } = require('./focus');
const { Morning } = require('./morning');
const { decide, waterBehind } = require('./nags');
const { parseLine, parseDump } = require('./capture');
const { at: momentOf } = require('../core/alarms/schedule');
const { addDays, keyOf, isDate, cleanRule, occursOn, weekday } = require('../../shared/recurrence.js');

const HOUR = 3600 * 1000;
const ME = { name: '', wake: '07:00', bed: '23:00', bedLevel: 'quiet', waterLevel: 'quiet', closeOut: '21:00', nagEvery: 10, captureKey: 'CommandOrControl+Shift+Space', gymTick: false };
const TILES = ['hero', 'meds', 'plan', 'dump', 'water', 'habits', 'list', 'sleep', 'move', 'reading', 'checkin', 'streaks', 'line', 'year'];
const FIRST = [['hero', 20, 0], ['meds', 20, 0], ['plan', 10, 14], ['dump', 5, 7], ['water', 5, 7], ['habits', 5, 7], ['list', 5, 7]];
/** 2.0 had three sizes; since 2.2 a tile has a width (of 20) and a height in rows. */
const OLD = { S: [5, 7], M: [7, 7], L: [10, 14] };
const sized = (t) => { const [w, h] = OLD[t.size] || [5, 7]; const n = (v, d, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d); return ['hero', 'meds'].includes(t.id) ? { id: t.id, w: 20, h: 0 } : { id: t.id, w: n(t.w, w, 4, 20), h: n(t.h, h, 0, 40) }; };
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
    this.version = 0;
  }

  /** Finishing a focus session can tick the task it was about. If the task is gone, that's fine. */
  #focusDone({ kind, ref_id: ref, ref_date: on }) {
    try {
      if (kind === 'plan') this.plans.setDone(ref, on);
      else if (kind === 'list') this.day.editItem(ref, { done: true });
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
    if ('nagEvery' in p) me.nagEvery = Math.min(120, Math.max(5, Math.round(Number(p.nagEvery)) || 10));
    if ('gymTick' in p) me.gymTick = Boolean(p.gymTick);
    if ('captureKey' in p) me.captureKey = str(p.captureKey, 60);
    this.life.setSetting('me', me);
    this.touch();
    return me;
  }

  // --- Today

  layout() {
    const saved = this.life.getSetting('today', null);
    const list = (Array.isArray(saved) ? saved : FIRST.map(([id, w, h]) => ({ id, w, h }))).filter((t) => TILES.includes(t.id));
    if (!list.some((t) => t.id === 'meds')) list.splice(1, 0, { id: 'meds', w: 20, h: 0 }); // never hidden; empty without medicine
    return list.map(sized);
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
    const top = this.day.topThree(day);
    const things = [...plans.map((p) => p.doneAt), ...sent.map((x) => x.done_at), ...top.filter((t) => t.text).map((t) => t.doneAt)];
    const hm = `${String(new Date(now).getHours()).padStart(2, '0')}:${String(new Date(now).getMinutes()).padStart(2, '0')}`;
    const metric = (k) => this.day.metric(day, k);
    const week = [...Array(7)].map((_, i) => addDays(day, i - 6));
    const nums = this.day.metrics(week[0], day);
    return {
      date: day, me: this.me(), goals: this.day.goals(), layout: this.layout(), tiles: TILES,
      share: things.length ? things.filter(Boolean).length / things.length : null, things: things.length,
      next: plans.find((p) => !p.doneAt && p.time && p.time >= hm) || null,
      plans, sent, top, left: this.plans.between(addDays(day, -7), addDays(day, -1)).filter((p) => !p.doneAt && !p.repeats), list: list.filter((x) => !x.sent_to),
      stuck: [...list.filter((x) => x.postponed >= 3 && !x.done_at).map((x) => ({ kind: 'list', id: x.id, title: x.text, n: x.postponed })), ...plans.filter((p) => p.postponed >= 3 && !p.doneAt).map((p) => ({ kind: 'plan', id: p.id, date: p.date, title: p.title, n: p.postponed }))],
      water: metric('water') || 0, waterBehind: this.#waterBehind(day), sleep: metric('sleep_min'), move: metric('move_min') || 0, mood: metric('mood'), energy: metric('energy'),
      sleepWeek: week.map((d) => ({ date: d, value: nums.find((x) => x.kind === 'sleep_min' && x.date === d)?.value ?? null })),
      habits: this.day.habits(day), reading: this.day.reading(day), counters: this.day.counters(), line: this.day.line(day), lines: this.day.recentLines(day),
      year: this.day.year(Number(day.slice(0, 4))), inBed: this.life.getSetting('inBed', null) === this.#night(), closed: this.life.getSetting('closedOut', null) === day, nags: this.waiting(),
      canUndo: this.plans.undos.length > 0, focus: this.focus.current(),
    };
  }

  // --- week and year

  week(start) {
    const days = [...Array(7)].map((_, i) => addDays(start, i)); const end = days[6]; const today = this.day.today();
    const plans = this.plans.between(start, end);
    const doses = this.meds ? days.flatMap((d) => this.meds.day(d).map((x) => ({ date: d, time: x.local?.slice(11) || null, name: x.name, state: x.answer?.type || (x.at <= this.now() ? 'open' : 'later'), late: x.answer?.type === 'taken' && !x.asNeeded ? Math.max(0, Math.round((x.answer.takenAt - x.at) / 60000)) : null, asNeeded: Boolean(x.asNeeded), due: x.at <= this.now() }))) : [];
    const nums = this.day.metrics(start, end); const of = (k) => nums.filter((n) => n.kind === k).map((n) => n.value); const sum = (xs) => xs.reduce((a, b) => a + b, 0);
    const past = days.filter((d) => d <= today);
    let due = 0; let did = 0;
    for (const h of this.life.db.prepare('SELECT * FROM habits WHERE archived_at IS NULL').all()) {
      const rule = JSON.parse(h.rule_json); const from = keyOf(new Date(h.created_at));
      const done = new Set(this.life.db.prepare('SELECT date FROM habit_log WHERE habit_id = ? AND date BETWEEN ? AND ?').all(h.id, start, end).map((r) => r.date));
      if (rule.freq === 'times') { if (past.length && from <= end) { due += rule.times; did += Math.min(rule.times, done.size); } } else { const on = past.filter((d) => occursOn(rule, from < start ? from : start, d) && (d >= from || done.has(d))); due += on.length; did += on.filter((d) => done.has(d)).length; }
    }
    const must = doses.filter((d) => !d.asNeeded && d.due);
    return {
      days, today, plans, doses, me: this.me(),
      numbers: {
        plans: [plans.filter((p) => p.doneAt).length, plans.filter((p) => p.on <= today).length], habits: [did, due], sleep: of('sleep_min').length ? sum(of('sleep_min')) / of('sleep_min').length : null, move: sum(of('move_min')), water: of('water').length ? sum(of('water')) / of('water').length : null,
        pages: this.life.db.prepare('SELECT coalesce(sum(pages), 0) n FROM reading_log WHERE date BETWEEN ? AND ?').get(start, end).n, doses: [must.filter((d) => d.state === 'taken' && d.late <= 30).length, must.length],
      },
    };
  }

  yearPage(y) { return { ...this.day.year(y), paths: this.goals.shares(y), today: this.day.today(), wheels: this.day.wheels(), heat: this.day.heat(y), next: this.life.db.prepare('SELECT 1 FROM years WHERE year = ?').get(y + 1) ? y + 1 : null }; }

  /** One day in short, for the heatmap. */
  dayView(d) {
    const metric = (k) => this.day.metric(d, k);
    return { date: d, plans: this.plans.between(d, d), habits: this.life.db.prepare('SELECT h.name FROM habit_log l JOIN habits h ON h.id = l.habit_id WHERE l.date = ? ORDER BY h.position').all(d).map((r) => r.name), top: this.day.topThree(d).filter((t) => t.text), line: this.day.line(d), water: metric('water'), sleep: metric('sleep_min'), move: metric('move_min'), pages: this.life.db.prepare('SELECT coalesce(sum(pages), 0) n FROM reading_log WHERE date = ?').get(d).n };
  }

  // --- Me and search

  /** Every noted number by day, plus the share of habits done. Medicine is left out on purpose. */
  trends(days = 90) {
    const to = this.day.today(); const n = Math.min(400, Math.max(7, Math.round(Number(days)) || 90)); const from = addDays(to, 1 - n);
    const out = {}; const at = (d) => (out[d] ||= {});
    for (const r of this.day.metrics(from, to)) at(r.date)[r.kind] = r.value;
    const habits = this.life.db.prepare('SELECT * FROM habits WHERE archived_at IS NULL').all().map((h) => ({ rule: JSON.parse(h.rule_json), start: keyOf(new Date(h.created_at)), done: new Set(this.life.db.prepare('SELECT date FROM habit_log WHERE habit_id = ? AND date BETWEEN ? AND ?').all(h.id, from, to).map((r) => r.date)) })).filter((h) => h.rule.freq !== 'times');
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const due = habits.filter((h) => h.done.has(d) || (d >= h.start && occursOn(h.rule, h.start, d)));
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
  home() { const d = this.today(); const y = Number(d.date.slice(0, 4)); return { ...d, history: this.history(addDays(d.date, -364), d.date), paths: this.goals.shares(y), minutes: this.focus.page().days }; }

  calendar(month) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('That isn’t a month.');
    const from = `${month}-01`; const to = addDays(addDays(from, 31).slice(0, 8) + '01', -1); const today = this.day.today();
    const ahead = {}; for (const p of to > today ? this.plans.between(from > today ? from : addDays(today, 1), to) : []) ahead[p.on] = (ahead[p.on] || 0) + 1;
    return { month, from, to, ...this.history(from, to), to, ahead, year: this.history(addDays(today, -364), today).days, me: this.me() };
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
      return { label: r.title, kind: `Plan, ${next || r.date}`, href: `#/life/week?from=${next || r.date}` };
    });
    add(all('SELECT text, done_at FROM list_items ORDER BY created_at DESC').filter((r) => !r.done_at && has(r.text)), (r) => ({ label: r.text, kind: 'The List', href: '#/life/today' }));
    add(all('SELECT name FROM habits WHERE archived_at IS NULL').filter((r) => has(r.name)), (r) => ({ label: r.name, kind: 'Habit', href: '#/life/today' }));
    add(all('SELECT title, next_action, year FROM goals ORDER BY year DESC').filter((r) => has(`${r.title} ${r.next_action || ''}`)), (r) => ({ label: r.title, kind: `Goal, ${r.year}`, href: `#/life/year?y=${r.year}` }));
    add(this.notes.list({ q }), (n) => ({ label: n.title || n.preview || 'Untitled', kind: 'Note', href: `#/life/notes?id=${n.id}` }), 8);
    add(all('SELECT n.id, n.text, m.year FROM map_nodes n JOIN maps m ON m.id = n.map_id WHERE n.parent_id IS NOT NULL').filter((r) => has(r.text)), (r) => ({ label: r.text, kind: `Map, ${r.year}`, href: `#/life/maps?y=${r.year}&node=${r.id}` }));
    if (this.meds) add(this.meds.list().filter((m) => has(m.name)), (m) => ({ label: m.name, kind: 'Medicine', href: '#/life/meds' }));
    return out;
  }

  /** What a note can be linked to. */
  linkable(q) {
    const today = this.day.today(); const f = str(q, 100).toLowerCase(); const seen = new Set();
    const goals = this.day.year(Number(today.slice(0, 4))).goals.map((g) => ({ kind: 'goal', id: g.id, title: g.title, when: 'Goal' }));
    const plans = this.plans.between(addDays(today, -14), addDays(today, 60)).filter((p) => !seen.has(p.id) && seen.add(p.id)).map((p) => ({ kind: 'plan', id: p.id, title: p.title, when: p.on }));
    return [...goals, ...plans].filter((x) => x.title.toLowerCase().includes(f)).slice(0, 40);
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

  /** The one-minute close-out: what to do with today's leftovers, and tomorrow's Top 3. */
  closeOut({ plans = [], sent = [], top = [] }) {
    const day = this.day.today(); const to = addDays(day, 1);
    for (const p of plans) { if (p.what === 'tomorrow') this.plans.postpone(p.id, p.date, to); else if (p.what === 'done') this.plans.setDone(p.id, p.date); else if (p.what === 'drop') this.plans.remove(p.id, p.date, 'one'); }
    for (const x of sent) this.day.editItem(x.id, x.what === 'done' ? { done: true } : { sendTo: null });
    top.slice(0, 3).forEach((t, i) => this.day.setTop(to, i + 1, { text: str(t, 200) }));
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
    const add = (id, name, key, at, local, isDone) => { names.set(id, name); if (!groups.has(id)) groups.set(id, []); groups.get(id).push({ key, at, local }); if (isDone) done.add(key); };
    for (const p of this.plans.between(from, to)) if (p.annoy === 'never' && p.time) add(`plan:${p.id}`, p.title, `plan:${p.id}|${p.date}|${p.time}`, momentOf(p.on, p.time), `${p.on} ${p.time}`, p.doneAt);
    for (const h of this.life.db.prepare("SELECT * FROM habits WHERE annoy = 'never' AND archived_at IS NULL AND remind_at IS NOT NULL").all()) {
      const rule = cleanRule(JSON.parse(h.rule_json)); const start = keyOf(new Date(h.created_at));
      for (let d = from; d <= to; d = addDays(d, 1)) if (rule?.freq === 'times' ? d >= start : occursOn(rule, start, d)) add(`habit:${h.id}`, h.name, `habit:${h.id}|${d}|${h.remind_at}`, momentOf(d, h.remind_at), `${d} ${h.remind_at}`, Boolean(this.life.db.prepare('SELECT 1 FROM habit_log WHERE habit_id = ? AND date = ?').get(h.id, d)));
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
          if (kind === 'plan') this.plans.setDone(ref, date, on); else if (kind === 'habit') this.day.setHabit(ref, date, on); else this.life.setSetting('inBed', on ? date : null);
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
