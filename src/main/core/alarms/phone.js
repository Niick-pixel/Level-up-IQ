// Phone backup: asks an ntfy server to send a push for the coming doses, ahead of time, so the phone
// rings even when this PC is off. Answering here cancels what hasn't been sent yet.
//
// What leaves the PC: a random topic name, a time, and "Time for your 08:00". Never a medicine name.
// Off until you turn it on. ntfy's rules (docs.ntfy.sh/publish, checked December 2026): 10 seconds
// to 3 days ahead, 60 requests at once and then one every 5 seconds, 250 messages a day on ntfy.sh.
const crypto = require('crypto');

const MIN = 60 * 1000; const HOUR = 60 * MIN;
const AHEAD = 48 * HOUR;
const OFFSETS = [5, 10, 15, 20]; // minutes after the dose
const SOONEST = 15 * 1000;
const RETRY = [15 * 1000, MIN, 5 * MIN];
const DEFAULT_SERVER = 'https://ntfy.sh';
const TOPIC = /^[A-Za-z0-9_-]{12,64}$/;

/** https anywhere; plain http only inside your own network. Returns the clean address or throws. */
function cleanServer(input) {
  let u;
  try { u = new URL(String(input || '').trim() || DEFAULT_SERVER); } catch { throw new Error('That isn’t a web address. It looks like https://ntfy.sh.'); }
  const home = /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[a-z0-9-]+\.local)$/i.test(u.hostname);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && home)) throw new Error('Use an address that starts with https://. Plain http is only for a server in your own network.');
  if (u.username || u.password || u.search || u.hash) throw new Error('Leave out passwords and anything after the address.');
  return u.origin + u.pathname.replace(/\/+$/, '');
}
const newTopic = () => `mg-${[...crypto.randomBytes(26)].map((b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('')}`;

/** Medicine doses in a period, with what was already answered here and how long you asked for quiet. */
function phoneDoses({ schedules, events, pause, dosesBetween, readEvents, now }, from, to) {
  const known = readEvents(events);
  const paused = pause && now >= pause.from && now < pause.until ? pause.until : 0;
  return schedules.flatMap((s) => dosesBetween(s, from, to)).map((d) => {
    const k = known.get(d.key);
    // "Quiet for 2 minutes" is for the ears, not a new time, so it doesn't move the phone
    const quiet = (k?.pauses || []).filter((p) => p.why !== 'quiet').map((p) => p.until);
    return { key: d.key, at: d.at, local: d.local, answered: Boolean(k?.answer), quietUntil: Math.max(paused, 0, ...quiet) };
  });
}

class PhoneBackup {
  /**
   * @param {{ fetch, now?, load: () => object, save: (x) => void, topic: { get(), set(v) }, doses: (from, to) => {key, at, local, answered, quietUntil}[],
   *           blocked?: () => string|null, changed?: () => void }} deps
   */
  constructor({ now = Date.now, blocked = () => null, changed = () => {}, timers = true, ...deps }) { Object.assign(this, { now, blocked, changed, timers, deps, fails: 0 }); }

  #state() { return { on: false, server: DEFAULT_SERVER, sent: {}, okAt: null, error: null, testedAt: null, ...this.deps.load() }; }

  #put(patch) { this.deps.save({ ...this.#state(), ...patch }); }

  status() {
    const s = this.#state(); const now = this.now();
    return { on: s.on, ready: Boolean(this.deps.topic.get()), server: s.server, waiting: Object.values(s.sent).filter((x) => x.at > now).length, okAt: s.okAt, error: s.error, testedAt: s.testedAt, blocked: s.on ? this.blocked() : null, leftovers: !s.on && Object.values(s.sent).some((x) => x.at > now), aDay: this.#aDay() };
  }

  /** What the phone needs to subscribe. The page only asks when you open the setup. */
  link() {
    const topic = this.deps.topic.get(); if (!topic) throw new Error('Set it up first.');
    const { server } = this.#state(); const [scheme, rest] = server.split('://');
    return { topic, server, open: `ntfy://${rest}/${topic}?display=Reminders${scheme === 'http' ? '&secure=false' : ''}` };
  }

  /** Messages a day, for the warning about ntfy.sh's limit. */
  #aDay() { const n = this.now(); return Math.ceil(this.deps.doses(n, n + AHEAD).length / 2) * OFFSETS.length; }

  /** Everything that should be waiting on the server: id → { at, text, answered }. */
  wanted() {
    const out = new Map(); const now = this.now(); const topic = this.deps.topic.get();
    for (const d of this.deps.doses(now - 14 * HOUR, now + AHEAD)) {
      if (d.answered) continue;
      const from = Math.max(d.at, d.quietUntil || 0); // snoozed here: the phone waits too
      for (const m of OFFSETS) {
        const at = from + m * MIN;
        out.set(crypto.createHash('sha256').update(`${topic} ${d.key} ${at}`).digest('hex').slice(0, 24), { at, text: `Time for your ${d.local.slice(11, 16)}. Ignore if already taken.` });
      }
    }
    return out;
  }

  async #ask(method, path, { body, headers } = {}) {
    const s = this.#state(); let r;
    try { r = await this.deps.fetch(`${s.server}/${this.deps.topic.get()}${path}`, { method, body, headers, signal: AbortSignal.timeout(15000) }); } catch { throw Object.assign(new Error('The server couldn’t be reached.'), { soon: true }); }
    if (r.status === 429) throw Object.assign(new Error('The server asked to slow down. Some messages are waiting.'), { wait: Math.min(HOUR, Math.max(30, Number(r.headers.get('retry-after')) || 60) * 1000) });
    if (r.status === 401 || r.status === 403) throw new Error('The server doesn’t allow this topic.');
    if (!r.ok && !(method === 'DELETE' && r.status === 404)) throw new Error(`The server answered with an error (${r.status}).`);
  }

  /** Makes the server match. Safe to call as often as you like: one runs at a time. */
  sync() {
    if (this.running) { this.again = true; return this.running; }
    this.running = this.#run().finally(() => { this.running = null; if (this.again) { this.again = false; this.sync(); } });
    return this.running;
  }

  /** Soon, but once: answering two doses together is one round. */
  soon(ms = 400) { if (!this.timers) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.sync(), ms); this.timer.unref?.(); }

  async #run() {
    clearTimeout(this.retry);
    if (!this.deps.topic.get()) return;
    const s = this.#state(); const now = this.now();
    if (this.blocked()) return;
    const old = Object.entries(s.sent).filter(([, x]) => x.at < now - 12 * HOUR); if (old.length) { const sent = { ...s.sent }; for (const [id] of old) delete sent[id]; this.#put({ sent }); }
    if (!s.on && !Object.keys(this.#state().sent).length) return;
    try {
      const want = s.on ? this.wanted() : new Map();
      // cancelling comes first: a phone that rings for a dose you already took is the worse mistake
      for (const id of Object.keys(this.#state().sent)) if (!want.has(id)) { await this.#ask('DELETE', `/${id}`); const sent = { ...this.#state().sent }; delete sent[id]; this.#put({ sent }); }
      for (const [id, w] of [...want].sort((a, b) => a[1].at - b[1].at)) {
        if (this.#state().sent[id] || w.at < this.now() + SOONEST) continue;
        if (this.again) return; // something changed meanwhile: start over with that
        await this.#ask('POST', `/${id}`, { body: w.text, headers: { At: String(Math.round(w.at / 1000)), Priority: '5', Title: 'Reminder' } });
        this.#put({ sent: { ...this.#state().sent, [id]: { at: w.at } } });
      }
      this.fails = 0; this.#put({ okAt: this.now(), error: null });
    } catch (err) {
      this.#put({ error: err.message });
      if (this.timers) { this.retry = setTimeout(() => this.sync(), err.wait || RETRY[Math.min(this.fails++, RETRY.length - 1)]); this.retry.unref?.(); }
    }
    this.changed();
  }

  /** Prepares a private topic. Nothing is sent yet. */
  setUp({ server } = {}) {
    const s = this.#state(); const next = cleanServer(server ?? s.server);
    if ((s.on || Object.keys(s.sent).length) && next !== s.server) throw new Error('Turn phone backup off first, so the messages on the old server can be cancelled.');
    if (!TOPIC.test(this.deps.topic.get() || '')) this.deps.topic.set(newTopic());
    this.#put({ server: next });
    return this.status();
  }

  /** One message now, to hear it. */
  async test() {
    if (this.blocked()) throw new Error(this.blocked());
    this.setUp(); await this.#ask('POST', '', { body: 'This is how a reminder from your PC sounds.', headers: { Priority: '5', Title: 'Test' } });
  }

  heard(yes) { this.#put({ testedAt: yes ? this.now() : null }); }

  async turn(on) { if (on) this.setUp(); this.#put({ on: Boolean(on), error: null }); await this.sync(); return this.status(); }

  /** A new private name, for when someone else saw the old one. */
  async renew() { const was = this.#state().on; await this.turn(false); if (Object.keys(this.#state().sent).length) throw new Error('The messages on the old topic couldn’t be cancelled yet. Try again when you’re online.'); this.deps.topic.set(newTopic()); this.#put({ testedAt: null }); if (was) await this.turn(true); return this.status(); }

  stop() { clearTimeout(this.timer); clearTimeout(this.retry); }
}
module.exports = { PhoneBackup, phoneDoses, cleanServer, newTopic, OFFSETS, DEFAULT_SERVER };
