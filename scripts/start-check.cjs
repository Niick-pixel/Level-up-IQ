// Starts the app once and writes down every step until Home is on screen. scripts/start-check.mjs runs it many times.
const { app } = require('electron');
const fs = require('fs'); const os = require('os'); const path = require('path');

const t0 = Date.now(); const steps = []; const step = (what) => steps.push(`${what} ${Date.now() - t0}`); let win = null;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forty-start-'));
app.setPath('userData', dir); const set = app.setPath.bind(app); app.setPath = (n, p) => (n === 'userData' ? undefined : set(n, p));
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ welcomed: true, morningCheckin: false, knowsName: true, persistNotice: false, persistVersion: 1, offlineMode: true, checkinCountAsked: true, lastSeenVersion: require('../package.json').version }));
const lock = app.requestSingleInstanceLock.bind(app); app.requestSingleInstanceLock = (...a) => { const ok = lock(...a); step(ok ? 'lock' : 'LOCK REFUSED'); return ok; };
const end = (word, code) => { console.log(`${word}: ${steps.join(', ')}`); app.exit(code); };
setTimeout(async () => {
  const c = win && !win.isDestroyed() ? win.webContents : null; const page = c ? await Promise.race([c.executeJavaScript('document.readyState + " " + document.getElementById("view")?.innerText.length', true).catch((e) => String(e)), new Promise((r) => { setTimeout(() => r('no answer'), 2000); })]) : 'no window';
  end(`STOOD STILL after ${Date.now() - t0} ms, page: ${page}, ${c?.getURL()}, loading: ${c?.isLoading()}, process ${c?.getOSProcessId()}, ${app.getAppMetrics().map((m) => m.serviceName || m.type).join('+')}`, 2);
}, Number(process.env.LIMIT) || 30000);
for (const e of ['will-finish-launching', 'ready', 'before-quit', 'will-quit']) app.on(e, () => step(e));
app.on('child-process-gone', (_e, d) => step(`${d.serviceName || d.type} gone (${d.reason})`));
let n = 0;
app.on('browser-window-created', (_e, w) => { // the alarm and quick capture have windows of their own
  const c = w.webContents; const me = ++n; let name = `window ${me}`; step(name);
  c.on('did-start-navigation', (_x, url) => { name = `${me} ${url.split(/[?#]/)[0].split('/').slice(3).join('/')}`; if (url.includes('/index.html')) win = w; });
  for (const e of ['dom-ready', 'did-finish-load', 'unresponsive']) c.on(e, () => step(`${name} ${e}`));
  c.on('did-fail-load', (_x, code, what) => step(`${name} FAILED ${code} ${what}`)); c.on('render-process-gone', (_x, d) => step(`${name} gone (${d.reason})`)); w.once('ready-to-show', () => step(`${name} ready-to-show`));
  c.once('did-finish-load', async () => {
    if (!c.getURL().split('#')[0].endsWith('mind-gym/index.html')) return;
    while (!(await c.executeJavaScript('Boolean(document.querySelector("#view h1"))'))) await new Promise((r) => { setTimeout(r, 30); });
    step('Home'); await c.executeJavaScript('api.setSettings({ persistNotice: false }).then(() => 1)'); step('setting saved'); end('ok', 0);
  });
});
