// A calendar file (.ics) → what happens on each day of a stretch, in this PC's own time.
// Only the time, the title and the place are read. Guests, descriptions and links are thrown away
// before anything is parsed.
const loaded = require('ical.js'); // an ES module: what it exports depends on how it's loaded
const ICAL = loaded.default || loaded;
const { keyOf, addDays, isDate, daysBetween } = require('../../shared/recurrence.js');

const KEEP = /^(BEGIN|END|UID|DTSTART|DTEND|DURATION|RRULE|RDATE|EXDATE|RECURRENCE-ID|SUMMARY|LOCATION|STATUS|TRANSP|SEQUENCE)[;:]/i;
const MANY = 5000; const STEPS = 20000;
const key8 = (s) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
const breathe = () => new Promise((r) => { setImmediate(r); });

/** Leaves out what can't fall into the stretch, so a calendar of twenty years is as quick as a new one. */
function slim(text, from, to) {
  const out = []; let ev = null; let skip = 0; let zone = false;
  for (const line of text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')) {
    if (/^BEGIN:VTIMEZONE/i.test(line)) zone = true;
    if (zone) { out.push(line); if (/^END:VTIMEZONE/i.test(line)) zone = false; continue; }
    if (/^BEGIN:VEVENT/i.test(line)) { ev = [line]; skip = 0; continue; }
    if (!ev) { if (/^(BEGIN|END):VCALENDAR/i.test(line) || /^X-WR-CALNAME/i.test(line)) out.push(line); continue; }
    if (/^BEGIN:/i.test(line)) { skip++; continue; } // an alarm inside the event
    if (skip) { if (/^END:/i.test(line)) skip--; continue; }
    if (KEEP.test(line)) ev.push(line);
    if (!/^END:VEVENT/i.test(line)) continue;
    const t = ev.join('\n'); const start = /^DTSTART[^:\n]*:(\d{8})/im.exec(t)?.[1]; const end = /^DTEND[^:\n]*:(\d{8})/im.exec(t)?.[1]; const until = /^RRULE.*UNTIL=(\d{8})/im.exec(t)?.[1];
    if (start && key8(start) <= addDays(to, 1) && (/^(RRULE|RDATE|RECURRENCE-ID)[;:]/im.test(t) ? !until || key8(until) >= addDays(from, -40) || /^RDATE/im.test(t) : key8(end || start) >= addDays(from, end ? -1 : -40))) out.push(...ev);
    else if (/^RECURRENCE-ID/im.test(t)) out.push(...ev); // it says where a repeat is not
    ev = null;
  }
  return out.join('\r\n');
}

/** A wall-clock time in a named zone the file doesn't describe → the moment. Undefined if nobody knows the zone. */
function inZone(t, tz) {
  let f; try { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }); } catch { return undefined; }
  const wall = Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second); let at = wall;
  for (let i = 0; i < 2; i++) { const p = Object.fromEntries(f.formatToParts(new Date(at)).map((x) => [x.type, Number(x.value)])); at += wall - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, t.second); }
  return new Date(at);
}

/** → { name, events: [{ id, title, date, time | null, durationMin, allDay, where, busy }] } in order. */
async function readIcs(text, from, to) {
  if (!/^\uFEFF?\s*BEGIN:VCALENDAR/i.test(text)) throw new Error('That link doesn’t lead to a calendar.');
  const root = new ICAL.Component(ICAL.parse(slim(text.replace(/^\uFEFF/, ''), from, to))); const known = new Set(root.getAllSubcomponents('vtimezone').map((z) => z.getFirstPropertyValue('tzid')));
  const groups = new Map();
  for (const c of root.getAllSubcomponents('vevent')) { const uid = String(c.getFirstPropertyValue('uid') || Math.random()); if (!groups.has(uid)) groups.set(uid, []); groups.get(uid).push(c); }
  const out = []; let n = 0;
  const real = (t, prop) => { const tz = prop?.getParameter('tzid'); return tz && !known.has(tz) ? inZone(t, tz) || t.toJSDate() : t.toJSDate(); };
  const add = (ev, uid, start, end) => {
    if (String(ev.component.getFirstPropertyValue('status') || '').toUpperCase() === 'CANCELLED') return;
    const base = { title: String(ev.summary || 'Busy').trim().slice(0, 200) || 'Busy', where: String(ev.location || '').trim().slice(0, 200), busy: String(ev.component.getFirstPropertyValue('transp') || '').toUpperCase() !== 'TRANSPARENT' };
    const put = (date, more) => { if (date >= from && date <= to && out.length < MANY) out.push({ id: `${uid.slice(0, 120)}|${date}|${more.time || ''}`, date, ...more, ...base }); };
    if (start.isDate) { const a = start.toString().slice(0, 10); const last = end ? addDays(end.toString().slice(0, 10), -1) : a; if (!isDate(a)) return; for (let d = a < from ? from : a, i = 0; d <= (last < a ? a : last) && d <= to && i < 400; d = addDays(d, 1), i++) put(d, { time: null, durationMin: null, allDay: true }); return; }
    const p = ev.component.getFirstProperty('dtstart'); const a = real(start, p); const b = end ? real(end, ev.component.getFirstProperty('dtend') || p) : a; const last = keyOf(b); const hm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    for (let d = keyOf(a), i = 0; d <= last && i < 60; d = addDays(d, 1), i++) { // over midnight it's on both days
      const s = i ? 0 : a.getHours() * 60 + a.getMinutes(); const e = d === last ? b.getHours() * 60 + b.getMinutes() : 1440;
      if (i && e <= s) break; put(d, { time: i ? '00:00' : hm(a), durationMin: Math.max(0, e - s), allDay: false });
    }
  };
  for (const [uid, comps] of groups) {
    try {
      const main = comps.find((c) => !c.hasProperty('recurrence-id')); const changed = comps.filter((c) => c.hasProperty('recurrence-id'));
      if (!main) { for (const c of changed) { const e = new ICAL.Event(c); add(e, uid, e.startDate, e.endDate); } continue; }
      const ev = new ICAL.Event(main, { exceptions: changed });
      if (!ev.isRecurring()) { add(ev, uid, ev.startDate, ev.endDate); continue; }
      const it = ev.iterator(); let t; let i = 0; const seen = new Set();
      while ((t = it.next()) && i++ < STEPS) {
        if (i % 2000 === 0) await breathe();
        const day = t.toString().slice(0, 10); if (day > addDays(to, 40)) break; // a moved one can come from a little later
        if (daysBetween(day, from) > 60) continue;
        const o = ev.getOccurrenceDetails(t); const at = o.startDate.toString(); if (seen.has(at)) continue; seen.add(at);
        add(o.item, uid, o.startDate, o.endDate);
      }
    } catch { /* one event nobody can read doesn't hide the others */ }
    if (++n % 40 === 0) await breathe(); // the alarm lives in the same process
  }
  const name = /^X-WR-CALNAME[^:\n]*:(.*)$/im.exec(text)?.[1]?.trim().replace(/\\([,;\\])/g, '$1').slice(0, 60) || '';
  return { name, events: out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.time || '').localeCompare(b.time || '') || a.title.localeCompare(b.title))) };
}
module.exports = { readIcs, slim };
