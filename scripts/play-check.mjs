// npm run play:check: plays every game with random clicks and keys, pauses it, plays on to the end and tidies up. In parts at the same time.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const electron = createRequire(import.meta.url)('electron');
const run = (env) => new Promise((done) => {
  let out = ''; const p = spawn(electron, [...(process.platform === 'linux' ? ['--no-sandbox'] : []), '-r', './scripts/play-check.cjs', '.'], { env: { ...process.env, ...env } });
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => { const ok = code === 0 && /^play: /m.test(out); console.log(out.split('\n').filter((l) => /^(BAD|play:)/.test(l)).join('\n')); if (!ok) console.log('FAIL', JSON.stringify(env), 'exit', code); done(ok); });
});
const OF = 10; const jobs = Array.from({ length: OF }, (_, i) => ({ PART: `${i + 1}/${OF}` }));
const good = []; const next = async () => { for (let j = jobs.shift(); j; j = jobs.shift()) good.push(await run(j)); };
await Promise.all([next(), next(), next(), next()]);
process.exit(good.every(Boolean) ? 0 : 1);
