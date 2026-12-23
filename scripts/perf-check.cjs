// Speed of the real app: time to a usable Home, and processor use while hidden and while open but idle.
// In a container without a graphics card the open number is far too high; on a PC it means something.
const T0 = process.getCreationTime?.() || Date.now();
const { app } = require('electron'); const fs = require('fs'); const os = require('os'); const path = require('path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mgp-')); const set = app.setPath.bind(app); app.setPath = (n, p) => (n === 'userData' ? undefined : set(n, p)); set('userData', dir);
require('electron').globalShortcut.register = () => false;
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ welcomed: true, morningCheckin: false, knowsName: true, offlineMode: true, persistNotice: false, closeAction: 'tray', windowBounds: { x: 0, y: 0, width: 1440, height: 900 } }));
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let started = false; let bad = 0;
const usage = async (ms) => { const sum = () => new Map(app.getAppMetrics().map((m) => [m.pid, m.cpu.cumulativeCPUUsage || 0])); const a = sum(); const t = Date.now(); await wait(ms); const b = sum(); let s = 0; for (const [pid, v] of b) s += v - (a.get(pid) || 0); return (s / ((Date.now() - t) / 1000)) * 100; };
setTimeout(() => { console.log('TIMEOUT'); app.exit(2); }, 85000);
app.on('browser-window-created', (_e, w) => { if (started || w.getTitle() === 'Medicine') return; started = true; w.webContents.once('dom-ready', async () => {
  const js = (c) => w.webContents.executeJavaScript(c);
  while (!(await js('Boolean(document.querySelector("#view h1") && document.querySelector("[data-tile=water] .figure"))'))) await wait(10);
  const start = Date.now() - T0; console.log(`Home is usable after ${Math.round(start)} ms`); if (start > (Number(process.env.MAX_START) || 2000)) { bad++; console.log('SLOW start'); }
  await wait(6000); console.log(`open, not touched: ${(await usage(8000)).toFixed(1)} % of one core`);
  console.log(`frame time: ${await js('new Promise((r) => { const t = []; let p = performance.now(); const f = (n) => { t.push(n - p); p = n; t.length < 120 ? requestAnimationFrame(f) : r(t.slice(1).sort((a, b) => a - b)[60].toFixed(1)); }; requestAnimationFrame(f); })')} ms, glass ${await js('document.documentElement.dataset.glass')}`);
  w.hide(); await wait(4000); const idle = await usage(20000); const all = idle / os.cpus().length;
  console.log(`in the tray: ${idle.toFixed(2)} % of one core, ${all.toFixed(2)} % of this ${os.cpus().length}-core computer; ${Math.round(app.getAppMetrics().reduce((s, m) => s + m.memory.workingSetSize, 0) / 1024)} MB`);
  if (all > 1) { bad++; console.log('BUSY in the tray'); }
  require('./leave.cjs')(bad ? 1 : 0);
}); });
