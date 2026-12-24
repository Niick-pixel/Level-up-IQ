// How Life behaves: your times and goals, what may remind you, and the quick capture shortcut.
import { h, toast } from '../ui/dom.js';
import { sheet } from '../ui/kit.js';
import { act, LEVELS, warnNever } from './forms.js';
import { calendarBox } from './calendars.js';

const NAMES = { CommandOrControl: 'Ctrl', Control: 'Ctrl', Super: 'Win' };
export const keyName = (k) => k.split('+').map((p) => NAMES[p] || p).join(' + ');

/** Turns a key press into Electron's name for it, or null while only modifiers are down. */
export function accelerator(e) {
  const code = e.code.replace(/^(Key|Digit)/, '');
  if (/^(Control|Shift|Alt|Meta)/.test(e.key)) return null;
  const key = { Space: 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Enter: 'Return', Backquote: '`', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';' }[code] || (/^([A-Z0-9]|F\d\d?|Insert|Home|End|PageUp|PageDown)$/.test(code) ? code : null);
  const mods = [e.ctrlKey && 'CommandOrControl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean);
  return key && (mods.some((m) => m !== 'Shift') || /^F\d/.test(key)) ? [...mods, key].join('+') : null;
}

export function lifeOptions(d, cap, morning = null) {
  const life = window.api.life;
  const { me, goals } = d; morning?.setAttribute('aria-label', 'Morning check-in');
  const row = (name, hint, ...controls) => h('div', { class: 'field' }, h('div', {}, name, hint ? h('div', { class: 'hint' }, hint) : null), h('div', { class: 'row' }, controls));
  const time = (key, label) => h('input', { type: 'time', value: me[key] || '', 'aria-label': label, onchange: act((e) => life.me({ [key]: e.target.value })) });
  const num = (key, label, scale = 1, attrs = {}) => h('input', { type: 'number', value: goals[key] / scale, 'aria-label': label, style: { width: '86px' }, ...attrs, onchange: act((e) => life.goals({ [key]: Number(e.target.value) * scale })) });
  const level = (key, n, label) => h('select', { 'aria-label': label, onchange: act(async (e) => { await life.me({ [key]: e.target.value }); if (e.target.value === 'never') warnNever(); }) }, LEVELS.slice(0, n).map(([v, t]) => h('option', { value: v, selected: v === me[key] }, t)));
  const state = h('span', { class: 'small muted', role: 'status' });
  const say = (s) => { state.textContent = !s.key ? 'Off.' : s.ok ? '' : s.kept ? `${keyName(s.key)} is used by Windows or another program. Still using ${keyName(s.kept)}.` : `${keyName(s.key)} is used by Windows or another program. Choose another one.`; keyBox.value = keyName(s.ok ? s.key : s.kept || s.key) || 'Off'; };
  const keyBox = h('input', { type: 'text', readonly: true, 'aria-label': 'Quick capture shortcut. Press the new keys.', style: { width: '190px' }, onfocus: () => { keyBox.value = 'Press the keys…'; }, onblur: act(async () => say(await life.captureKey())),
    onkeydown: act(async (e) => { if (e.key === 'Tab') return; e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') { keyBox.blur(); return; } const k = accelerator(e); if (k) { const r = await life.setCaptureKey(k); keyBox.blur(); say(r); if (r.ok) toast(`Quick capture opens with ${keyName(k)}.`); } }) });
  say(cap);
  return h('div', {},
    morning ? row('Morning check-in', 'Opens the first time you’re in Life each morning.', morning) : null,
    row('Your name', 'Only for the greeting.', h('input', { type: 'text', value: me.name, maxlength: 60, 'aria-label': 'Your name', onchange: act((e) => life.me({ name: e.target.value })) })),
    row('You wake up at', null, time('wake', 'Wake time')), row('Bedtime', 'A warning comes 30 minutes before.', time('bed', 'Bedtime'), level('bedLevel', 4, 'Bedtime reminder')),
    row('Water', 'Spread over the hours you’re awake. It reminds you when you’re two glasses behind.', num('water', 'Glasses a day', 1, { min: 1, max: 30 }), 'glasses', level('waterLevel', 3, 'Water reminder')),
    row('Sleep goal', null, num('sleepMin', 'Hours of sleep', 60, { min: 3, max: 15, step: 0.25 }), 'hours'), row('Move goal', null, num('moveMin', 'Minutes of moving', 1, { min: 5, max: 600 }), 'minutes'), row('Reading goal', null, num('pages', 'Pages a day', 1, { min: 1, max: 500 }), 'pages'),
    row('Plan tomorrow', 'One reminder and one repeat, on days you used. Empty turns it off.', time('closeOut', 'Evening reminder')),
    row('Weekly review', 'Five minutes: what went well, what slipped, three things for next week.', h('select', { 'aria-label': 'Day of the weekly review', onchange: act((e) => life.me({ reviewDay: e.target.value === '' ? null : Number(e.target.value) })) }, [['', 'Off'], [5, 'Friday'], [6, 'Saturday'], [0, 'Sunday'], [1, 'Monday']].map(([v, t]) => h('option', { value: v, selected: v === (me.reviewDay ?? '') }, t))), time('reviewAt', 'Time of the weekly review')),
    row('Nag every', null, h('input', { type: 'number', min: 5, max: 120, value: me.nagEvery, 'aria-label': 'Minutes between nags', style: { width: '86px' }, onchange: act((e) => life.me({ nagEvery: Number(e.target.value) })) }), 'minutes'),
    row('Tick habits after training', 'Only for habits where you set the minutes. This is the one place where Gym touches Life.', h('input', { type: 'checkbox', class: 'switch', checked: me.gymTick, 'aria-label': 'Tick habits after training', onchange: act((e) => life.me({ gymTick: e.target.checked })) })),
    row('Quick capture', 'Opens a line from anywhere in Windows. Click and press the keys you want.', keyBox, h('button', { class: 'btn small', type: 'button', onclick: act(async () => say(await life.setCaptureKey(''))) }, 'Turn off'), state),
    h('div', { class: 'field cal-field' }, h('div', {}, 'Your real calendar', h('div', { class: 'hint' }, 'Google or Outlook, read-only.')), calendarBox()));
}

export async function openOptions() {
  const life = window.api.life;
  const [d, cap] = await Promise.all([life.today(), life.captureKey()]);
  await sheet((close) => [h('h2', {}, 'Goals and reminders'), h('div', { class: 'scroll' }, lifeOptions(d, cap)), h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => close() }, 'Done'))], { cls: 'wide', label: 'Goals and reminders' });
}
