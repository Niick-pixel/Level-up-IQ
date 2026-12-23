// The quick capture bar: one line, from anywhere in Windows. The window is made once and hidden, so
// it opens at once. It can read a line, save what you saw in the preview, and nothing else.
const path = require('path');

const W = 700;

function createCapture({ BrowserWindow, screen, globalShortcut, ipcMain, appUrl, icon, theme, themeBg, isQuitting, space, saved }) {
  let win = null; let key = ''; let ok = false;

  function make() {
    win = new BrowserWindow({
      width: W, height: 130, show: false, frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, title: 'Quick capture', icon,
      webPreferences: { preload: path.join(__dirname, '..', '..', 'capture-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
    });
    win.removeMenu();
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.on('close', (e) => { if (!isQuitting()) { e.preventDefault(); win.hide(); } });
    win.on('closed', () => { win = null; });
    win.on('blur', () => win?.hide()); // what you typed stays for the next time
    win.webContents.on('render-process-gone', () => { win?.destroy(); });
    win.loadURL(appUrl('/capture/index.html'));
  }

  function toggle() {
    if (!win) make();
    if (win.isVisible()) { win.hide(); return; }
    const { workArea: a } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const open = () => {
      win.setBounds({ x: Math.round(a.x + (a.width - W) / 2), y: Math.round(a.y + a.height * 0.22), width: W, height: win.getBounds().height });
      win.webContents.send('capture:show', { theme: theme(), bg: themeBg() });
      win.show(); win.focus();
    };
    if (win.webContents.isLoading()) win.webContents.once('did-finish-load', open); else open();
  }

  const mine = (fn) => (e, ...a) => { if (e.sender !== win?.webContents) throw new Error('Not allowed.'); return fn(...a); };
  const need = () => { if (!space) throw new Error('Your Life data couldn’t be opened.'); return space; };
  ipcMain.handle('capture:parse', mine((t) => need().parse(t)));
  ipcMain.handle('capture:save', mine((items) => { const r = need().save(items); saved(); return r; }));
  ipcMain.handle('capture:close', mine(() => { win.hide(); }));
  ipcMain.handle('capture:size', mine((hgt) => { const b = win.getBounds(); win.setBounds({ ...b, height: Math.max(110, Math.min(640, Math.ceil(Number(hgt)) || 130)) }); }));

  return {
    toggle,
    get window() { return win; },
    status: () => ({ key, ok }),
    /** '' turns it off. ok is false if Windows or another program already owns it. */
    setKey(next) {
      const before = key;
      if (key && ok) globalShortcut.unregister(key);
      key = next; ok = false;
      if (!next) return { key, ok };
      try { ok = globalShortcut.register(next, toggle); } catch { ok = false; } // not a valid shortcut
      if (ok && !win) make();
      if (!ok && before && before !== next) { const wanted = next; key = before; try { ok = globalShortcut.register(before, toggle); } catch { ok = false; } return { key: wanted, ok: false, kept: before }; }
      return { key, ok };
    },
    destroy() { globalShortcut.unregisterAll(); win?.destroy(); },
  };
}

module.exports = { createCapture };
