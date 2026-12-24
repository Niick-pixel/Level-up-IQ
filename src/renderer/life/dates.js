// Dates that matter: a countdown to birthdays, trips, renewals and deadlines.
import { h, fill, plural } from '../ui/dom.js';
import { sheet, iconButton, nothing } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { act, field, undoToast, reason } from './forms.js';
import { calendarBox } from './calendars.js';

const life = window.api.life;
export const KINDS = [['birthday', 'Birthday', 'cake'], ['trip', 'Trip', 'plane'], ['renewal', 'Renewal', 'repeat'], ['deadline', 'Deadline', 'flag'], ['other', 'Something else', 'calendar']];
export const kindIcon = (kind) => (KINDS.find(([id]) => id === kind) || KINDS.at(-1))[2];
export const inDays = (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 0 ? `${plural(-n, 'day')} ago` : `in ${n} days`);
const full = (date) => new Date(`${date}T12:00`).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'long', ...(date.slice(0, 4) !== String(new Date().getFullYear()) && { year: 'numeric' }) });
const about = (x) => [full(x.next), x.turns && `turns ${x.turns}`].filter(Boolean).join(', ');
const REMIND = [['', 'Don’t remind me'], ['0', 'On the day'], ['1', 'The day before, and on the day'], ['3', '3 days before, and on the day'], ['7', 'A week before, and on the day'], ['14', 'Two weeks before, and on the day'], ['30', 'A month before, and on the day']];

export function dateForm(x = null) {
  const title = h('input', { type: 'text', value: x?.title || '', maxlength: 120, required: true, autofocus: true, autocomplete: 'off', placeholder: 'Robin, passport, the sea…' });
  const yearly = h('input', { type: 'checkbox', class: 'switch', checked: x?.yearly ?? true });
  const kind = h('select', { onchange: () => { yearly.checked = kind.value === 'birthday'; } }, KINDS.map(([v, t]) => h('option', { value: v, selected: v === (x?.kind || 'birthday') }, t)));
  const date = h('input', { type: 'date', value: x?.date || '', required: true }); const now = String(x ? x.remindDays ?? '' : 1);
  const remind = h('select', {}, (REMIND.some(([v]) => v === now) ? REMIND : [...REMIND, [now, `${plural(Number(now), 'day')} before, and on the day`]]).map(([v, t]) => h('option', { value: v, selected: v === now }, t)));
  const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true });
  return sheet((close) => h('form', { class: 'med-form', onsubmit: async (e) => {
    e.preventDefault(); const v = { title: title.value, kind: kind.value, date: date.value, yearly: yearly.checked, remindDays: remind.value === '' ? null : Number(remind.value) };
    try { if (x) await life.editDate(x.id, v); else await life.addDate(v); close(true); } catch (err) { msg.textContent = reason(err); msg.hidden = false; }
  } }, h('h2', {}, x ? 'Change this date' : 'A date that matters'), field('What or who', title), h('div', { class: 'two' }, field('Kind', kind), field('Date', date, 'For a birthday, the day they were born shows how old they turn.')),
  h('label', { class: 'row check-line' }, yearly, 'Every year'), field('Reminder', remind), msg,
  h('div', { class: 'actions' }, x ? h('button', { class: 'btn danger', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { const r = await life.removeDate(x.id); close(true); undoToast('Deleted.', () => life.restoreDate(r)); }) }, 'Delete') : null, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, x ? 'Save' : 'Add'))), { label: 'A date that matters' });
}

/** One line per date, nearest first. */
export const dateRows = (list) => h('div', { class: 'items date-rows' }, list.map((x) => h('button', { class: `item date-row ${x.days < 0 ? 'done' : ''}`, type: 'button', onclick: () => dateForm(x) }, icon(kindIcon(x.kind)), h('span', { class: 'name' }, x.title, h('span', { class: 'label' }, about(x))), h('span', { class: 'figure' }, x.days === 0 ? 'Today' : x.days < 0 ? '' : String(x.days), x.days > 0 ? h('small', {}, x.days === 1 ? ' day' : ' days') : null))));

/** Every date, and your real calendar. */
export function datesSheet() {
  const box = h('div', {}); const draw = act(async () => { const list = await life.dates(); fill(box, list.length ? dateRows(list) : nothing('Birthdays, trips, renewals, deadlines: Forty counts the days.')); });
  draw(); const off = window.api.onLifeChanged(draw);
  return sheet((close) => [h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('h2', { style: { margin: 0 } }, 'Dates that matter'), iconButton('plus', 'New date', () => dateForm())), h('div', { class: 'scroll' }, box, h('h3', { style: { margin: '22px 0 6px' } }, 'Your real calendar'), calendarBox()),
    h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => close() }, 'Done'))], { cls: 'wide', label: 'Dates and calendars' }).finally(off);
}
