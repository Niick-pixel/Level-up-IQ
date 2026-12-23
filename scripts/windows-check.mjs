// CI only, on Windows: do the two optional PowerShell helpers really run there?
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import assert from 'node:assert/strict';

const { runner, Wake } = createRequire(import.meta.url)('../src/main/core/alarms/windows-helpers.js');
const run = runner({ scripts: path.resolve(import.meta.dirname, '..', 'assets', 'windows') });
try {
  const v = await run('volume.ps1', ['get'], 60000);
  assert.ok(v.level >= 0 && v.level <= 1 && typeof v.muted === 'boolean');
  await run('volume.ps1', ['raise', '-Level', '60'], 60000);
  const up = await run('volume.ps1', ['get'], 60000);
  await run('volume.ps1', ['restore', '-Level', String(Math.round(v.level * 100)), '-Muted', v.muted ? '1' : '0'], 60000);
  const back = await run('volume.ps1', ['get'], 60000);
  assert.ok(Math.abs(back.level - v.level) < 0.02 && back.muted === v.muted, 'the level goes back');
  console.log('volume helper: works', JSON.stringify({ before: v, raised: up, after: back }));
} catch (err) {
  // build machines have no speaker; anything else is our bug
  if (!/0x80070490|not found|no se encuentra/i.test(err.message)) throw err;
  console.log('volume helper: compiles and runs, but this machine has no speaker:', err.message);
}
const name = 'Mind Gym Preview wake';
const wake = new Wake({ run, name, exe: process.execPath });
await wake.set([Date.now() + 86400000, Date.now() + 2 * 86400000]);
const task = JSON.parse(execFileSync('powershell', ['-NoProfile', '-Command', `$t = Get-ScheduledTask -TaskName '${name}'; @{ wake = $t.Settings.WakeToRun; times = @($t.Triggers).Count; args = $t.Actions[0].Arguments } | ConvertTo-Json -Compress`], { encoding: 'utf8' }));
assert.deepEqual(task, { wake: true, times: 2, args: '--hidden --wake' });
await wake.clear();
assert.throws(() => execFileSync('powershell', ['-NoProfile', '-Command', `Get-ScheduledTask -TaskName '${name}' -ErrorAction Stop`], { stdio: 'pipe' }));
console.log('wake helper: the task is created with two wake-ups, then removed');
