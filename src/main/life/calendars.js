// Your real calendar, next to your plans: read-only, through the private address Google or Outlook
// gives you. Off until you add one. That address is a key to the whole calendar, so it's kept
// encrypted, never shown again, never logged and never exported; the events stay in calendar.json.
const crypto = require('crypto');
const { addDays, keyOf } = require('../../shared/recurrence.js');
const { readIcs } = require('./ics');

const EVERY = 60 * 60 * 1000; const RETRY = 10 * 60 * 1000;
const BACK = 60; const AHEAD = 370; // days kept
const MAX = 5; const BIG = 15 * 1024 * 1024;

/** What someone pastes → the address to use, or an error that says what to do. */
function address(v) {
  let u; try { u = new URL(String(v || '').trim().replace(/^webcals?:\/\//i, 'https://')); } catch { throw new Error('Paste the whole link. It starts with https:// or webcal://.'); }
  if (u.protocol !== 'https:') throw new Error('The link has to start with https:// or webcal://, so nobody on the way can read your calendar.');
  if (u.hostname === 'calendar.google.com' && !u.pathname.startsWith('/calendar/ical/')) throw new Error('That’s the page of your calendar, not its private link. Look for “Secret address in iCal format” in its settings.');
  return u.href;
}

class Calendars {
  /** @param {{ load, save, secrets, fetch, allowed: () => string|null, now?, changed? }} deps  allowed: why it may not go online, or null */
  constructor({ load, save, secrets, fetch, allowed = () => null, now = Date.now, changed = () => {} }) {
    Object.assign(this, { save, secrets, fetch, allowed, now, changed }); const d = load() || {};
    this.data = { calendars: Array.isArray(d.calendars) ? d.calendars.filter((c) => c?.id) : [] }; this.busy = new Map();
  }

  #links() { try { return JSON.parse(this.secrets.get('calendars') || '{}'); } catch { return {}; } }

  #keep(links) { this.secrets.set('calendars', Object.keys(links).length ? JSON.stringify(links) : ''); }

  /** What the page may know. Never an address. */
  status() { const links = this.#links(); return { max: MAX, offline: this.allowed(), calendars: this.data.calendars.map((c) => ({ id: c.id, name: c.name, on: c.on !== false, at: c.at || null, error: c.error || null, n: c.events?.length || 0, linked: Boolean(links[c.id]), busy: this.busy.has(c.id) })) }; }

  between(from, to) { return this.data.calendars.filter((c) => c.on !== false).flatMap((c) => (c.events || []).filter((e) => e.date >= from && e.date <= to).map((e) => ({ ...e, calendar: c.name }))).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.time || '').localeCompare(b.time || ''))); }

  async add(link, name = '') {
    const href = address(link); const why = this.allowed(); if (why) throw new Error(why);
    if (this.data.calendars.length >= MAX) throw new Error(`${MAX} calendars is the limit.`);
    const links = this.#links(); if (Object.values(links).includes(href)) throw new Error('That calendar is already here.');
    const r = await this.#get(href, {}); // only kept once it's known to work
    const c = { id: crypto.randomUUID(), name: String(name || r.name || 'My calendar').trim().slice(0, 60), on: true, at: this.now(), error: null, tag: r.tag, events: r.events };
    this.#keep({ ...this.#links(), [c.id]: href }); this.data.calendars.push(c); this.#done(); return this.status();
  }

  edit(id, { name, on }) { const c = this.data.calendars.find((x) => x.id === id); if (!c) return this.status(); if (name !== undefined && String(name).trim()) c.name = String(name).trim().slice(0, 60); if (on !== undefined) c.on = Boolean(on); this.#done(); return this.status(); }

  /** Forgets the link and every event of it. */
  remove(id) { const links = this.#links(); delete links[id]; if (this.secrets.available()) this.#keep(links); this.data.calendars = this.data.calendars.filter((c) => c.id !== id); this.#done(); return this.status(); }

  #done() { this.save(this.data); this.changed(); }

  async #get(href, tag) {
    let res; const stop = AbortSignal.timeout(30000);
    try { res = await this.fetch(href, { headers: { Accept: 'text/calendar', ...(tag?.etag && { 'If-None-Match': tag.etag }), ...(tag?.since && { 'If-Modified-Since': tag.since }) }, credentials: 'omit', signal: stop }); } catch { throw new Error('The calendar can’t be reached right now.'); } // the reason can hold the address, so it isn't passed on
    if (res.status === 304) return null;
    if ([401, 403, 404, 410].includes(res.status)) throw new Error('This link doesn’t work any more. Get a new one from your calendar.');
    if (!res.ok) throw new Error(`The calendar answered with an error (${res.status}).`);
    if (Number(res.headers.get('content-length')) > BIG) throw new Error('This calendar is too big to read.');
    let text; try { text = await res.text(); } catch { throw new Error('The calendar can’t be reached right now.'); } if (text.length > BIG) throw new Error('This calendar is too big to read.');
    const today = keyOf(new Date(this.now())); const r = await readIcs(text, addDays(today, -BACK), addDays(today, AHEAD));
    return { ...r, tag: { etag: res.headers.get('etag') || null, since: res.headers.get('last-modified') || null, day: today } };
  }

  async refresh(id) {
    if (this.busy.has(id)) return this.busy.get(id);
    const c = this.data.calendars.find((x) => x.id === id); const href = this.#links()[id]; if (!c || !href) return undefined;
    const run = (async () => {
      const before = JSON.stringify([c.events, c.error]); c.tried = this.now();
      try { const r = await this.#get(href, c.tag?.day === keyOf(new Date(this.now())) ? c.tag : {}); if (r) Object.assign(c, { events: r.events, tag: r.tag }); c.at = this.now(); c.error = null; } catch (err) { c.error = err.message; } // what it knew stays
      if (!this.data.calendars.includes(c)) return;
      this.save(this.data); if (JSON.stringify([c.events, c.error]) !== before) this.changed();
    })().finally(() => this.busy.delete(id));
    this.busy.set(id, run); return run;
  }

  async refreshAll() { const why = this.allowed(); if (why) throw new Error(why); await Promise.all(this.data.calendars.filter((c) => c.on !== false).map((c) => this.refresh(c.id))); return this.status(); }

  /** Called now and then: fetches what's an hour old, or ten minutes after it failed. */
  tick() { if (!this.data.calendars.length || this.allowed()) return; for (const c of this.data.calendars) if (c.on !== false && this.now() - (c.tried || c.at || 0) >= (c.error ? RETRY : EVERY)) this.refresh(c.id).catch(() => {}); }
}
module.exports = { Calendars, address };
