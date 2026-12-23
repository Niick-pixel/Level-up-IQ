// #/dev/glass: every material and component in one place, so the look can be judged before it
// spreads. Only in the Preview and when running from source. The sample day is made up.
import { h, fill, toast } from '../ui/dom.js';
import { state } from '../state.js';
import { icon, ICONS } from '../ui/icons.js';
import { glass, surfaces } from '../ui/glass/lens.js';
import { measureFrames, level, applyQuality, resolve } from '../ui/glass/quality.js';
import { auroraState, setHour } from '../ui/glass/aurora.js';
import { segmented, iconButton, checkCircle, ring, dots, slider, sheet } from '../ui/kit.js';
import { waterGlass } from '../ui/water.js';
import { dateHero } from '../life/today.js';

const section = (title, note, ...kids) => h('section', { class: 'dev-sec' }, h('h2', {}, title), note ? h('p', { class: 'muted' }, note) : null, kids);
const row = (...kids) => h('div', { class: 'row', style: { gap: '14px' } }, kids);
const tile = (label, cls, ...kids) => h('div', { class: `tint dtile ${cls}` }, h('div', { class: 'label' }, label), kids);

function meter() {
  const out = h('span', { class: 'figure', style: { fontSize: '30px' } }, '…');
  const more = h('span', { class: 'muted small' });
  let on = true;
  (async function loop() {
    while (on) {
      const ms = await measureFrames(900);
      if (!on) return;
      out.textContent = `${Math.round(1000 / ms)} fps`;
      const a = auroraState();
      more.textContent = `glass ${level()} · ${surfaces()} of 6 glass surfaces on screen · aurora ${a.moving ? 'moving' : `still (${a.stoppedBy.join(', ') || 'motion is off'})`}`;
      await new Promise((r) => setTimeout(r, 500));
    }
  }());
  return { el: h('div', { class: 'row', style: { gap: '14px' } }, out, more), stop: () => { on = false; } };
}

function sampleDay() {
  const plan = [['08:00', 'Walk', '30 min', true], ['11:00', 'Team call', '45 min', true], ['13:00', 'Lunch with Sam', '1 h', false], ['16:00', 'Dentist', '40 min', false]];
  const water = waterGlass(3 / 8, 'Water');
  let n = 3;
  const count = h('span', { class: 'figure', style: { fontSize: '64px', lineHeight: 0.85 } }, '3');
  const pour = (d) => { n = Math.max(0, Math.min(8, n + d)); count.textContent = String(n); water.set(n / 8); };
  const move = ring(0.6, 'Move', h('div', { class: 'figure', style: { fontSize: '38px', lineHeight: 0.9 } }, '18'), h('div', { class: 'label' }, 'of 30 min'));
  const habits = [['Read before bed', [1, 1, 0, 1, 1, 1, 0]], ['No phone at breakfast', [1, 0, 1, 1, 1, 1, 1]], ['Stretch', [0, 0, 1, 1, 0, 1, 0]]];
  const sleep = [6.5, 7.2, 8.1, 5.9, 7.6, 8.3, 7.1];
  return h('div', { class: 'dgrid' },
    h('div', { style: { gridColumn: '1 / -1' } }, dateHero()),
    tile('Today’s plan', 'plan', h('div', { class: 'dlist' }, plan.map(([t, what, how, done]) => h('label', { class: done ? 'done' : '' }, checkCircle(what, done, (on) => { move.set(on ? 0.75 : 0.6); }), h('span', { class: 'figure' }, t), h('span', {}, what), h('span', { class: 'label' }, how))))),
    tile('Medicine', 'meds', h('div', { class: 'dose taken' }, icon('check'), h('span', { class: 'figure' }, '08:03'), h('span', {}, 'Taken')), h('div', { class: 'dose' }, icon('bell'), h('span', { class: 'figure' }, '20:00'), h('span', {}, 'Sample medicine, 1 tablet'))),
    tile('Water', 'water', h('div', { class: 'row', style: { gap: '18px', flexWrap: 'nowrap' } }, water.el, h('div', {}, count, h('div', { class: 'label', style: { margin: '6px 0 12px' } }, 'of 8 glasses'), h('div', { class: 'row', style: { gap: '6px' } }, iconButton('minus', 'One less glass', () => pour(-1)), iconButton('plus', 'One more glass', () => pour(1)))))),
    tile('Move', 'move', h('div', { style: { width: '132px', margin: '4px auto' } }, move)),
    tile('Sleep', 'sleep', h('div', { class: 'figure', style: { fontSize: '52px', lineHeight: 0.9 } }, '7.1', h('span', { class: 'label' }, ' h')), h('div', { class: 'dbars', role: 'img', 'aria-label': 'Seven nights of sleep' }, sleep.map((x) => h('i', { style: { height: `${(x / 9) * 100}%` } })))),
    tile('Habits', 'habits', h('div', { class: 'dlist' }, habits.map(([name, d]) => h('label', {}, checkCircle(name, d[6]), h('span', {}, name), dots(d, `${d.filter(Boolean).length} of the last 7 days`))))));
}

export function renderGallery(view) {
  const save = async (p) => { state.settings = await window.api.setSettings(p); applyQuality(); redrawWhy(); };
  const why = h('span', { class: 'muted small' });
  const redrawWhy = () => { why.textContent = resolve().why; };
  redrawWhy();
  const fps = meter();
  const stage = h('div', { class: 'dstage' }, 'The quick brown fox jumps over the lazy dog. 0123456789 '.repeat(14));
  const lens = glass(h('div', { class: 'dlens' }), { rim: 40, depth: 19, blur: 0.6 });
  lens.addEventListener('pointerdown', (e) => {
    const r = stage.getBoundingClientRect(); const o = lens.getBoundingClientRect();
    const dx = e.clientX - o.left; const dy = e.clientY - o.top;
    lens.setPointerCapture(e.pointerId);
    const move = (m) => { lens.style.left = `${m.clientX - r.left - dx}px`; lens.style.top = `${m.clientY - r.top - dy}px`; };
    lens.addEventListener('pointermove', move);
    lens.addEventListener('pointerup', () => lens.removeEventListener('pointermove', move), { once: true });
  });
  stage.append(lens);

  const page = h('div', { class: 'life dev' },
    h('div', { class: 'page-head' }, h('h1', {}, 'Glass gallery'), fps.el),
    h('div', { class: 'tint', style: { padding: '16px 20px', display: 'grid', gap: '12px' } },
      row(h('span', { class: 'label', style: { width: '70px' } }, 'Theme'), segmented({ label: 'Theme', options: [['night', 'Night'], ['dusk', 'Dusk'], ['forest', 'Forest'], ['sand', 'Sand']], value: state.settings.theme, onChange: (theme) => save({ theme }) })),
      row(h('span', { class: 'label', style: { width: '70px' } }, 'Glass'), segmented({ label: 'Glass', options: [['auto', 'Auto'], ['full', 'Full'], ['balanced', 'Balanced'], ['off', 'Off']], value: state.settings.glass, onChange: (g) => save({ glass: g }) }), why),
      row(h('span', { class: 'label', style: { width: '70px' } }, 'Time'), slider({ label: 'Time of day', min: 0, max: 24, step: 0.5, value: new Date().getHours(), onInput: setHour }), h('span', { class: 'muted small' }, 'The aurora follows the hour: brightest at 13:00, dimmest at 01:00.'))),

    section('A sample day', 'Made-up data, to judge the look of a full Today screen. None of this is saved.', sampleDay()),
    section('Lens', 'Drag it over the text. The middle only softens; the rim bends, with a faint colour fringe.', stage),
    section('Frost and tint', 'Frost blurs and is used for hero cards. Tint has no filter, so there can be dozens of them.',
      h('div', { class: 'row', style: { gap: '16px', alignItems: 'stretch' } }, h('div', { class: 'frost', style: { padding: '22px 26px', flex: 1 } }, h('h3', {}, 'Frost'), h('p', { class: 'muted', style: { margin: 0 } }, 'Quiet text on it still passes AA.')), h('div', { class: 'tint', style: { padding: '22px 26px', flex: 1 } }, h('h3', {}, 'Tint'), h('p', { class: 'muted', style: { margin: 0 } }, 'Quiet text on it still passes AA.')))),
    section('Controls', null, h('div', { class: 'tint', style: { padding: '20px', display: 'grid', gap: '16px' } },
      row(h('button', { class: 'btn primary big', type: 'button' }, 'Start today’s 10 minutes'), h('button', { class: 'btn primary', type: 'button' }, 'Save'), h('button', { class: 'btn', type: 'button' }, 'Cancel'), h('button', { class: 'btn danger', type: 'button' }, 'Delete'), h('button', { class: 'btn', type: 'button', disabled: true }, 'Not available')),
      row(segmented({ label: 'Tile size', options: [['s', 'S'], ['m', 'M'], ['l', 'L']], value: 'm' }), h('input', { type: 'checkbox', class: 'switch', role: 'switch', checked: true, 'aria-label': 'A switch' }), checkCircle('A check', true), checkCircle('Another check', false), dots([1, 1, 0, 1, 0, 1, 1], 'Five of the last seven days')),
      row(h('input', { type: 'text', placeholder: 'lunch with Sam 1pm', 'aria-label': 'Text field', style: { width: '260px' } }), h('select', { 'aria-label': 'A choice' }, h('option', {}, 'Quiet'), h('option', {}, 'Nudge'), h('option', {}, 'Nag')), slider({ label: 'Volume', min: 0, max: 100, value: 60 })),
      row(h('button', { class: 'btn', type: 'button', onclick: () => sheet((close) => [h('h2', {}, 'A glass dialog'), h('p', { class: 'muted' }, 'Dialogs are lenses. The page behind them bends at the edges.'), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'button', onclick: () => close(true) }, 'Got it'))], { label: 'Example dialog' }) }, 'Open a dialog'), h('button', { class: 'btn', type: 'button', onclick: () => toast('Saved.') }, 'Show a note')))),
    section('The alarm’s look', 'A picture only: nothing rings yet. The real window comes in Phase 3. The pulse takes 3 seconds, far below the 2 flashes a second limit.', h('div', { class: 'dalarm' },
      h('div', { class: 'lens-face' }, h('div', { class: 'label' }, 'Sample medicine · 1 tablet · with food'), h('div', { class: 'figure' }, '08:00'), h('p', {}, 'Time to take it'), h('button', { class: 'btn big dhold', type: 'button', tabindex: -1 }, 'Hold to mark as taken')))),
    section('Icons', null, h('div', { class: 'tint dicons' }, ICONS.map((n) => h('span', {}, icon(n), h('span', { class: 'label' }, n))))));
  const alarmFace = page.querySelector('.lens-face');
  glass(alarmFace, { rim: 46, depth: 22, blur: 5 });
  fill(view, h('link', { rel: 'stylesheet', href: 'dev/glass.css' }), page);
  return () => { fps.stop(); setHour(null); };
}
