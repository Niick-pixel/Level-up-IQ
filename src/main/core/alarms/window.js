// The alarm's own window. Made at start-up and kept hidden, so ringing never waits for a page to load.
//
// It sits on top without taking the keyboard: if you were typing, holding Enter can't answer it by
// accident. It never blocks anything: Alt+Tab, Task Manager, other apps and shutdown all work.
const path = require('path');

const SIZE = { width: 560, height: 640 };

function createAlarmWindows({ BrowserWindow, screen, appUrl, iconPath, isQuitting, theme }) {
  let main = null;
  let extra = new Map(); // display id → window, from the harsh stage on
  let ready = false;
  let state = null;
  let wanted = false;

  const alive = (w) => Boolean(w && !w.isDestroyed());
  const send = (w, v) => { if (alive(w)) w.webContents.send('alarm:state', v); };

  function place(w, display) {
    const a = display.workArea;
    const width = Math.min(SIZE.width, a.width); const height = Math.min(SIZE.height, a.height);
    w.setBounds({ x: Math.round(a.x + (a.width - width) / 2), y: Math.round(a.y + (a.height - height) / 2), width, height });
  }

  function make(silent) {
    const w = new BrowserWindow({
      ...SIZE, show: false, frame: false, resizable: false, maximizable: false, fullscreenable: false, alwaysOnTop: true,
      title: 'Medicine', icon: iconPath, backgroundColor: theme().bg,
      webPreferences: { preload: path.join(__dirname, '..', '..', '..', 'alarm-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false },
    });
    w.setAlwaysOnTop(true, 'screen-saver');
    w.setVisibleOnAllWorkspaces?.(true, { visibleOnFullScreen: true });
    w.removeMenu();
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    w.webContents.on('will-navigate', (e) => e.preventDefault());
    w.on('close', (e) => { if (!isQuitting() && wanted) { e.preventDefault(); w.hide(); } }); // back within 10 s
    w.loadURL(appUrl(`/alarm/index.html${silent ? '?silent' : ''}`));
    return w;
  }

  function prepare() {
    if (alive(main)) return;
    ready = false;
    main = make(false);
    main.webContents.on('render-process-gone', () => { ready = false; });
    main.webContents.on('did-finish-load', () => { ready = true; send(main, wanted ? state : null); });
    main.on('closed', () => { ready = false; });
  }

  function raise(w) {
    if (!alive(w)) return;
    if (w.isMinimized()) w.restore();
    if (!w.isVisible()) w.showInactive();
    w.setAlwaysOnTop(true, 'screen-saver');
    w.moveTop();
  }

  function everyScreen(on) {
    const displays = on ? screen.getAllDisplays() : [];
    const home = alive(main) ? screen.getDisplayMatching(main.getBounds()).id : null;
    for (const [id, w] of extra) if (!displays.some((d) => d.id === id && d.id !== home)) { extra.delete(id); if (alive(w)) w.destroy(); }
    for (const d of displays) {
      if (d.id === home || alive(extra.get(d.id))) continue;
      const w = make(true);
      extra.set(d.id, w);
      w.webContents.on('did-finish-load', () => { send(w, state); place(w, d); raise(w); });
    }
  }

  const api = {
    prepare,
    show(v) {
      state = v; wanted = true;
      prepare();
      place(main, screen.getDisplayNearestPoint(screen.getCursorScreenPoint()));
      raise(main);
      if (ready) send(main, v);
      api.update(v);
    },
    update(v) {
      state = v;
      if (ready) send(main, v);
      for (const w of extra.values()) send(w, v);
      everyScreen(v.stage >= 2);
    },
    hide() {
      wanted = false; state = null;
      send(main, null);
      if (alive(main)) { main.flashFrame(false); main.hide(); }
      everyScreen(false);
    },
    isUp: () => alive(main) && main.isVisible() && !main.isMinimized(),
    /** The page stopped reporting: throw it away and start a new one. */
    restart(v) {
      if (alive(main)) main.destroy();
      main = null;
      api.show(v);
    },
    flash(on) { if (alive(main)) main.flashFrame(on); },
    owns: (wc) => [main, ...extra.values()].some((w) => alive(w) && w.webContents === wc),
    get window() { return main; },
    destroy() { wanted = false; everyScreen(false); if (alive(main)) main.destroy(); },
  };
  return api;
}

module.exports = { createAlarmWindows };
