import { book } from '../ui/pages.js';
import { h, toast, fill, fieldRow } from '../ui/dom.js';
import { state } from '../state.js';
import { playSound, SOUND_NAMES } from '../ui/sounds.js';
import { segmented, iconButton, slider, pill } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { applyQuality, resolve } from '../ui/glass/quality.js';
import { applyLook } from '../ui/look.js';
import { floatGlass } from '../ui/liquid/use.js';
import { lifeOptions } from '../life/options.js';
import { dataSection } from './data.js';
import { LOOK, BACKDROPS, TYPES, ALWAYS, cleanNav } from '../../shared/look.js';
import { MODE_LABELS } from '../../shared/difficulty.js';

const THEMES = [['night', 'Night'], ['dusk', 'Dusk'], ['forest', 'Forest'], ['sand', 'Sand'], ['day', 'Day']];
const SWATCHES = ['#b6a6ff', '#7db7ff', '#4cc9e0', '#5fd6a0', '#a6d35c', '#ffd166', '#ffa552', '#ff7f6b', '#ff8fb8', '#d18cff', '#0f6f8f', '#2f6b4f', '#8a5a00', '#a63d2f', '#6a4c93', '#5b6472'];
const PAGES = { home: 'Home', today: 'Today', plan: 'Plan', focus: 'Focus', projects: 'Projects', year: 'Year', notes: 'Notes', meds: 'Meds', me: 'Me', train: 'Train', games: 'Games', chess: 'Chess', learn: 'Learn', review: 'Review', stats: 'Stats' };
// [id, name, what's in it, icon]; the groups are the headings on the left
const GROUPS = [
  ['Look', [['look', 'Appearance', 'Theme and glass.', 'palette'], ['personal', 'Personalization', 'Colours, background, type, corners, spacing and saved setups.', 'sliders'], ['bar', 'Bar and pages', 'The order of the pages, and which ones you see.', 'panel']]],
  ['Life', [['life', 'Goals and reminders', 'Your day, your goals, and what may remind you.', 'target'], ['medicine', 'Medicine alarm', 'How it rings, and your phone as a backup.', 'meds']]],
  ['Gym', [['training', 'Training', 'Length, difficulty and games.', 'train'], ['reviews', 'Reviews and streaks', 'How often cards come back, and rest days.', 'review'], ['checkins', 'Reminders and check-ins', 'When Forty asks you to train.', 'bell'], ['channels', 'YouTube channels', 'Where Watch finds its videos.', 'video']]],
  ['App', [['window', 'Window and startup', 'Taskbar, tray, start with Windows, Focus Point.', 'window'], ['sources', 'Online sources', 'What Forty may look up, and offline mode.', 'globe'], ['keys', 'Keys and Claude', 'Optional API keys and the Claude features.', 'key'], ['keyboard', 'Keyboard', 'Every shortcut.', 'keyboard'], ['data', 'Your data', 'Backups, export, and starting over.', 'data'], ['about', 'Updates and about', 'Version, what’s new, licenses.', 'refresh']]],
];

export async function renderSettings(el, params) {
  const s = state.settings;
  const info = await window.api.info();
  const save = async (partial) => { state.settings = await window.api.setSettings(partial); };

  const select = (key, options, parse = (v) => v) => {
    const sel = h('select', { onchange: (e) => save({ [key]: parse(e.target.value) }) },
      options.map(([value, label]) => h('option', { value, selected: String(s[key]) === String(value) }, label)));
    return sel;
  };
  const toggle = (key, onChange) => h('input', {
    type: 'checkbox', class: 'switch', checked: Boolean(state.settings[key]), role: 'switch',
    onchange: async (e) => { await save({ [key]: e.target.checked }); onChange?.(e.target.checked); },
  });
  const number = (key, min, max, step = 1) => h('input', {
    type: 'number', min, max, step, value: state.settings[key], style: { width: '90px' },
    onchange: (e) => save({ [key]: Number(e.target.value) }),
  });
  const field = fieldRow;

  const glassWhy = h('span', {});
  const showWhy = () => { const q = resolve(); glassWhy.textContent = `Now ${q.level}. ${q.why}`; };
  showWhy();

  const updaterLine = h('span', { class: 'muted small' });
  const restartBtn = h('button', { class: 'btn small primary', type: 'button', hidden: true, onclick: () => window.api.installUpdate().catch((err) => toast(String(err.message).replace(/^.*Error: /, ''), 6000)) }, 'Restart to update');
  const showUpdater = (u) => {
    restartBtn.hidden = u.status !== 'ready';
    updaterLine.textContent = {
      dev: 'Running from source: no updates.',
      idle: 'Checks GitHub Releases every few hours.',
      checking: 'Checking…',
      'up-to-date': 'You have the latest version.',
      downloading: `Downloading ${u.version} (${u.progress} %)…`,
      ready: `Version ${u.version} is downloaded. It installs when you quit, or restart now.`,
      error: `Update check failed: ${u.error}`,
    }[u.status] || '';
  };
  showUpdater(await window.api.updaterState());
  const off = window.api.onUpdater(showUpdater);

  const card = (...rows) => h('div', { class: 'lg-card' }, rows);
  const lifeCard = async () => { try { const [d, cap] = await Promise.all([window.api.life.today(), window.api.life.captureKey()]); return card(lifeOptions(d, cap, toggle('morningCheckin'))); } catch (err) { return card(h('p', { class: 'g-msg bad' }, String(err.message).replace(/^.*?Error: /, ''))); } };
  const [life, online, keys, ai, channels, data] = await Promise.all([lifeCard(), onlineSection(save), keysSection(), aiSection(save), channelsSection(save), dataSection(field)]);
  const { reminders, startup } = habitSection(save, field, toggle, number);
  const key = (k, what) => field(what, null, h('span', {}, k.split(' ').map((x) => [h('kbd', {}, x), ' '])));
  const content = {
    look: [card(field('Theme', 'Day and Sand are light, the others dark.', h('div', { class: 'theme-picks', role: 'radiogroup', 'aria-label': 'Theme' }, THEMES.map(([id, name]) => h('button', { type: 'button', role: 'radio', class: 'theme-pick', 'data-theme': id, 'aria-checked': String(s.theme === id), onclick: async (e) => { for (const b of e.currentTarget.parentElement.children) b.setAttribute('aria-checked', String(b === e.currentTarget)); await save({ theme: id }); } }, h('i', {}), name))))), glassCard(save, field, glassWhy, showWhy, s), info.dev ? card(field('Glass gallery', 'Every material and component, with a frame counter.', h('a', { class: 'btn small', href: '#/dev/glass' }, 'Open'))) : null],
    personal: [personalSection(save, field)],
    bar: [barSection(save)],
    life: [life],
    medicine: [card(field('Alarm sound, escalation, waking the PC', 'They sit next to your medicines, with a test for each one.', h('a', { class: 'btn small', href: '#/life/meds' }, 'Open Meds')), field('Your phone as a backup', 'A PC can’t ring when it’s off. Your phone can.', h('a', { class: 'btn small', href: '#/life/meds' }, 'Set it up in Meds')))],
    training: [card(
      field('Daily Mix length', 'Minutes. The mix adds rounds for your weakest skills until it’s full. The shortest mix is about 9 minutes.', number('sessionMinutes', 3, 60)),
      field('Difficulty', 'Adaptive follows your skill ratings across all 10 levels. Easy, Medium, Hard and Expert keep levels in that band and still adjust to you inside it. You can always change the level before a game.', select('difficultyMode', Object.entries(MODE_LABELS))),
      field('Difficulty bias', 'Levels aim for about 75 % success. Harder aims lower, easier aims higher.', select('difficultyBias', [[-2, 'Much easier'], [-1, 'Easier'], [0, 'Balanced'], [1, 'Harder'], [2, 'Much harder']], Number)),
      field('Thinking timer', 'Seconds before hints and "show solution" unlock in a puzzle.', number('thinkingTimerSec', 0, 300, 5)),
      field('Word games language', 'The word games are in English.', select('wordLanguage', [['en', 'English']]))),
    card(field('Colour-blind mode', 'Stroop switches to a spatial version that never relies on colour.', toggle('colorblind')), field('Game sounds', 'Tones in games like Simon.', toggle('gameSounds')), field('Species quiz: Costa Rica only', 'Off: species from anywhere in the world.', toggle('speciesCostaRica')))],
    reviews: [card(
      field('Target recall', 'How much of what you review you want to remember. Higher means more frequent reviews.', select('srsRetention', [[0.8, '80 %'], [0.85, '85 %'], [0.9, '90 % (recommended)'], [0.95, '95 %']], Number)),
      field('New cards per day', 'New cards introduced each day; the rest wait for tomorrow.', number('srsNewPerDay', 0, 100))),
    card(field('Show streaks', 'Days trained in a row, on Home, Train and in Stats.', toggle('showStreaks')), field('Rest days per week', 'Days off that don’t break a streak (rolling 7 days). Rest is part of training.', select('restDaysPerWeek', [[0, 'None'], [1, 'One'], [2, 'Two'], [3, 'Three']], Number)))],
    checkins: [reminders],
    channels: [channels],
    window: [startup, h('h3', {}, 'Focus Point'), card(
      field('Keep Focus Point breaks working when maximized', 'With an auto-hidden taskbar, a maximized window looks "fullscreen" to Focus Point and it would hold your breaks. This keeps Forty one pixel short of that.', toggle('safeMaximize')),
      field('Allow fullscreen (F11)', 'Warning: true fullscreen makes Focus Point postpone its breaks while you train. Forty is screen time, not rest.', toggle('allowFullscreen'), 'warn'))],
    sources: [online],
    keys: [h('h3', {}, 'API keys (optional)'), keys, h('h3', {}, 'Claude features (optional)'), ai],
    keyboard: [card(key('Ctrl K', 'Search this space'), key('Ctrl Shift K', 'Search Life and Gym'), key('Ctrl 1', 'Go to Life'), key('Ctrl 2', 'Go to Gym'), key('Ctrl Z', 'Undo on Today'), key('Ctrl Enter', 'Sort or add what you wrote'), key('F11', 'Fullscreen, if you allow it'), field('Quick capture, from anywhere in Windows', 'You choose the keys.', h('a', { class: 'btn small', href: '#/settings/life' }, 'Goals and reminders')))],
    data: [data, h('h3', {}, 'Start over'), card(
      field('Reset stats', 'Deletes your Gym history, personal bests and skill ratings. Can’t be undone.', h('button', { class: 'btn small danger', type: 'button', onclick: async () => { if (!confirm('Delete all stats, history and ratings?')) return; await window.api.resetStats(); toast('Stats reset.'); } }, 'Reset stats')),
      field('Reset settings', 'Everything on these pages goes back to how it came. Your data stays.', h('button', { class: 'btn small', type: 'button', onclick: async () => { if (!confirm('Put all settings back to how they came?')) return; state.settings = await window.api.resetSettings(); location.reload(); } }, 'Reset settings')))],
    about: [card(field(`${info.name} ${info.version}`, updaterLine, h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', onclick: () => window.api.checkForUpdates() }, 'Check now'), restartBtn)), field('Update by itself', 'Downloads in the background and installs when you quit.', toggle('autoUpdate')),
      field('What’s new', null, h('a', { class: 'btn small', href: '#/whats-new' }, 'Open')), field('Attributions and licenses', null, h('a', { class: 'btn small', href: '#/licenses' }, 'Open')))],
  };

  const leave = () => { if (state.cameFrom) location.hash = state.cameFrom; else location.hash = '#/life/home'; };
  const all = GROUPS.flatMap(([, xs]) => xs); let at = all.some(([id]) => id === params?.id) ? params.id : 'look';
  const nav = new Map(all.map(([id, name, , ic]) => [id, h('a', { href: `#/settings/${id}` }, icon(ic), name)]));
  const parts = new Map(all.map(([id, name, about]) => [id, h('section', { class: 'set-part', 'aria-label': name }, h('header', { class: 'row' }, h('div', { class: 'grow' }, h('h2', {}, name), h('p', { class: 'muted' }, about)), h('button', { class: 'btn primary', type: 'button', onclick: leave }, 'Done')), content[id])]));
  const none = h('p', { class: 'muted', hidden: true, role: 'status' }, 'Nothing found. Try another word.');
  const find = h('input', { type: 'search', placeholder: 'Search settings', 'aria-label': 'Search settings', oninput: () => show() });
  function show() {
    const q = find.value.trim().toLowerCase(); let hits = 0;
    for (const [id, part] of parts) {
      const rows = [...part.querySelectorAll('.field')]; const whole = q && part.querySelector('h2').textContent.toLowerCase().includes(q); let any = Boolean(whole);
      for (const r of rows) { const on = !q || whole || r.textContent.toLowerCase().includes(q); r.hidden = !on; any ||= Boolean(q && on); }
      part.hidden = q ? !any : id !== at; part.classList.toggle('found', Boolean(q)); if (any) hits++;
      const a = nav.get(id); a.classList.toggle('faint', Boolean(q && !any)); if (!q && id === at) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    none.hidden = !q || hits > 0;
    unbook?.(); if (main.isConnected) unbook = book(q ? main : parts.get(at)); // it fits, or turns into pages
  }
  const main = h('div', { class: 'set-main' }, none, [...parts.values()]); let unbook = null;
  const page = h('div', { class: 'page settings fills' }, h('aside', { class: 'lg-card set-nav' }, h('h1', {}, 'Settings'), find, h('nav', { 'aria-label': 'Settings' }, GROUPS.map(([name, xs]) => [h('div', { class: 'label' }, name), xs.map(([id]) => nav.get(id))]))), main);
  page.addEventListener('click', (e) => { // switching stays on this page, so nothing has to load again
    const id = e.target.closest('a')?.getAttribute('href')?.match(/^#\/settings\/([a-z]+)$/)?.[1];
    if (!id || !parts.has(id)) return;
    e.preventDefault(); at = id; find.value = ''; history.replaceState(null, '', `#/settings/${id}`); show();
  });
  el.append(page);
  show();
  return () => { preview?.destroy(); preview = null; unbook?.(); off(); applyLook(); }; // a preview that wasn't saved is taken back
}

/** Glass: how much of it, and how clear, with something behind to try it on. */
let preview = null;
function glassCard(save, field, why, showWhy, s) {
  const drop = h('div', { class: 'glass-drop' }, 'Glass'); const say = h('span', { class: 'figure' }, `${s.look.clarity}`);
  const clear = slider({ label: 'Clear glass', min: 0, max: 100, step: 5, value: s.look.clarity, onInput: (v) => { say.textContent = String(v); applyLook({ ...state.settings.look, clarity: v }); } });
  clear.addEventListener('change', () => save({ look: { clarity: Number(clear.value) } }));
  const stage = h('div', { class: 'glass-stage', role: 'img', 'aria-label': 'A piece of glass over text and lines' }, h('div', { class: 'figure', 'aria-hidden': 'true' }, 'Forty bends what is behind it'), h('div', { class: 'stripes', 'aria-hidden': 'true' }), drop);
  preview = floatGlass(drop); // the kit draws it as soon as it has a size
  stage.addEventListener('pointermove', (e) => { const r = stage.getBoundingClientRect(); const w = drop.offsetWidth; drop.style.left = `${Math.min(r.width - w - 6, Math.max(6, e.clientX - r.left - w / 2))}px`; });
  return h('div', { class: 'glass-demo' }, stage, h('div', { class: 'lg-card' },
    field('Clear glass', 'Left is milky, right is as clear as it can be while text stays readable. The bar above changes as you move it.', h('div', { class: 'row' }, clear, say)),
    field('Quality', why, segmented({ label: 'Glass', options: [['auto', 'Auto'], ['full', 'Full'], ['balanced', 'Balanced'], ['off', 'Off']], value: s.glass, onChange: async (v) => { await save({ glass: v }); applyQuality(); showWhy(); } }))));
}

function personalSection(save, field) {
  const box = h('div', { class: 'personal' });
  const draw = () => {
    const l = state.settings.look; const set = async (patch) => { await save({ look: patch }); applyLook(); draw(); };
    const accent = (k, name) => field(name, 'Any colour works: Forty shifts it until text on it is readable.', h('div', { class: 'swatches', role: 'group', 'aria-label': name }, h('button', { class: 'chip', type: 'button', 'aria-pressed': String(!l[k]), onclick: () => set({ [k]: '' }) }, 'The theme’s'),
      SWATCHES.map((c) => h('button', { class: 'swatch', type: 'button', 'aria-label': `Colour ${c}`, 'aria-pressed': String(l[k] === c), style: { background: c }, onclick: () => set({ [k]: c }) })), h('label', { class: 'row small' }, 'Any', h('input', { type: 'color', value: l[k] || '#b6a6ff', 'aria-label': `${name}, any colour`, onchange: (e) => set({ [k]: e.target.value }) }))));
    const range = (k, name, hint, min, max, step = 5, live = true) => { const say = h('span', { class: 'figure' }, `${l[k]}%`); const i = slider({ label: name, min, max, step, value: l[k], onInput: (v) => { say.textContent = `${v}%`; if (live) applyLook({ ...state.settings.look, [k]: v }); } }); i.addEventListener('change', () => save({ look: { [k]: Number(i.value) } })); return field(name, hint, h('div', { class: 'row' }, i, say)); };
    const name = h('input', { type: 'text', placeholder: 'Name this setup', 'aria-label': 'Name this setup', maxlength: 40 }); const { setups } = state.settings;
    fill(box,
      h('div', { class: 'lg-card' }, accent('accentLife', 'Life’s colour'), accent('accentGym', 'Gym’s colour')),
      h('div', { class: 'lg-card' }, field('Background', 'Forty is the wallpaper, light or dark with your theme. One colour is a wash of the accent. Plain is quiet.', segmented({ label: 'Background', options: BACKDROPS, value: l.backdrop, onChange: (v) => set({ backdrop: v }) })),
        field('Type', 'System uses Windows’ own letters.', h('div', { class: 'type-picks', role: 'radiogroup', 'aria-label': 'Type' }, TYPES.map(([id, n]) => h('button', { type: 'button', role: 'radio', class: `btn type-${id}`, 'aria-checked': String(l.type === id), onclick: () => set({ type: id }) }, `${n} Aa 12`)))),
        range('size', 'Size of everything', 'Text and controls together. It changes when you let go.', 85, 125, 5, false), range('radius', 'Round corners', null, 20, 160), range('space', 'Space between cards', null, 60, 160)),
      h('div', { class: 'lg-card' }, h('div', { class: 'field' }, h('div', {}, h('div', {}, 'Saved setups'), h('div', { class: 'hint' }, 'Theme, colours, bar and where your cards are, under one name. Today’s cards aren’t part of it.')),
        h('div', { class: 'setups' }, setups.map((x, i) => h('div', { class: 'row' }, h('i', { class: 'setup-dot', 'data-theme': x.theme, style: x.look.accentLife ? { background: x.look.accentLife } : null }), h('b', { class: 'grow' }, x.name), pill('Use it', async () => { const { name: _n, ...all } = x; await save(all); applyLook(); draw(); toast(`Now using “${x.name}”.`); }), iconButton('close', `Delete “${x.name}”`, async () => { await save({ setups: setups.filter((_, j) => j !== i) }); draw(); }, { class: 'icon-btn mini' }))),
          h('form', { class: 'row', onsubmit: async (e) => { e.preventDefault(); const n = name.value.trim(); if (!n) { name.focus(); return; } if (setups.length >= 12) { toast('Twelve is the limit. Delete one first.'); return; } const { theme, look, nav, boards } = state.settings; await save({ setups: [...setups.filter((x) => x.name !== n), { name: n, theme, look, nav, boards }] }); draw(); toast(`Saved as “${n}”.`); } }, name, h('button', { class: 'btn small', type: 'submit' }, 'Save this one')))),
      field('Back to how it came', 'Colours, type, corners, spacing and glass. Your cards stay where they are.', pill('Reset the look', () => set({ ...LOOK })))));
  };
  draw();
  return box;
}

function barSection(save) {
  const box = h('div', { class: 'bar-lists' });
  const draw = () => {
    const nav = cleanNav(state.settings.nav); const at = document.activeElement?.getAttribute('aria-label');
    const put = async (space, list) => { await save({ nav: { ...nav, [space]: list } }); draw(); };
    fill(box, [['life', 'Life'], ['gym', 'Gym']].map(([space, title]) => h('div', { class: 'lg-card' }, h('h3', {}, title), nav[space].map((n, i) => {
      const move = (d) => { const l = [...nav[space]]; const [x] = l.splice(i, 1); l.splice(i + d, 0, x); return put(space, l); }; const name = PAGES[n.id];
      return h('div', { class: 'field bar-row' }, h('div', { class: 'row' }, icon(n.id), name), h('div', { class: 'row' }, iconButton('left', `Move ${name} earlier`, () => move(-1), { class: 'icon-btn mini up', disabled: i === 0 }), iconButton('right', `Move ${name} later`, () => move(1), { class: 'icon-btn mini up', disabled: i === nav[space].length - 1 }),
        ALWAYS.includes(n.id) ? h('span', { class: 'label' }, 'Always there') : h('input', { type: 'checkbox', class: 'switch', role: 'switch', 'aria-label': `Show ${name}`, checked: !n.off, onchange: (e) => put(space, nav[space].map((x) => (x.id === n.id ? { ...x, off: !e.target.checked } : x))) })));
    }), h('p', { class: 'small muted', style: { margin: '10px 0 0' } }, 'A hidden page still opens from search (Ctrl K).'))));
    if (at) [...box.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === at)?.focus({ preventScroll: true });
  };
  draw();
  return box;
}

async function onlineSection(save) {
  const box = h('div', { class: 'lg-card' });
  const fmtBytes = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`);
  async function draw() {
    const [{ offline, providers }, size] = await Promise.all([window.api.providers(), window.api.cacheSize()]);
    const s = state.settings;
    const offlineToggle = h('input', {
      type: 'checkbox', class: 'switch', role: 'switch', checked: offline,
      onchange: async (e) => { await save({ offlineMode: e.target.checked }); draw(); },
    });
    const rows = providers.map((p) => {
      const status = p.id === 'youtubeapi' && s.providers[p.id] !== false && !p.enabled ? 'Needs your API key (see Keys and Claude)' : !p.enabled ? 'Off' : p.lockedFor ? 'Resting (asked us to slow down)' : p.lastError ? `Last try failed: ${p.lastError}` : p.requests ? 'Working' : 'Ready';
      const toggle = h('input', {
        type: 'checkbox', class: 'switch', role: 'switch', checked: s.providers[p.id] !== false, disabled: offline || null,
        onchange: async (e) => { await save({ providers: { [p.id]: e.target.checked } }); draw(); },
      });
      return fieldRow(p.name, `${p.license} · ${status}`, toggle);
    });
    fill(box, 
      fieldRow('Offline mode', 'Never go online. Everything still works from the keyword bank and anything already cached.', offlineToggle),
      ...rows,
      h('div', { class: 'field' },
        h('div', {}, h('div', {}, 'Cache'), h('div', { class: 'hint' }, `${fmtBytes(size)} of saved summaries, facts and images (kept for offline use).`)),
        h('div', {}, h('button', { class: 'btn small', type: 'button', onclick: async () => { await window.api.clearCache(); toast('Cache cleared.'); draw(); } }, 'Clear cache'))));
  }
  await draw();
  return box;
}

/** Keys are encrypted by the system (Windows DPAPI) and never shown again, only "set" / "not set". */
async function keysSection() {
  const box = h('div', { class: 'lg-card' });
  const help = {
    youtube: ['Lets the Watch step search all of YouTube for a keyword (100 searches a day are free; Forty uses at most 20). Without it, suggestions come from your channels and the Internet Archive.', 'https://developers.google.com/youtube/v3/getting-started'],
    nasa: ['Only needed if the shared demo key runs out (50 requests a day per computer) in the space quiz.', 'https://api.nasa.gov/'],
    anthropic: ['For the optional Claude features below. Billed to your own Anthropic account, pay per use.', 'https://platform.claude.com/'],
  };
  async function draw() {
    const st = await window.api.secretsStatus();
    if (!st.available) {
      fill(box, h('p', { class: 'muted' }, 'This system can’t encrypt secrets, so API keys can’t be stored. Everything else works without them.'));
      return;
    }
    fill(box, Object.entries(st.keys).map(([name, k]) => {
      const input = h('input', { type: 'password', placeholder: k.set ? '•••••••• (set)' : 'Paste your key', autocomplete: 'off', spellcheck: 'false', 'aria-label': k.label, style: { width: '220px' } });
      const saveKey = async (value) => {
        try {
          await window.api.setSecret(name, value);
          toast(value ? 'Key saved (encrypted).' : 'Key removed.');
          draw();
          window.dispatchEvent(new Event('mg:keys-changed'));
        } catch (err) {
          toast(String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''));
        }
      };
      return h('div', { class: 'field' },
        h('div', {}, h('div', {}, k.label), h('div', { class: 'hint' }, help[name][0], ' ', h('a', { href: '#', onclick: (e) => { e.preventDefault(); window.api.openExternal(help[name][1]); } }, 'How to get one'))),
        h('div', { class: 'row' }, input,
          h('button', { class: 'btn small', type: 'button', onclick: () => input.value.trim() && saveKey(input.value.trim()) }, 'Save'),
          k.set ? h('button', { class: 'btn small ghost', type: 'button', onclick: () => saveKey('') }, 'Remove') : ''));
    }));
  }
  await draw();
  return box;
}

/** Curated channels on/off, plus your own (by channel ID). */
async function channelsSection(save) {
  const box = h('div', { class: 'lg-card' });
  const domains = await window.api.keywordDomains();
  async function draw() {
    const { curated } = await window.api.channels();
    const ch = state.settings.channels;
    const off = new Set(ch.disabled);
    const setChannels = async (next) => { await save({ channels: next }); draw(); };
    const rows = curated.map((c) => h('label', { class: 'check chan' },
      h('input', { type: 'checkbox', checked: !off.has(c.id), onchange: (e) => setChannels({ ...ch, disabled: e.target.checked ? ch.disabled.filter((x) => x !== c.id) : [...ch.disabled, c.id] }) }),
      ' ', c.name));
    const idInput = h('input', { type: 'text', placeholder: 'Channel ID (starts with UC…)', 'aria-label': 'Channel ID', style: { width: '260px' } });
    const nameInput = h('input', { type: 'text', placeholder: 'Name', 'aria-label': 'Channel name', style: { width: '160px' } });
    const domainSel = h('select', { 'aria-label': 'Topic' }, domains.map((d) => h('option', { value: d.id }, d.label)));
    fill(box,
      h('p', { class: 'muted small' }, 'Videos come from these channels’ public feeds. Untick the ones you don’t want.'),
      h('div', { class: 'chan-grid' }, rows),
      ch.custom.length ? h('div', { style: { marginTop: '12px' } }, h('div', {}, 'Your channels'), ch.custom.map((c) => h('div', { class: 'row' },
        h('span', {}, `${c.name} `, h('span', { class: 'muted small' }, c.id)),
        h('button', { class: 'btn small ghost', type: 'button', onclick: () => setChannels({ ...ch, custom: ch.custom.filter((x) => x.id !== c.id) }) }, 'Remove')))) : '',
      h('div', { class: 'row', style: { marginTop: '12px' } }, idInput, nameInput, domainSel,
        h('button', { class: 'btn small', type: 'button', onclick: () => {
          const id = idInput.value.trim();
          if (!/^UC[A-Za-z0-9_-]{22}$/.test(id)) { toast('A channel ID is 24 characters and starts with UC (find it in the channel’s page source or “About → Share channel”).'); return; }
          if (ch.custom.some((x) => x.id === id) || curated.some((x) => x.id === id)) { toast('Already in the list.'); return; }
          setChannels({ ...ch, custom: [...ch.custom, { id, name: nameInput.value.trim() || id, domains: [domainSel.value] }] });
        } }, 'Add channel')));
  }
  await draw();
  return box;
}

let redrawAi = () => {};
window.addEventListener('mg:keys-changed', () => redrawAi());

async function aiSection(save) {
  const box = h('div', { class: 'lg-card' });
  async function draw() {
    const st = await window.api.aiStatus();
    const toggle = h('input', {
      type: 'checkbox', class: 'switch', role: 'switch', checked: st.turnedOn, 'aria-label': 'Claude features',
      onchange: async (e) => { await save({ aiEnabled: e.target.checked }); draw(); },
    });
    const line = !st.turnedOn ? 'Off. Everything in Forty works without it.'
      : !st.keySet ? 'On, but no key yet: add your Anthropic API key above.'
        : !st.enabled ? 'On, but offline mode is on.'
          : `Ready · ${st.requestsToday} of ${st.dailyLimit} requests today${st.lastError ? ` · last error: ${st.lastError}` : ''}`;
    fill(box,
      h('div', { class: 'field' },
        h('div', {}, h('div', {}, 'Use Claude'), h('div', { class: 'hint' }, line)),
        h('div', {}, toggle)),
      h('ul', { class: 'muted small', style: { margin: '6px 0 0', paddingLeft: '18px' } },
        h('li', {}, 'Explain it back: Claude grades your explanation for understanding, not just matching words.'),
        h('li', {}, 'Socratic mode: talk a topic through with a tutor that only asks questions and never gives the answer.'),
        h('li', {}, 'Riddles and extra quiz questions written for any keyword, based on its Wikipedia summary.')),
      h('p', { class: 'muted small', style: { marginTop: '8px' } },
        'Privacy: only when you use one of these, Forty sends the topic, its Wikipedia summary and what you wrote for that exercise to Anthropic (api.anthropic.com), with your key. Nothing else from your data, and nothing in the background. Anthropic\'s ',
        h('a', { href: '#', onclick: (e) => { e.preventDefault(); window.api.openExternal('https://www.anthropic.com/legal/privacy'); } }, 'privacy policy'),
        ' applies to what you send. Claude can make mistakes; its questions are marked.'));
  }
  await draw();
  redrawAi = () => box.isConnected && draw();
  return box;
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const CLOSE = 'Reminders only work while Forty is running. “Minimize” keeps its button (and today’s progress) on the taskbar; “Hide in the tray” keeps only the tray icon.';
const TRAY = 'Right-click it for a check-in, the Daily Mix or reviews. Windows 11 may tuck new tray icons behind the ^ arrow: drag it onto the taskbar to keep it visible.';
const START = 'Starts minimized on the taskbar (or hidden in the tray), so reminders work from the moment you log in. To pin it, right-click Forty on the taskbar and choose “Pin to taskbar” (Windows only lets you do that yourself).';

/** Two cards that change together: when to remind you, and how Forty stays running. */
function habitSection(save, field, toggle, number) {
  const reminders = h('div', { class: 'lg-card' }); const startup = h('div', { class: 'lg-card' });
  const draw = () => {
    const s = state.settings;
    const set = async (partial) => { await save(partial); draw(); };
    const allOn = s.dailyReminder && s.trayIcon && s.launchAtLogin;
    const master = h('input', {
      type: 'checkbox', class: 'switch', role: 'switch', checked: allOn, 'aria-label': 'Always on',
      onchange: (e) => set({ dailyReminder: e.target.checked, trayIcon: e.target.checked, launchAtLogin: e.target.checked }),
    });

    // reminder times
    const timeInput = h('input', { type: 'time', value: '12:00', 'aria-label': 'New reminder time' });
    const times = h('div', { class: 'time-list' },
      s.reminderTimes.map((t) => h('span', { class: 'chip' }, t,
        h('button', { class: 'btn small ghost', type: 'button', 'aria-label': `Remove ${t}`, onclick: () => set({ reminderTimes: s.reminderTimes.filter((x) => x !== t) }) }, '×'))),
      s.reminderTimes.length < 6 ? h('span', { class: 'row' }, timeInput,
        h('button', { class: 'btn small', type: 'button', onclick: () => timeInput.value && set({ reminderTimes: [...s.reminderTimes, timeInput.value] }) }, 'Add')) : null);
    const days = h('div', { class: 'weekdays', role: 'group', 'aria-label': 'Days' }, DAY_LABELS.map((label, d) => h('button', {
      class: 'chip', type: 'button', 'aria-pressed': String(s.reminderDays.includes(d)),
      onclick: () => set({ reminderDays: s.reminderDays.includes(d) ? s.reminderDays.filter((x) => x !== d) : [...s.reminderDays, d] }),
    }, label)));

    const sound = h('select', { 'aria-label': 'Reminder sound', onchange: (e) => { set({ reminderSound: e.target.value }); playSound(e.target.value, s.reminderVolume); } },
      SOUND_NAMES.map((n) => h('option', { value: n, selected: n === s.reminderSound }, n === 'none' ? 'No sound' : n[0].toUpperCase() + n.slice(1))));
    const volume = slider({ label: 'Volume', min: 0, max: 1, step: 0.05, value: s.reminderVolume });
    volume.addEventListener('change', () => { set({ reminderVolume: Number(volume.value) }); playSound(s.reminderSound, Number(volume.value)); });
    const closing = h('select', { 'aria-label': 'When you close the window', onchange: (e) => set({ closeAction: e.target.value }) },
          [['minimize', 'Minimize to the taskbar'], ['tray', 'Hide in the tray'], ['quit', 'Quit (no reminders)']]
            .map(([v, label]) => h('option', { value: v, selected: s.closeAction === v }, label)));
    const timeField = (key) => h('input', { type: 'time', value: s[key], 'aria-label': key, onchange: (e) => set({ [key]: e.target.value }) });

    fill(startup,
      field('Always on', 'One switch for reminders, the tray icon and start with Windows. Forty then stays running all day and reminds you at your times. On by default.', master),
      field('When you close the window', CLOSE, closing),
      field('Tray icon', TRAY, toggle('trayIcon', draw)),
      field('Open Forty on', 'The page you see first. The morning check-in still comes before it, if it’s on.', segmented({ label: 'Open Forty on', options: [['home', 'Home'], ['today', 'Today'], ['last', 'Where I left off']], value: state.settings.openOn, onChange: (v) => save({ openOn: v }) })),
      field('Start with Windows', START, toggle('launchAtLogin', draw)),
      field('Progress on the taskbar button', 'Fills toward today’s goal; turns yellow with an orange dot when a check-in is waiting.', toggle('taskbarProgress')));
    fill(reminders,
      field('Reminders', 'A notification with Forty’s own sound at each time below. Training already done since the last reminder counts, so it only asks when you haven’t.', toggle('dailyReminder', draw)),
      s.dailyReminder ? h('div', {},
        field('Times', 'Up to 6 a day.', times),
        field('Days', null, days),
        field('Sound', 'Played by Forty itself, so it’s different from other notifications.', h('div', { class: 'row' }, sound, volume,
          h('button', { class: 'btn small', type: 'button', onclick: () => window.api.testReminder() }, 'Test'))),
        field('Check-in length', 'Minutes of training that complete a check-in (any game, review or keyword session counts).', number('checkinMinutes', 1, 60)),
        field('Mandatory check-ins', 'Brings Forty to the front and reminds you again every few minutes until the check-in is done, with a limited number of snoozes. Note: it can interrupt whatever you’re doing, including a Focus Point break.',
          toggle('checkinMandatory', draw), 'warn'),
        s.checkinMandatory ? field('Remind again every', 'Minutes, while a check-in is waiting.', number('snoozeMinutes', 2, 60)) : null,
        s.checkinMandatory ? field('Snoozes per check-in', null, number('maxSnoozes', 0, 10)) : null,
        field('Quiet hours', 'No reminders in this window. Clear both to turn quiet hours off.', h('div', { class: 'row' }, timeField('quietStart'), h('span', { class: 'muted' }, 'to'), timeField('quietEnd')))) : null,
      field('Daily goal', 'Minutes a day. Shown on Home, in the tray and as a progress bar on the taskbar button.', number('dailyGoalMinutes', 1, 240)));
  };
  draw();
  return { reminders, startup };
}
