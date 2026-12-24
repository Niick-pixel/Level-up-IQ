// Your Google or Outlook calendar, shown next to your plans. Read-only, and off until you add a link.
import { h, fill, plural, toast } from '../ui/dom.js';
import { iconButton } from '../ui/kit.js';
import { act, reason } from './forms.js';

const life = window.api.life;
const clock = (t) => new Date(t).toLocaleString('en', { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });

export function calendarBox() {
  const list = h('div', { class: 'items' }); const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true });
  const link = h('input', { type: 'password', placeholder: 'https://… or webcal://…', 'aria-label': 'Private calendar link', autocomplete: 'off', spellcheck: 'false', maxlength: 2000 }); const add = h('button', { class: 'btn', type: 'submit' }, 'Add');
  const say = (err) => { msg.textContent = err ? reason(err) : ''; msg.hidden = !err; };
  const form = h('form', { class: 'quick', onsubmit: async (e) => {
    e.preventDefault(); if (!link.value.trim()) { link.focus(); return; } say(); add.disabled = true; add.textContent = 'Reading…';
    try { draw(await life.addCalendar(link.value)); link.value = ''; toast('Your calendar is in Plan and Today.', 4000); } catch (err) { say(err); } finally { add.disabled = false; add.textContent = 'Add'; }
  } }, link, add);
  function draw(s) {
    form.hidden = s.calendars.length >= s.max;
    fill(list, s.calendars.map((c) => h('div', { class: 'item' }, h('input', { type: 'checkbox', class: 'switch', checked: c.on, 'aria-label': `Show ${c.name}`, onchange: act(async (e) => draw(await life.editCalendar(c.id, { on: e.target.checked }))) }),
      h('span', { class: 'name' }, c.name, h('span', { class: `label ${c.error || !c.linked ? 'warn' : ''}` }, !c.linked ? 'Its link can’t be opened on this PC any more. Remove it and add it again.' : [c.error, c.at ? `${c.error ? 'Last read' : 'Read'} ${clock(c.at)}` : null, c.error ? null : plural(c.n, 'event')].filter(Boolean).join(c.error ? ' ' : ', '))),
      iconButton('close', `Remove ${c.name}`, act(async () => { draw(await life.removeCalendar(c.id)); toast('Removed. Its link and events are gone from this PC.', 4000); }), { class: 'icon-btn mini' }))),
    s.calendars.length ? h('button', { class: 'btn small', type: 'button', disabled: Boolean(s.offline), onclick: act(async () => draw(await life.refreshCalendars())) }, 'Look again now') : null, s.offline ? h('p', { class: 'small muted' }, `${s.offline} Nothing is read until that changes.`) : null);
  }
  const load = () => life.calendars().then(draw).catch((err) => { say(err); form.hidden = true; }); load();
  return h('div', { class: 'cal-box' }, h('p', { class: 'muted small' }, 'Your events show in Plan and Today, and count when a day gets too full. Forty only reads them, about once an hour.'), list, form, msg,
    h('details', {}, h('summary', {}, 'Where do I find the link?'), h('p', { class: 'small' }, h('b', {}, 'Google: '), 'open Google Calendar on a computer, then Settings, your calendar on the left, “Integrate calendar”, and copy “Secret address in iCal format”.'), h('p', { class: 'small' }, h('b', {}, 'Outlook: '), 'open Outlook on the web, then Settings, Calendar, Shared calendars, “Publish a calendar”. Choose “Can view all details” and copy the ICS link.')),
    h('p', { class: 'small muted' }, 'Anyone with this link can read your whole calendar. Forty keeps it encrypted on this PC, never shows it again and leaves it out of exports. Names of guests and descriptions aren’t kept.'));
}
