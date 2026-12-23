// The medicine alarm's logic. Pure: schedules + what happened + the time → what should be happening
// now. It keeps nothing in memory, so a crash loses nothing: the same inputs give the same answer.
//
// A dose that is due and unanswered is open. Only "taken" or "skipped" closes it. There is no
// timeout, no "missed" and no midnight anywhere in this file, on purpose.
const { dosesBetween, nextDose, shortestGap } = require('./schedule.js');

const MIN = 60 * 1000;
const LOOK_BACK = 400 * 24 * 60 * MIN;
const JITTER = MIN; // clocks are corrected by seconds all the time; more than this is a real change
const DEFAULTS = {
  headsUp: 5 * MIN,
  stages: [0, 1 * MIN, 3 * MIN, 5 * MIN], // gentle, louder, harsh on every screen, phone
  maxSnoozes: 3,
  pause: null, // { from, until }: "Pause all alarms until…"
};

/** What's still true about each dose. "undone" names the event it takes back, so order never matters. */
function readEvents(events) {
  const undone = new Set(events.filter((e) => e.type === 'undone').map((e) => e.reason));
  const doses = new Map();
  for (const e of events) {
    if (e.type === 'undone' || undone.has(e.id)) continue;
    let d = doses.get(e.dose_key);
    if (!d) doses.set(e.dose_key, d = { key: e.dose_key, medicine_id: e.medicine_id, schedule_id: e.schedule_id, at: e.due_at, local: e.due_local, rang: null, unconfirmed: false, answer: null, pauses: [] });
    d.at ??= e.due_at; d.local ??= e.due_local;
    if (e.type === 'rang') d.rang = Math.min(d.rang ?? Infinity, e.at);
    else if (e.type === 'unconfirmed') d.unconfirmed = true;
    else if (e.type === 'taken' || e.type === 'skipped') d.answer = e;
    else { // snoozed / muted: reason is "snooze:10", "call:10" or "quiet:2"
      const [why, mins] = String(e.reason).split(':');
      d.pauses.push({ why, at: e.at, until: e.at + Number(mins) * MIN });
    }
  }
  return doses;
}
const counts = (p) => p.why !== 'quiet'; // quiet is unlimited, so it doesn't use up a snooze
// if the clock went back, a pause can seem to start in the future: it's over
const running = (p, now) => now < p.until && p.at - now <= JITTER;

/**
 * @returns {{
 *   ringing: Dose[], snoozed: Dose[], unconfirmed: Dose[], soon: Dose[], stage: 0|1|2|3|-1, quietUntil: number|null,
 *   paused: number|null, next: Dose|null, nextChange: number|null, write: {type, dose}[] }}
 */
function evaluate({ schedules, events, now, settings = {} }) {
  const o = { ...DEFAULTS, ...settings };
  const known = readEvents(events);
  const paused = o.pause && now >= o.pause.from - JITTER && now < o.pause.until ? o.pause.until : null;

  // everything open: due by its schedule, or it already rang (whatever the clock or schedule say now)
  const open = new Map();
  for (const s of schedules) {
    for (const d of dosesBetween(s, now - LOOK_BACK, now)) {
      const k = known.get(d.key);
      if (!k?.answer) open.set(d.key, { ...d, rang: null, unconfirmed: false, pauses: [], ...(k && { rang: k.rang, unconfirmed: k.unconfirmed, pauses: k.pauses }) });
    }
  }
  for (const k of known.values()) if (!k.answer && (k.rang != null || k.unconfirmed) && !open.has(k.key)) open.set(k.key, { ...k });

  const latest = new Map(); // medicine → when its newest open dose was due
  for (const d of open.values()) latest.set(d.medicine_id, Math.max(latest.get(d.medicine_id) ?? -Infinity, d.at));

  const out = { ringing: [], snoozed: [], unconfirmed: [], soon: [], stage: -1, quietUntil: null, paused, next: null, nextChange: null, write: [] };
  const change = (t) => { if (t > now && (out.nextChange === null || t < out.nextChange)) out.nextChange = t; };
  if (paused) change(paused);

  for (const d of [...open.values()].sort((a, b) => a.at - b.at)) {
    const late = d.at < latest.get(d.medicine_id);
    const dose = { key: d.key, medicine_id: d.medicine_id, schedule_id: d.schedule_id, at: d.at, local: d.local, late, snoozesLeft: Math.max(0, o.maxSnoozes - d.pauses.filter(counts).length) };
    if (d.unconfirmed) { out.unconfirmed.push(dose); continue; }
    if (d.rang == null) {
      if (late) { out.write.push({ type: 'unconfirmed', dose }); out.unconfirmed.push(dose); continue; } // overtaken while the app wasn't running
      if (paused) { out.snoozed.push({ ...dose, until: paused }); continue; }
      out.write.push({ type: 'rang', dose });
    }
    const snooze = d.pauses.filter((p) => p.why === 'snooze' && running(p, now)).at(-1);
    const until = Math.max(snooze?.until ?? 0, paused ?? 0);
    if (until > now) { out.snoozed.push({ ...dose, until }); change(until); continue; }
    const since = Math.max(d.rang ?? now, ...d.pauses.filter((p) => counts(p) && p.at - now <= JITTER).map((p) => p.until));
    const quiet = d.pauses.filter((p) => p.why !== 'snooze' && running(p, now)).reduce((t, p) => Math.max(t, p.until), 0) || null;
    // a start in the future means the clock went back while it rang: stay loud, don't start over
    const elapsed = since - now > JITTER && !quiet ? Infinity : Math.max(0, now - since);
    out.ringing.push({ ...dose, since, quiet, stage: o.stages.findLastIndex((t) => elapsed >= t) });
    if (quiet) change(quiet); else for (const t of o.stages) change(since + t);
  }

  const loud = out.ringing.filter((d) => !d.quiet);
  if (loud.length) out.stage = Math.max(...loud.map((d) => d.stage));
  else if (out.ringing.length) out.quietUntil = Math.min(...out.ringing.map((d) => d.quiet));

  for (const s of schedules) {
    let d = nextDose(s, now);
    while (d && known.get(d.key)?.answer) d = nextDose(s, d.at); // taken early
    if (!d) continue;
    if (!out.next || d.at < out.next.at) out.next = d;
    if (d.at - now <= o.headsUp) out.soon.push({ ...d, late: false, snoozesLeft: o.maxSnoozes });
    change(d.at); change(d.at - o.headsUp);
  }
  return out;
}

/** Other doses of this medicine logged close to `takenAt`: shown before saving, to prevent a double dose. */
function recentlyTaken({ schedules, events, medicineId, takenAt, exceptKey = null }) {
  const mine = schedules.filter((s) => s.medicine_id === medicineId && s.to_at == null);
  const min = Math.max(0, ...mine.map((s) => s.min_gap_min || 0)) * MIN;
  const gaps = mine.map(shortestGap).filter(Boolean);
  const near = min || Math.min(4 * 60 * MIN, ...gaps.map((g) => g * 0.75));
  return [...readEvents(events).values()]
    .filter((d) => d.medicine_id === medicineId && d.key !== exceptKey && d.answer?.type === 'taken' && Math.abs((d.answer.taken_at ?? d.answer.at) - takenAt) < near)
    .map((d) => ({ key: d.key, local: d.local, takenAt: d.answer.taken_at ?? d.answer.at }))
    .sort((a, b) => b.takenAt - a.takenAt);
}

module.exports = { evaluate, readEvents, recentlyTaken, DEFAULTS, MIN };
