const fs = require('fs');
const path = require('path');
const {
  app, BrowserWindow, Tray, Menu, screen, ipcMain, protocol, shell, dialog, session, net, Notification, nativeImage, safeStorage, powerMonitor,
} = require('electron');
const { Store } = require('./core/store');
const { Stats } = require('./gym/stats');
const { Ratings } = require('./gym/rating');
const { KeywordBank } = require('./gym/keywords');
const { createUpdater } = require('./core/updater');
const { guardWindow } = require('./core/window-guard');
const { registerSchemes, handleProtocol, handleCacheProtocol, addMount, appUrl, SCHEME, CACHE_SCHEME, ROOT } = require('./core/protocol');
const { DiskCache } = require('./core/cache');
const { createProviders } = require('./gym/providers/registry');
const { Learning } = require('./gym/learning');
const { KeywordSessions } = require('./gym/session');
const { isAllowedLink } = require('./core/links');
const { registerGymIpc } = require('./gym/ipc');
const { registerCoreIpc } = require('./core/ipc');
const { pinIdentity, PREVIEW_DEFAULTS } = require('./core/identity');
const { Engines } = require('./gym/engines');
const { Knowledge } = require('./gym/knowledge');
const { Secrets } = require('./core/secrets');
const { Media } = require('./gym/media');
const { Srs } = require('./gym/srs');
const { Ai } = require('./gym/ai');
const { Reminders } = require('./gym/reminders');
const { Backups, DB: LIFE_DB } = require('./core/backup');
const { configureRecovery, report, storageIssues } = require('./core/json-file');
const { LifeDb } = require('./life/db');
const { exportLife, importLife } = require('./life/transfer');
const { localDateKey } = require('../shared/rng.js');

const ASSETS = path.join(__dirname, '..', '..', 'assets');
// Started by Windows at login: come up minimized on the taskbar (or hidden in the tray), not in your face.
let START_HIDDEN = process.argv.includes('--hidden');
const IDLE_INSTALL_SEC = 10 * 60; // install a downloaded update after 10 idle minutes
let installingUpdate = false;

// Title-bar colors for each theme (must match src/renderer/theme.css).
const THEMES = {
  night:  { bg: '#12131f', fg: '#c9c6e8' },
  dusk:   { bg: '#1c1426', fg: '#e4c9e0' },
  forest: { bg: '#0f1a17', fg: '#bfdccd' },
  sand:   { bg: '#f3eee6', fg: '#5a4f45' },
};
const TITLEBAR_HEIGHT = 40;
// The bar behind the window buttons is see-through, so the aurora runs under them.
const overlay = (theme) => ({ color: process.platform === 'win32' ? '#00000000' : theme.bg, symbolColor: theme.fg, height: TITLEBAR_HEIGHT });

const ME = pinIdentity(app, require('../../package.json')); // before the lock and before any file
const DEV = ME.preview || !app.isPackaged;

if (!app.requestSingleInstanceLock()) {
  app.quit();
  return;
}

registerSchemes(protocol);

let store;
let life = null; // life.db; null if it couldn't be opened (the rest of the app still works)
let lifeError = null;
let backups;
let stats;
let ratings;
let bank;
let updater;
let cache;
let providers;
let learning;
let sessions;
let win = null;
let guard = null;
let tray = null;
let quitting = false;
let reminderTimer = null;
let reminders = null;

const dateKey = (ms = Date.now()) => localDateKey(ms);

/** What the window's X does. "tray" needs the tray icon; without it we minimize instead, so
 * Mind Gym never becomes an invisible process you can't get back to. */
function closeAction(s = store.get()) {
  if (s.closeAction === 'quit') return 'quit';
  return s.closeAction === 'tray' && s.trayIcon ? 'tray' : 'minimize';
}

// Windows drops a notification's click handler (and can drop the toast) once the JS object is
// garbage-collected, so keep each one referenced until it's closed.
const liveNotes = new Set();
function notify(opts, onClick) {
  if (!Notification.isSupported()) return null;
  const n = new Notification(opts);
  liveNotes.add(n);
  const done = () => liveNotes.delete(n);
  n.on('click', () => { done(); onClick?.(); });
  n.on('close', done);
  n.on('failed', done);
  n.show();
  setTimeout(done, 10 * 60 * 1000); // Action Center keeps old toasts; don't hold them forever
  return n;
}

function broadcast(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

// ---------------------------------------------------------------------------
// Window

function visibleOnSomeDisplay(b) {
  return screen.getAllDisplays().some(({ workArea: w }) =>
    b.x < w.x + w.width - 80 && b.x + b.width > w.x + 80 && b.y >= w.y - 10 && b.y < w.y + w.height - 80);
}

function createWindow() {
  const settings = store.get();
  const theme = THEMES[settings.theme] || THEMES.night;
  const saved = settings.windowBounds;
  const bounds = saved && visibleOnSomeDisplay(saved) ? saved : { width: 1280, height: 820 };

  win = new BrowserWindow({
    ...bounds,
    minWidth: 900,
    minHeight: 620,
    show: false,
    title: ME.name,
    icon: path.join(ASSETS, 'icon.png'),
    backgroundColor: theme.bg,
    titleBarStyle: 'hidden',
    titleBarOverlay: overlay(theme),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      autoplayPolicy: 'no-user-gesture-required', // reminder sounds play even when the window is hidden
      backgroundThrottling: false,
    },
  });
  win.removeMenu();
  guard = guardWindow(win, { screen, getSettings: () => store.get() });

  // No navigation away from the app, no new windows; allowed links open in the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedLink(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(`${SCHEME}://`)) e.preventDefault();
  });

  win.loadURL(appUrl('/index.html'));
  win.once('ready-to-show', () => {
    if (!START_HIDDEN) win.show();
    else if (closeAction() !== 'tray') win.minimize(); // shows it minimized on the taskbar, without focus
  });

  let saveTimer = null;
  const saveBounds = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (win && !win.isDestroyed() && !win.isMaximized() && !win.isFullScreen() && !guard.isPseudoMaximized()) {
        store.set({ windowBounds: win.getBounds() });
      }
    }, 500);
  };
  win.on('resize', saveBounds);
  win.on('move', saveBounds);
  win.on('blur', () => broadcast('window:blur'));
  win.on('focus', () => broadcast('window:focus'));

  win.on('close', (e) => {
    // Closing keeps Mind Gym running so reminders still work: minimized on the taskbar (default)
    // or hidden in the tray. Only "Quit" (or the "quit" setting) really ends it.
    if (quitting) return;
    const action = closeAction();
    if (action === 'quit') return;
    e.preventDefault();
    if (action === 'minimize') {
      win.minimize();
    } else {
      win.hide();
      if (!store.get().trayNoticeShown) {
        store.set({ trayNoticeShown: true });
        notify({ title: 'Mind Gym is still running', body: 'It’s in the tray (click ^ on the taskbar if you don’t see it), so your reminders keep working.', silent: true }, showWindow);
      }
    }
  });
  win.on('closed', () => { win = null; });
}

function showWindow() {
  if (!win) createWindow();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function applyTheme(themeName) {
  const theme = THEMES[themeName] || THEMES.night;
  if (win && !win.isDestroyed()) {
    win.setBackgroundColor(theme.bg);
    try {
      win.setTitleBarOverlay(overlay(theme));
    } catch { /* not supported on this platform */ }
  }
}

// ---------------------------------------------------------------------------
// Optional extras (all off by default: Focus Point owns the tray and interruptions)

function trayMenu() {
  const st = reminders?.status();
  return Menu.buildFromTemplate([
    { label: 'Open Mind Gym', click: showWindow },
    { label: st?.due ? `Start the ${st.due.time} check-in` : 'Quick check-in', click: () => { showWindow(); broadcast('navigate', '#/checkin'); } },
    { label: 'Daily Mix', click: () => { showWindow(); broadcast('navigate', '#/mix'); } },
    { label: 'Review cards', click: () => { showWindow(); broadcast('navigate', '#/review'); } },
    { type: 'separator' },
    { label: 'Quit', click: confirmQuit },
  ]);
}

async function confirmQuit() {
  const s = store.get();
  if (s.dailyReminder) {
    const { response } = await dialog.showMessageBox({
      type: 'question', buttons: ['Quit', 'Keep running'], defaultId: 1, cancelId: 1, noLink: true,
      title: `Quit ${ME.name}?`, message: `Quit ${ME.name}?`,
      detail: s.launchAtLogin ? 'Reminders stop until you open it again or Windows restarts.' : 'Reminders stop until you open it again.',
    });
    if (response !== 0) return;
  }
  quitting = true;
  app.quit();
}

function applyTray(enabled) {
  if (enabled && !tray) {
    const icon = nativeImage.createFromPath(path.join(ASSETS, 'tray.png'));
    tray = new Tray(icon);
    tray.setToolTip(ME.name);
    tray.setContextMenu(trayMenu());
    tray.on('click', showWindow);
    refreshPresence();
  } else if (!enabled && tray) {
    tray.destroy();
    tray = null;
  }
}

// A small orange dot for the taskbar button when a check-in is due (BGRA pixels, no file needed).
let dueBadgeImage = null;
function dueBadge() {
  if (dueBadgeImage) return dueBadgeImage;
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      const a = Math.max(0, Math.min(1, 7.5 - d)); // anti-aliased edge
      const ring = d > 5.5; // white ring so it reads on any taskbar colour
      const i = (y * size + x) * 4;
      buf[i] = ring ? 255 : 0x1c; buf[i + 1] = ring ? 255 : 0x72; buf[i + 2] = ring ? 255 : 0xcb; buf[i + 3] = Math.round(a * 255);
    }
  }
  dueBadgeImage = nativeImage.createFromBitmap(buf, { width: size, height: size });
  return dueBadgeImage;
}

/** Taskbar progress toward today's goal, a badge when a check-in is due, and the tray tooltip. */
function refreshPresence() {
  if (!store || !reminders) return;
  const s = store.get();
  const todayMs = stats.summary().today.ms || 0;
  const goalMs = s.dailyGoalMinutes * 60 * 1000;
  const st = reminders.status();
  if (win && !win.isDestroyed()) {
    try {
      if (s.taskbarProgress && todayMs < goalMs) win.setProgressBar(Math.max(0.03, todayMs / goalMs), { mode: st.due ? 'paused' : 'normal' });
      else win.setProgressBar(-1);
      win.setOverlayIcon(st.due ? dueBadge() : null, st.due ? 'Check-in due' : '');
    } catch { /* not supported on this platform */ }
  }
  if (tray) {
    const mins = Math.floor(todayMs / 60000);
    const extra = st.due ? ` · ${st.due.time} check-in due` : st.next ? ` · next check-in ${st.next.time}` : '';
    tray.setToolTip(`Mind Gym · ${mins} of ${s.dailyGoalMinutes} min today${extra}`);
    tray.setContextMenu(trayMenu());
  }
}

/** Fires a reminder: a notification, Mind Gym's own sound, and in mandatory mode the check-in. */
function fireReminder(f, { test = false } = {}) {
  const s = store.get();
  const body = f.mandatory
    ? `Time for your ${f.time} check-in: ${s.checkinMinutes} minutes.${f.repeat ? ' It’s still waiting.' : ''}`
    : `Ten minutes for your brain? Your ${f.time} check-in is ready (${s.checkinMinutes} min).`;
  notify({ title: test ? 'Mind Gym (test)' : f.mandatory ? 'Check-in time' : 'Mind Gym', body, silent: true },
    () => { showWindow(); broadcast('navigate', '#/checkin'); });
  broadcast('reminder:fire', { ...f, sound: s.reminderSound, volume: s.reminderVolume, minutes: s.checkinMinutes, open: false });
  if (f.mandatory && !test) {
    showWindow();
    win?.flashFrame(true);
  }
}

/** Mind Gym rarely quits now, so a downloaded update installs while you're away from the computer
 * (and Mind Gym isn't in front), then comes back minimized. Otherwise it would wait forever. */
function maybeInstallUpdate() {
  if (updater?.state().status !== 'ready') return;
  const inUse = win && !win.isDestroyed() && win.isVisible() && !win.isMinimized() && win.isFocused();
  if (inUse || powerMonitor.getSystemIdleTime() < IDLE_INSTALL_SEC) return;
  if (installingUpdate) return;
  installingUpdate = true;
  store.set({ relaunchHidden: true });
  updater.install();
  // if the installer didn't take over, start normally next time and try again later
  setTimeout(() => { installingUpdate = false; store.set({ relaunchHidden: false }); }, 60 * 1000);
}

function tickReminders() {
  maybeInstallUpdate();
  if (!reminders) return;
  const { fire } = reminders.tick();
  if (fire) fireReminder(fire);
  refreshPresence();
}

function applyLoginItem(enabled) {
  if (!app.isPackaged || ME.preview) return; // only the real app starts with Windows
  app.setLoginItemSettings({ openAtLogin: enabled, args: ['--hidden'] });
}

function onSettingsChanged(next) {
  applyTheme(next.theme);
  applyTray(next.trayIcon);
  applyLoginItem(next.launchAtLogin);
  if (!next.allowFullscreen && win && win.isFullScreen()) win.setFullScreen(false);
  tickReminders();
  broadcast('settings:changed', next);
}

// ---------------------------------------------------------------------------

app.on('second-instance', showWindow);

app.whenReady().then(() => {
  const dir = app.getPath('userData'); // %APPDATA%/Mind Gym
  // Order matters: finish a restore, save a copy of what's there, and only then open anything.
  backups = new Backups(dir);
  configureRecovery({ findBackup: (name, ok) => backups.find(name, ok), onIssue: () => broadcast('storage:issues', storageIssues()) });
  const attempt = (what, fn) => { try { return fn(); } catch (err) { console.error(`${what}:`, err); report({ kind: 'backup-failed', file: what, detail: err.message }); return null; } };
  attempt('restore', () => backups.applyPending());
  attempt('first backup', () => { if (!fs.existsSync(path.join(dir, LIFE_DB)) && !backups.list().length) backups.create('first'); });
  attempt('daily backup', () => backups.daily());
  try {
    life = new LifeDb(dir, { findDb: () => backups.findDb(), backupFirst: () => backups.create('before'), report });
  } catch (err) {
    console.error('life.db:', err);
    lifeError = err.message;
    report({ kind: 'life-closed', file: LIFE_DB, detail: err.message });
  }
  setInterval(() => attempt('daily backup', () => backups.daily()), 30 * 60 * 1000); // a PC that never restarts

  store = new Store(dir, { firstRun: ME.preview ? PREVIEW_DEFAULTS : {} });
  if (store.get().relaunchHidden) { // restarted by an idle-time update
    START_HIDDEN = true;
    store.set({ relaunchHidden: false });
  }
  stats = new Stats(dir, { dateKey });
  ratings = new Ratings(dir, { dateKey });
  bank = KeywordBank.load();
  learning = new Learning(dir);
  for (const k of learning.userKeywords()) bank.add(k);

  // Online content is fetched only here in the main process, through the providers, on a
  // separate network session. The pages themselves can't reach the network at all.
  cache = new DiskCache(path.join(dir, 'cache'));
  const userAgent = `MindGym/${app.getVersion()} (+https://github.com/Niick-pixel/Level-up-IQ)`;
  const netSession = session.fromPartition('mind-gym-net');
  netSession.setUserAgent(userAgent); // Wikimedia asks every client to identify itself
  const secrets = new Secrets(dir, safeStorage);
  providers = createProviders({
    fetch: (url, opts) => netSession.fetch(url, opts),
    cache,
    userAgent,
    isOnline: () => net.isOnline(),
    getSettings: () => store.get(),
    getSecret: (name) => secrets.get(name),
  });
  sessions = new KeywordSessions({ bank, providers, learning, stats, ratings, dateKey });
  // Downloaded engines (Stockfish, GPL-3.0) live outside the app folder and are served read-only.
  const engines = new Engines(path.join(dir, 'engines'), {
    fetch: (url, opts) => netSession.fetch(url, opts),
    isOnline: () => net.isOnline(),
    getSettings: () => store.get(),
    bundledLicense: path.join(ROOT, 'assets', 'licenses', 'GPL-3.0.txt'),
  });
  addMount('/engines/', path.join(dir, 'engines'));
  const knowledge = new Knowledge({ bank, providers, cache, dir, getSettings: () => store.get() });
  const media = new Media(dir, { providers, bank, learning, getSettings: () => store.get() });
  const srs = new Srs(dir, { learning, getSettings: () => store.get(), dateKey });
  // Optional Claude features: off unless turned on in Settings with your own key.
  const ai = new Ai({
    fetch: (url, opts) => netSession.fetch(url, opts),
    getSecret: (name) => secrets.get(name),
    getSettings: () => store.get(),
    isOnline: () => net.isOnline(),
    dateKey,
  });

  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  session.defaultSession.webRequest.onBeforeRequest((details, cb) => {
    const ok = [`${SCHEME}://`, `${CACHE_SCHEME}://`, 'devtools://', 'data:'].some((p) => details.url.startsWith(p));
    cb({ cancel: !ok });
  });
  handleProtocol(protocol);
  handleCacheProtocol(protocol, cache);

  reminders = new Reminders(dir, { dateKey, getSettings: () => store.get(), todayMs: () => stats.summary().today.ms || 0 });
  let updateNotified = null;
  updater = createUpdater({
    app,
    enabled: !ME.preview,
    getSettings: () => store.get(),
    onChange: (s) => {
      broadcast('updater:state', s);
      // one quiet notification per downloaded version; it installs when you quit
      if (s.status === 'ready' && updateNotified !== s.version) {
        updateNotified = s.version;
        notify({ title: `Mind Gym ${s.version} is ready`, body: 'It installs when you quit, or click to restart now.', silent: true }, () => updater.install());
      }
    },
  });

  const deps = {
    ipcMain, app, shell, dialog, store, stats, ratings, bank, updater, dateKey, cache, providers, learning, sessions, engines, knowledge, secrets, media, srs, ai, reminders, guard: {
      setFullscreen: (on) => guard?.setFullscreen(on),
      toggleMaximize: () => guard?.toggleMaximize(),
    },
    getWindow: () => win,
    onSettingsChanged,
    onActivity: (x) => { Promise.resolve(x).finally(() => setTimeout(tickReminders, 50)); return x; },
    testReminder: () => fireReminder({ time: new Date().toTimeString().slice(0, 5), mandatory: false, repeat: false }, { test: true }),
    appInfo: () => ({ name: ME.name, preview: ME.preview, dev: DEV, onBattery: powerMonitor.isOnBatteryPower(), softwareRendering: !/^enabled/.test(app.getGPUFeatureStatus().gpu_compositing || '') }),
  };
  registerCoreIpc({
    ...deps, dir, backups, storageIssues,
    life: { get: () => life, error: () => lifeError, exportLife: () => exportLife(life.db), importLife },
    relaunch: () => { quitting = true; app.relaunch({ args: process.argv.slice(1).filter((a) => a !== '--hidden') }); app.quit(); },
  });
  registerGymIpc(deps);
  powerMonitor.on('on-battery', () => broadcast('power:battery', true));
  powerMonitor.on('on-ac', () => broadcast('power:battery', false));

  createWindow();
  const s = store.get();
  applyTray(s.trayIcon);
  applyLoginItem(s.launchAtLogin);
  reminderTimer = setInterval(tickReminders, 30 * 1000);
  win.webContents.once('did-finish-load', () => setTimeout(tickReminders, 1500));
  updater.start();
});

app.on('before-quit', () => {
  quitting = true;
  clearInterval(reminderTimer);
});

app.on('window-all-closed', () => {
  // the window only really closes when quitting or with "Close quits Mind Gym"
  if (!store || quitting || closeAction() === 'quit') app.quit();
});

app.on('will-quit', () => life?.close());
