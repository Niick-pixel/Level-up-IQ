// Today's doses in a row, used on Today and on Meds. A dose you took says so in large figures and
// stays there: seeing "Taken at 08:03" is what prevents a second one.
import { h, fill, toast } from '../ui/dom.js';
import { sheet } from '../ui/kit.js';
import { icon } from '../ui/icons.js';

export const clock = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const reason = (err) => String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
export const REASONS = [['doctor', 'My doctor said so'], ['side-effects', 'Side effects'], ['ran-out', 'I ran out'], ['other', 'Another reason']];
export const reasonText = (id) => (REASONS.find(([r]) => r === id) || [, id])[1];
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
export const dayAnd = (ms) => (sameDay(ms, Date.now()) ? clock(ms) : `${new Date(ms).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' })}, ${clock(ms)}`);
const api = () => window.api.meds;

/** Saves "taken". If the same medicine was logged close by, it shows when and asks first. */
export async function logTaken(call, name) {
  let r = await call({});
  if (r?.ask) {
    const yes = await sheet((close) => [
      h('h2', {}, `You already logged ${name}`),
      h('p', { class: 'figure', style: { fontSize: '44px', margin: '6px 0' } }, r.ask.map((n) => dayAnd(n.takenAt)).join(' · ')),
      h('p', {}, 'Did you take it again?'),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close(true) }, 'Yes, I took both'), h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => close(false) }, 'No, go back')),
    ], { label: 'Already logged' });
    if (!yes) return null;
    r = await call({ confirmed: true });
  }
  if (r?.event) toast(`${name}: saved. You can undo it for 10 minutes.`, 4000);
  return r;
}

/** Everything you can say about one dose. */
export function askDose(d) {
  return sheet((close) => {
    const time = h('input', { type: 'time', value: clock(Math.min(Date.now(), d.at > Date.now() ? Date.now() : d.at)), 'aria-label': 'The time you took it' });
    const take = (at) => async () => { try { await logTaken((o) => api().taken(d.key, { ...o, ...(at && { at: at() }) }), d.name); close(true); } catch (err) { toast(reason(err), 6000); } };
    const typed = () => { // the time you typed, on the dose's day, or today if that's still to come
      const [hh, mm] = time.value.split(':').map(Number);
      const t = new Date(Math.min(d.at, Date.now())); t.setHours(hh, mm, 0, 0);
      if (d.at - t.getTime() > 12 * 3600000) t.setDate(t.getDate() + 1);
      return t.getTime();
    };
    return [
      h('h2', {}, d.name, d.strength ? ` ${d.strength}` : ''),
      h('p', { class: 'muted' }, [d.amount, d.instructions].filter(Boolean).join(', '), `. Due ${dayAnd(d.at)}.`),
      h('div', { class: 'row', style: { marginBottom: '14px' } }, h('button', { class: 'btn primary', type: 'button', onclick: take(null) }, 'I took it now'),
        h('span', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: take(typed) }, 'I took it at'), time)),
      h('p', { class: 'label' }, 'Or skip it, because'),
      h('div', { class: 'chips' }, REASONS.map(([id, text]) => h('button', { class: 'chip', type: 'button', onclick: async () => { try { await api().skip(d.key, id); close(true); } catch (err) { toast(reason(err), 6000); } } }, text))),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Close')),
    ];
  }, { label: `${d.name}, ${clock(d.at)}` });
}

const stateOf = (d, open) => (d.answer?.type === 'taken' ? 'taken' : d.answer ? 'skipped' : open.includes(d.key) ? 'waiting' : d.unconfirmed ? 'unknown' : d.at <= Date.now() ? 'waiting' : 'later');
const until = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? `in ${m} min` : m >= 180 || m % 60 === 0 ? `in ${Math.round(m / 60)} h` : `in ${Math.floor(m / 60)} h ${m % 60} min`; };
/** "2" of what? Only you know, so it's asked and never guessed. */
export const noUnit = (amount) => /^\s*[\d.,/½¼¾]+\s*$/.test(amount || '');

/** Home: the dose that needs you comes first and large. Everything else today is listed next to it. */
function homeDoses(p, redraw, title) {
  const rank = { waiting: 0, unknown: 0, later: 1, taken: 2, skipped: 2 };
  const all = p.today.map((d) => ({ d, s: stateOf(d, p.open) })).sort((x, y) => rank[x.s] - rank[y.s] || (rank[x.s] === 2 ? y.d.at - x.d.at : x.d.at - y.d.at));
  const [{ d, s }, ...rest] = all; title.textContent = { waiting: 'Medicine waiting since', unknown: 'Did you take your medicine?', later: 'Next medicine', taken: 'Medicine done. Last one taken at', skipped: 'Medicine done. Last one skipped' }[s];
  const a = d.answer; const undo = undoButton(a, redraw);
  return [h('div', { class: `next-dose ${s}` },
    h('div', { class: 'figure' }, clock(s === 'taken' ? a.takenAt ?? a.at : d.at)),
    h('div', { class: 'what' }, h('b', {}, d.name, d.strength ? ` ${d.strength}` : ''),
      h('div', { class: 'small muted' }, [noUnit(d.amount) ? null : d.amount, s === 'later' ? until(d.at - Date.now()) : null].filter(Boolean).join(', ')),
      noUnit(d.amount) ? h('a', { class: 'small', href: `#/life/meds?edit=${d.medicine_id}` }, `${d.amount.trim()} of what? Add the unit`) : null),
    undo || (a ? null : h('button', { class: `btn ${s === 'later' ? '' : 'primary'}`, type: 'button', onclick: async () => { await askDose(d); redraw(); } }, s === 'later' ? 'Took it early' : 'Answer'))),
  rest.length ? h('div', { class: 'strip' }, rest.map((x) => dose(x.d, p.open, redraw, 'lg-inset'))) : null];
}

const undoButton = (a, redraw) => (a && Date.now() - a.at < 10 * 60000 ? h('button', { class: 'btn small', type: 'button', onclick: async () => { try { await api().undo(a.event); } catch (err) { toast(reason(err)); } redraw(); } }, 'Undo') : null);

function dose(d, open, redraw, cls = '') {
  const a = d.answer; const state = stateOf(d, open);
  const says = { taken: ['Taken at', a && clock(a.takenAt ?? a.at)], skipped: ['Skipped', clock(d.at)], waiting: ['Waiting since', clock(d.at)], unknown: ['Did you take it?', clock(d.at)], later: ['At', clock(d.at)] }[state];
  const undo = undoButton(a, redraw);
  return h('div', { class: `dose ${state} ${cls}`.trim() },
    h('span', { class: 'label' }, state === 'taken' ? icon('check') : null, says[0]),
    h('span', { class: 'figure' }, says[1]),
    h('b', {}, d.name), h('span', { class: 'small muted' }, [d.strength, d.amount].filter(Boolean).join(' · ')),
    undo || (a ? null : h('button', { class: `btn small ${state === 'waiting' ? 'primary' : ''}`, type: 'button', onclick: async () => { await askDose(d); redraw(); } }, state === 'later' ? 'Took it early' : 'Answer')));
}

/** Fills `el` and keeps it current. Returns stop(). */
export function medStrip(el, { emptyText = null, onPage, home = false, title } = {}) {
  let gone = false; let sig = '';
  async function draw() {
    const p = await api().page();
    if (gone) return;
    const now = JSON.stringify([p.today, p.open, p.unconfirmed.length, p.status.paused, Math.floor(Date.now() / 60000)]);
    if (now !== sig) {
      sig = now;
      el.hidden = !p.today.length && !emptyText;
      fill(el, p.today.length && home ? homeDoses(p, draw, title) : p.today.length ? h('div', { class: 'strip' }, p.today.map((d) => dose(d, p.open, draw, 'lg-inset'))) : emptyText ? h('p', { class: 'muted', style: { margin: 0 } }, emptyText) : null,
        p.status.paused ? h('p', { class: 'small', style: { margin: '10px 0 0' } }, `All alarms are paused until ${dayAnd(p.status.paused)}.`) : null);
    }
    onPage?.(p);
  }
  draw();
  const off = window.api.onMedsChanged(draw);
  const timer = setInterval(draw, 30000);
  return Object.assign(() => { gone = true; off(); clearInterval(timer); }, { draw });
}
