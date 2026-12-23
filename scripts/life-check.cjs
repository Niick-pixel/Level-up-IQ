// npm run life:check: a made-up day in a throwaway folder, driven through the real app.
// LIFE_OUT=folder for screenshots, SIZE=1920x1080, THEME=sand
const { app, BrowserWindow } = require('electron'); const fs = require('fs'); const os = require('os'); const path = require('path');
const OUT = process.env.LIFE_OUT || path.join(__dirname, '..', 'smoke', 'life'); fs.mkdirSync(OUT, { recursive: true });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mgt-')); app.setPath('userData', dir); const set = app.setPath.bind(app); app.setPath = (n, p) => (n === 'userData' ? undefined : set(n, p));
const [W, H] = (process.env.SIZE || '1280x820').split('x').map(Number);
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ windowBounds: { x: 0, y: 0, width: W, height: H }, theme: process.env.THEME || 'night' }));
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0;
setTimeout(() => { console.log('TIMEOUT'); app.exit(2); }, 70000);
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
  const cap = BrowserWindow.getAllWindows().find((w) => w.getTitle() === 'Quick capture'); ok('capture window is ready', Boolean(cap));
  if (cap) {
    cap.webContents.send('capture:show', { theme: process.env.THEME || 'night' }); cap.show(); await wait(400);
    const cj = (c) => cap.webContents.executeJavaScript(c);
    await cj('(() => { const i = document.querySelector("input"); i.value = "team call thu 11am for 45 min"; i.dispatchEvent(new Event("input")); })()'); await wait(600); await shot('capture', cap);
    await cj('document.querySelector("form").requestSubmit()'); await wait(400); ok('capture saves', await cj('/Saved: 1 plan/.test(document.body.innerText)'));
    ok('capture can do nothing else', await cj('Object.keys(window.capture).length === 5 && !window.api')); await wait(900); ok('and closes', !cap.isVisible());
  }
}
