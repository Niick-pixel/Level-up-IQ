// The alarm window's page. The main process decides everything; this shows it, makes the sound and
// reports every 5 seconds that it's still alive.
import { ring, audioRuns } from './tones.js';

const SILENT = location.search === '?silent'; // the copies on your other screens
const HOLD = 1500;
const root = document.getElementById('alarm');
let state = null; let mode = null; let problem = '';

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (v === true) el.setAttribute(k, ''); else if (v != null && v !== false) el.setAttribute(k, v); }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}
const clock = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const when = (d) => { const today = new Date(); const at = new Date(d.at); return at.toDateString() === today.toDateString() ? clock(d.at) : `${at.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}, ${clock(d.at)}`; };
const REASONS = [['doctor', 'My doctor said so'], ['side-effects', 'Side effects'], ['ran-out', 'I ran out'], ['other', 'Another reason']];

async function send(...args) {
  problem = '';
  try {
    const r = await window.alarm.answer(...args);
    if (r?.ask) mode = { kind: 'ask', key: args[1], near: r.ask, again: () => send(args[0], args[1], { ...args[2], confirmed: true }) };
    else mode = null;
  } catch (err) { problem = String(err.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''); }
  draw(true);
}

/** Press and hold: a tap isn't enough. Enter held down works too. */
function holdButton(label, spoken, done) {
  const bar = h('i', { 'aria-hidden': 'true' });
  const b = h('button', { class: 'hold', type: 'button', 'aria-label': `${spoken}. Press and hold for one and a half seconds.` }, bar, h('span', {}, label));
  let from = 0; let tick = null;
  const stop = () => { clearInterval(tick); tick = null; bar.style.setProperty('--p', '0%'); };
  const start = () => {
    if (tick) return;
    from = performance.now();
    tick = setInterval(() => {
      const p = Math.min(1, (performance.now() - from) / HOLD);
      bar.style.setProperty('--p', `${p * 100}%`);
      if (p === 1) { stop(); done(); }
    }, 30);
  };
  b.addEventListener('pointerdown', (e) => { if (e.button === 0) { b.setPointerCapture(e.pointerId); start(); } });
  for (const ev of ['pointerup', 'pointercancel', 'blur']) b.addEventListener(ev, stop);
  b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); start(); } });
  b.addEventListener('keyup', stop);
  return b;
}

function doseCard(d) {
  const open = (kind) => () => { mode = { kind, key: d.key }; draw(true); };
  const back = h('button', { type: 'button', onclick: () => { mode = null; draw(true); } }, 'Back');
  const mine = mode?.key === d.key ? mode : null;
  let controls;
  if (mine?.kind === 'skip') controls = h('div', { class: 'row' }, REASONS.map(([id, text]) => h('button', { type: 'button', onclick: () => send('skip', d.key, id) }, text)), back);
  else if (mine?.kind === 'at') {
    const input = h('input', { type: 'time', value: clock(Date.now()), 'aria-label': 'The time you took it' });
    const save = () => {
      const [hh, mm] = input.value.split(':').map(Number);
      const t = new Date(); t.setHours(hh, mm, 0, 0);
      if (t.getTime() > Date.now()) t.setDate(t.getDate() - 1); // 23:50, said after midnight
      send('taken', d.key, { at: t.getTime() });
    };
    controls = h('div', { class: 'row' }, input, h('button', { type: 'button', onclick: save }, 'Save this time'), back);
  } else if (mine?.kind === 'ask') {
    controls = h('div', {}, h('p', { class: 'note', style: 'margin-top:14px' }, `You already logged ${d.name} at ${mine.near.map((n) => clock(n.takenAt)).join(' and ')}. Did you take it again?`),
      h('div', { class: 'row' }, h('button', { type: 'button', onclick: () => { mode = null; draw(true); } }, 'No, go back'), h('button', { type: 'button', onclick: mine.again }, 'Yes, I took both')));
  } else {
    controls = h('div', { class: 'row' }, holdButton(state.test ? 'Hold to end the test' : d.item ? 'Hold: it’s done' : 'Hold: I took it', state.test ? 'End the test' : d.item ? `${d.name} is done` : `I took ${d.name}`, () => send('taken', d.key)),
      state.test ? null : d.item ? h('button', { type: 'button', onclick: () => send('skip', d.key, 'other') }, 'Not today') : [h('button', { type: 'button', onclick: open('at') }, 'I took it at…'), h('button', { type: 'button', onclick: open('skip') }, 'Skip…')]);
  }
  return h('section', { class: 'dose', 'data-key': d.key },
    h('h2', {}, d.name, d.strength ? ` ${d.strength}` : ''),
    h('p', { class: 'how' }, [d.amount, d.instructions].filter(Boolean).join(', ')),
    state.test ? null : h('span', { class: 'due' }, `Due ${when(d)}`), d.late ? h('span', { class: 'late' }, 'Late') : null, controls);
}

let drawn = '';
function draw(force = false) {
  document.body.dataset.stage = state?.stage ?? -1;
  if (!state) { root.replaceChildren(); drawn = ''; mode = null; problem = ''; return; }
  if (mode && !state.doses.some((d) => d.key === mode.key)) mode = null;
  // don't rebuild under your finger: only when what's shown really changed
  const sig = JSON.stringify([state.doses, state.answered, state.stage < 0, state.canSnooze, state.unsaved, state.test, mode?.kind, problem]);
  if (!force && sig === drawn) { tickClock(); return; }
  drawn = sig;
  const { doses, answered } = state;
  const sameMed = doses.some((d) => d.late);
  root.replaceChildren(
    h('header', {}, h('div', { class: 'time', id: 'clock' }, clock(Date.now())), h('div', { class: 'since', id: 'since' })),
    h('div', { class: 'doses' },
      answered.map((a) => h('section', { class: 'dose done' }, h('b', {}, a.type === 'taken' ? `${a.item ? 'Done' : 'Taken'} at ${clock(a.takenAt)}` : 'Skipped'), h('p', { class: 'how' }, a.name),
        h('div', { class: 'row', style: 'justify-content:center' }, h('button', { type: 'button', onclick: () => send('undo', a.event) }, 'Undo')))),
      sameMed ? h('p', { class: 'note' }, 'There’s more than one dose of the same medicine here. Don’t double up unless your doctor or the leaflet says so.') : null,
      doses.map(doseCard)),
    problem ? h('p', { class: 'note', role: 'alert' }, problem) : '',
    state.unsaved ? h('p', { class: 'note' }, 'This couldn’t be saved to the disk yet. Mind Gym keeps trying. Check that the disk isn’t full.') : '',
    doses.length && !state.test ? h('div', { class: 'all' },
      state.canSnooze ? [
        h('button', { type: 'button', onclick: () => send('snooze', 5) }, 'Snooze 5 min'), h('button', { type: 'button', onclick: () => send('snooze', 10) }, 'Snooze 10 min'),
        h('button', { type: 'button', onclick: () => send('call') }, 'I’m in a call')]
        : h('button', { type: 'button', onclick: () => send('quiet') }, 'Quiet for 2 minutes')) : '',
    doses.length ? h('p', { class: 'small', id: 'foot' }) : '');
  tickClock();
}

function tickClock() {
  if (!state) return;
  const $ = (id) => document.getElementById(id);
  if ($('clock')) $('clock').textContent = clock(Date.now());
  const first = state.doses[0];
  if ($('since')) $('since').textContent = state.test ? 'This is a test' : first ? (Date.now() - first.at >= 60000 ? `waiting ${ago(Date.now() - first.at)}` : 'now') : '';
  if ($('foot')) $('foot').textContent = state.test ? 'Nothing is logged.' : state.quietUntil ? `Silent until ${clock(state.quietUntil)}. It still needs an answer.` : state.canSnooze ? `${state.snoozesLeft} ${state.snoozesLeft === 1 ? 'snooze' : 'snoozes'} left. It rings until you answer.` : 'It rings until you answer.';
}
const ago = (ms) => { const m = Math.floor(ms / 60000); return m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 1440)} days`; };

function sound() {
  if (SILENT) return;
  const since = state?.doses[0]?.since ?? state?.doses[0]?.at ?? 0;
  ring(state ? state.stage : -1, Math.floor(Math.max(0, Date.now() - since) / 60000));
}

window.alarm.onState((v) => {
  state = v;
  if (v?.theme) document.documentElement.dataset.theme = v.theme;
  sound(); draw();
});
setInterval(() => { tickClock(); sound(); }, 1000);
if (!SILENT) {
  const beat = () => window.alarm.beat({ audio: audioRuns() });
  beat();
  setInterval(beat, 5000);
}
