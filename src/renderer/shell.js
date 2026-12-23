// The window around both spaces: the Life | Gym switch, navigation, search and routing.
import { h, clear, fill, toast } from './ui/dom.js';
import { state, continueAt } from './state.js';
import { canonical, spaceOf, isTraining, resumePath, HOME } from '../shared/routes.js';
import { startQuality, applyQuality } from './ui/glass/quality.js';
import { startAurora, readPalette, still } from './ui/glass/aurora.js';
import { glass } from './ui/glass/lens.js';
import { segmented, iconButton, sheet, slideThumb, BAR } from './ui/kit.js';
import { icon, logo } from './ui/icons.js';
import { motion } from './ui/motion.js';
import { playSound } from './ui/sounds.js';
import { life } from './life/index.js';
import * as gym from './gym/index.js';
import { renderSettings } from './views/settings.js';
import { renderLicenses } from './views/misc.js';
import { tellIssues } from './views/data.js';
import { renderWhatsNew } from './views/whats-new.js';
import { renderWelcome } from './views/welcome.js';
import { note } from './ui/notice.js';
import { applyLook } from './ui/look.js';
import { startPress } from './ui/press.js';
import { openAdd } from './life/add.js';
import { nowPanel } from './life/now.js';
import { fit, pager, startPager } from './ui/pages.js';

const view = document.getElementById('view');
const root = document.documentElement;
const spaces = {}; // life, gym → { nav, routes, search }
let routes = [
  [/^\/settings(?:\/([a-z]+))?$/, 'settings', renderSettings],
  [/^\/licenses$/, 'settings', renderLicenses],
  [/^\/whats-new$/, 'settings', renderWhatsNew],
  [/^\/welcome$/, 'settings', renderWelcome],
];

let space = 'life';
let page = ''; // the path on screen
let cleanup = null;
let unfit = null; // stops what keeps the page inside the window
let renderId = 0;

// Each space reopens where you left it. Losing this only costs a click, so it isn't in settings.
const last = {
  get: (s) => { try { return localStorage.getItem(`last.${s}`) || HOME[s]; } catch { return HOME[s]; } },
  set: (s, path) => { try { localStorage.setItem(`last.${s}`, resumePath(path)); } catch { /* fine */ } },
};
const go = (path) => { location.hash = `#${path}`; };

// ---- the bar
const brand = h('a', { class: 'brand', href: '#/life/home', title: 'Home' }, logo(), h('span', {}, 'Forty'));
const sw = segmented({ label: 'Space', lens: true, options: [['life', 'Life'], ['gym', 'Gym']], value: 'life', onChange: (s) => go(last.get(s)) });
sw.classList.add('space-switch');
const dockThumb = h('span', { class: 'thumb', 'aria-hidden': 'true' });
const dock = h('nav', { class: 'dock', 'aria-label': 'Pages' });
const placeDock = () => slideThumb(dock, dockThumb, dock.querySelector('[aria-current="page"]'));
const settingsBtn = iconButton('settings', 'Settings', () => go('/settings'));

// Life: anything on your mind, in one line. Gym: today's training.
const newBtn = h('button', { class: 'btn primary small new', type: 'button', onclick: () => (space === 'gym' ? go('/gym/train/mix?go=1') : openAdd()) }, icon('plus'), h('span', {}, 'New'));

function fillDock() {
  const order = state.settings.nav[space].filter((n) => !n.off).map((n) => spaces[space].nav.find((p) => p.id === n.id)).filter(Boolean);
  fill(dock, dockThumb, order.map((n) => h('a', { href: n.href, 'data-nav': n.id, title: n.label }, icon(n.id), h('span', {}, n.label))));
  delete dockThumb.dataset.placed;
}

function buildBar() {
  const tools = h('div', { class: 'tools' }, newBtn, iconButton('search', 'Search (Ctrl+K)', () => openSearch()), settingsBtn);
  const bar = document.querySelector('.bar');
  bar.append(brand, h('span', { class: 'bar-left' }, sw), dock, tools);
  bar.addEventListener('dblclick', (e) => { if (!e.target.closest('.lens')) window.api.toggleMaximize(); });
  glass(dock, BAR);
  glass(tools, BAR);
  new ResizeObserver(placeDock).observe(dock);
}

function showSpace(s, navId) {
  if (space !== s || !dock.childElementCount) {
    document.querySelectorAll('.toast').forEach((t) => t.remove()); // a note from one space never shows in the other
    space = s;
    root.dataset.space = s;
    brand.href = `#${HOME[s]}`;
    fillDock();
    sw.set(s);
    fill(newBtn, icon(s === 'gym' ? 'play' : 'plus'), h('span', {}, s === 'gym' ? 'Train' : 'New'));
    newBtn.setAttribute('aria-label', s === 'gym' ? 'Train: start today’s training' : 'New: add something');
    applyLook();
  }
  dock.querySelectorAll('a').forEach((a) => (a.dataset.nav === navId ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (navId === 'settings') settingsBtn.setAttribute('aria-current', 'page'); else settingsBtn.removeAttribute('aria-current');
  placeDock();
  tab.show(space === 'life' && navId !== 'settings' && state.settings.welcomed);
}
const tab = nowPanel();

// ---- updates and other notes about the app, in both spaces
let update = null;
let info = null;
let noteEl = null;
function showNote() {
  noteEl?.remove();
  noteEl = null;
  if (!info || !spaceOf(page) || isTraining(page) || !state.settings.welcomed) return;
  noteEl = note(state.settings, update, info);
  if (noteEl) view.prepend(noteEl);
}

// ---- the morning check-in opens by itself the first time you're in Life that day, and only then
let greeted = '';
async function greet(path) {
  if (!state.settings.welcomed) greeted = new Date().toDateString(); // the day of the tour, you land where you chose
  if (!state.settings.morningCheckin || !state.settings.welcomed || !['/life/home', '/life/today'].includes(path)) return false;
  const today = new Date().toDateString(); if (greeted === today || document.querySelector('dialog[open]') || !document.hasFocus()) return false;
  if (!await window.api.life.morningDue().catch(() => false)) return false;
  if (canonical(location.hash).split('?')[0] !== path) return false; // you went somewhere else meanwhile
  greeted = today; go('/life/morning'); return true;
}

// ---- routing
async function route() {
  const full = canonical(location.hash);
  if (location.hash !== `#${full}`) history.replaceState(null, '', `#${full}`); // old links become new ones
  const [path, query = ''] = full.split('?');
  const qs = new URLSearchParams(query);
  const found = routes.map(([re, nav, fn]) => ({ m: re.exec(path), nav, fn })).find((r) => r.m);
  const id = ++renderId;

  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  unfit?.(); unfit = null; pager.clear();
  motion.stopAll(); // nothing keeps moving after its page is gone
  clear(view);
  page = path;
  if (!path.startsWith('/settings')) state.cameFrom = `#${full}`; // where Done in Settings goes back to
  const s = spaceOf(path);
  showSpace(s || space, found?.nav);
  if (s && found) last.set(s, full);
  still('game', /^\/gym\/play\//.test(path));

  if (!found) {
    view.append(h('div', { class: 'page' }, h('p', {}, 'Page not found. '), h('a', { href: `#${HOME[space]}` }, 'Go back to the start')));
    return;
  }
  try {
    const c = await found.fn(view, { id: found.m[1], get: (k) => qs.get(k) });
    if (id !== renderId) {
      if (typeof c === 'function') c(); // navigated away while loading
      return;
    }
    cleanup = c;
    showNote();
    unfit = fit(view, path);
    greet(path);
    if (s === 'gym') continueAt.set(path, view.querySelector('h1')?.textContent);
  } catch (err) {
    console.error(err);
    view.append(h('div', { class: 'page' }, h('p', { class: 'g-msg bad' }, `Something went wrong: ${err.message}`)));
  }
  view.focus({ preventScroll: true });
}

// ---- search: Ctrl+K looks in this space, Ctrl+Shift+K in both
let searching = false;
async function openSearch(both = false) {
  if (searching) return;
  searching = true;
  const where = both ? ['life', 'gym'] : [space];
  const hint = both ? 'Search Life and Gym' : space === 'gym' ? 'Search games and keywords' : 'Search Life';
  const href = await sheet((close) => {
    const input = h('input', { type: 'text', placeholder: hint, 'aria-label': hint, 'aria-controls': 'found', autofocus: true, autocomplete: 'off', spellcheck: 'false' });
    const list = h('ul', { id: 'found', role: 'listbox', 'aria-label': 'Results' });
    let items = []; let at = 0; let turn = 0;
    const mark = () => [...list.children].forEach((li, i) => { li.setAttribute('aria-selected', String(i === at)); if (i === at) li.scrollIntoView({ block: 'nearest' }); });
    const update = async () => {
      const q = input.value.trim();
      const mine = ++turn;
      const found = q ? (await Promise.all(where.map((s) => spaces[s].search(q)))).flat() : [];
      if (mine !== turn) return; // a newer search is on its way
      items = found; at = 0;
      fill(list, items.length ? items.map((it) => h('li', { role: 'option', onclick: () => close(it.href) }, h('span', {}, it.label), h('span', { class: 'label' }, it.kind)))
        : q ? h('li', { class: 'muted' }, 'Nothing found') : null);
      mark();
    };
    input.addEventListener('input', update);
    input.addEventListener('keydown', (e) => {
      const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (d && items.length) { e.preventDefault(); at = (at + d + items.length) % items.length; mark(); }
      if (e.key === 'Enter' && items[at]) { e.preventDefault(); close(items[at].href); }
    });
    return [h('div', { class: 'field-row' }, icon('search'), input, h('kbd', {}, 'Esc')), list];
  }, { cls: 'finder', label: hint });
  searching = false;
  if (href) location.hash = href;
}

function keys(e) {
  if (e.key === 'F11') {
    e.preventDefault();
    window.api.setFullscreen(!window.__fullscreen).then((on) => { window.__fullscreen = on; });
    return;
  }
  if (!e.ctrlKey || e.altKey) return;
  const s = { 1: 'life', 2: 'gym' }[e.key];
  if (s && !e.shiftKey) { e.preventDefault(); if (s !== space || !spaceOf(page)) go(last.get(s)); }
  if (e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(e.shiftKey); }
}

/** A training reminder: Gym's sound, and in Gym a note. Life never shows training. */
function onReminder(r) {
  playSound(r.sound, r.volume);
  if (isTraining(page)) toast(`It’s ${r.time}: check-in time. What you’re doing now counts.`, 5000);
  else if (r.mandatory || r.open) go('/gym/train/checkin');
  else if (space === 'gym') toast(`It’s ${r.time}: time for a ${r.minutes}-minute check-in.`, 6000);
}

async function main() {
  const [settings, about, updater] = await Promise.all([window.api.getSettings(), window.api.info(), window.api.updaterState().catch(() => null)]);
  info = about;
  update = updater;
  state.settings = settings;
  root.dataset.theme = settings.theme;
  document.title = info.name;
  spaces.life = life();
  spaces.gym = gym;
  routes = [...spaces.life.routes, ...gym.routes, ...routes];
  if (info.dev) routes.push([/^\/dev\/glass$/, 'dev', async (v, p) => (await import('./dev/glass.js')).renderGallery(v, p)]);

  startQuality(info);
  startAurora();
  applyLook();
  startPress();
  buildBar();
  still('battery', info.onBattery);
  window.api.onBattery((on) => still('battery', on));
  window.api.onBlur(() => { still('unfocused', true); root.dataset.idle = ''; });
  window.api.onFocus(() => { still('unfocused', false); delete root.dataset.idle; greet(page.split('?')[0]); });
  window.api.onSettings((s) => {
    const themed = s.theme !== root.dataset.theme; const barred = JSON.stringify(s.nav) !== JSON.stringify(state.settings.nav);
    state.settings = s;
    root.dataset.theme = s.theme;
    applyLook();
    if (themed) readPalette();
    if (barred) { const now = dock.querySelector('[aria-current]')?.dataset.nav; fillDock(); showSpace(space, page.startsWith('/settings') ? 'settings' : now); }
    applyQuality();
    showNote();
  });
  window.api.onUpdater((u) => { const was = update?.status; update = u; if (u.status !== was) showNote(); });
  window.api.onNavigate((hash) => { location.hash = hash; });
  window.api.onReminder(onReminder);
  window.api.onNag((n) => playSound(n.sound, n.volume)); // only the sound: Life's things never show in Gym
  document.addEventListener('keydown', keys);
  startPager();
  window.addEventListener('hashchange', route);
  if (!settings.welcomed && !location.hash) location.hash = '#/welcome'; else route();
  if (settings.welcomed && !settings.knowsName) {
    toast('Mind Gym is now called Forty. Everything is where you left it.', 9000);
    window.api.setSettings({ knowsName: true });
  }
  window.api.onStorageIssues(tellIssues);
  window.api.dataStatus().then((d) => tellIssues(d.issues));
}

main();
