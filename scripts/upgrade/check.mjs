// npm run upgrade:check
// Runs the real released 1.3.0, uses it, then opens the same data folder with this version and
// compares everything the pages can see, including an encrypted API key. Works on a throwaway folder.
import { spawnSync, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
const electron = createRequire(import.meta.url)('electron');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mind-gym-upgrade-'));
const old = path.join(tmp, 'v1.3.0');
const home = path.join(tmp, 'home');
fs.mkdirSync(home);
const git = (...a) => execFileSync('git', a, { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });

git('worktree', 'add', '--detach', old, 'v1.3.0');
let folder;
try {
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(old, 'node_modules'), 'junction');
  const run = (mode, cwd) => {
    const out = path.join(tmp, `${mode}.json`);
    // APPDATA (Windows) and XDG_CONFIG_HOME (Linux) move the whole app-data root, so the folder's name is tested too
    const env = { ...process.env, UPGRADE: mode, UPGRADE_OUT: out, APPDATA: home, XDG_CONFIG_HOME: home };
    const args = [...(process.platform === 'linux' ? ['--no-sandbox', '--password-store=basic'] : []), '-r', path.join(root, 'scripts', 'upgrade', 'probe.cjs'), '.'];
    const r = spawnSync(electron, args, { cwd, env, encoding: 'utf8', timeout: 80000 });
    if (!fs.existsSync(out)) throw new Error(`${mode} failed\n${r.stdout}\n${r.stderr}`);
    folder = /data folder: (.*)/.exec(r.stdout)?.[1].trim();
    return JSON.parse(fs.readFileSync(out, 'utf8'));
  };
  const before = run('write', old);
  const files = fs.readdirSync(folder).filter((f) => /\.(json|jsonl|bin)$/.test(f));
  const original = Object.fromEntries(files.map((f) => [f, fs.readFileSync(path.join(folder, f))]));
  const first = folder;
  const after = run('read', root);

  assert.equal(folder, first, 'same data folder');
  assert.equal(path.basename(folder), 'Mind Gym');
  assert.ok(before.cards.length && before.user.length && before.watch.length && before.summary.today.games > 5, '1.3.0 was really used');
  if (before.secrets.available) assert.equal(before.secrets.keys.nasa.set, true);
  for (const k of Object.keys(before)) { assert.deepEqual(after[k], before[k], k); console.log(`same  ${k}`); }
  const backup = fs.readdirSync(path.join(folder, 'backups')).find((b) => b.endsWith('_first'));
  for (const [f, bytes] of Object.entries(original)) assert.ok(bytes.equals(fs.readFileSync(path.join(folder, 'backups', backup, f))), `${f} saved byte for byte before 2.0 touched it`);
  console.log(`upgrade: 1.3.0 → this version, ${files.length} files, encrypted key ${before.secrets.available ? 'still opens' : 'NOT TESTED (no encryption here)'}`);
  if (process.env.UPGRADE_KEEP) fs.cpSync(path.join(folder, 'backups', backup), process.env.UPGRADE_KEEP, { recursive: true });
} finally {
  fs.rmSync(path.join(old, 'node_modules'), { force: true, recursive: false });
  git('worktree', 'remove', '--force', old);
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* Windows may still hold a file */ }
}
