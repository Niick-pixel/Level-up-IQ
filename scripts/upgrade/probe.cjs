// Upgrade test with two real apps. Preloaded with -r, first into 1.3.0 (UPGRADE=write), which uses
// it like a person would, then into this version (UPGRADE=read) on the same Windows/Linux account.
// What the pages can see must be identical. Run by check.mjs.
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const OUT = process.env.UPGRADE_OUT;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
if (process.env.UPGRADE === 'write') { // adding a keyword needs Wikipedia, so use 1.3's own class for it
  app.setName('Mind Gym');
  const { Learning } = require(path.join(process.cwd(), 'src/main/learning.js'));
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  new Learning(app.getPath('userData')).addUserKeyword({ summary: { title: 'Tardigrade', extract: 'A sample summary of a very small animal.', url: 'https://en.wikipedia.org/wiki/Tardigrade' }, domain: 'biology', taken: () => false });
}
setTimeout(() => { console.error('took too long'); app.exit(2); }, 60 * 1000);

const USE = `(async () => {
  const a = window.api;
  await a.setSettings({ theme: 'forest', dailyGoalMinutes: 25, reminderTimes: ['07:15', '21:40'], offlineMode: true, dailyReminder: false,
    playlists: [{ id: 'morning-logic', name: 'Morning logic', games: ['sudoku', 'stroop'] }], chessProgress: { rook: { done: true, stars: 3 }, bishop: { done: true, stars: 2 } } });
  const metas = (await import(PATH)).GAMES.map((g) => g.meta).slice(0, 12);
  for (const [i, meta] of metas.entries()) {
    const t = Date.now() - 60000;
    await a.recordResult({ gameId: meta.id, seed: 'up' + i, difficulty: 1 + (i % 6), score: 200 + i * 37, accuracy: 0.5 + i / 30, durationMs: 60000, completed: true, startedAt: t }, meta);
  }
  await a.recordPractice(180000);
  for (const id of ['entropy', 'castle']) { await a.exploreKeyword(id); await a.sessionLearn(id).catch(() => 0); await a.sessionFinish(id, { quizCorrect: 4, quizTotal: 5, explainScore: 0.8, activeMs: 240000, predicted: true, explained: true }).catch((e) => console.log(e.message)); }
  for (const c of (await a.reviewQueue(50)).slice(0, 2)) await a.reviewCard(c.id, 3, 4000);
  await a.addToWatch({ source: 'youtube', id: 'dQw4w9WgXcQ', title: 'A sample video', channel: 'Sample', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
  return true;
})()`;
const SEE = `(async () => {
  const a = window.api; const s = await a.getSettings();
  const own = {}; for (const k of ['theme','dailyGoalMinutes','reminderTimes','playlists','chessProgress','offlineMode','dailyReminder']) own[k] = s[k];
  const sum = await a.statsSummary(); const cards = await a.allCards();
  return JSON.parse(JSON.stringify({ own, summary: sum, ratings: await a.ratings(), cards, streak: await a.streak(), days: await a.statsDays(30), user: await a.userKeywords(), learned: await a.learnedItems(), watch: await a.watchList(), secrets: await a.secretsStatus() }));
})()`;

app.on('browser-window-created', (_e, win) => win.getTitle() !== 'Medicine' && win.getTitle() !== 'Quick capture' && win.webContents.once('did-finish-load', async () => {
 try {
  win.webContents.on('console-message', (m) => { if (m.level === 'error') console.log('page:', m.message); });
  const js = (c) => win.webContents.executeJavaScript(c);
  await wait(1500);
  if (process.env.UPGRADE === 'write') {
    const games = fs.existsSync(path.join(app.getAppPath(), 'src/renderer/gym')) ? '/gym/games/registry.js' : '/games/registry.js';
    await js(USE.replace('PATH', JSON.stringify(games)));
    await js(`window.api.setSecret('nasa', '${'A1b2'.repeat(10)}').then(() => true, (e) => { if (/encrypt/.test(e.message)) return false; throw e; })`);
  }
  await wait(500);
  fs.writeFileSync(OUT, JSON.stringify(await js(SEE), null, 1));
  console.log('data folder:', app.getPath('userData'));
  await wait(300);
  require('../leave.cjs')(0);
 } catch (err) { console.error(err); app.exit(1); }
}));
