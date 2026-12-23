// 2.0: the data folder never moves, 1.3 settings survive, and the Preview keeps to itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import identity from '../src/main/core/identity.js';
import storeModule from '../src/main/core/store.js';
import { previewConfig } from '../scripts/dist-preview.mjs';

const { pinIdentity, PREVIEW_DEFAULTS } = identity;
const { Store } = storeModule;
const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const fakeApp = () => { const did = {}; return { did, setName: (n) => { did.name = n; }, setAppUserModelId: (i) => { did.id = i; }, getPath: () => path.join('C:', 'Roaming'), setPath: (k, v) => { did[k] = v; } }; };

test('identity: the real app keeps its ID, package name and data folder', () => {
  assert.equal(pkg.name, 'mind-gym');
  assert.equal(pkg.build.appId, 'com.mindgym.app');
  const app = fakeApp();
  assert.equal(pinIdentity(app, pkg, {}).preview, false);
  assert.equal(app.did.userData, path.join('C:', 'Roaming', 'Mind Gym'));
  assert.equal(app.did.id, 'com.mindgym.app');
  // called Forty since 2.1, but Windows' autostart entry, pinned buttons and the wake task use the old name
  assert.equal(app.did.name, 'Forty');
  assert.equal(pkg.build.productName, 'Forty');
  assert.equal(pkg.build.win.executableName, 'Mind Gym');
  const main = fs.readFileSync(new URL('../src/main/main.js', import.meta.url), 'utf8');
  assert.ok(main.indexOf('pinIdentity(app') < main.indexOf('requestSingleInstanceLock'), 'pinned before the lock');
  assert.ok(main.includes('name: `${ME.folder} wake`'), 'wake.ps1 only accepts this name');
});

test('identity: the Preview has its own ID and folder and is never published', () => {
  const c = previewConfig(pkg.build);
  assert.equal(c.publish, null);
  assert.notEqual(c.appId, pkg.build.appId);
  assert.notEqual(c.directories.output, pkg.build.directories.output);
  assert.equal(c.win.executableName, 'Mind Gym Preview');
  const app = fakeApp();
  assert.equal(pinIdentity(app, { ...pkg, ...c.extraMetadata }, {}).preview, true);
  assert.equal(app.did.userData, path.join('C:', 'Roaming', 'Mind Gym Preview'));
  assert.equal(app.did.id, c.appId);
});

test('settings: a 1.3 file keeps every choice; Preview defaults apply only to a new folder', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-id-'));
  const old = { theme: 'forest', dailyReminder: true, reminderTimes: ['07:15'], launchAtLogin: true, dailyGoalMinutes: 25, habitDefaults: 2 };
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify(old));
  for (const opts of [undefined, { firstRun: PREVIEW_DEFAULTS }]) {
    const s = new Store(dir, opts).get();
    for (const [k, v] of Object.entries(old)) assert.deepEqual(s[k], v, k);
    assert.equal(s.glass, 'auto');
  }
  const fresh = new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'mg-id-')), { firstRun: PREVIEW_DEFAULTS });
  assert.equal(fresh.get().launchAtLogin, false);
  assert.equal(fresh.get().dailyReminder, false);
  assert.equal(fresh.set({ glass: 'balanced' }).glass, 'balanced');
  assert.equal(fresh.set({ glass: 'nonsense' }).glass, 'balanced');
});
