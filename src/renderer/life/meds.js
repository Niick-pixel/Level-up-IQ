// Meds: what you take and when, today's doses, the full history, and proof that the alarm works.
import { h, fill, toast, plural } from '../ui/dom.js';
import { sheet } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { describeRule } from '../../shared/recurrence.js';
import { phoneRow } from './phone.js';
import { medStrip, dayAnd, clock, reason, reasonText, REASONS, askDose, logTaken, noUnit } from './med-strip.js';

const api = window.api.meds;
const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
const HEX = { white: '#f4f4f2', cream: '#f0e3c0', yellow: '#f2cf4a', orange: '#ee9440', pink: '#f0a3bd', red: '#d8504d', purple: '#9b7be0', blue: '#5b9be6', green: '#62b878', brown: '#8f6547', grey: '#9a9ca6' };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const act = (fn) => async (e) => { const b = e?.currentTarget; if (b) b.disabled = true; try { return await fn(); } catch (err) { toast(reason(err), 7000); return undefined; } finally { if (b) b.disabled = false; } };

export function howOften(s) {
  const at = s.times?.length ? ` at ${s.times.join(', ')}` : '';
  switch (s.kind) {
    case 'daily': return `Every day${at}`;
    case 'weekdays': return `${describeRule({ freq: 'weekly', every: 1, days: s.days })}${at}`;
    case 'every_n_days': return `Every ${s.n} days${at}`;
    case 'every_n_hours': return `Every ${s.hours} hours, first dose at ${s.first}`;
    case 'cycle': return `${s.on} days on, ${s.off} days off${at}`;
    default: return s.min_gap_min ? `When you need it, at least ${s.min_gap_min / 60} h apart` : 'When you need it';
  }
}

/** The form. Everything read from a typed line is only filled in here; you decide. */
function editMedicine(page, m, { unsure = [] } = {}) {
  const s = m?.schedule || {};
  const field = (label, control, hint) => h('label', { class: 'f' }, h('span', {}, label), control, hint ? h('small', { class: 'muted' }, hint) : null);
  const text = (value, attrs) => h('input', { type: 'text', value: value ?? '', autocomplete: 'off', ...attrs });
  const num = (value, attrs) => h('input', { type: 'number', value: value ?? '', ...attrs });
  const pick = (list, value) => h('select', {}, h('option', { value: '' }, 'Not set'), list.map((x) => h('option', { value: x, selected: x === value }, x[0].toUpperCase() + x.slice(1))));
  const f = {
    name: text(m?.name, { maxlength: 80, required: true, autofocus: true }), strength: text(m?.strength, { maxlength: 40, placeholder: '50 mg' }),
    amount: text(s.amount, { maxlength: 80, placeholder: '1 tablet' }), instructions: text(s.instructions, { maxlength: 120, placeholder: 'with food' }),
    colour: pick(page.colours, m?.colour), shape: pick(page.shapes, m?.shape), notes: h('textarea', { maxlength: 2000 }, m?.notes || ''),
    stock: num(m?.stockLeft, { min: 0, step: 'any' }), refill_at: num(m?.refill_at, { min: 0, step: 'any' }),
    valid_from: h('input', { type: 'date', value: s.valid_from || today() }), valid_to: h('input', { type: 'date', value: s.valid_to || '' }),
    n: num(s.n ?? 2, { min: 2, max: 90 }), hours: num(s.hours ?? 8, { min: 1, max: 72 }), first: h('input', { type: 'time', value: s.first || '08:00' }),
    on: num(s.on ?? 21, { min: 1, max: 90 }), off: num(s.off ?? 7, { min: 1, max: 90 }), gap: num(s.min_gap_min ? s.min_gap_min / 60 : '', { min: 0.5, max: 168, step: 0.5 }),
  };
  let times = [...(s.times || (s.kind ? [] : ['08:00']))]; const days = new Set(s.days || [1, 2, 3, 4, 5]);
  const timeBox = h('div', { class: 'time-list' });
  const drawTimes = () => fill(timeBox, times.map((t, i) => h('span', { class: 'row', style: { gap: '2px' } },
    h('input', { type: 'time', value: t, 'aria-label': `Time ${i + 1}`, onchange: (e) => { times[i] = e.target.value; } }),
    times.length > 1 ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Remove ${t}`, onclick: () => { times.splice(i, 1); drawTimes(); } }, icon('close')) : null)),
    h('button', { class: 'btn small', type: 'button', onclick: () => { times.push(times.length ? '20:00' : '08:00'); drawTimes(); } }, 'Add a time'));
  drawTimes();
  const kind = h('select', { 'aria-label': 'How often' }, [['daily', 'Every day'], ['weekdays', 'On some days of the week'], ['every_n_days', 'Every few days'], ['every_n_hours', 'Every few hours'], ['cycle', 'Days on, days off'], ['as_needed', 'Only when I need it']].map(([v, t]) => h('option', { value: v, selected: v === (s.kind || 'daily') }, t)));
  const more = h('div', { class: 'more' });
  const drawKind = () => {
    const k = kind.value;
    fill(more,
      k === 'weekdays' ? h('div', { class: 'chips' }, DAYS.map(([d, t]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(days.has(d)), onclick: (e) => { days.has(d) ? days.delete(d) : days.add(d); e.currentTarget.setAttribute('aria-pressed', String(days.has(d))); } }, t))) : null,
      k === 'every_n_days' ? h('div', { class: 'row' }, 'Every', f.n, 'days') : null,
      k === 'cycle' ? h('div', { class: 'row' }, f.on, 'days on, then', f.off, 'days off') : null,
      k === 'every_n_hours' ? h('div', { class: 'row' }, 'Every', f.hours, 'hours, first dose at', f.first) : null,
      k === 'as_needed' ? h('div', { class: 'row' }, 'At least', f.gap, 'hours apart (from the leaflet or your doctor)') : null,
      ['daily', 'weekdays', 'every_n_days', 'cycle'].includes(k) ? timeBox : null);
  };
  kind.addEventListener('change', drawKind);
  drawKind();
  const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true });
  const draft = !m?.id || m.status === 'draft';
  return sheet((close) => {
    const save = (active) => async (e) => {
      e.preventDefault();
      try {
        const k = kind.value;
        await api.save({
          id: m?.id, active, name: f.name.value, strength: f.strength.value, colour: f.colour.value, shape: f.shape.value, notes: f.notes.value, stock: f.stock.value, refill_at: f.refill_at.value,
          schedule: { kind: k, times, days: [...days], n: Number(f.n.value), hours: Number(f.hours.value), first: f.first.value, on: Number(f.on.value), off: Number(f.off.value), amount: f.amount.value, instructions: f.instructions.value, valid_from: f.valid_from.value, valid_to: f.valid_to.value || null, min_gap_min: k === 'as_needed' && f.gap.value ? Math.round(Number(f.gap.value) * 60) : null },
        });
        close(true);
      } catch (err) { msg.textContent = reason(err); msg.hidden = false; msg.scrollIntoView({ block: 'nearest' }); }
    };
    return h('form', { class: 'med-form', onsubmit: save(draft || m.status === 'active') },
      h('h2', {}, m?.id ? (draft ? 'Check this draft' : 'Change this medicine') : 'Add a medicine'),
      unsure.length ? h('p', { class: 'g-msg' }, `Please check: ${unsure.join(' ')}`) : null,
      h('div', { class: 'two' }, field('Name', f.name), field('Strength', f.strength), field('One dose is', f.amount, noUnit(s.amount) ? `${s.amount.trim()} of what? Write it out, like “${s.amount.trim()} capsules”.` : null), field('How to take it', f.instructions)),
      h('div', { class: 'f' }, h('span', {}, 'How often'), kind), more,
      h('div', { class: 'two' }, field('From', f.valid_from), field('Until (optional)', f.valid_to)),
      h('details', {}, h('summary', {}, 'Looks, stock and notes'),
        h('div', { class: 'two' }, field('Colour', f.colour), field('Shape', f.shape), field('How many you have', f.stock), field('Warn me when this many are left', f.refill_at)), field('Notes', f.notes)),
      msg,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'),
        draft ? h('button', { class: 'btn', type: 'button', onclick: save(false) }, 'Keep as a draft') : null,
        h('button', { class: 'btn primary', type: 'submit' }, draft ? 'It’s right, start the alarm' : 'Save')));
  }, { cls: 'wide', label: 'Medicine' });
}

/** One typed line becomes a filled-in form. Nothing rings until you say it's right. True if it was saved. */
export async function addTyped(page, text) {
  if (!text.trim()) return editMedicine(page, null);
  const r = await api.parse(text);
  const rule = r.rule; const x = r.medicine;
  const kind = rule?.freq === 'hours' ? 'every_n_hours' : rule?.freq === 'weekly' ? 'weekdays' : rule?.freq === 'daily' && rule.every > 1 ? 'every_n_days' : 'daily';
  return editMedicine(page, { name: x.name, strength: x.strength, schedule: { kind, times: x.times.length ? x.times : ['08:00'], days: rule?.days, n: rule?.every, hours: rule?.every, first: x.times[0], amount: x.amount, instructions: x.instructions, valid_from: r.date, valid_to: r.until } }, { unsure: [...r.unsure, ...(rule ? [] : ['How often?'])] });
}

const pill = (m) => h('span', { class: `pill ${m.shape || 'round'}`, style: { background: HEX[m.colour] || 'var(--accent)' }, 'aria-hidden': 'true' });

function medicineCard(m, page, redraw) {
  const status = (to, title, detail, yes) => act(async () => {
    if (title && !(await sheet((close) => [h('h2', {}, title), h('p', {}, detail), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close(false) }, 'Cancel'), h('button', { class: 'btn primary', type: 'button', onclick: () => close(true) }, yes))], { label: title }))) return;
    await api.setStatus(m.id, to); redraw();
  });
  const edit = async () => { if (await editMedicine(page, m)) redraw(); };
  const waits = page.open.some((k) => k.startsWith(`${m.schedule.id}|`)) ? ' A dose that’s already waiting keeps ringing until you answer it.' : '';
  return h('article', { class: `lg-card med ${m.status}` },
    h('div', { class: 'med-top' }, pill(m), h('div', {}, h('h3', {}, m.name, m.strength ? h('span', { class: 'muted' }, ` ${m.strength}`) : null), h('p', { class: 'muted small', style: { margin: 0 } }, [m.schedule.amount, m.schedule.instructions].filter(Boolean).join(', '))),
      m.status !== 'active' ? h('span', { class: 'chip' }, { draft: 'Draft: doesn’t ring yet', paused: 'Paused', ended: 'Ended' }[m.status]) : null),
    h('p', { style: { margin: '10px 0 2px' } }, howOften(m.schedule), m.schedule.valid_to ? `, until ${new Date(`${m.schedule.valid_to}T12:00`).toLocaleDateString('en', { day: 'numeric', month: 'long' })}` : ''),
    h('p', { class: 'small muted', style: { margin: 0 } }, [m.next ? `Next ${dayAnd(m.next.at)}` : null, m.last?.type === 'taken' ? `last taken ${dayAnd(m.last.takenAt)}` : null].filter(Boolean).join(' · ')),
    m.stockLeft !== null ? h('p', { class: 'small', style: { margin: '4px 0 0', color: m.refill ? 'var(--warn)' : null } }, m.refill ? `Time to refill: ${m.stockLeft} left` : `${m.stockLeft} left`) : null,
    m.notes ? h('p', { class: 'small muted', style: { margin: '6px 0 0', whiteSpace: 'pre-wrap' } }, m.notes) : null,
    h('div', { class: 'row', style: { marginTop: '12px' } },
      m.status === 'draft' ? [h('button', { class: 'btn small primary', type: 'button', onclick: edit }, 'Check and start'), h('button', { class: 'btn small', type: 'button', onclick: act(async () => { await api.removeDraft(m.id); redraw(); }) }, 'Delete draft')] : [
        m.schedule.kind === 'as_needed' && m.status === 'active' ? h('button', { class: 'btn small primary', type: 'button', onclick: act(async () => { await logTaken((o) => api.takeNow(m.id, o), m.name); redraw(); }) }, 'I took one now') : null,
        h('button', { class: 'btn small', type: 'button', onclick: edit }, 'Change'),
        m.status === 'active' ? h('button', { class: 'btn small', type: 'button', onclick: status('paused', `Pause ${m.name}?`, `It won’t ring until you resume it.${waits}`, 'Pause it') }, 'Pause') : h('button', { class: 'btn small', type: 'button', onclick: status('active') }, 'Resume'),
        m.status !== 'ended' ? h('button', { class: 'btn small', type: 'button', onclick: status('ended', `End ${m.name}?`, `It stops ringing. Its history stays, and you can resume it later.${waits}`, 'End it') }, 'End') : null]));
}

function unconfirmedCard(list, redraw) {
  return h('section', { class: 'lg-card due' }, h('h2', {}, `${plural(list.length, 'dose')} to fill in`),
    h('p', { class: 'muted' }, 'These came due while Forty or the PC was off. Only you know what happened, so nothing was filled in for you.'),
    h('div', { class: 'fill-in' }, list.slice(0, 30).map((d) => h('div', { class: 'row' }, h('span', { style: { flex: '1 1 220px' } }, h('b', {}, d.name), h('span', { class: 'muted' }, ` ${dayAnd(d.at)}`)),
      h('button', { class: 'btn small', type: 'button', onclick: act(async () => { await logTaken((o) => api.taken(d.key, { ...o, at: d.at }), d.name); redraw(); }) }, 'Taken on time'),
      h('button', { class: 'btn small', type: 'button', onclick: act(async () => { await askDose(d); redraw(); }) }, 'Something else…')))),
    list.length > 30 ? h('p', { class: 'small muted' }, `And ${list.length - 30} more, after these.`) : null);
}

/** Rings the real alarm window, then asks. True, false, or undefined if you closed the question. */
export async function soundTest() {
  await api.testAlarm();
  const yes = await sheet((close) => [h('h2', {}, 'Did you hear it?'), h('p', { class: 'muted' }, 'The alarm is on the screen now. Hold its button to end it, then answer here.'), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close(false) }, 'No'), h('button', { class: 'btn primary', type: 'button', onclick: () => close(true) }, 'Yes, clearly'))], { label: 'Did you hear it?' });
  if (yes !== undefined) await api.heardIt(yes);
  if (yes === false) toast('Check the speaker and the volume in Windows, then try again.', 6000);
  return yes;
}

async function healthPanel(box, page, redraw) {
  const x = await api.health();
  const row = (ok, title, detail, ...controls) => h('div', { class: 'health' }, h('span', { class: `lamp ${ok === true ? 'ok' : ok === false ? 'bad' : ''}`, role: 'img', 'aria-label': ok === true ? 'Working' : ok === false ? 'Needs attention' : 'Not tested' }), h('div', { style: { flex: 1 } }, h('div', {}, title), h('div', { class: 'small muted' }, detail)), controls);
  const set = (patch) => act(async () => { await api.settings(patch); await redraw(); });
  const s = page.settings;
  fill(box, h('h2', {}, 'Will it ring?'),
    row(x.alive, 'Alarm engine', x.failed ? `It reported a problem: ${x.failed}` : x.alive ? 'Running, and checking at least every 15 seconds.' : 'It hasn’t checked in. Restart Forty.'),
    x.unsaved ? row(false, 'Saving', `${plural(x.unsaved, 'entry', 'entries')} couldn’t be saved yet. Check that the disk isn’t full.`) : null,
    row(x.soundTestedAt ? true : null, 'Sound', x.soundTestedAt ? `You heard it on ${new Date(x.soundTestedAt).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'Not tested on this PC yet. The test goes from gentle to harsh in 10 seconds.',
      h('button', { class: 'btn small', type: 'button', onclick: act(async () => {
        await soundTest();
        await redraw();
      }) }, 'Ring a test alarm')),
    x.startsWithWindows === null ? null : row(x.startsWithWindows, 'Starts with Windows', x.startsWithWindows ? 'Yes. After a restart it rings once you sign in.' : x.packaged ? 'No. After a restart nothing rings until you open Forty. You can turn it on in Settings.' : 'This is the Preview, which doesn’t start with Windows.'),
    page.isWindows ? row(s.volumeAssist ? true : null, 'If Windows is muted or low', s.volumeAssist ? `After 3 minutes the volume rises slowly to ${s.volumeCap} %, then goes back. Never on headphones.` : 'Forty can’t be heard. You get a warning 5 minutes before a dose. It can also raise the volume for you after 3 minutes.',
      s.volumeAssist ? h('select', { 'aria-label': 'Highest volume', onchange: (e) => set({ volumeCap: Number(e.target.value) })() }, [40, 50, 60, 70, 80, 100].map((v) => h('option', { value: v, selected: v === s.volumeCap }, `Up to ${v} %`))) : null,
      h('input', { type: 'checkbox', class: 'switch', 'aria-label': 'Raise the volume', checked: s.volumeAssist, onchange: (e) => set({ volumeAssist: e.target.checked })() })) : null,
    page.isWindows ? row(x.wakeTest?.ok ?? null, 'If the PC sleeps', x.wakeTest?.text ? `${x.wakeTest.text} Tested ${dayAnd(x.wakeTest.at)}.` : s.wake ? 'Windows is asked to wake up before each dose. Not tested yet.' : 'Nothing can ring while the PC sleeps. Windows can be asked to wake it, but many newer laptops ignore that, so test it.',
      h('button', { class: 'btn small', type: 'button', onclick: act(async () => {
        if (await sheet((close) => [h('h2', {}, 'Sleep now, wake in 2 minutes?'), h('p', {}, 'Save your work first. The PC goes to sleep now. Don’t touch it for 3 minutes. If it doesn’t wake up by itself, wake it as usual and look here for the result.'), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close(false) }, 'Cancel'), h('button', { class: 'btn primary', type: 'button', onclick: () => close(true) }, 'Sleep now'))], { label: 'Wake test' })) await api.wakeTest();
      }) }, 'Test it'),
      h('input', { type: 'checkbox', class: 'switch', 'aria-label': 'Wake the PC before a dose', checked: s.wake, onchange: (e) => set({ wake: e.target.checked })() })) : null,
    phoneRow(row, x.phone, redraw),
    h('div', { class: 'health' }, h('div', { style: { flex: 1 } }, h('div', {}, 'Snoozes for each dose'), h('div', { class: 'small muted' }, 'After these you can only make it quiet for 2 minutes at a time.')),
      h('select', { 'aria-label': 'Snoozes for each dose', onchange: (e) => set({ maxSnoozes: Number(e.target.value) })() }, [0, 1, 2, 3, 4, 5].map((v) => h('option', { value: v, selected: v === s.maxSnoozes }, String(v))))));
}

async function historyList(box, redraw) {
  const rows = await api.history({});
  if (!rows.length) { fill(box, h('p', { class: 'muted' }, 'Nothing logged yet.')); return; }
  fill(box, h('table', {}, h('thead', {}, h('tr', {}, ['When', 'Medicine', 'What', ''].map((t) => h('th', {}, t)))),
    h('tbody', {}, rows.map((r) => h('tr', { class: r.takenBack ? 'taken-back' : null },
      h('td', { class: 'num-col', style: { textAlign: 'left' } }, dayAnd(r.takenAt ?? r.at)), h('td', {}, r.name, h('span', { class: 'muted' }, ` ${r.amount || ''}`)),
      h('td', {}, r.type === 'taken' ? `Taken${r.dueAt ? ` (due ${clock(r.dueAt)})` : ''}` : `Skipped: ${reasonText(r.reason).toLowerCase()}`, r.takenBack ? h('b', {}, ' · taken back') : null),
      h('td', {}, r.takenBack ? null : h('button', { class: 'btn small', type: 'button', onclick: act(async () => {
        if (await sheet((close) => [h('h2', {}, 'Is this entry wrong?'), h('p', {}, r.dueAt ? 'It’s crossed out, not deleted. The dose then needs an answer again, so the alarm may ring.' : 'It’s crossed out, not deleted.'), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close(false) }, 'Keep it'), h('button', { class: 'btn primary', type: 'button', onclick: () => close(true) }, 'Cross it out'))], { label: 'Correct an entry' })) { await api.correct(r.event); redraw(); }
      }) }, 'Correct')))))));
}

async function pauseAll(page, redraw) {
  if (page.status.paused) { await api.pauseUntil(null); redraw(); return; }
  const at = (days, hh) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hh, 0, 0, 0); return d.getTime(); };
  const options = [['For 1 hour', Date.now() + 3600000], ['For 4 hours', Date.now() + 4 * 3600000], ['Until tomorrow at 08:00', at(1, 8)], ['For 7 days', Date.now() + 7 * 86400000]];
  const until = await sheet((close) => [h('h2', {}, 'Pause all alarms?'),
    h('p', {}, page.status.next ? `Your next dose is ${page.status.next.name}, ${dayAnd(page.status.next.at)}. ` : '', 'No medicine will ring until the time you choose. Afterwards the alarm asks about the latest dose, and lists the earlier ones.'),
    h('div', { class: 'menu' }, options.map(([t, v]) => h('button', { type: 'button', onclick: () => close(v) }, t))),
    h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', onclick: () => close() }, 'Don’t pause'))], { label: 'Pause all alarms' });
  if (until) { await api.pauseUntil(until); redraw(); }
}

export async function renderMeds(view, params) {
  let ask = params?.get('edit'); // Home asks what a dose is made of
  const quick = h('input', { type: 'text', placeholder: 'Type it: “Name 50 mg, 1 tablet every day at 8am”', 'aria-label': 'Add a medicine by typing', style: { flex: 1, minWidth: '240px' }, maxlength: 300 });
  const strip = h('div', {}); const todo = h('div', {}); const list = h('div', { class: 'med-grid' }); const health = h('section', { class: 'lg-card' }); const hist = h('div', {});
  const pauseBtn = h('button', { class: 'btn', type: 'button' }, 'Pause all alarms…');
  const next = h('p', { class: 'muted', style: { margin: '2px 0 0' } });
  let page = null; let sig = '';
  const show = (p) => {
    page = p;
    next.textContent = p.status.next ? `Next: ${p.status.next.name}, ${dayAnd(p.status.next.at)}` : p.medicines.length ? 'Nothing is due.' : 'Add what you take. An alarm rings at the time, and keeps ringing until you answer.';
    pauseBtn.textContent = p.status.paused ? `Paused until ${dayAnd(p.status.paused)}. Resume` : 'Pause all alarms…';
    pauseBtn.hidden = !p.medicines.some((m) => m.status === 'active');
    const now = JSON.stringify([p.medicines, p.unconfirmed, p.settings, p.open]);
    if (now === sig) return;
    sig = now;
    fill(todo, p.unconfirmed.length ? unconfirmedCard(p.unconfirmed, redraw) : null);
    fill(list, p.medicines.toSorted((a, b) => ['draft', 'active', 'paused', 'ended'].indexOf(a.status) - ['draft', 'active', 'paused', 'ended'].indexOf(b.status)).map((m) => medicineCard(m, p, redraw)));
    healthPanel(health, p, redraw).catch((err) => fill(health, h('p', { class: 'g-msg bad' }, reason(err))));
    historyList(hist, redraw).catch(() => {});
    const m = ask && p.medicines.find((x) => String(x.id) === ask); ask = null; if (m) add(m);
  };
  pauseBtn.addEventListener('click', act(() => pauseAll(page, redraw)));
  const add = async (m, opts) => { if (await editMedicine(page, m, opts)) redraw(); };
  const typed = h('form', { class: 'row', onsubmit: async (e) => {
    e.preventDefault();
    if (!quick.value.trim() || !page) { if (page) add(null); return; }
    const text = quick.value;
    quick.value = '';
    if (await addTyped(page, text)) redraw();
  } }, quick, h('button', { class: 'btn primary', type: 'submit' }, 'Add'));
  const stop = medStrip(strip, { emptyText: 'No doses today.', onPage: show });
  const redraw = () => { sig = ''; return stop.draw(); };
  view.append(h('div', { class: 'page meds' },
    h('div', { class: 'page-head' }, h('div', {}, h('h1', { style: { marginBottom: 0 } }, 'Meds'), next), pauseBtn),
    typed, todo, h('section', { class: 'lg-card' }, h('h2', {}, 'Today'), strip), list, health,
    h('section', { class: 'lg-card' }, h('h2', {}, 'History'), hist),
    h('p', { class: 'small muted' }, 'Forty reminds you. It doesn’t give medical advice, and never works out or changes a dose.')));
  return stop;
}
