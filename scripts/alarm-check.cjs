// npm run alarm:check: runs the alarm demo (the whole escalation in 60 seconds) in the real app and
// checks what you would see: on top, no stolen keyboard, a tap isn't enough, closing isn't an answer.
const { app, powerSaveBlocker } = require('electron');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
const check = (what, ok) => { console.log(`${ok ? 'ok ' : 'BAD'} ${what}`); if (!ok) problems.push(what); };
setTimeout(() => { console.error('alarm check: took too long'); app.exit(2); }, 95 * 1000);
let alarm = null;
app.on('browser-window-created', (_e, w) => {
  w.webContents.on('console-message', (m) => { if (m.level === 'error' && !require('./not-ours.cjs')(m)) problems.push(m.message); });
  if (w.getTitle() === 'Medicine') { if (!alarm) { alarm = w; run().catch((e) => { console.error(e); app.exit(1); }); } }
});
const js = (c) => alarm.webContents.executeJavaScript(c);
const stage = () => js('Number(document.body.dataset.stage)');
const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return Date.now() - t; await wait(100); } return null; };
async function press(ms) {
  const [x, y] = await js('(() => { const r = document.querySelector(".hold").getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; })()');
  alarm.webContents.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
  await wait(ms);
  alarm.webContents.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
  await wait(400);
}
async function run() {
  check('the window appears', await until(() => alarm.isVisible(), 25000) !== null);
  const t0 = Date.now();
  await wait(700);
  check('on top of other windows', alarm.isAlwaysOnTop());
  check('without taking the keyboard', !alarm.isFocused());
  check('gentle first', await stage() === 0);
  check('the PC can’t fall asleep', powerSaveBlocker.isStarted(0) || powerSaveBlocker.isStarted(1));
  await press(200);
  check('a tap doesn’t answer it', await js('Boolean(document.querySelector(".hold"))'));
  check('louder after a minute (12 s here)', await until(async () => await stage() === 1, 14000) !== null);
  alarm.close();
  await wait(50);
  const back = await until(() => alarm.isVisible() && !alarm.isMinimized(), 12000);
  check(`closing it isn’t an answer: back after ${back} ms`, back !== null && back <= 10000);
  check('harsh after three minutes (36 s here)', await until(async () => await stage() === 2, 30000) !== null);
  check('last stage after five minutes (60 s here)', await until(async () => await stage() === 3, 30000) !== null && Date.now() - t0 < 64000);
  check('still ringing', await js('/It rings until you answer|snoozes left/.test(document.body.innerText)'));
  await press(1800);
  check('holding for 1.5 seconds answers it', await js('/Taken at \\d\\d:\\d\\d/.test(document.body.innerText)'));
  check('and it goes away', await until(() => !alarm.isVisible(), 6000) !== null);
  console.log(problems.length ? `alarm check: ${problems.length} problems\n${problems.join('\n')}` : 'alarm check: all good');
  require('./leave.cjs')(problems.length ? 1 : 0);
}
