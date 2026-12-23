// IPC shared by both spaces: settings, keys, cache, updates, the window. Arguments are validated here.
const fs = require('fs');
const path = require('path');
const { isAllowedLink } = require('./links');
const { buildExport, readExport, stageImport } = require('./transfer');

const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');

const { NAMES } = require('./secrets');

function registerCoreIpc({ ipcMain, app, shell, store, secrets, cache, updater, guard, onSettingsChanged, appInfo = () => ({}), dir, backups, storageIssues, life, relaunch, dialog, getWindow }) {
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
  handle('secrets:set', (name, value) => { if (NAMES[name]?.own) throw new Error('Unknown key'); return secrets.set(str(name, 20), str(value, 200)); });

  handle('cache:size', () => cache.sizeBytes());
  handle('cache:clear', () => {
    cache.clear();
    return true;
  });

  // --- your data: backups, restore, export, import
  handle('data:status', () => ({ issues: storageIssues(), lifeOpen: Boolean(life.get()), lifeError: life.error(), folder: dir, backups: backups.list() }));
  handle('data:backup', () => { if (!backups.create('manual')) throw new Error('There is nothing to back up yet.'); return backups.list(); });
  handle('data:openFolder', () => { shell.openPath(dir); return true; });
  handle('data:restore', (id) => { backups.stageBackup(str(id, 60)); relaunch(); return true; });
  handle('data:export', async () => {
    if (!life.get()) throw new Error('life.db isn’t open, so an export would be incomplete.');
    const d = new Date();
    const name = `Mind-Gym-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    const { canceled, filePath } = await dialog.showSaveDialog(getWindow(), { title: 'Export everything', defaultPath: path.join(app.getPath('documents'), name), filters: [{ name: 'Mind Gym export', extensions: ['json'] }] });
    if (canceled || !filePath) return null;
    fs.writeFileSync(filePath, JSON.stringify(buildExport(dir, { exportLife: life.exportLife, version: app.getVersion() })));
    return path.basename(filePath);
  });
  let picked = null; // the file you chose, waiting for your OK
  handle('data:pickImport', async () => {
    picked = null;
    const { canceled, filePaths } = await dialog.showOpenDialog(getWindow(), { title: 'Import a Mind Gym export', properties: ['openFile'], filters: [{ name: 'Mind Gym export', extensions: ['json'] }] });
    if (canceled || !filePaths[0]) return null;
    if (fs.statSync(filePaths[0]).size > 500 * 1024 * 1024) throw new Error('This file is too large to be a Mind Gym export.');
    const { data, summary } = readExport(fs.readFileSync(filePaths[0], 'utf8'));
    picked = data;
    return { file: path.basename(filePaths[0]), ...summary };
  });
  handle('data:import', () => {
    if (!picked) throw new Error('Choose a file first.');
    stageImport(backups, picked, { importLife: life.importLife });
    relaunch();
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
  handle('updater:install', () => { if (!updater.install()) throw new Error('A medicine dose is close, so the update waits. It installs after that.'); return true; });
  handle('window:fullscreen', (on) => guard.setFullscreen(Boolean(on)));
  handle('window:toggleMaximize', () => guard.toggleMaximize());
  handle('app:changelog', () => {
    try { return fs.readFileSync(path.join(app.getAppPath(), 'CHANGELOG.md'), 'utf8').slice(0, 200000); } catch { return ''; }
  });
}

module.exports = { registerCoreIpc };
