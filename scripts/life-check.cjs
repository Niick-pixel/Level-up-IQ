// Used by life-check.mjs: a made-up day in a throwaway folder, driven through the real app.
// PART=1 is Today, Week and quick capture; PART=2 is Year, Maps, Notes, search and Me;
// PART=3 is Gym's own pages, and phone backup against a small server that stands in for ntfy.
// PART=4 is what 2.2 added: Home, arranging cards, Calendar, Focus, goal paths, the Now panel, settings and looks.
// PART=5 is the morning check-in, and turning pages.
// LIFE_OUT=folder for screenshots, SIZE=1920x1080, THEME=sand
const { app, BrowserWindow } = require('electron'); const fs = require('fs'); const os = require('os'); const path = require('path');
const OUT = process.env.LIFE_OUT || path.join(__dirname, '..', 'smoke', 'life'); fs.mkdirSync(OUT, { recursive: true });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mgt-')); app.setPath('userData', dir); const set = app.setPath.bind(app); app.setPath = (n, p) => (n === 'userData' ? undefined : set(n, p));
if (process.env.PART > '1') require('electron').globalShortcut.register = () => false; // another part, running at the same time, owns it
const [W, H] = (process.env.SIZE || '1280x820').split('x').map(Number);
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ welcomed: true, morningCheckin: process.env.PART === '5', knowsName: true, windowBounds: { x: 0, y: 0, width: W, height: H }, theme: process.env.THEME || 'night' }));
if (process.env.PART === '3' && process.platform === 'linux') Object.assign(require('electron').safeStorage, { isEncryptionAvailable: () => true, encryptString: (x) => Buffer.from(x).reverse(), decryptString: (b) => Buffer.from(b).reverse().toString() }); // no keyring on a build machine
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0; let good = 0; const PART = process.env.PART;
if (process.env.PART === '5') { // the check-in, at any hour of the day the check happens to run
  const { Morning } = require('../src/main/life/morning.js'); Morning.prototype.due = function due() { return Boolean(global.itIsMorning) && this.life.getSetting('morning', {}).done !== this.day.today(); };
}
setTimeout(() => { console.log('TIMEOUT'); app.exit(2); }, 80000);
let started = false;
app.on('browser-window-created', (_e, win) => { win.webContents.on('console-message', (m) => { if ((m.level === 'error' || m.level === 'warning') && !require('./not-ours.cjs')(m)) { console.log('page:', m.message); bad++; } }); if (started || ['Medicine', 'Quick capture'].includes(win.getTitle())) return; started = true; win.webContents.once('did-finish-load', () => go(win).then(() => require('./leave.cjs')(bad ? 1 : 0), (e) => { console.log('FAIL', e); app.exit(1); })); });
async function go(win) {
  const js = (c) => win.webContents.executeJavaScript(c); const shot = async (n, w = win) => fs.writeFileSync(path.join(OUT, `${n}.png`), (await w.webContents.capturePage()).toPNG());
  const ok = (what, x) => { console.log(x ? 'ok ' : 'BAD', what); if (x) good++; else bad++; };
  const mouse = (type, x, y) => win.webContents.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1 });
  const key = async (keyCode, modifiers = []) => { win.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers }); win.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers }); await wait(90); };
  await wait(1200);
  await js(`(async () => { const l = api.life; const t = (await l.today()).date; const day = (n) => { const d = new Date(t + 'T12:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    await l.addPlan({ title: 'Walk', date: t, time: '08:00', durationMin: 30 }); const p = await l.addPlan({ title: 'Team call', date: t, time: '11:00', durationMin: 45, rule: { freq: 'weekly', every: 1, days: [0,1,2,3,4,5,6] } }); await l.addPlan({ title: 'Lunch with Sam', date: t, time: '23:40', durationMin: 60, annoy: 'nudge' }); await l.donePlan(p, t, true);
    await l.addPlan({ title: 'Send the form', date: day(-2) });
    for (const n of ['Read before bed', 'Stretch', 'No phone at breakfast']) { const h = await l.addHabit({ name: n, rule: { freq: 'daily' } }); for (let i = n.length % 3; i < 7; i++) await l.habit(h, day(-i), true); }
    await l.addItem('Fix the shelf'); await l.addItem('Comprar flores'); await l.top(t, 1, { text: 'Finish the report' }); await l.metric(t, 'water', 3);
    for (let i = 0; i < 7; i++) await l.metric(day(-i), 'sleep_min', 390 + ((i * 47) % 120)); await l.addMetric(t, 'move_min', 15); await l.metric(t, 'mood', 4); await l.addCounter('No scrolling in bed'); await l.addBook({ title: 'A long book', pages: 400 }); await l.line(day(-1), 'Rain all day, and it was fine.'); await l.word(new Date().getFullYear(), 'Steady'); await l.saveGoal(new Date().getFullYear(), { title: 'Learn the piano', nextAction: 'Book a first lesson' });
    await api.meds.save({ active: true, name: 'Sample', strength: '10 mg', schedule: { kind: 'daily', times: ['23:58'], amount: '1 tablet', instructions: 'with food', valid_from: t } }); return 1; })()`);
  await ({ 1: dayAndWeek, 2: yearAndMore, 3: gymAndPhone, 4: homeAndLooks, 5: morning }[PART] || dayAndWeek)();
  console.log(`done: ${good} good, ${bad} bad`);

  async function gymAndPhone() {
    const at = (hash) => js(`location.hash = ${JSON.stringify(hash)}; 0`).then(() => wait(700)); const click = (text, where = '#view') => js(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(where)} + ' :is(button, a, summary)')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)})); b?.click(); return Boolean(b); })()`);
    // --- phone backup
    const waiting = new Map(); const seen = []; const server = require('http').createServer((q, r) => { let b = ''; q.on('data', (d) => { b += d; }).on('end', () => { const id = q.url.split('/')[2]; seen.push([q.method, q.url, b, JSON.stringify(q.headers)]); if (q.method === 'DELETE') waiting.delete(id); else if (id) waiting.set(id, Number(q.headers.at) * 1000); r.end('{}'); }); });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    await at('#/life/meds'); await wait(500); ok('it says plainly what a PC can’t do', await js('/A PC app cannot ring when the PC is off or you’re not home/.test(document.getElementById("view").innerText)'));
    await click('Set up phone backup'); await wait(400); await shot('phone-1'); ok('nothing leaves before you say so', seen.length === 0);
    await js(`document.querySelector("dialog input").value = "http://127.0.0.1:${server.address().port}"`); await click('Set it up', 'dialog'); await wait(600); await shot('phone-2');
    ok('a code to scan and a long private name', await js('document.querySelectorAll("dialog .qr path").length === 1 && /^mg-[a-z2-9]{26}$/.test(document.querySelector("dialog code").textContent)') && seen.length === 0);
    await click('Send a test', 'dialog'); await wait(500); await click('Yes, it rang', 'dialog'); await wait(900);
    const times = [...waiting.values()].sort(); ok(`the next 48 hours are waiting there (${times.length} messages)`, times.length === 8 && times.every((t) => t > Date.now() && t < Date.now() + 49 * 3600e3));
    ok('no medicine name, app name or strength in anything sent', !/sample|10 mg|mind.?gym|electron|tablet/i.test(JSON.stringify(seen)));
    await js('document.querySelector("dialog").close()'); await wait(500); await js('[...document.querySelectorAll("#view h2")].find((x) => x.textContent === "Will it ring?").scrollIntoView()'); await wait(200); await shot('phone-3');
    ok('Meds shows it’s working', await js('/messages scheduled for the next 48 hours/.test(document.getElementById("view").innerText)'));
    await js('(async () => { const p = await api.meds.page(); await api.meds.setStatus(p.medicines[0].id, "paused"); })()'); await wait(1200); ok('pausing the medicine cancels them all', waiting.size === 0);
    server.close();
    // --- Train
    await at('#/'); await at('#/gym/train'); await wait(400); await shot('train');
    ok('one main button, and it all fits without scrolling', await js('document.querySelectorAll("#view .btn.primary").length === 1 && /Start today’s 10 minutes/.test(document.querySelector("#view .btn.primary").textContent) && document.querySelector(".train-three").getBoundingClientRect().bottom <= innerHeight'));
    ok('nothing overlaps on the check-in card', await js('(() => { const r = [...document.querySelectorAll(".checkin-card .slot, .checkin-card .btn")].map((e) => e.getBoundingClientRect()); return r.length >= 3 && r.every((a, i) => r.every((b, j) => i === j || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)); })()'));
    ok('asks once about the check-ins', await click('Just one')); await wait(400); ok('and keeps the answer', await js('api.getSettings().then((s) => s.checkinCountAsked && s.reminderTimes.length === 1 && !document.querySelector(".ask-count"))'));
    await click('Start today'); await wait(900); ok('the big button starts training at once', await js('Boolean(document.querySelector(".play-stage"))')); await shot('train-go');
    // --- Games
    await at('#/gym/play/nim'); await at('#/games'); ok('176 games with covers', await js('/^176 of 176 games$/.test(document.querySelector(".page-head [role=status]").textContent) && document.querySelectorAll(".shelf .game-card svg.cover").length > 11 && !document.querySelector(".pager").hidden')); await shot('games');
    await js('document.querySelector(".shelf .fav").click()'); await wait(400); ok('favourites are kept', await js('api.getSettings().then((s) => s.favourites.length === 1 && [...document.querySelectorAll(".game-tabs button")].some((x) => x.textContent === "Favourites 1"))'));
    await js('(() => { const [l, m] = document.querySelectorAll(".game-filter select"); l.value = "quick"; l.dispatchEvent(new Event("change")); m.value = "awake"; m.dispatchEvent(new Event("change")); })()'); await wait(200); await shot('games-filtered');
    ok('filters narrow it down', await js('(() => { const cards = document.querySelectorAll(".game-card").length; const n = Number(/^(\\d+) of 176 games$/.exec(document.querySelector(".page-head [role=status]").textContent)?.[1]); return n > 2 && n < 60 && cards > 2 && cards <= n; })()'));
    await at('#/gym/train'); ok('continue where you left off', await js('/Nim/.test(document.querySelector(".train-three").innerText)'));
    await at('#/chess'); await shot('chess'); ok('Chess has the Academy, puzzles and Stockfish', await js('/Today’s puzzles[\\s\\S]*Play Stockfish[\\s\\S]*Chess Academy/.test(document.getElementById("view").innerText)'));
    await js('document.querySelector(".chess-ways a").click()'); await wait(700); ok('today’s puzzles open', await js('/seed=daily-/.test(location.hash) && Boolean(document.querySelector(".play-stage"))'));
    ok('no Life word in Gym', await js('(async () => { for (const p of ["train", "games", "chess", "stats"]) { location.hash = "#/gym/" + p; await new Promise((r) => setTimeout(r, 400)); if (/Sample|Read before bed|Fix the shelf/.test(document.body.innerText)) return false; } return true; })()'));
  }

  async function dayAndWeek() {
  await js("location.hash='#/life/today'; 0"); await wait(1100); await shot('today');
  ok('seven tiles', await js('document.querySelectorAll(".slab").length === 7'));
  // typing survives a redraw
  await js('(() => { const i = document.querySelector("[data-keep=quick]"); i.focus(); i.value = "half a thought"; i.setSelectionRange(4, 4); })()');
  await js('api.life.addItem("Another")'); await js('api.life.today().then(async (d) => { await api.life.addPlan({ title: "New one", date: d.date }) })'); await wait(400);
  ok('typing survives a redraw', await js('(() => { const i = document.querySelector("[data-keep=quick]"); return document.activeElement === i && i.value === "half a thought" && i.selectionStart === 4; })()'));
  await js('(() => { const i = document.querySelector("[data-keep=quick]"); i.value = "dinner today 8pm for 45 min"; i.form.requestSubmit(); })()'); await wait(500);
  ok('quick add', await js('/dinner/i.test(document.querySelector("[data-tile=plan]").innerText) && document.querySelector("[data-keep=quick]").value === ""'));
  await js('(() => { document.querySelector("[data-tile=water] [aria-label=\\"One more glass\\"]").click(); })()'); await wait(400);
  ok('water', await js('document.querySelector("[data-tile=water] .figure").textContent === "4"'));
  await js('(() => { const t = document.querySelector("[data-tile=dump] textarea"); t.value = "gym every mon wed fri 7am\\ncall mom sat at 5\\nmeditate every day\\npastilla Samplex 50 mg todos los días 8am\\nbuy milk"; t.dispatchEvent(new Event("input")); [...document.querySelectorAll("[data-tile=dump] .btn")].find((b) => b.textContent === "Sort it").click(); })()'); await wait(700); await shot('sort');
  ok('preview before saving', await js('document.querySelectorAll("dialog .cap-row").length === 5'));
  await js('document.querySelector("dialog .btn.primary").click()'); await wait(700);
  ok('all saved', await js('api.life.today().then((d) => d.list.some((x) => /milk/.test(x.text)) && d.habits.length === 4)'));
  await js('[...document.querySelectorAll("[data-tile=plan] .name")][0].click()'); await wait(600); await shot('plan-form'); await js('document.querySelector("dialog").close()'); await wait(200);
  await js('[...document.querySelectorAll(".today-pills .btn")][1].click()'); await wait(600); await shot('options'); await js('document.querySelector("dialog").close()'); await wait(200);
  await js('[...document.querySelectorAll(".today-pills .btn")][0].click()'); await wait(600); await shot('close-out'); await js('document.querySelector("dialog").close()'); await wait(200);
  await js('[...document.querySelectorAll(".today-pills .btn")][2].click()'); await wait(500); await shot('arrange');
  await js('api.life.today().then((d) => api.life.layout(d.tiles.map((id) => ({ id, size: ["plan"].includes(id) ? "L" : "S" }))))'); await wait(300); await js('[...document.querySelectorAll(".ask-card .btn.primary")].at(-1).click()'); await wait(600);
  ok('all fourteen tiles', await js('document.querySelectorAll(".slab").length === 14')); await shot('all'); await js('document.getElementById("view").scrollTop = 620; 0'); await wait(400); await shot('all-2');
  ok('no two tiles overlap', await js(`(() => { const r = [...document.querySelectorAll('.slab:not(.away)')].map((e) => e.getBoundingClientRect()); return r.every((a, i) => a.width > 150 && r.every((b, j) => i === j || a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1)); })()`));
  ok('nothing scrolls sideways', await js('document.getElementById("view").scrollWidth <= innerWidth'));
  ok('at most six glass surfaces', await js('[...document.querySelectorAll(".lg")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).backdropFilter !== "none" && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }).length <= 6'));
  // --- week: mouse, keyboard, repeating plans
  await js("location.hash='#/life/week'; 0"); await wait(700);
  await js(`(async () => { const w = await api.life.today(); await api.life.addPlan({ title: 'Movable', date: w.date, time: '10:00', durationMin: 60 }); await api.life.addPlan({ title: 'Beside', date: w.date, time: '10:15', durationMin: 90 }); })()`); await wait(400);
  await js(`document.querySelector('.wk-scroll').scrollTop = 9 * 52; 0`); await wait(150); await shot('week');
  const find = (t) => js(`(() => { const e = [...document.querySelectorAll('.wk-block')].find((x) => x.querySelector('b').textContent === '${t}'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, day: e.parentNode.dataset.day }; })()`);
  const plan = (t) => js(`api.life.today().then((d) => api.life.week(d.date.slice(0, 8) && document.querySelector('.wk-day').dataset.day)).then((w) => w.plans.filter((p) => p.title === '${t}').map((p) => [p.on, p.time, p.durationMin]))`);
  const a = await find('Movable'); const other = await js(`[...document.querySelectorAll('.wk-day')].map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.day, r.x + r.width / 2]; }).find(([d]) => d !== '${a.day}')`);
  ok('overlapping plans share the width', a.w < (await find('Walk')).w * 0.6);
  mouse('mouseDown', a.x + 20, a.y + 20); mouse('mouseMove', a.x + 40, a.y + 40); mouse('mouseMove', other[1], a.y + 20 + 52 * 1.5); await wait(120); ok('a ghost shows where it came from', await js("document.querySelectorAll('.wk-ghost').length === 1")); await shot('week-drag'); mouse('mouseUp', other[1], a.y + 20 + 52 * 1.5); await wait(500);
  ok('dragged to another day, 90 minutes later', JSON.stringify(await plan('Movable')) === JSON.stringify([[other[0], '11:30', 60]]));
  const b = await find('Movable'); mouse('mouseDown', b.x + 20, b.y + b.h - 3); mouse('mouseMove', b.x + 20, b.y + b.h + 20); mouse('mouseMove', b.x + 20, b.y + b.h - 3 + 26); await wait(80); mouse('mouseUp', b.x + 20, b.y + b.h - 3 + 26); await wait(500);
  ok('resized by its edge', (await plan('Movable'))[0]?.[2] === 90);
  win.focus(); await js("[...document.querySelectorAll('.wk-block')].find((x) => x.querySelector('b').textContent === 'Movable').focus()");
  await key('Down'); await key('Down'); await key('Up', ['shift']); await key('Return'); await wait(450);
  ok('moved and resized with the keyboard', JSON.stringify((await plan('Movable'))[0]?.slice(1)) === JSON.stringify(['12:00', 75]));
  ok('and it keeps the focus', await js("document.activeElement.querySelector?.('b')?.textContent === 'Movable'"));
  await key('Down'); await key('Escape'); await wait(300); ok('Escape puts it back', (await plan('Movable'))[0]?.[1] === '12:00');
  await key('Space'); await wait(300); ok('Space ticks it', await js("document.activeElement.classList.contains('done')")); await js('api.life.undo()'); await js('api.life.undo()'); await wait(250); ok('undo', (await plan('Movable'))[0]?.[1] === '11:30');
  await js("(() => { const e = [...document.querySelectorAll('.wk-day:last-child .wk-block, .wk-day.today .wk-block')].find((x) => x.querySelector('b').textContent === 'Team call'); e.focus(); })()"); await key('Down'); await key('Return'); await wait(450);
  ok('a repeating plan asks which ones', await js("/Only this one/.test(document.querySelector('dialog')?.innerText || '')")); await shot('week-scope'); await js("document.querySelector('dialog .menu button').click()"); await wait(500);
  ok('only this one moved', (await plan('Team call')).filter(([, t]) => t === '11:15').length === 1);
  await js("document.querySelector('.wk-cols').focus()"); await key('Down'); await key('Return'); await wait(450); ok('Enter in empty space adds a plan', await js("/New plan/.test(document.querySelector('dialog')?.innerText || '')")); await js("document.querySelector('dialog')?.close()"); await wait(150);
  const cap = BrowserWindow.getAllWindows().find((w) => w.getTitle() === 'Quick capture'); ok('capture window is ready', Boolean(cap));
  if (cap) {
    cap.webContents.send('capture:show', { theme: process.env.THEME || 'night' }); cap.show(); await wait(400);
    const cj = (c) => cap.webContents.executeJavaScript(c);
    await cj('(() => { const i = document.querySelector("input"); i.value = "team call thu 11am for 45 min"; i.dispatchEvent(new Event("input")); })()'); await wait(600); await shot('capture', cap);
    await cj('document.querySelector("form").requestSubmit()'); await wait(400); ok('capture saves', await cj('/Saved: 1 plan/.test(document.body.innerText)'));
    ok('capture can do nothing else', await cj('Object.keys(window.capture).length === 5 && !window.api')); await wait(900); ok('and closes', !cap.isVisible());
  }
  }
  async function yearAndMore() {
  // --- year
  await js("location.hash='#/life/year'; 0"); await wait(700);
  await js("(() => { const i = document.querySelector('.wheel-bars input'); i.value = 8; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); })()"); await wait(300);
  const k = await js("(() => { const r = document.querySelector('.w-knob[data-area=work]').getBoundingClientRect(); const c = document.querySelector('.wheel').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, c.x + c.width / 2, c.y + c.height / 2]; })()");
  mouse('mouseDown', k[0], k[1]); mouse('mouseMove', k[0] + (k[0] - k[2]) * 0.6, k[1] + (k[1] - k[3]) * 0.6); await wait(80); mouse('mouseUp', k[0] + (k[0] - k[2]) * 0.6, k[1] + (k[1] - k[3]) * 0.6); await wait(350);
  ok('the wheel and the bars agree', await js("api.life.year(new Date().getFullYear()).then((y) => { const w = Object.values(y.wheels).at(-1); return w.body === 8 && w.work === 8 && document.querySelectorAll('.wheel-bars input')[2].value === '8'; })"));
  await shot('year'); ok('one square per day', await js("document.querySelectorAll('.heat button').length >= 365"));
  await js("document.querySelector('.heat .today').click()"); await wait(500); await shot('year-day'); ok('a square opens its day', await js("Boolean(document.querySelector('dialog h2'))")); await js("document.querySelector('dialog').close()"); await wait(150);
  await js("[...document.querySelectorAll('.year-head .btn')].find((b) => /Copy/.test(b.textContent)).click()"); await wait(500); await shot('copy'); ok('the text is shown first, without medicine', await js("(() => { const t = document.querySelector('dialog textarea').value; return /piano/.test(t) && !/Sample|mood/i.test(t); })()")); await js("document.querySelector('dialog').close()"); await wait(150);
  // --- maps
  await js("location.hash='#/life/maps'; 0"); await wait(700); const nodesNow = () => js("api.life.map(new Date().getFullYear()).then((m) => m.nodes.map((n) => [n.text, n.parent, n.linkKind]))");
  const type = async (t) => { await win.webContents.insertText(t); await wait(50); };
  await js("document.querySelector('.map-stage').focus()");
  for (const t of ['Health', 'Work', 'Learn the piano this year', 'Family', 'Money']) { await key(t === 'Health' ? 'Tab' : 'Return'); await type(t); await key('Return'); }
  await wait(300); ok('all bubbles in view', await js("(() => { const s = document.querySelector('.map-stage').getBoundingClientRect(); return [...document.querySelectorAll('.map-node')].every((e) => { const r = e.getBoundingClientRect(); return r.top >= s.top && r.bottom <= s.bottom && r.left >= s.left && r.right <= s.right; }); })()")); await shot('maps'); ok('five bubbles from the keyboard', (await nodesNow()).length === 6);
  await key('Tab'); await type('Save first'); await key('Return'); await key('Return'); await type('Spend less on things I don’t use, starting with subscriptions'); await key('Tab'); await type('List them all'); await key('Return'); await key('Return'); await type('Cancel two'); await key('Return'); await wait(300);
  ok('Tab goes deeper, into the bubble', await js("document.querySelector('.map-title').textContent === 'Money' && document.querySelectorAll('.map-node').length === 5")); await shot('map-open');
  const before = (await nodesNow()).length; await key('Up'); await key('Left'); await key('Delete'); await wait(250); const less = (await nodesNow()).length; await key('Z', ['control']); await wait(250); ok(`Delete and Ctrl+Z (${before}, ${less})`, less < before && (await nodesNow()).length === before);
  await js("[...document.querySelectorAll('.map-tools .btn')].find((b) => /Turn/.test(b.textContent)).click()"); await wait(400); await js("document.querySelectorAll('dialog .menu button')[1].click()"); await wait(500); ok('an idea becomes a thing to do', (await nodesNow()).some((n) => n[2] === 'list'));
  await key('Escape'); await wait(300); ok('Escape goes back out', await js("document.querySelector('.map-title').textContent === 'Focus map'"));
  // --- notes
  await js("location.hash='#/life/notes'; 0"); await wait(600); await key('N', ['control']); await wait(350); await type('Trip to the coast'); await key('Return'); await wait(150);
  await type('# Pack\n- [ ] tent'); await key('Return'); await type('stove'); await key('Return'); await key('Return'); await type('Ask **Ana** about the car. #travel https://example.org/x'); await wait(900);
  ok('saved by itself, lists continue', await js("api.life.notes({ q: 'stove' }).then(async (d) => (await api.life.note(d.notes[0].id)).body === '# Pack\\n- [ ] tent\\n- [ ] stove\\nAsk **Ana** about the car. #travel https://example.org/x')")); await shot('note-write');
  await key('E', ['control']); await wait(250); await js("document.querySelector('.md .check').click()"); await wait(800); ok('ticking works in the text', await js("api.life.notes({ q: 'tent' }).then(async (d) => /\\[x\\] tent/.test((await api.life.note(d.notes[0].id)).body))")); await shot('note-read');
  await js("document.querySelector('[aria-label=\"Delete this note\"]').click()"); await wait(400); ok('deleted', await js("api.life.notes({}).then((d) => d.notes.length === 0)")); await js("document.querySelector('.toast .btn').click()"); await wait(400); ok('and back', await js("api.life.notes({ tag: 'travel' }).then((d) => d.notes.length === 1)"));
  await js("[...document.querySelectorAll('aside .btn')][1].click()"); await wait(400); await js("location.hash='#/life/week'; 0"); await wait(500); ok('an empty daily note isn’t kept', await js("api.life.notes({}).then((d) => d.notes.length === 1)"));
  // --- search and Me
  await key('K', ['control']); await wait(300); await type('piano'); await wait(500); ok('search finds a goal and a map idea', await js("/Goal/.test(document.querySelector('#found').innerText) && /Map/.test(document.querySelector('#found').innerText)")); await shot('search'); await js("document.querySelector('dialog').close()"); await wait(150);
  await js("(async () => { const t = (await api.life.today()).date; const day = (n) => { const d = new Date(t + 'T12:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }; for (let i = 0; i < 40; i++) { if (i % 9 === 5) continue; const s = 380 + ((i * 47) % 130); await api.life.metric(day(-i), 'sleep_min', s); await api.life.metric(day(-i), 'mood', s > 440 ? 4 + (i % 2) : 2 + (i % 2)); await api.life.metric(day(-i), 'energy', 1 + ((i * 7) % 5)); } })()");
  await js("location.hash='#/life/me'; 0"); await wait(900); await shot('me'); ok('says "goes with", never "causes"', await js("(() => { const t = document.querySelector('.me').innerText; return /More sleep goes with a better mood/.test(t) && !/cause/i.test(t); })()"));
  await js("location.hash='#/life/me?at=data'; 0"); await wait(900); await shot('me-data'); ok('your data is here', await js("/Back up now/.test(document.querySelector('#data').innerText)"));
  }
  async function homeAndLooks() {
    const at = (hash) => js(`location.hash = ${JSON.stringify(hash)}; 0`).then(() => wait(800)); const middle = (sel) => js(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height]; })()`);
    const press = (text, where = '#view') => js(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(where)} + ' :is(button, a)')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)})); b?.click(); return Boolean(b); })()`);
    const drag = async (x, y, x2, y2) => { mouse('mouseMove', x, y); mouse('mouseDown', x, y); for (let i = 1; i <= 8; i++) { mouse('mouseMove', x + ((x2 - x) * i) / 8, y + ((y2 - y) * i) / 8); await wait(45); } mouse('mouseUp', x2, y2); await wait(500); };
    const apart = () => js(`(() => { const r = [...document.querySelectorAll('.slab:not(.away)')].filter((e) => !e.hidden).map((e) => e.getBoundingClientRect()); return r.every((a, i) => a.width > 150 && r.every((b, j) => i === j || a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1)); })()`);
    const fits = () => js(`[...document.querySelectorAll('.slab .kpi')].every((e) => e.scrollHeight <= e.clientHeight + 1 && e.parentNode.scrollHeight <= e.parentNode.clientHeight + 1)`);
    // --- Home
    await at('#/life/home'); await shot('home'); ok('Life opens on Home', await js('document.querySelectorAll(".slab").length === 11 && /Walk/.test(document.getElementById("view").innerText)'));
    ok('the key numbers fit their cards', await fits()); ok('no two cards overlap', await apart()); ok('at most six glass surfaces', await js('[...document.querySelectorAll(".lg")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).backdropFilter !== "none" && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }).length <= 6'));
    await js('document.querySelector("[data-tile=water] [aria-label=\\"One more glass\\"]").click()'); await wait(500); ok('a number changes at once', await js('/^4/.test(document.querySelector("[data-tile=water] .figure").textContent)'));
    await press('Customize'); await wait(500); await shot('home-edit'); const ids = () => js('api.getSettings().then((s) => (s.boards["life-home"] || []).map((c) => [c.id, c.w, c.h]))');
    const a = await middle('[data-tile=done] .handles b'); const b = await middle('[data-tile=water]'); await drag(a[0], a[1], b[0] + 30, b[1]); const moved = (await ids()).map((x) => x[0]); ok(`dragging moves a card (${moved.slice(0, 4)})`, moved.indexOf('done') === 2);
    const z = await middle('[data-tile=sleep] .sizer'); await drag(z[0], z[1], z[0] + 170, z[1] + 84); const sized = (await ids()).find((x) => x[0] === 'sleep'); const narrow = await js('document.querySelector(".tiles").clientWidth <= 1080'); ok(`its corner resizes it (${sized}${narrow ? ', a narrow window only changes the height' : ''})`, (narrow || sized[1] > 5) && sized[2] > 4); ok('and still nothing overlaps', await apart());
    await js('document.querySelector("[data-tile=water] .sizer").focus()'); win.focus(); await key('Right'); await wait(300); ok('the arrow keys resize it too', (await ids()).find((x) => x[0] === 'water')[1] === 6 && await js('/Water/.test(document.activeElement.getAttribute("aria-label"))'));
    await js('document.querySelector("[aria-label=\\"Hide Goals\\"]").click()'); await wait(300); ok('hidden', !(await ids()).some((x) => x[0] === 'goals') && await press('What affects what', '.board-panel')); await wait(400); ok('and another one added', (await ids()).at(-1)[0] === 'affects'); await press('Done', '.board-panel');
    await at('#/life/week'); await at('#/life/home'); ok('the page stays the way you left it', await js('document.querySelectorAll("[data-tile=goals]").length === 0 && document.querySelectorAll("[data-tile=affects]").length === 1')); await shot('home-mine');
    // --- Calendar
    await at('#/life/calendar'); await shot('calendar'); ok('the month, with weekly totals', await js('document.querySelectorAll(".cal-day").length >= 28 && document.querySelectorAll(".cal-week").length >= 4 && document.querySelectorAll(".cal-day.today").length === 1'));
    await js('document.querySelector(".cal-day.today").click()'); await wait(500); ok('a day opens', await js('Boolean(document.querySelector("dialog h2"))')); await js('document.querySelector("dialog").close()'); await wait(200);
    ok('it says when there are too few days', await js('/Too few days to say/.test(document.querySelector("[data-tile=affects]").innerText)')); await js('document.querySelector("[aria-label=\\"Previous month\\"]").click()'); await wait(700); ok('and the month before', await js('/\\?m=\\d{4}-\\d\\d$/.test(location.hash) && !document.querySelector(".cal-day.today")'));
    // --- Focus and the Now panel
    await at('#/life/focus'); await press('Lunch with Sam'); await press('Start'); await wait(700); await shot('focus'); ok('a session runs', await js('/^\\d+:\\d\\d$/.test(document.querySelector(".focus-time").textContent) && /Lunch with Sam/.test(document.querySelector(".focus-title").textContent)'));
    await press('Pause'); await wait(400); ok('and pauses', await js('api.life.focus().then((f) => !f.current.runningSince && /paused/.test(document.querySelector(".focus-now").innerText))'));
    await js('document.querySelector(".now-tab").click()'); await wait(700); await shot('now'); ok('the Now panel shows it, with the medicine', await js('/Lunch with Sam[\\s\\S]*Medicine[\\s\\S]*Sample/.test(document.querySelector(".now-panel").innerText)'));
    await js('(() => { const i = document.querySelector(".now-panel form input"); i.value = "water the plants"; i.form.requestSubmit(); })()'); await wait(500); ok('and adds things', await js('api.life.today().then((d) => d.list.some((x) => /water the plants/i.test(x.text)))'));
    await key('Escape'); await wait(500); ok('Escape closes it', await js('document.querySelector(".now-panel").inert && document.activeElement.classList.contains("now-tab")')); await press('Done, tick it'); await wait(500);
    ok('finishing ticks the plan', await js('api.life.today().then((d) => !d.focus && Boolean(d.plans.find((p) => /Lunch/.test(p.title)).doneAt))'));
    await at('#/gym/home'); ok('there’s no Now tab in Gym', await js('document.querySelector(".now-tab").hidden && !/Sample|Lunch|Stretch/.test(document.body.innerText)')); ok('Gym’s numbers fit too', await fits()); await shot('gym-home');
    // --- a goal's path
    await at('#/life/year'); await js('document.querySelector(".path-link").click()'); await wait(800); await js('(() => { const f = document.querySelector(".goal-page .ask-card"); f.querySelector("input[type=number]").value = 24; f.querySelector("input[type=text]").value = "lessons"; f.requestSubmit(); })()'); await wait(700);
    const steps = await js('api.life.year(new Date().getFullYear()).then((y) => api.life.path(y.goals[0].id)).then((p) => p.steps.length)'); ok(`a number becomes steps by month (${steps})`, steps === 12 - new Date().getMonth());
    await js('document.querySelector(".month.now [aria-label^=Plan]").click()'); await wait(500); ok('a step lands on today’s plan', await js('api.life.today().then(async (d) => { const p = d.plans.find((x) => /lessons/.test(x.title)); await api.life.donePlan(p.id, p.date, true); return Boolean(p); })')); await wait(500); await shot('goal'); ok('and ticking it there moves the goal', await js(`/^${Math.round(100 / steps)}$/.test(document.querySelector(".goal-page .ring .figure").textContent)`));
    // --- settings
    await at('#/settings'); await shot('settings'); ok('settings are sorted', await js('document.querySelectorAll(".set-nav a").length === 15 && [...document.querySelectorAll(".set-part")].filter((x) => !x.hidden).length === 1'));
    await js('(() => { const i = document.querySelector(".set-nav input"); i.value = "tray icon"; i.dispatchEvent(new Event("input")); })()'); await wait(200); await shot('settings-search'); ok('search finds one in any category', await js('[...document.querySelectorAll(".set-part .field")].filter((x) => x.offsetParent).some((x) => /^Tray icon/.test(x.innerText))'));
    await press('Personalization'); await wait(300); await js('document.querySelector("[aria-label=\\"Colour #4cc9e0\\"]").click()'); await wait(400); ok('your own colour', await js('api.getSettings().then((s) => s.look.accentLife === "#4cc9e0" && document.documentElement.style.getPropertyValue("--accent") !== "")'));
    await js('(() => { const i = document.querySelector("[aria-label=\\"Name this setup\\"]"); i.value = "Mine"; i.form.requestSubmit(); })()'); await wait(400); await press('Reset the look'); await wait(400); ok('back to the theme’s', await js('document.documentElement.style.getPropertyValue("--accent") === ""')); await press('Use it'); await wait(500); ok('a saved setup comes back', await js('api.getSettings().then((s) => s.look.accentLife === "#4cc9e0")')); await shot('settings-personal');
    await press('Bar and pages'); await wait(200); await js('document.querySelector("[aria-label=\\"Show Maps\\"]").click()'); await wait(400); ok('a page leaves the bar', await js('document.querySelectorAll(".dock [data-value]").length > 5 && !document.querySelector(".dock [data-value=maps]")')); ok('Home, Today and Meds can’t be hidden', await js('!document.querySelector("[aria-label=\\"Show Meds\\"], [aria-label=\\"Show Today\\"]")')); await js('document.querySelector("[aria-label=\\"Show Maps\\"]").click()'); await wait(200);
    await press('Appearance'); await wait(200); await js('(() => { const i = document.querySelector("[aria-label=\\"Clear glass\\"]"); i.value = 10; i.dispatchEvent(new Event("input")); })()'); ok('the glass changes while you drag', await js('Number(document.documentElement.style.getPropertyValue("--clear")) < 0.2')); await press('Done'); await wait(700); ok('Done goes back, and a change you didn’t keep is undone', await js('/goal/.test(location.hash) && Number(document.documentElement.style.getPropertyValue("--clear")) > 0.5'));
  }

  async function morning() {
    const at = (hash) => js(`location.hash = ${JSON.stringify(hash)}; 0`).then(() => wait(700)); const press = (text, where = '#view') => js(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(where)} + ' button')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)})); b?.click(); return Boolean(b); })()`);
    const hash = () => js('location.hash'); const fits = () => js('(() => { const v = document.getElementById("view"); return v.scrollHeight <= v.clientHeight + 1 && v.scrollWidth <= v.clientWidth + 1; })()');
    global.itIsMorning = true; await at('#/gym/home'); ok('it never opens in Gym', await hash() === '#/gym/home'); win.focus(); await wait(200);
    await at('#/life/home'); await wait(500); ok(`it opens in Life (${await hash()})`, await hash() === '#/life/morning'); await shot('morning'); ok('on one screen', await fits());
    await js('document.querySelector("[aria-label=\\"Mood: Great\\"]").click()'); await wait(300); await js('document.querySelector("[aria-label=\\"7 h of sleep\\"]")?.click()'); await wait(300); ok('how you are is kept at once', await js('api.life.today().then((d) => d.mood === 5 && d.sleep === 420)'));
    await press('Exercise', '.m-menu'); await press('Read', '.m-menu'); await press('Send the form', '.m-menu'); await wait(200); ok('picks show in the day', await js('document.querySelectorAll(".m-plan .mine").length === 3 && /^3 picked/.test(document.querySelector(".m-day [role=status]").textContent)'));
    await press('Something else'); await wait(300); await js('(() => { const i = document.querySelector("dialog input"); i.value = "Water the plants"; i.form.requestSubmit(); })()'); await wait(500); ok('your own joins the menu, picked', await js('/^4 picked/.test(document.querySelector(".m-day [role=status]").textContent) && [...document.querySelectorAll(".m-menu [aria-pressed=true]")].some((x) => /Water the plants/.test(x.textContent))'));
    await js('document.querySelector(".m-habits [role=checkbox][aria-checked=false], .m-habits input:not(:checked), .m-habits [aria-pressed=false]")?.click()'); await wait(400); await shot('morning-picked'); ok('still on one screen', await fits());
    await at('#/life/week'); await at('#/life/morning'); ok('what you picked waits for you', await js('/^4 picked/.test(document.querySelector(".m-day [role=status]").textContent)'));
    await press('Start my day'); await wait(900); ok('and becomes today’s plan', await hash() === '#/life/today' && await js('api.life.today().then((d) => ["Exercise", "Read", "Send the form", "Water the plants"].every((t) => d.plans.filter((p) => p.title === t).length === 1))'));
    await at('#/life/home'); await wait(400); ok('it doesn’t open twice', await hash() === '#/life/home');
    // --- pages
    const dots = () => js('document.querySelectorAll(".pager:not([hidden]) .dots-row button").length'); const n = await dots(); ok(`Home turns pages in a small window (${n})`, n > 1); await key('PageDown'); await wait(500);
    ok('Page Down turns one', await js('[...document.querySelectorAll(".dots-row button")].findIndex((x) => x.getAttribute("aria-current")) === 1')); ok('what’s on another page can’t be reached by accident', await js('[...document.querySelectorAll(".slab.away")].length > 0 && [...document.querySelectorAll(".slab.away")].every((x) => getComputedStyle(x).display === "none")')); await shot('page-2');
  }
}
