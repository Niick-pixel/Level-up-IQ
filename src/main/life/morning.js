// The morning check-in: what it asks, the menu of things to do (your own included, most used first),
// and turning what you picked into plans with a time that is still free.
const crypto = require('crypto');
const { addDays, weekday } = require('../../shared/recurrence.js');

const PARTS = ['morning', 'afternoon', 'evening', 'any'];
// id, name, when it usually fits, minutes
const MENU = [['work', 'Deep work', 'morning', 90], ['mail', 'Emails and calls', 'morning', 30], ['exercise', 'Exercise', 'morning', 45], ['walk', 'Walk', 'afternoon', 30], ['study', 'Study', 'afternoon', 60], ['errands', 'Errands', 'afternoon', 60], ['groceries', 'Groceries', 'afternoon', 45], ['clean', 'Clean up', 'afternoon', 30],
  ['cook', 'Cook', 'evening', 45], ['family', 'Family time', 'evening', 60], ['friends', 'See friends', 'evening', 90], ['hobby', 'Hobby', 'evening', 60], ['read', 'Read', 'evening', 30], ['rest', 'Rest', 'evening', 30]];
const UNTIL = 17; // after this it isn't a morning any more, so it doesn't open by itself

const toMin = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
const toTime = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** The first free start for `min` minutes between two times, in steps of 15, or null. busy: [[from, to]] in minutes. */
function freeSlot(busy, from, to, min) {
  for (let t = Math.ceil(from / 15) * 15; t + min <= to; t += 15) if (!busy.some(([a, b]) => t < b && t + min > a)) return t;
  return null;
}

class Morning {
  constructor(life, { plans, day, me, meds = null, now = Date.now }) { Object.assign(this, { life, plans, day, me, meds, now }); }

  #get() { return { done: null, own: [], hidden: [], uses: {}, ...this.life.getSetting('morning', {}) }; }

  #set(patch) { const m = { ...this.#get(), ...patch }; this.life.setSetting('morning', m); return m; }

  /** Not done or skipped today, and it's still a time to plan the day. */
  due() { const h = new Date(this.now()).getHours(); return h >= 4 && h < UNTIL && this.#get().done !== this.day.today(); }

  /** Yours and the usual ones: first what you often pick on this day of the week, then what you often pick. */
  menu(today = this.day.today()) {
    const m = this.#get(); const w = weekday(today);
    const score = (id) => { const u = m.uses[id] || {}; return (u[w] || 0) * 3 + Object.values(u).reduce((a, b) => a + b, 0); };
    return [...m.own, ...MENU.filter(([id]) => !m.hidden.includes(id)).map(([id, name, part, min]) => ({ id, name, part, min }))]
      .map((x, i) => ({ ...x, own: m.own.some((o) => o.id === x.id), n: score(x.id), i })).sort((a, b) => b.n - a.n || a.i - b.i).map(({ i, n, ...x }) => x);
  }

  addActivity({ name, part, min }) {
    const n = String(name ?? '').trim().slice(0, 60); if (!n) throw new Error('What is it?');
    const m = this.#get();
    if (this.menu().some((x) => x.name.toLowerCase() === n.toLowerCase())) throw new Error('That’s already in the menu.');
    if (m.own.length >= 40) throw new Error('Forty of your own is the limit. Remove one first.');
    const x = { id: crypto.randomUUID(), name: n, part: PARTS.includes(part) ? part : 'any', min: Math.min(480, Math.max(5, Math.round(Number(min)) || 30)) };
    this.#set({ own: [x, ...m.own] });
    return x.id;
  }

  /** Takes it off the menu. Plans you made with it stay. */
  removeActivity(id) { const m = this.#get(); this.#set(m.own.some((x) => x.id === id) ? { own: m.own.filter((x) => x.id !== id) } : MENU.some(([x]) => x === id) ? { hidden: [...new Set([...m.hidden, id])] } : {}); }

  restoreMenu() { this.#set({ hidden: [] }); }

  page() {
    const d = this.day.today(); const list = this.day.list(d).filter((x) => !x.done_at && !x.sent_to); const y = this.day.year(Number(d.slice(0, 4)));
    const left = this.plans.between(addDays(d, -7), addDays(d, -1)).filter((p) => !p.doneAt && !p.repeats);
    const top = this.day.topThree(d); const had = new Set(top.map((t) => t.text.toLowerCase()));
    const ideas = [...this.day.topThree(addDays(d, -1)).filter((t) => t.text && !t.doneAt).map((t) => ({ text: t.text, from: 'yesterday' })), ...y.goals.filter((g) => !g.done_at && g.next_action).map((g) => ({ text: g.next_action, from: 'your goals' })), ...list.map((x) => ({ text: x.text, from: 'The List' }))]
      .filter((x) => !had.has(x.text.toLowerCase()) && had.add(x.text.toLowerCase())).slice(0, 8);
    return {
      date: d, me: this.me(), goals: this.day.goals(), done: this.#get().done === d, menu: this.menu(d), hidden: this.#get().hidden.length, top, ideas, left,
      plans: this.plans.between(d, d), habits: this.day.habits(d).filter((x) => x.due), sleep: this.day.metric(d, 'sleep_min'), mood: this.day.metric(d, 'mood'), energy: this.day.metric(d, 'energy'),
    };
  }

  /** picks: [{ id, name, part, min }], top: three texts, left: ids of old plans to bring along. */
  start({ picks = [], top = [], left = [] }) {
    const d = this.day.today(); const me = this.me(); const m = this.#get(); const w = weekday(d); const now = new Date(this.now());
    const wake = toMin(me.wake); const bed = toMin(me.bed) > 18 * 60 ? toMin(me.bed) : 24 * 60 - 15; const soon = now.getHours() * 60 + now.getMinutes() + 5;
    const span = { morning: [Math.max(wake + 60, 0), 12 * 60], afternoon: [13 * 60, 18 * 60], evening: [18 * 60, bed] };
    const today = this.plans.between(d, d); const busy = today.filter((p) => p.time).map((p) => [toMin(p.time), toMin(p.time) + (p.durationMin || 30)]); const names = new Set(today.map((p) => p.title.toLowerCase()));
    const uses = { ...m.uses }; let made = 0; let untimed = 0;
    for (const x of picks.slice(0, 20)) {
      const name = String(x?.name ?? '').trim().slice(0, 200); if (!name || names.has(name.toLowerCase())) continue; // doing it twice doesn't plan it twice
      const min = Math.min(480, Math.max(5, Math.round(Number(x.min)) || 30)); const s = span[x.part]; const at = s ? freeSlot(busy, Math.max(s[0], soon), s[1], min) : null;
      if (s && at === null) untimed++;
      if (at !== null) busy.push([at, at + min]);
      this.plans.create({ title: name, date: d, time: at === null ? null : toTime(at), durationMin: min });
      names.add(name.toLowerCase()); made++;
      if (typeof x.id === 'string') uses[x.id.slice(0, 60)] = { ...uses[x.id], [w]: (uses[x.id]?.[w] || 0) + 1 };
    }
    for (const p of this.plans.between(addDays(d, -7), addDays(d, -1))) if (left.includes(p.id) && !p.doneAt && !p.repeats) { this.plans.postpone(p.id, p.date, d); made++; }
    top.slice(0, 3).forEach((t, i) => { const v = String(t ?? '').trim().slice(0, 200); if (v !== this.day.topThree(d)[i].text) this.day.setTop(d, i + 1, { text: v }); });
    this.#set({ done: d, uses });
    return { made, untimed };
  }

  skip() { this.#set({ done: this.day.today() }); }
}

module.exports = { Morning, freeSlot, MENU };
