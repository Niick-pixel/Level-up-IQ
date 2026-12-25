// Accessibility: axe-core (WCAG 2.2 A and AA) on every page of the real app, in one theme.
// The first run is walked with the keyboard's own path too. THEME=night|dusk|forest|sand  LIFE_OUT=folder for screenshots
const { app } = require('electron'); const fs = require('fs'); const os = require('os'); const path = require('path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mga-')); const set = app.setPath.bind(app); app.setPath = (n, p) => (n === 'userData' ? undefined : set(n, p)); set('userData', dir);
require('electron').globalShortcut.register = () => false;
const OUT = process.env.LIFE_OUT; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const [W, H] = (process.env.SIZE || '1280x820').split('x').map(Number); const THEME = process.env.THEME || 'night';
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ windowBounds: { x: 0, y: 0, width: W, height: H }, theme: THEME, ...(process.env.BACKDROP && { look: { backdrop: process.env.BACKDROP } }), offlineMode: true, chessProgress: { rook: { done: true, stars: 3 } } }));
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0; let started = false;
setTimeout(() => { console.log('TIMEOUT'); app.exit(2); }, 80000);
app.on('browser-window-created', (_e, w) => { if (started || ['Medicine', 'Quick capture'].includes(w.getTitle())) return; started = true; w.webContents.once('did-finish-load', () => go(w).then(() => require('./leave.cjs')(bad ? 1 : 0), (e) => { console.log('FAIL', e); app.exit(1); })); });
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

async function go(w) {
  const js = (c) => w.webContents.executeJavaScript(c); const shot = async (n) => OUT && fs.writeFileSync(path.join(OUT, `${n}.png`), (await w.webContents.capturePage()).toPNG());
  const ok = (what, x) => { console.log(x ? 'ok ' : 'BAD', what); if (!x) bad++; };
  const click = (t) => js(`(() => { const b = [...document.querySelectorAll('#view button, dialog button')].find((x) => x.textContent.trim() === ${JSON.stringify(t)}); b?.click(); return Boolean(b); })()`);
  await wait(1000); await js(`${axe}; 0`);
  const scan = async (name) => {
    const found = await js(`axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'], resultTypes: ['violations'] }).then((r) => r.violations.map((v) => ({ id: v.id, n: v.nodes.length, where: v.nodes.slice(0, 3).map((x) => x.target.join(' ') + (x.any[0]?.data?.contrastRatio ? ' ' + x.any[0].data.contrastRatio + ' ' + x.any[0].data.fgColor + '/' + x.any[0].data.bgColor : '')) })))`);
    if (!found.length) return; bad += found.length; for (const v of found) console.log(`BAD ${THEME} ${name}: ${v.id} ×${v.n}  ${v.where.join(' | ')}`);
  };
  // --- the first run
  ok('the tour opens by itself, once', await js('location.hash === "#/welcome"')); await scan('welcome 1'); await shot('welcome-1');
  await click('Next'); await wait(400); await js('document.querySelector(".welcome input").value = "Robin"'); await scan('welcome 2'); await shot('welcome-2');
  await click('Next'); await wait(400); await js('(() => { const f = document.querySelector(".welcome form"); f.querySelector("input").value = "Sample 10 mg, 1 tablet every day at 23:57"; f.requestSubmit(); })()'); await wait(500); await scan('medicine form'); await click('It’s right, start the alarm'); await wait(500);
  ok('a medicine from one line', await js('/Sample every day at 23:57/.test(document.querySelector(".have").innerText)')); await scan('welcome 3'); await shot('welcome-3');
  await click('Next'); await wait(400); await scan('welcome 4'); await shot('welcome-4'); await js('[...document.querySelectorAll(".pick")].find((x) => /Reading/.test(x.innerText)).querySelector("input").click()'); await click('Open Today'); await wait(900);
  ok('it lands on Today with what you chose', await js('location.hash === "#/life/today" && !document.querySelector("[data-tile=reading]") && Boolean(document.querySelector("[data-tile=sleep]")) && /Robin/.test(document.body.innerText)'));
  ok('and doesn’t come back', await js('api.getSettings().then((s) => s.welcomed)'));
  await js(`(async () => { const l = api.life; const t = (await l.today()).date; await l.addPlan({ title: 'Walk', date: t, time: '08:00', durationMin: 30 }); await l.addPlan({ title: 'Call', date: t, time: '11:00', durationMin: 45, annoy: 'nudge' }); await l.addHabit({ name: 'Stretch', rule: { freq: 'daily' } }); await l.addItem('Fix the shelf'); await l.metric(t, 'water', 3); await l.metric(t, 'sleep_min', 430); await l.metric(t, 'mood', 4); await l.addNote({ title: 'A note', body: 'Some #text and - [ ] a box' }); await l.saveGoal(new Date().getFullYear(), { title: 'A goal', next: 'A step' }); await l.layout((await l.today()).tiles.map((id) => ({ id, size: 'M' }))); })()`);
  const more = await js(require('./more-life.cjs').page);
  // --- every page
  for (const p of ['life/home', 'life/today', 'life/plan?view=week', 'life/plan?view=month', 'life/focus', 'life/projects', `life/projects/${more.project}`, `life/projects/${more.project}/map`, `life/habit/${more.habit}`, 'life/review', 'life/new-year', 'life/year', `life/year/goal/${await js('api.life.year(new Date().getFullYear()).then((y) => y.goals[0].id)')}`, 'life/notes?view=map', 'life/notes', 'life/meds', 'life/me', 'life/morning', 'gym/home', 'gym/train', 'gym/train/mix', 'gym/train/playlists', 'gym/games', 'gym/play/stroop', 'gym/chess', 'gym/chess/rook', 'gym/learn/keywords', 'gym/learn/map', 'gym/learn/watch', 'gym/learn/learned', 'gym/learn/keyword/entropy', 'gym/review', 'gym/review/cards', 'gym/stats', ...['look', 'personal', 'bar', 'life', 'medicine', 'training', 'reviews', 'checkins', 'channels', 'window', 'sources', 'keys', 'keyboard', 'data', 'about'].map((x) => `settings/${x}`), 'licenses', 'whats-new']) { await js(`location.hash = '#/${p}'; 0`); await wait(550); await scan(p); }
  await js("location.hash = '#/life/home'; 0"); await wait(700); await js('document.querySelector(".now-tab").click()'); await wait(600); await scan('now panel'); await js('document.querySelector(".now-tab").click(); document.querySelector(".customize").click()'); await wait(400); await scan('arranging'); await js('document.querySelector(".customize").click()');
  await js('document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true })); 0'); await wait(400); await scan('search'); await js('document.querySelector("dialog")?.close(); 0');
  await js("location.hash = '#/life/plan?view=week'; 0"); await wait(800); await js("(document.querySelector('.wk-block:not(.dose):not(.event)') || document.querySelector('.wk-any')).click(); 0"); await wait(400); ok('the small panel is open', await js('Boolean(document.querySelector(".plan-card"))')); await scan('plan panel'); await js('document.querySelector(".plan-card")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); 0');
  await js("import('/life/off.js').then((m) => { m.daysOff(new Date().toLocaleDateString('sv')); }); 0"); await wait(600); await scan('days off'); await shot('days-off'); await js('document.querySelector("dialog")?.close(); 0');
  await js("import('/life/day.js').then((m) => { m.fillDay(new Date(Date.now() - 864e5).toLocaleDateString('sv')); }); 0"); await wait(700); ok('a day to fill in is open', await js('Boolean(document.querySelector(".fill-day h2"))')); await scan('fill in a day'); await shot('fill-day'); await js('document.querySelector("dialog")?.close(); 0');
  // --- Windows high contrast, more contrast, less motion: Chromium can pretend
  w.webContents.debugger.attach(); const media = (features) => w.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { features });
  await js("location.hash = '#/life/today'; 0"); await media([{ name: 'forced-colors', value: 'active' }, { name: 'prefers-reduced-motion', value: 'reduce' }]); await wait(700);
  ok('high contrast: no glass, no aurora', await js('[...document.querySelectorAll("#view .lg-card, .bar *")].every((e) => getComputedStyle(e).backdropFilter === "none") && matchMedia("(forced-colors: active)").matches')); await shot('forced');
  ok('high contrast: the chosen space can be read', await js('(() => { const c = getComputedStyle(document.querySelector(".space-switch button[aria-checked=true]")); return c.color !== c.backgroundColor && c.outlineStyle === "solid"; })()'));
  for (const p of ['life/home', 'life/plan?view=month', 'life/plan?view=week', 'life/review', 'life/year', 'gym/home', 'gym/train', 'settings']) { await js(`location.hash = '#/${p}'; 0`); await wait(600); await shot(`forced-${p.replace(/\W+/g, '-')}`); } await js("location.hash = '#/life/today'; 0"); await wait(500);
  await media([{ name: 'prefers-contrast', value: 'more' }, { name: 'prefers-reduced-transparency', value: 'reduce' }]); await wait(600); await scan('more contrast'); await shot('contrast');
  console.log(`done: ${THEME}, ${bad} problems`);
}
