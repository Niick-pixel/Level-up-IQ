// npm run start:check: starts the app again and again, alone and four at once, and shows any start that stood still.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const electron = createRequire(import.meta.url)('electron');
const run = () => new Promise((done) => {
  let out = ''; const p = spawn(electron, [...(process.platform === 'linux' ? ['--no-sandbox'] : []), '-r', './scripts/start-check.cjs', '.']);
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => done({ code, line: out.split('\n').find((l) => /^(ok|STOOD STILL)/.test(l)) || out.slice(-600) }));
});
const all = []; const note = (how, rs) => { for (const r of rs) { all.push(r); if (r.code || !r.line.startsWith('ok')) console.log(`BAD ${how}, exit ${r.code}: ${r.line}`); } };
for (let i = 0; i < 6; i++) note('alone', [await run()]);
for (let i = 0; i < 12; i++) note('four at once', await Promise.all([run(), run(), run(), run()]));
const bad = all.filter((r) => r.code || !r.line.startsWith('ok')).length; console.log(`an ordinary start: ${all[0].line}`);
console.log(`start: ${all.length} times, ${bad} bad`);
process.exit(bad ? 1 : 0);
