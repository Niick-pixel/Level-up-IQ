// npm run life:check: all six parts of the Life check at the same time, each in its own folder.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const electron = createRequire(import.meta.url)('electron');
const run = (part) => new Promise((done) => {
  let out = ''; const p = spawn(electron, [...(process.platform === 'linux' ? ['--no-sandbox'] : []), '-r', './scripts/life-check.cjs', '.'], { env: { ...process.env, PART: part } });
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => { const ok = code === 0 && /^done: /m.test(out); console.log(out.split('\n').filter((l) => /^(ok|BAD|page:|FAIL|TIMEOUT|done)/.test(l)).join('\n')); if (!ok) console.log(`FAIL part ${part}, exit ${code}`, /^done: /m.test(out) ? '' : out.slice(-1500)); done(ok); });
});
process.exit((await Promise.all(['1', '2', '3', '4', '5', '6'].map(run))).every(Boolean) ? 0 : 1);
