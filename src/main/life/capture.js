// "gym every mon wed fri 7am", "pastilla mañana 8am": one line of English or Spanish (or both)
// becomes a plan, a repeating plan, a habit, a medicine draft or a list item. Fully offline.
//
// It works by taking pieces out of the line, most specific first: length, repetition, time, then
// the date (chrono-node reads those; it misreads several Spanish forms, so Spanish dates are put
// into English for it). What's left over is the title.
//
// Nothing is guessed silently. Every assumption lands in `unsure`, and the preview shows it.
const chrono = require('chrono-node');
const { addDays, weekday, keyOf, nextDate } = require('../../shared/recurrence.js');

const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, couple: 2,
  un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30, other: 2, second: 2 };
const N = `(\\d{1,3}|${Object.keys(NUM).filter((k) => !['other', 'second', 'couple'].includes(k)).join('|')})`;
const HOUR_WORD = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce';
const num = (s) => (s == null ? null : /^\d/.test(s) ? Number(s.replace(',', '.')) : NUM[s]);

const DAY_FULL = 'mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?|lunes|martes|miercoles|jueves|viernes|sabados?|domingos?';
const DAY_ANY = `${DAY_FULL}|mon|tues?|weds?|thurs?|thur?|fri|sat|sun|lun|mar|mie|jue|vie|sab|dom`;
const DAY_NO = [[/^(sun|dom)/, 0], [/^(mon|lun)/, 1], [/^(tue|mar)/, 2], [/^(wed|mie)/, 3], [/^(thu|jue)/, 4], [/^(fri|vie)/, 5], [/^(sat|sab)/, 6]];
const dayNo = (w) => DAY_NO.find(([re]) => re.test(w))[1];
const SEP = '(?:\\s*[,/&+]\\s*(?:and\\s+|y\\s+)?|\\s+(?:and|y|e)\\s+|\\s+)(?:los\\s+|el\\s+|on\\s+)?';
const DAY_LIST = `(?:${DAY_ANY})\\b(?:${SEP}(?:${DAY_ANY})\\b)*`;
const daysIn = (s) => [...s.matchAll(new RegExp(`\\b(?:${DAY_ANY})\\b`, 'g'))].map((m) => dayNo(m[0]));

const EN_DAY = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = { enero: 'january', febrero: 'february', marzo: 'march', abril: 'april', mayo: 'may', junio: 'june', julio: 'july', agosto: 'august', septiembre: 'september', setiembre: 'september', octubre: 'october', noviembre: 'november', diciembre: 'december' };

/** Same length as the input, without accents or capitals, so positions match the original. */
const fold = (s) => [...s].map((c) => { const f = c.normalize('NFD')[0].toLowerCase(); return f.length === c.length ? f : c; }).join('');
const hhmm = (h, m = 0) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

/** The line, with pieces taken out as they are understood. */
class Rest {
  constructor(text) { this.o = text; this.f = fold(text); }

  take(re) {
    const m = re.exec(this.f);
    if (!m) return null;
    this.cut(m.index, m[0].length);
    return m;
  }

  cut(at, len) { this.put(at, len, '\u0001'); } // a mark, so words on both sides don't join

  put(at, len, text) {
    this.o = `${this.o.slice(0, at)}${text}${this.o.slice(at + len)}`;
    this.f = `${this.f.slice(0, at)}${text}${this.f.slice(at + len)}`;
  }

  swap(re, text) { const m = re.exec(this.f); if (m) this.put(m.index, m[0].length, text); }
}

function takeDuration(r) {
  let m = r.take(new RegExp(`\\b(?:for|por|durante|during|de)?\\s*(?:(?:half an hour|media hora)|(?:an hour and a half|one and a half hours?|(?:una )?hora y media))\\b`));
  if (m) return /half an hour|media hora/.test(m[0]) ? 30 : 90;
  m = r.take(new RegExp(`(?<!\\b(?:in|en|dentro de|every|cada)\\s)(?:\\b(?:for|por|durante|de)\\s+)?\\b(${N.slice(1, -1)}|\\d+[.,]\\d+)\\s*-?\\s*(?:hours?|hrs?|horas?|h)\\b(?:\\s*(?:and|y)?\\s*(\\d{1,2})\\s*(?:minutes?|mins?|minutos?|m)?\\b)?`));
  if (m) {
    const h = num(m[1]);
    // "16h" and "8 h" after "at" are clock times, not lengths
    return { hours: h, minutes: Number(m[2] || 0), text: m[0] };
  }
  m = r.take(new RegExp(`(?<!\\b(?:in|en|dentro de|every|cada)\\s)(?:\\b(?:for|por|durante|de)\\s+)?\\b${N}\\s*-?\\s*(?:minutes?|mins?|minutos?|min)\\b`));
  return m ? num(m[1]) : null;
}

function takeRepeat(r, unsure) {
  let m;
  const EVERY = '(?:every|each|cada|todos los|todas las)';
  if ((m = r.take(new RegExp(`\\b(?:every|cada)\\s+${N}\\s*(?:hours?|hrs?|horas?|h)\\b`)))) return { rule: { freq: 'hours', every: num(m[1]) } };
  if ((m = r.take(new RegExp(`\\b(?:${N}|(once|twice|thrice))\\s*(?:x|times?|veces|vez)?\\s*(?:/|(?:a|per|each|every|por|a la|cada|en la)\\s+)(?:week|semana)\\b`)))) {
    const n = m[2] ? { once: 1, twice: 2, thrice: 3 }[m[2]] : num(m[1]);
    if (n >= 1 && n <= 7) return { rule: { freq: 'times', times: n } };
  }
  if (r.take(/\b(?:(?:every|on|each)\s+)?(?:weekdays?|work ?days?|week days)\b|\b(?:de\s+|every\s+)?(?:lunes a viernes|(?:monday|mon)\s*(?:-|to|through|thru|till)\s*(?:friday|fri))\b|\bentre semana\b|\b(?:cada|todos los) dias? (?:laborable|habil)(?:es)?\b/)) return { rule: { freq: 'weekly', every: 1, days: [1, 2, 3, 4, 5] } };
  // mon-thu / monday to thursday / de lunes a jueves
  if ((m = r.take(new RegExp(`\\b(?:(every|each|cada|todos los|weekly)\\s+)?(?:de\\s+|from\\s+)?(${DAY_ANY})\\s*(?:-|–|to|through|thru|till|a)\\s*(${DAY_ANY})\\b`)))) {
    const a = dayNo(m[2]); const b = dayNo(m[3]); const days = [];
    for (let d = a; days.push(d) < 7 && d !== b;) d = (d + 1) % 7;
    if (!m[1]) unsure.push('Every week on these days?');
    return { rule: { freq: 'weekly', every: 1, days } };
  }
  if (r.take(/\b(?:every|on|each)\s+weekends?\b|\b(?:on\s+)?weekends\b|\b(?:(?:cada|todos los|los)\s+)?fin(?:es)? de semana\b(?<=(?:cada|todos los|los|fines).*)/)) return { rule: { freq: 'weekly', every: 1, days: [0, 6] } };
  if (r.take(/\b(?:every other day|every second day|un dia si y (?:otro|uno) no|dia por medio|dia de por medio)\b/)) return { rule: { freq: 'daily', every: 2 } };

  // every 2 weeks on tuesday / cada dos semanas los martes / every other friday
  if ((m = r.take(new RegExp(`\\b(?:every|cada)\\s+(?:${N}|(other|second))\\s+(?:weeks?|semanas?)\\b(?:\\s+(?:on|los|el)?\\s*(${DAY_LIST}))?`)))) {
    const days = m[3] ? daysIn(m[3]) : null;
    return { rule: { freq: 'weekly', every: m[2] ? 2 : num(m[1]), ...(days && { days }) } };
  }
  if ((m = r.take(new RegExp(`\\b(?:every (?:other|second)|cada dos)\\s+(${DAY_LIST})`)))) return { rule: { freq: 'weekly', every: 2, days: daysIn(m[1]) } };
  if (r.take(/\bcada (?:quince|15) dias\b|\bquincenal(?:mente)?\b|\bfortnightly\b|\bbiweekly\b/)) {
    unsure.push('Every two weeks?');
    return { rule: { freq: 'weekly', every: 2 } };
  }
  if ((m = r.take(new RegExp(`\\b(?:every|cada)\\s+${N}\\s+(?:days?|dias?)\\b`)))) return { rule: { freq: 'daily', every: num(m[1]) } };
  if ((m = r.take(new RegExp(`\\b(?:every|cada)\\s+${N}\\s+(?:months?|meses)\\b`)))) return { rule: { freq: 'monthly', every: num(m[1]) } };

  // the 5th of every month / el 5 de cada mes / every month on the 5th
  if ((m = r.take(/\b(?:on\s+|el\s+)?(?:the\s+|dia\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+(?:every|each) month|de (?:cada mes|todos los meses))\b/))
    || (m = r.take(/\b(?:every month|monthly|cada mes|todos los meses)\s+(?:on\s+|el\s+)(?:the\s+|dia\s+)?(\d{1,2})(?:st|nd|rd|th)?\b/))) {
    if (+m[1] >= 1 && +m[1] <= 31) return { rule: { freq: 'monthly', every: 1 }, monthDay: +m[1] };
  }

  // every monday and thursday / los martes y jueves / mondays
  if ((m = r.take(new RegExp(`\\b(?:on\\s+)?(?:${EVERY}|los)\\s+(${DAY_LIST})`)))) return { rule: { freq: 'weekly', every: 1, days: daysIn(m[1]) } };
  if ((m = r.take(new RegExp(`\\b(?:on\\s+)?((?:mon|tues|wednes|thurs|fri|satur|sun)days|sabados|domingos)\\b(?:${SEP}(?:${DAY_ANY})\\b)*`)))) return { rule: { freq: 'weekly', every: 1, days: daysIn(m[0]) } };
  // "mon wed fri" with nothing else: a list of days nearly always means every week, but ask
  if ((m = new RegExp(`\\b(?:on\\s+|el\\s+)?(${DAY_ANY})\\b(?:${SEP}(?:${DAY_ANY})\\b)+`).exec(r.f)) && !/\b(?:with|con)\s+$/.test(r.f.slice(0, m.index))) { // "with Mar fri 1pm": a name
    r.cut(m.index, m[0].length);
    const days = daysIn(m[0]);
    if (new Set(days).size > 1) { unsure.push('Every week on these days?'); return { rule: { freq: 'weekly', every: 1, days } }; }
  }

  if ((m = r.take(/\b(?:every|each|cada|todas las)\s+(mornings?|nights?|evenings?|afternoons?|mananas?|tardes?|noches?)\b|\bnightly\b/))) return { rule: { freq: 'daily', every: 1 }, part: m[1] || 'night' };
  if (r.take(/\b(?:every ?day|each day|daily|todos los dias|cada dia|a diario|diario|diariamente)\b/)) return { rule: { freq: 'daily', every: 1 } };
  if (r.take(/\b(?:every week|weekly|cada semana|todas las semanas|semanalmente|semanal)\b/)) return { rule: { freq: 'weekly', every: 1 } };
  if (r.take(/\b(?:every month|monthly|cada mes|todos los meses|mensualmente|mensual)\b/)) return { rule: { freq: 'monthly', every: 1 } };
  if (r.take(/\b(?:every year|yearly|annually|cada ano|todos los anos|anualmente|anual)\b/)) return { rule: { freq: 'yearly', every: 1 } };
  return null;
}

const PART = [
  [/^(morning|manana|madrugada|early)/, 'am'], [/^(afternoon|tarde)/, 'pm'], [/^(evening|night|noche|tonight)/, 'night'],
];
const partOf = (w) => PART.find(([re]) => re.test(w))?.[1] || null;
const PART_TIME = { am: '09:00', pm: '15:00', night: '20:00' };

/** An hour as said, plus what we know about the part of the day → 24-hour, and whether it's sure. */
function resolveHour(h, half, part, written) {
  if (h > 24) return null;
  if (half === 'am') return { h: h === 12 ? 0 : h, sure: h <= 12 };
  if (half === 'pm') return { h: h < 12 ? h + 12 : h, sure: true };
  if (h === 24) return { h: 0, sure: true };
  if (h === 0 || h >= 13 || /^0\d/.test(written)) return { h, sure: true };
  if (part === 'am') return { h: h === 12 ? 12 : h, sure: true };
  if (part === 'pm') return { h: h === 12 ? 12 : h + 12, sure: true };
  if (part === 'night') return h === 12 ? { h: 0, sure: false } : h < 5 ? { h, sure: false } : { h: h + 12, sure: true };
  return { h: h < 7 ? h + 12 : h, sure: false }; // 1–6 is usually the afternoon, 7–12 is taken as said
}

const MER = '(a\\.?\\s?m\\.?|p\\.?\\s?m\\.?)(?![a-z])';
const OF_DAY = '(?:\\s*(?:(?:de|por|en) la|in the|at|this)\\s+(manana|madrugada|tarde|noche|morning|afternoon|evening|night)\\b)';

function takeTimes(r, part, unsure, { many = false } = {}) {
  const found = [];
  const push = (h, min, half, p, written) => {
    const x = resolveHour(h, half && half[0] + 'm', p || part, written);
    if (!x || min > 59) return;
    if (!x.sure) unsure.push(`${hhmm(x.h, min)}, or ${hhmm((x.h + 12) % 24, min)}?`);
    found.push(hhmm(x.h, min));
  };
  let m;

  // from 3 to 5pm / de 3 a 5 de la tarde / 9:00-10:30
  // "8am and 8pm" is two times; "between 8 and 9" is one stretch
  const range = many ? null : r.take(new RegExp(`\\b(?:from\\s+|de\\s+|entre las\\s+|between\\s+)?(?:las\\s+)?(\\d{1,2})(?::(\\d\\d))?\\s*(?:${MER})?\\s*(?:-|–|to|until|till|a las|a|(?<=(?:between|entre las)\\s.{1,12})(?:and|y las|y))\\s*(\\d{1,2})(?::(\\d\\d))?\\s*(?:${MER}|${OF_DAY}|h\\b|(?<=:\\d\\d))`));
  if (range) {
    const [, h1, m1, a1, h2, m2, a2, p2] = range;
    const p = p2 ? partOf(p2) : part;
    const end = resolveHour(+h2, a2 && `${a2[0]}m`, p, h2);
    let start = resolveHour(+h1, a1 ? `${a1[0]}m` : null, a1 ? null : p, h1);
    if (end && start) {
      if (!a1 && a2) { // "3 to 5pm": both afternoon, unless that would run backwards ("11 to 1pm")
        const same = resolveHour(+h1, `${a2[0]}m`, null, h1);
        start = { h: same.h * 60 + +(m1 || 0) < end.h * 60 + +(m2 || 0) ? same.h : +h1 % 24, sure: true };
      }
      if (!start.sure || !end.sure) unsure.push(`${hhmm(start.h, +(m1 || 0))} to ${hhmm(end.h, +(m2 || 0))}?`);
      const mins = (end.h * 60 + +(m2 || 0)) - (start.h * 60 + +(m1 || 0));
      return { times: [hhmm(start.h, +(m1 || 0))], duration: mins > 0 ? mins : mins + 1440 };
    }
  }

  const AT = '(?:\\b(?:at|by|around|a las?|para las?|sobre las?|hacia las?)\\s+|@\\s*)';
  for (let i = 0; i < 6; i++) {
    if ((m = r.take(new RegExp(`${AT}?\\b(half|quarter) (past|to) (\\d{1,2}|${HOUR_WORD})\\b(?:\\s*${MER}|${OF_DAY})?`)))) {
      const add = m[1] === 'half' ? 30 : m[2] === 'past' ? 15 : -15;
      const t = num(m[3]) * 60 + add;
      push(Math.floor(t / 60), t % 60, m[4], m[5] && partOf(m[5]), m[3]);
    } else if ((m = r.take(new RegExp(`${AT}(\\d{1,2}|${HOUR_WORD})\\s+(y media|y cuarto|menos cuarto|y (?:\\d{1,2}|cinco|diez|veinte)(?!\\s*(?:de la|am|pm|h\\b)?\\s*(?:pastillas|mg)))\\b(?:\\s*${MER}|${OF_DAY})?`)))) {
      const add = { 'y media': 30, 'y cuarto': 15, 'menos cuarto': -15 }[m[2]] ?? num(m[2].slice(2));
      const t = num(m[1]) * 60 + add;
      push(Math.floor(t / 60), t % 60, m[3], m[4] && partOf(m[4]), m[1]);
    } else if ((m = r.take(new RegExp(`${AT}?(?<![\\d.,/-])\\b(\\d{1,2})(?::|\\.|h)(\\d\\d)(?!\\d)(?:\\s*h(?:rs)?\\b)?(?:\\s*${MER}|${OF_DAY})?`)))) {
      push(+m[1], +m[2], m[3], m[4] && partOf(m[4]), m[1]);
    } else if ((m = r.take(new RegExp(`${AT}?(?<![\\d.,/:-])\\b(\\d{1,2})\\s*${MER}`)))) {
      push(+m[1], 0, m[2], null, m[1]);
    } else if ((m = r.take(new RegExp(`${AT}?(?<![\\d.,/:-])\\b(\\d{1,2}|${HOUR_WORD})(?:\\s+en punto|\\s*o'?clock)?${OF_DAY}`)))) {
      push(num(m[1]), 0, null, partOf(m[2]), m[1]);
    } else if ((m = r.take(new RegExp(`${AT}?(?<![\\d.,/:-])\\b(\\d{1,2}|${HOUR_WORD})(?:\\s+en punto\\b|\\s*o'?clock\\b)`)))) {
      push(num(m[1]), 0, null, null, m[1]);
    } else if ((m = r.take(new RegExp(`${AT}(\\d{1,2}|${HOUR_WORD})\\b(?:\\s*h(?:rs|oras)?\\b)?(?![:/]|\\s*(?:mg|ml|percent|%))`)))) {
      push(num(m[1]), 0, null, null, m[1]);
    } else if ((m = r.take(/(?:\b(?:at|al?|por)\s+)?\b(noon|midday|midnight|mediodia|medianoche)\b/))) {
      found.push(/midn|mediano/.test(m[1]) ? '00:00' : '12:00');
    } else if (many && found.length && (m = r.take(/\u0001\s*(?:,|and|y)\s*(\d{1,2})\b(?!\s*(?:mg|ml|tab|pill|past|caps|days|dias))/))) {
      push(+m[1], 0, null, null, m[1]);
    } else break;
  }
  return { times: found, duration: null };
}

const LONG = 'A plan is on one day, so this is only the first. Add the other days yourself?';
// name, day, and whether the word is also said without meaning the day ("christmas presents")
const FEASTS = [["new year['’]?s? eve|nochevieja|noche vieja|fin de ano", 'December 31'], ["new year['’]?s? day|ano nuevo", 'January 1', true], ['christmas eve|nochebuena|noche buena', 'December 24'], ['christmas day', 'December 25'], ['christmas|xmas|navidad', 'December 25', true], ["valentine['’]?s? day|san valentin", 'February 14', true], ['halloween', 'October 31', true]];

/** The date, as "YYYY-MM-DD". Spanish is found here and handed to chrono in English. */
function takeDate(r, now, { hasTime, unsure, ending = false }) {
  const today = keyOf(now);
  const read = (en) => { const d = chrono.en.casual.parseDate(en, now, { forwardDate: true }); return d ? keyOf(d) : null; };
  let m;
  if ((m = r.take(new RegExp(`\\b(?:in|en|dentro de)\\s+${N}\\s+(days?|dias?|weeks?|semanas?|months?|mes(?:es)?)\\b`)))) {
    const n = num(m[1]);
    if (/^(mon|mes)/.test(m[2])) return read(`in ${n} months`);
    return addDays(today, n * (/^(w|s)/.test(m[2]) ? 7 : 1));
  }
  if (r.take(/\bpasado manana\b|\bthe day after tomorrow\b|\bday after tomorrow\b/)) return addDays(today, 2);
  if (r.take(/\bmanana\b|\b(?:tomorrow|tmrw|tmr|tomorow)\b/)) return addDays(today, 1);
  if (r.take(/\b(?:hoy|today)\b/)) return today;
  // new year's eve / christmas day / nochebuena: with a time, or said last; "buy christmas presents" isn't a date
  for (const [re, md, words] of FEASTS) {
    const x = new RegExp(`(?:\\b(on|by|for|en|el|para)\\s+)?\\b(?:${re})(?![a-z])`).exec(r.f); if (!x) continue;
    if (words && !hasTime && !x[1]) continue;
    const d = read(`${md}`); r.holiday = r.o.slice(x.index, x.index + x[0].length).replace(/^(?:on|by|for|en|el|para)\s+/i, ''); r.cut(x.index, x[0].length);
    if (!hasTime) unsure.push(`On ${md}?`);
    return d;
  }
  // del 20 al 24 de diciembre: several days
  if ((m = r.take(new RegExp(`\\b(?:del?|desde el)\\s+(\\d{1,2})\\s+(?:al?|hasta el)\\s+(\\d{1,2})\\s+de\\s+(${Object.keys(MONTHS).join('|')})\\b`)))) { unsure.push(LONG); return read(`${m[1]} ${MONTHS[m[3]]}`); }
  if ((m = r.take(new RegExp(`\\b(?:el\\s+|este\\s+|on\\s+)?(?:(?:el\\s+)?(?:proximo|siguiente|next)\\s+)(${DAY_FULL})\\b|\\b(?:el\\s+)?(${DAY_FULL})\\s+(?:que viene|proximo|siguiente)\\b`)))) {
    const d = nextWeekday(today, dayNo(m[1] || m[2]));
    unsure.push('This coming one, or the week after?');
    return d;
  }
  if ((m = r.take(/\b(?:la\s+)?(?:semana que viene|proxima semana)\b|\bnext week\b/))) { unsure.push('Which day next week?'); return addDays(nextWeekday(today, 1), 0); }
  if ((m = r.take(new RegExp(`\\b(?:el\\s+|on\\s+)?(?:(?:${DAY_FULL})\\s*,?\\s+)?(?:el\\s+)?(?:dia\\s+)?(\\d{1,2}|primero)\\s+(?:de\\s+)?(${Object.keys(MONTHS).join('|')})\\b(?:\\s+(?:de|del)?\\s*(\\d{4}))?`)))) return read(`${m[1] === 'primero' ? 1 : m[1]} ${MONTHS[m[2]]}${m[3] ? ` ${m[3]}` : ''}`);
  if ((m = r.take(/\b(?:el\s+)(?:dia\s+)?(\d{1,2})\b(?!\s*(?:de\s+)?[a-z]*(?:pastilla|mg))|\bon the (\d{1,2})(?:st|nd|rd|th)?\b|\bthe (\d{1,2})(?:st|nd|rd|th)\b/))) return monthDayFrom(today, +(m[1] || m[2] || m[3]));
  if ((m = r.take(new RegExp(`\\b(?:(?:antes\\s+)?del\\s+|(?:el\\s+|este\\s+)?)(lunes|martes|miercoles|jueves|viernes|sabado|domingo)\\b(?:\\s+(\\d{1,2})\\b(?!:))?`)))) {
    const day = nextWeekday(today, dayNo(m[1]));
    if (!m[2]) { r.sameDay = weekday(today) === dayNo(m[1]); return r.sameDay ? today : day; }
    const said = monthDayFrom(today, +m[2]); // "jueves 11"
    if (said && weekday(said) === dayNo(m[1])) return said;
    unsure.push(`Is ${m[2]} the day or the time?`);
    return day;
  }
  if ((m = r.take(/\b(\d{4})-(\d\d)-(\d\d)\b/))) return m[0];
  if ((m = r.take(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))) {
    const a = +m[1]; const b = +m[2];
    const [d, mo] = b > 12 ? [b, a] : [a, b]; // day first, as in Costa Rica and most of the world
    if (mo > 12 || d > 31 || !d || !mo) return null;
    if (a <= 12 && b <= 12 && a !== b) unsure.push(`${d}/${mo} read as day/month`);
    return read(`${mo}/${d}${m[3] ? `/${m[3].length === 2 ? `20${m[3]}` : m[3]}` : ''}`);
  }

  // English, straight from chrono. Short words that are also ordinary words need a hint.
  // "date night sat": the night belongs to the date, not to Saturday, so chrono doesn't get to see it
  const seen = r.f.replace(new RegExp(`\\b(morning|afternoon|evening|night)(?=\\s+(?:${DAY_ANY})\\b)`, 'g'), (w) => 'x'.repeat(w.length));
  for (const hit of chrono.en.casual.parse(seen, now, { forwardDate: true })) {
    const t = hit.text;
    if (new RegExp(`^${N}\\s*(?:days?|weeks?|months?|years?|hours?|minutes?)$`).test(t.trim())) continue; // "take 2 days off": a length
    const before = /\b(on|this|next|by|in|until)\s*$/.exec(r.f.slice(0, hit.index));
    const atEnd = !r.f.slice(hit.index + t.length).replace(/[\u0001\s.!]/g, '');
    if (/^(sat|sun|mon|wed|mar|may|march|second|now|august)$/.test(t.trim()) && !(before || atEnd || hasTime)) continue;
    if (/^(sat|sun|mar)$/.test(t.trim()) && /\b(the|with|con)\s*$/.test(r.f.slice(0, hit.index))) continue; // the sun, with Mar
    if (/^(may|march|mar|august|now|second)$/.test(t.trim()) && !before && !ending) continue;
    if (!/[a-z]/.test(t) && !/\//.test(t)) continue; // a bare number isn't a date
    if (!hit.start.isCertain('day') && !hit.start.isCertain('weekday') && !hit.start.isCertain('month')) continue;
    const from = before && before[1] !== 'until' ? before.index : hit.index;
    // "dinner fri 19", when Friday isn't the 19th: the number is left, and read as the hour
    const loose = new RegExp(`^(?:${DAY_ANY})\\s+(\\d{1,2})$`).exec(t); const size = loose && Number(keyOf(hit.start.date()).slice(8)) !== +loose[1] ? t.length - loose[1].length : t.length;
    r.cut(from, hit.index + size - from);
    if (hit.end && keyOf(hit.end.date()) !== keyOf(hit.start.date())) unsure.push(LONG);
    if (ending && !hit.start.isCertain('day') && !hit.start.isCertain('weekday')) unsure.push(`Until ${new Date(hit.start.date()).toLocaleDateString('en', { day: 'numeric', month: 'long' })}?`);
    r.sameDay = hit.start.isCertain('weekday') && !hit.start.isCertain('day') && !/this|today/.test(before?.[1] || t) && keyOf(hit.start.date()) === today;
    return keyOf(hit.start.date());
  }
  return null;
}
const nextWeekday = (today, d) => addDays(today, ((d - weekday(today) + 6) % 7) + 1);
function monthDayFrom(today, d) {
  if (d < 1 || d > 31) return null;
  return nextDate({ freq: 'monthly', every: 1 }, `2000-01-${String(d).padStart(2, '0')}`, today);
}

const MED = /\b(pills?|tablets?|capsules?|medicines?|medication|meds|antibiotics?|inhaler|insulin|vitamins?|pastillas?|tabletas?|capsulas?|medicinas?|medicamentos?|antibioticos?|inhalador|insulina|vitaminas?|jarabe|gotas)\b|\b\d+(?:[.,]\d+)?\s?(?:mg|mcg|iu|ui)\b/;
const ERRAND = /\b(buy|order|get|pick up|refill|collect|return|ask|research|comprar|pedir|recoger|buscar|preguntar|llamar|call|pharmacy|farmacia|doctor|appointment|cita)\b/;
const EDGE_START = /^(?:[\s,.;:\-–\u0001]|(?:and|y|to|a|on|el|los|at|by|que)\b(?=\s*\u0001)|(?:and|y|to|que)\b\s)+/i;
const EDGE_END = /(?:[\s,.;:\-–\u0001]|\b(?:and|y|at|on|by|for|in|from|the|a las|a la|a|el|la|los|las|de|en|por|para|para el|del|starting|from|desde|until|till|hasta))+$/i;

function tidy(o) {
  let s = o.replace(/^\s*(?:please\s+)?(?:remind me (?:to|about)|remember to|recu[eé]rdame|recordarme|acordarme de|recordar)\s+(?:que\s+)?/i, '');
  s = s.replace(EDGE_START, '');
  // connectors left hanging next to something that was taken out
  s = s.replace(/\b(?:at|on|by|for|from|a las|a la|el|los|de|en|por|para|starting|desde|and|y)\s*\u0001/gi, '\u0001');
  s = s.replace(EDGE_END, '').replace(/\s*\u0001\s*/g, ' ').replace(/\s+([,.;])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  return s ? s[0].toUpperCase() + s.slice(1) : '';
}

/**
 * @returns {{ kind: 'plan'|'repeat'|'habit'|'medicine'|'list', title, date, time, durationMin, rule, until, unsure: string[], medicine?, raw }}
 */
function parseLine(text, { now = new Date() } = {}) {
  const raw = String(text || '').normalize('NFC').replace(/[\u0000-\u001f]+/g, ' ').replace(/^\s*(?:[-*•]|\[ ?\])\s+/, '').trim().slice(0, 500);
  const unsure = [];
  const r = new Rest(raw);
  const today = keyOf(now);
  const isMed = MED.test(r.f) && !ERRAND.test(r.f);
  let date = null; let until = null; let times = []; let m;

  // in 20 minutes / en 2 horas: an exact moment
  if ((m = r.take(new RegExp(`\\b(?:in|en|dentro de)\\s+(?:(half an hour|media hora)|${N}\\s*(minutes?|mins?|minutos?|hours?|hrs?|horas?|h))\\b`)))) {
    const mins = m[1] ? 30 : num(m[2]) * (/^h/.test(m[3]) ? 60 : 1);
    const at = new Date(now.getTime() + mins * 60000);
    date = keyOf(at);
    times = [hhmm(at.getHours(), at.getMinutes())];
  }

  const med = isMed ? takeMedicine(r) : null;
  const repeat = takeRepeat(r, unsure);

  // a course: "for 7 days", "por 10 días"; an end: "until June 5", "hasta el 5 de junio"
  let course = null;
  if ((repeat || isMed) && (m = r.take(new RegExp(`\\b(?:for|por|durante)\\s+(?:the next\\s+|los proximos\\s+)?${N}\\s+(days?|dias?|weeks?|semanas?)\\b`)))) course = num(m[1]) * (/^(w|s)/.test(m[2]) ? 7 : 1);
  if ((m = /\b(?:until|till|hasta)\b\s*(.*)$/.exec(r.f)) && repeat) {
    const tail = new Rest(r.o.slice(m.index + m[0].length - m[1].length));
    const d = takeDate(tail, now, { hasTime: true, unsure, ending: true });
    if (d) { until = d; r.o = `${r.o.slice(0, m.index)}\u0001${tail.o}`; r.f = `${r.f.slice(0, m.index)}\u0001${tail.f}`; } else unsure.push('Until when?');
  } else if (m && /[a-z\d]/.test(m[1])) unsure.push('Does it last until then? A plan is on one day.');

  // every day except sunday / todos los días menos el domingo
  if (repeat && (m = r.take(new RegExp(`\\b(?:except|but not|but|excepto|menos|salvo)\\s+(?:for\\s+|on\\s+|los\\s+|el\\s+)?(${DAY_LIST})`)))) {
    const off = daysIn(m[1]); const { rule } = repeat;
    if ((rule.freq === 'daily' || rule.freq === 'weekly') && rule.every === 1) repeat.rule = { freq: 'weekly', every: 1, days: (rule.days || [0, 1, 2, 3, 4, 5, 6]).filter((d) => !off.includes(d)) }; else unsure.push(`Not on ${off.map((d) => EN_DAY[d]).join(' or ')}? Set the days yourself.`);
  } else if (repeat && (m = /\b(?:except|excepto|salvo)\b.*$/.exec(r.f))) unsure.push(`Forty can’t leave this out: ${r.o.slice(m.index).replace(/\u0001/g, '').trim()}.`);

  // noon in a stretch: "noon to 1pm", "11 to noon"; and times without a colon: "530pm", "at 1730"
  r.swap(/\bnoon\b(?=\s*(?:-|–|to|until|till)\s*\d)/, '12pm'); r.swap(/(?<=\b\d{1,2}\s*(?:-|–|to|until|till)\s*)noon\b/, '12pm');
  if ((m = /\b(1[0-2]|0?[1-9])([0-5]\d)(?=\s*[ap]\.?m\b)/.exec(r.f)) || (m = /(?<=\bat\s+)([01]\d|2[0-3])([0-5]\d)\b(?!\s*(?:mg|ml|%|\/))/.exec(r.f))) r.put(m.index, m[0].length, `${m[1]}:${m[2]}`);

  let duration = null;
  const len = takeDuration(r);
  if (len && typeof len === 'object') {
    const clock = !/for|por|durante|de|hour|hora/.test(len.text) && Number.isInteger(len.hours) && len.hours >= 5 && len.hours <= 24 && /^\s*\d{1,2}\s*h/.test(len.text);
    if (clock) times.push(hhmm(len.hours % 24, len.minutes)); // "cena 20h"
    else duration = Math.round(len.hours * 60 + len.minutes);
  } else if (len) duration = len;

  // the part of the day, said on its own: "tomorrow morning", "esta noche"
  let part = repeat?.part ? partOf(repeat.part) : null;
  const tonight = r.take(/\b(?:tonight|esta noche|hoy (?:por|en) la noche)\b/);
  if (tonight) { part = 'night'; date ??= today; }
  let t = times.length ? { times, duration: null } : takeTimes(r, part, unsure, { many: isMed });
  if (!t.times.length || unsure.some((u) => / or /.test(u))) {
    const p = r.take(/\b(?:(?:por|en|de) la|this|in the|esta)\s+(manana|madrugada|tarde|noche|morning|afternoon|evening)\b|\b(?<=(?:tomorrow|day|yesterday|\u0001|\b(?:mon|tues?|weds?|thurs?|thur?|fri|sat|sun))\s*)(morning|afternoon|evening|night)\b/);
    if (p) {
      part = partOf(p[1] || p[2]);
      if (/^(this|esta)/.test(p[0])) date ??= today;
      if (t.times.length) { // it settles an open hour: "at 8 tomorrow evening"
        const at = unsure.findIndex((u) => / or /.test(u));
        if (at >= 0) {
          unsure.splice(at, 1);
          const h = +t.times[0].slice(0, 2);
          t.times[0] = hhmm(resolveHour(h % 12 || 12, null, part, 'x').h, +t.times[0].slice(3));
        }
      }
    }
  }
  if (t.duration) duration = t.duration;
  times = t.times;

  date ??= takeDate(r, now, { hasTime: times.length > 0 || Boolean(part), unsure });
  // what's left right after the day: "fri 7", "tomorrow 9-10". Probably the time, so it's filled in and asked about
  if (date && !times.length && !part && !med) {
    const late = /\b(dinner|supper|drinks|movie|party|cena|cenar|cine|fiesta)\b/.test(r.f) ? 'night' : null;
    const x = /(?:^|\u0001|\s)(\d{1,2})(?::(\d\d))?\s*[-–]\s*(\d{1,2})(?::(\d\d))?(?=\s*(?:$|\u0001))/.exec(r.f); const one = /\u0001\s*(\d{1,2})(?=\s*(?:$|\u0001))/.exec(r.f);
    const from = x && +x[1] < 24 && +x[3] <= 24 && !/(?:pages?|chapters?|units?|paginas?|capitulos?|rooms?|no\.?)\s*$/.test(r.f.slice(0, x.index + 1)) ? resolveHour(+x[1], null, late, x[1]) : null;
    if (from) {
      const a = from.h * 60 + +(x[2] || 0); let b = (+x[3] % 24) * 60 + +(x[4] || 0); while (b <= a) b += 720;
      times = [hhmm(from.h, +(x[2] || 0))]; duration ??= b - a; unsure.push(`${times[0]} to ${hhmm(Math.floor(b / 60) % 24, b % 60)}?`); r.cut(x.index, x[0].length);
    } else if (one && +one[1] > 0 && +one[1] < 24) { const at = resolveHour(+one[1], null, late, one[1]); times = [hhmm(at.h)]; unsure.push(`At ${times[0]}${at.sure ? '' : `, or ${hhmm((at.h + 12) % 24)}`}?`); r.cut(one.index, one[0].length); }
  }
  const said = times.length > 0;
  if (!times.length && !med && part) { times = [PART_TIME[part]]; unsure.push(`Around ${PART_TIME[part]}?`); }
  if (times.length > 1 && !isMed) unsure.push(`More than one time: ${times.join(', ')}`);

  let title = tidy(r.o); if (!title && r.holiday) title = r.holiday[0].toUpperCase() + r.holiday.slice(1);
  let rule = repeat?.rule || null;
  const nowTime = hhmm(now.getHours(), now.getMinutes());
  if (repeat?.monthDay) date ??= monthDayFrom(today, repeat.monthDay);
  if (rule?.freq === 'weekly' && !rule.days && date) rule = { ...rule, days: [weekday(date)] };
  if (rule?.freq === 'weekly' && rule.days) rule = { ...rule, days: [...new Set(rule.days)].sort((a, b) => a - b) };

  const base = { title, date, time: times[0] || null, durationMin: duration, rule, until, unsure, raw };

  if (isMed) {
    if (!med.name) med.name = title;
    if (!med.name) unsure.push('Which medicine?');
    if (!times.length && rule?.freq !== 'hours') unsure.push('At what time?');
    const start = date || today;
    return { ...base, kind: 'medicine', title: med.name, date: start, until: until || (course ? addDays(start, course - 1) : null), medicine: { ...med, times: [...new Set(times)].sort() } };
  }
  if (rule?.freq === 'hours') {
    unsure.push('Only medicines can repeat by the hour');
    return { ...base, kind: 'list', rule: null, title: title || raw };
  }
  if (rule) {
    if (rule.freq === 'times') return { ...base, kind: 'habit', date: null };
    // the first one is the next matching day; "every other" counts from there
    const start = nextDate(rule.freq === 'weekly' ? (rule.days ? { ...rule, every: 1 } : null) : rule, date || today, date || today) || today;
    // later today counts; a time that has passed starts with the next one
    const first = !date && start === today && base.time && base.time <= nowTime ? nextDate(rule.freq === 'weekly' && rule.days ? { ...rule, every: 1 } : rule, today, addDays(today, 1)) : start;
    if (rule.freq === 'weekly' && !rule.days) { rule.days = [weekday(first)]; unsure.push('On which day?'); }
    const end = until || (course ? addDays(first, course - 1) : null);
    if (!title) unsure.push('What is it?');
    if (!said && duration && rule.every === 1 && !['monthly', 'yearly'].includes(rule.freq)) return { ...base, rule, kind: 'habit', title: `${title} · ${duration} min`, date: first, until: end };
    return said || ['monthly', 'yearly'].includes(rule.freq) || rule.every > 1 ? { ...base, rule, kind: 'repeat', date: first, until: end } : { ...base, rule, kind: 'habit', date: first, until: end };
  }
  if (r.sameDay && date === today) { // "thursday 6pm", said on a Thursday
    if (base.time && base.time <= nowTime) base.date = addDays(today, 7); else unsure.push('Today, or in a week?');
  }
  if (base.time && !date) {
    base.date = base.time > nowTime ? today : addDays(today, 1);
    if (base.time <= nowTime) unsure.push('Tomorrow, because that time has passed today');
  }
  if (base.date || base.time) {
    if (new RegExp(`\\b(?:${DAY_FULL}|fri|thu|thurs?|tues?|weds?)\\b`).test(fold(title)) && !unsure.length) unsure.push('Is this the right day?');
    if (base.date < today) unsure.push('This date is in the past');
    if (!title) unsure.push('What is it?');
    return { ...base, kind: 'plan' };
  }
  return { ...base, kind: 'list', title: title || raw, durationMin: null };
}

/** Strength, amount and instructions; the name is whatever is left. A draft only, always confirmed by hand. */
function takeMedicine(r) {
  const out = { name: '', strength: null, amount: null, instructions: null };
  let m;
  const UNIT = 'tablets?|pills?|capsules?|caps?|drops?|puffs?|units?|ml|pastillas?|tabletas?|capsulas?|gotas|unidades|cucharadas?';
  if ((m = /\b\d+(?:[.,]\d+)?\s?(?:mg|mcg|g|iu|ui|%)(?![a-z])/.exec(r.f))) { out.strength = r.o.slice(m.index, m.index + m[0].length); r.cut(m.index, m[0].length); }
  if ((m = new RegExp(`\\b(\\d+(?:[.,/]\\d+)?|half|media|medio|one|two|three|una?|dos|tres)\\s+(?:an?\\s+)?(${UNIT})\\b(?:\\s+(?:of|de)\\b)?`).exec(r.f))) {
    out.amount = r.o.slice(m.index, m.index + m[0].length).replace(/\s+(?:of|de)$/i, '');
    r.cut(m.index, m[0].length);
  }
  if ((m = /\b(?:with|con|after|before|despues de|antes de)\s+(?:food|meals?|breakfast|lunch|dinner|bed|water|comidas?|la comida|el desayuno|desayuno|almuerzo|cena|la cena|dormir|agua|leche)\b|\ben ayunas\b|\bon an empty stomach\b/.exec(r.f))) {
    out.instructions = r.o.slice(m.index, m.index + m[0].length);
    r.cut(m.index, m[0].length);
  }
  r.take(/^\s*(?:take|tomar(?:me|se)?|tomo|have)\s+(?:(?:my|the|mis?|las?|los?|el)\s+)?/);
  // "pastilla de la presión" keeps its name; a bare "pill" isn't one
  r.take(/\b(?:the |my |la |mi )?(?:pastillas?|pills?|medicinas?|medicines?|medication|meds|medicamentos?|tablets?|tabletas?|capsules?|capsulas?)\b(?:\s+(?:de|for|para)\b(?=\s+[a-z]))?(?!\s+\u0001?$)/);
  return out;
}

/** The brain dump: one thought per line. */
const parseDump = (text, opts) => String(text || '').split(/\r?\n/).filter((l) => l.trim()).slice(0, 200).map((l) => parseLine(l, opts));

module.exports = { parseLine, parseDump };
