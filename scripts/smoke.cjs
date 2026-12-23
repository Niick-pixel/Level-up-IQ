// Starts the real app with a throwaway data folder, walks through its pages, saves screenshots and
// fails on any error. Run: npm run smoke  (add page paths to visit only those).
// It is preloaded with -r, so the app itself starts exactly as it does for you.
//   SMOKE_START=1 starts the games visited. SMOKE_OUT=dir  SMOKE_SIZE=1280x820  SMOKE_SETTINGS='{"theme":"sand"}'  SMOKE_DESKTOP=1 (Windows: also the whole screen)
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { app, BrowserWindow } = require('electron');

const OUT = path.resolve(process.env.SMOKE_OUT || 'smoke');
const [W, H] = (process.env.SMOKE_SIZE || '1280x820').split('x').map(Number);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mind-gym-smoke-'));
process.env.MIND_GYM_DATA_DIR = dir;
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({
  habitDefaults: 2, offlineMode: true, persistNotice: false, dailyReminder: false, trayIcon: false, closeAction: 'quit', glass: 'full', lastSeenVersion: app.getVersion(),
  windowBounds: { x: 0, y: 0, width: W, height: H }, ...JSON.parse(process.env.SMOKE_SETTINGS || '{}'),
}));
if (process.env.SMOKE_DAMAGE) { // see what you'd see after a disk problem
  fs.writeFileSync(path.join(dir, 'ratings.json'), '{"stroop":');
  fs.writeFileSync(path.join(dir, 'life.db'), 'this is not a database at all, only text');
}
const pages = process.argv.slice(2).filter((a) => a.startsWith('/'));
const PAGES = pages.length ? pages : ['/', '/dev/glass', '/life/week', '/life/meds', '/gym/train', '/games', '/play/sudoku', '/chess', '/keywords', '/map', '/watch', '/learned', '/keyword/entropy', '/review', '/cards', '/stats', '/mix', '/marathon', '/playlists', '/skill/logic', '/settings', '/licenses', '/whats-new'];
const problems = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
setTimeout(() => { console.error('smoke: took too long'); app.exit(2); }, 100 * 1000);

app.on('browser-window-created', (_e, win) => {
  if (['Medicine', 'Quick capture'].includes(win.getTitle())) { win.webContents.on('console-message', (m) => { if (m.level === 'error') problems.push(`${win.getTitle()}: ${m.message}`); }); return; }
  win.webContents.on('console-message', (m) => { if (m.level === 'error') problems.push(`${m.message}`); });
  win.webContents.on('render-process-gone', (_x, d) => problems.push(`page crashed: ${d.reason}`));
  win.webContents.once('did-finish-load', () => walk(win).catch((e) => problems.push(String(e))).then(done));
});
async function walk(win) {
  await wait(1200);
  for (const p of PAGES) {
    const before = problems.length;
    await win.webContents.executeJavaScript(`location.hash = ${JSON.stringify(`#${p}`)}; 0`);
    await wait(850);
    if (process.env.SMOKE_START && p.startsWith('/play/')) { // press Start, so the board itself is drawn
      const started = await win.webContents.executeJavaScript('(() => { const b = [...document.querySelectorAll("#view .btn.primary")].find((x) => /^Start/.test(x.textContent)); b?.click(); return Boolean(b); })()');
      if (!started) problems.push(`${p}: no Start button`);
      await wait(450);
    }
    const state = await win.webContents.executeJavaScript('({ hash: location.hash, space: document.documentElement.dataset.space, text: document.getElementById("view").innerText.length, broken: /Something went wrong|Page not found/.test(document.getElementById("view").innerText), wide: document.getElementById("view").scrollWidth > innerWidth })');
    if (state.broken || !state.text) problems.push(`${p}: empty or broken`);
    if (state.wide) problems.push(`${p}: scrolls sideways`);
    const name = p === '/' ? 'today' : p.slice(1).replace(/\//g, '-');
    fs.writeFileSync(path.join(OUT, `${name}.png`), (await win.webContents.capturePage()).toPNG());
    // long pages: also save what is further down (SMOKE_SCROLL=how many screens)
    for (let i = 1; i <= Number(process.env.SMOKE_SCROLL || 0); i++) {
      await win.webContents.executeJavaScript(`document.getElementById("view").scrollTop = ${i} * (innerHeight - 100); 0`);
      await wait(500);
      fs.writeFileSync(path.join(OUT, `${name}-${i}.png`), (await win.webContents.capturePage()).toPNG());
    }
    console.log(`${problems.length === before ? 'ok ' : 'BAD'} ${p} → ${state.hash} (${state.space})`);
  }
  if (!pages.length) await driveShell(win);
  if (process.env.SMOKE_DESKTOP && process.platform === 'win32') {
    win.show(); win.moveTop(); await win.webContents.executeJavaScript('location.hash = "#/"; 0'); await wait(900);
    const ps = `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size); $i.Save('${path.join(OUT, 'desktop.png')}')`;
    execFileSync('powershell', ['-NoProfile', '-Command', ps]);
  }
}
/** Real key presses: the space switch, its memory, both searches, and no training note in Life. */
async function driveShell(win) {
  const js = (code) => win.webContents.executeJavaScript(code);
  const press = async (keyCode, modifiers = []) => { for (const type of ['keyDown', 'char', 'keyUp']) if (type !== 'char' || !modifiers.length) win.webContents.sendInputEvent({ type, keyCode, modifiers }); await wait(350); };
  const expect = async (what, code, want) => { const got = await js(code); if (got !== want) problems.push(`${what}: expected ${want}, got ${got}`); else console.log(`ok  ${what}`); };
  const go = async (hash) => { await js(`location.hash = '${hash}'; 0`); await wait(500); };
  win.focus();
  await go('#/gym/stats');
  await press('1', ['control']);
  await expect('Ctrl+1 opens Life', 'location.hash.startsWith("#/life/") && document.documentElement.dataset.space', 'life');
  await press('2', ['control']);
  await expect('Ctrl+2 returns to the page left in Gym', 'location.hash', '#/gym/stats');
  await go('#/play/stroop?d=3&seed=abc');
  await expect('old game link keeps its level and seed', 'location.hash', '#/gym/play/stroop?d=3&seed=abc');
  await go('#/life/today');
  await press('K', ['control']);
  for (const c of 'entropy') await press(c);
  await expect('Ctrl+K in Life finds no keyword', 'document.querySelector("#found").innerText.trim()', 'Nothing found');
  await press('Escape');
  await press('K', ['control', 'shift']);
  for (const c of 'entropy') await press(c);
  await expect('Ctrl+Shift+K finds Gym keywords from Life', '/Entropy/.test(document.querySelector("#found").innerText)', true);
  fs.writeFileSync(path.join(OUT, 'search.png'), (await win.webContents.capturePage()).toPNG());
  await press('Return');
  await expect('Enter opens the result', '/^#\\/gym\\/learn\\/keyword\\//.test(location.hash)', true);
  const reminder = { time: '10:00', minutes: 10, sound: 'chime', volume: 0, mandatory: false };
  await go('#/life/today');
  win.webContents.send('reminder:fire', reminder);
  await wait(300);
  await expect('a training reminder shows nothing in Life', 'document.querySelectorAll(".toast").length', 0);
  await go('#/gym/games');
  win.webContents.send('reminder:fire', reminder);
  await wait(300);
  await expect('a training reminder shows a note in Gym', 'document.querySelectorAll(".toast").length', 1);
  await expect('life.db is open and today is backed up', 'window.api.dataStatus().then((d) => d.lifeOpen && !d.issues.length)', true);
  await go('#/dev/glass');
  await expect('never more than six glass surfaces on screen', '[...document.querySelectorAll(".lens, .frost")].filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }).length <= 6', true);
}
function done() {
  problems.forEach((p) => console.error('PROBLEM', p));
  console.log(problems.length ? `smoke: ${problems.length} problems` : `smoke: ${PAGES.length} pages, no problems`);
  leave(problems.length ? 1 : 0);
}

/** Quits the way you do, so a quit that gets stuck shows up here. On Windows it says what's still running. */
function leave(code) {
  const t0 = Date.now();
  const say = (what) => fs.writeSync(1, `quit: ${what} (${Date.now() - t0} ms)\n`);
  for (const e of ['before-quit', 'window-all-closed', 'will-quit', 'quit']) app.on(e, () => say(e));
  process.on('exit', () => say('node exit'));
  if (process.platform === 'win32') {
    const list = "Start-Sleep 15; $p = Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'electron|powershell|conhost' }; $p | ForEach-Object { 'still here: {0} parent {1} {2} {3}' -f $_.ProcessId, $_.ParentProcessId, $_.Name, ([string]$_.CommandLine).Substring(0, [Math]::Min(220, ([string]$_.CommandLine).Length)) }; "
      + `$e = Get-Process -Id ${process.pid} -ErrorAction SilentlyContinue; if ($e) { 'STUCK'; $e.Threads | Group-Object ThreadState, WaitReason | ForEach-Object { '{0} x {1}' -f $_.Name, $_.Count }; Stop-Process -Id ${process.pid} -Force } else { 'quit: gone' }`;
    require('child_process').spawn('powershell', ['-NoProfile', '-Command', list], { detached: true, stdio: ['ignore', 1, 1], windowsHide: true }).unref();
  }
  if (code) app.exit(code); else app.quit();
}
