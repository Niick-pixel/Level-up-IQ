// Readability, in real pixels: every text against what is really behind it, in every theme.
// Text is made invisible for one picture, so what's left is the background. At least 4.5 to 1, or 3 to 1 for large text.
// SEED=new (nearly empty, the default) or full.  PAGES=life/home,…  OUT=folder for pictures
const { app } = require('electron'); const fs = require('fs'); const os = require('os'); const path = require('path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mgc-')); const set = app.setPath.bind(app); app.setPath = (n, p) => (n === 'userData' ? undefined : set(n, p)); set('userData', dir);
require('electron').globalShortcut.register = () => false;
const [W, H] = (process.env.SIZE || '1600x1000').split('x').map(Number); const FULL = process.env.SEED === 'full'; const OUT = process.env.OUT; if (OUT) fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ welcomed: true, knowsName: true, morningCheckin: false, persistNotice: true, persistVersion: 1, checkinCountAsked: true, offlineMode: true, glass: 'full', lastSeenVersion: require('../package.json').version, windowBounds: { x: 0, y: 0, width: W, height: H } }));
if (FULL) require('./more-life.cjs').before(dir);
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0; let started = false;
setTimeout(() => { console.log('TIMEOUT'); app.exit(2); }, 85000);
app.on('browser-window-created', (_e, w) => w.webContents.once('did-finish-load', () => { if (started || !w.webContents.getURL().split('#')[0].endsWith('mind-gym/index.html')) return; started = true; go(w).then(() => require('./leave.cjs')(bad ? 1 : 0), (e) => { console.log('FAILED', e); app.exit(1); }); }));
const lum = (c) => { const [r, g, b] = c.map((x) => { const v = x / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

/** A finished picture: two in a row are the same and not one flat colour. A busy computer hands out half-drawn ones. */
async function still(w) {
  let last = null; let img;
  for (let i = 0; i < 20; i++) { img = await w.webContents.capturePage(); const b = img.toBitmap(); if (last?.equals(b) && b.some((v, k) => k % 4 === 0 && Math.abs(v - b[0]) > 40)) return img; last = b; await wait(200); }
  console.log('still moving after 20 pictures'); return img;
}

async function go(w) {
  const js = (c) => w.webContents.executeJavaScript(c); await wait(800);
  await js(`(async () => { const l = api.life; const t = (await l.today()).date; const day = (n) => { const d = new Date(t + 'T12:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    await api.meds.save({ active: true, name: 'Sample', strength: '10 mg', schedule: { kind: 'daily', times: ['23:58'], amount: '2', instructions: '', valid_from: t } }); await l.metric(t, 'sleep_min', 430); await l.metric(t, 'water', 2);
    if (${FULL}) { for (const [title, time] of [['Walk', '08:00'], ['Call', '11:00'], ['Read', '20:00']]) await l.addPlan({ title, date: t, time, durationMin: 30 }); await l.addHabit({ name: 'Stretch', rule: { freq: 'daily' } }); await l.donePlan((await l.today()).plans[0].id, t, true);
      for (let i = 0; i < 40; i++) { await l.metric(day(-i), 'sleep_min', 380 + ((i * 47) % 120)); await l.metric(day(-i), 'mood', 2 + (i % 3)); await l.metric(day(-i), 'water', 3 + (i % 5)); } await l.saveGoal(new Date().getFullYear(), { title: 'Read 24 books' }); localStorage.setItem('home.trend', 'sleep_min'); }
    return 1; })()`);
  const more = FULL ? await js(require('./more-life.cjs').page) : {}; // PROJ and HABIT in PAGES are the ones made here
  await js('location.reload(); 0').catch(() => {}); await wait(1300);
  for (const page of (process.env.PAGES || 'life/home').replaceAll('PROJ', more.project).replaceAll('HABIT', more.habit).split(',')) for (const theme of (process.env.THEMES || 'day,sand,night,dusk,forest').split(',')) {
    await js(`api.setSettings({ theme: '${theme}' }).then(() => { location.hash = '#/${page}'; })`); await wait(900);
    const texts = JSON.parse(await js(`(() => { const out = []; const c = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
      const rgba = (v) => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
      const cut = (e, b) => { for (let x = e.parentElement; x && x.id !== 'view'; x = x.parentElement) if (/auto|scroll/.test(getComputedStyle(x).overflowY)) { const o = x.getBoundingClientRect(); if (b.top < o.top || b.bottom > o.bottom) return true; } return false; }; // half scrolled away
      const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
      while ((n = it.nextNode())) { const e = n.parentElement; if (!n.data.trim() || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('script, style, [hidden], .toast, :disabled, .sr')) continue;
        const r = document.createRange(); r.selectNodeContents(n); const s = getComputedStyle(e); const color = rgba(e.closest('svg') ? s.fill : s.color); const big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && +s.fontWeight >= 700);
        for (const b of r.getClientRects()) { const x = b.x + b.width / 2; const y = b.y + b.height / 2; const top = document.elementFromPoint(x, y); if (cut(e, b) || b.width < 3 || b.height < 3 || !top || !(e.contains(top) || top.contains(e))) continue; out.push({ t: n.data.trim().slice(0, 40), color, big, r: [b.x, b.y, b.width, b.height] }); } }
      const st = document.createElement('style'); st.id = 'no-text'; st.textContent = '* { color: transparent !important; transition: none !important; } svg text { fill: transparent !important; }'; document.head.append(st); return JSON.stringify(out); })()`));
    await wait(450); const img = await still(w); const px = img.toBitmap(); const size = img.getSize(); const k = size.width / W;
    await js("document.getElementById('no-text').remove()"); let low = 99; let where = '';
    for (const { t, color, big, r } of texts) {
      const all = []; const x1 = Math.min(size.width - 1, (r[0] + r[2]) * k); const y1 = Math.min(size.height - 1, (r[1] + r[3]) * k);
      for (let y = Math.max(0, Math.round(r[1] * k)); y < y1; y += 2) for (let x = Math.max(0, Math.round(r[0] * k)); x < x1; x += 2) { const i = (y * size.width + x) * 4; const bg = [px[i + 2], px[i + 1], px[i]]; const a = color[3] / 255; const [p, q] = [lum(color.slice(0, 3).map((c, j) => c * a + bg[j] * (1 - a))), lum(bg)].sort((m, n) => n - m); all.push((p + 0.05) / (q + 0.05)); }
      if (!all.length) continue; all.sort((m, n) => m - n); const worst = all[Math.floor(all.length * 0.03)]; // a few pixels of a neighbour don't count
      if (worst < low) { low = worst; where = t; } if (worst < (big ? 3 : 4.5)) { bad++; console.log(`BAD ${page} ${theme}: “${t}” ${worst.toFixed(2)}`); }
    }
    console.log(`${page} ${theme}: ${texts.length} texts, lowest ${low.toFixed(2)} (“${where}”)`);
    if (OUT) fs.writeFileSync(path.join(OUT, `${page.replaceAll('/', '-')}-${theme}.png`), (await w.webContents.capturePage()).toPNG());
  }
}
