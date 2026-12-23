// npm run life:check: a made-up day in a throwaway folder, driven through the real app.
// LIFE_OUT=folder for screenshots, SIZE=1920x1080, THEME=sand
const { app, BrowserWindow } = require('electron'); const fs = require('fs'); const os = require('os'); const path = require('path');
const OUT = process.env.LIFE_OUT || path.join(__dirname, '..', 'smoke', 'life'); fs.mkdirSync(OUT, { recursive: true });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mgt-')); app.setPath('userData', dir); const set = app.setPath.bind(app); app.setPath = (n, p) => (n === 'userData' ? undefined : set(n, p));
const [W, H] = (process.env.SIZE || '1280x820').split('x').map(Number);
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ windowBounds: { x: 0, y: 0, width: W, height: H }, theme: process.env.THEME || 'night' }));
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0;
setTimeout(() => { console.log('TIMEOUT'); app.exit(2); }, 90000);
let started = false;
app.on('browser-window-created', (_e, win) => { win.webContents.on('console-message', (m) => { if (m.level === 'error' || m.level === 'warning') { console.log('page:', m.message); bad++; } }); if (started || ['Medicine', 'Quick capture'].includes(win.getTitle())) return; started = true; win.webContents.once('did-finish-load', () => go(win).then(() => app.exit(bad ? 1 : 0), (e) => { console.log('FAIL', e); app.exit(1); })); });
async function go(win) {
  const js = (c) => win.webContents.executeJavaScript(c); const shot = async (n, w = win) => fs.writeFileSync(path.join(OUT, `${n}.png`), (await w.webContents.capturePage()).toPNG());
  const ok = (what, x) => { console.log(x ? 'ok ' : 'BAD', what); if (!x) bad++; };
  await wait(1200);
  await js(`(async () => { const l = api.life; const t = (await l.today()).date; const day = (n) => { const d = new Date(t + 'T12:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    await l.addPlan({ title: 'Walk', date: t, time: '08:00', durationMin: 30 }); const p = await l.addPlan({ title: 'Team call', date: t, time: '11:00', durationMin: 45, rule: { freq: 'weekly', every: 1, days: [0,1,2,3,4,5,6] } }); await l.addPlan({ title: 'Lunch with Sam', date: t, time: '23:40', durationMin: 60, annoy: 'nudge' }); await l.donePlan(p, t, true);
    await l.addPlan({ title: 'Send the form', date: day(-2) });
    for (const n of ['Read before bed', 'Stretch', 'No phone at breakfast']) { const h = await l.addHabit({ name: n, rule: { freq: 'daily' } }); for (let i = n.length % 3; i < 7; i++) await l.habit(h, day(-i), true); }
    await l.addItem('Fix the shelf'); await l.addItem('Comprar flores'); await l.top(t, 1, { text: 'Finish the report' }); await l.metric(t, 'water', 3);
    for (let i = 0; i < 7; i++) await l.metric(day(-i), 'sleep_min', 390 + ((i * 47) % 120)); await l.addMetric(t, 'move_min', 15); await l.metric(t, 'mood', 4); await l.addCounter('No scrolling in bed'); await l.addBook({ title: 'A long book', pages: 400 }); await l.line(day(-1), 'Rain all day, and it was fine.'); await l.word(new Date().getFullYear(), 'Steady'); await l.saveGoal(new Date().getFullYear(), { title: 'Learn the piano', nextAction: 'Book a first lesson' });
    await api.meds.save({ active: true, name: 'Sample', strength: '10 mg', schedule: { kind: 'daily', times: ['23:58'], amount: '1 tablet', instructions: 'with food', valid_from: t } }); return 1; })()`);
  await js("location.hash='#/life/today'; 0"); await wait(1100); await shot('today');
  ok('seven tiles', await js('document.querySelectorAll(".slab").length === 7'));
  // typing survives a redraw
  await js('(() => { const i = document.querySelector("[data-keep=quick]"); i.focus(); i.value = "half a thought"; i.setSelectionRange(4, 4); })()');
  await js('api.life.addItem("Another")'); await js('api.life.today().then(async (d) => { await api.life.addPlan({ title: "New one", date: d.date }) })'); await wait(400);
  ok('typing survives a redraw', await js('(() => { const i = document.querySelector("[data-keep=quick]"); return document.activeElement === i && i.value === "half a thought" && i.selectionStart === 4; })()'));
  await js('(() => { const i = document.querySelector("[data-keep=quick]"); i.value = "dinner 8pm for 45 min"; i.form.requestSubmit(); })()'); await wait(500);
  ok('quick add', await js('/dinner/i.test(document.querySelector("[data-tile=plan]").innerText) && document.querySelector("[data-keep=quick]").value === ""'));
  await js('(() => { document.querySelector("[data-tile=water] [aria-label=\\"One more glass\\"]").click(); })()'); await wait(400);
  ok('water', await js('document.querySelector("[data-tile=water] .figure").textContent === "4"'));
  await js('(() => { const t = document.querySelector("[data-tile=dump] textarea"); t.value = "gym every mon wed fri 7am\\ncall mom sat at 5\\nmeditate every day\\npastilla Samplex 50 mg todos los días 8am\\nbuy milk"; t.dispatchEvent(new Event("input")); [...document.querySelectorAll("[data-tile=dump] .btn")].find((b) => b.textContent === "Sort it").click(); })()'); await wait(700); await shot('sort');
  ok('preview before saving', await js('document.querySelectorAll("dialog .cap-row").length === 5'));
  await js('document.querySelector("dialog .btn.primary").click()'); await wait(700);
  ok('all saved', await js('api.life.today().then((d) => d.list.some((x) => /milk/.test(x.text)) && d.habits.length === 4)'));
  await js('[...document.querySelectorAll("[data-tile=plan] .name")][0].click()'); await wait(600); await shot('plan-form'); await js('document.querySelector("dialog").close()'); await wait(200);
  await js('[...document.querySelectorAll(".foot .btn")][1].click()'); await wait(600); await shot('options'); await js('document.querySelector("dialog").close()'); await wait(200);
  await js('[...document.querySelectorAll(".foot .btn")][2].click()'); await wait(600); await shot('close-out'); await js('document.querySelector("dialog").close()'); await wait(200);
  await js('[...document.querySelectorAll(".foot .btn")][0].click()'); await wait(500); await shot('arrange');
  await js('api.life.today().then((d) => api.life.layout(d.tiles.map((id) => ({ id, size: ["plan"].includes(id) ? "L" : "S" }))))'); await wait(300); await js('[...document.querySelectorAll(".ask-card .btn.primary")].at(-1).click()'); await wait(600);
  ok('all fourteen tiles', await js('document.querySelectorAll(".slab").length === 14')); await shot('all'); await js('document.getElementById("view").scrollTop = 620; 0'); await wait(400); await shot('all-2');
  ok('no two tiles overlap', await js(`(() => { const r = [...document.querySelectorAll('.slab')].map((e) => e.getBoundingClientRect()); return r.every((a, i) => a.width > 150 && r.every((b, j) => i === j || a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1)); })()`));
  ok('nothing scrolls sideways', await js('document.getElementById("view").scrollWidth <= innerWidth'));
  ok('at most six glass surfaces', await js('[...document.querySelectorAll(".lens, .frost")].length <= 6'));
  // --- week: mouse, keyboard, repeating plans
  await js("location.hash='#/life/week'; 0"); await wait(700);
  const mouse = (type, x, y) => win.webContents.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1 });
  const key = async (keyCode, modifiers = []) => { win.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers }); win.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers }); await wait(90); };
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
  // --- year
  await js("location.hash='#/life/year'; 0"); await wait(700);
  await js("(() => { const i = document.querySelector('.wheel-bars input'); i.value = 8; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); })()"); await wait(300);
  const k = await js("(() => { const r = document.querySelector('.w-knob[data-area=work]').getBoundingClientRect(); const c = document.querySelector('.wheel').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, c.x + c.width / 2, c.y + c.height / 2]; })()");
  mouse('mouseDown', k[0], k[1]); mouse('mouseMove', k[0] + (k[0] - k[2]) * 0.6, k[1] + (k[1] - k[3]) * 0.6); await wait(80); mouse('mouseUp', k[0] + (k[0] - k[2]) * 0.6, k[1] + (k[1] - k[3]) * 0.6); await wait(350);
  ok('the wheel and the bars agree', await js("api.life.year(new Date().getFullYear()).then((y) => { const w = Object.values(y.wheels).at(-1); return w.body === 8 && w.work === 8 && document.querySelectorAll('.wheel-bars input')[2].value === '8'; })"));
  await shot('year'); ok('one square per day', await js("document.querySelectorAll('.heat button').length >= 365"));
  await js("document.querySelector('.heat .today').click()"); await wait(500); await shot('year-day'); ok('a square opens its day', await js("Boolean(document.querySelector('dialog h2'))")); await js("document.querySelector('dialog').close()"); await wait(150);
  await js("[...document.querySelectorAll('.year-head .btn')].at(-1).click()"); await wait(500); await shot('copy'); ok('the text is shown first, without medicine', await js("(() => { const t = document.querySelector('dialog textarea').value; return /piano/.test(t) && !/Sample|mood/i.test(t); })()")); await js("document.querySelector('dialog').close()"); await wait(150);
  const cap = BrowserWindow.getAllWindows().find((w) => w.getTitle() === 'Quick capture'); ok('capture window is ready', Boolean(cap));
  if (cap) {
    cap.webContents.send('capture:show', { theme: process.env.THEME || 'night' }); cap.show(); await wait(400);
    const cj = (c) => cap.webContents.executeJavaScript(c);
    await cj('(() => { const i = document.querySelector("input"); i.value = "team call thu 11am for 45 min"; i.dispatchEvent(new Event("input")); })()'); await wait(600); await shot('capture', cap);
    await cj('document.querySelector("form").requestSubmit()'); await wait(400); ok('capture saves', await cj('/Saved: 1 plan/.test(document.body.innerText)'));
    ok('capture can do nothing else', await cj('Object.keys(window.capture).length === 5 && !window.api')); await wait(900); ok('and closes', !cap.isVisible());
  }
}
