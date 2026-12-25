// Plays games with random clicks and keys, twenty times faster than real time, and watches for errors.
//   xvfb-run -a npx electron --no-sandbox -r ./scripts/play-check.cjs .
//   PART=1/4  ONLY=a,b  LEVEL=5  SKIP=a,b  MOVES=x (other random moves)
// For each game: start, play, pause (must stay still), resume, play until it ends, tidy up.
const { app } = require('electron');
// a covered window would run its timers once a second, and nothing would finish
for (const x of ['disable-background-timer-throttling', 'disable-renderer-backgrounding', 'disable-backgrounding-occluded-windows']) app.commandLine.appendSwitch(x);
const fs = require('fs'); const os = require('os'); const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forty-play-'));
app.setPath('userData', dir); const set = app.setPath.bind(app); app.setPath = (n, p) => (n === 'userData' ? undefined : set(n, p));
const [PART, OF] = (process.env.PART || '1/1').split('/').map(Number); const LEVEL = Number(process.env.LEVEL || 5);
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ welcomed: true, morningCheckin: false, knowsName: true, persistNotice: false, persistVersion: 1, offlineMode: true, checkinCountAsked: true, lastSeenVersion: require('../package.json').version }));
let at = 'nothing yet'; let since = Date.now(); const took = []; const next = (id) => { took.push([Math.round((Date.now() - since) / 1000), at]); at = id; since = Date.now(); }; const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
setTimeout(() => { console.log(`BAD TIMEOUT: ${Math.round((Date.now() - since) / 1000)} s in ${at}, before that ${took.map((x) => x.join(' s ')).join(', ')}`); app.exit(2); }, 290000);
app.on('browser-window-created', (_e, win) => win.webContents.once('did-finish-load', () => { if (win.webContents.getURL().split('#')[0].endsWith('mind-gym/index.html')) go(win).catch((err) => { console.log('BAD', err); app.exit(1); }); }));

/* global document, window, performance, KeyboardEvent, PointerEvent, MouseEvent, Event, api */
const PAGE = async (LEVEL_, ids, extra) => {
  const { GAMES } = await import('app://mind-gym/gym/games/registry.js'); const { makeRng } = await import('app://mind-gym/shared/rng.js').catch(() => import('app://mind-gym/../shared/rng.js'));
  const real = window.setTimeout.bind(window); const now0 = performance.now.bind(performance); const date0 = Date.now.bind(Date); const base = now0(); const dbase = date0(); const X = 20;
  const int0 = window.setInterval.bind(window); window.setTimeout = (f, ms = 0, ...a) => real(f, ms / X, ...a); window.setInterval = (f, ms = 0, ...a) => int0(f, Math.max(4, ms / X), ...a); performance.now = () => base + (now0() - base) * X; Date.now = () => dbase + (date0() - dbase) * X; window.requestAnimationFrame = (f) => real(() => f(performance.now()), 1); window.cancelAnimationFrame = (id) => clearTimeout(id);
  // random clicks can't finish these, or they need the internet or a history; they only have to run without errors
  const LUCK = 'rush-hour sudoku fifteen hanoi wordle map-quiz checkers chess-engine yesterday apod-quiz art-quiz species-quiz'.split(' ');
  const rest = (ms) => new Promise((r) => { real(r, ms); }); const out = []; let errors = []; const onErr = (e) => errors.push(String(e.reason?.stack || e.error?.stack || e.reason || e.message).slice(0, 300)); window.addEventListener('error', onErr); window.addEventListener('unhandledrejection', onErr);
  const view = document.getElementById('view'); const still = (el) => el.innerHTML.replace(/ \(\d+ ?s\)/g, '').replace(/ disabled=""/g, ''); // the countdown on "Show solution" belongs to the page
  for (const { id, difficulty = LEVEL_ } of ids) {
    console.log(`now playing ${id}`);
    const g = GAMES.find((x) => x.meta.id === id); errors = []; const root = document.createElement('div'); root.className = 'play-stage'; view.replaceChildren(root); const seed = `play ${id}`; const rng = makeRng(`${seed} moves${extra}`); const t0 = performance.now(); let result = null; let ends = 0;
    const ctx = { gameId: g.meta.id, difficulty, seed, rng: makeRng(seed), settings: {}, hints: { lockedFor: () => Math.max(0, 20000 - (performance.now() - t0)) }, onProgress() {}, onFinish(r) { result = r; ends++; } }; let run;
    const act = () => {
      const roll = rng.next(); const late = performance.now() - t0 > 24000; const inputs = [...root.querySelectorAll('input:not([disabled]), textarea:not([disabled])')];
      if (inputs.length && roll < 0.5) { const el = rng.pick(inputs); if (el.type === 'checkbox' || el.type === 'radio' || el.type === 'range') el.click(); else { el.value = el.tagName === 'TEXTAREA' ? 'one two three four five six seven eight nine ten '.repeat(9) : rng.chance(0.7) ? String(rng.int(0, 60)) : 'word'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); if (el.form) el.form.requestSubmit(); } return; }
      const all = [...root.querySelectorAll('button:not([disabled]), [role="button"], summary, .pc-on')].filter((b) => b.getClientRects().length && !/take back/.test(b.ariaLabel || '')); const end = late && all.find((b) => /give up|show solution|reveal|show answer|solution/i.test(b.textContent)); const b = end || (all.length && roll < 0.8 ? rng.pick(all) : null);
      if (b) { const box = b.getBoundingClientRect(); const at = { bubbles: true, cancelable: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, pointerId: 1 }; const other = !end && rng.chance(0.12); if (other) { b.dispatchEvent(new MouseEvent('contextmenu', { ...at, button: 2 })); return; } b.dispatchEvent(new PointerEvent('pointerdown', at)); if (rng.chance(0.3)) document.dispatchEvent(new PointerEvent('pointermove', { ...at, clientX: at.clientX + rng.int(-300, 300), clientY: at.clientY + rng.int(-200, 200) })); (b.isConnected ? b : document).dispatchEvent(new PointerEvent('pointerup', at)); if (b.isConnected) { if (b.click) b.click(); else b.dispatchEvent(new MouseEvent('click', at)); } return; }
      const key = rng.pick(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' ', 'Backspace', '1', '2', '3', '4', 'r', 'f', 'a', 'e', 's', 't', 'n']); const to = root.contains(document.activeElement) ? document.activeElement : document; for (const type of ['keydown', 'keyup']) (to.isConnected === false ? document : to).dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
    };
    let note = ''; const luck = LUCK.includes(id) || id.startsWith('tatham-');
    try {
      run = (await g.load()).start(root, ctx); await rest(40); if (!root.textContent.trim() && !root.querySelector('svg, canvas, button')) note = 'nothing drawn';
      const begin = now0(); let paused = false; let moves = 0; // a busy computer makes fewer moves a second, so everyone gets at least the same number of them
      while (!ends && (now0() - begin < (luck ? 3000 : id === 'card-pairs' ? 40000 : 25000) || (!luck && moves < 1700 && now0() - begin < 75000)) && !errors.length) { act(); moves++; await rest(12); if (!paused && now0() - begin > 500 && !ends) { paused = true; run.pause(); await rest(60); const a = still(root); await rest(120); if (still(root) !== a) note = 'moves while paused'; if (ends) note = 'ended while paused'; run.resume(); } }
      await rest(80); run.destroy(); const html = still(root); for (let k = 0; k < 6; k++) document.dispatchEvent(new KeyboardEvent('keydown', { key: rng.pick(['ArrowLeft', 'Enter', ' ', '1']), bubbles: true })); await rest(120); if (still(root) !== html) note ||= 'moves after it was closed'; if (ends > 1) note = `ended ${ends} times`;
      if (result) { for (const k of ['score', 'accuracy', 'performance', 'timeMs']) if (!Number.isFinite(result[k])) note = `${k} is ${result[k]}`; if (result.performance < 0 || result.performance > 1 || result.accuracy < 0 || result.accuracy > 1) note = `out of range: ${result.performance}, ${result.accuracy}`; } else if (!luck) note ||= `never ended (${moves} moves)`;
    } catch (err) { errors.push(String(err.stack).slice(0, 400)); try { run?.destroy(); } catch { /* reported above */ } }
    if (errors.length || note) out.push(`${id} (level ${difficulty}): ${[note, ...new Set(errors)].filter(Boolean).join(' | ')}`); document.querySelectorAll('.pc-ghost').forEach((x) => x.remove());
  }
  return out;
};
async function go(win) {
  const js = (c) => win.webContents.executeJavaScript(c); const con = []; win.webContents.on('console-message', (m) => { if (m.level === 'error' && !require('./not-ours.cjs')(m)) con.push(m.message); if (/^now playing /.test(m.message)) next(m.message.slice(12)); }); await wait(900); await js('api.setSettings({ persistNotice: false })'); await js("location.hash = '#/licenses'; 0"); await wait(400);
  const all = await js("import('app://mind-gym/gym/games/registry.js').then((m) => m.GAMES.map((g) => [g.meta.id, g.meta.difficultyRange]))"); const only = process.env.ONLY?.split(','); const skip = (process.env.SKIP || '').split(','); const mine = all.filter(([id], i) => !skip.includes(id) && (only ? only.includes(id) : true) && i % OF === PART - 1).map(([id, r]) => ({ id, difficulty: Math.min(r[1], Math.max(r[0], LEVEL)) }));
  const bad = await js(`(${PAGE})(${LEVEL}, ${JSON.stringify(mine)}, ${JSON.stringify(process.env.MOVES || '')})`); for (const b of bad) console.log('BAD', b); for (const m of new Set(con)) console.log('BAD page error:', m); next(''); console.log(`play: ${mine.length} games, ${bad.length + con.length} bad; slowest: ${took.sort((a, b) => b[0] - a[0]).slice(0, 3).map((x) => x.join(' s ')).join(', ')}`); app.exit(bad.length + con.length ? 1 : 0);
}
