// "Nothing scrolls": opens every page, or every game, at one window size and measures it.
//   xvfb-run -a npx electron --no-sandbox -r ./scripts/fit-check.cjs .
//   SIZE=1366x728  WHAT=pages|games  PART=1/3 (games in parts)  OUT=dir (screenshots)  ONLY=a,b
const { app } = require('electron');
// a covered window would be slowed down by Windows, and several run at the same time
for (const x of ['disable-background-timer-throttling', 'disable-renderer-backgrounding', 'disable-backgrounding-occluded-windows']) app.commandLine.appendSwitch(x);
const fs = require('fs'); const os = require('os'); const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forty-fit-'));
app.setPath('userData', dir); const set = app.setPath.bind(app); app.setPath = (n, p) => (n === 'userData' ? undefined : set(n, p));
const [W, H] = (process.env.SIZE || '1920x1040').split('x').map(Number); const WHAT = process.env.WHAT || 'pages'; const [PART, OF] = (process.env.PART || '1/1').split('/').map(Number); const { OUT } = process.env;
if (OUT) fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ welcomed: true, morningCheckin: false, knowsName: true, persistNotice: false, persistVersion: 1, offlineMode: true, checkinCountAsked: true, lastSeenVersion: require('../package.json').version, windowBounds: { x: 0, y: 0, width: W, height: H }, theme: process.env.THEME || 'night', glass: 'off' }));
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
// if it stands still, say where: before the window, while it loads, or on which screen
let at = 'no window yet'; let since = Date.now(); let screens = 0; let page = null; const now = (what) => { at = what; since = Date.now(); };
setTimeout(() => { const c = page && !page.isDestroyed() ? page : null; console.log(`BAD TIMEOUT: ${Math.round((Date.now() - since) / 1000)} s at "${at}", after ${screens} screens; ${c ? `loading ${c.isLoading()}, crashed ${c.isCrashed()}, ${c.getURL()}` : 'no page'}; started after ${Math.round(started / 1000)} s`); app.exit(2); }, 170000);
let started = -1000; app.whenReady().then(() => { started = process.uptime() * 1000; now('ready, no window yet'); });

// What may scroll inside its own box: text you write or read, lists you search in, and the hours of the week.
const MAY = '.scroll-in, .counter, .note-body, .note-list, .wk-scroll, .menu, .strip, .chess-moves, .moves, textarea, .items, .habit-rows, .goal-list, .set-nav, .task-list';
const measure = `(() => { const v = document.getElementById('view'); const out = []; const name = (e) => e.tagName.toLowerCase() + (e.className?.baseVal === undefined && e.className ? '.' + String(e.className).trim().split(/\\s+/).join('.') : '') + (e.getAttribute('aria-label') ? '[' + e.getAttribute('aria-label').slice(0, 24) + ']' : '');
  if (v.scrollHeight > v.clientHeight + 1 || v.scrollWidth > v.clientWidth + 1) out.push('the page is ' + v.scrollWidth + '×' + v.scrollHeight + ' in ' + v.clientWidth + '×' + v.clientHeight);
  for (const e of v.querySelectorAll('*')) { if (!e.clientHeight || e.closest('.away, svg') || e.matches('.booked, .plain, input, select, .sr, .map-stage, .wk-block, .wk-any')) continue; const o = getComputedStyle(e); const by = e.scrollHeight - e.clientHeight;
    if (by > 3 && /auto|scroll/.test(o.overflowY) && !e.closest(${JSON.stringify(MAY)}) && !e.querySelector(${JSON.stringify(MAY.split(', ').filter((x) => /items|rows|goal|task|scroll-in|counter/.test(x)).join(', '))})) out.push(name(e) + (e.closest('[data-tile]') ? ' in ' + e.closest('[data-tile]').dataset.tile : '') + ' scrolls by ' + by);
    else if (by > 6 && o.overflowY === 'hidden' && e.matches('.slab, .kpi, .lg-card, .shelf > *, .shelf')) out.push(name(e) + ' cuts off ' + by); }
  const z = v.querySelector('.staged')?.style.zoom; const dots = document.querySelectorAll('.pager:not([hidden]) .dots-row button').length;
  return { out: [...new Set(out)], pages: dots || 1, zoom: z ? Number(z) : 1 }; })()`;

app.on('browser-window-created', (_e, win) => { const c = win.webContents; c.on('did-start-loading', () => { if (!page) now('a window is loading'); }); c.on('render-process-gone', (_x, d) => console.log('BAD the page crashed:', d.reason, at)); c.on('unresponsive', () => console.log('BAD the page stopped answering:', at)); win.webContents.once('did-finish-load', () => { if (win.webContents.getURL().split('#')[0].endsWith('mind-gym/index.html')) { page = c; now('loaded'); go(win).catch((err) => { console.log('BAD', err); app.exit(1); }); } }); });

async function go(win) {
  const js = (c) => win.webContents.executeJavaScript(c); let bad = 0; let n = 0;
  win.webContents.on('console-message', (m) => { if (m.level === 'error' && !require('./not-ours.cjs')(m)) { bad++; console.log('BAD page error:', m.message, m.sourceId, m.lineNumber); } });
  await wait(900); now('saving a setting'); await js('api.setSettings({ persistNotice: false })'); now('first screen'); await wait(200);
  const shot = async (name) => { if (OUT) fs.writeFileSync(path.join(OUT, `${name.replace(/[/?=]/g, '-')}.png`), (await win.webContents.capturePage()).toPNG()); };
  // cards slide in when a page turns; on a busy computer that takes longer, and a card on its way isn't cut off
  const still = async () => { for (let i = 0; i < 40 && await js(`[...document.querySelectorAll('.shelf > *')].some((e) => !/^(none|matrix\\(1, 0, 0, 1, 0, 0\\))$/.test(getComputedStyle(e).transform))`); i++) await wait(100); };
  const look = async (name) => {
    now(name); let m = await js(measure); const all = [...m.out]; const { pages, zoom } = m;
    await shot(name);
    for (let i = 1; i < pages && i < 12; i++) { await js(`document.querySelectorAll('.dots-row button')[${i}]?.click(); 0`); await wait(450); await still(); m = await js(measure); all.push(...m.out.map((x) => `page ${i + 1}: ${x}`)); if (i < 4) await shot(`${name} ${i + 1}`); }
    n++; screens = n; now(`${name} is done`); if (all.length) { bad++; console.log(`BAD ${name}: ${[...new Set(all)].join('; ')}`); }
    if (pages > 1 || zoom < 1) console.log(`   ${name}: ${pages > 1 ? `${pages} pages` : ''}${zoom < 1 ? ` at ${Math.round(zoom * 100)} %` : ''}`);
  };
  if (WHAT === 'games') {
    const ids = await js("import('app://mind-gym/gym/games/registry.js').then((m) => m.GAMES.map((g) => g.meta.id))"); const only = process.env.ONLY?.split(',');
    for (const id of ids.filter((x, i) => (only ? only.includes(x) : i % OF === PART - 1))) {
      await js(`location.hash = '#/gym/play/${id}?d=${process.env.LEVEL || 5}&seed=fit1'; 0`); await wait(320); await look(`${id} intro`);
      await js("document.querySelector('.play-stage .btn.primary')?.click(); 0"); await wait(id.startsWith('tatham') ? 900 : 420); await look(id);
      const broken = await js("document.querySelector('.play-stage .g-msg.bad')?.textContent || ''"); if (/^Could not start|is not a function|not defined|undefined|null/.test(broken)) { bad++; console.log(`BAD ${id}: ${broken}`); }
    }
  } else {
    now('adding made-up days'); await js(`(async () => { const l = api.life; const p2 = (x) => String(x).padStart(2, '0'); const day = (n) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }; const t = day(0);
      for (const [title, time, m] of [['Morning walk', '08:00', 30], ['Team call', '11:00', 45], ['Lunch with Sam', '13:00', 60], ['Read two chapters', '20:00', 40]]) await l.addPlan({ title, date: t, time, durationMin: m });
      const hs = []; for (const name of ['Read before bed', 'Stretch', 'No phone at breakfast', 'Walk']) hs.push(await l.addHabit({ name, rule: { freq: 'daily' } }));
      for (let i = 0; i < 40; i++) { await l.metric(day(-i), 'sleep_min', 350 + ((i * 47) % 140)); await l.metric(day(-i), 'mood', 1 + (i % 5)); await l.metric(day(-i), 'water', i % 8); for (const h of hs) if (i % 3) await l.habit(h, day(-i), true); }
      const y = new Date().getFullYear(); for (const title of ['Read 24 books', 'Run 10 km', 'Learn to cook']) await l.saveGoal(y, { title }); const g = (await l.year(y)).goals[0].id; for (let i = 0; i < 4; i++) await l.addStep(g, { title: 'Step ' + i, period: t.slice(0, 7) });
      await api.meds.save({ active: true, name: 'Sample', strength: '10 mg', schedule: { kind: 'daily', times: ['23:58'], amount: '1 tablet', instructions: 'with food', valid_from: t } }); return 1; })()`);
    const more = await js(require('./more-life.cjs').page); const goal = await js('api.life.year(new Date().getFullYear()).then((y) => y.goals[0].id)');
    const P = ['life/home', 'life/today', 'life/plan?view=week', 'life/plan?view=month', 'life/focus', 'life/projects', `life/projects/${more.project}`, `life/projects/${more.project}/map`, `life/habit/${more.habit}`, 'life/review', 'life/new-year', 'life/year', `life/year/goal/${goal}`, 'life/notes?view=map', 'life/notes', 'life/meds', 'life/me', 'life/morning', 'gym/home', 'gym/train', 'gym/train/mix', 'gym/train/marathon', 'gym/train/playlists', 'gym/train/playlist/new', 'gym/train/skill/logic', 'gym/train/checkin', 'gym/games', 'gym/chess', 'gym/chess/rook', 'gym/learn/keywords', 'gym/learn/map', 'gym/learn/watch', 'gym/learn/learned', 'gym/learn/keyword/entropy', 'gym/review', 'gym/review/cards', 'gym/stats',
      ...['look', 'personal', 'bar', 'life', 'medicine', 'training', 'reviews', 'checkins', 'channels', 'window', 'sources', 'keys', 'keyboard', 'data', 'about'].map((x) => `settings/${x}`), 'licenses', 'whats-new', 'welcome'];
    for (const p of P.filter((x) => !process.env.ONLY || process.env.ONLY.split(',').some((o) => x.startsWith(o)))) { await js(`location.hash = '#/${p}'; 0`); await wait(650); await look(p.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/, 'x')); }
  }
  console.log(`fit: ${W}×${H}, ${n} screens, ${bad} bad`);
  app.exit(bad ? 1 : 0);
}
