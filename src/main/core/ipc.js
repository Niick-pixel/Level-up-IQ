// IPC shared by both spaces: settings, keys, cache, updates, the window. Arguments are validated here.
const fs = require('fs');
const path = require('path');
const { isAllowedLink } = require('./links');

const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');

function registerCoreIpc({ ipcMain, app, shell, store, secrets, cache, updater, guard, onSettingsChanged, appInfo = () => ({}) }) {
  const handle = (channel, fn) => ipcMain.handle(channel, (_e, ...args) => fn(...args));

  // --- settings
  handle('settings:get', () => store.get());
  handle('settings:set', (partial) => {
    const next = store.set(partial && typeof partial === 'object' ? partial : {});
    onSettingsChanged(next);
    return next;
  });
  handle('settings:reset', () => {
    const next = store.reset();
    onSettingsChanged(next);
    return next;
  });

  // --- optional API keys (values never leave the main process)
  handle('secrets:status', () => secrets.status());
  handle('secrets:set', (name, value) => secrets.set(str(name, 20), str(value, 200)));

  handle('cache:size', () => cache.sizeBytes());
  handle('cache:clear', () => {
    cache.clear();
    return true;
  });

  // --- app
  handle('app:info', () => ({ version: app.getVersion(), packaged: app.isPackaged, platform: process.platform, ...appInfo() }));
  handle('app:openExternal', (url) => {
    if (!isAllowedLink(url)) return false;
    shell.openExternal(url);
    return true;
  });
  handle('updater:state', () => updater.state());
  handle('updater:check', () => updater.check());
  handle('updater:install', () => updater.install());
  handle('window:fullscreen', (on) => guard.setFullscreen(Boolean(on)));
  handle('window:toggleMaximize', () => guard.toggleMaximize());
  handle('app:changelog', () => {
    try { return fs.readFileSync(path.join(app.getAppPath(), 'CHANGELOG.md'), 'utf8').slice(0, 200000); } catch { return ''; }
  });
}

module.exports = { registerCoreIpc };
