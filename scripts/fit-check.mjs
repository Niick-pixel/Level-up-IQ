// npm run fit:check: opens every page and every game at two window sizes and checks that nothing scrolls. Runs in parts at the same time.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const electron = createRequire(import.meta.url)('electron');
const run = (env) => new Promise((done) => {
  let out = ''; const p = spawn(electron, [...(process.platform === 'linux' ? ['--no-sandbox'] : []), '-r', './scripts/fit-check.cjs', '.'], { env: { ...process.env, ...env } });
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => { const ok = code === 0 && /^fit: /m.test(out); console.log(out.split('\n').filter((l) => /^(BAD|fit:)/.test(l)).join('\n')); if (!ok) console.log('FAIL', JSON.stringify(env), 'exit', code); done(ok); });
});
const jobs = ['1920x1040', '1366x728'].flatMap((SIZE) => [{ SIZE, WHAT: 'pages' }, { SIZE, WHAT: 'games', PART: '1/2' }, { SIZE, WHAT: 'games', PART: '2/2' }]);
const good = []; const next = async () => { for (let j = jobs.shift(); j; j = jobs.shift()) good.push(await run(j)); };
await Promise.all([next(), next(), next()]);
process.exit(good.every(Boolean) ? 0 : 1);
